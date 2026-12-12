import { eraseInk, inkMetadata, normalizeInkColor, patternSamples, renderInkStroke } from './ink.mjs';

// Saved points stay normalized for v1 readers. Editing, hit testing and export
// share the illustration's viewBox, even when the screen or tool panel changes.
const W = 360, H = 500;
const round = n => Math.round(n * 100000) / 100000;
const inside = ([x, y]) => x >= 0 && y >= 0 && x <= W && y <= H;
const point = p => [p.x * W, p.y * H];
const sideOf = a => a.side === 'back' ? 'back' : 'front';
const pack = ([x, y]) => ({x: round(x / W), y: round(y / H)});
const tools = {pen: null, bead: 'beads', flower: 'flower'};

export function asStrokes(actions = []) {
  return actions.filter(a => a && Object.hasOwn(tools, a.tool) && Array.isArray(a.pts))
    .map(a => {
      const pts = a.pts.filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.y)).map(point).filter(inside);
      const brush = tools[a.tool];
      return {side: sideOf(a), color: normalizeInkColor(a.color || '#57504d'), points: pts,
        ...inkMetadata({ ...a, brush, size: a.size || (brush === 'beads' ? 14 : 10) })};
    }).filter(s => s.points.length);
}

function asActions(strokes) {
  return strokes.map(s => ({
    tool: s.brush === 'beads' ? 'bead' : s.brush || 'pen',
    side: s.side, color: s.color, ...inkMetadata(s), pts: s.points.map(pack)
  }));
}

export function normalizeActions(actions) {
  return Array.isArray(actions) ? asActions(asStrokes(actions)) : [];
}

// Completed actions are immutable. A history entry only copies references,
// never an entire tour or the SVG. Each face has its own undo stack.
export function historyFor(fit, side) {
  fit.history ??= {front: {undo: [], redo: []}, back: {undo: [], redo: []}};
  return fit.history[side];
}

function replaceSide(fit, side, actions) {
  fit.data.actions = fit.data.actions.filter(a => sideOf(a) !== side).concat(actions);
}

function remember(fit, side, actions) {
  const h = historyFor(fit, side);
  h.undo.push(actions);
  if (h.undo.length > 60) h.undo.shift();
  h.redo = [];
}

export function changeInk(fit, side, command) {
  const h = historyFor(fit, side);
  const current = fit.data.actions.filter(a => sideOf(a) === side);
  if (command === 'clear' && current.length) {
    remember(fit, side, current);
    replaceSide(fit, side, []);
  } else if ((command === 'undo' || command === 'redo') && h[command].length) {
    h[command === 'undo' ? 'redo' : 'undo'].push(current);
    replaceSide(fit, side, h[command].pop());
  } else if (command === 'undo' && current.length) {
    h.redo.push(current);
    replaceSide(fit, side, current.slice(0,-1));
  }
}

export function attachStudio(svg, fit, ui, onSave) {
  const side = ui.fitSide;
  const marks = svg.querySelector('[data-strokes]');
  const live = svg.querySelector('[data-live-stroke]');
  const full = [0, 0, W, H];
  const view = ui.focus === 'top' ? [100, 50, 160, 222.22] :
    ui.focus === 'skirt' ? [60, 161, 240, 333.33] : full;
  svg.setAttribute('viewBox', view.join(' '));
  if (!ui.drawMode) return;
  let gesture, frame;
  function project(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return [p.x, p.y];
  }
  function paint() {
    frame = null;
    if (!gesture) return;
    if (gesture.erase) {
      marks.innerHTML = gesture.working.map(renderInkStroke).join('');
      const [x,y] = gesture.last;
      live.innerHTML = '<circle cx="'+x+'" cy="'+y+'" r="'+gesture.radius+'" stroke="#746b63" stroke-width=".6" fill="#fff" opacity=".7"/>';
    } else {
      live.innerHTML = gesture.working.map(renderInkStroke).join('');
    }
  }
  function sample(p) {
    const g = gesture;
    const from = g.last;
    if (g.erase) {
      const result = eraseInk(g.working, from, p, g.radius, side);
      g.changed ||= result.changed;
      g.working = result.strokes;
    } else {
      const s = g.working[0];
      if (!s.brush && Math.hypot(p[0]-from[0], p[1]-from[1]) < .65) return;
      const gap = s.brush === 'flower' ? s.size * 1.21 : s.size * .29;
      const samples = s.brush ? patternSamples(from, p, gap, g.carry) : {points:[p], carry:0};
      g.carry = samples.carry;
      for (const q of samples.points) {
        s.points.push(q);
        if (g.working[1]) g.working[1].points.push([W-q[0], q[1]]);
      }
    }
    g.last = p;
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function finish(e) {
    if (!gesture || (e && gesture.id !== e.pointerId)) return;
    if (e?.type === 'pointerup') {
      const p = project(e);
      if (inside(p)) sample(p);
    }
    cancelAnimationFrame(frame);
    frame = null;
    const g = gesture;
    gesture = null;
    live.innerHTML = '';
    if (!g.changed) return;
    remember(fit, side, g.before);
    const next = asActions(g.working);
    replaceSide(fit, side, g.erase ? next : g.before.concat(next));
    if (g.erase) marks.innerHTML = g.working.map(renderInkStroke).join('');
    else marks.insertAdjacentHTML('beforeend', g.working.map(renderInkStroke).join(''));
    onSave();
  }
  svg.addEventListener('pointerdown', e => {
    if (gesture || !e.isPrimary || e.button !== 0) return;
    const p = project(e);
    if (!inside(p)) return;
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    const before = fit.data.actions.filter(a => sideOf(a) === side);
    const erase = ui.tool === 'erase';
    const stroke = {points:[p], side, color: ui.color, brush: tools[ui.tool],
      size:[7,12,19][ui.weight], width:[.85,1.65,3][ui.weight]};
    gesture = {id:e.pointerId, before, erase, changed: !erase, last:p, carry:0,
      working: erase ? asStrokes(before) : [stroke], radius:[5,10,16][ui.weight]};
    if (erase) sample(p);
    else if (ui.mirror) gesture.working.push({...stroke, points:[[W-p[0],p[1]]]});
    paint();
  });
  svg.addEventListener('pointermove', e => {
    if (!gesture || gesture.id !== e.pointerId) return;
    const events = e.getCoalescedEvents?.();
    for (const event of events?.length ? events : [e]) {
      const p = project(event);
      if (!inside(p)) { finish(); return; }
      sample(p);
    }
  });
  for (const name of ['pointerup','pointercancel','lostpointercapture']) svg.addEventListener(name, finish);
  return finish;
}
