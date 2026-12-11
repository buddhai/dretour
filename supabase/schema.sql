-- DRÉTOUR (드투어) Supabase Schema v1
-- 1) 사용자 프로필 & 투어 패스 상태
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text,
  avatar_url text,
  pass_active boolean not null default false,
  pass_plan text,
  pass_purchased_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_update_own_safe"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and pass_active = (select p.pass_active from public.profiles p where p.id = auth.uid())
  );

-- 신규 가입 시 자동으로 profiles row 생성
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, nickname, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'nickname', '예비신부'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2) 투어 목록
create table if not exists public.tours (
  id text primary key,
  user_id uuid not null references auth.users on delete cascade,
  pick_shop_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tours enable row level security;

create policy "tours_all_own"
  on public.tours for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3) 투어 내 샵 (2단계 샵별 인기도/랭킹 집계 기반)
create table if not exists public.tour_shops (
  id text primary key,
  tour_id text not null references public.tours on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  address text,
  phone text,
  ig_url text,
  sort_order integer not null default 0,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tour_shops_user on public.tour_shops(user_id);
create index if not exists idx_tour_shops_name on public.tour_shops(name);

alter table public.tour_shops enable row level security;

create policy "tour_shops_all_own"
  on public.tour_shops for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4) 피팅 기록 (드레스 1벌 단위)
create table if not exists public.fits (
  id text primary key,
  shop_id text not null references public.tour_shops on delete cascade,
  tour_id text not null references public.tours on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  line text not null default 'aline',
  neck text,
  bolero text,
  fabric text,
  state text,
  extra_fee integer not null default 0,
  memo text,
  liked boolean not null default false,
  marks jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_fits_shop on public.fits(shop_id);
create index if not exists idx_fits_user on public.fits(user_id);

alter table public.fits enable row level security;

create policy "fits_all_own"
  on public.fits for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5) 결제 기록 (투어 패스)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  order_id text not null unique,
  plan text not null default 'tour_pass',
  amount integer not null,
  status text not null default 'pending',
  provider text not null default 'manual',
  receipt jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

alter table public.payments enable row level security;

create policy "payments_select_own"
  on public.payments for select
  using (auth.uid() = user_id);

-- 6) 샵 클릭/문의 이벤트 로그 (2단계 제휴·리드 전환용)
create table if not exists public.shop_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users on delete set null,
  shop_name text not null,
  event_type text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_shop_events_name on public.shop_events(shop_name, event_type);

alter table public.shop_events enable row level security;

create policy "shop_events_insert_any"
  on public.shop_events for insert
  with check (true);
