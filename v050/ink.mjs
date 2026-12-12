export const PEN_COLOR = '#777777';
export const PEN_WIDTH = .75;

export function inkMetadata(s) {
  const extra={};
  if(typeof s?.gesture==='string'&&/^[a-z0-9-]{1,80}$/i.test(s.gesture))extra.gesture=s.gesture;
  if(Number.isFinite(s?.width))extra.width=Math.max(.35,Math.min(3,s.width));
  if(['flower','beads'].includes(s?.brush)) {
    extra.brush=s.brush;
    extra.size=Math.max(4,Math.min(20,Number.isFinite(s.size)?s.size:10));
  }
  return extra;
}

// Sampling retains unused distance across pointer events, so slow and fast
// fingers produce the same spacing instead of a different number of motifs.
export function patternSamples(from,to,spacing,carry=0) {
  const dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy);
  if(!length)return {points:[],carry};
  const points=[];
  for(let distance=spacing-carry;distance<=length;distance+=spacing){
    const t=distance/length;points.push([from[0]+dx*t,from[1]+dy*t]);
  }
  return {points,carry:(carry+length)%spacing};
}

export function renderInkStroke(s) {
  const color=normalizeInkColor(s.color),meta=inkMetadata(s);
  if(!meta.brush && s.points.length===1) return `<circle cx="${s.points[0][0]}" cy="${s.points[0][1]}" r="${(meta.width||PEN_WIDTH)/2}" fill="${color}"/>`;
  if(!meta.brush)return `<polyline points="${s.points.map(([x,y])=>`${Number(x).toFixed(1)},${Number(y).toFixed(1)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="${meta.width||PEN_WIDTH}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<g data-ink-brush="${meta.brush}">${s.points.map(([x,y])=>{
    // Position-based variation keeps surviving motifs unchanged after erasing.
    const seed=Math.abs(Math.round(x*10)*31+Math.round(y*10)*17);
    if(meta.brush==='beads')return `<g transform="translate(${x} ${y})" fill="#fff" stroke="${color}" stroke-width=".45"><circle r="${meta.size*.11}"/><circle r="${meta.size*.06}" cx=".18" cy=".32" stroke="none" fill="${color}" opacity=".45"/>${seed%4===0?`<path d="M-2 0H2 M0-2V2" stroke="${color}" stroke-width=".3"/>`:''}</g>`;
    return `<g transform="translate(${x} ${y}) rotate(${seed%180-90}) scale(${meta.size/14})" fill="white" fill-opacity=".8" stroke="${color}" stroke-width=".77" stroke-linecap="round"><path d="M0-2 C-8-10-11-2-5 1 C-13 5-6 11-1 5 C1 13 10 8 6 3 C14 1 10-8 4-4 Q2-10 0-2 Z M0-2 C-5-3-5 3-1 3 C4 6 6 0 2-1 Q-1-4-2 0"/><path d="M-4-4-1-1 M5-3 2 0 M6 5 2 2 M-4 6-1 3" stroke-width=".25"/></g>`;
  }).join('')}</g>`;
}

// Preserve valid colors from older saved sketches and backup files.
export function normalizeInkColor(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : PEN_COLOR;
}
const EPS = 1e-9;
const same = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]) < 1e-6;
const at = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

// Intersect a line segment with a circle and with the rectangle joining two
// circles. Their union is the swept eraser disk, including fast pointer moves.
function circleInterval(a,b,c,r) {
  const dx=b[0]-a[0],dy=b[1]-a[1],x=a[0]-c[0],y=a[1]-c[1];
  const aa=dx*dx+dy*dy;
  if(aa<EPS) return x*x+y*y<=r*r ? [0,1] : null;
  const bb=2*(x*dx+y*dy),cc=x*x+y*y-r*r,disc=bb*bb-4*aa*cc;
  if(disc<0) return null;
  const root=Math.sqrt(disc),lo=Math.max(0,(-bb-root)/(2*aa)),hi=Math.min(1,(-bb+root)/(2*aa));
  return hi-lo>EPS ? [lo,hi] : null;
}
function intersectBand(interval,origin,delta,min,max) {
  if(!interval) return null;
  if(Math.abs(delta)<EPS) return origin>=min&&origin<=max ? interval : null;
  const v1=(min-origin)/delta,v2=(max-origin)/delta;
  const lo=Math.max(interval[0],Math.min(v1,v2)),hi=Math.min(interval[1],Math.max(v1,v2));
  return hi-lo>EPS ? [lo,hi] : null;
}
function erasedInterval(a,b,from,to,r) {
  const intervals=[circleInterval(a,b,from,r),circleInterval(a,b,to,r)].filter(Boolean);
  const dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy);
  if(length>EPS) {
    const ux=dx/length,uy=dy/length,x=a[0]-from[0],y=a[1]-from[1],vx=b[0]-a[0],vy=b[1]-a[1];
    let rectangle=intersectBand([0,1],x*ux+y*uy,vx*ux+vy*uy,0,length);
    rectangle=intersectBand(rectangle,-x*uy+y*ux,-vx*uy+vy*ux,-r,r);
    if(rectangle) intervals.push(rectangle);
  }
  return intervals.length ? [Math.min(...intervals.map(v=>v[0])),Math.max(...intervals.map(v=>v[1]))] : null;
}
function cutStroke(stroke,from,to,r) {
  if(stroke.points.length===1||['flower','beads'].includes(stroke.brush)) {
    const dx=to[0]-from[0],dy=to[1]-from[1],length=dx*dx+dy*dy;
    const points=stroke.points.filter(p=>{
      const t=length?Math.max(0,Math.min(1,((p[0]-from[0])*dx+(p[1]-from[1])*dy)/length)):0;
      return Math.hypot(p[0]-from[0]-t*dx,p[1]-from[1]-t*dy)>r+(stroke.brush ? stroke.size*.32 : 0);
    });
    return points.length===stroke.points.length?[stroke]:points.length?[{...stroke,points}]:[];
  }
  const fragments=[];
  let points=[],changed=false;
  const flush=()=>{if(points.length>1)fragments.push({...stroke,points});points=[];};
  const keep=(a,b)=>{
    if(same(a,b))return;
    if(points.length&&!same(points.at(-1),a))flush();
    if(!points.length)points.push(a);
    points.push(b);
  };
  for(let i=1;i<stroke.points.length;i++) {
    const a=stroke.points[i-1],b=stroke.points[i],interval=erasedInterval(a,b,from,to,r);
    if(!interval){keep(a,b);continue;}
    changed=true;
    if(interval[0]>EPS)keep(a,at(a,b,interval[0]));
    flush();
    if(interval[1]<1-EPS)keep(at(a,b,interval[1]),b);
  }
  flush();
  return changed ? fragments : [stroke];
}
export function eraseInk(strokes,from,to,radius,side='front') {
  if(!(radius>0)||!Number.isFinite(radius)) return {strokes,changed:false};
  let changed=false;
  const next=[];
  for(const stroke of strokes) {
    if((stroke.side||'front')!==side){next.push(stroke);continue;}
    const fragments=cutStroke(stroke,from,to,radius);
    if(fragments.length!==1||fragments[0]!==stroke)changed=true;
    next.push(...fragments);
  }
  return {strokes:changed?next:strokes,changed};
}
