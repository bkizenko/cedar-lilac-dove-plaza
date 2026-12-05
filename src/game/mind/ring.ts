/** Town-enclosure geometry (pure). The wall ring is the convex hull of the town's footprints pushed out by a margin and snapped to the 4 m
 * section grid as an edge-joined loop (diagonal corner contacts leave gaps, see linearConstruction.constructionLine). The runtime decides
 * which cells nature already closes (water, cliffs), where the gates go, and places the sections. No Game import. */
export type P={x:number;z:number};
export const RING_CELL=4;
const cross=(o:P,a:P,b:P)=>(a.x-o.x)*(b.z-o.z)-(a.z-o.z)*(b.x-o.x);
/** Convex hull (monotone chain), counter-clockwise, no repeated end point. */
export function convexHull(points:readonly P[]):P[]{
 const p=[...points].filter(q=>Number.isFinite(q.x)&&Number.isFinite(q.z)).sort((a,b)=>a.x-b.x||a.z-b.z);
 if(p.length<3)return p;
 const lower:P[]=[],upper:P[]=[];
 for(const q of p){while(lower.length>=2&&cross(lower[lower.length-2],lower[lower.length-1],q)<=0)lower.pop();lower.push(q);}
 for(let i=p.length-1;i>=0;i--){const q=p[i];while(upper.length>=2&&cross(upper[upper.length-2],upper[upper.length-1],q)<=0)upper.pop();upper.push(q);}
 lower.pop();upper.pop();return[...lower,...upper];
}
export function centroid(points:readonly P[]):P{const n=Math.max(1,points.length);return{x:points.reduce((s,p)=>s+p.x,0)/n,z:points.reduce((s,p)=>s+p.z,0)/n};}
/** Hull pushed outward by `margin` metres: every hull vertex is replaced by an arc of points at that distance, so the offset is exact and corners are rounded. */
export function offsetHull(points:readonly P[],margin:number):P[]{
 const out:P[]=[];
 for(const p of points)for(let i=0;i<12;i++){const a=i*Math.PI/6;out.push({x:p.x+Math.cos(a)*margin,z:p.z+Math.sin(a)*margin});}
 return convexHull(out);
}
export function insideHull(hull:readonly P[],p:P,slack=0):boolean{
 if(hull.length<3)return false;
 for(let i=0;i<hull.length;i++){const a=hull[i],b=hull[(i+1)%hull.length],len=Math.hypot(b.x-a.x,b.z-a.z)||1;if(cross(a,b,p)/len<-slack)return false;}
 return true;
}
/** Closed loop of grid cells (centres on multiples of `cell`) along the offset hull. Consecutive cells share a full edge, the last joins the first. */
export function ringCells(points:readonly P[],margin:number,cell=RING_CELL):P[]{
 const hull=offsetHull(points,margin);if(hull.length<3)return[];
 const c=centroid(hull),key=(i:number,j:number)=>`${i},${j}`,loop:{i:number;j:number}[]=[];
 const push=(i:number,j:number)=>{
  const last=loop[loop.length-1];
  if(last&&last.i===i&&last.j===j)return;
  if(last&&last.i!==i&&last.j!==j){
   // a diagonal step: add the corner cell farther from the centre, so the wall bends outward and stays edge-joined
   const a={i,j:last.j},b={i:last.i,j},da=Math.hypot(a.i*cell-c.x,a.j*cell-c.z),db=Math.hypot(b.i*cell-c.x,b.j*cell-c.z),mid=da>=db?a:b;loop.push(mid);
  }
  loop.push({i,j});
 };
 for(let k=0;k<hull.length;k++){
  const a=hull[k],b=hull[(k+1)%hull.length],len=Math.hypot(b.x-a.x,b.z-a.z),steps=Math.max(1,Math.ceil(len/(cell/8)));
  for(let s=0;s<steps;s++){const x=a.x+(b.x-a.x)*s/steps,z=a.z+(b.z-a.z)*s/steps;push(Math.round(x/cell),Math.round(z/cell));}
 }
 if(loop.length>1)push(loop[0].i,loop[0].j); // close: adds a corner cell when the seam is diagonal
 if(loop.length>1&&loop[0].i===loop[loop.length-1].i&&loop[0].j===loop[loop.length-1].j)loop.pop();
 // remove spurs (a, b, a) and repeated cells so the loop is simple
 let changed=true;
 while(changed&&loop.length>4){
  changed=false;
  for(let k=0;k<loop.length;k++){const a=loop[k],b=loop[(k+2)%loop.length];if(a.i===b.i&&a.j===b.j){loop.splice((k+1)%loop.length,1);loop.splice(loop.indexOf(b),1);changed=true;break;}}
 }
 const seen=new Set<string>(),out:P[]=[];
 for(const q of loop){const id=key(q.i,q.j);if(seen.has(id))continue;seen.add(id);out.push({x:q.i*cell,z:q.j*cell});}
 return out;
}
/** Share of consecutive loop cells that share a full edge (1 = a gap-free ring). */
export function ringContiguity(cells:readonly P[],cell=RING_CELL):number{
 if(cells.length<2)return 0;let ok=0;
 for(let k=0;k<cells.length;k++){const a=cells[k],b=cells[(k+1)%cells.length];if(Math.abs(Math.abs(a.x-b.x)+Math.abs(a.z-b.z)-cell)<1e-6)ok++;}
 return ok/cells.length;
}
/** Pick gate cells: the busiest cell first, then the busiest cells at least `spacing` loop-steps from every chosen gate, up to `count`.
 * `traffic[k]` is the measured use of cell k (trail wear, bearings of outside workplaces); cells with `allowed[k]` false are never gates. */
export function pickGates(traffic:readonly number[],allowed:readonly boolean[],count:number,spacing:number):number[]{
 const n=traffic.length,gates:number[]=[],far=(k:number)=>gates.every(g=>{const d=Math.abs(g-k);return Math.min(d,n-d)>=spacing;});
 while(gates.length<count){
  let best=-1;
  for(let k=0;k<n;k++){if(!allowed[k]||gates.includes(k)||!far(k))continue;if(best<0||traffic[k]>traffic[best])best=k;}
  if(best<0)break;gates.push(best);
 }
 return gates;
}
