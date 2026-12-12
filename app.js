/* 드투어 · 피팅 기록은 기기에 먼저 저장한 뒤 로그인 계정으로 동기화한다. */
import './v050/bridge.mjs';
const studio = window.DRETOUR_V050;
(function () {
  'use strict';

  /* ---------------------------------------------------------------- consts */
  var DB_KEY = 'dretour.v1';
  var DRAFT_KEY = 'dretour.v1.draft';
  var AUTH_KEY = 'dretour.v1.auth';

  var LINE_LABEL = {
    aline: 'A라인', bell: '벨라인', mermaid: '머메이드',
    semimermaid: '세미머메이드', slim: '슬림', empire: '엠파이어'
  };
  var LINE_KEYS = ['aline', 'bell', 'mermaid', 'semimermaid', 'slim', 'empire'];

  var NECKLINES = ['브이넥', '스퀘어넥', '하트넥', '라운드넥', '홀터', '오프숄더'];
  var SKIRTS = ['기본', '풍성', '트레인'];
  var BOLEROS = ['볼레로 없음', '숄 볼레로', '긴팔 볼레로', '케이프', '분리형 슬리브'];
  var FABRICS = ['실크', '새틴', '레이스', '튤', '크레이프'];
  var STATES = ['새것', '샘플', '수선 있음', '오염 있음'];

  var V050_TOPS = [
    { id: 'straight', label: '일자 탑' },
    { id: 'sweetheart', label: '하트 탑' },
    { id: 'offshoulder', label: '오프숄더' },
    { id: 'square', label: '스퀘어넥' },
    { id: 'vneck', label: '브이넥' },
    { id: 'boat', label: '보트넥' },
    { id: 'halter', label: '홀터넥' },
    { id: 'scoop', label: '라운드넥' },
    { id: 'longsleeve', label: '시스루 긴팔' },
    { id: 'spaghetti', label: '가는 끈 탑' },
    { id: 'oneshoulder', label: '원숄더' },
    { id: 'capsleeve', label: '캡소매' }
  ];
  var V050_FABRICS = [
    { id: 'mikado', label: '미카도', value: '미카도' },
    { id: 'satin', label: '새틴', value: '새틴' },
    { id: 'tulle', label: '튤·망사', value: '튤' },
    { id: 'lace', label: '레이스', value: '레이스' },
    { id: 'organza', label: '오간자', value: '오간자' }
  ];
  var V050_DETAILS = [
    { id: 'none', label: '장식 없음' },
    { id: 'beads_fine', label: '잔잔비즈' },
    { id: 'beads', label: '굵은 비즈' },
    { id: 'floral', label: '꽃 레이스' },
    { id: 'pearls', label: '진주' },
    { id: 'drape', label: '드레이핑' },
    { id: 'bow', label: '리본' },
    { id: 'waistflower', label: '허리 꽃' }
  ];
  var V050_OVERSKIRTS = [
    { id: 'none', label: '기본 치마' },
    { id: 'swag', label: '사선 드레이프' },
    { id: 'tiers', label: '겹치마' },
    { id: 'pleats', label: '플리츠' },
    { id: 'petals', label: '꽃잎 겹치마' },
    { id: 'ruffles', label: '층층 프릴' }
  ];

  function toV050Dress(d) {
    var lineMap = { aline: 'aline', bell: 'ball', mermaid: 'mermaid', semimermaid: 'trumpet', slim: 'slim', empire: 'empire' };
    var topMap = {
      '일자 탑': 'straight', '하트 탑': 'sweetheart', '하트넥': 'sweetheart',
      '오프숄더': 'offshoulder', '스퀘어넥': 'square', '브이넥': 'vneck',
      '보트넥': 'boat', '홀터': 'halter', '홀터넥': 'halter',
      '라운드넥': 'scoop', '긴팔 볼레로': 'longsleeve', '시스루 긴팔': 'longsleeve',
      '가는 끈 탑': 'spaghetti', '원숄더': 'oneshoulder', '캡소매': 'capsleeve'
    };
    var fabMap = { '미카도': 'mikado', '실크': 'satin', '새틴': 'satin', '튤': 'tulle', '튤·망사': 'tulle', '레이스': 'lace', '오간자': 'organza', '크레이프': 'mikado' };
    var topId = d.v050Top || topMap[d.neckline] || (d.bolero === '긴팔 볼레로' ? 'longsleeve' : 'straight');
    var fabId = fabMap[d.fabric] || 'satin';
    var detailId = d.v050Detail || (d.beads ? 'beads' : d.lace ? 'floral' : 'none');
    return {
      sketchVersion: 2,
      line: lineMap[d.line] || 'aline',
      top: topId,
      fabric: fabId,
      volume: d.skirt === '풍성' ? 'full' : d.skirt === '차분' ? 'soft' : 'normal',
      train: d.skirt === '트레인' ? 'long' : 'normal',
      overskirt: V050_OVERSKIRTS.find(o => o.id === d.overskirt)?.id || 'none',
      detail: detailId,
      lacePattern: detailId === 'floral' ? 'largeflower' : (fabId === 'lace' ? 'connected' : 'plain'),
      beadSize: d.beads ? 'fine' : 'normal',
      position: d.placement || 'all',
      backline: d.backline || 'natural',
      closure: d.closure || 'button',
      strokes: studio.asStrokes(d.actions || d.drawing?.actions),
      veil: d.veil ? 'cathedral' : 'none',
      color: 'white'
    };
  }

  var TOOLS = [
    ['pen', '펜'], ['flower','꽃'], ['bead','비즈'], ['erase','지우개'],
    ['undo','취소'], ['redo','다시'], ['clear','비우기']
  ];
  var INKS = [['#534e4a','흑연'],['#ae7570','로즈'],['#ac8541','골드'],['#577899','블루']];
  var SVG = {
    erase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="m3 14 11-11 7 7-11 11H8l-5-5zM8 9l7 7m-6 5h12"/></svg>',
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
    clock: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l2.9 1.9"/></svg>',
    kakao: '<svg viewBox="0 0 24 24" width="18" height="18" fill="#191919" aria-hidden="true"><path d="M12 4.2c-4.97 0-9 3.16-9 7.06 0 2.48 1.63 4.66 4.1 5.91l-.84 3.09c-.07.26.22.47.45.32l3.68-2.43c.52.07 1.06.11 1.61.11 4.97 0 9-3.16 9-7.06S16.97 4.2 12 4.2z"/></svg>'
  };

  /* ------------------------------------------------------- 샵 사전(shops.js) */
  /* 서울 주요 샵의 이름·위치·전화·공식 인스타그램 주소. 없으면 빈 배열로 두고
     이름만 직접 입력해 쓰는 길은 그대로 둔다. */
  var SHOP_DB = (typeof window !== 'undefined' && Array.isArray(window.DRETOUR_SHOPS))
    ? window.DRETOUR_SHOPS.filter(function (s) { return s && s.name; })
    : [];

  var CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ',
    'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  function initialOf(ch) {
    var code = ch.charCodeAt(0);
    if (code < 0xAC00 || code > 0xD7A3) return ch;
    return CHO[Math.floor((code - 0xAC00) / 588)];
  }
  /* 공백·가운뎃점·괄호·하이픈을 무시하고 비교한다 */
  function compactKo(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[\s\-_.·,.()\[\]&]/g, '');
  }
  function initialsOf(s) {
    var out = '';
    var t = compactKo(s);
    for (var i = 0; i < t.length; i++) out += initialOf(t[i]);
    return out;
  }
  /* 입력한 글자로 샵을 찾는다 — 이름 부분 일치 또는 초성(ㄱ~ㅎ) 일치 */
  function searchShops(query, skipNames, limit) {
    var q = compactKo(query);
    if (!q) return [];
    var chosung = /^[ㄱ-ㅎ]+$/.test(q);
    var hits = [];
    for (var i = 0; i < SHOP_DB.length; i++) {
      var s = SHOP_DB[i];
      if (skipNames && skipNames[compactKo(s.name)]) continue;
      var name = compactKo(s.name);
      var ini = s._ini || (s._ini = initialsOf(s.name));
      var at = -1, rank = -1;
      if (chosung) {
        at = ini.indexOf(q);
        rank = at === 0 ? 0 : 2;
      } else {
        at = name.indexOf(q);
        rank = at === 0 ? 0 : 1;
      }
      if (at >= 0) hits.push({ i: i, rank: rank, len: name.length });
    }
    hits.sort(function (a, b) { return a.rank - b.rank || a.len - b.len || a.i - b.i; });
    return hits.slice(0, limit || 8).map(function (h) { return h.i; });
  }

  /* '@아이디', 'instagram.com/아이디', 전체 주소 모두 같은 주소로 맞춘다 */
  function normalizeIg(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    s = s.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/^instagram\.com\//i, '');
    s = s.replace(/^@+/, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
    var m = s.match(/^([A-Za-z0-9._]{1,40})/);
    return m ? 'https://www.instagram.com/' + m[1] + '/' : '';
  }
  function igHandle(url) {
    var m = String(url || '').match(/instagram\.com\/([A-Za-z0-9._]+)/);
    return m ? m[1] : '';
  }

  /* ---------------------------------------------------------------- helpers */
  var app = document.getElementById('app');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid(p) {
    if (crypto.randomUUID) return (p || 'x') + '_' + crypto.randomUUID();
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
  /* 드레스 이름 — 현장에서 부르는 말 그대로 '1번 드레스' */
  function dressName(n) { return n + '번 드레스'; }
  function parseMoney(v) {
    var n = String(v == null ? '' : v).replace(/[^0-9]/g, '');
    return n === '' ? null : parseInt(n, 10);
  }
  function won(v) { return v == null ? '미기록' : v.toLocaleString('ko-KR') + '원'; }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  /* ---------------------------------------------------------------- storage */
  function newDB() { return { version: 2, tours: [], activeTourId: null }; }

  function validId(id) {
    return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,96}$/.test(id);
  }
  function normalizeDress(d, i) {
    d = d || {};
    var drawing = d.drawing || {};
    return {
      id: validId(d.id) ? d.id : uid('d'),
      number: Number.isSafeInteger(d.number) ? d.number : i + 1,
      line: LINE_KEYS.indexOf(d.line) >= 0 ? d.line : null,
      hold: !!d.hold,
      holdReason: typeof d.holdReason === 'string' ? d.holdReason : '',
      neckline: d.neckline || null,
      skirt: d.skirt || null,
      bolero: d.bolero || null,
      fabric: d.fabric || null,
      condition: d.condition || null,
      lighting: (d.lighting === 'on' || d.lighting === 'off') ? d.lighting : null,
      lace: !!d.lace,
      veil: !!d.veil,
      beads: !!d.beads,
      v050Top: d.v050Top || null,
      v050Detail: d.v050Detail || null,
      overskirt: d.overskirt || null,
      backline: d.backline || null, closure: d.closure || null, placement: d.placement || null,
      extra: d.extra == null ? null : +d.extra,
      memo: typeof d.memo === 'string' ? d.memo : '',
      fav: !!d.fav,
      drawing: {
        version: 2, actions: studio.normalizeActions(drawing.actions)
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
      id: validId(s.id) ? s.id : uid('s'),
      name: s.name || '이름 없는 드레스샵',
      order: s.order || i + 1,
      addr: typeof s.addr === 'string' ? s.addr : '',
      tel: typeof s.tel === 'string' ? s.tel : '',
      ig: typeof s.ig === 'string' ? normalizeIg(s.ig) : '',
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
      var raw = diskValue = localStorage.getItem(DB_KEY);
      if (!raw) return newDB();
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.tours)) throw new Error('invalid notes');
      parsed.tours = parsed.tours.map(function (t) {
        var pick = t.pick || null;
        /* 이전 버전의 결정 기록은 1픽으로 옮겨 둔다 */
        if (!pick && t.decision && t.decision.type === 'decided' && t.decision.shopId) pick = t.decision.shopId;
        return {
          _dirty:t._dirty, _base:t._base, _stamp:t._stamp,
          id: validId(t.id) ? t.id : uid('t'),
          date: t.date || todayISO(),
          status: t.status === 'done' ? 'done' : 'active',
          shops: (Array.isArray(t.shops) ? t.shops : []).map(normalizeShop),
          pick: pick,
          createdAt: t.createdAt || nowISO(),
          updatedAt: t.updatedAt || nowISO()
        };
      });
      /* 지난 투어 구분을 없앴다 — 예전에 마친 투어도 이어서 쓰는 목록으로 합친다 */
      parsed.tours.forEach(function (t) { t.status = 'active'; });
      var hasActive = parsed.activeTourId && parsed.tours.some(function (t) { return t.id === parsed.activeTourId; });
      if (!hasActive) {
        var latest = parsed.tours.slice().sort(function (a, b) {
          return String(b.createdAt).localeCompare(String(a.createdAt));
        })[0];
        parsed.activeTourId = latest ? latest.id : null;
      }
      return parsed;
    } catch (e) {
      blocked = true;
      return newDB();
    }
  }

  var db = newDB();
  var ui = { tool: 'pen', color: INKS[0][0], weight: 1, mirror: false, focus: 'full', sel: null, pending: null, sheet: false, shopSheet: false,
    infoSheet: false, shopEdit: false, fitTab: 'line', fitSide: 'front', drawMode: false,
    sug: [], sugIdx: -1, sugHTML: '', pickedMeta: null, justAddedId: null };
  var activeFit = null;
  var finishStroke = null;
  var saveTimer = null;
  var lastKey = null;

  const api = window.DRETOUR_SYNC;
  let account = '', generation = 0, writing = null, retryTimer, retries = 0;
  let localState = 'saved', syncState = 'guest', conflictId = null;
  let diskValue = null, blocked = false;
  const messages = {
    guest:'이 기기에만 저장', loading:'계정 기록 확인 중', queued:'기기 저장 · 전송 대기',
    saving:'서버에 저장 중', saved:'계정에 저장됨', offline:'오프라인 · 연결되면 다시 시도',
    failed:'동기화 실패 · 다시 시도', conflict:'다른 기기에서 수정됨 · 확인 필요'
  };

  function setSync(state) {
    syncState = state;
    document.querySelectorAll('[data-sync]').forEach(el => {
      el.textContent = messages[state];
      el.dataset.state = state;
    });
    setSaveState(localState);
  }

  function setSaveState(state) {
    localState = state;
    var label = state === 'saving' ? '저장 중' : state === 'error' ? '저장 실패' :
      activeFit && !activeFit.dressId ? (isEmptyDraft(activeFit.data) ? '' : '임시 저장') :
      account && syncState === 'saved' ? '계정 저장' : '기기 저장';
    document.querySelectorAll('[data-save-ind]').forEach(el => {
      el.dataset.state = state;
      el.textContent = label;
    });
  }
  function showSaveError(on) {
    var el = document.getElementById('save-error');
    el.hidden = !on;
    el.querySelector('span').textContent = blocked ? '다른 탭에서 변경됐거나 기록을 읽을 수 없어요. 새로고침해 주세요.' :
      '기기에 저장하지 못했어요. 저장 공간을 확인해 주세요.';
  }
  function persist() {
    try {
      if (blocked || localStorage.getItem(DB_KEY) !== diskValue) {
        blocked = true;
        throw new Error('local version changed');
      }
      var data = JSON.stringify(db);
      localStorage.setItem(DB_KEY, data);
      diskValue = data;
      return true;
    } catch {
      setSaveState('error');
      showSaveError(true);
      return false;
    }
  }
  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = null;
    var t = activeTour();
    if (account && t) t._dirty = uid('edit');
    if (!persist()) return false;
    setSaveState('saved');
    showSaveError(false);
    if (account && t) {
      setSync(conflictId ? 'conflict' : 'queued');
      queueSync(400);
    }
    return true;
  }
  function scheduleSave() {
    setSaveState('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 240);
  }
  function flushPendingSave() {
    if (saveTimer) saveNow();
  }
  function queueSync(wait) {
    clearTimeout(retryTimer);
    if (account && !conflictId && !blocked) retryTimer = setTimeout(() => synchronize(), wait);
  }

  // One writer per signed-in account. A newer edit gets its own revision.
  // Persist the attempt before sending so interrupted responses can be retried.
  function synchronize(refresh = false) {
    if (!account || blocked || conflictId) return;
    if (writing) return writing;
    const owner = account, gen = generation;
    const stillHere = () => gen === generation && owner === api.getUser()?.id;
    const dirty = () => db.tours.find(t=>t._dirty);
    let sending;
    writing = (async () => {
      if (!navigator.onLine) { setSync('offline'); return; }
      if (refresh) {
        setSync('loading');
        const remote = await api.pullAll(owner);
        if (!stillHere()) return;
        flushPendingSave();
        // Never replace an edited draft, an open sheet or a queued snapshot.
        if (!activeFit && !ui.shopSheet && !ui.infoSheet && localState !== 'error') {
          for (const t of remote) {
            const index = db.tours.findIndex(other => other.id === t.id);
            if (db.tours[index]?._dirty) continue;
            const copy = {...t, _base:t.updatedAt, shops:t.shops.map(normalizeShop)};
            if (index < 0) db.tours.push(copy);
            else db.tours[index] = copy;
          }
          if (!activeTour()) db.activeTourId = db.tours[0]?.id || null;
          if (!persist()) { setSync('failed'); return; }
          if (!document.getElementById('modal-root').classList.contains('open')) render();
        }
      }
      while (stillHere() && (sending = dirty())) {
        setSync('saving');
        const rev = sending._dirty;
        const base = sending._base || null;
        sending._stamp ||= new Date(Math.max(Date.now(), (Date.parse(base)||0)+1)).toISOString();
        if (!persist()) { setSync('failed'); return; }
        const saved = await api.pushTour(owner, JSON.parse(JSON.stringify(sending)), base, sending._stamp);
        if (!stillHere()) return;
        sending._base = saved;
        delete sending._stamp;
        if (rev === sending._dirty) delete sending._dirty;
        if (!persist()) { setSync('failed'); return; }
      }
      if (stillHere()) { retries = 0; setSync('saved'); }
    })().catch(error => {
      if (!stillHere()) return;
      if (error.code === 'PT409' && sending) {
        conflictId = sending.id;
        setSync('conflict');
        toast('다른 기기의 기록을 보호했어요. 마이에서 두 버전을 보관할 수 있어요.');
        return;
      }
      setSync(navigator.onLine ? 'failed' : 'offline');
      if (retries++ < 4 && !blocked) {
        clearTimeout(retryTimer);
        retryTimer = setTimeout(()=>synchronize(true), 2000 * 2**retries);
      }
    }).finally(() => {
      if (gen !== generation) return;
      writing = null;
      if (dirty() && syncState === 'saved') queueSync(0);
    });
    return writing;
  }

  function duplicateTour(tour) {
    const copy = JSON.parse(JSON.stringify(tour));
    copy.id = uid('t');
    copy.createdAt = copy.updatedAt = nowISO();
    delete copy._base; delete copy._stamp; delete copy._dirty;
    copy.shops.forEach(shop => {
      const old = shop.id;
      shop.id = uid('s');
      if (copy.pick === old) copy.pick = shop.id;
      shop.dresses.forEach(d => { d.id = uid('d'); });
    });
    return copy;
  }

  async function manualSync() {
    flushPendingSave();
    if (conflictId) {
      const source = db.tours.find(t => t.id === conflictId);
      const gen = generation;
      if (!source || !await showModal({title:'두 기록을 모두 보관할까요?',
        body:'이 기기에서 수정한 내용을 별도 투어에 복사하고 계정의 원본도 다시 불러와요.',
        confirm:'둘 다 보관'}) || gen !== generation) return;
      const copy = duplicateTour(source);
      const before = db;
      db = {...db, tours:[copy,...db.tours.filter(t=>t!==source)], activeTourId:copy.id};
      conflictId = null;
      if (!saveNow()) { db = before; conflictId = source.id; return; }
      render();
    }
    await synchronize(true);
    if (syncState === 'saved') toast('계정 기록을 확인했어요.');
  }

  function downloadNotes() {
    const a = document.createElement('a');
    const snapshot = {...db, drafts:db.tours.flatMap(t=>t.shops.map(s=>loadDraft(s.id)).filter(Boolean))};
    a.href = URL.createObjectURL(new Blob([JSON.stringify(snapshot)],{type:'application/json'}));
    a.download = 'dretour-'+todayISO()+'.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  function guestTour() {
    try {
      const data = JSON.parse(localStorage.getItem('dretour.v1') || 'null');
      return data?.tours?.find(t => t.id === data.activeTourId && t.shops?.length);
    } catch { return null; }
  }
  function previousTour() {
    if (!account) return null;
    try {
      const data = JSON.parse(localStorage.getItem('dretour.v1.legacy') || 'null');
      return data?.tours?.find(t => t.id === data.activeTourId && t.shops?.length &&
        db.tours.some(known => known.id === t.id && known._base));
    } catch { return null; }
  }
  async function importTour(previous = false) {
    const source = previous ? previousTour() : guestTour(), gen = generation;
    if (!account || !source || !await showModal({title:'이 기기의 기록을 복사할까요?',
      body:previous ? '이전 버전에 남은 피팅 기록을 별도 투어로 복사해요. 지금 기록도 그대로 남아요.' :
        '게스트로 저장한 드레스샵과 피팅 기록을 현재 계정의 별도 투어에 복사해요. 게스트 원본도 남아요.',
      confirm:'복사하기'}) || gen !== generation) return;
    const copy = duplicateTour({...source, shops:source.shops.map(normalizeShop)});
    const before = db;
    db = {...db, tours:[copy, ...db.tours], activeTourId:copy.id};
    if (saveNow()) go('#/tour');
    else db = before;
  }

  function sessionChanged(user) {
    const id = user?.id || '';
    if (finishStroke) finishStroke();
    flushPendingSave();
    clearTimeout(retryTimer);
    generation++;
    writing = null;
    retries = 0;
    conflictId = null;
    account = id;
    activeFit = finishStroke = null;
    ui.sheet = ui.shopSheet = ui.infoSheet = ui.shopEdit = false;
    ui.pickedMeta = null;
    ui.exploreQ = '';
    const root = document.getElementById('modal-root');
    root.className = 'modal-root';
    root.innerHTML = '';
    DB_KEY = id ? 'dretour.v1.user.'+id : 'dretour.v1';
    DRAFT_KEY = DB_KEY + '.draft';
    CHECKLIST_KEY = DB_KEY + '.checklist';
    blocked = false;
    diskValue = null;
    db = loadDB();
    localState = blocked ? 'error' : 'saved';
    showSaveError(blocked);
    let pending = false;
    try {
      pending = sessionStorage.getItem('dretour.oauth_pending') === '1';
      sessionStorage.removeItem('dretour.oauth_pending');
    } catch {}
    if (id) setAuth('kakao');
    else if (getAuth() === 'kakao') setAuth('');
    if (id && (pending || !location.hash)) history.replaceState(null,'',location.pathname+'#/tour');
    if (!id && (pending || /access_token=|error=/.test(location.hash))) {
      history.replaceState(null,'',location.pathname+'#/cover');
      toast('로그인을 완료하지 못했어요. 다시 시도해 주세요.');
    }
    setSync(id ? 'loading' : 'guest');
    render();
    if (id) synchronize(true);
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
      setSaveState('saved');
      showSaveError(false);
      return true;
    } catch {
      setSaveState('error');
      showSaveError(true);
      return false;
    }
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
    [d.fabric, d.neckline, (d.skirt && d.skirt !== '기본' ? d.skirt : null),
      (d.bolero && d.bolero !== '볼레로 없음' ? d.bolero : null),
      (d.beads ? '잔잔비즈' : V050_DETAILS.find(v => v.id === d.v050Detail && v.id !== 'none')?.label),
      V050_OVERSKIRTS.find(v => v.id === d.overskirt && v.id !== 'none')?.label,
      (d.veil ? '베일' : null), d.condition].forEach(function (v) { if (v) t.push(v); });
    return t;
  }
  function isEmptyDraft(d) {
    return !d.line && !d.v050Top && !d.v050Detail && !d.overskirt && !d.holdReason && !String(d.memo || '').trim() && (!d.actions || !d.actions.length) &&
      !d.fav && !d.hold && !d.neckline && !d.skirt && !d.bolero && !d.fabric && !d.condition &&
      !d.lighting && !d.lace && !d.veil && !d.beads && d.extra == null;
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
    if (b.deadlineDayOnly) return { kind: 'unknown', label: '당일 한정', sub: '당일이라고만 들음', minutes: null };
    return { kind: 'unknown', label: '미기록', sub: '', minutes: null };
  }
  function closeText(shop) {
    return shop.close && shop.close.time ? shop.close.time : '미기록';
  }

  /* ---------------------------------------------------------------- auth */
  function getAuth() {
    try { return localStorage.getItem(AUTH_KEY) || ''; } catch (e) { return ''; }
  }
  function setAuth(mode) {
    try {
      if (mode) localStorage.setItem(AUTH_KEY, mode);
      else localStorage.removeItem(AUTH_KEY);
    } catch (e) {}
  }

  /* ---------------------------------------------------------------- router */
  function currentRoute() {
    var h = String(location.hash || '').replace(/^#\/?/, '');
    var parts = h.split('/').filter(Boolean);
    if (parts[0] === 'cover') return { name: 'cover' };
    if (parts[0] === 'tour') return { name: 'tour' };
    if (parts[0] === 'explore') return { name: 'explore' };
    if (parts[0] === 'my') return { name: 'my' };
    if (parts[0] === 'shop' && parts[1]) {
      if (parts[2] === 'conditions') return { name: 'conditions', shopId: parts[1] };
      return { name: 'shop', shopId: parts[1] };
    }
    if (parts[0] === 'fit' && parts[1]) return { name: 'fit', shopId: parts[1], dressId: parts[2] || 'new' };
    if (parts[0] === 'compare') return { name: 'compare' };
    if (parts[0] === 'guides') return { name: 'guides' };
    if (parts[0] === 'guide' && parts[1] != null) return { name: 'guide', guideIdx: parts[1] };
    if (parts[0] === 'encyclopedia') return { name: 'encyclopedia' };
    return { name: 'cover' };
  }
  function routeKey(r) { return [r.name, r.shopId || '', r.dressId || '', r.tourId || '', r.guideIdx || ''].join('|'); }
  function go(href) {
    if (location.hash === href) render();
    else location.hash = href;
  }
  function back() {
    if (history.length > 1) history.back();
    else go('#/tour');
  }

  /* ------------------------------------------------------- fit draft cycle */
  function blankDraft() {
    return {
      line: null, hold: false, holdReason: '', neckline: null, skirt: null, bolero: null, fabric: null,
      condition: null, lighting: null, lace: false, veil: false, beads: false,
      v050Top: null, v050Detail: null, overskirt: null, extra: null,
      memo: '', fav: false, actions: []
    };
  }
  function ensureFit(route) {
    var f = findShopById(route.shopId);
    if (!f) return null;
    ui.drawMode = false;
    ui.fitSide = 'front';
    ui.focus = 'full';
    if (route.dressId && route.dressId !== 'new') {
      var dress = null;
      for (var i = 0; i < f.shop.dresses.length; i++) if (f.shop.dresses[i].id === route.dressId) dress = f.shop.dresses[i];
      if (!dress) return null;
      activeFit = {
        shopId: f.shop.id,
        dressId: dress.id,
        number: dress.number,
        existing: true,
        data: { ...blankDraft(), ...dress, actions: studio.normalizeActions(dress.drawing.actions) }
      };
    } else {
      var data = loadDraft(f.shop.id)?.data || {};
      activeFit = {
        shopId: f.shop.id, dressId: null, number: nextNumber(f.shop), existing: false,
        data: { ...blankDraft(), ...data, line: LINE_KEYS.includes(data.line) ? data.line : null,
          actions: studio.normalizeActions(data.actions) }
      };
    }
    ui.fitTab = activeFit.data.line ? 'top' : 'line';
    return activeFit;
  }
  function dressRecord(fit, previous) {
    return normalizeDress({
      ...fit.data, id: previous?.id || uid('d'), number: fit.number,
      drawing: { actions: fit.data.actions }, createdAt: previous?.createdAt, updatedAt: nowISO()
    }, fit.number - 1);
  }

  function applyFitToDress(fit) {
    var item = findShopById(fit.shopId)?.shop.dresses.find(d => d.id === fit.dressId);
    if (item) Object.assign(item, dressRecord(fit, item));
  }
  function commitFit() {
    if (!activeFit) return true;
    if (finishStroke) finishStroke();
    var fitShop = activeFit.shopId;
    var f = findShopById(fitShop);
    if (!f) { activeFit = null; clearDraftStorage(fitShop); return true; }
    var empty = isEmptyDraft(activeFit.data);
    var ok = true;

    if (activeFit.dressId && activeFit.changed) {
      var dress = null;
      for (var j = 0; j < f.shop.dresses.length; j++) if (f.shop.dresses[j].id === activeFit.dressId) dress = f.shop.dresses[j];
      if (dress) {
        applyFitToDress(activeFit);
        touchTour(f.tour);
        ok = saveNow();
      }
    } else if (!activeFit.dressId && !empty) {
      var created = dressRecord(activeFit);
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
      if (!activeFit.dressId) clearDraftStorage(fitShop);
      activeFit = null;
    }
    return ok;
  }
  function flushFit() {
    if (!activeFit) return true;
    return commitFit();
  }
  function snapshotFit() {
    if (!activeFit) return;
    if (activeFit.dressId) {
      activeFit.changed = true;
      applyFitToDress(activeFit);
      var f = findShopById(activeFit.shopId);
      touchTour(f ? f.tour : null);
      scheduleSave();
    } else {
      saveDraftStorage();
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
          : '') +
      '</div>' +
      '</header>';
  }

  /* ---------------------------------------------------------------- views */
  function shopCard(shop, idx) {
    var count = shop.dresses.length;
    var favs = shop.dresses.filter(function (d) { return d.fav; }).length;
    var quote = shop.quote.base != null ? won(shop.quote.base) : '견적 미기록';
    var meta = (loadDraft(shop.id) ? '작성 중 · ' : '') + (count ? '드레스 ' + count + '벌' + (favs ? ' · 찜 ' + favs : '') : '기록 전') + ' · ' + quote;
    var no = idx + 1 < 10 ? '0' + (idx + 1) : String(idx + 1);
    if (ui.shopEdit) {
      return '<div class="shop-card is-editing">' +
        '<span class="shop-no">' + no + '</span>' +
        '<div class="shop-card-body">' +
          '<span class="shop-name">' + esc(shop.name) + '</span>' +
          '<span class="shop-meta">' + esc(meta) + '</span>' +
        '</div>' +
        '<button type="button" class="shop-del-btn" data-act="shop-delete-ask" data-shop="' + shop.id + '">삭제</button>' +
      '</div>';
    }
    return '<button class="shop-card' + (ui.justAddedId === shop.id ? ' is-just-added' : '') + '" data-act="go" data-href="#/shop/' + shop.id + '">' +
      '<span class="shop-no">' + no + '</span>' +
      '<div class="shop-card-body">' +
        '<span class="shop-name">' + esc(shop.name) + '</span>' +
        '<span class="shop-meta">' + esc(meta) + '</span>' +
      '</div>' +
      '<span class="chev">›</span>' +
      '</button>';
  }

  function coverDesign(dress, position, label) {
    return '<div class="cover-card is-'+position+'"><div class="cover-img-wrap">' +
      studio.renderDressSVG(toV050Dress(dress), {surfaceStyle:'master'}) +
      '</div><span>'+label+'</span></div>';
  }

  function viewCover() {
    var sbUser = window.DRETOUR_SYNC ? window.DRETOUR_SYNC.getUser() : null;
    var sbProf = window.DRETOUR_SYNC ? window.DRETOUR_SYNC.getProfile() : null;
    var isSignedIn = !!sbUser;
    var enterLabel = (sbProf && sbProf.nickname)
      ? (sbProf.nickname + '님의 드레스샵 보기')
      : '내 드레스샵 보기';
    return '<div class="screen cover-screen">' +
      '<header class="tourbar">' +
        '<span class="wordmark">DRÉTOUR</span><span class="wordmark-kr">드투어</span>' +
        (isSignedIn ? '<button type="button" class="tour-auth-btn" data-act="go" data-href="#/my">MY</button>' : '') +
      '</header>' +
      '<div class="cover-copy">' +
        '<p class="cover-kicker">BRIDAL FITTING NOTE</p>' +
        '<h1 class="cover-title">드레스 투어 노트</h1>' +
        '<p class="cover-sub">피팅 스케치부터 드레스샵 비교까지</p>' +
      '</div>' +
      '<div class="cover-visual" aria-hidden="true">' +
        '<div class="cover-trio">' +
          coverDesign({line:'bell',v050Top:'square',fabric:'미카도',v050Detail:'bow'},'left','BELL') +
          coverDesign({line:'aline',v050Top:'offshoulder',v050Detail:'floral',placement:'bodice',overskirt:'petals',veil:true},'center','A-LINE') +
          coverDesign({line:'mermaid',v050Top:'vneck',fabric:'새틴',v050Detail:'pearls'},'right','MERMAID') +
        '</div>' +
      '</div>' +
      '<div class="cover-actions">' +
        (isSignedIn
          ? '<button type="button" class="btn btn-primary btn-cover-enter" data-act="go" data-href="#/tour">' + esc(enterLabel) + '</button>' +
            '<button type="button" class="btn btn-cover-guest" data-act="go" data-href="#/my">마이페이지</button>'
          : '<button type="button" class="btn btn-kakao" data-act="auth-kakao">' +
              SVG.kakao + '<span>카카오로 시작하기</span>' +
            '</button>' +
            '<button type="button" class="btn btn-cover-guest" data-act="auth-guest">로그인 없이 이 기기에 기록하기</button>') +
      '</div>' +
    '</div>';
  }

  var CHECKLIST_KEY = 'dretour.v1.checklist';
  var CHECKLIST_ITEMS = [
    { id: 'bra', title: '누드브라 · 심리스 속옷', sub: '오프숄더·깊은 넥라인 피팅 필수' },
    { id: 'shorts', title: '스킨톤 속바지 · 얇은 가디건', sub: '환복 대기 중 체온 유지' },
    { id: 'fee', title: '피팅비 현금 · 계좌이체 준비', sub: '샵당 5.5~11만 원 내외' },
    { id: 'ref', title: '원하는 무드 레퍼런스 3~5장', sub: '선호 실루엣·디테일 공유용' },
    { id: 'heel', title: '본식 웨딩슈즈 굽 높이 메모', sub: '7~10cm 기준 기장 체크' },
    { id: 'hall', title: '예식장 홀 조명·버진로드 사진', sub: '실크/비즈 추천 상담용' }
  ];

  function loadChecklist() {
    try { return JSON.parse(localStorage.getItem(CHECKLIST_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function saveChecklist(map) {
    try { localStorage.setItem(CHECKLIST_KEY, JSON.stringify(map || {})); } catch (e) {}
  }

  var TIP_ITEMS = [
    {
      tag: '본식 · 촬영',
      title: '홀 조명으로 고르는 실크 vs 비즈',
      sub: '채플·하우스 vs 호텔 어두운 홀',
      art: 'assets/card_semimermaid.png',
      lead: '드레스 원단은 샵 조명이 아니라 내 예식장 조명에서 살아야 합니다. 투어 전 홀 밝기부터 확인하고 피팅 순서를 잡으세요.',
      sections: [
        {
          heading: '예식 홀 조명별 추천 원단',
          items: [
            { title: '밝은 채플 · 하우스 · 야외 홀', desc: '자연광과 전체 조명이 밝아 비즈 반사보다 원단 자체의 결이 돋보여요. 미카도 실크, 도비 실크, 깔끔한 오간자·레이스 조합이 가장 또렷하게 나옵니다.' },
            { title: '어두운 호텔 · 컨벤션 · 웨딩홀', desc: '핀조명(스포트라이트)이 위에서 강하게 떨어지므로 잔잔한 비즈, 진주, 크리스탈, 입체 플라워 레이스가 움직일 때마다 반짝임을 잡아줍니다.' },
            { title: '중간 밝기 일반 홀', desc: '상체는 레이스나 잔잔한 비즈로 얼굴빛을 밝히고 스커트는 튤·실크로 내려가는 믹스 타입이 사진과 실물 밸런스가 가장 좋아요.' }
          ]
        },
        {
          heading: '본식 vs 촬영 드레스 고르는 기준',
          items: [
            { title: '본식 드레스', desc: '하객 시선은 앞모습 30%, 버진로드 뒷모습 70%예요. 트레인 길이, 힙라인 핏, 베일을 얹었을 때의 뒤태를 꼭 확인하세요.' },
            { title: '스튜디오 촬영 드레스', desc: '정면 상체 컷이 대부분이라 넥라인·볼레로 변형이 풍부한 벌, 과감한 머메이드, 유색이나 셔링 디테일이 사진에 잘 남습니다.' }
          ]
        }
      ],
      askTip: '피팅 전 샵에 예식장 홀 사진 2~3장을 보여주며 “저희 홀 조명 아래서 제일 잘 사는 원단으로 먼저 입어보고 싶어요”라고 말하면 추천 정확도가 확 올라갑니다.'
    },
    {
      tag: '예산 체크',
      title: '투어 전 꼭 묻는 숨은 추가금',
      sub: '헬퍼비 · 상위라인 · 가봉비 정리',
      art: 'assets/veil_neutral.png',
      lead: '기본 견적만 보고 결정하면 본식 직전 가봉 단계에서 50~150만 원이 더 붙기 쉽습니다. 투어 자리에서 항목별 유무를 숫자로 확인해 두세요.',
      sections: [
        {
          heading: '청담 샵 기준 5대 추가금 체크리스트',
          items: [
            { title: '1. 헬퍼비 (25~35만 원 내외)', desc: '대부분 스드메 기본 견적과 별도로 현장에서 이모님께 직접 드립니다. 지방·야외 예식 출장비, 2부 드레스 연장비, 식대 포함 여부를 미리 물어보세요.' },
            { title: '2. 상위 라인 · 신상 지정금 (30~100만 원+)', desc: '샵마다 기본 라인 외에 블랙라벨·수입·신상 라인이 나뉘어요. 오늘 마음에 든 드레스가 기본인지, 추가금이 붙는 라인인지 홀딩 번호와 함께 적어두세요.' },
            { title: '3. 피팅비 · 가봉비 (5.5~11만 원)', desc: '투어 피팅비는 샵당 5.5~11만 원 선이고, 촬영 가봉·본식 가봉 때 별도 비용이나 원본 구매 조건이 있는지 확인해야 합니다.' },
            { title: '4. 부속 · 변형 비용', desc: '롱베일, 볼레로 추가, 유색 2부 드레스 대여가 패키지 포함인지 건당 추가인지 체크하세요.' },
            { title: '5. 당일 지정 혜택 마감 조건', desc: '첫 방문 당일 계약 시 피팅비 면제나 라인 업그레이드가 걸리는 경우가 많습니다. 마감 시각(예: 당일 오후 6시)과 취소 시 계약금 규정을 꼭 확인하세요.' }
          ]
        }
      ],
      askTip: '“오늘 입어본 것 중에 추가금 없는 기본 라인과 블랙라벨 차이까지 다 포함해서 총액으로 적어주실 수 있나요?” 한 마디면 비교가 훨씬 쉬워집니다.'
    },
    {
      tag: '체형 보완',
      title: '팔뚝·부유방 커버 넥라인 조합',
      sub: '오프숄더 · 브이넥 · 볼레로 변형',
      art: 'assets/card_slim.png',
      lead: '단점을 천으로 무작정 덮기보다 시선을 쇄골·목선·허리선으로 분산시키는 넥라인이 훨씬 날씬해 보입니다.',
      sections: [
        {
          heading: '고민 부위별 추천 & 피할 조합',
          items: [
            { title: '팔뚝 · 부유방이 신경 쓰일 때', desc: '추천: 팔 가장 굵은 부위 살짝 위로 걸치는 얇은 오프숄더, 사선 드레이프, 캡소매, 시스루 긴팔 볼레로.\n피할 것: 팔 중간에서 딱 끊기는 애매한 반팔 퍼프, 겨드랑이를 파고드는 얇은 끈.' },
            { title: '목이 짧거나 상체 볼륨이 큰 편', desc: '추천: 쇄골이 시원하게 드러나는 깊은 브이넥, 스퀘어넥, 하트 탑.\n피할 것: 목까지 올라오는 하이넥이나 턱 밑까지 레이스가 꽉 찬 디자인.' },
            { title: '어깨가 좁거나 일자 쇄골을 원할 때', desc: '추천: 일자 보트넥, 어깨 끝을 감싸는 세미 오프숄더, 스트랩리스 하트 탑.' },
            { title: '하체 · 골반 커버가 필요할 때', desc: '추천: 허리선부터 자연스럽게 퍼지는 A라인, 허리를 잘록하게 잡아주는 벨라인.' }
          ]
        },
        {
          heading: '한 벌로 2~3가지 분위기 내는 변형 팁',
          items: [
            { title: '볼레로 · 케이프 레이어드', desc: '기본 하트 탑이나 튜브탑 드레스 위에 레이스 볼레로, 비즈 케이프, 오프숄더 밴드를 얹으면 본식과 촬영, 1부와 2부 분위기를 완전히 다르게 연출할 수 있어요.' }
          ]
        }
      ],
      askTip: '“이 드레스에 얹어볼 수 있는 볼레로나 오프숄더 변형도 같이 피팅해 볼 수 있을까요?”라고 물으면 1벌 값으로 여러 느낌을 확인할 수 있어요.'
    },
    {
      tag: '투어 실전',
      title: '당일 지정 혜택과 도안 기록법',
      sub: '촬영 불가 대응 · 홀딩 번호 남기기',
      art: 'assets/card_empire.png',
      lead: '청담 드레스샵 대부분은 피팅 중 사진 촬영이 금지됩니다. 3~4곳을 돌고 나면 기억이 섞이므로, 샵을 나오자마자 3분 안에 도안과 숫자를 남겨야 합니다.',
      sections: [
        {
          heading: '투어 당일 4단계 실전 루틴',
          items: [
            { title: '1. 입장 직후 — 홀 사진 · 예산 먼저 공유', desc: '예식장 홀 조명 사진과 원하는 분위기 레퍼런스 3~5장을 먼저 보여줘야 엉뚱한 드레스 피팅으로 시간을 쓰지 않아요.' },
            { title: '2. 피팅 중 — 3가지만 기억하기', desc: '① 실루엣·소재, ② 가장 예뻤던 포인트(예: 뒷단추·비즈감), ③ 샵에서 불러주는 드레스 홀딩 번호.' },
            { title: '3. 퇴실 후 3분 — 드투어에 바로 기록', desc: '카페나 차로 이동하자마자 라인·넥라인·소재를 찍고, 별표(1픽)와 견적·추가금을 바로 적어두세요.' },
            { title: '4. 마감 전 — 2곳 나란히 비교', desc: '당일 지정 혜택 마감 시각 전에 비교 화면에서 총 견적(기본+추가금)과 1픽 드레스를 나란히 보고 결정합니다.' }
          ]
        }
      ],
      askTip: '피팅 끝나고 나오면서 실장님께 “아까 두 번째·네 번째 입었던 드레스 코드명(번호)이랑 추가금 메모만 다시 한 번 확인해도 될까요?” 하고 꼭 받아 적으세요.'
    }
  ];

  var LINE_GUIDE_ITEMS = [
    {
      img: 'assets/card_aline.png',
      name: 'A라인',
      tag: '체형 커버 · 올라운더',
      desc: '허리선에서 아래로 알파벳 A처럼 자연스럽게 퍼지는 가장 기본적인 실루엣이에요.',
      fit: '하체·골반 커버가 필요하거나 어떤 홀에서도 무난하고 단아한 균형을 원할 때',
      hall: '채플 · 일반 웨딩홀 · 하우스웨딩 전천후'
    },
    {
      img: 'assets/card_bell.png',
      name: '벨라인',
      tag: '웅장함 · 공주 무드',
      desc: '허리를 잘록하게 잡고 스커트가 종 모양으로 풍성하게 퍼져 시선을 압도하는 라인이에요.',
      fit: '상체는 슬림하게, 하체는 볼륨 있게 연출해 잘록한 허리를 강조하고 싶을 때',
      hall: '천고가 높은 호텔 · 넓은 컨벤션 · 긴 버진로드'
    },
    {
      img: 'assets/card_mermaid.png',
      name: '머메이드',
      tag: '바디라인 · 우아함',
      desc: '상체부터 골반·무릎선까지 몸의 곡선을 따라 흐르다 아래에서 드라마틱하게 퍼지는 라인이에요.',
      fit: '골반·허리 라인을 살려 성숙하고 세련된 무드를 내고 싶을 때',
      hall: '호텔 · 야외 나이트 웨딩 · 스튜디오 촬영'
    },
    {
      img: 'assets/card_semimermaid.png',
      name: '세미머메이드',
      tag: '활동성 · 인기 1순위',
      desc: '정통 머메이드보다 무릎 위쪽부터 여유 있게 떨어져 걷기 편하면서도 슬림해 보이는 라인이에요.',
      fit: '머메이드 핏은 원하지만 과한 압박감 없이 편한 걸음을 원할 때',
      hall: '채플 · 하우스 · 호텔 모두 잘 어울림'
    },
    {
      img: 'assets/card_slim.png',
      name: '슬림 · H라인',
      tag: '모던 · 시크',
      desc: '과한 패티코트 없이 몸을 따라 일자로 떨어지는 단정하고 세련된 실루엣이에요.',
      fit: '군더더기 없이 깔끔한 무드, 키가 크거나 슬림한 체형을 자연스럽게 살릴 때',
      hall: '스몰웨딩 · 가든 · 레스토랑 · 2부 드레스'
    },
    {
      img: 'assets/card_empire.png',
      name: '엠파이어',
      tag: '로우 웨이스트 · 여신 무드',
      desc: '가슴 바로 아래 높은 허리선에서 길게 떨어져 다리가 길어 보이고 배 부분 압박이 적어요.',
      fit: '키가 작아 다리 비율을 길어 보이게 하거나 편안한 착용감을 원할 때',
      hall: '야외 · 가든 · 제주 스냅 · 하우스웨딩'
    }
  ];

  var FABRIC_GUIDE_ITEMS = [
    { name: '미카도 실크', tag: '힘 있는 광택', desc: '두께감과 탄탄한 힘이 있어 주름이 굵고 고급스럽게 잡혀요. A라인·벨라인의 정갈한 핏을 가장 잘 살립니다.', hall: '밝은 채플 · 클래식 호텔' },
    { name: '도비 · 새틴 실크', tag: '부드러운 흐름', desc: '바디라인을 따라 매끈하고 유려하게 감기는 얇은 실크예요. 머메이드·슬림 라인에서 은은한 윤기가 살아납니다.', hall: '하우스 · 스튜디오 · 모던 홀' },
    { name: '튤 (Tulle)', tag: '가벼운 볼륨', desc: '망사 조직이 여러 겹 겹쳐 몽환적이고 여리여리한 볼륨을 만들어요. 움직일 때마다 가볍게 흩날리는 느낌이 큽니다.', hall: '야외 · 채플 · 로맨틱 컨셉' },
    { name: '오간자 실크', tag: '투명한 결', desc: '비침이 있고 얇으면서도 적당한 힘이 있어 층진 러플이나 드레이프가 풍성하면서도 답답하지 않게 살아나요.', hall: '자연광 채플 · 가든 웨딩' },
    { name: '비즈 · 입체 레이스', tag: '조명 반사', desc: '진주·크리스탈·플라워 아플리케가 조명을 받아 화사하게 반짝여요. 어두운 홀에서 존재감이 가장 큽니다.', hall: '어두운 호텔 · 컨벤션 홀' }
  ];

  function appTabBar(activeKey) {
    var tabs = [
      { key: 'tour', href: '#/tour', label: '메인', icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>' },
      { key: 'explore', href: '#/explore', label: '샵 탐색', icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' },
      { key: 'compare', href: '#/compare', label: '비교', icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/></svg>' },
      { key: 'my', href: '#/my', label: '마이', icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>' }
    ];
    return '<nav class="app-tabbar" aria-label="하단 메뉴">' + tabs.map(function (t) {
      return '<button type="button" class="app-tab' + (activeKey === t.key ? ' is-on' : '') + '" data-act="go" data-href="' + t.href + '">' +
        t.icon + '<span>' + t.label + '</span></button>';
    }).join('') + '</nav>';
  }

  function viewTour() {
    var tour = activeTour();
    var shops = tour ? tour.shops : [];
    if (!shops.length && ui.shopEdit) ui.shopEdit = false;
    var sbProf = window.DRETOUR_SYNC ? window.DRETOUR_SYNC.getProfile() : null;
    var greet = (sbProf && sbProf.nickname)
      ? ('안녕하세요, ' + esc(sbProf.nickname) + '님.')
      : '오늘의 드레스 투어';

    var head = '<header class="tourbar">' +
      '<span class="wordmark">DRÉTOUR</span><span class="wordmark-kr">드투어</span>' +
      '<button class="tourbar-badge" data-act="go" data-href="#/my" data-sync></button>' +
      '</header>';

    var hero = '<section class="home-hero">' +
      '<h1 class="home-greet">' + greet + '</h1>' +
      '<p class="home-sub">입어 본 순서대로 드레스를 기록해요.</p>' +
      '<div class="tour-add"><button class="btn btn-primary" data-act="shop-sheet-open">드레스샵 추가</button></div>' +
      '</section>';

    var guideBanner = '<button type="button" class="home-guide-banner" data-act="go" data-href="#/encyclopedia">' +
      '<div class="home-guide-copy">' +
        '<span class="home-guide-kicker">라인 · 소재 도감</span>' +
        '<strong class="home-guide-title"><span class="home-guide-mark">원하는 실루엣,</span><br>한눈에 비교해요</strong>' +
        '<span class="home-guide-meta">실루엣 6종 · 소재 5종 보기 ›</span>' +
      '</div>' +
      '<div class="home-guide-collage" aria-hidden="true">' +
        '<img class="hg-img hg-left" src="assets/card_mermaid.png" alt="" decoding="async">' +
        '<img class="hg-img hg-mid" src="assets/card_aline.png" alt="" decoding="async">' +
        '<img class="hg-img hg-right" src="assets/card_bell.png" alt="" decoding="async">' +
      '</div>' +
      '</button>';

    var tipArts = ['assets/card_semimermaid.png', 'assets/veil_neutral.png', 'assets/card_slim.png', 'assets/card_empire.png'];
    var tipsSection = '<section class="home-sec">' +
      '<div class="home-sec-head">' +
        '<h2 class="home-card-title">피팅 가이드</h2>' +
        '<button type="button" class="home-card-more" data-act="go" data-href="#/guides">더보기 ›</button>' +
      '</div>' +
      '<div class="tip-slider" id="tip-slider">' +
        TIP_ITEMS.map(function (t, i) {
          return '<button type="button" class="tip-slide tip-tone-' + (i % 4) + '" data-act="go" data-href="#/guide/' + i + '">' +
            '<div class="tip-slide-copy">' +
              '<span class="tip-tag">' + esc(t.tag) + '</span>' +
              '<strong class="tip-title">' + esc(t.title) + '</strong>' +
              '<span class="tip-sub">' + esc(t.sub) + '</span>' +
              '<span class="tip-more">가이드 읽기 ›</span>' +
            '</div>' +
            '<div class="tip-slide-art"><img src="' + tipArts[i % tipArts.length] + '" alt=""></div>' +
          '</button>';
        }).join('') +
      '</div>' +
      '<div class="tip-dots" id="tip-dots">' +
        TIP_ITEMS.map(function (_, i) {
          return '<span class="tip-dot' + (i === 0 ? ' is-on' : '') + '"></span>';
        }).join('') +
      '</div>' +
      '</section>';

    var quickNames = ['엘리자베스 럭스', '메종레브', '소유브라이덜', '아틀리에쿠', '로즈로사'];
    var quickBtns = quickNames.map(function (qn) {
      return '<button type="button" class="quick-shop-chip" data-act="quick-shop" data-name="' + esc(qn) + '">+ ' + esc(qn) + '</button>';
    }).join('');

    var searchInline = '<button type="button" class="home-search-inline" data-act="go" data-href="#/explore">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<span>청담 드레스샵 ' + SHOP_DB.length + '곳 검색하기</span>' +
      '<span class="home-search-chev">›</span>' +
      '</button>';

    var shopsSection = '<section class="home-sec">' +
      (shops.length
        ? '<div class="tour-list-head">' +
            '<span class="tour-count">내 드레스샵 <strong>' + shops.length + '</strong></span>' +
            '<button type="button" class="tour-edit-btn' + (ui.shopEdit ? ' is-on' : '') + '" data-act="toggle-shop-edit">' + (ui.shopEdit ? '완료' : '편집') + '</button>' +
          '</div>' +
          '<div class="shop-list">' + shops.map(shopCard).join('') + '</div>' +
          '<div class="tour-cta"><button class="btn" data-act="go" data-href="#/compare">드레스샵 비교<span class="chev">›</span></button></div>'
        : '<div class="tour-empty-wrap">' +
            searchInline +
            '<div class="quick-shops">' +
              '<p class="quick-shops-label">드레스샵 바로 담기</p>' +
              '<div class="quick-shops-row">' + quickBtns + '</div>' +
            '</div>' +
          '</div>') +
      (shops.length ? '<div style="margin-top:12px">' + searchInline + '</div>' : '') +
      '</section>';

    var chkMap = loadChecklist();
    var chkDone = CHECKLIST_ITEMS.filter(function (c) { return !!chkMap[c.id]; }).length;
    var checklistSection = '<section class="home-sec">' +
      '<div class="home-sec-head">' +
        '<h2 class="home-card-title">투어 당일 준비물</h2>' +
        '<span class="home-card-badge">' + chkDone + '/' + CHECKLIST_ITEMS.length + '</span>' +
      '</div>' +
      '<div class="chk-list">' +
        CHECKLIST_ITEMS.map(function (c) {
          var done = !!chkMap[c.id];
          return '<button type="button" class="chk-row' + (done ? ' is-done' : '') + '" data-act="toggle-chk" data-id="' + c.id + '">' +
            '<span class="chk-box">' + (done ? '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.2 6.5 11.2 12.5 5.2"/></svg>' : '') + '</span>' +
            '<span class="chk-text">' +
              '<span class="chk-title">' + esc(c.title) + '</span>' +
              '<span class="chk-sub">' + esc(c.sub) + '</span>' +
            '</span>' +
          '</button>';
        }).join('') +
      '</div>' +
      '</section>';

    return '<div class="screen tour-screen home-screen">' +
      '<div class="home-top">' + head + hero + '</div>' +
      '<div class="home-sheet">' + shopsSection + guideBanner + tipsSection + checklistSection + '</div>' +
      appTabBar('tour') +
      '</div>';
  }

  function viewExplore() {
    var tour = activeTour();
    var addedMap = {};
    if (tour && tour.shops) tour.shops.forEach(function (s) { addedMap[s.name] = true; });
    var q = (ui.exploreQ || '').trim();
    var items = SHOP_DB.filter(function (s) {
      if (!q) return true;
      return s.name.indexOf(q) >= 0 || (s.addr && s.addr.indexOf(q) >= 0);
    });
    return '<div class="screen explore-screen">' +
      '<header class="tourbar">' +
        '<span class="wordmark">DRÉTOUR</span><span class="wordmark-kr">드레스샵 ' + SHOP_DB.length + '곳</span>' +
      '</header>' +
      '<div class="explore-search-wrap">' +
        '<svg class="explore-search-ico" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
        '<input type="search" id="explore-search" class="explore-search" placeholder="드레스샵 이름이나 지역 검색" value="' + esc(ui.exploreQ || '') + '" autocomplete="off">' +
      '</div>' +
      '<div class="explore-list">' +
        (items.length
          ? items.map(function (s) {
              var has = !!addedMap[s.name];
              return '<div class="explore-item">' +
                '<div class="explore-item-info">' +
                  '<div class="explore-item-name">' + esc(s.name) + '</div>' +
                  '<div class="explore-item-meta">' + esc(s.addr || '청담') + '</div>' +
                  '<div class="explore-item-links">' +
                    (s.ig ? '<a class="shop-chip is-ig" href="' + esc(s.ig) + '" target="_blank" rel="noopener">인스타 ↗</a>' : '') +
                    (s.tel ? '<a class="shop-chip" href="tel:' + esc(s.tel.replace(/[^0-9+]/g, '')) + '">' + esc(s.tel) + '</a>' : '') +
                  '</div>' +
                '</div>' +
                '<button type="button" class="explore-add-btn' + (has ? ' is-added' : '') + '" data-act="explore-add" data-name="' + esc(s.name) + '"' + (has ? ' disabled' : '') + '>' + (has ? '담김' : '+ 담기') + '</button>' +
              '</div>';
            }).join('')
          : '<p class="explore-empty">검색 결과가 없어요.</p>') +
      '</div>' +
      appTabBar('explore') +
      '</div>';
  }

  function shopInfoBlock(shop) {
    var where = shop.addr || '';
    var telLink = shop.tel
      ? '<a class="shop-chip" href="tel:' + esc(shop.tel.replace(/[^0-9+]/g, '')) + '" data-ev="tel_click" data-shop-name="' + esc(shop.name) + '">' + esc(shop.tel) + '</a>'
      : '';
    var igLine = shop.ig
      ? '<a class="shop-chip is-ig" href="' + esc(shop.ig) + '" target="_blank" rel="noopener" data-ev="ig_click" data-shop-name="' + esc(shop.name) + '">인스타그램<span class="ext">↗</span></a>'
      : '<button class="shop-chip is-empty" data-act="shop-info-open" data-shop="' + shop.id + '">인스타 추가</button>';
    return '<div class="shop-info">' +
      '<div class="shop-info-row">' +
        '<span class="shop-addr' + (where ? '' : ' is-empty') + '">' + esc(where || '위치 미기록') + '</span>' +
        '<button class="shop-edit" data-act="shop-info-open" data-shop="' + shop.id + '" aria-label="드레스샵 정보 수정">수정</button>' +
      '</div>' +
      '<div class="shop-info-chips">' + igLine + telLink + '</div>' +
      '</div>';
  }

  function viewMy() {
    var sbUser = window.DRETOUR_SYNC ? window.DRETOUR_SYNC.getUser() : null;
    var sbProf = window.DRETOUR_SYNC ? window.DRETOUR_SYNC.getProfile() : null;
    var nick = (sbProf && sbProf.nickname) ? sbProf.nickname : '카카오 회원';
    var tour = activeTour();
    var shops = tour ? tour.shops : [];
    var dressCount = shops.reduce(function (acc, s) { return acc + (s.dresses ? s.dresses.length : 0); }, 0);

    var profileCard = sbUser
      ? '<div class="my-card">' +
          '<div class="my-profile">' +
            '<div class="my-avatar">' + esc(nick.slice(0, 1)) + '</div>' +
            '<div class="my-prof-info">' +
              '<div class="my-prof-name">' + esc(nick) + '</div>' +
              '<div class="my-prof-sub">카카오 계정 · 임시 기록은 기기에만 저장</div>' +
            '</div>' +
            '<button type="button" class="my-logout" data-act="auth-logout">로그아웃</button>' +
          '</div>' +
        '</div>'
      : '<div class="my-card">' +
          '<div class="my-profile">' +
            '<div class="my-avatar is-guest"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg></div>' +
            '<div class="my-prof-info">' +
              '<div class="my-prof-name">게스트로 기록 중</div>' +
              '<div class="my-prof-sub">이 브라우저의 데이터를 지우면 기록도 사라져요.</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-kakao my-login-btn" data-act="auth-kakao">' +
            SVG.kakao + '<span>카카오로 로그인</span>' +
          '</button>' +
        '</div>';

    return '<div class="screen my-screen">' +
      '<header class="my-head">' +
        '<button type="button" class="icon-btn" data-act="back" aria-label="뒤로">' + SVG.back + '</button>' +
        '<h1 class="my-head-title">마이페이지</h1>' +
      '</header>' +
      profileCard +
      (db.tours.length > 1 ? '<div class="my-menu tour-switch">'+db.tours.map((t,i) =>
        '<button class="my-row" data-act="switch-tour" data-id="'+t.id+'"><span>'+(t.id===db.activeTourId?'✓ ':'')+esc(t.shops[0]?.name || '빈 투어')+' 외 '+Math.max(0,t.shops.length-1)+'곳</span><span class="my-row-val">투어 '+(i+1)+'</span></button>').join('')+'</div>' : '') +
      '<div class="my-menu">' +
        '<button type="button" class="my-row" data-act="go" data-href="#/tour"><span>내 투어 기록</span><span class="my-row-val">' + shops.length + '곳 · ' + dressCount + '벌 ›</span></button>' +
        (sbUser ? '<button type="button" class="my-row" data-act="sync-now"><span>동기화</span><span class="my-row-val" data-sync></span></button>' : '') +
        (previousTour() ? '<button class="my-row" data-act="import-previous">이전 버전의 투어 복사<span>›</span></button>' : '') +
        (account && guestTour() ? '<button class="my-row" data-act="import-guest">게스트 기록을 계정으로 복사<span>›</span></button>' : '') +
        '<button type="button" class="my-row" data-act="go" data-href="#/explore"><span>청담 드레스샵 ' + SHOP_DB.length + '곳 둘러보기</span><span class="my-row-val">탐색 ›</span></button>' +
        '<button type="button" class="my-row" data-act="go" data-href="#/compare"><span>내 드레스샵 비교하기</span><span class="my-row-val">비교 ›</span></button>' +
        '<button type="button" class="my-row" data-act="go" data-href="#/cover"><span>서비스 소개 표지</span><span class="my-row-val">보기 ›</span></button>' +
        '<button class="my-row" data-act="export-notes"><span>기록 백업</span><span class="my-row-val">JSON 저장 ↓</span></button>' +
        '<button class="my-row" data-act="privacy">기록 저장 및 삭제 안내<span>›</span></button>' +
      '</div>' +
      appTabBar('my') +
    '</div>';
  }

  function viewShop(shopId) {
    var f = findShopById(shopId);
    if (!f) return null;
    var shop = f.shop;
    var dl = deadlineInfo(shop, f.tour.status !== 'done');
    var dresses = sortedDresses(shop);
    var rows = dresses.map(function (d) {
      var tags = dressTags(d);
      var sub = tags.length ? tags.join(' · ') : '메모만 남김';
      var artHtml = d.line ? previewArt(shop, d) : '<div class="dress-card-empty">메모만 남김</div>';
      return '<button class="dress-card" data-act="go" data-href="#/fit/' + shop.id + '/' + d.id + '">' +
        '<div class="dress-card-art">' +
          artHtml +
          (d.fav || d.hold
            ? '<div class="dress-card-badges">' +
                (d.hold ? '<span class="mini-hold">보관 중</span>' : '') +
                (d.fav ? '<span class="dress-card-heart">' + SVG.heartFill + '</span>' : '') +
              '</div>'
            : '') +
        '</div>' +
        '<div class="dress-card-body">' +
          '<div class="dress-card-title">' + dressName(d.number) + '</div>' +
          (d.extra == null ? '' : '<div class="dress-card-sub">추가 ' + won(d.extra) + '</div>') +
          '<div class="dress-card-sub">' + esc(sub) + '</div>' +
          (d.memo ? '<div class="dress-card-memo">' + esc(d.memo) + '</div>' : '') +
        '</div>' +
        '</button>';
    }).join('');

    return '<div class="screen shop-screen">' +
      topbar(shop.name, '#/tour') +
      shopInfoBlock(shop) +
      '<button class="card cond-card" data-act="go" data-href="#/shop/' + shop.id + '/conditions">' +
        '<div class="row-between"><span class="card-title">드레스샵 조건</span><span class="chev">›</span></div>' +
        '<div class="cond-row"><span class="cond-k">기본 견적</span><span class="cond-v is-price">' + won(shop.quote.base) + (shop.quote.extra != null ? ' · 추가금 ' + won(shop.quote.extra) : '') + '</span></div>' +
        '<div class="cond-row"><span class="cond-k">혜택 마감</span><span class="cond-v' + (dl.kind === 'passed' ? ' is-warn' : '') + '">' + esc(dl.label) + '</span></div>' +
        '<div class="cond-row"><span class="cond-k">영업 종료</span><span class="cond-v">' + esc(closeText(shop)) + '</span></div>' +
      '</button>' +
      (dresses.length ? '<div class="dress-grid">' + rows + '</div>' : '<div class="empty-card" style="margin-bottom:16px">아직 기록한 드레스가 없어요.</div>') +
      '<div class="stack">' +
        '<button class="btn btn-primary" data-act="new-dress" data-shop="' + shop.id + '">' + (loadDraft(shop.id) ? '작성 중인 드레스 이어서 기록' : '새 드레스') + '</button>' +
        '<button class="btn btn-quiet" data-act="go" data-href="#/compare">다른 드레스샵과 비교</button>' +
      '</div>' +
      '</div>';
  }

  function viewFit() {
    if (!activeFit) return null;
    var f = findShopById(activeFit.shopId);
    if (!f) return null;
    var shop = f.shop, d = activeFit.data;

    var v50 = studio;
    var activeTab = ui.fitTab || 'line';
    var vDress = toV050Dress(d);

    var side = ui.fitSide;
    var stage =
      '<div class="stage-tools">' +
        '<div class="face-switch">' + [['front','앞면'],['back','뒷면']].map(([key,label]) =>
          '<button data-act="face" data-id="'+key+'" aria-pressed="'+(key===side)+'">'+label+
          (d.actions.some(a=>a.side===key) ? '<i></i>' : '')+'</button>').join('') + '</div>' +
        '<div class="face-switch">' + [['full','전체'],['top','상체'],['skirt','치마']].map(([key,label]) =>
          '<button data-act="focus" data-id="'+key+'" aria-label="'+label+' 보기" aria-pressed="'+(key===ui.focus)+'">'+label+'</button>').join('') + '</div>' +
      '</div>' +
      '<div id="v050-stage" class="v050-stage'+(ui.drawMode ? ' drawing' : '')+(d.line ? '' : ' sample')+'">' +
        studio.renderDressSVG(vDress, { surfaceStyle: 'master', side, framing: 'figure' }) +
      '</div>' +
      '<div class="stage-caption">' +
        (d.line ? '<span>'+esc(dressTags(d).join(' · '))+'</span>' : '<span>예시 도안 · 아래에서 라인을 골라 주세요</span>') +
        (d.line ? '<button data-act="export-dress" aria-label="앞뒤 도안 이미지 저장">'+SVG.download+' 도안 저장</button>' : '') +
      '</div>';

    var TABS = [
      { key: 'line', label: '라인' }, { key: 'top', label: '상의' },
      { key: 'skirt', label: '치마' }, { key: 'fabric', label: '소재' },
      { key: 'detail', label: '장식' }, { key: 'etc', label: '메모' }
    ];
    var tabBar = '<div class="v050-tabs">' + TABS.map(function (t) {
      var on = !ui.drawMode && activeTab === t.key;
      return '<button class="v050-tab' + (on ? ' is-on' : '') + '" data-act="v50-tab" data-tab="' + t.key + '" aria-pressed="' + on + '">' + t.label + '</button>';
    }).join('') + '</div>';

    var panelBody = '';
    if (ui.drawMode) {
      var toolChips = TOOLS.map(function ([key,label]) {
        var on = key === ui.tool;
        return '<button class="ink-tool" data-act="tool" data-tool="'+key+'" aria-pressed="'+on+'">' +
          '<span class="ti">' + (key === 'redo' ? SVG.undo : SVG[key]) + '</span>' + label + '</button>';
      }).join('');
      panelBody = '<div class="v050-panel v050-panel--draw"><div class="ink-tools">' + toolChips + '</div>' +
        '<div class="ink-settings">' + INKS.map(([value,label]) =>
          '<button data-act="color" style="--swatch:'+value+'" aria-label="'+label+'" data-id="'+value+'" aria-pressed="'+(value===ui.color)+'"></button>').join('') +
        '<div class="weights">' + ['작게','보통','크게'].map((label,i)=>
          '<button data-act="weight" data-id="'+i+'" aria-label="'+label+'" aria-pressed="'+(i===ui.weight)+'" style="--dot:'+(4+i*4)+'px"></button>').join('') +
        '</div><button data-act="mirror" aria-pressed="'+ui.mirror+'">좌우 대칭</button></div></div>';
    } else if (activeTab === 'fabric') {
      panelBody = '<div class="v050-panel"><div class="v050-grid v050-grid--3">' +
        V050_FABRICS.map(function (fb) {
          var on = (d.fabric === fb.value || d.fabric === fb.label);
          return '<button class="v050-card' + (on ? ' is-on' : '') + '" data-act="v50-fabric" data-value="' + esc(fb.value) + '" aria-pressed="' + on + '">' +
            '<span class="swatch swatch-' + fb.id + '"></span><span class="v050-card-lbl">' + esc(fb.label) + '</span></button>';
        }).join('') + '</div></div>';
    } else if (activeTab === 'line') {
      panelBody = '<div class="v050-panel"><div class="line-row">' +
        LINE_KEYS.map(function (k) {
          var on = d.line === k;
          var iconHtml = '<span class="v050-line-svg">' + v50.renderLineIcon(k === 'bell' ? 'ball' : k === 'semimermaid' ? 'trumpet' : k) + '</span>';
          return '<button class="line-chip' + (on ? ' is-on' : '') + '" data-act="line" data-line="' + k + '" aria-pressed="' + on + '">' +
            iconHtml + '<span>' + LINE_LABEL[k] + '</span></button>';
        }).join('') + '</div></div>';
    } else if (activeTab === 'top' && side === 'back') {
      panelBody = '<div class="v050-panel">' +
        optionGroup('등 파임', 'backline', [['natural','기본'],['vback','V백'],['lowback','로우백'],['illusionback','시스루']], d.backline) +
        optionGroup('여밈', 'closure', [['button','단추'],['corset','코르셋']], d.closure) + '</div>';
    } else if (activeTab === 'top') {
      panelBody = '<div class="v050-panel v050-panel--scroll"><div class="v050-grid v050-grid--3">' +
        V050_TOPS.map(function (tp) {
          var on = (vDress.top === tp.id && (d.v050Top || d.neckline));
          var svgIcon = v50 ? '<span class="v050-top-svg">' + v50.renderTopIcon(tp.id) + '</span>' : '';
          return '<button class="v050-card v050-card--illus' + (on ? ' is-on' : '') + '" data-act="v50-top" data-id="' + tp.id + '" data-label="' + esc(tp.label) + '" aria-pressed="' + (!!on) + '">' +
            svgIcon + '<span class="v050-card-lbl">' + esc(tp.label) + '</span></button>';
        }).join('') + '</div></div>';
    } else if (activeTab === 'skirt') {
      panelBody = '<div class="v050-panel v050-panel--scroll">' +
        '<div class="v050-subsec"><span class="v050-sublbl">실루엣</span><div class="v050-chips">' +
        SKIRTS.map(function (sk) {
          var on = (d.skirt || '기본') === sk;
          return '<button class="sub-chip' + (on ? ' is-on' : '') + '" data-act="attr-opt" data-key="skirt" data-value="' + esc(sk) + '">' + esc(sk) + '</button>';
        }).join('') + '</div></div>' +
        '<div class="v050-subsec"><span class="v050-sublbl">겹치마 · 디테일</span><div class="v050-chips">' +
        V050_OVERSKIRTS.map(function (ov) {
          var on = (d.overskirt || 'none') === ov.id;
          return '<button class="sub-chip' + (on ? ' is-on' : '') + '" data-act="v50-overskirt" data-id="' + ov.id + '">' + esc(ov.label) + '</button>';
        }).join('') + '</div></div></div>';
    } else if (activeTab === 'detail') {
      panelBody = '<div class="v050-panel v050-panel--scroll"><div class="v050-chips">' +
        V050_DETAILS.map(function (dt) {
          var isFine = dt.id === 'beads_fine';
          var on = isFine ? (!!d.beads && d.v050Detail === 'beads') : (!d.beads && (d.v050Detail || (d.lace ? 'floral' : 'none')) === dt.id);
          return '<button class="sub-chip' + (on ? ' is-on' : '') + '" data-act="v50-detail" data-id="' + dt.id + '" aria-pressed="' + on + '">' + esc(dt.label) + '</button>';
        }).join('') +
        '<button class="sub-chip' + (d.veil ? ' is-on' : '') + '" data-act="tool" data-tool="veil" aria-pressed="' + (!!d.veil) + '">베일</button>' +
        '</div>' + (['floral','beads','pearls'].includes(vDress.detail) ? optionGroup('위치','placement',[['all','전체'],['bodice','상의'],['skirt','치마'],['hem','밑단']],d.placement) : '') + '</div>';
    } else if (activeTab === 'etc') {
      panelBody = '<div class="v050-panel note-panel">' +
        '<input id="memo" class="input" type="text" aria-label="피팅 메모" placeholder="착용감, 마음에 들었던 점" value="'+esc(d.memo)+'" autocomplete="off">' +
        '<div><label>추가금 <input id="extra" type="text" maxlength="11" inputmode="numeric" placeholder="미기록" value="'+(d.extra == null ? '' : d.extra.toLocaleString('ko-KR'))+'">원</label>' +
        '<button class="qb-detail" data-act="sheet-open">상세 기록 ›</button></div></div>';
    }

    var bottomActions = '<div class="v050-actions">' +
      '<button class="v050-btn-draw' + (ui.drawMode ? ' is-on' : '') + '" data-act="toggle-draw">' +
        '<span class="ti">' + SVG.pen + '</span><span>' + (ui.drawMode ? '완료' : '그리기') + '</span>' +
      '</button>' +
      '<button class="v050-btn-next" data-act="save-dress">기록 저장</button>' +
    '</div>';

    return '<div class="fit-screen">' +
      '<header class="fit-top">' +
        '<button class="icon-btn" data-act="go" data-href="#/shop/' + shop.id + '" aria-label="뒤로">' + SVG.back + '</button>' +
        '<div class="fit-title"><span>' + esc(shop.name) + '</span><strong>' + dressName(activeFit.number) + '</strong></div>' +
        '<span class="fit-status" data-save-ind role="status"></span>' +
        '<button class="hold-pill' + (d.hold ? ' is-on' : '') + '" data-act="hold" aria-pressed="' + (!!d.hold) + '">' + (d.hold ? '보관 중' : '보관') + '</button>' +
        '<button class="heart-btn' + (d.fav ? ' is-on' : '') + '" data-act="fav" aria-label="찜" aria-pressed="' + (!!d.fav) + '">' + (d.fav ? SVG.heartFill : SVG.heart) + '</button>' +
      '</header>' +
      '<div class="stage stage--v050">' + stage + '</div>' +
      '<div class="v050-dock">' +
        (ui.drawMode ? '' : tabBar) +
        panelBody +
        bottomActions +
        (activeFit.dressId && activeTab === 'etc' && !ui.drawMode ? '<button class="delete-fit" data-act="delete-fit">이 기록 삭제</button>' : '') +
      '</div>' +
      '</div>';
  }

  function viewConditions(shopId) {
    var f = findShopById(shopId);
    if (!f) return null;
    var shop = f.shop;
    var b = shop.benefit;
    return '<div class="screen screen--flush">' +
      topbar('드레스샵 조건', '#/shop/' + shop.id) +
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
        '<label class="field-label" for="f-close">드레스샵 영업 종료</label>' +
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
      return '<div class="screen screen--flush">' + topbar('드레스샵 비교', '#/tour') +
        '<div class="empty-card" style="margin-top:24px">비교할 드레스샵이 아직 없어요.</div>' +
        '<div class="stack" style="margin-top:16px"><button class="btn btn-outline" data-act="go" data-href="#/tour">드레스샵 추가</button></div>' +
        appTabBar('compare') + '</div>';
    }
    var shops = tour.shops;
    var live = true;

    var nearest = live ? nearestDeadline(shops) : null;
    var banner = nearest
      ? '<button class="cmp-banner" data-act="go" data-href="#/shop/' + nearest.shop.id + '/conditions">' +
          '<span class="cmp-banner-ico">' + SVG.clock + '</span>' +
          '<span class="cmp-banner-k">혜택 마감</span>' +
          '<span class="cmp-banner-v">' + esc(minutesLabel(nearest.m)) + '</span>' +
          '<span class="cmp-banner-s">' + esc(nearest.shop.name) + '</span>' +
          '<span class="chev">›</span>' +
        '</button>'
      : '';

    function vshopCard(shop, idx) {
      var dl = deadlineInfo(shop, live);
      var dresses = sortedDresses(shop);
      var shopUrl = '#/shop/' + shop.id;

      var dressStrip = dresses.length
        ? '<div class="cmp-dress-strip">' +
            dresses.map(function (d) {
              var fitUrl = '#/fit/' + shop.id + '/' + d.id;
              return '<button type="button" class="cmp-dress-tile" data-act="go" data-href="' + fitUrl + '">' +
                '<div class="cmp-dress-thumb">' +
                  (d.line
                    ? previewArt(shop, d)
                    : '<span class="cmp-dress-empty">미선택</span>') +
                  (d.fav ? '<span class="cmp-dress-fav" aria-label="선호">★</span>' : '') +
                '</div>' +
                '<div class="cmp-dress-meta">' +
                  '<strong class="cmp-dress-num">' + dressName(d.number) + '</strong>' +
                  '<span class="cmp-dress-line">' + esc(d.line ? LINE_LABEL[d.line] : '라인 미선택') + '</span>' +
                  (d.extra == null ? '' : '<span class="cmp-dress-line">추가 ' + won(d.extra) + '</span>') +
                  (d.memo ? '<span class="cmp-dress-memo">' + esc(d.memo) + '</span>' : '') +
                '</div>' +
              '</button>';
            }).join('') +
          '</div>'
        : '<button type="button" class="cmp-vshop-empty" data-act="go" data-href="' + shopUrl + '">' +
            '<span>기록한 드레스가 아직 없어요 · 피팅 기록하기 ›</span>' +
          '</button>';

      return '<article class="cmp-vshop" data-card="' + shop.id + '">' +
        '<button type="button" class="cmp-vshop-head" data-act="go" data-href="' + shopUrl + '">' +
          '<div class="cmp-vshop-title-row">' +
            '<span class="idx">' + String(idx + 1).padStart(2, '0') + '</span>' +
            '<span class="cmp-vshop-name">' + esc(shop.name) + '</span>' +
            '<span class="cmp-vshop-count">' + dresses.length + '벌</span>' +
            '<span class="cmp-vshop-go">샵 보기 ›</span>' +
          '</div>' +
          '<div class="cmp-vshop-facts">' +
            '<span>기본 ' + won(shop.quote.base) + '</span>' +
            (shop.quote.extra == null ? '' : '<span>샵 추가금 ' + won(shop.quote.extra) + '</span>') +
            (shop.benefit.text ? '<span>혜택 ' + esc(shop.benefit.text) + '</span>' : '') +
            '<span class="' + (dl.kind === 'passed' ? 'is-warn' : '') + '">마감 ' + esc(dl.label) + '</span>' +
          '</div>' +
        '</button>' +
        '<button class="pick-toggle' + (tour.pick === shop.id ? ' is-on' : '') + '" data-act="pick" data-id="' + shop.id + '" aria-pressed="' + (tour.pick === shop.id) + '">' + (tour.pick === shop.id ? '★ 1픽' : '☆ 1픽으로 선택') + '</button>' +
        dressStrip +
      '</article>';
    }

    return '<div class="screen compare compare-screen">' +
      topbar('드레스샵 비교', '#/tour', 'help') +
      banner +
      '<div class="cmp-vlist">' + shops.map(vshopCard).join('') + '</div>' +
      '<div class="cmp-actions">' +
        '<button class="btn btn-primary cmp-save" data-act="save-summary">' + SVG.download + '요약 카드 저장</button>' +
        '<button class="btn btn-outline cmp-copy" data-act="copy-summary">' + SVG.copy + '내용 복사</button>' +
      '</div>' +
      appTabBar('compare') +
      '</div>';
  }

  function viewGuides() {
    var rows = TIP_ITEMS.map(function (t, i) {
      return '<button type="button" class="guide-list-card" data-act="go" data-href="#/guide/' + i + '">' +
        '<div class="guide-list-copy">' +
          '<span class="tip-tag">' + esc(t.tag) + '</span>' +
          '<strong class="guide-list-title">' + esc(t.title) + '</strong>' +
          '<span class="guide-list-sub">' + esc(t.sub) + '</span>' +
        '</div>' +
        '<div class="guide-list-art"><img src="' + esc(t.art) + '" alt="" decoding="async"></div>' +
      '</button>';
    }).join('');

    return '<div class="screen guide-screen">' +
      '<header class="my-head">' +
        '<button type="button" class="icon-btn" data-act="back" aria-label="뒤로">' + SVG.back + '</button>' +
        '<h1 class="my-head-title">피팅 가이드</h1>' +
      '</header>' +
      '<p class="guide-page-lead">투어 전부터 당일 피팅·계약 전까지 꼭 챙겨야 할 기준을 모았어요.</p>' +
      '<div class="guide-list">' + rows + '</div>' +
      '<div class="guide-footer-cta">' +
        '<button type="button" class="btn btn-outline" data-act="go" data-href="#/encyclopedia">라인 · 소재 도감 보기</button>' +
      '</div>' +
      appTabBar('tour') +
    '</div>';
  }

  function viewGuide(idxRaw) {
    var idx = parseInt(idxRaw, 10);
    var item = TIP_ITEMS[idx];
    if (!item) return null;

    var secHtml = item.sections.map(function (sec) {
      return '<section class="guide-sec">' +
        '<h2 class="guide-sec-title">' + esc(sec.heading) + '</h2>' +
        '<div class="guide-sec-list">' +
          sec.items.map(function (it) {
            return '<div class="guide-point">' +
              '<strong class="guide-point-title">' + esc(it.title) + '</strong>' +
              '<p class="guide-point-desc">' + esc(it.desc).replace(/\n/g, '<br>') + '</p>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</section>';
    }).join('');

    var others = TIP_ITEMS.map(function (t, i) {
      if (i === idx) return '';
      return '<button type="button" class="guide-next-row" data-act="go" data-href="#/guide/' + i + '">' +
        '<span><span class="guide-next-tag">' + esc(t.tag) + '</span> ' + esc(t.title) + '</span>' +
        '<span class="chev">›</span>' +
      '</button>';
    }).join('');

    return '<div class="screen guide-screen">' +
      '<header class="my-head">' +
        '<button type="button" class="icon-btn" data-act="back" aria-label="뒤로">' + SVG.back + '</button>' +
        '<h1 class="my-head-title">피팅 가이드</h1>' +
      '</header>' +
      '<article class="guide-article">' +
        '<div class="guide-hero">' +
          '<div class="guide-hero-copy">' +
            '<span class="tip-tag">' + esc(item.tag) + '</span>' +
            '<h2 class="guide-hero-title">' + esc(item.title) + '</h2>' +
            '<p class="guide-hero-sub">' + esc(item.sub) + '</p>' +
          '</div>' +
          '<div class="guide-hero-art"><img src="' + esc(item.art) + '" alt="" decoding="async"></div>' +
        '</div>' +
        '<p class="guide-lead-box">' + esc(item.lead) + '</p>' +
        secHtml +
        '<div class="guide-ask-box">' +
          '<span class="guide-ask-kicker">상담 때 바로 쓰는 질문</span>' +
          '<p class="guide-ask-text">' + esc(item.askTip) + '</p>' +
        '</div>' +
      '</article>' +
      '<section class="guide-more-sec">' +
        '<h3 class="guide-more-title">다른 가이드</h3>' +
        '<div class="guide-next-list">' + others + '</div>' +
      '</section>' +
      '<div class="guide-footer-cta">' +
        '<button type="button" class="btn btn-primary" data-act="go" data-href="#/tour">내 투어에 기록하기</button>' +
      '</div>' +
      appTabBar('tour') +
    '</div>';
  }

  function viewEncyclopedia() {
    var linesHtml = LINE_GUIDE_ITEMS.map(function (it) {
      return '<article class="ency-card">' +
        '<div class="ency-art"><img src="' + esc(it.img) + '" alt="' + esc(it.name) + ' 도안" decoding="async"></div>' +
        '<div class="ency-body">' +
          '<div class="ency-head">' +
            '<strong class="ency-name">' + esc(it.name) + '</strong>' +
            '<span class="ency-tag">' + esc(it.tag) + '</span>' +
          '</div>' +
          '<p class="ency-desc">' + esc(it.desc) + '</p>' +
          '<div class="ency-meta">' +
            '<div><span>추천 체형</span><strong>' + esc(it.fit) + '</strong></div>' +
            '<div><span>잘 맞는 홀</span><strong>' + esc(it.hall) + '</strong></div>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');

    var fabricsHtml = FABRIC_GUIDE_ITEMS.map(function (fb) {
      return '<article class="ency-fabric-card">' +
        '<div class="ency-head">' +
          '<strong class="ency-name">' + esc(fb.name) + '</strong>' +
          '<span class="ency-tag">' + esc(fb.tag) + '</span>' +
        '</div>' +
        '<p class="ency-desc">' + esc(fb.desc) + '</p>' +
        '<div class="ency-fabric-hall">추천 홀 · ' + esc(fb.hall) + '</div>' +
      '</article>';
    }).join('');

    return '<div class="screen guide-screen">' +
      '<header class="my-head">' +
        '<button type="button" class="icon-btn" data-act="back" aria-label="뒤로">' + SVG.back + '</button>' +
        '<h1 class="my-head-title">라인 · 소재 도감</h1>' +
      '</header>' +
      '<p class="guide-page-lead">실루엣 6종과 대표 원단 5종의 차이를 한눈에 보고 피팅 기준을 잡아보세요.</p>' +
      '<section class="guide-sec">' +
        '<h2 class="guide-sec-title">실루엣 6종</h2>' +
        '<div class="ency-list">' + linesHtml + '</div>' +
      '</section>' +
      '<section class="guide-sec">' +
        '<h2 class="guide-sec-title">대표 소재 5종</h2>' +
        '<div class="ency-fabric-list">' + fabricsHtml + '</div>' +
      '</section>' +
      '<div class="guide-footer-cta">' +
        '<button type="button" class="btn btn-primary" data-act="go" data-href="#/tour">내 투어에 기록하기</button>' +
      '</div>' +
      appTabBar('tour') +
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
      if (d) out.push(dressName(d.number) + (d.line ? ' · ' + LINE_LABEL[d.line] : ''));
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
  function buildSummaryCanvas(tour, shops, images) {
    var W = 900, H = 1064, dpr = 2;
    var c = document.createElement('canvas');
    c.width = W * dpr;
    c.height = H * dpr;
    var ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);

    var FONT = '"Pretendard Variable","Noto Sans CJK KR","Apple SD Gothic Neo","Pretendard",-apple-system,sans-serif';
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
    ctx.fillText('오늘의 드레스샵 비교', 68, 186);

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
      var im = images[i];
      var ax = x + 24, ay = y + 70, aw = colW - 48, ah = 320;
      if (im) {
        var width = ah * 360 / 500;
        ctx.drawImage(im, ax + (aw - width) / 2, ay, width, ah);
      } else {
        ctx.fillStyle = '#b4b4b8';
        ctx.font = '400 15px ' + FONT;
        ctx.fillText('기록한 드레스 없음', ax + 12, ay + 60);
      }

      var ty = ay + ah + 34;
      ctx.fillStyle = '#52525b';
      ctx.font = '600 18px ' + FONT;
      ctx.fillText(d ? dressName(d.number) + (d.line ? ' · ' + LINE_LABEL[d.line] : '') : '라인 미선택', ax, ty);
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

  /* --------------------------------------------------------------- canvases */
  function optionGroup(label, key, values, selected) {
    return '<div class="v050-subsec"><span class="v050-sublbl">'+label+'</span><div class="v050-chips">' +
      values.map(([id, name], i) => {
        var on = selected ? selected === id : !i;
        return '<button class="sub-chip'+(on?' is-on':'')+'" data-act="attr-opt" data-key="'+key+'" data-value="'+id+'" aria-pressed="'+on+'">'+name+'</button>';
      }).join('')+'</div></div>';
  }

  function refreshToolbar() {
    if (!activeFit || !ui.drawMode) return;
    var h = studio.historyFor(activeFit, ui.fitSide);
    var any = activeFit.data.actions.some(a => a.side === ui.fitSide);
    for (var key of ['undo','redo','clear']) {
      var button = document.querySelector('[data-tool="'+key+'"]');
      if (button) button.disabled = key === 'clear' ? !any : !h[key].length && (key !== 'undo' || !any);
    }
  }

  function setupFitCanvas() {
    var svg = document.querySelector('#v050-stage svg');
    if (!svg || !activeFit) return;
    finishStroke = studio.attachStudio(svg, activeFit, ui, function () {
      snapshotFit();
      refreshToolbar();
    });
    refreshToolbar();
  }

  var previewObserver;
  function previewArt(shop, dress) {
    return '<img class="art-preview" data-shop="'+shop.id+'" data-dress="'+dress.id+'" alt="'+esc(dressTags(dress).join(' · '))+'">';
  }

  // Use a single illustration for the editor, list, comparison and PNG.
  // Lazy images avoid mounting thousands of embroidery paths in every card.
  async function loadArt(dress, both = false) {
    var draw = both ? studio.renderDressSheetSVG : studio.renderDressSVG;
    var width = both ? 2160 : 1080, height = both ? 1560 : 1500;
    var svg = draw(toV050Dress(dress), {surfaceStyle:'master'})
      .replace('<svg ', '<svg width="'+width+'" height="'+height+'" ');
    var im = new Image();
    var url = URL.createObjectURL(new Blob([svg], {type:'image/svg+xml'}));
    try {
      im.src = url;
      await im.decode();
      return im;
    } finally { URL.revokeObjectURL(url); }
  }

  function setupPreviews() {
    var list = app.querySelectorAll('.art-preview');
    if (!list.length) return;
    previewObserver = new IntersectionObserver(entries => {
      entries.forEach(async entry => {
        if (!entry.isIntersecting) return;
        var node = entry.target;
        previewObserver.unobserve(node);
        var d = findShopById(node.dataset.shop)?.shop.dresses.find(d => d.id === node.dataset.dress);
        if (!d) return;
        try {
          var im = await loadArt(d);
          if (!node.isConnected) return;
          var c = document.createElement('canvas');
          c.width = 432; c.height = 600;
          c.getContext('2d').drawImage(im,0,0,432,600);
          node.src = c.toDataURL('image/png');
        } catch { node.src = 'assets/card_'+d.line+'.png'; }
      });
    }, {rootMargin:'120px'});
    list.forEach(node => previewObserver.observe(node));
  }

  async function exportDress() {
    var fit = activeFit;
    try {
      var im = await loadArt(fit.data, true);
      var c = document.createElement('canvas');
      c.width = 2160; c.height = 1560;
      c.getContext('2d').drawImage(im,0,0);
      c.toBlob(blob => {
        if (!blob) { toast('이미지를 만들지 못했어요.'); return; }
        var link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = '드투어-'+fit.number+'번-앞뒤.png';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      });
    } catch { toast('이미지를 만들지 못했어요.'); }
  }

  async function deleteFit() {
    var fit = activeFit;
    if (!fit?.dressId || !await showModal({title:dressName(fit.number)+'를 삭제할까요?',
      body:'이 드레스의 그림과 메모가 함께 삭제돼요.',confirm:'삭제',danger:true}) || activeFit !== fit) return;
    var {tour, shop} = findShopById(fit.shopId);
    var before = shop.dresses;
    shop.dresses = before.filter(d => d.id !== fit.dressId);
    touchTour(tour);
    if (!saveNow()) { shop.dresses = before; return; }
    activeFit = null;
    go('#/shop/'+shop.id);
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
      root.querySelector('[data-modal=cancel]').focus();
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
          '<span class="sheet-title">' + dressName(activeFit.number) + ' 상세 기록</span>' +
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
    closeSheetShell();
    render();
  }

  /* ------------------------------------------------------- 샵 추가 시트 */
  function shopSheetHTML() {
    return '<div class="sheet-backdrop" data-act="shop-sheet-close"></div>' +
      '<div class="sheet sheet--shop" role="dialog" aria-modal="true" aria-label="드레스샵 추가">' +
        '<div class="sheet-grip"></div>' +
        '<div class="sheet-head">' +
          '<span class="sheet-title">드레스샵 추가</span>' +
          '<button class="sheet-x" data-act="shop-sheet-close" aria-label="닫기">닫기</button>' +
        '</div>' +
        '<div class="sheet-body sheet-body--shop">' +
          '<input id="shop-name-input" class="input" type="text" placeholder="드레스샵 이름" autocomplete="off" enterkeyhint="done" aria-autocomplete="list" aria-controls="shop-suggest">' +
          '<div id="shop-picked" class="shop-picked"></div>' +
          '<div id="shop-suggest" class="shop-suggest" role="listbox" aria-label="드레스샵 검색 결과"></div>' +
        '</div>' +
        '<div class="sheet-actions">' +
          '<button id="shop-add-btn" class="btn btn-primary" data-act="add-shop">추가</button>' +
        '</div>' +
      '</div>';
  }

  /* 이미 넣은 샵은 추천에서 뺀다 — 같은 샵이 두 번 들어가지 않게 */
  function addedNames() {
    var tour = activeTour();
    var map = {};
    (tour ? tour.shops : []).forEach(function (s) { map[compactKo(s.name)] = true; });
    return map;
  }

  function suggestionHTML() {
    return ui.sug.map(function (dbIdx, n) {
      var s = SHOP_DB[dbIdx];
      var on = n === ui.sugIdx;
      return '<button class="sug' + (on ? ' is-on' : '') + '" role="option" aria-selected="' + on + '" data-act="shop-pick" data-i="' + dbIdx + '">' +
        '<span class="sug-body">' +
          '<span class="sug-name">' + esc(s.name) + '</span>' +
          '<span class="sug-meta">' + esc(s.addr || '') + '</span>' +
        '</span>' +
        (s.ig ? '<span class="sug-ig" aria-label="인스타그램 계정 있음">@</span>' : '') +
        '</button>';
    }).join('');
  }

  /* 입력할 때마다 추천 목록을 다시 그린다. 같은 내용이면 DOM을 건드리지 않는다
     — 글자를 다 치고 항목을 누를 때 change 이벤트로 목록이 갈아치워져
     탭이 취소되는 일을 막는다. */
  function paintSuggest() {
    var box = document.getElementById('shop-suggest');
    if (!box) return;
    var html = suggestionHTML();
    if (html !== ui.sugHTML) {
      box.innerHTML = html;
      ui.sugHTML = html;
    }
  }

  function refreshSuggest() {
    var input = document.getElementById('shop-name-input');
    if (!input || !document.getElementById('shop-suggest')) return;
    var q = input.value.trim();
    ui.sug = q ? searchShops(q, addedNames(), 8) : [];
    if (ui.sugIdx >= ui.sug.length) ui.sugIdx = -1;
    paintSuggest();
  }

  function renderPickedPreview() {
    var box = document.getElementById('shop-picked');
    var btn = document.getElementById('shop-add-btn');
    if (box) {
      if (ui.pickedMeta) {
        box.innerHTML = '<span class="shop-picked-addr">' + esc(ui.pickedMeta.addr || '선택된 드레스샵') + '</span>' +
          (ui.pickedMeta.ig ? '<span class="shop-picked-ig">인스타 연결됨</span>' : '');
      } else {
        box.innerHTML = '';
      }
    }
    if (btn) {
      btn.textContent = ui.pickedMeta ? (ui.pickedMeta.name + ' 추가') : '추가';
    }
  }

  function pickSuggestion(dbIdx) {
    var s = SHOP_DB[dbIdx];
    if (!s) return;
    ui.pickedMeta = { name: s.name, addr: s.addr, tel: s.tel, ig: s.ig };
    var input = document.getElementById('shop-name-input');
    if (input) input.value = s.name;
    ui.sug = [];
    ui.sugIdx = -1;
    paintSuggest();
    renderPickedPreview();
  }

  function openShopSheet() {
    var root = document.getElementById('modal-root');
    if (!root) return;
    ui.sug = [];
    ui.sugIdx = -1;
    ui.sugHTML = '';
    ui.pickedMeta = null;
    root.innerHTML = shopSheetHTML();
    root.classList.add('open', 'sheet-open');
    ui.shopSheet = true;
    var input = document.getElementById('shop-name-input');
    if (!input) return;
    input.focus();
    setTimeout(function () {
      if (ui.shopSheet && document.activeElement !== input) input.focus();
    }, 60);
  }

  function closeShopSheet() {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.remove('open', 'sheet-open');
    root.innerHTML = '';
    ui.shopSheet = false;
    ui.sug = [];
    ui.sugIdx = -1;
    ui.sugHTML = '';
    ui.pickedMeta = null;
  }

  /* ------------------------------------------------------- 샵 정보 시트 */
  function shopInfoSheetHTML(shop) {
    var handle = igHandle(shop.ig);
    return '<div class="sheet-backdrop" data-act="shop-info-close"></div>' +
      '<div class="sheet sheet--shop" role="dialog" aria-modal="true" aria-label="드레스샵 정보">' +
        '<div class="sheet-grip"></div>' +
        '<div class="sheet-head">' +
          '<span class="sheet-title">드레스샵 정보</span>' +
          '<button class="sheet-x" data-act="shop-info-close" aria-label="닫기">닫기</button>' +
        '</div>' +
        '<div class="sheet-body sheet-body--shop">' +
          '<div class="field"><label class="field-label" for="shop-addr-input">위치</label>' +
            '<input id="shop-addr-input" class="input" type="text" placeholder="예: 서울 강남구 도산대로67길 7" value="' + esc(shop.addr) + '"></div>' +
          '<div class="field"><label class="field-label" for="shop-ig-input">인스타그램</label>' +
            '<input id="shop-ig-input" class="input" type="text" placeholder="@아이디 또는 주소" autocomplete="off" value="' + esc(handle ? '@' + handle : '') + '"></div>' +
          '<div class="field"><label class="field-label" for="shop-tel-input">전화</label>' +
            '<input id="shop-tel-input" class="input" type="tel" placeholder="예: 02-514-2223" value="' + esc(shop.tel) + '"></div>' +
        '</div>' +
        '<div class="sheet-actions">' +
          '<button class="btn btn-primary" data-act="shop-info-save" data-shop="' + shop.id + '">저장</button>' +
        '</div>' +
      '</div>';
  }

  function openInfoSheet(shopId) {
    var f = findShopById(shopId);
    var root = document.getElementById('modal-root');
    if (!f || !root) return;
    root.innerHTML = shopInfoSheetHTML(f.shop);
    root.classList.add('open', 'sheet-open');
    ui.infoSheet = true;
  }

  function closeInfoSheet() {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.remove('open', 'sheet-open');
    root.innerHTML = '';
    ui.infoSheet = false;
  }

  function saveShopInfo(shopId) {
    var f = findShopById(shopId);
    if (!f) { closeInfoSheet(); return; }
    var addr = document.getElementById('shop-addr-input');
    var ig = document.getElementById('shop-ig-input');
    var tel = document.getElementById('shop-tel-input');
    if (addr) f.shop.addr = addr.value.trim();
    if (ig) f.shop.ig = normalizeIg(ig.value);
    if (tel) f.shop.tel = tel.value.trim();
    touchTour(f.tour);
    if (!saveNow()) { toast('저장하지 못했어요. 입력은 그대로 있어요.'); return; }
    closeInfoSheet();
    render();
    toast('드레스샵 정보를 저장했어요.');
  }

  /* ----------------------------------------------------------------- render */
  function render() {
    if (finishStroke) { finishStroke(); finishStroke = null; }
    var r = currentRoute();
    var key = routeKey(r);
    if (lastKey && key !== lastKey) flushPendingSave();
    if (ui.sheet && r.name !== 'fit') closeSheetShell();
    if (ui.shopSheet && r.name !== 'tour') closeShopSheet();
    if (ui.infoSheet && r.name !== 'shop') closeInfoSheet();

    if (activeFit && !(r.name === 'fit' && r.shopId === activeFit.shopId && (r.dressId || 'new') === (activeFit.dressId || 'new'))) {
      if (!flushFit()) {
        history.replaceState(null, '', '#/fit/'+activeFit.shopId+'/'+(activeFit.dressId || 'new'));
        return;
      }
    }
    if (previewObserver) previewObserver.disconnect();

    var prevY = window.scrollY;
    var sameRoute = key === lastKey;
    if (!sameRoute) hideToast();
    var html = '';

    if (r.name === 'fit') {
      if (!activeFit || activeFit.shopId !== r.shopId || (activeFit.dressId || 'new') !== r.dressId) {
        ensureFit(r);
      }
      if (!activeFit) { location.hash = '#/'; return; }
      html = viewFit(r);
      if (!html) { location.hash = '#/'; return; }
    } else if (r.name === 'shop') {
      html = viewShop(r.shopId);
      if (!html) { location.hash = '#/'; return; }
    } else if (r.name === 'conditions') {
      html = viewConditions(r.shopId);
      if (!html) { location.hash = '#/'; return; }
    } else if (r.name === 'cover') {
      html = viewCover();
    } else if (r.name === 'tour') {
      html = viewTour();
    } else if (r.name === 'explore') {
      html = viewExplore();
    } else if (r.name === 'my') {
      html = viewMy();
    } else if (r.name === 'compare') {
      html = viewCompare();
    } else if (r.name === 'guides') {
      html = viewGuides();
    } else if (r.name === 'guide') {
      html = viewGuide(r.guideIdx);
      if (!html) { location.hash = '#/guides'; return; }
    } else if (r.name === 'encyclopedia') {
      html = viewEncyclopedia();
    } else {
      html = viewTour();
    }

    var oldPanel = app.querySelector('.v050-panel');
    var scroll = oldPanel && sameRoute && oldPanel.dataset.tab === ui.fitTab ? oldPanel.scrollTop : 0;
    app.innerHTML = html;
    var panel = app.querySelector('.v050-panel');
    if (panel) { panel.dataset.tab = ui.fitTab; panel.scrollTop = scroll; }
    document.body.classList.toggle('has-bottombar', !!document.querySelector('.bottombar'));
    lastKey = key;
    window.scrollTo(0, sameRoute ? prevY : 0);
    afterRender(r);
  }

  function afterRender(r) {
    updateSaveInd();
    setupPreviews();
    if (r.name === 'fit') setupFitCanvas();
    var ts = document.getElementById('tip-slider');
    var td = document.getElementById('tip-dots');
    if (ts && td) {
      ts.addEventListener('scroll', function () {
        var w = ts.clientWidth || 1;
        var idx = Math.round(ts.scrollLeft / w);
        var dots = td.querySelectorAll('.tip-dot');
        for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('is-on', i === idx);
      }, { passive: true });
    }
  }

  function updateSaveInd() {
    setSync(syncState);
  }

  /* -------------------------------------------------------------- actions */
  /* 샵을 처음 추가할 때 투어가 없으면 그 자리에서 만든다 */
  function ensureTour() {
    var tour = activeTour();
    if (tour) return tour;
    tour = {
      id: uid('t'), date: todayISO(), status: 'active', shops: [], pick: null,
      createdAt: nowISO(), updatedAt: nowISO()
    };
    db.tours.push(tour);
    db.activeTourId = tour.id;
    return tour;
  }

  function addShop(meta) {
    var input = document.getElementById('shop-name-input');
    var typed = input ? input.value.trim() : '';
    var useMeta = meta || (ui.pickedMeta && ui.pickedMeta.name === typed ? ui.pickedMeta : null);
    var name = useMeta && useMeta.name ? String(useMeta.name).trim() : typed;
    if (!name) { if (input) input.focus(); toast('드레스샵 이름이 비어 있어요.'); return; }
    var tour = ensureTour();
    if (tour.shops.some(s => compactKo(s.name) === compactKo(name))) { toast('이미 추가한 드레스샵이에요.'); return; }
    var newId = uid('s');
    tour.shops.push({
      id: newId, name: name, order: tour.shops.length + 1,
      addr: useMeta && useMeta.addr ? String(useMeta.addr) : '',
      tel: useMeta && useMeta.tel ? String(useMeta.tel) : '',
      ig: useMeta && useMeta.ig ? normalizeIg(useMeta.ig) : '',
      quote: { base: null, extra: null },
      benefit: { text: '', condition: '', deadline: '', deadlineDayOnly: false },
      close: { time: '' }, memo: '', dresses: [], createdAt: nowISO()
    });
    touchTour(tour);
    if (!saveNow()) { tour.shops.pop(); toast('저장하지 못했어요. 다시 추가해 주세요.'); return; }
    ui.justAddedId = newId;
    setTimeout(function () {
      if (ui.justAddedId === newId) ui.justAddedId = null;
    }, 1500);
    if (input) input.value = '';
    closeShopSheet();
    render();
    toast(name + ' 추가했어요.');
  }

  function actLine(line) {
    if (!activeFit || !LINE_KEYS.includes(line)) return;
    activeFit.data.line = line;
    ui.focus = 'full';
    snapshotFit();
    render();
  }

  async function actTool(tool) {
    if (!activeFit) return;
    var fit = activeFit, side = ui.fitSide;
    if (tool === 'clear' && !await showModal({
      title: (side === 'front' ? '앞면' : '뒷면')+' 그림을 지울까요?',
      body:'직접 그린 선과 장식만 지워져요.', confirm:'비우기', danger:true
    })) return;
    if (activeFit !== fit) return;
    if (['undo','redo','clear'].includes(tool)) studio.changeInk(fit, side, tool);
    else if (tool === 'veil') { fit.data.line ||= 'aline'; fit.data.veil = !fit.data.veil; }
    else { ui.tool = tool; render(); return; }
    snapshotFit();
    render();
  }

  function actFav() {
    if (!activeFit) return;
    activeFit.data.fav = !activeFit.data.fav;
    snapshotFit();
    render();
    toast(activeFit && activeFit.data.fav ? '찜한 드레스로 남겼어요.' : '찜을 뺐어요.');
  }

  function actHold() {
    if (!activeFit) return;
    activeFit.data.hold = !activeFit.data.hold;
    snapshotFit();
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

  function actSaveDress() {
    if (!activeFit) return;
    if (isEmptyDraft(activeFit.data)) {
      toast('적은 내용이 없어요.');
      return;
    }
    var shopId = activeFit.shopId;
    var ok = commitFit();
    if (!ok) { ui.pending = 'save'; return; }
    ui.pending = null;
    if (ui.sheet) closeSheetShell();
    showModal({
      title: '다음 드레스로 넘어갈까요?',
      body: '지금 입어 본 드레스를 저장했어요.',
      confirm: '다음 드레스로',
      cancel: '드레스샵으로'
    }).then(function (goNext) {
      if (goNext) go('#/fit/' + shopId + '/new');
      else go('#/shop/' + shopId);
    });
  }

  /* 1픽 — 한 곳만 남는 가벼운 표시 (샵에 아무것도 보내지 않음) */
  function actPick(shopId) {
    var tour = activeTour() || latestTour();
    if (!tour) return;
    var was = tour.pick;
    tour.pick = was === shopId ? null : shopId;
    tour.updatedAt = nowISO();
    if (!saveNow()) { tour.pick = was; return; }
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
    /* 캔버스는 문서에 이미 쓰인 폰트만 그릴 수 있으므로, 폰트 준비를 기다린 뒤 그린다 */
    var ready = document.fonts && document.fonts.ready;
    if (ready && typeof ready.then === 'function') {
      ready.then(function () { saveSummaryCanvas(pair); }, function () { saveSummaryCanvas(pair); });
    } else {
      saveSummaryCanvas(pair);
    }
  }

  async function saveSummaryCanvas(pair) {
    var canvas;
    try {
      var images = await Promise.all(pair.shops.slice(0,2).map(async shop => {
        var d = featuredDress(shop);
        return d?.line ? loadArt(d) : null;
      }));
      canvas = buildSummaryCanvas(pair.tour, pair.shops, images);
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
    if (!pair.tour || !pair.shops.length) { toast('비교할 드레스샵이 아직 없어요.'); return; }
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

  function deleteShop(shopId) {
    var tour = activeTour();
    if (!tour || !Array.isArray(tour.shops)) return;
    var next = tour.shops.filter(function (s) { return s.id !== shopId; });
    if (next.length === tour.shops.length) return;
    var previous = tour.shops, pick = tour.pick;
    tour.shops = next;
    if (tour.pick === shopId) tour.pick = null;
    if (!tour.shops.length) ui.shopEdit = false;
    touchTour(tour);
    if (!saveNow()) { tour.shops = previous; tour.pick = pick; return; }
    clearDraftStorage(shopId);
    render();
    toast('드레스샵을 지웠어요.');
  }

  function actHelp() {
    showModal({
      title: '드레스샵 비교 사용법',
      body: '마음에 드는 드레스샵 카드의 <strong>1픽</strong>을 누르면 첫 후보로 표시돼요. 한 곳만 남아요.<br><br>' +
        '<strong>요약 카드 저장</strong>은 비교 내용을 이미지로, <strong>내용 복사</strong>는 전화·카톡에 붙여넣을 글로 만들어요. 드레스샵에 예약 요청을 보내지 않아요.',
      confirm: '알겠어요', cancel: '닫기'
    });
  }

  function actCmpPick(id) {
    var tour = activeTour() || latestTour();
    if (!tour) return;
    ui.sel = id;
    render();
  }

  function actAttrTab(tab) {
    ui.fitTab = ui.fitTab === tab ? null : tab;
    render();
  }

  function actAttrOpt(key, value) {
    if (!activeFit) return;
    activeFit.data[key] = activeFit.data[key] === value ? null : value;
    if (key === 'skirt' && value === '트레인' && activeFit.data.skirt) { ui.fitSide = 'back'; ui.focus = 'full'; }
    snapshotFit();
    render();
  }

  function actBeadsToggle() {
    if (!activeFit) return;
    if (!activeFit.data.line) { toast('라인을 먼저 골라요.'); return; }
    activeFit.data.beads = !activeFit.data.beads;
    snapshotFit();
    render();
  }

  function actSheetOpt(key, value) {
    if (!activeFit) return;
    activeFit.data[key] = activeFit.data[key] === value ? null : value;
    if (key === 'neckline') activeFit.data.v050Top = null;
    snapshotFit();
    openSheet();
    render();
  }

  function actSheetLight(value) {
    if (!activeFit) return;
    activeFit.data.lighting = activeFit.data.lighting === value ? null : value;
    snapshotFit();
    openSheet();
  }

  /* --------------------------------------------------------------- handlers */
  function onClick(e) {
    if (finishStroke) finishStroke();
    if (e.target.closest && e.target.closest('details')) return;
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');

    if (activeFit && ['v50-fabric','v50-top','v50-overskirt','v50-detail','attr-opt'].includes(act)) {
      activeFit.data.line ||= 'aline';
    }
    switch (act) {
      case 'go': e.preventDefault(); go(el.getAttribute('data-href')); break;
      case 'back': e.preventDefault(); back(); break;
      case 'auth-kakao':
        if (window.DRETOUR_SYNC && window.DRETOUR_SYNC.getUser()) {
          setAuth('kakao');
          go('#/tour');
        } else if (window.DRETOUR_SYNC && window.DRETOUR_SYNC.isReady()) {
          try { sessionStorage.setItem('dretour.oauth_pending', '1'); } catch (err) {}
          toast('카카오 로그인으로 연결할게요.');
          window.DRETOUR_SYNC.signInWithKakao().then(function (r) {
            if (!r || !r.ok) {
              try { sessionStorage.removeItem('dretour.oauth_pending'); } catch (err) {}
              toast('카카오 로그인을 열지 못했어요.');
            }
          });
        } else {
          toast('로그인을 시작할 수 없어요. 연결을 확인해 주세요.');
        }
        break;
      case 'auth-logout':
        flushPendingSave();
        if (db.tours.some(t=>t._dirty)) {
          toast('기기 기록이 남아 있어요. 먼저 동기화해 주세요.');
          manualSync();
          break;
        }
        api.signOut().then(ok => {
          if (ok) { setAuth(''); go('#/cover'); }
          else toast('로그아웃하지 못했어요. 다시 시도해 주세요.');
        });
        break;
      case 'privacy':
        showModal({title:'기록은 어디에 저장되나요?',
          body:'게스트 기록과 작성 중인 임시 기록은 이 브라우저에 저장돼요. 카카오로 로그인하면 저장한 투어와 피팅 기록이 Supabase 계정 DB에도 동기화돼요. 게스트 기록은 직접 복사할 때만 계정으로 옮겨져요.<br><br>드레스는 메모 탭에서, 샵은 홈의 편집에서 삭제할 수 있어요. 계정 기록을 삭제했다면 동기화 완료를 확인해 주세요. 로그아웃 후에도 기기의 계정별 저장본은 남아요. 공용 기기에서는 로그아웃 후 사이트 데이터를 지워 주세요.',confirm:'확인',cancel:'닫기'});
        break;
      case 'export-notes': downloadNotes(); break;
      case 'sync-now': manualSync(); break;
      case 'import-guest': importTour(); break;
      case 'import-previous': importTour(true); break;
      case 'switch-tour':
        if (db.tours.some(t=>t.id===el.dataset.id)) {
          db.activeTourId = el.dataset.id;
          if (persist()) go('#/tour');
        }
        break;
      case 'auth-guest':
        if (!account) setAuth('guest');
        go('#/tour');
        break;
      case 'quick-shop':
      case 'explore-add': {
        var hit = SHOP_DB.find(s => s.name === el.dataset.name);
        if (hit) addShop(hit);
        break;
      }
      case 'start': break;
      case 'resume': go('#/'); break;
      case 'add-shop': addShop(); break;
      case 'shop-pick': pickSuggestion(+el.getAttribute('data-i')); break;
      case 'shop-info-open': openInfoSheet(el.getAttribute('data-shop')); break;
      case 'shop-info-close': closeInfoSheet(); break;
      case 'shop-info-save': saveShopInfo(el.getAttribute('data-shop')); break;
      case 'toggle-shop-edit':
        ui.shopEdit = !ui.shopEdit;
        render();
        break;
      case 'shop-delete-ask': {
        var delId = el.getAttribute('data-shop');
        var found = findShopById(delId);
        if (!found) break;
        var dLen = (found.shop.dresses || []).length;
        showModal({
          title: found.shop.name + '을 지울까요?',
          body: dLen ? ('피팅 기록 ' + dLen + '벌도 함께 지워져요.') : '목록에서 삭제돼요.',
          confirm: '삭제',
          danger: true
        }).then(function (ok) {
          if (ok) deleteShop(delId);
        });
        break;
      }
      case 'shop-sheet-open': openShopSheet(); break;
      case 'shop-sheet-close': closeShopSheet(); break;

      case 'toggle-chk': {
        var cid = el.getAttribute('data-id');
        if (cid) {
          var m = loadChecklist();
          m[cid] = !m[cid];
          saveChecklist(m);
          render();
        }
        break;
      }
      case 'new-dress': go('#/fit/' + el.getAttribute('data-shop') + '/new'); break;
      case 'v50-tab':
        ui.drawMode = false;
        ui.fitTab = el.getAttribute('data-tab');
        render();
        break;
      case 'delete-fit': deleteFit(); break;
      case 'export-dress': exportDress(); break;
      case 'color': ui.color = el.dataset.id; if (ui.tool === 'erase') ui.tool='pen'; render(); break;
      case 'weight': ui.weight = +el.dataset.id; render(); break;
      case 'mirror': ui.mirror = !ui.mirror; render(); break;
      case 'face': ui.fitSide = el.dataset.id; render(); break;
      case 'focus': ui.focus = el.dataset.id; render(); break;
      case 'toggle-draw':
        if (!activeFit?.data.line) { ui.fitTab='line'; render(); toast('먼저 드레스 라인을 골라 주세요.'); break; }
        ui.drawMode = !ui.drawMode;
        render();
        break;
      case 'flip-side':
        ui.fitSide = ui.fitSide === 'back' ? 'front' : 'back';
        render();
        break;
      case 'v50-fabric':
        if (activeFit) {
          activeFit.data.fabric = el.getAttribute('data-value');
          if (!activeFit.data.v050Detail) activeFit.data.lace = false;
          snapshotFit(); render();
        }
        break;
      case 'v50-top':
        if (activeFit) {
          activeFit.data.v050Top = el.getAttribute('data-id');
          activeFit.data.neckline = el.getAttribute('data-label');
          snapshotFit(); render();
        }
        break;
      case 'v50-overskirt':
        if (activeFit) {
          activeFit.data.overskirt = el.getAttribute('data-id');
          snapshotFit(); render();
        }
        break;
      case 'v50-detail':
        if (activeFit) {
          var did = el.getAttribute('data-id');
          if (did === 'beads_fine') {
            activeFit.data.lace = false;
            activeFit.data.beads = true;
            activeFit.data.v050Detail = 'beads';
          } else {
            activeFit.data.beads = false;
            activeFit.data.v050Detail = did;
            activeFit.data.lace = (did === 'floral');
          }
          snapshotFit(); render();
        }
        break;
      case 'attr-tab': actAttrTab(el.getAttribute('data-tab')); break;
      case 'attr-opt': actAttrOpt(el.getAttribute('data-key'), el.getAttribute('data-value')); break;
      case 'beads-toggle': actBeadsToggle(); break;
      case 'line': actLine(el.getAttribute('data-line')); break;
      case 'tool': actTool(el.getAttribute('data-tool')); break;
      case 'fav': actFav(); break;
      case 'hold': actHold(); break;
      case 'next-dress': actNextDress(); break;
      case 'save-dress': actSaveDress(); break;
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
        if (blocked) { toast('다른 탭을 닫고 새로고침해 주세요.'); break; }
        if (ui.pending === 'save') actSaveDress();
        else if (ui.pending === 'next') actNextDress();
        else if (activeFit && !activeFit.dressId) saveDraftStorage();
        else if (saveNow()) { showSaveError(false); toast('저장했어요.'); }
        break;
      default: break;
    }
  }

  function onInput(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;

    if (t.id === 'explore-search') {
      if (e.type === 'change') return;
      ui.exploreQ = t.value;
      var listEl = document.querySelector('.explore-list');
      if (listEl) {
        var tour = activeTour();
        var addedMap = {};
        if (tour && tour.shops) tour.shops.forEach(function (s) { addedMap[s.name] = true; });
        var q = (ui.exploreQ || '').trim();
        var items = SHOP_DB.filter(function (s) {
          if (!q) return true;
          return s.name.indexOf(q) >= 0 || (s.addr && s.addr.indexOf(q) >= 0);
        });
        listEl.innerHTML = items.length
          ? items.map(function (s) {
              var has = !!addedMap[s.name];
              return '<div class="explore-item">' +
                '<div class="explore-item-info">' +
                  '<div class="explore-item-name">' + esc(s.name) + '</div>' +
                  '<div class="explore-item-meta">' + esc(s.addr || '청담') + '</div>' +
                  '<div class="explore-item-links">' +
                    (s.ig ? '<a class="shop-chip is-ig" href="' + esc(s.ig) + '" target="_blank" rel="noopener">인스타 ↗</a>' : '') +
                    (s.tel ? '<a class="shop-chip" href="tel:' + esc(s.tel.replace(/[^0-9+]/g, '')) + '">' + esc(s.tel) + '</a>' : '') +
                  '</div>' +
                '</div>' +
                '<button type="button" class="explore-add-btn' + (has ? ' is-added' : '') + '" data-act="explore-add" data-name="' + esc(s.name) + '"' + (has ? ' disabled' : '') + '>' + (has ? '담김' : '+ 담기') + '</button>' +
              '</div>';
            }).join('')
          : '<p class="explore-empty">검색 결과가 없어요.</p>';
      }
      return;
    }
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
      if (activeFit.data.extra > 2147483647) {
        activeFit.data.extra = null;
        t.value = '';
        toast('추가금은 2,147,483,647원까지 기록할 수 있어요.');
      }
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
    if (t.id === 'shop-name-input') {
      if (ui.pickedMeta && t.value.trim() !== ui.pickedMeta.name) {
        ui.pickedMeta = null;
        renderPickedPreview();
      }
      refreshSuggest();
      return;
    }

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
      if (t.value) {
        shop.benefit.deadlineDayOnly = false;
        document.querySelector('[data-cond=deadlineDayOnly]').checked = false;
      }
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
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape' && document.querySelector('[data-modal="cancel"]')) {
      document.querySelector('[data-modal="cancel"]').click(); return;
    }
    if (e.key === 'Escape' && ui.sheet) { e.preventDefault(); closeSheet(); return; }
    if (e.key === 'Escape' && ui.shopSheet) {
      e.preventDefault();
      closeShopSheet();
      return;
    }
    if (e.key === 'Escape' && ui.infoSheet) {
      e.preventDefault();
      closeInfoSheet();
      return;
    }
    if (e.target && e.target.id === 'shop-name-input' && ui.sug.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        var n = ui.sug.length;
        ui.sugIdx = e.key === 'ArrowDown'
          ? (ui.sugIdx + 1 >= n ? 0 : ui.sugIdx + 1)
          : (ui.sugIdx <= 0 ? n - 1 : ui.sugIdx - 1);
        paintSuggest();
        return;
      }
    }
    if (e.key === 'Enter' && e.target && e.target.id === 'shop-name-input') {
      e.preventDefault();
      if (ui.sugIdx >= 0 && ui.sug[ui.sugIdx] != null) pickSuggestion(ui.sug[ui.sugIdx]);
      else addShop();
    }
    if (e.key === 'Enter' && e.target && e.target.id === 'memo') {
      e.preventDefault();
      e.target.blur();
    }
  });

  window.addEventListener('hashchange', function () { render(); });
  window.addEventListener('pagehide', function () {
    if (finishStroke) finishStroke();
    flushPendingSave();
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) return;
    if (finishStroke) finishStroke();
    flushPendingSave();
  });

  window.addEventListener('online', () => { retries = 0; synchronize(true); });
  window.addEventListener('offline', () => { if (account) setSync('offline'); });
  window.addEventListener('dretour:profile', () => {
    if (['my','tour','cover'].includes(currentRoute().name) && !ui.shopSheet) render();
  });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js', {updateViaCache:'none'}).catch(()=>{});
  }

  // A pre-v21 Kakao cache used the same key as guests. Keep that cache
  // separate from new guests without assigning its owner by guesswork.
  try {
    if (!localStorage.getItem('dretour.v1.scoped')) {
      const raw = localStorage.getItem('dretour.v1');
      if (getAuth() === 'kakao' && raw) {
        localStorage.setItem('dretour.v1.legacy',raw);
        localStorage.removeItem('dretour.v1');
      }
      localStorage.setItem('dretour.v1.scoped','1');
    }
  } catch {
    if (getAuth() === 'kakao') {
      document.getElementById('app').textContent = '이전 기록을 안전하게 옮길 공간이 부족해요. 기기 저장 공간을 확보한 뒤 다시 열어 주세요.';
      return;
    }
  }
  if (api) api.start(sessionChanged);
  else sessionChanged(null);
})();
