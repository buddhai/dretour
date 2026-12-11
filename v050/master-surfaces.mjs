import { samplePath } from './pencil.mjs';

// Render-only cloth master. It consumes existing contours and authored folds;
// it never creates a silhouette, seam, ornament, record field, or user stroke.
// Install IN PLACE OF graphite fabric shading, not on top of it.
const geometryCache = new Map();
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n = value => Number(value.toFixed(2));
const MATERIAL = Object.freeze({
  mikado: { width: 16, shade: .18, ridge: .52, softness: .43, lightWidth: .52 },
  satin: { width: 19, shade: .22, ridge: .76, softness: .51, lightWidth: .28 },
  lace: { width: 15, shade: .105, ridge: .32, softness: .58, lightWidth: .62 },
});
const gaussian = (x, center, width) => Math.exp(-.5 * ((x-center)/width)**2);

function simplify(points, distance=6) {
  if(points.length<3)return points;
  const out=[points[0]];let run=0;
  for(let i=1;i<points.length-1;i++){
    run+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
    if(run>=distance){out.push(points[i]);run=0;}
  }
  out.push(points.at(-1));return out;
}
function foldMesh(path, profile, index) {
  const source=samplePath(path)[0];
  if(!source || source.length<2)return [];
  const points=simplify(source),lengths=[0];
  for(let i=1;i<points.length;i++)lengths.push(lengths.at(-1)+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y));
  const total=lengths.at(-1)||1;
  const frames=points.map((p,i)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    const length=Math.hypot(b.x-a.x,b.y-a.y)||1,t=lengths[i]/total;
    // A taper, not a new fold: width follows the supplied crease from its own
    // origin. Terminal folds are shorter and receive narrower surface planes.
    const breadth=profile.width*Math.min(1,total/220)*(index<4?1:.72)*(.1+.9*Math.sin(t*Math.PI/2));
    return {x:p.x,y:p.y,nx:-(b.y-a.y)/length,ny:(b.x-a.x)/length,breadth};
  });
  const strips=[],count=24,min=-1.1,max=1.65;
  for(let j=0;j<count;j++){
    const u0=min+(max-min)*j/count-.006,u1=min+(max-min)*(j+1)/count+.006,u=(u0+u1)/2;
    // All folds share the same light direction; alternating black/white
    // stripes are deliberately avoided. Satin has a tighter reflected ridge.
    const shadow=profile.shade*gaussian(u,-.1,profile.softness);
    const light=profile.ridge*gaussian(u,.78,profile.lightWidth);
    const outline=[...frames.map(p=>[p.x+p.nx*p.breadth*u0,p.y+p.ny*p.breadth*u0]),...frames.slice().reverse().map(p=>[p.x+p.nx*p.breadth*u1,p.y+p.ny*p.breadth*u1])];
    const d=outline.map(([x,y],k)=>`${k?'L':'M'}${n(x)} ${n(y)}`).join(' ')+' Z';
    strips.push({d,shadow:n(shadow),light:n(light)});
  }
  return strips;
}
function meshFor(paths, material) {
  const key=material+'|'+paths.join('|');
  if(geometryCache.has(key))return geometryCache.get(key);
  const profile=MATERIAL[material]||MATERIAL.mikado;
  const mesh=paths.flatMap((path,i)=>foldMesh(path,profile,i));
  // Keep geometry caching bounded, including when the user switches shapes.
  if(geometryCache.size>=12)geometryCache.delete(geometryCache.keys().next().value);
  geometryCache.set(key,mesh);return mesh;
}

/**
 * Deterministic offline SVG surface layer, in the caller's unchanged 360×500
 * coordinates. ids.prefix MUST be unique for each SVG instance.
 * Top opacity lets the caller retain an illusion/transparent bodice.
 * Unsupported fabrics fall back to neutral diffuse cloth, without invented texture.
 */
export function renderMasterSurfaces({skirtPath,topPath,foldPaths=[],ids,fabric='mikado',back=false,fill='#ffffff',topOpacity=1}={}) {
  if(!skirtPath || !topPath)throw new TypeError('Existing skirtPath and topPath are required');
  if(!ids?.prefix || !/^[A-Za-z_][A-Za-z0-9_.:-]*$/.test(ids.prefix))throw new TypeError('A unique SVG-safe ids.prefix is required');
  const prefix=ids.prefix+'-master',skirt=prefix+'-skirt',top=prefix+'-top',volume=prefix+'-volume',bodice=prefix+'-bodice',fade=prefix+'-fade',mask=prefix+'-mask';
  const color=/^#[0-9a-f]{6}$/i.test(fill)?fill:'#ffffff';
  const material=Object.hasOwn(MATERIAL,fabric)?fabric:'mikado';
  const strength=material==='lace'?.65:1;
  const defs=`<clipPath id="${skirt}"><path d="${esc(skirtPath)}"/></clipPath><clipPath id="${top}"><path d="${esc(topPath)}"/></clipPath>
<linearGradient id="${volume}"><stop offset="0" stop-color="#766f67" stop-opacity="${.14*strength}"/><stop offset=".2" stop-color="#bcb5aa" stop-opacity=".025"/><stop offset=".47" stop-color="#ffffff" stop-opacity=".35"/><stop offset=".72" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#766f67" stop-opacity="${.11*strength}"/></linearGradient>
<linearGradient id="${bodice}"><stop offset="0" stop-color="#7e7568" stop-opacity="${.16*strength}"/><stop offset=".24" stop-color="#9e968a" stop-opacity=".025"/><stop offset=".45" stop-color="#ffffff" stop-opacity=".6"/><stop offset=".72" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#7e7568" stop-opacity="${.12*strength}"/></linearGradient>
<linearGradient id="${fade}" x1="0" y1="183" x2="0" y2="485" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffffff" stop-opacity=".5"/><stop offset=".24" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".68" stop-color="#ffffff" stop-opacity=".8"/><stop offset="1" stop-color="#ffffff" stop-opacity=".45"/></linearGradient><mask id="${mask}" maskUnits="userSpaceOnUse" x="0" y="175" width="360" height="325"><rect x="0" y="175" width="360" height="325" fill="url(#${fade})"/></mask>`;
  const mesh=meshFor(foldPaths,material);
  const shade=mesh.filter(s=>s.shadow>.002).map(s=>`<path d="${s.d}" fill="#756d61" opacity="${s.shadow}"/>`).join('');
  const reflected=mesh.filter(s=>s.light>.002).map(s=>`<path d="${s.d}" fill="#ffffff" opacity="${s.light}"/>`).join('');
  const cloth=`<g data-master-layer="cloth" data-master-material="${esc(fabric)}" data-master-side="${back?'back':'front'}" pointer-events="none">
<g clip-path="url(#${skirt})"><path d="${esc(skirtPath)}" fill="${color}"/><path d="${esc(skirtPath)}" fill="url(#${volume})"/><g mask="url(#${mask})">${shade}${reflected}</g></g>
<g clip-path="url(#${top})" opacity="${Math.max(0,Math.min(1,Number.isFinite(topOpacity)?topOpacity:1))}"><path d="${esc(topPath)}" fill="${color}"/><path d="${esc(topPath)}" fill="url(#${bodice})"/></g></g>`;
  return {defs,cloth};
}
