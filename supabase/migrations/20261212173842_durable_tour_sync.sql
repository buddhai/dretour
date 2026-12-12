-- Apply once, after schema.sql. No existing tour data is rewritten.
begin;
grant usage on schema public to authenticated;
revoke all on public.profiles, public.tours, public.tour_shops, public.fits,
  public.payments, public.shop_events from public, anon, authenticated;
grant select on public.profiles, public.payments to authenticated;
grant update (nickname, avatar_url) on public.profiles to authenticated;
grant select, insert, update, delete on public.tours, public.tour_shops, public.fits to authenticated;

drop policy if exists profiles_update_own_safe on public.profiles;
create policy profiles_update_own_safe on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
drop policy if exists shop_events_insert_any on public.shop_events;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
alter function public.handle_new_user() set search_path = '';

create index if not exists tours_by_user on public.tours(user_id,created_at desc);
create index if not exists shops_by_tour on public.tour_shops(tour_id);
create index if not exists fits_by_tour on public.fits(tour_id);
create index if not exists payments_by_user on public.payments(user_id);
create index if not exists shop_events_by_user on public.shop_events(user_id);

drop policy if exists tour_shops_all_own on public.tour_shops;
create policy tour_shops_all_own on public.tour_shops for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.tours t where t.id = tour_shops.tour_id and t.user_id = (select auth.uid())
  ));
drop policy if exists fits_all_own on public.fits;
create policy fits_all_own on public.fits for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.tour_shops s where s.id = fits.shop_id
      and s.tour_id = fits.tour_id and s.user_id = (select auth.uid())
  ));

-- Compare-and-set the parent, then reconcile its children in one transaction.
-- Replaying the same stamp is safe if a response was lost. All ownership is
-- derived from auth.uid(), never from a client-provided user_id.
create or replace function public.save_dretour(
  p_tour text, p_expected timestamptz, p_stamp timestamptz, p_pick text,
  p_shops jsonb, p_fits jsonb
) returns timestamptz language plpgsql security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  changed int;
begin
  if owner_id is null then raise insufficient_privilege; end if;
  if p_tour is null or p_tour !~ '^[a-zA-Z0-9_-]{1,96}$' or p_stamp is null
    or not isfinite(p_stamp) or p_stamp = p_expected
    or jsonb_typeof(p_shops) is distinct from 'array' or jsonb_typeof(p_fits) is distinct from 'array'
    or jsonb_array_length(p_shops) >= 1000 or jsonb_array_length(p_fits) >= 1000
    or exists(select 1 from jsonb_array_elements(p_shops || p_fits) j
      where coalesce(j->>'id','') !~ '^[a-zA-Z0-9_-]{1,96}$')
    or (p_pick is not null and not exists(select 1 from jsonb_array_elements(p_shops) j where j->>'id'=p_pick))
    or exists(select 1 from jsonb_array_elements(p_fits) f where not exists(
      select 1 from jsonb_array_elements(p_shops) s where s->>'id'=f->>'shop_id'))
    then raise exception 'Invalid tour' using errcode='22023'; end if;

  if p_expected is null then
    insert into public.tours as t(id,user_id,pick_shop_id,updated_at)
      values(p_tour,owner_id,p_pick,p_stamp)
      on conflict(id) do update set pick_shop_id=p_pick
      where t.user_id=owner_id and t.updated_at=p_stamp;
  else
    update public.tours set pick_shop_id=p_pick, updated_at=p_stamp
      where id=p_tour and user_id=owner_id and updated_at in (p_expected,p_stamp);
  end if;
  if not found then raise sqlstate 'PT409' using message='Tour changed on another device'; end if;

  insert into public.tour_shops as s(id,tour_id,user_id,name,address,phone,ig_url,sort_order,meta,updated_at)
    select r.id,p_tour,owner_id,r.name,r.address,r.phone,r.ig_url,r.sort_order,r.meta,p_stamp
    from jsonb_populate_recordset(null::public.tour_shops,p_shops) r
    on conflict(id) do update set name=excluded.name,address=excluded.address,phone=excluded.phone,
      ig_url=excluded.ig_url,sort_order=excluded.sort_order,meta=excluded.meta,updated_at=p_stamp
    where s.user_id=owner_id and s.tour_id=p_tour;
  get diagnostics changed = row_count;
  if changed <> jsonb_array_length(p_shops) then raise exception 'Shop mismatch'; end if;

  insert into public.fits as f(id,tour_id,shop_id,user_id,line,neck,bolero,fabric,state,extra_fee,memo,liked,marks,sort_order,updated_at)
    select r.id,p_tour,r.shop_id,owner_id,r.line,r.neck,r.bolero,r.fabric,r.state,r.extra_fee,r.memo,r.liked,r.marks,r.sort_order,p_stamp
    from jsonb_populate_recordset(null::public.fits,p_fits) r
    on conflict(id) do update set line=excluded.line,neck=excluded.neck,bolero=excluded.bolero,
      fabric=excluded.fabric,state=excluded.state,extra_fee=excluded.extra_fee,memo=excluded.memo,
      liked=excluded.liked,marks=excluded.marks,sort_order=excluded.sort_order,updated_at=p_stamp
    where f.user_id=owner_id and f.tour_id=p_tour and f.shop_id=excluded.shop_id;
  get diagnostics changed = row_count;
  if changed <> jsonb_array_length(p_fits) then raise exception 'Dress mismatch'; end if;

  delete from public.fits f where f.user_id=owner_id and f.tour_id=p_tour
    and not exists(select 1 from jsonb_array_elements(p_fits) j where j->>'id'=f.id);
  delete from public.tour_shops s where s.user_id=owner_id and s.tour_id=p_tour
    and not exists(select 1 from jsonb_array_elements(p_shops) j where j->>'id'=s.id);
  return p_stamp;
end $$;
revoke all on function public.save_dretour from public, anon;
grant execute on function public.save_dretour to authenticated;
notify pgrst, 'reload schema';
commit;
