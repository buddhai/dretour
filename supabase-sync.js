/* =========================================================================
   드투어 DRÉTOUR — Supabase Auth(카카오) + DB 동기화 + 샵 이벤트 로그
   - 비로그인(게스트) 모드에서는 localStorage만 사용, 로그인 시 서버와 양방향 동기화
   - 오프라인/SDK 미로드 시에도 에러 없이 로컬 동작 유지
   ========================================================================= */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://qqptbwoijgvtkpaxtnda.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_PHB_ZMgGzhzqJGhj3GePQQ_jSZrQd5W';

  var client = null;
  var session = null;
  var profile = null;
  var syncTimer = null;
  var activePush = null;
  var lastEmittedKey = '';
  var listeners = [];

  function initClient() {
    if (client) return client;
    if (typeof window !== 'undefined' && window.supabase && typeof window.supabase.createClient === 'function') {
      try {
        client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
          }
        });
      } catch (e) {
        client = null;
      }
    }
    return client;
  }

  function isReady() {
    return !!initClient();
  }

  function getUser() {
    return session && session.user ? session.user : null;
  }

  function getProfile() {
    return profile;
  }

  function emitChange() {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](getUser(), profile); } catch (e) {}
    }
  }

  function fetchProfile(uid) {
    var sb = initClient();
    if (!sb || !uid) return Promise.resolve(null);
    return sb.from('profiles').select('*').eq('id', uid).maybeSingle().then(function (res) {
      if (!res.error && res.data) profile = res.data;
      return profile;
    }).catch(function () { return null; });
  }

  function signInWithKakao() {
    var sb = initClient();
    if (!sb) return Promise.resolve({ ok: false, reason: 'no_client' });
    var redirectTo = window.location.origin + window.location.pathname;
    return sb.auth.signInWithOAuth({
      provider: 'kakao',
      options: { redirectTo: redirectTo }
    }).then(function (res) {
      if (res.error) return { ok: false, error: res.error };
      return { ok: true, data: res.data };
    }).catch(function (err) {
      return { ok: false, error: err };
    });
  }

  function signOut() {
    var sb = initClient();
    session = null;
    profile = null;
    if (!sb) { emitChange(); return Promise.resolve(); }
    return sb.auth.signOut().then(function () {
      emitChange();
    }).catch(function () {
      emitChange();
    });
  }

  function pushTour(tour) {
    var sb = initClient();
    var user = getUser();
    if (!sb || !user || !tour) return Promise.resolve(false);
    var uid = user.id;

    var run = sb.from('tours').upsert({
      id: tour.id,
      user_id: uid,
      pick_shop_id: tour.pick || null,
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' }).then(function (r1) {
      if (r1.error) return false;

      var shops = Array.isArray(tour.shops) ? tour.shops : [];
      var shopRows = shops.map(function (s, idx) {
        return {
          id: s.id,
          tour_id: tour.id,
          user_id: uid,
          name: s.name || '',
          address: s.addr || s.address || '',
          phone: s.tel || s.phone || '',
          ig_url: s.ig || '',
          sort_order: s.order || (idx + 1),
          meta: {
            quote: s.quote || null,
            benefit: s.benefit || null,
            close: s.close || null,
            note: s.memo || s.note || ''
          },
          updated_at: new Date().toISOString()
        };
      });

      var pShops = shopRows.length
        ? sb.from('tour_shops').upsert(shopRows, { onConflict: 'id' })
        : Promise.resolve({ error: null });

      return pShops.then(function () {
        var keepShopIds = shops.map(function (s) { return s.id; });
        return sb.from('tour_shops').select('id').eq('tour_id', tour.id).eq('user_id', uid).then(function (cur) {
          if (!cur.error && Array.isArray(cur.data)) {
            var delIds = cur.data.map(function (x) { return x.id; }).filter(function (id) { return keepShopIds.indexOf(id) < 0; });
            if (delIds.length) return sb.from('tour_shops').delete().in('id', delIds);
          }
        });
      }).then(function () {
        var fitRows = [];
        var keepFitIds = [];
        shops.forEach(function (s) {
          (s.dresses || []).forEach(function (d, idx) {
            keepFitIds.push(d.id);
            fitRows.push({
              id: d.id,
              shop_id: s.id,
              tour_id: tour.id,
              user_id: uid,
              line: d.line || 'aline',
              neck: d.neckline || null,
              bolero: d.bolero || null,
              fabric: d.fabric || null,
              state: d.condition || null,
              extra_fee: typeof d.extra === 'number' ? d.extra : 0,
              memo: d.memo || '',
              liked: !!d.fav,
              marks: {
                actions: d.drawing && Array.isArray(d.drawing.actions) ? d.drawing.actions : [],
                number: d.number || (idx + 1),
                hold: !!d.hold,
                holdReason: d.holdReason || '',
                lighting: d.lighting || null,
                lace: !!d.lace,
                veil: !!d.veil,
                beads: !!d.beads,
                skirt: d.skirt || null,
                v050Top: d.v050Top || null,
                v050Detail: d.v050Detail || null,
                overskirt: d.overskirt || null
              },
              sort_order: d.number || (idx + 1),
              updated_at: new Date().toISOString()
            });
          });
        });

        var pFits = fitRows.length
          ? sb.from('fits').upsert(fitRows, { onConflict: 'id' })
          : Promise.resolve({ error: null });

        return pFits.then(function () {
          return sb.from('fits').select('id').eq('tour_id', tour.id).eq('user_id', uid).then(function (curF) {
            if (!curF.error && Array.isArray(curF.data)) {
              var delF = curF.data.map(function (x) { return x.id; }).filter(function (id) { return keepFitIds.indexOf(id) < 0; });
              if (delF.length) return sb.from('fits').delete().in('id', delF);
            }
          });
        });
          return true;
      }).catch(function () { return false; });
    }).catch(function () { return false; });
    activePush = run.then(function (v) { activePush = null; return v; }, function () { activePush = null; return false; });
    return activePush;
  }

  function pullAll() {
    var sb = initClient();
    var user = getUser();
    if (!sb || !user) return Promise.resolve(null);
    var uid = user.id;

    var waitPush = activePush ? activePush.catch(function () {}) : Promise.resolve();
    return waitPush.then(function () {
      return Promise.all([
        sb.from('tours').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        sb.from('tour_shops').select('*').eq('user_id', uid).order('sort_order', { ascending: true }),
        sb.from('fits').select('*').eq('user_id', uid).order('sort_order', { ascending: true })
      ]);
    }).then(function (results) {
      var rTours = results[0], rShops = results[1], rFits = results[2];
      if (rTours.error || rShops.error || rFits.error) return null;
      var toursData = rTours.data || [];
      if (!toursData.length) return [];

      var fitsByShop = {};
      (rFits.data || []).forEach(function (f) {
        if (!fitsByShop[f.shop_id]) fitsByShop[f.shop_id] = [];
        var m = f.marks || {};
        fitsByShop[f.shop_id].push({
          id: f.id,
          number: m.number || f.sort_order || (fitsByShop[f.shop_id].length + 1),
          line: f.line || 'aline',
          hold: !!m.hold,
          holdReason: m.holdReason || '',
          neckline: f.neck || null,
          bolero: f.bolero || null,
          fabric: f.fabric || null,
          condition: f.state || null,
          lighting: m.lighting || null,
          lace: !!m.lace,
          veil: !!m.veil,
          beads: !!m.beads,
          skirt: m.skirt || null,
          v050Top: m.v050Top || null,
          v050Detail: m.v050Detail || null,
          overskirt: m.overskirt || null,
          extra: typeof f.extra_fee === 'number' ? f.extra_fee : null,
          memo: f.memo || '',
          fav: !!f.liked,
          drawing: { actions: Array.isArray(m.actions) ? m.actions : [] }
        });
      });

      var shopsByTour = {};
      (rShops.data || []).forEach(function (s) {
        if (!shopsByTour[s.tour_id]) shopsByTour[s.tour_id] = [];
        var meta = s.meta || {};
        shopsByTour[s.tour_id].push({
          id: s.id,
          name: s.name,
          order: s.sort_order || (shopsByTour[s.tour_id].length + 1),
          addr: s.address || '',
          tel: s.phone || '',
          ig: s.ig_url || '',
          quote: meta.quote || null,
          benefit: meta.benefit || null,
          close: meta.close || null,
          memo: meta.note || '',
          dresses: fitsByShop[s.id] || []
        });
      });

      return toursData.map(function (t) {
        return {
          id: t.id,
          date: String(t.created_at || '').slice(0, 10),
          status: 'active',
          shops: shopsByTour[t.id] || [],
          pick: t.pick_shop_id || null,
          createdAt: t.created_at,
          updatedAt: t.updated_at
        };
      });
    }).catch(function () { return null; });
  }

  function syncActive(tour) {
    if (!getUser() || !tour) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      pushTour(tour);
    }, 600);
  }

  function logEvent(shopName, eventType, meta) {
    var sb = initClient();
    if (!sb || !shopName || !eventType) return;
    var user = getUser();
    try {
      sb.from('shop_events').insert({
        user_id: user ? user.id : null,
        shop_name: String(shopName),
        event_type: String(eventType),
        meta: meta || {}
      }).then(function () {}).catch(function () {});
    } catch (e) {}
  }

  function start(onSession) {
    if (typeof onSession === 'function') listeners.push(onSession);
    var sb = initClient();
    if (!sb) return;

    function handleSession(nextSession) {
      session = nextSession;
      var uid = session && session.user ? session.user.id : '';
      if (uid === lastEmittedKey && uid !== '') return;
      lastEmittedKey = uid;
      if (session && session.user) {
        fetchProfile(session.user.id).then(function () { emitChange(); });
      } else {
        profile = null;
        emitChange();
      }
    }

    sb.auth.onAuthStateChange(function (_event, nextSession) {
      handleSession(nextSession);
    });
  }

  window.DRETOUR_SYNC = {
    isReady: isReady,
    start: start,
    getUser: getUser,
    getProfile: getProfile,
    signInWithKakao: signInWithKakao,
    signOut: signOut,
    pullAll: pullAll,
    pushTour: pushTour,
    syncActive: syncActive,
    logEvent: logEvent
  };
})();
