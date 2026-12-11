// Graphite marks made in drawing coordinates. No random state, filters, or remote
// assets: the same drawing survives offline use, export, and a change of device.
const samples = new Map();
const marks = new Map();
const fmt = n => Number(n.toFixed(2));
const point = p => `${fmt(p.x)} ${fmt(p.y)}`;
const graphite = '#514f4c';
const remember = (cache, key, value) => {
  if (cache.size >= 384) cache.delete(cache.keys().next().value);
  cache.set(key, value);
  return value;
};
export function seedOf(text) {
  let seed = 2166136261;
  for (const c of text) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  return seed >>> 0;
}
function random(seed) {
  return () => { seed = Math.imul(1664525, seed) + 1013904223 | 0; return (seed >>> 0) / 4294967296; };
}

// The croquis uses M/L/H/V/Q/C/Z paths. Keep subpaths separate, especially the
// fingers and short pleat studies, rather than drawing across pen lifts.
export function samplePath(d) {
  if (samples.has(d)) return samples.get(d);
  const tokens = d.match(/[MLHVQCZmlhvqcz]|[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi) || [];
  const paths = [];
  let x = 0, y = 0, startX = 0, startY = 0, command, cursor = 0, current;
  const add = (a, b) => { current.push({x:a,y:b}); x = a; y = b; };
  while (cursor < tokens.length) {
    if (/^[a-z]$/i.test(tokens[cursor])) command = tokens[cursor++];
    const relative = command === command.toLowerCase();
    const op = command.toUpperCase();
    if (op === 'Z') {
      if (current && (x !== startX || y !== startY)) add(startX, startY);
      if (current) current.closed = true;
      command = null;
      continue;
    }
    const length = {M:2,L:2,H:1,V:1,Q:4,C:6}[op];
    if (!length || cursor + length > tokens.length) throw new Error(`Unsupported pencil path: ${d}`);
    const a = tokens.slice(cursor, cursor + length).map(Number); cursor += length;
    const ox = x, oy = y;
    if (relative) {
      if (op === 'H') a[0] += x;
      else if (op === 'V') a[0] += y;
      else for (let n = 0; n < a.length; n += 2) { a[n] += x; a[n + 1] += y; }
    }
    if (op === 'M') {
      current = []; paths.push(current); add(a[0], a[1]);
      startX = x; startY = y; command = relative ? 'l' : 'L';
      continue;
    }
    if (!current) throw new Error('A pencil path must start with M');
    if (op === 'L' || op === 'H' || op === 'V') {
      const tx = op === 'V' ? x : a[0], ty = op === 'H' ? y : a.at(-1);
      const steps = Math.max(1, Math.ceil(Math.hypot(tx - ox, ty - oy) / 2.6));
      for (let n = 1; n <= steps; n++) add(ox + (tx - ox) * n / steps, oy + (ty - oy) * n / steps);
    } else {
      const estimate = a.reduce((sum, v, n) => n % 2 ? sum : sum + Math.hypot(v - (n ? a[n - 2] : ox), a[n + 1] - (n ? a[n - 1] : oy)), 0);
      const steps = Math.max(4, Math.ceil(estimate / 2.4));
      for (let n = 1; n <= steps; n++) {
        const t = n / steps, s = 1 - t;
        if (op === 'Q') add(s*s*ox + 2*s*t*a[0] + t*t*a[2], s*s*oy + 2*s*t*a[1] + t*t*a[3]);
        else add(s*s*s*ox + 3*s*s*t*a[0] + 3*s*t*t*a[2] + t*t*t*a[4], s*s*s*oy + 3*s*s*t*a[1] + 3*s*t*t*a[3] + t*t*t*a[5]);
      }
    }
  }
  return remember(samples, d, paths);
}
function normal(points, i) {
  const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return {x:(b.y - a.y) / length,y:-(b.x - a.x) / length};
}
const offset = (p, n, amount) => ({x:p.x + n.x * amount,y:p.y + n.y * amount});
const polygon = (a, b) => `M${a.map(point).join(' L')} L${b.slice().reverse().map(point).join(' L')} Z`;

export function pencilStroke(d, width = .5, opacity = 1) {
  const key = `stroke:${d}:${width}:${opacity}`;
  if (marks.has(key)) return marks.get(key);
  const phase = seedOf(d) % 113;
  const paths = samplePath(d).filter(points => points.length > 1).map(points => {
    const a = [], b = [], echo = [];
    points.forEach((p, i) => {
      const n = normal(points, i), t = i / (points.length - 1);
      // A slow wrist movement and a smaller tooth movement, under half a pixel.
      const drift = Math.sin(i * .37 + phase) * .085 + Math.sin(i * .097 + phase) * .14;
      const pressure = .73 + .2 * Math.sin(i * .14 + phase) + .12 * Math.sin(i * .71);
      const taper = points.closed ? 1 : .55 + .45 * Math.sin(Math.PI * t) ** .35;
      a.push(offset(p,n,drift + width * pressure * taper / 2));
      b.push(offset(p,n,drift - width * pressure * taper / 2));
      echo.push(offset(p,n,-.32 + Math.sin(i * .08 + phase) * .22));
    });
    const study = points.map((p,i)=>offset(p,normal(points,i),.58 + Math.sin(i*.12+phase)*.45));
    return `<path d="${polygon(a,b)}" fill="${graphite}"/><path d="M${echo.map(point).join(' L')}" fill="none" stroke="${graphite}" stroke-width="${fmt(width * .32)}" opacity=".26"/><path d="M${study.map(point).join(' L')}" fill="none" stroke="${graphite}" stroke-width=".16" opacity=".18"/>`;
  }).join('');
  return remember(marks,key,`<g opacity="${opacity}" data-pencil="contour">${paths}</g>`);
}

// Layered, tapered graphite along a cloth fold. Cross strokes follow each fold's
// width instead of repeating one gradient across the whole skirt.
export function pencilFolds(paths, material = 'mikado', fitted = false, scale = 1) {
  const key = `folds:${paths.join('|')}:${material}:${fitted}:${scale}`;
  if (marks.has(key)) return marks.get(key);
  const soft = ['tulle','organza'].includes(material);
  const satin = material === 'satin';
  const amount = soft ? .54 : material === 'lace' ? .75 : 1;
  let art = '';
  paths.forEach((d, index) => {
    const points = samplePath(d)[0], rng = random(seedOf(d + material));
    const side = index % 2 ? -1 : 1;
    const width = (fitted ? 10 : 15) * (index < 4 ? 1 : .63) * (satin ? 1.25 : 1) * scale;
    const span = t => (.35 + (width + Math.sin(t * 9 + index) * (satin ? 3 : .65)) * Math.pow(t,.65)) * (soft ? 1.12 : 1);
    for (let layer = 0; layer < 12; layer++) {
      const a = [], b = [];
      points.forEach((p,i) => {
        const t = i / (points.length - 1), n = normal(points,i);
        const broad = layer < 4;
        a.push(p); b.push(offset(p,n,side * span(t) * (broad ? 2.8 * (1 - layer / 7) : (1 - (layer-4) / 8))));
      });
      art += `<path d="${polygon(a,b)}" fill="${graphite}" opacity="${fmt((layer < 4 ? .012 : satin ? .033 : .026) * amount)}"/>`;
    }
    const hatch = [], fine = [];
    for (let i = 2; i < points.length - 1; i++) {
      const p = points[i], n = normal(points,i), t = i / (points.length - 1);
      const spread = span(t);
      for (let j = 0; j < 4; j++) {
        const a = offset(p,n,side * (rng() ** 1.6 * spread * 1.8));
        a.y += (rng()-.5)*3;
        const length = 1.2 + rng() * Math.min(7,spread*.7);
        const b = {x:a.x + length*.65,y:a.y-length};
        hatch.push(`M${point(a)} Q${fmt((a.x+b.x)/2 + (rng()-.5)*.4)} ${fmt((a.y+b.y)/2)} ${point(b)}`);
      }
      if (i % 2 === 0) {
        const c = offset(p,n,side * (1 + rng() * spread * 2));
        fine.push(`M${point(c)} l${fmt(-1-rng()*2)} ${fmt(2+rng()*4)}`);
      }
    }
    art += `<path d="${hatch.join(' ')}" fill="none" stroke="${graphite}" stroke-width=".14" opacity="${fmt(.25 * amount)}"/><path d="${fine.join(' ')}" fill="none" stroke="${graphite}" stroke-width=".12" opacity="${fmt(.2 * amount)}"/>`;
    art += pencilStroke(d,soft ? .27 : satin ? .33 : .47,soft ? .45 : index < 4 ? .75 : .53);
    // Small reflected edge of the fold, kept white for every fabric colour.
    if (satin && index < 4) {
      const light = points.map((p,i)=>offset(p,normal(points,i),-side * (1 + i / points.length * 2.5)));
      art += `<path d="M${light.map(point).join(' L')}" fill="none" stroke="white" stroke-width="1.8" opacity=".85"/>`;
    }
  });
  return remember(marks,key,`<g data-pencil="folds" data-fabric="${material}">${art}</g>`);
}

export function pencilGrain(region = 'skirt') {
  const key = `grain:${region}`;
  if (marks.has(key)) return marks.get(key);
  const rng = random(region === 'bodice' ? 7481 : 4338), lines = [];
  const top = region === 'bodice';
  for (let i = 0; i < (top ? 170 : 720); i++) {
    const x = (top ? 142 : 30) + rng() * (top ? 76 : 300), y = (top ? 102 : 191) + rng() * (top ? 84 : 293);
    lines.push(`M${fmt(x)} ${fmt(y)} l${fmt(.8 + rng() * 2.5)} ${fmt(-1.2 - rng() * 3.2)}`);
  }
  return remember(marks,key,`<path d="${lines.join(' ')}" fill="none" stroke="${graphite}" stroke-width=".12" opacity=".17" data-pencil="tooth"/>`);
}
