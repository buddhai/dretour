/* =========================================================================
   드투어 DRÉTOUR — 오늘의 드레스 투어 기록 (로컬 우선 프로토타입)
   - 아이보리 바탕(#FAF9F6), 골드(#D4A72C)는 선택·주버튼에만
   - 드레스는 실사 사진이 아니라 라인별 스케치 도안 위에 레이스·꽃·베일·펜을 얹는다
   - 기록은 localStorage에 자동 저장 (기기 저장만, 서버 동기화 없음)
   ========================================================================= */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- consts */
  var DB_KEY = 'dretour.v1';
  var DRAFT_KEY = 'dretour.v1.draft';

  var LINE_LABEL = {
    aline: 'A라인', bell: '벨라인', mermaid: '머메이드',
    semimermaid: '세미머메이드', slim: '슬림', empire: '엠파이어'
  };
  var LINE_KEYS = ['aline', 'bell', 'mermaid', 'semimermaid', 'slim', 'empire'];

  var NECKLINES = ['브이넥', '스퀘어넥', '하트넥', '라운드넥', '홀터', '오프숄더'];
  var BOLEROS = ['볼레로 없음', '숄 볼레로', '긴팔 볼레로', '케이프', '분리형 슬리브'];
  var FABRICS = ['실크', '새틴', '레이스', '튤', '크레이프'];
  var STATES = ['새것', '샘플', '수선 있음', '오염 있음'];

  var TOOLS = [
    { key: 'lace', label: '레이스', icon: 'lace' },
    { key: 'flower', label: '꽃', icon: 'flower' },
    { key: 'veil', label: '베일', icon: 'veil' },
    { key: 'pen', label: '펜', icon: 'pen' },
    { key: 'bead', label: '비즈', icon: 'bead' },
    { key: 'undo', label: '되돌리기', icon: 'undo' },
    { key: 'clear', label: '지우기', icon: 'clear' }
  ];

  var SVG = {
    back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 20s-7-4.6-7-9.3A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.7C19 15.4 12 20 12 20z"/></svg>',
    heartFill: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 20s-7-4.6-7-9.3A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.7C19 15.4 12 20 12 20z"/></svg>',
    lace: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2.5 15.5c1.4-2.1 2.8-2.1 4.2 0 1.4-2.1 2.8-2.1 4.2 0 1.4-2.1 2.8-2.1 4.2 0 1.4-2.1 2.8-2.1 4.2 0"/><path d="M6 12.6c0-2.8 1.7-4.6 4-4.6s4 1.8 4 4.6"/><path d="M12 8V4.6M8.4 6.2 7 4.8M15.6 6.2 17 4.8"/></svg>',
    flower: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="1.7"/><ellipse cx="12" cy="7.4" rx="2.1" ry="2.7"/><ellipse cx="12" cy="16.6" rx="2.1" ry="2.7"/><ellipse cx="7.4" cy="12" rx="2.7" ry="2.1"/><ellipse cx="16.6" cy="12" rx="2.7" ry="2.1"/><ellipse cx="8.8" cy="8.8" rx="2.1" ry="2.6" transform="rotate(-45 8.8 8.8)"/><ellipse cx="15.2" cy="15.2" rx="2.1" ry="2.6" transform="rotate(-45 15.2 15.2)"/></svg>',
    veil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M12 3.2c-3.4 2-5.8 6.6-6.6 11.6M12 3.2c3.4 2 5.8 6.6 6.6 11.6"/><path d="M5.4 14.8c1.2 2.4 2.4 3.6 3.6 3.6M18.6 14.8c-1.2 2.4-2.4 3.6-3.6 3.6"/><path d="M12 3.2V2"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4.2 9.6-9.6 3.2 3.2L8.2 19z"/><path d="M14.6 6.2l3.2 3.2"/></svg>',
    bead: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="8" cy="9" r="2.2"/><circle cx="16" cy="9" r="2.2"/><circle cx="12" cy="15.4" r="2.2"/><path d="M10 10.6 11 13.4M14 10.6 13 13.4"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h9a5 5 0 0 1 0 10H8"/><path d="M7.6 5.4 4 9l3.6 3.6"/></svg>',
    clear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M5 6.5h14M9.5 6.5V4.8h5v1.7M7 6.5l.8 12.2c.05.7.6 1.3 1.4 1.3h5.6c.8 0 1.35-.6 1.4-1.3L17 6.5"/></svg>',
    memo: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M5.5 4.5h9l4 4v11h-13z"/><path d="M9 11.5h6M9 15h4"/></svg>',
    won: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><path d="M8 9l1.6 6L12 11l2.4 4L16 9"/></svg>',
    star: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 4.4l2.3 4.8 5.2.8-3.8 3.7.9 5.2-4.6-2.5-4.6 2.5.9-5.2L4.5 10l5.2-.8z"/></svg>',
    starFill: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M12 4.4l2.3 4.8 5.2.8-3.8 3.7.9 5.2-4.6-2.5-4.6 2.5.9-5.2L4.5 10l5.2-.8z"/></svg>',
    download: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4.5v10.8M8 11.4l4 4 4-4"/><path d="M4.8 18.4h14.4"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.6" y="8.6" width="10.2" height="10.2" rx="2"/><path d="M15.4 8.6V6.4a2 2 0 0 0-2-2H6.4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2.2"/></svg>',
    help: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><path d="M9.8 9.4a2.3 2.3 0 1 1 3.2 2.1c-.7.4-1 1-1 1.8"/><path d="M12 16.6v.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l2.9 1.9"/></svg>'
  };

  /* ---------------------------------------------------------------- helpers */
  var app = document.getElementById('app');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid(p) {
    return (p || 'x') + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }
  function nowISO() { return new Date().toISOString(); }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function fmtDate(iso) {
    var d = new Date((iso || todayISO()) + 'T00:00:00');
    var days = ['일', '월', '화', '수', '목', '금', '토'];
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + days[d.getDay()] + '요일';
  }
  function fmtStamp(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function fmtToday() {
    var d = new Date();
    var days = ['일', '월', '화', '수', '목', '금', '토'];
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + days[d.getDay()] + '요일';
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function parseMoney(v) {
    var n = String(v == null ? '' : v).replace(/[^0-9]/g, '');
    return n === '' ? null : parseInt(n, 10);
  }
  function won(v) { return v == null ? '미기록' : v.toLocaleString('ko-KR') + '원'; }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  /* ---------------------------------------------------------------- storage */
  function newDB() { return { version: 2, tours: [], activeTourId: null }; }

  function normalizeDress(d, i) {
    d = d || {};
    var drawing = d.drawing || {};
    return {
      id: d.id || uid('d'),
      number: d.number || i + 1,
      line: LINE_KEYS.indexOf(d.line) >= 0 ? d.line : null,
      hold: !!d.hold,
      holdReason: typeof d.holdReason === 'string' ? d.holdReason : '',
      neckline: d.neckline || null,
      bolero: d.bolero || null,
      fabric: d.fabric || null,
      condition: d.condition || null,
      lighting: (d.lighting === 'on' || d.lighting === 'off') ? d.lighting : null,
      lace: !!d.lace,
      veil: !!d.veil,
      extra: d.extra == null ? null : +d.extra,
      memo: typeof d.memo === 'string' ? d.memo : '',
      fav: !!d.fav,
      drawing: {
        version: 1,
        actions: Array.isArray(drawing.actions) ? drawing.actions.filter(function (a) {
          return a && typeof a.tool === 'string' && Array.isArray(a.pts);
        }).map(function (a) {
          return { tool: a.tool, pts: a.pts.map(function (p) { return { x: +p.x || 0, y: +p.y || 0 }; }) };
        }) : []
      },
      createdAt: d.createdAt || nowISO(),
      updatedAt: d.updatedAt || nowISO()
    };
  }

  function normalizeShop(s, i) {
    s = s || {};
    var q = s.quote || {};
    var b = s.benefit || {};
    var c = s.close || {};
    return {
      id: s.id || uid('s'),
      name: s.name || '이름 없는 샵',
      order: s.order || i + 1,
      quote: { base: q.base == null ? null : +q.base, extra: q.extra == null ? null : +q.extra },
      benefit: {
        text: typeof b.text === 'string' ? b.text : '',
        condition: typeof b.condition === 'string' ? b.condition : '',
        deadline: /^\d{2}:\d{2}$/.test(b.deadline || '') ? b.deadline : '',
        deadlineDayOnly: !!b.deadlineDayOnly
      },
      close: { time: /^\d{2}:\d{2}$/.test(c.time || '') ? c.time : '' },
      memo: typeof s.memo === 'string' ? s.memo : '',
      dresses: (Array.isArray(s.dresses) ? s.dresses : []).map(normalizeDress),
      createdAt: s.createdAt || nowISO()
    };
  }

  function loadDB() {
    try {
      var raw = localStorage.getItem(DB_KEY);
      if (!raw) return newDB();
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.tours)) return newDB();
      parsed.tours = parsed.tours.map(function (t) {
        var pick = t.pick || null;
        /* 이전 버전의 결정 기록은 1픽으로 옮겨 둔다 */
        if (!pick && t.decision && t.decision.type === 'decided' && t.decision.shopId) pick = t.decision.shopId;
        return {
          id: t.id || uid('t'),
          date: t.date || todayISO(),
          status: t.status === 'done' ? 'done' : 'active',
          shops: (Array.isArray(t.shops) ? t.shops : []).map(normalizeShop),
          pick: pick,
          createdAt: t.createdAt || nowISO(),
          updatedAt: t.updatedAt || nowISO()
        };
      });
      parsed.activeTourId = parsed.activeTourId || null;
      return parsed;
    } catch (e) {
      return newDB();
    }
  }

  var db = loadDB();
  var ui = { tool: 'flower', sel: null, pending: null, sheet: false };
  var activeFit = null;
  var fitObserver = null;
  var saveTimer = null;
  var lastKey = null;

  function setSaveState(state) {
    var els = document.querySelectorAll('[data-save-ind]');
    var text = state === 'saving' ? '저장 중' : state === 'error' ? '저장 실패' : '저장됨';
    for (var i = 0; i < els.length; i++) {
      els[i].setAttribute('data-state', state);
      els[i].textContent = text;
    }
  }
  function showSaveError(on) {
    var el = document.getElementById('save-error');
    if (el) el.hidden = !on;
  }
  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = null;
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
      setSaveState('saved');
      showSaveError(false);
      return true;
    } catch (e) {
      setSaveState('error');
      showSaveError(true);
      return false;
    }
  }
  function scheduleSave() {
    setSaveState('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 320);
  }
  function flushPendingSave() {
    if (!saveTimer) return;
    saveNow();
  }
  function draftKey(shopId) { return DRAFT_KEY + '.' + shopId; }
  function loadDraft(shopId) {
    if (!shopId) return null;
    try {
      var raw = localStorage.getItem(draftKey(shopId));
      if (!raw) return null;
      var d = JSON.parse(raw);
      if (!d || !d.data) return null;
      return d;
    } catch (e) { return null; }
  }
  function saveDraftStorage() {
    if (!activeFit || activeFit.dressId) return;
    try {
      if (isEmptyDraft(activeFit.data)) localStorage.removeItem(draftKey(activeFit.shopId));
      else localStorage.setItem(draftKey(activeFit.shopId), JSON.stringify({ shopId: activeFit.shopId, data: activeFit.data, savedAt: nowISO() }));
    } catch (e) { /* 저장 실패는 saveNow 쪽에서 표시 */ }
  }
  function clearDraftStorage(shopId) {
    if (!shopId) return;
    try { localStorage.removeItem(draftKey(shopId)); } catch (e) {}
  }

  /* ---------------------------------------------------------------- model */
  function activeTour() {
    for (var i = 0; i < db.tours.length; i++) if (db.tours[i].id === db.activeTourId) return db.tours[i];
    return null;
  }
  function latestTour() {
    if (!db.tours.length) return null;
    return db.tours.slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })[0];
  }
  function findShopById(id) {
    for (var i = 0; i < db.tours.length; i++) {
      var t = db.tours[i];
      for (var j = 0; j < t.shops.length; j++) if (t.shops[j].id === id) return { tour: t, shop: t.shops[j] };
    }
    return null;
  }
  function touchTour(t) { if (t) t.updatedAt = nowISO(); }
  function nextNumber(shop) {
    var max = 0;
    shop.dresses.forEach(function (d) { if (d.number > max) max = d.number; });
    return max + 1;
  }
  function sortedDresses(shop) {
    return shop.dresses.slice().sort(function (a, b) { return a.number - b.number; });
  }
  function dressTags(d) {
    var t = [];
    if (d.line) t.push(LINE_LABEL[d.line]);
    [d.neckline, d.fabric, d.bolero, d.condition].forEach(function (v) { if (v) t.push(v); });
    return t;
  }
  function isEmptyDraft(d) {
    return !d.line && !String(d.memo || '').trim() && (!d.actions || !d.actions.length) &&
      !d.fav && !d.hold && !d.neckline && !d.bolero && !d.fabric && !d.condition &&
      !d.lighting && !d.lace && !d.veil && d.extra == null;
  }
  function cloneActions(actions) {
    return (actions || []).map(function (a) {
      return { tool: a.tool, pts: a.pts.map(function (p) { return { x: +p.x.toFixed(5), y: +p.y.toFixed(5) }; }) };
    });
  }

  /* -------------------------------------------------------- deadline status */
  function minutesUntil(hhmm) {
    var parts = hhmm.split(':');
    var now = new Date();
    var target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +parts[0], +parts[1], 0, 0);
    return Math.round((target.getTime() - now.getTime()) / 60000);
  }
  function deadlineInfo(shop, live) {
    var b = shop.benefit || {};
    if (b.deadline) {
      if (!live) return { kind: 'fixed', label: b.deadline, sub: '', minutes: null };
      var m = minutesUntil(b.deadline);
      if (m <= 0) return { kind: 'passed', label: '마감 지남', sub: '기록한 마감 ' + b.deadline, minutes: m };
      if (m < 60) return { kind: 'soon', label: '오늘 ' + b.deadline, sub: m + '분 남음', minutes: m };
      var hh = Math.floor(m / 60), mm = m % 60;
      return { kind: 'open', label: '오늘 ' + b.deadline, sub: mm ? hh + '시간 ' + mm + '분 남음' : hh + '시간 남음', minutes: m };
    }
    if (b.deadlineDayOnly) return { kind: 'unknown', label: '미기록', sub: '당일이라고만 들음', minutes: null };
    return { kind: 'unknown', label: '미기록', sub: '', minutes: null };
  }
  function closeText(shop) {
    return shop.close && shop.close.time ? shop.close.time : '미기록';
  }

  /* ---------------------------------------------------------------- router */
  function currentRoute() {
    var h = String(location.hash || '').replace(/^#\/?/, '');
    var parts = h.split('/').filter(Boolean).map(function (p) { return decodeURIComponent(p); });
    if (parts[0] === 'tour') return { name: 'tour' };
    if (parts[0] === 'shop' && parts[1]) {
      if (parts[2] === 'conditions') return { name: 'conditions', shopId: parts[1] };
      return { name: 'shop', shopId: parts[1] };
    }
    if (parts[0] === 'fit' && parts[1]) return { name: 'fit', shopId: parts[1], dressId: parts[2] || 'new' };
    if (parts[0] === 'compare') return { name: 'compare' };
    if (parts[0] === 'past' && parts[1]) return { name: 'pastDetail', tourId: parts[1] };
    if (parts[0] === 'past') return { name: 'past' };
    return { name: 'home' };
  }
  function routeKey(r) { return [r.name, r.shopId || '', r.dressId || '', r.tourId || ''].join('|'); }
  function go(href) {
    if (location.hash === href) render();
    else location.hash = href;
  }
  function back() {
    if (history.length > 1) history.back();
    else go('#/');
  }

  /* ------------------------------------------------------- fit draft cycle */
  function blankDraft() {
    return {
      line: null, hold: false, holdReason: '', neckline: null, bolero: null, fabric: null,
      condition: null, lighting: null, lace: false, veil: false, extra: null,
      memo: '', fav: false, actions: []
    };
  }
  function ensureFit(route) {
    var f = findShopById(route.shopId);
    if (!f) return null;
    if (route.dressId && route.dressId !== 'new') {
      var dress = null;
      for (var i = 0; i < f.shop.dresses.length; i++) if (f.shop.dresses[i].id === route.dressId) dress = f.shop.dresses[i];
      if (!dress) return null;
      activeFit = {
        shopId: f.shop.id,
        dressId: dress.id,
        number: dress.number,
        existing: true,
        data: {
          line: dress.line, hold: dress.hold, holdReason: dress.holdReason,
          neckline: dress.neckline, bolero: dress.bolero, fabric: dress.fabric,
          condition: dress.condition, lighting: dress.lighting,
          lace: dress.lace, veil: dress.veil, extra: dress.extra,
          memo: dress.memo, fav: dress.fav,
          actions: (dress.drawing.actions || []).map(function (a) {
            return { tool: a.tool, pts: a.pts.map(function (p) { return { x: p.x, y: p.y }; }) };
          })
        }
      };
    } else {
      var stored = loadDraft(f.shop.id);
      var useStored = stored && stored.data;
      activeFit = {
        shopId: f.shop.id,
        dressId: null,
        number: nextNumber(f.shop),
        existing: false,
        data: useStored
          ? {
              line: LINE_KEYS.indexOf(stored.data.line) >= 0 ? stored.data.line : null,
              hold: !!stored.data.hold,
              holdReason: stored.data.holdReason || '',
              neckline: stored.data.neckline || null, bolero: stored.data.bolero || null,
              fabric: stored.data.fabric || null, condition: stored.data.condition || null,
              lighting: stored.data.lighting || null,
              lace: !!stored.data.lace, veil: !!stored.data.veil,
              extra: stored.data.extra == null ? null : +stored.data.extra,
              memo: stored.data.memo || '', fav: !!stored.data.fav,
              actions: Array.isArray(stored.data.actions) ? stored.data.actions : []
            }
          : blankDraft()
      };
    }
    return activeFit;
  }
  function applyFitToDress(fit) {
    var f = findShopById(fit.shopId);
    if (!f) return;
    var dress = null;
    for (var i = 0; i < f.shop.dresses.length; i++) if (f.shop.dresses[i].id === fit.dressId) dress = f.shop.dresses[i];
    if (!dress) return;
    var d = fit.data;
    dress.line = d.line; dress.hold = !!d.hold; dress.holdReason = d.holdReason || '';
    dress.neckline = d.neckline; dress.bolero = d.bolero; dress.fabric = d.fabric;
    dress.condition = d.condition; dress.lighting = d.lighting;
    dress.lace = !!d.lace; dress.veil = !!d.veil;
    dress.extra = d.extra == null ? null : +d.extra;
    dress.memo = d.memo; dress.fav = !!d.fav;
    dress.drawing = { version: 1, actions: cloneActions(d.actions) };
    dress.updatedAt = nowISO();
  }
  function commitFit() {
    if (!activeFit) return true;
    var fitShop = activeFit.shopId;
    var f = findShopById(fitShop);
    if (!f) { activeFit = null; clearDraftStorage(fitShop); return true; }
    var empty = isEmptyDraft(activeFit.data);
    var ok = true;

    if (activeFit.dressId) {
      var dress = null;
      for (var j = 0; j < f.shop.dresses.length; j++) if (f.shop.dresses[j].id === activeFit.dressId) dress = f.shop.dresses[j];
      if (dress) {
        applyFitToDress(activeFit);
        touchTour(f.tour);
        ok = saveNow();
      }
    } else if (!empty) {
      var d = activeFit.data;
      var created = {
        id: uid('d'),
        number: nextNumber(f.shop),
        line: d.line, hold: !!d.hold, holdReason: d.holdReason || '',
        neckline: d.neckline, bolero: d.bolero, fabric: d.fabric,
        condition: d.condition, lighting: d.lighting,
        lace: !!d.lace, veil: !!d.veil,
        extra: d.extra == null ? null : +d.extra,
        memo: d.memo, fav: !!d.fav,
        drawing: { version: 1, actions: cloneActions(d.actions) },
        createdAt: nowISO(), updatedAt: nowISO()
      };
      f.shop.dresses.push(created);
      touchTour(f.tour);
      ok = saveNow();
      /* 저장에 실패하면 방금 넣은 벌을 돌려놓아, 다시 시도해도 같은 벌이 두 번 생기지 않는다. */
      if (!ok) {
        var at = f.shop.dresses.indexOf(created);
        if (at >= 0) f.shop.dresses.splice(at, 1);
      }
    }
    if (ok) {
      activeFit = null;
      clearDraftStorage(fitShop);
    }
    return ok;
  }
  function flushFit() {
    if (!activeFit) return true;
    commitFit();
    return true;
  }
  function snapshotFit() {
    if (!activeFit) return;
    if (activeFit.dressId) {
      applyFitToDress(activeFit);
      var f = findShopById(activeFit.shopId);
      touchTour(f ? f.tour : null);
      scheduleSave();
    } else {
      saveDraftStorage();
      setSaveState('saved');
    }
  }

  /* ---------------------------------------------------------------- topbar */
  function topbar(title, backHref, right) {
    return '<header class="topbar">' +
      '<div class="topbar-side"><button class="icon-btn" data-act="go" data-href="' + esc(backHref || '#/') + '" aria-label="뒤로">' + SVG.back + '</button></div>' +
      '<div class="topbar-title">' + esc(title) + '</div>' +
      '<div class="topbar-side topbar-side--end">' +
        (right === 'help'
          ? '<button class="icon-btn" data-act="help" aria-label="사용법">' + SVG.help + '</button>'
          : '<span class="save-ind" data-save-ind data-state="saved">저장됨</span>') +
      '</div>' +
      '</header>';
  }

  /* ---------------------------------------------------------------- views */
  function homeArt() {
    return '<img class="home-dress" src="assets/sketch_aline.png" alt="" width="104" height="143" decoding="async">';
  }

  function viewHome() {
    var tour = activeTour();
    var past = db.tours.filter(function (t) { return t.status === 'done'; });
    var dressCount = tour ? tour.shops.reduce(function (n, s) { return n + s.dresses.length; }, 0) : 0;
    return '<div class="screen home">' +
      '<div class="brandbar"><span class="wordmark">DRÉTOUR</span><span class="wordmark-kr">드투어</span>' +
        '<span class="brand-date">' + esc(fmtToday()) + '</span></div>' +
      '<div class="hero">' +
        '<h1>입어 본 드레스를<br>라인 도안에 남기고,<br>오늘 샵을 고릅니다.</h1>' +
      '</div>' +
      '<div class="home-art">' + homeArt() + '</div>' +
      (tour ? '<div class="resume-card">' +
        '<div class="kicker">이어 쓸 투어</div>' +
        '<div class="resume-title">' + esc(fmtDate(tour.date)) + ' · ' + tour.shops.length + '곳</div>' +
        '<div class="resume-sub">' + (dressCount ? '드레스 ' + dressCount + '벌 기록' : '아직 기록한 드레스는 없어요') + '</div>' +
      '</div>' : '') +
      '<div class="home-actions">' +
        '<button class="btn btn-primary" data-act="' + (tour ? 'resume' : 'start') + '">' + (tour ? '오늘 투어 이어서' : '투어 시작') + '</button>' +
        '<button class="btn btn-quiet" data-act="go" data-href="#/past">지난 투어' + (past.length ? '<span class="count">' + past.length + '</span>' : '') + '</button>' +
      '</div>' +
      '<p class="home-foot">이 기기에만 저장돼요.</p>' +
      '</div>';
  }

  function shopCard(shop, idx) {
    var favs = shop.dresses.filter(function (d) { return d.fav; }).length;
    var first = sortedDresses(shop)[0];
    var quotes = shop.quote.base != null ? won(shop.quote.base) : '견적 미기록';
    return '<button class="shop-card" data-act="go" data-href="#/shop/' + shop.id + '">' +
      (first && first.line ? '<canvas class="thumb" data-thumb-shop="' + shop.id + '" data-thumb-dress="' + first.id + '"></canvas>' : '<div class="thumb thumb--empty"></div>') +
      '<div class="shop-card-body">' +
        '<div class="shop-card-top"><span class="shop-name">' + esc(shop.name) + '</span><span class="shop-order">' + (idx + 1) + '번째</span></div>' +
        '<div class="shop-meta">' + (shop.dresses.length ? '드레스 ' + shop.dresses.length + '벌' + (favs ? ' · 찜 ' + favs : '') : '아직 기록한 드레스 없음') + '</div>' +
        '<div class="shop-meta">' + esc(quotes) + '</div>' +
      '</div>' +
      '<span class="chev">›</span>' +
      '</button>';
  }

  function viewTour() {
    var tour = activeTour();
    if (!tour) {
      return '<div class="screen screen--flush">' + topbar('오늘 투어', '#/') +
        '<div class="empty-card" style="margin-top:28px">오늘 투어가 아직 없어요.</div>' +
        '<div class="stack" style="margin-top:16px"><button class="btn btn-outline" data-act="start">투어 시작</button></div></div>';
    }
    return '<div class="screen">' +
      topbar('오늘 투어', '#/') +
      '<p class="dateline">' + esc(fmtDate(tour.date)) + ' · 방문 예정 ' + tour.shops.length + '곳</p>' +
      (tour.shops.length
        ? '<div class="shop-list">' + tour.shops.map(shopCard).join('') + '</div>'
        : '<div class="empty-card">아직 방문 예정 샵이 없어요.</div>') +
      '<div class="add-shop">' +
        '<input id="shop-name-input" class="input" type="text" placeholder="방문 예정 샵 이름" autocomplete="off" enterkeyhint="done">' +
        '<button class="btn btn-outline" data-act="add-shop">추가</button>' +
      '</div>' +
      '<div class="bottombar">' +
        '<button class="btn btn-quiet" data-act="end-tour">투어 마치기</button>' +
        '<button class="btn btn-primary" data-act="go" data-href="#/compare">샵 비교</button>' +
      '</div>' +
      '</div>';
  }

  function viewShop(shopId) {
    var f = findShopById(shopId);
    if (!f) return null;
    var shop = f.shop;
    var dl = deadlineInfo(shop, f.tour.status !== 'done');
    var dresses = sortedDresses(shop);
    var favs = dresses.filter(function (d) { return d.fav; }).length;

    var rows = dresses.map(function (d) {
      var tags = dressTags(d);
      var sub = tags.length ? tags.join(' · ') : (d.memo ? '메모만 남김' : '메모만 남김');
      return '<button class="dress-row" data-act="go" data-href="#/fit/' + shop.id + '/' + d.id + '">' +
        (d.line ? '<canvas class="thumb thumb-sm" data-thumb-shop="' + shop.id + '" data-thumb-dress="' + d.id + '"></canvas>' : '<div class="thumb thumb-sm thumb--empty"><span>메모</span></div>') +
        '<div class="dress-body">' +
          '<div class="dress-title">드레스 ' + pad2(d.number) +
            (d.fav ? '<span class="heart">' + SVG.heartFill + '</span>' : '') +
            (d.hold ? '<span class="mini-hold">보관 중</span>' : '') +
          '</div>' +
          '<div class="dress-sub">' + esc(sub) + '</div>' +
          (d.memo ? '<div class="dress-memo">' + esc(d.memo) + '</div>' : '') +
        '</div>' +
        '<span class="chev">›</span>' +
        '</button>';
    }).join('');

    return '<div class="screen">' +
      topbar(shop.name, '#/tour') +
      '<p class="dateline shop-line">' + (shop.order) + '번째 샵 · 드레스 ' + dresses.length + '벌' + (favs ? ' · 찜 ' + favs : '') + '</p>' +
      '<button class="card cond-card" data-act="go" data-href="#/shop/' + shop.id + '/conditions">' +
        '<div class="row-between"><span class="card-title">샵 조건</span><span class="chev">›</span></div>' +
        '<div class="cond-row"><span class="cond-k">기본 견적</span><span class="cond-v">' + won(shop.quote.base) + (shop.quote.extra != null ? ' · 추가금 ' + won(shop.quote.extra) : '') + '</span></div>' +
        '<div class="cond-row"><span class="cond-k">혜택 마감</span><span class="cond-v' + (dl.kind === 'passed' ? ' is-warn' : '') + '">' + esc(dl.label) + '</span></div>' +
        '<div class="cond-row"><span class="cond-k">영업 종료</span><span class="cond-v">' + esc(closeText(shop)) + '</span></div>' +
      '</button>' +
      (dresses.length ? '<div class="dress-list">' + rows + '</div>' : '<div class="empty-card" style="margin-bottom:16px">아직 기록한 드레스가 없어요.</div>') +
      '<div class="stack">' +
        '<button class="btn btn-primary" data-act="new-dress" data-shop="' + shop.id + '">새 드레스</button>' +
        '<button class="btn btn-quiet" data-act="go" data-href="#/compare">다른 샵과 비교</button>' +
      '</div>' +
      '</div>';
  }

  function lineIcon(key) {
    return '<img class="line-chip-img" src="assets/chip_' + key + '.png" alt="" decoding="async" width="30" height="36">';
  }

  function viewFit() {
    if (!activeFit) return null;
    var f = findShopById(activeFit.shopId);
    if (!f) return null;
    var shop = f.shop, d = activeFit.data;

    var lineChips = LINE_KEYS.map(function (k) {
      return '<button class="line-chip' + (d.line === k ? ' is-on' : '') + '" data-act="line" data-line="' + k + '" aria-pressed="' + (d.line === k) + '">' +
        lineIcon(k) + '<span>' + LINE_LABEL[k] + '</span></button>';
    }).join('');

    var toolChips = TOOLS.map(function (t) {
      var on = (t.key === 'lace' && d.lace) || (t.key === 'veil' && d.veil) || (t.key !== 'lace' && t.key !== 'veil' && ui.tool === t.key && t.key !== 'undo' && t.key !== 'clear');
      var disabled = (t.key === 'undo' || t.key === 'clear') && !d.actions.length;
      return '<button class="tool-chip' + (on ? ' is-on' : '') + '" data-act="tool" data-tool="' + t.key + '" aria-pressed="' + on + '"' + (disabled ? ' disabled' : '') + '>' +
        (t.icon ? '<span class="ti">' + SVG[t.icon] + '</span>' : '') + '<span>' + t.label + '</span></button>';
    }).join('');

    var stage = d.line
      ? '<canvas id="base" class="stage-canvas"></canvas>' +
        '<canvas id="ink" class="stage-canvas layer-ink"></canvas>' +
        '<span class="stage-tag">' + (d.lace ? '레이스 · ' : '') + LINE_LABEL[d.line] + (d.veil ? ' · 베일' : '') + '</span>'
      : '<div class="stage-empty">' +
          '<span class="empty-line"></span>' +
          '<p>라인을 고르면 도안이 떠요</p>' +
        '</div>';

    return '<div class="fit-screen">' +
      '<header class="fit-top">' +
        '<button class="icon-btn" data-act="go" data-href="#/shop/' + shop.id + '" aria-label="뒤로">' + SVG.back + '</button>' +
        '<div class="fit-title">' + esc(shop.name) + '<span class="dot">·</span>드레스 ' + pad2(activeFit.number) + '</div>' +
        '<button class="hold-pill' + (d.hold ? ' is-on' : '') + '" data-act="hold" aria-pressed="' + (!!d.hold) + '">' + (d.hold ? '보관 중' : '보관') + '</button>' +
        '<button class="heart-btn' + (d.fav ? ' is-on' : '') + '" data-act="fav" aria-label="찜" aria-pressed="' + (!!d.fav) + '">' + (d.fav ? SVG.heartFill : SVG.heart) + '</button>' +
      '</header>' +
      '<div class="stage">' + stage + '</div>' +
      '<div class="fit-bar">' +
        '<div class="line-row">' + lineChips + '</div>' +
        '<div class="tool-row">' + toolChips + '</div>' +
      '</div>' +
      '<div class="quick-bar">' +
        '<span class="qb-icon">' + SVG.memo + '</span>' +
        '<input id="memo" class="qb-input" type="text" placeholder="빠른 메모" value="' + esc(d.memo) + '" autocomplete="off">' +
        '<span class="qb-div"></span>' +
        '<span class="qb-icon">' + SVG.won + '</span>' +
        '<input id="extra" class="qb-extra" type="text" inputmode="numeric" placeholder="추가금" value="' + (d.extra == null ? '' : d.extra.toLocaleString('ko-KR')) + '">' +
        '<button class="qb-detail" data-act="sheet-open">상세</button>' +
      '</div>' +
      '<div class="fit-foot">' +
        '<span class="save-ind" data-save-ind data-state="saved">저장됨</span>' +
        '<button class="next-link" data-act="next-dress">다음 드레스 ›</button>' +
      '</div>' +
      '</div>';
  }

  function viewConditions(shopId) {
    var f = findShopById(shopId);
    if (!f) return null;
    var shop = f.shop;
    var b = shop.benefit;
    return '<div class="screen screen--flush">' +
      topbar('샵 조건', '#/shop/' + shop.id) +
      '<p class="dateline">' + esc(shop.name) + '</p>' +

      '<div class="field">' +
        '<label class="field-label" for="f-base">기본 견적</label>' +
        '<div class="field-row"><input id="f-base" class="input num" data-cond="base" data-shop="' + shop.id + '" type="text" inputmode="numeric" placeholder="예: 1,800,000" value="' + (shop.quote.base == null ? '' : shop.quote.base.toLocaleString('ko-KR')) + '"><span class="input-affix">원</span></div>' +
      '</div>' +

      '<div class="field">' +
        '<label class="field-label" for="f-extra">추가금</label>' +
        '<div class="field-row"><input id="f-extra" class="input num" data-cond="extra" data-shop="' + shop.id + '" type="text" inputmode="numeric" placeholder="예: 100,000" value="' + (shop.quote.extra == null ? '' : shop.quote.extra.toLocaleString('ko-KR')) + '"><span class="input-affix">원</span></div>' +
      '</div>' +

      '<div class="field">' +
        '<label class="field-label" for="f-deadline">혜택 마감</label>' +
        '<input id="f-deadline" class="input" data-cond="deadline" data-shop="' + shop.id + '" type="time" value="' + esc(b.deadline) + '">' +
        '<label class="check"><input type="checkbox" data-cond="deadlineDayOnly" data-shop="' + shop.id + '"' + (b.deadlineDayOnly ? ' checked' : '') + '> 당일이라고만 들음</label>' +
        '<div class="cond-preview" data-cond-preview="' + shop.id + '">' + condPreviewHTML(shop) + '</div>' +
      '</div>' +

      '<div class="field">' +
        '<label class="field-label" for="f-close">샵 영업 종료</label>' +
        '<input id="f-close" class="input" data-cond="close" data-shop="' + shop.id + '" type="time" value="' + esc(shop.close.time) + '">' +
      '</div>' +

      '<div class="field">' +
        '<label class="field-label" for="f-benefit">혜택 내용</label>' +
        '<input id="f-benefit" class="input" data-cond="benefitText" data-shop="' + shop.id + '" type="text" placeholder="예: 추가금 10만 원 할인" value="' + esc(b.text) + '">' +
      '</div>' +

      '<div class="field">' +
        '<label class="field-label" for="f-memo">결정 전 확인할 사항</label>' +
        '<textarea id="f-memo" class="input textarea" data-cond="memo" data-shop="' + shop.id + '" rows="3" placeholder="예: 수선 범위, 헬퍼비 별도 여부, 드레스 보관 기간">' + esc(shop.memo) + '</textarea>' +
      '</div>' +
      '</div>';
  }

  function condPreviewHTML(shop) {
    var dl = deadlineInfo(shop, true);
    var cls = dl.kind === 'passed' ? 'warn' : '';
    return '<strong class="' + cls + '">혜택 마감 ' + esc(dl.label) + '</strong>' +
      (dl.sub ? ' · ' + esc(dl.sub) : '') +
      '<br><span class="muted">영업 종료 ' + esc(closeText(shop)) + '</span>' +
      (dl.kind === 'passed' ? '<br><span class="warn">입력한 마감이 이미 지났어요.</span>' : '');
  }

  /* -------------------------------------------------------------- compare */
  function featuredDress(shop) {
    var ds = sortedDresses(shop);
    var fav = ds.filter(function (d) { return d.fav; })[0];
    return fav || ds[0] || null;
  }

  function pickedShopId(tour) {
    if (!tour || !tour.pick) return null;
    return tour.shops.some(function (s) { return s.id === tour.pick; }) ? tour.pick : null;
  }

  /* 비교 중인 샵 중 가장 급한 혜택 마감 */
  function nearestDeadline(shops) {
    var best = null;
    shops.forEach(function (s) {
      if (!s.benefit || !s.benefit.deadline) return;
      var m = minutesUntil(s.benefit.deadline);
      if (m > 0 && (!best || m < best.m)) best = { shop: s, m: m };
    });
    return best;
  }
  function minutesLabel(m) {
    if (m < 60) return m + '분 남음';
    var hh = Math.floor(m / 60), mm = m % 60;
    return mm ? hh + '시간 ' + mm + '분 남음' : hh + '시간 남음';
  }

  function viewCompare() {
    var tour = activeTour() || latestTour();
    if (!tour || !tour.shops.length) {
      return '<div class="screen screen--flush">' + topbar('샵 비교', '#/tour') +
        '<div class="empty-card" style="margin-top:24px">비교할 샵이 아직 없어요.</div>' +
        '<div class="stack" style="margin-top:16px"><button class="btn btn-outline" data-act="go" data-href="#/tour">오늘 투어로 가기</button></div></div>';
    }
    var shops = tour.shops;
    var live = tour.status !== 'done';
    var pick = pickedShopId(tour);

    var sel = (ui.sel ? [ui.sel] : []).filter(function (id) { return shops.some(function (s) { return s.id === id; }); });
    if (!sel.length) sel = [shops[0].id];
    ui.sel = sel[0];

    var picked = shops.filter(function (s) { return sel.indexOf(s.id) >= 0; });
    if (shops.length > 1 && picked.length === 1) {
      var lead = picked[0];
      var others = shops.filter(function (s) { return s.id !== lead.id; });
      picked = [lead, others[0]];
    }
    picked = shops.filter(function (s) { return picked.some(function (x) { return x.id === s.id; }); });
    if (picked.length > 2) picked = picked.slice(0, 2);

    var pickChips = shops.length > 2
      ? '<div class="cmp-pickrow">' + shops.map(function (s) {
          var on = picked.some(function (p) { return p.id === s.id; });
          return '<button class="chip chip-sm' + (on ? ' is-on' : '') + '" data-act="cmp-pick" data-id="' + s.id + '">' + esc(s.name) + '</button>';
        }).join('') + '</div>'
      : '';

    var nearest = live ? nearestDeadline(picked) : null;
    var banner = nearest
      ? '<button class="cmp-banner" data-act="go" data-href="#/shop/' + nearest.shop.id + '/conditions">' +
          '<span class="cmp-banner-ico">' + SVG.clock + '</span>' +
          '<span class="cmp-banner-k">혜택 마감</span>' +
          '<span class="cmp-banner-v">' + esc(minutesLabel(nearest.m)) + '</span>' +
          '<span class="cmp-banner-s">' + esc(nearest.shop.name) + '</span>' +
          '<span class="chev">›</span>' +
        '</button>'
      : '';

    function card(shop, idx) {
      var dress = featuredDress(shop);
      var dl = deadlineInfo(shop, live);
      var isPick = shop.id === pick;
      var extra = dress && dress.extra != null ? dress.extra : shop.quote.extra;
      var rest = sortedDresses(shop).filter(function (d) { return !dress || d.id !== dress.id; });
      var tags = dress ? dressTags(dress).slice(0, 3) : [];

      return '<article class="cmp-card' + (isPick ? ' is-pick' : '') + '" data-card="' + shop.id + '">' +
        '<div class="cmp-card-top">' +
          '<span class="idx">' + (idx + 1) + '</span>' +
          '<span class="cmp-name">' + esc(shop.name) + '</span>' +
        '</div>' +
        (dress && dress.line
          ? '<div class="cmp-art"><img class="cmp-img" src="assets/card_' + dress.line + '.png" alt="' + esc(LINE_LABEL[dress.line]) + ' 도안" decoding="async"></div>'
          : '<div class="cmp-art cmp-art--empty"><span>기록한 드레스가<br>아직 없어요</span></div>') +
        '<div class="cmp-dress">' + (dress ? '드레스 ' + pad2(dress.number) + (dress.line ? '<span class="dot">·</span>' + LINE_LABEL[dress.line] : '') : '라인 미선택') +
          (dress && dress.hold ? '<span class="mini-hold">보관 중</span>' : '') + '</div>' +
        (dress && dress.memo ? '<div class="cmp-memo">“' + esc(dress.memo) + '”</div>' : '<div class="cmp-memo cmp-memo--none">메모 없음</div>') +
        '<div class="cmp-price">' + won(shop.quote.base) +
          '<span class="extra">추가금 ' + won(extra) + '</span></div>' +
        (tags.length ? '<div class="cmp-tags">' + tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>' : '<div class="cmp-tags"></div>') +
        '<div class="cmp-rows">' +
          '<div class="cmp-row"><span>혜택 마감</span><span class="val' + (dl.kind === 'passed' ? ' is-warn' : '') + '">' + esc(dl.label) + '</span></div>' +
          '<div class="cmp-row"><span>영업 종료</span><span class="val">' + esc(closeText(shop)) + '</span></div>' +
        '</div>' +
        (rest.length ? '<details class="details"><summary>다른 ' + rest.length + '벌</summary><div class="details-body">' +
          rest.map(function (d) {
            return '<div class="r"><strong>' + pad2(d.number) + '</strong> ' + esc(d.line ? LINE_LABEL[d.line] : '라인 미선택') +
              (d.memo ? '<br>“' + esc(d.memo) + '”' : '') + '</div>';
          }).join('') + '</div></details>' : '') +
        '<button class="cmp-pick' + (isPick ? ' is-on' : '') + '" data-act="pick" data-id="' + shop.id + '" aria-pressed="' + isPick + '">' +
          (isPick ? SVG.starFill : SVG.star) + '<span>1픽</span></button>' +
        '</article>';
    }

    return '<div class="screen compare">' +
      topbar('샵 비교 · 오늘 투어', '#/tour', 'help') +
      banner +
      '<p class="dateline">' + esc(fmtDate(tour.date)) + ' · ' + picked.length + '곳 비교' + (tour.status === 'done' ? ' · 지난 투어' : '') + '</p>' +
      pickChips +
      '<div class="cmp-cards' + (picked.length === 1 ? ' cmp-cards--one' : '') + '">' + picked.map(card).join('') + '</div>' +
      (shops.length < 2
        ? '<div class="empty-card" style="margin-top:14px">비교할 샵이 한 곳뿐이에요.</div>' +
          '<div class="stack" style="margin-top:12px"><button class="btn btn-outline" data-act="go" data-href="#/tour">오늘 투어에 샵 추가</button></div>'
        : '') +
      (tour.status === 'done' ? '' :
        '<div class="cmp-more">' +
          '<button class="btn btn-outline" data-act="go" data-href="#/tour">샵 더 추가</button>' +
          '<button class="btn btn-quiet" data-act="end-tour">투어 마치기</button>' +
        '</div>') +
      (tour.status === 'done' ? '' :
        '<div class="cmp-actions">' +
          '<button class="btn btn-primary cmp-save" data-act="save-summary">' + SVG.download + '요약 카드 저장</button>' +
          '<button class="btn btn-outline cmp-copy" data-act="copy-summary">' + SVG.copy + '내용 복사</button>' +
        '</div>') +
      '</div>';
  }

  /* ---------------------------------------------------- 전화·카톡용 요약 글 */
  function summaryLines(tour, shops) {
    var pick = pickedShopId(tour);
    var pickedShop = shops.filter(function (s) { return s.id === pick; })[0];
    var out = [];
    out.push('드레스 투어 · ' + fmtDate(tour.date));
    out.push(pickedShop ? '1픽 ★ ' + pickedShop.name : '1픽 아직 없음');
    shops.forEach(function (s) {
      var d = featuredDress(s);
      var dl = deadlineInfo(s, tour.status !== 'done');
      out.push('');
      out.push('[' + s.name + ']');
      out.push('견적 ' + won(s.quote.base) +
        ' · 추가금 ' + won(d && d.extra != null ? d.extra : s.quote.extra));
      if (d) out.push('드레스 ' + pad2(d.number) + (d.line ? ' · ' + LINE_LABEL[d.line] : ''));
      if (d && d.memo) out.push('메모: ' + d.memo);
      out.push('혜택 마감 ' + dl.label + ' · 영업 종료 ' + closeText(s));
    });
    out.push('');
    out.push('— 드투어에서 정리');
    return out;
  }
  function summaryText(tour, shops) {
    return summaryLines(tour, shops).join('\n');
  }

  /* ------------------------------------------- 요약 카드 PNG (저장용) */
  function buildSummaryCanvas(tour, shops) {
    var W = 900, H = 1064, dpr = 2;
    var c = document.createElement('canvas');
    c.width = W * dpr;
    c.height = H * dpr;
    var ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);

    var FONT = '"Noto Sans CJK KR","Apple SD Gothic Neo","Pretendard",-apple-system,sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    /* 종이 카드 */
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ececea';
    ctx.lineWidth = 2;
    roundRect(ctx, 34, 34, W - 68, H - 68, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#18181b';
    ctx.textAlign = 'left';
    ctx.font = '700 15px ' + FONT;
    ctx.fillText('DRÉTOUR', 70, 92);

    ctx.fillStyle = '#8b8b90';
    ctx.font = '400 15px ' + FONT;
    ctx.letterSpacing = '1px';
    ctx.fillText(fmtDate(tour.date) + ' · 드레스 투어', 70, 120);
    ctx.letterSpacing = '0px';

    ctx.fillStyle = '#18181b';
    ctx.font = '700 42px ' + FONT;
    ctx.fillText('오늘의 샵 비교', 68, 186);

    var pick = pickedShopId(tour);
    var pickedShop = shops.filter(function (s) { return s.id === pick; })[0];
    if (pickedShop) {
      ctx.fillStyle = '#f2f2f0';
      ctx.strokeStyle = '#dcdcd9';
      roundRect(ctx, 68, 240, 250, 40, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#18181b';
      ctx.font = '700 17px ' + FONT;
      ctx.fillText('★ 1픽 · ' + pickedShop.name, 84, 268);
    }

    /* 두 칸 */
    var cols = shops.slice(0, 2);
    var colW = 372, gap = 20;
    var startX = 70;
    var top = pickedShop ? 306 : 258;
    cols.forEach(function (s, i) {
      var x = startX + i * (colW + gap);
      var y = top;
      var d = featuredDress(s);
      var dl = deadlineInfo(s, tour.status !== 'done');
      var extra = d && d.extra != null ? d.extra : s.quote.extra;

      ctx.fillStyle = '#f7f7f6';
      ctx.strokeStyle = '#ececea';
      roundRect(ctx, x, y, colW, 616, 18);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#18181b';
      ctx.font = '700 23px ' + FONT;
      ctx.fillText(s.name, x + 24, y + 46);

      /* 도안 */
      var im = d && d.line ? sketchImg[d.line] : null;
      var ax = x + 24, ay = y + 70, aw = colW - 48, ah = 320;
      if (im) {
        var bx = sketchMeta && sketchMeta[d.line] && sketchMeta[d.line].box;
        var sx = 0, sy = 0, sw = SKETCH_W, sh = SKETCH_H;
        if (bx) { sx = bx[0] * SKETCH_W; sy = bx[1] * SKETCH_H; sw = bx[2] * SKETCH_W; sh = bx[3] * SKETCH_H; }
        var k = Math.min(aw / sw, ah / sh);
        var dx = ax + (aw - sw * k) / 2, dy = ay + (ah - sh * k) / 2, dw2 = sw * k, dh2 = sh * k;
        ctx.drawImage(im, sx, sy, sw, sh, dx, dy, dw2, dh2);
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.drawImage(im, sx, sy, sw, sh, dx, dy, dw2, dh2);
        ctx.restore();
      } else {
        ctx.fillStyle = '#b4b4b8';
        ctx.font = '400 15px ' + FONT;
        ctx.fillText('기록한 드레스 없음', ax + 12, ay + 60);
      }

      var ty = ay + ah + 34;
      ctx.fillStyle = '#52525b';
      ctx.font = '600 18px ' + FONT;
      ctx.fillText(d ? '드레스 ' + pad2(d.number) + (d.line ? ' · ' + LINE_LABEL[d.line] : '') : '라인 미선택', ax, ty);
      ty += 44;
      ctx.fillStyle = '#18181b';
      ctx.font = '700 27px ' + FONT;
      ctx.fillText(won(s.quote.base), ax, ty);
      ctx.fillStyle = '#8b8b90';
      ctx.font = '400 15px ' + FONT;
      ctx.fillText('추가금 ' + won(extra), ax, ty + 24);

      ty += 54;
      line(ctx, ax, ty, colW - 48, '#ececea');
      ty += 26;
      ctx.fillStyle = '#52525b';
      ctx.font = '400 15px ' + FONT;
      ctx.fillText(clipText(ctx, d && d.memo ? '“' + d.memo + '”' : '메모 없음', colW - 48), ax, ty);
      ty += 34;
      ctx.fillStyle = '#8b8b90';
      ctx.fillText('혜택 마감', ax, ty);
      ctx.fillStyle = dl.kind === 'passed' ? '#a1483a' : '#52525b';
      ctx.textAlign = 'right';
      ctx.fillText(dl.label, x + colW - 24, ty);
      ty += 26;
      ctx.fillStyle = '#8b8b90';
      ctx.textAlign = 'left';
      ctx.fillText('영업 종료', ax, ty);
      ctx.fillStyle = '#52525b';
      ctx.textAlign = 'right';
      ctx.fillText(closeText(s), x + colW - 24, ty);
      ctx.textAlign = 'left';
    });

    /* 두 곳 이상이면 나머지 한 줄 */
    if (shops.length > 2) {
      ctx.fillStyle = '#8b8b90';
      ctx.font = '400 15px ' + FONT;
      ctx.fillText('외 ' + (shops.length - 2) + '곳 — ' + shops.slice(2).map(function (s) { return s.name; }).join(' · '), 70, top + 650);
    }

    ctx.fillStyle = '#b4b4b8';
    ctx.font = '400 14px ' + FONT;
    ctx.fillText('드투어 · ' + String(tour.date || '').replace(/-/g, '.'), 70, H - 52);

    return c;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function line(ctx, x, y, w, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.stroke();
  }
  function clipText(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    var t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t + '…';
  }

  /* ----------------------------------------------------------------- past */
  function viewPast() {
    var past = db.tours.filter(function (t) { return t.status === 'done'; })
      .sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); });
    return '<div class="screen screen--flush">' + topbar('지난 투어', '#/') +
      (past.length ? past.map(function (t) {
        var pid = pickedShopId(t);
        var ps = pid ? t.shops.filter(function (x) { return x.id === pid; })[0] : null;
        var dec = ps ? '1픽 · ' + ps.name : '1픽 없음';
        var dc = t.shops.reduce(function (n, s) { return n + s.dresses.length; }, 0);
        return '<button class="tour-card" data-act="go" data-href="#/past/' + t.id + '">' +
          '<div class="d">' + esc(fmtDate(t.date)) + '</div>' +
          '<div class="m">샵 ' + t.shops.length + '곳 · 드레스 ' + dc + '벌</div>' +
          '<div class="dec">' + esc(dec) + '</div>' +
          '</button>';
      }).join('') : '<div class="empty-card" style="margin-top:20px">아직 지난 투어가 없어요.</div>') +
      '</div>';
  }

  function viewPastDetail(tourId) {
    var tour = db.tours.filter(function (t) { return t.id === tourId; })[0];
    if (!tour) return null;
    var pid = pickedShopId(tour);
    var ps = pid ? tour.shops.filter(function (x) { return x.id === pid; })[0] : null;
    var dec = ps ? '1픽 · ' + ps.name : '1픽 없음';
    var shops = tour.shops.map(function (s) {
      var dl = deadlineInfo(s, false);
      var dresses = sortedDresses(s).map(function (d) {
        return '<div class="dress-row dress-row--static">' +
          (d.line ? '<canvas class="thumb thumb-sm" data-thumb-shop="' + s.id + '" data-thumb-dress="' + d.id + '"></canvas>' : '<div class="thumb thumb-sm thumb--empty"><span>메모</span></div>') +
          '<div class="dress-body">' +
            '<div class="dress-title">드레스 ' + pad2(d.number) + (d.fav ? '<span class="heart">' + SVG.heartFill + '</span>' : '') +
              (d.hold ? '<span class="mini-hold">보관 중</span>' : '') + '</div>' +
            '<div class="dress-sub">' + esc(dressTags(d).join(' · ') || '라인 미선택') + '</div>' +
            (d.memo ? '<div class="dress-memo">' + esc(d.memo) + '</div>' : '') +
          '</div>' +
          '</div>';
      }).join('');
      return '<div class="past-shop">' +
        '<h3>' + esc(s.name) + '</h3>' +
        '<div class="cond-row"><span class="cond-k">기본 견적</span><span class="cond-v">' + won(s.quote.base) + '</span></div>' +
        '<div class="cond-row"><span class="cond-k">추가금</span><span class="cond-v">' + won(s.quote.extra) + '</span></div>' +
        '<div class="cond-row"><span class="cond-k">혜택 마감</span><span class="cond-v">' + esc(dl.label) + '</span></div>' +
        '<div class="cond-row"><span class="cond-k">영업 종료</span><span class="cond-v">' + esc(closeText(s)) + '</span></div>' +
        (dresses ? '<div class="dress-list" style="margin:12px 0 0">' + dresses + '</div>' : '<p class="tiny" style="margin-top:10px">기록한 드레스 없음</p>') +
        '</div>';
    }).join('');

    return '<div class="screen screen--flush">' + topbar('지난 투어', '#/past') +
      '<p class="dateline">' + esc(fmtDate(tour.date)) + ' · 샵 ' + tour.shops.length + '곳</p>' +
      '<div class="decided" style="margin-bottom:14px">' +
        '<span class="decided-k">오늘의 1픽</span><span class="decided-v">' + esc(dec) + '</span>' +
      '</div>' +
      shops +
      '</div>';
  }

  /* --------------------------------------------------------------- canvases */
  function sizeCanvas(cv, w, h) {
    var dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  /* ------------------------------------------------------- sketch assets */
  var SKETCH_W = 800, SKETCH_H = 1100;
  var sketchImg = {};        /* line -> Image (로드된 것만) */
  var chipImg = {};          /* line -> 작은 칩용 도안 (선을 진하게) */
  var sketchMeta = null;     /* assets/sketch_meta.json — 밑단·넥라인 윤곽 */
  var veilImg = null;

  function loadSketchAssets() {
    LINE_KEYS.forEach(function (k) {
      if (!sketchImg[k]) {
        var im = new Image();
        im.decoding = 'async';
        im.onload = function () { sketchImg[k] = im; repaintSketches(); };
        im.src = 'assets/sketch_' + k + '.png';
      }
      if (!chipImg[k]) {
        var chip = new Image();
        chip.decoding = 'async';
        chip.onload = function () { chipImg[k] = chip; paintThumbs(); };
        chip.src = 'assets/chip_' + k + '.png';
      }
    });
    var veil = new Image();
    veil.onload = function () { veilImg = veil; repaintSketches(); };
    veil.src = 'assets/veil_neutral.png';
    fetch('assets/sketch_meta.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) { if (m) { sketchMeta = m; repaintSketches(); } })
      .catch(function () {});
  }

  /* 800x1100 스케치에서 드레스 부분을 캔버스에 앉힌다 */
  function frameOf(line, w, h, opts) {
    var pad = opts && opts.thumb ? 0.06 : 0.05;
    var box = (sketchMeta && sketchMeta[line] && sketchMeta[line].box) || [0, 0, 1, 1];
    var bw = box[2] * SKETCH_W, bh = box[3] * SKETCH_H;
    var s = Math.min((w * (1 - pad)) / bw, (h * (1 - pad)) / bh);
    return {
      s: s,
      ox: (w - bw * s) / 2 - box[0] * SKETCH_W * s,
      oy: (h - bh * s) / 2 - box[1] * SKETCH_H * s
    };
  }

  function drawSketch(ctx, w, h, line, opts) {
    var im = sketchImg[line];
    if (!im) return null;
    var t = frameOf(line, w, h, opts);
    ctx.drawImage(im, t.ox, t.oy, SKETCH_W * t.s, SKETCH_H * t.s);
    if (opts && opts.boost) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.drawImage(im, t.ox, t.oy, SKETCH_W * t.s, SKETCH_H * t.s);
      ctx.restore();
    }
    return t;
  }

  /* 작은 썸네일 — 종이 여백을 잘라 드레스만 크게 */
  function drawSketchThumb(ctx, w, h, line) {
    var chip = chipImg[line];
    if (chip) {
      var k = Math.min(w * 0.94 / chip.naturalWidth, h * 0.94 / chip.naturalHeight);
      ctx.drawImage(chip, (w - chip.naturalWidth * k) / 2, (h - chip.naturalHeight * k) / 2,
        chip.naturalWidth * k, chip.naturalHeight * k);
      return;
    }
    var im = sketchImg[line];
    if (!im) return;
    var box = sketchMeta && sketchMeta[line] && sketchMeta[line].box;
    if (box) {
      var sx = box[0] * SKETCH_W, sy = box[1] * SKETCH_H;
      var sw = box[2] * SKETCH_W, sh = box[3] * SKETCH_H;
      var s = Math.min(w * 0.94 / sw, h * 0.94 / sh);
      ctx.drawImage(im, sx, sy, sw, sh, (w - sw * s) / 2, (h - sh * s) / 2, sw * s, sh * s);
    } else {
      var t = frameOf(line, w, h, { thumb: true });
      ctx.drawImage(im, t.ox, t.oy, SKETCH_W * t.s, SKETCH_H * t.s);
    }
  }

  /* 베일 — 도안 뒤에 깔리는 반투명 튈 */
  function paintVeil(ctx, w, h, line, opts) {
    if (!veilImg) return;
    var t = frameOf(line, w, h, opts);
    ctx.save();
    ctx.globalAlpha = 0.34;
    var box = (sketchMeta && sketchMeta[line] && sketchMeta[line].box) || [0, 0, 1, 1];
    var dw = SKETCH_W * t.s, dh = SKETCH_H * t.s;
    ctx.drawImage(veilImg,
      t.ox + box[0] * dw - dw * 0.02, t.oy + box[1] * dh - dh * 0.02,
      dw * 1.04, dh * 1.04);
    ctx.restore();
  }

  /* 레이스 — 밑단·넥라인 윤곽을 따라 얇은 스캘럽과 점 자수 */
  function paintLace(ctx, w, h, line, opts) {
    var meta = sketchMeta && sketchMeta[line];
    if (!meta || !meta.hem || meta.hem.length < 2) return;
    var frame = frameOf(line, w, h, opts);
    var PX = function (p) { return frame.ox + p[0] * SKETCH_W * frame.s; };
    var PY = function (p) { return frame.oy + p[1] * SKETCH_H * frame.s; };
    var r = Math.max(1.5, w * 0.0062);
    var ink = 'rgba(88,88,92,.5)';

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.65, w * 0.0017);

    function scallops(poly, rr, up) {
      if (!poly || poly.length < 2) return;
      var pts = poly.map(function (p) { return { x: PX(p), y: PY(p) }; });
      var acc = 0, next = rr * 0.9, dir = up ? -1 : 1;
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i];
        var d = Math.hypot(b.x - a.x, b.y - a.y);
        if (!d) continue;
        while (next <= acc + d) {
          var k = (next - acc) / d;
          var x = a.x + (b.x - a.x) * k;
          var y = a.y + (b.y - a.y) * k;
          ctx.beginPath();
          if (dir > 0) ctx.arc(x, y - rr * 0.3, rr, 0.12 * Math.PI, 0.88 * Math.PI);
          else ctx.arc(x, y + rr * 0.3, rr, 1.12 * Math.PI, 1.88 * Math.PI);
          ctx.stroke();
          next += rr * 1.5;
        }
        acc += d;
      }
    }

    scallops(meta.hem, r, false);
    if (meta.neck && meta.neck.length >= 4) scallops(meta.neck, r * 0.8, true);

    /* 밑단 위 점 자수 한 줄 */
    var pts = meta.hem.map(function (p) { return { x: PX(p), y: PY(p) }; });
    ctx.beginPath();
    ctx.setLineDash([r * 0.32, r * 0.9]);
    for (var j = 0; j < pts.length; j++) {
      var py = pts[j].y - r * 1.9;
      if (j === 0) ctx.moveTo(pts[j].x, py); else ctx.lineTo(pts[j].x, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    /* 밑단 꽃 세 송이 — 스케치 톤의 가는 선 */
    [0.28, 0.52, 0.76].forEach(function (u) {
      var at = Math.round(u * (pts.length - 1));
      drawLineBlossom(ctx, pts[at].x, pts[at].y - r * 0.9, r * 1.55, u * 5.2);
    });

    ctx.restore();
  }

  /* 레이스 자수용 다섯 잎 꽃 — 채우지 않고 가는 선만 */
  function drawLineBlossom(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (var i = 0; i < 5; i++) {
      var a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.ellipse(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.36, r * 0.46, a + Math.PI / 2, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(88,88,92,.45)';
    ctx.fill();
    ctx.restore();
  }

  function hashRot(x, y) {
    var v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return (v - Math.floor(v)) * Math.PI * 2;
  }

  /* 꽃 도장 — 드레스 위에 얹는 작은 세피아 꽃 */
  function drawFlower(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (var i = 0; i < 5; i++) {
      var a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.ellipse(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.34, r * 0.45, a + Math.PI / 2, 0, Math.PI * 2);
    }
    ctx.fillStyle = 'rgba(255,252,245,.55)';
    ctx.fill();
    ctx.lineWidth = Math.max(0.55, r * 0.13);
    ctx.strokeStyle = 'rgba(92,92,96,.62)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.17, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(110,110,114,.6)';
    ctx.fill();
    ctx.restore();
  }

  function drawBead(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(104,104,108,.88)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fill();
  }

  function strokePolyline(ctx, pts, w) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 1) {
      ctx.lineTo(pts[0].x + 0.1, pts[0].y);
    } else {
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.lineWidth = w;
    ctx.strokeStyle = 'rgba(58,58,62,.74)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  function paintInk(ctx, w, h, actions, opts) {
    if (!opts || opts.clear !== false) ctx.clearRect(0, 0, w, h);
    var flowerR = Math.max(4.2, w * 0.018);
    var beadR = Math.max(1.4, w * 0.0062);
    var penW = Math.max(1.2, w * 0.0042);
    (actions || []).forEach(function (a) {
      var pts = (a.pts || []).map(function (p) { return { x: p.x * w, y: p.y * h }; });
      if (a.tool === 'flower') {
        pts.forEach(function (p) { drawFlower(ctx, p.x, p.y, flowerR, hashRot(p.x, p.y)); });
      } else if (a.tool === 'bead') {
        pts.forEach(function (p) { drawBead(ctx, p.x, p.y, beadR); });
      } else if (a.tool === 'pen') {
        strokePolyline(ctx, pts, penW);
      }
    });
  }

  function paintSceneBase(ctx, w, h, dress, opts) {
    opts = opts || {};
    ctx.clearRect(0, 0, w, h);
    if (!dress || !dress.line) return;
    if (opts.thumb) {
      drawSketchThumb(ctx, w, h, dress.line);
      return;
    }
    if (dress.veil) paintVeil(ctx, w, h, dress.line, opts);
    drawSketch(ctx, w, h, dress.line, { boost: true });
    if (dress.lace) paintLace(ctx, w, h, dress.line, opts);
  }

  function paintThumbs() {
    var list = document.querySelectorAll('canvas[data-thumb-dress]');
    for (var i = 0; i < list.length; i++) {
      var cv = list[i];
      var f = findShopById(cv.getAttribute('data-thumb-shop'));
      if (!f) continue;
      var did = cv.getAttribute('data-thumb-dress');
      var dress = null;
      for (var j = 0; j < f.shop.dresses.length; j++) if (f.shop.dresses[j].id === did) dress = f.shop.dresses[j];
      var w = cv.clientWidth || 52, h = cv.clientHeight || 66;
      if (!w || !h) continue;
      var ctx = sizeCanvas(cv, w, h);
      ctx.clearRect(0, 0, w, h);
      paintSceneBase(ctx, w, h, dress, { thumb: true });
      paintInk(ctx, w, h, (dress && dress.drawing.actions) || [], { clear: false });
    }
  }

  /* 스케치 이미지가 늦게 로드되면 지금 화면만 다시 칠한다 */
  function repaintSketches() {
    paintThumbs();
    if (!activeFit) return;
    var base = document.getElementById('base');
    var stage = document.querySelector('.stage');
    if (!base || !stage) return;
    var w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    var ctx = sizeCanvas(base, w, h);
    paintSceneBase(ctx, w, h, activeFit.data);
  }

  /* ------------------------------------------------------------ fit canvas */
  function drawInkLayer() {
    var ink = document.getElementById('ink');
    if (!ink || !activeFit) return;
    var ctx = ink.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 3);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintInk(ctx, ink.clientWidth, ink.clientHeight, activeFit.data.actions);
  }

  function refreshToolbar() {
    if (!activeFit) return;
    var n = activeFit.data.actions.length;
    var undo = document.querySelector('[data-tool="undo"]');
    if (undo) undo.disabled = n === 0;
    var clear = document.querySelector('[data-tool="clear"]');
    if (clear) clear.disabled = n === 0;
    var lace = document.querySelector('[data-tool="lace"]');
    if (lace) { lace.classList.toggle('is-on', !!activeFit.data.lace); lace.setAttribute('aria-pressed', String(!!activeFit.data.lace)); }
    var veil = document.querySelector('[data-tool="veil"]');
    if (veil) { veil.classList.toggle('is-on', !!activeFit.data.veil); veil.setAttribute('aria-pressed', String(!!activeFit.data.veil)); }
  }

  function setupFitCanvas() {
    var stage = document.querySelector('.stage');
    var base = document.getElementById('base');
    var ink = document.getElementById('ink');
    if (!stage || !base || !ink || !activeFit || !activeFit.data.line) return;

    function paintAll() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      var ctxB = sizeCanvas(base, w, h);
      paintSceneBase(ctxB, w, h, activeFit.data);
      var ctxI = sizeCanvas(ink, w, h);
      paintInk(ctxI, w, h, activeFit.data.actions);
    }
    paintAll();

    var ro = new ResizeObserver(function () { paintAll(); });
    ro.observe(stage);
    if (fitObserver) fitObserver.disconnect();
    fitObserver = ro;

    var cur = null, lastPx = null, pid = null;

    function rectOf() { return ink.getBoundingClientRect(); }
    function toNorm(e) {
      var r = rectOf();
      return { x: clamp01((e.clientX - r.left) / r.width), y: clamp01((e.clientY - r.top) / r.height) };
    }

    ink.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!activeFit) return;
      e.preventDefault();
      try { ink.setPointerCapture(e.pointerId); } catch (err) {}
      var r = rectOf();
      var p = toNorm(e);
      var action = { tool: ui.tool, pts: [p] };
      activeFit.data.actions.push(action);
      cur = action;
      pid = e.pointerId;
      lastPx = { x: p.x * r.width, y: p.y * r.height };
      drawInkLayer();
      refreshToolbar();
      saveDraftStorage();
    });

    ink.addEventListener('pointermove', function (e) {
      if (!cur || !activeFit || e.pointerId !== pid) return;
      var r = rectOf();
      var p = toNorm(e);
      var px = { x: p.x * r.width, y: p.y * r.height };
      if (cur.tool === 'pen') {
        if (Math.hypot(px.x - lastPx.x, px.y - lastPx.y) < 1.2) return;
        cur.pts.push(p);
        lastPx = px;
        drawInkLayer();
        return;
      }
      var gap = cur.tool === 'flower' ? Math.max(16, r.width * 0.058) : Math.max(7, r.width * 0.025);
      var guard = 0;
      var changed = false;
      while (guard++ < 400) {
        var dx = px.x - lastPx.x, dy = px.y - lastPx.y;
        var dist = Math.hypot(dx, dy);
        if (dist < gap) break;
        var tt = gap / dist;
        var nx = lastPx.x + dx * tt, ny = lastPx.y + dy * tt;
        cur.pts.push({ x: clamp01(nx / r.width), y: clamp01(ny / r.height) });
        lastPx = { x: nx, y: ny };
        changed = true;
      }
      if (changed) drawInkLayer();
    });

    function endStroke(e) {
      if (!cur || (pid != null && e && e.pointerId !== pid)) return;
      cur = null;
      pid = null;
      drawInkLayer();
      refreshToolbar();
      snapshotFit();
      saveDraftStorage();
    }
    ink.addEventListener('pointerup', endStroke);
    ink.addEventListener('pointercancel', endStroke);
  }

  /* ------------------------------------------------------------------ modal */
  function showModal(opts) {
    return new Promise(function (resolve) {
      var root = document.getElementById('modal-root');
      root.innerHTML = '<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(opts.title) + '">' +
        '<div class="modal-title">' + esc(opts.title) + '</div>' +
        '<div class="modal-body">' + (opts.body || '') + '</div>' +
        '<div class="modal-actions">' +
          '<button class="btn btn-outline" data-modal="cancel">' + esc(opts.cancel || '취소') + '</button>' +
          '<button class="btn ' + (opts.danger ? 'btn-dark' : 'btn-primary') + '" data-modal="ok">' + esc(opts.confirm || '확인') + '</button>' +
        '</div></div></div>';
      root.classList.add('open');
      function done(v) {
        root.classList.remove('open');
        root.innerHTML = '';
        resolve(v);
      }
      root.querySelectorAll('[data-modal]').forEach(function (b) {
        b.addEventListener('click', function () { done(b.getAttribute('data-modal') === 'ok'); });
      });
      var bd = root.querySelector('.modal-backdrop');
      bd.addEventListener('click', function (e) { if (e.target === bd) done(false); });
    });
  }

  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 2000);
  }
  function hideToast() {
    var t = document.getElementById('toast');
    if (!t) return;
    clearTimeout(toastTimer);
    t.classList.remove('show');
  }

  /* ----------------------------------------------------------------- sheet */
  function sheetHTML() {
    if (!activeFit) return '';
    var d = activeFit.data;
    function group(label, key, items) {
      return '<div class="sheet-group"><div class="sheet-label">' + label + '</div><div class="sheet-chips">' +
        items.map(function (v) {
          return '<button class="chip chip-sm' + (d[key] === v ? ' is-on' : '') + '" data-act="sheet-opt" data-key="' + key + '" data-value="' + esc(v) + '">' + esc(v) + '</button>';
        }).join('') + '</div></div>';
    }
    return '<div class="sheet-backdrop" data-act="sheet-close"></div>' +
      '<div class="sheet" role="dialog" aria-modal="true" aria-label="상세 기록">' +
        '<div class="sheet-grip"></div>' +
        '<div class="sheet-head">' +
          '<span class="sheet-title">드레스 ' + pad2(activeFit.number) + ' 상세 기록</span>' +
          '<button class="sheet-x" data-act="sheet-close" aria-label="닫기">닫기</button>' +
        '</div>' +
        '<div class="sheet-body">' +
          group('넥라인', 'neckline', NECKLINES) +
          group('볼레로 변형', 'bolero', BOLEROS) +
          group('소재', 'fabric', FABRICS) +
          group('드레스 상태', 'condition', STATES) +
          '<div class="sheet-group"><div class="sheet-label">조명</div>' +
            '<div class="seg">' +
              '<button class="seg-btn' + (d.lighting === 'on' ? ' is-on' : '') + '" data-act="sheet-light" data-value="on">ON · 밝게</button>' +
              '<button class="seg-btn' + (d.lighting === 'off' ? ' is-on' : '') + '" data-act="sheet-light" data-value="off">OFF · 어둡게</button>' +
            '</div>' +
          '</div>' +
          '<div class="sheet-group"><div class="sheet-label">홀딩 사유</div>' +
            '<input id="sheet-hold-reason" class="input" type="text" placeholder="예: 오늘까지 잡아 둠" value="' + esc(d.holdReason) + '">' +
          '</div>' +
        '</div>' +
        '<div class="sheet-actions">' +
          '<button class="btn btn-outline" data-act="sheet-next">저장하고 다음 드레스</button>' +
          '<button class="btn btn-primary" data-act="sheet-close">닫기</button>' +
        '</div>' +
      '</div>';
  }

  function openSheet() {
    var root = document.getElementById('modal-root');
    if (!root || !activeFit) return;
    root.innerHTML = sheetHTML();
    root.classList.add('open', 'sheet-open');
    ui.sheet = true;
  }
  function closeSheetShell() {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.remove('open', 'sheet-open');
    root.innerHTML = '';
    ui.sheet = false;
  }
  function closeSheet() {
    snapshotFit();
    saveDraftStorage();
    closeSheetShell();
    render();
  }

  /* ----------------------------------------------------------------- render */
  function render() {
    var r = currentRoute();
    var key = routeKey(r);
    if (ui.sheet && r.name !== 'fit') closeSheetShell();

    if (activeFit && !(r.name === 'fit' && r.shopId === activeFit.shopId && (r.dressId || 'new') === (activeFit.dressId || 'new'))) {
      flushFit();
    }
    if (fitObserver) { fitObserver.disconnect(); fitObserver = null; }

    var prevY = window.scrollY;
    var sameRoute = key === lastKey;
    if (!sameRoute) hideToast();
    var html = '';

    if (r.name === 'fit') {
      if (!activeFit || activeFit.shopId !== r.shopId || (activeFit.dressId || 'new') !== r.dressId) {
        ensureFit(r);
      }
      if (!activeFit) { location.hash = '#/tour'; return; }
      html = viewFit(r);
      if (!html) { location.hash = '#/tour'; return; }
    } else if (r.name === 'shop') {
      html = viewShop(r.shopId);
      if (!html) { location.hash = '#/tour'; return; }
    } else if (r.name === 'conditions') {
      html = viewConditions(r.shopId);
      if (!html) { location.hash = '#/tour'; return; }
    } else if (r.name === 'tour') {
      html = viewTour();
    } else if (r.name === 'compare') {
      html = viewCompare();
    } else if (r.name === 'past') {
      html = viewPast();
    } else if (r.name === 'pastDetail') {
      html = viewPastDetail(r.tourId);
      if (!html) { location.hash = '#/past'; return; }
    } else {
      html = viewHome();
    }

    app.innerHTML = html;
    document.body.classList.toggle('has-bottombar', !!document.querySelector('.bottombar'));
    lastKey = key;
    window.scrollTo(0, sameRoute ? prevY : 0);
    afterRender(r);
  }

  function afterRender(r) {
    updateSaveInd();
    paintThumbs();
    if (r.name === 'fit') setupFitCanvas();
  }

  function updateSaveInd() {
    var el = document.querySelectorAll('[data-save-ind]');
    for (var i = 0; i < el.length; i++) {
      if (!el[i].getAttribute('data-state')) el[i].setAttribute('data-state', 'saved');
    }
  }

  /* -------------------------------------------------------------- actions */
  function startTour() {
    var t = {
      id: uid('t'), date: todayISO(), status: 'active', shops: [], pick: null,
      createdAt: nowISO(), updatedAt: nowISO()
    };
    db.tours.push(t);
    db.activeTourId = t.id;
    saveNow();
    go('#/tour');
  }

  function addShop() {
    var input = document.getElementById('shop-name-input');
    if (!input) return;
    var name = input.value.trim();
    if (!name) { input.focus(); toast('샵 이름이 비어 있어요.'); return; }
    var tour = activeTour();
    if (!tour) { startTour(); tour = activeTour(); }
    tour.shops.push({
      id: uid('s'), name: name, order: tour.shops.length + 1,
      quote: { base: null, extra: null },
      benefit: { text: '', condition: '', deadline: '', deadlineDayOnly: false },
      close: { time: '' }, memo: '', dresses: [], createdAt: nowISO()
    });
    touchTour(tour);
    if (!saveNow()) { toast('저장하지 못했어요. 입력은 그대로 있어요.'); return; }
    input.value = '';
    render();
  }

  function actLine(line) {
    if (!activeFit) return;
    activeFit.data.line = activeFit.data.line === line ? null : line;
    if (!activeFit.data.line) {
      activeFit.data.lace = false;
      activeFit.data.veil = false;
    }
    snapshotFit();
    saveDraftStorage();
    render();
  }

  function actTool(tool) {
    if (!activeFit) return;
    if (tool === 'undo') { actUndo(); return; }
    if (tool === 'clear') { actClear(); return; }
    if (tool === 'lace') {
      if (!activeFit.data.line) { toast('라인을 먼저 골라요.'); return; }
      activeFit.data.lace = !activeFit.data.lace;
      snapshotFit();
      saveDraftStorage();
      render();
      toast(activeFit && activeFit.data.lace ? '레이스를 얹었어요.' : '레이스를 뺐어요.');
      return;
    }
    if (tool === 'veil') {
      if (!activeFit.data.line) { toast('라인을 먼저 골라요.'); return; }
      activeFit.data.veil = !activeFit.data.veil;
      snapshotFit();
      saveDraftStorage();
      render();
      toast(activeFit && activeFit.data.veil ? '베일을 얹었어요.' : '베일을 뺐어요.');
      return;
    }
    ui.tool = tool;
    render();
  }

  function actUndo() {
    if (!activeFit) return;
    if (!activeFit.data.actions.length) return;
    activeFit.data.actions.pop();
    drawInkLayer();
    refreshToolbar();
    snapshotFit();
    saveDraftStorage();
  }

  function actClear() {
    if (!activeFit || !activeFit.data.actions.length) return;
    showModal({
      title: '그린 것을 전부 지울까요?',
      body: '이 드레스에 그린 꽃·비즈·펜이 모두 사라져요. 라인과 메모는 그대로 남아요.',
      confirm: '전부 지우기', cancel: '취소', danger: true
    }).then(function (ok) {
      if (!ok || !activeFit) return;
      activeFit.data.actions = [];
      drawInkLayer();
      refreshToolbar();
      snapshotFit();
      saveDraftStorage();
      toast('그린 것을 지웠어요.');
    });
  }

  function actFav() {
    if (!activeFit) return;
    activeFit.data.fav = !activeFit.data.fav;
    snapshotFit();
    saveDraftStorage();
    render();
    toast(activeFit && activeFit.data.fav ? '찜한 드레스로 남겼어요.' : '찜을 뺐어요.');
  }

  function actHold() {
    if (!activeFit) return;
    activeFit.data.hold = !activeFit.data.hold;
    snapshotFit();
    saveDraftStorage();
    render();
    toast(activeFit && activeFit.data.hold ? '보관 중으로 표시했어요.' : '보관 표시를 뺐어요.');
  }

  function actNextDress() {
    if (!activeFit) return;
    if (isEmptyDraft(activeFit.data)) {
      toast('적은 내용이 없어요.');
      return;
    }
    var shopId = activeFit.shopId;
    var ok = commitFit();
    if (!ok) { ui.pending = 'next'; return; }
    ui.pending = null;
    if (ui.sheet) closeSheetShell();
    go('#/fit/' + shopId + '/new');
    toast('저장했어요.');
  }

  function actEndTour() {
    var tour = activeTour();
    if (!tour) return;
    var body = pickedShopId(tour)
      ? '이 투어를 마치고 지난 투어로 옮길까요? 1픽과 기록은 그대로 남아요.'
      : '1픽을 남기지 않고 투어를 마칠까요? 지난 투어에서 기록을 다시 볼 수 있어요.';
    showModal({ title: '투어를 마칠까요?', body: body, confirm: '투어 마치기', cancel: '계속 보기' })
      .then(function (ok) {
        if (!ok) return;
        tour.status = 'done';
        tour.updatedAt = nowISO();
        db.activeTourId = null;
        saveNow();
        go('#/past/' + tour.id);
      });
  }

  /* 1픽 — 한 곳만 남는 가벼운 표시 (샵에 아무것도 보내지 않음) */
  function actPick(shopId) {
    var tour = activeTour() || latestTour();
    if (!tour) return;
    var was = tour.pick;
    tour.pick = was === shopId ? null : shopId;
    tour.updatedAt = nowISO();
    if (!saveNow()) { toast('저장하지 못했어요. 입력은 그대로 있어요.'); return; }
    render();
    toast(tour.pick ? '1픽으로 표시했어요.' : '1픽 표시를 지웠어요.');
  }

  function compareShopsForSummary() {
    var tour = activeTour() || latestTour();
    if (!tour) return { tour: null, shops: [] };
    var shops = tour.shops.slice().sort(function (a, b) { return a.order - b.order; });
    return { tour: tour, shops: shops };
  }

  function actSaveSummary() {
    var pair = compareShopsForSummary();
    if (!pair.tour || !pair.shops.length) { toast('비교할 샵이 아직 없어요.'); return; }
    var canvas;
    try {
      canvas = buildSummaryCanvas(pair.tour, pair.shops);
    } catch (e) {
      toast('요약 카드를 만들지 못했어요.');
      return;
    }
    var name = 'dretour-' + pair.tour.date + '.png';
    function pass(url) {
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast('요약 카드를 저장했어요.');
    }
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        if (!blob) { pass(canvas.toDataURL('image/png')); return; }
        var url = URL.createObjectURL(blob);
        pass(url);
        setTimeout(function () { URL.revokeObjectURL(url); }, 6000);
      }, 'image/png');
    } else {
      pass(canvas.toDataURL('image/png'));
    }
  }

  function copyFallback(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  function actCopySummary() {
    var pair = compareShopsForSummary();
    if (!pair.tour || !pair.shops.length) { toast('비교할 샵이 아직 없어요.'); return; }
    var text = summaryText(pair.tour, pair.shops);
    function done(ok) {
      toast(ok ? '복사했어요.' : '복사하지 못했어요.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(copyFallback(text)); });
      return;
    }
    done(copyFallback(text));
  }

  function actHelp() {
    showModal({
      title: '샵 비교 사용법',
      body: '마음에 드는 샵 카드의 <strong>1픽</strong>을 누르면 첫 후보로 표시돼요. 한 곳만 남아요.<br><br>' +
        '<strong>요약 카드 저장</strong>은 비교 내용을 이미지로, <strong>내용 복사</strong>는 전화·카톡에 붙여넣을 글로 만들어요. 샵에 예약 요청을 보내지 않아요.',
      confirm: '알겠어요', cancel: '닫기'
    });
  }

  function actCmpPick(id) {
    var tour = activeTour() || latestTour();
    if (!tour) return;
    ui.sel = id;
    render();
  }

  function actSheetOpt(key, value) {
    if (!activeFit) return;
    activeFit.data[key] = activeFit.data[key] === value ? null : value;
    snapshotFit();
    saveDraftStorage();
    openSheet();
  }

  function actSheetLight(value) {
    if (!activeFit) return;
    activeFit.data.lighting = activeFit.data.lighting === value ? null : value;
    snapshotFit();
    saveDraftStorage();
    openSheet();
  }

  /* --------------------------------------------------------------- handlers */
  function onClick(e) {
    if (e.target.closest && e.target.closest('details')) return;
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');

    switch (act) {
      case 'go': e.preventDefault(); go(el.getAttribute('data-href')); break;
      case 'back': e.preventDefault(); back(); break;
      case 'start': startTour(); break;
      case 'resume': go('#/tour'); break;
      case 'add-shop': addShop(); break;
      case 'new-dress': go('#/fit/' + el.getAttribute('data-shop') + '/new'); break;
      case 'line': actLine(el.getAttribute('data-line')); break;
      case 'tool': actTool(el.getAttribute('data-tool')); break;
      case 'fav': actFav(); break;
      case 'hold': actHold(); break;
      case 'next-dress': actNextDress(); break;
      case 'end-tour': actEndTour(); break;
      case 'cmp-pick': actCmpPick(el.getAttribute('data-id')); break;
      case 'pick': actPick(el.getAttribute('data-id')); break;
      case 'save-summary': actSaveSummary(); break;
      case 'copy-summary': actCopySummary(); break;
      case 'help': actHelp(); break;
      case 'sheet-open': openSheet(); break;
      case 'sheet-close': closeSheet(); break;
      case 'sheet-opt': actSheetOpt(el.getAttribute('data-key'), el.getAttribute('data-value')); break;
      case 'sheet-light': actSheetLight(el.getAttribute('data-value')); break;
      case 'sheet-next': actNextDress(); break;
      case 'retry-save':
        if (ui.pending === 'next') actNextDress();
        else if (saveNow()) { showSaveError(false); toast('저장했어요.'); }
        break;
      default: break;
    }
  }

  function onInput(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;

    if (t.id === 'memo') {
      if (!activeFit) return;
      activeFit.data.memo = t.value;
      snapshotFit();
      saveDraftStorage();
      return;
    }
    if (t.id === 'extra') {
      if (!activeFit) return;
      activeFit.data.extra = parseMoney(t.value);
      if (e.type === 'change') t.value = activeFit.data.extra == null ? '' : activeFit.data.extra.toLocaleString('ko-KR');
      snapshotFit();
      saveDraftStorage();
      return;
    }
    if (t.id === 'sheet-hold-reason') {
      if (!activeFit) return;
      activeFit.data.holdReason = t.value;
      if (t.value.trim() && !activeFit.data.hold) activeFit.data.hold = true;
      snapshotFit();
      saveDraftStorage();
      return;
    }
    if (t.id === 'shop-name-input') return;

    var field = t.getAttribute('data-cond');
    if (!field) return;
    var f = findShopById(t.getAttribute('data-shop'));
    if (!f) return;
    var shop = f.shop;

    if (field === 'base' || field === 'extra') {
      shop.quote[field] = parseMoney(t.value);
      if (e.type === 'change') {
        t.value = shop.quote[field] == null ? '' : shop.quote[field].toLocaleString('ko-KR');
      }
    } else if (field === 'benefitText') {
      shop.benefit.text = t.value;
    } else if (field === 'benefitCondition') {
      shop.benefit.condition = t.value;
    } else if (field === 'deadline') {
      shop.benefit.deadline = t.value;
    } else if (field === 'deadlineDayOnly') {
      shop.benefit.deadlineDayOnly = !!t.checked;
      if (t.checked) {
        shop.benefit.deadline = '';
        var dl = document.getElementById('f-deadline');
        if (dl) dl.value = '';
      }
    } else if (field === 'close') {
      shop.close.time = t.value;
    } else if (field === 'memo') {
      shop.memo = t.value;
    }
    touchTour(f.tour);
    scheduleSave();
    var pv = document.querySelector('[data-cond-preview="' + shop.id + '"]');
    if (pv) pv.innerHTML = condPreviewHTML(shop);
  }

  /* ------------------------------------------------------------------- init */
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onInput);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'shop-name-input') {
      e.preventDefault();
      addShop();
    }
    if (e.key === 'Enter' && e.target && e.target.id === 'memo') {
      e.preventDefault();
      e.target.blur();
    }
  });

  window.addEventListener('hashchange', function () { render(); });
  window.addEventListener('pagehide', function () {
    if (activeFit) snapshotFit();
    flushPendingSave();
    saveNow();
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) return;
    if (activeFit) snapshotFit();
    flushPendingSave();
  });

  if (db.activeTourId && !db.tours.some(function (t) { return t.id === db.activeTourId; })) db.activeTourId = null;

  loadSketchAssets();

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  render();
})();
