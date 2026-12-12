/* =========================================================================
   드투어 DRÉTOUR — Supabase Auth(카카오) + DB 동기화
   - 비로그인(게스트) 모드에서는 localStorage만 사용, 로그인 시 서버와 양방향 동기화
   - 오프라인/SDK 미로드 시에도 에러 없이 로컬 동작 유지
   ========================================================================= */
(function () {
  'use strict';

  const SUPABASE_URL = 'https://qqptbwoijgvtkpaxtnda.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_PHB_ZMgGzhzqJGhj3GePQQ_jSZrQd5W';

  let client, user = null, profile = null;
  let rpcAvailable;
  try {
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      global: {
        fetch: (input, init = {}) => {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 20000);
          const cancel = () => controller.abort();
          if (init.signal?.aborted) cancel();
          init.signal?.addEventListener('abort', cancel, {once:true});
          return fetch(input, {...init, signal:controller.signal}).finally(() => {
            clearTimeout(timeout);
            init.signal?.removeEventListener('abort', cancel);
          });
        }
      }
    });
  } catch { /* Guest notes remain available even with storage disabled. */ }

  function checkOwner(owner) {
    if (!owner || owner !== user?.id) throw new Error('account changed');
  }

  async function query(owner, request) {
    checkOwner(owner);
    const {data, error} = await request;
    checkOwner(owner);
    if (error) throw error;
    return data;
  }

  function rows(tour, owner, stamp) {
    const base = {user_id:owner, tour_id:tour.id, updated_at:stamp};
    const shops = tour.shops.map((s,i) => ({
      ...base, id:s.id, name:s.name, address:s.addr, phone:s.tel, ig_url:s.ig, sort_order:i+1,
      meta:{quote:s.quote, benefit:s.benefit, close:s.close, note:s.memo, date:tour.date}
    }));
    const fits = tour.shops.flatMap(s => s.dresses.map(d => ({
      ...base, id:d.id, shop_id:s.id, line:d.line || 'aline', neck:d.neckline,
      bolero:d.bolero, fabric:d.fabric, state:d.condition, memo:d.memo,
      extra_fee:d.extra ?? 0, liked:d.fav, sort_order:d.number,
      marks:{version:2, actions:d.drawing.actions, number:d.number, hold:d.hold,
        holdReason:d.holdReason, lighting:d.lighting, lace:d.lace, veil:d.veil, beads:d.beads,
        skirt:d.skirt, v050Top:d.v050Top, v050Detail:d.v050Detail, overskirt:d.overskirt,
        placement:d.placement, backline:d.backline, closure:d.closure,
        noLine:d.line == null, noExtra:d.extra == null}
    })));
    return {shops, fits};
  }

  function fromFit(f) {
    const m = f.marks || {};
    return {
      id:f.id, number:m.number || f.sort_order, line:m.noLine ? null : f.line,
      neckline:f.neck, bolero:f.bolero, fabric:f.fabric, condition:f.state,
      extra:m.noExtra ? null : f.extra_fee, memo:f.memo, fav:f.liked,
      hold:m.hold, holdReason:m.holdReason, lighting:m.lighting, lace:m.lace, veil:m.veil,
      beads:m.beads, skirt:m.skirt, v050Top:m.v050Top, v050Detail:m.v050Detail,
      overskirt:m.overskirt, placement:m.placement, backline:m.backline, closure:m.closure,
      drawing:{actions:Array.isArray(m) ? m : m.actions || []},
      createdAt:f.created_at, updatedAt:f.updated_at
    };
  }

  // One PostgREST statement sees a consistent snapshot of all three tables.
  async function pullAll(owner) {
    const data = await query(owner, client.from('tours').select('*,tour_shops(*,fits(*))')
      .eq('user_id', owner).order('created_at',{ascending:false}));
    const sort = (a,b) => a.sort_order - b.sort_order;
    const check = items => {
      if (!Array.isArray(items) || items.length >= 1000 ||
          items.some(row => row.user_id !== owner || !/^[a-zA-Z0-9_-]{1,96}$/.test(row.id))) {
        throw new Error('incomplete tour');
      }
      return items;
    };
    return check(data).map(t => ({
      id:t.id, date:t.tour_shops[0]?.meta?.date || t.created_at.slice(0,10), status:'active',
      pick:t.pick_shop_id, createdAt:t.created_at, updatedAt:t.updated_at,
      shops:check(t.tour_shops).sort(sort).map(s => ({
        id:s.id, name:s.name, order:s.sort_order, addr:s.address, tel:s.phone, ig:s.ig_url,
        quote:s.meta?.quote, benefit:s.meta?.benefit, close:s.meta?.close, memo:s.meta?.note,
        createdAt:s.created_at, dresses:check(s.fits).sort(sort).map(fromFit)
      }))
    }));
  }

  function conflict() { throw Object.assign(new Error('tour changed'), {code:'PT409'}); }

  // Compatibility for existing installations before the transaction RPC is
  // installed. Claim a known revision before writing, check every response,
  // then prune only this owner's rows and only after both upserts succeed.
  async function saveLegacy(owner, tour, expected, stamp, shops, fits) {
    const scoped = () => client.from('tours').select('updated_at').eq('id',tour.id).eq('user_id',owner).maybeSingle();
    const current = await query(owner,scoped());
    const same = (a,b) => !!a && !!b && Date.parse(a) === Date.parse(b);
    const patch = {pick_shop_id:tour.pick || null, updated_at:stamp};
    if (!current) {
      if (expected) conflict();
      await query(owner,client.from('tours').insert({...patch,id:tour.id,user_id:owner,created_at:tour.createdAt}).select('id').single());
    } else if (!same(current.updated_at,stamp)) {
      if (!same(current.updated_at,expected)) conflict();
      const updated = await query(owner,client.from('tours').update(patch)
        .eq('id',tour.id).eq('user_id',owner).eq('updated_at',current.updated_at).select('id'));
      if (updated.length !== 1) conflict();
    } else {
      await query(owner,client.from('tours').update(patch).eq('id',tour.id).eq('user_id',owner)
        .eq('updated_at',current.updated_at).select('id').single());
    }
    const tables = [['tour_shops',shops],['fits',fits]];
    for (const [table,batch] of tables) {
      if (!batch.length) continue;
      const ids = await query(owner,client.from(table).upsert(batch,{onConflict:'id'}).select('id'));
      if (ids.length !== batch.length) throw new Error('incomplete write');
    }
    for (const [table,batch] of tables.reverse()) {
      const keep = new Set(batch.map(row => row.id));
      const scope = q => q.eq('tour_id',tour.id).eq('user_id',owner);
      const ids = await query(owner,scope(client.from(table).select('id')));
      if (ids.length >= 1000) throw new Error('incomplete result');
      const remove = ids.map(r=>r.id).filter(id=>!keep.has(id));
      if (!remove.length) continue;
      if (!same((await query(owner, scoped()))?.updated_at, stamp)) conflict();
      const deleted = await query(owner,scope(client.from(table).delete()).in('id',remove).select('id'));
      if (deleted.length !== remove.length) throw new Error('incomplete delete');
    }
    if (!same((await query(owner,scoped()))?.updated_at,stamp)) conflict();
    return stamp;
  }

  async function pushTour(owner, tour, expected, stamp) {
    const {shops,fits} = rows(tour,owner,stamp);
    if (rpcAvailable !== false) {
      try {
        const saved = await query(owner,client.rpc('save_dretour',{
          p_tour:tour.id, p_expected:expected, p_stamp:stamp, p_pick:tour.pick || null,
          p_shops:shops, p_fits:fits
        }));
        if (!saved || Date.parse(saved) !== Date.parse(stamp)) throw new Error('unconfirmed write');
        rpcAvailable = true;
        return saved;
      } catch (e) {
        if (e.code !== 'PGRST202') throw e;
        rpcAvailable = false;
      }
    }
    return saveLegacy(owner,tour,expected,stamp,shops,fits);
  }

  function start(onChange) {
    if (!client) { onChange(null); return; }
    let lastId;
    client.auth.onAuthStateChange((event, session) => {
      const next = session?.user || null;
      const id = next?.id || '';
      if (lastId === id) return;
      lastId = id;
      user = next;
      profile = null;
      // Do not await another Supabase call inside the auth lock.
      setTimeout(() => {
        if (lastId !== id) return;
        onChange(next);
        if (id) query(id,client.from('profiles').select('nickname').eq('id',id).maybeSingle())
          .then(data => {
            if (lastId === id && data) {
              profile = data;
              window.dispatchEvent(new Event('dretour:profile'));
            }
          }).catch(() => {});
      }, 0);
    });
  }

  async function signInWithKakao() {
    if (!client || !navigator.onLine) return {ok:false};
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const check = await fetch(SUPABASE_URL + '/auth/v1/settings', { headers: {apikey:SUPABASE_ANON_KEY}, cache:'no-store', signal:controller.signal });
      if (!check.ok || !(await check.json()).external?.kakao) return {ok:false};
    } catch { return {ok:false}; }
    finally { clearTimeout(timer); }
    try {
      const {error} = await client.auth.signInWithOAuth({
        provider:'kakao',options:{redirectTo:location.origin + location.pathname}
      });
      return {ok:!error};
    } catch { return {ok:false}; }
  }

  async function signOut() {
    try {
      const result = await client.auth.signOut({scope:'local'});
      return !result.error;
    } catch { return false; }
  }

  window.DRETOUR_SYNC = {start, getUser:()=>user, getProfile:()=>profile, isReady:()=>!!client,
    signInWithKakao, signOut, pullAll, pushTour};
})();
