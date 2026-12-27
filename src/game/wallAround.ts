/** "Around my buildings": a wall line that hugs the houses, stores and hall of one town. A lane is left all round, fields and pens stay outside unless the houses
 *  stand on every side of them, and the line can be pulled out or pushed in by hand before anything is laid. Works on the 4 m wall grid; pure read. */
import type {Game} from './sim';
import type {Building} from './types';
import {RING_CELL} from './mind/ring';
import {WALL_TYPES} from './wallRing';
type P={x:number;z:number};
export const AROUND=Object.freeze({/** open lane between a house and the wall, metres */lane:3.5,/** buildings this near to each other belong to one town */reach:46,/** gaps narrower than this many sections are closed rather than followed */close:3,brush:9,maximumCells:240});
/** Ground worked or walked outside a wall: never what a wall is drawn round. */
const OUTSIDE=new Set<string>(['farm','pen','dock','bridge','quarry','lumber','grove','snare','stakePit','graves','vineyard','trench','moat','canal','aqueduct','cairn','cornerstone','watermill','colliery','lighthouse']);
const C=RING_CELL,key=(i:number,j:number)=>i*4096+j,at=(k:number)=>({i:Math.round(k/4096),j:k-Math.round(k/4096)*4096});
export type AroundEdit={/** ground taken in or given up by hand, as wall cells */add:Set<number>;cut:Set<number>;gates:P[]};
export const newAround=():AroundEdit=>({add:new Set(),cut:new Set(),gates:[]});
/** Ground cells under the pointer, for pulling the line. */
export function lineBrush(p:P):number[]{const out:number[]=[],r=AROUND.brush,n=Math.ceil(r/C),ci=Math.round(p.x/C),cj=Math.round(p.z/C);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)if(Math.hypot(i,j)*C<=r)out.push(key(ci+i,cj+j));return out;}
/** The buildings of the town nearest to a place. */
export function townBuildings(g:Game,near:P,team=0):Building[]{
 const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&!WALL_TYPES.has(b.type)&&!OUTSIDE.has(b.type));if(!own.length)return[];
 const hall=own.filter(b=>b.type==='townhall').sort((a,b)=>Math.hypot(a.x-near.x,a.z-near.z)-Math.hypot(b.x-near.x,b.z-near.z))[0]??own[0],town=[hall],left=new Set(own.filter(b=>b!==hall));
 for(let q=0;q<town.length;q++)for(const b of left)if(Math.hypot(b.x-town[q].x,b.z-town[q].z)-(Math.max(b.w,b.d)+Math.max(town[q].w,town[q].d))/2<AROUND.reach){town.push(b);left.delete(b);}
 return town;
}
/** The closed line of wall cells, each sharing an edge with the next. Empty when there is no town. */
export function aroundCells(g:Game,near:P,edit:AroundEdit=newAround(),team=0,/** can a section stand here (or does nature close it)? */free:(x:number,z:number)=>boolean=()=>true):P[]{
 const town=townBuildings(g,near,team);if(!town.length)return[];
 const over=(b:{x:number;z:number;w:number;d:number},m:number)=>{const out:number[]=[];for(let i=Math.ceil((b.x-b.w/2-m-C/2)/C+1e-6);i*C<b.x+b.w/2+m+C/2-1e-6;i++)for(let j=Math.ceil((b.z-b.d/2-m-C/2)/C+1e-6);j*C<b.z+b.d/2+m+C/2-1e-6;j++)out.push(key(i,j));return out;};
 const need=new Set(town.flatMap(b=>over(b,.2))),fields=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&OUTSIDE.has(b.type)),field=new Set(fields.flatMap(b=>over(b,-.4)));
 let S=new Set(town.flatMap(b=>over(b,AROUND.lane)));
 // close the narrow gaps between houses: grow, then shrink by as much
 const ring8=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],grow=(s:Set<number>)=>{const o=new Set(s);for(const k of s){const c=at(k);for(const [a,b] of ring8)o.add(key(c.i+a,c.j+b));}return o;},shrink=(s:Set<number>)=>{const o=new Set<number>();for(const k of s){const c=at(k);if(ring8.every(([a,b])=>s.has(key(c.i+a,c.j+b))))o.add(k);}return o;};
 const tight=new Set(S);for(let n=0;n<AROUND.close;n++)S=grow(S);for(let n=0;n<AROUND.close;n++)S=shrink(S);for(const k of tight)S.add(k);
 for(const k of edit.add)S.add(k);
 for(const k of field)if(!need.has(k)&&!edit.add.has(k))S.delete(k); // a field in a gap stays outside unless houses stand on every side (filled below)
 for(const k of edit.cut)if(!need.has(k))S.delete(k);
 const first=need.values().next().value as number;
 for(let turn=0;turn<60;turn++){
  S=joined(S,need,first);fill(S);
  const ring=trace(S);if(!ring)return[];
  // the same cell twice is a passage one section wide: take it in. A cell where no wall can stand: draw the line in if there is a lane to give, else take the ground in
  const seen=new Map<number,number>(),twice=ring.filter(k=>{const n=(seen.get(k)??0)+1;seen.set(k,n);return n===2;});if(twice.length){for(const k of twice)S.add(k);continue;}
  const bad=ring.filter(k=>{const c=at(k);return!free(c.i*C,c.j*C);});if(!bad.length||turn>=48)return ring.length>AROUND.maximumCells?[]:ring.map(k=>{const c=at(k);return{x:c.i*C,z:c.j*C};});
  for(const k of bad){const c=at(k),by=ring8.map(([a,b])=>key(c.i+a,c.j+b)).filter(q=>S.has(q));if(turn<16&&field.has(k)&&by.length&&by.every(q=>!need.has(q)))for(const q of by)S.delete(q);else S.add(k);}
 }
 return[];
}
/** Every part that holds a building, tied to the first by the straightest strip of ground. */
function joined(S:Set<number>,need:Set<number>,first:number):Set<number>{
 const flood=(from:number)=>{const o=new Set([from]),q=[from];for(let n=0;n<q.length;n++){const c=at(q[n]);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=key(c.i+a,c.j+b);if(S.has(k)&&!o.has(k)){o.add(k);q.push(k);}}}return o;};
 for(const k of need)S.add(k);let main=flood(first);
 for(let turn=0;turn<40;turn++){const lost=[...need].find(k=>!main.has(k));if(lost===undefined)break;const c=at(lost);let to=first,d=Infinity;for(const k of main){const m=at(k),e=Math.abs(m.i-c.i)+Math.abs(m.j-c.j);if(e<d){d=e;to=k;}}
  const t=at(to);let {i,j}=c;while(i!==t.i||j!==t.j){if(Math.abs(t.i-i)>=Math.abs(t.j-j))i+=Math.sign(t.i-i);else j+=Math.sign(t.j-j);S.add(key(i,j));S.add(key(i+1,j));S.add(key(i,j+1));}main=flood(first);}
 return main;
}
/** Ground with the town on every side belongs to the town. */
function fill(S:Set<number>){
 let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;for(const k of S){const p=at(k);a=Math.min(a,p.i);b=Math.max(b,p.i);c=Math.min(c,p.j);d=Math.max(d,p.j);}a--;b++;c--;d++;
 const out=new Set([key(a,c)]),q=[key(a,c)];for(let n=0;n<q.length;n++){const p=at(q[n]);for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]){const i=p.i+x,j=p.j+y,k=key(i,j);if(i<a||i>b||j<c||j>d||S.has(k)||out.has(k))continue;out.add(k);q.push(k);}}
 for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){const k=key(i,j);if(!out.has(k))S.add(k);}
}
/** Walk once round the outside of the town; every step crosses a shared edge. */
function trace(S:Set<number>):number[]|null{
 let start:number|null=null,best=Infinity;for(const k of S){const p=at(k),v=p.j*1e5+p.i;if(v<best){best=v;start=k;}}if(start===null)return null;
 // keep the town on the right: stand north of its northernmost cell and walk east
 const D=[[1,0],[0,1],[-1,0],[0,-1]],s=at(start);let i=s.i,j=s.j-1,d=0;const i0=i,j0=j,out:number[]=[];
 for(let n=0;n<4000;n++){out.push(key(i,j));
  for(const t of [1,0,3,2]){const e=(d+t)%4,x=i+D[e][0],y=j+D[e][1];if(!S.has(key(x,y))){i=x;j=y;d=e;break;}}
  if(i===i0&&j===j0)return out;}
 return null;
}
