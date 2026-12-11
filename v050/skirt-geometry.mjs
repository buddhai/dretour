import {samplePath} from './pencil.mjs';

// A shared cloth surface. The side edges and scalloped hem all come from the
// displayed skirt; authored decorations use a 360 × 300 rectangular cloth grid.
const surfaces=new Map();
const WAIST=185,GRID_HEIGHT=300;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const rounded=n=>Number(n.toFixed(2));
function intersections(points,value,axis){
 const other=axis==='x'?'y':'x',found=[];
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],delta=b[axis]-a[axis];
  if(Math.abs(delta)<1e-9){if(Math.abs(value-a[axis])<1e-7)found.push(a[other],b[other]);continue;}
  const t=(value-a[axis])/delta;
  if(t>=-1e-8&&t<=1+1e-8)found.push(lerp(a[other],b[other],clamp(t,0,1)));
 }
 return found;
}
function interpolate(table,t){const at=clamp(t,0,1)*(table.length-1),i=Math.floor(at);return lerp(table[i],table[Math.min(i+1,table.length-1)],at-i);}

export function skirtSurface(outline){
 if(surfaces.has(outline))return surfaces.get(outline);
 const points=samplePath(outline)[0];
 if(!points?.length)throw new Error('A skirt outline is required');
 let leftIndex=0,rightIndex=0;
 for(let i=1;i<points.length;i++){
  if(points[i].x<points[leftIndex].x)leftIndex=i;
  if(points[i].x>points[rightIndex].x)rightIndex=i;
 }
 const leftHem=points[leftIndex],rightHem=points[rightIndex];
 const rightSide=points.slice(0,rightIndex+1),leftSide=points.slice(leftIndex);
 const hem=rightIndex<leftIndex?points.slice(rightIndex,leftIndex+1):[...points.slice(rightIndex),...points.slice(0,leftIndex+1)];
 const left=[],right=[],bottom=[];
 for(let i=0;i<=400;i++){
  const t=i/400;
  const l=intersections(leftSide,lerp(WAIST,leftHem.y,t),'y');
  const r=intersections(rightSide,lerp(WAIST,rightHem.y,t),'y');
  left.push(t===1?leftHem.x:l.length?Math.min(...l):left.at(-1)??164);
  right.push(t===1?rightHem.x:r.length?Math.max(...r):right.at(-1)??196);
  const h=intersections(hem,lerp(leftHem.x,rightHem.x,t),'x');
  bottom.push(h.length?Math.max(...h):lerp(leftHem.y,rightHem.y,t));
 }
 const bounds=v=>[interpolate(left,v),interpolate(right,v)];
 const hemY=u=>interpolate(bottom,(u+1)/2);
 const point=(u,v)=>{
  const [l,r]=bounds(v);
  return {x:lerp(l,r,(u+1)/2),y:WAIST+(hemY(u)-WAIST)*v};
 };
 const locate=(x,y)=>{
  let v=clamp((y-WAIST)/(hemY(0)-WAIST),0,1.05),u=0;
  for(let i=0;i<7;i++){
   const [l,r]=bounds(v);u=(x-l)/Math.max(.1,r-l)*2-1;
   v=(y-WAIST)/Math.max(1,hemY(u)-WAIST);
  }
  return {u,v};
 };
 const paths=new Map();
 const mapPath=(d,reference)=>{
  if(reference===outline)return d;
  const key=(reference||'grid')+'|'+d;if(paths.has(key))return paths.get(key);
  const source=reference?skirtSurface(reference):null;
  const art=samplePath(d).map(subpath=>{
   // Z closes a path in one segment. Subdivide that edge too, so a long
   // side edge follows a curved silhouette instead of becoming a chord.
   const dense=[subpath[0]];
   for(let i=1;i<subpath.length;i++){
    const a=subpath[i-1],b=subpath[i],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/2.4));
    for(let j=1;j<=n;j++)dense.push({x:lerp(a.x,b.x,j/n),y:lerp(a.y,b.y,j/n)});
   }
   return dense.map((p,i)=>{
   let q;
   if(source&&p.y<=WAIST)q=p;
   else {const {u,v}=source?source.locate(p.x,p.y):{u:p.x/180-1,v:(p.y-WAIST)/GRID_HEIGHT};q=point(u,v);}
   return `${i?'L':'M'}${rounded(q.x)} ${rounded(q.y)}`;
   }).join(' ')+(subpath.closed?' Z':'');
  }).join(' ');
  if(paths.size>=160)paths.delete(paths.keys().next().value);
  paths.set(key,art);return art;
 };
 let area=0;for(let i=0;i<100;i++){const [l,r]=bounds((i+.5)/100);area+=(r-l)*(hemY(0)-WAIST)/100;}
 const surface={point,locate,bounds,hemY,mapPath,area,leftHem,rightHem};
 if(surfaces.size>=48)surfaces.delete(surfaces.keys().next().value);
 surfaces.set(outline,surface);return surface;
}
