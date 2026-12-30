/** A road drawn by hand: from place to place over the easiest ground, round houses, fields and steep slopes. It never goes over water by itself.
 *  One plan is read by the preview and by the order, so what is shown is what is laid. Nobody has to have walked there first. */
import type {Game} from './sim';
import {routeCorridors,corridorGap,routesEnabled,type Corridor} from './routeWear';
import {FORCES} from './forces/rules';
import {roadQuote} from './forces/roads';
import {orderDrawnRoad,crewOf} from './forces/roadCrews';
type Pt={x:number;z:number};
export const DRAWN_ROAD={cell:2,minimumMetres:10,maximumMetres:400,maximumStops:12,/** ground kept round the straight way when looking for a better one */margin:36,snapMetres:9,/** rise per metre walked; steeper ground is refused */maximumGrade:.55,treeCost:5,/** how much longer the way round water may be */detour:1.9} as const;
const R=DRAWN_ROAD,gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
export type DrawnRoad={/** x,z by turns */line:number[];metres:number;stone:number;wood:number;issue:string|null;note:string};
export const roadsPossible=(g:Game)=>g.state.forces!==undefined&&routesEnabled(g);
export const drawnRoadText=(r:DrawnRoad)=>`${r.metres} m · ${r.stone} stone · ${r.wood} logs${r.note?` · ${r.note}`:''}`;

type Ground={open:(x:number,z:number)=>boolean;tree:(x:number,z:number)=>boolean};
function ground(g:Game,team=0):Ground{
 const solid=g.state.buildings.filter(b=>b.hp>0&&b.type!=='bridge'&&b.type!=='gate').map(b=>({x:b.x,z:b.z,w:b.w/2+.8,d:b.d/2+.8})),trees=new Set<string>(),key=(x:number,z:number)=>`${Math.floor(x/3)},${Math.floor(z/3)}`;
 for(const n of [...g.state.trees,...g.state.stones])if(n.amount>0)trees.add(key(n.x,n.z));
 return{open:(x,z)=>(team!==0||g.exploredAt(x,z))&&g.walkable(x,z)&&!solid.some(b=>Math.abs(x-b.x)<b.w&&Math.abs(z-b.z)<b.d),tree:(x,z)=>trees.has(key(x,z))};
}
/** Cost of a straight stretch, or Infinity when something stands in it. */
function straight(g:Game,o:Ground,a:Pt,b:Pt){
 const d=gap(a,b),n=Math.max(1,Math.ceil(d/1.5));let cost=0,h=g.travelHeight(a.x,a.z);
 for(let i=1;i<=n;i++){const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;if(!o.open(x,z))return Infinity;
  const y=g.travelHeight(x,z),s=Math.abs(y-h)/(d/n||1);if(s>R.maximumGrade)return Infinity;cost+=d/n*(1+(s*4)**2)+(o.tree(x,z)?R.treeCost/2:0);h=y;}
 return cost;
}
/** Not a nook between two houses: one gets thirty metres away from here on ground a road can be laid on. */
function leadsOut(g:Game,o:Ground,p:Pt):boolean{
 const C=R.cell,seen=new Set<number>([0]),todo:[number,number,number][]=[[0,0,g.travelHeight(p.x,p.z)]];
 while(todo.length&&seen.size<1400){const [i,j,h]=todo.pop()!;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]] as const){const x=i+a,z=j+b,k=x*4096+z;if(seen.has(k))continue;const wx=p.x+x*C,wz=p.z+z*C;if(!o.open(wx,wz))continue;const y=g.travelHeight(wx,wz);if(Math.abs(y-h)/C>R.maximumGrade)continue;if(Math.hypot(x,z)*C>=30)return true;seen.add(k);todo.push([x,z,y]);}}
 return false;
}
/** Nearest ground a road can start or end on: a road drawn to a house ends at its wall. */
function settle(g:Game,o:Ground,p:Pt,towards:Pt):Pt|null{
 for(const c of routeCorridors(g))if(c.surface&&corridorGap(c,p.x,p.z)<R.snapMetres){let best=p,d=Infinity;for(let i=0;i<c.pts.length;i+=2){const q={x:c.pts[i],z:c.pts[i+1]},e=gap(p,q);if(e<d&&o.open(q.x,q.z)){d=e;best=q;}}if(d<R.snapMetres)return best;}
 if(o.open(p.x,p.z)&&leadsOut(g,o,p))return p;
 let best:Pt|null=null,score=Infinity;
 for(let r=1;r<=18;r++){for(let k=0;k<24;k++){const q={x:p.x+Math.cos(k*Math.PI/12)*r,z:p.z+Math.sin(k*Math.PI/12)*r};if(!o.open(q.x,q.z))continue;const s=r+gap(q,towards)*.15;if(s<score&&leadsOut(g,o,q)){score=s;best=q;}}if(best&&r>score)break;}
 return best;
}
/** Easiest way over a 2 m grid between two places, pulled straight wherever straight is as good. */
function wayBetween(g:Game,o:Ground,a:Pt,b:Pt,/** good enough when the place itself is shut in by houses and slopes */near=0):Pt[]|null{
 const direct=straight(g,o,a,b),d=gap(a,b);if(direct<=d*1.12)return[a,b];
 const C=R.cell,x0=Math.min(a.x,b.x)-R.margin,z0=Math.min(a.z,b.z)-R.margin,w=Math.ceil((Math.abs(a.x-b.x)+2*R.margin)/C)+1,h=Math.ceil((Math.abs(a.z-b.z)+2*R.margin)/C)+1,N=w*h;
 const cost=new Float32Array(N).fill(Infinity),from=new Int32Array(N).fill(-1),shut=new Uint8Array(N),state=new Uint8Array(N),height=new Float32Array(N);
 const px=(i:number)=>x0+(i%w)*C,pz=(i:number)=>z0+Math.floor(i/w)*C,id=(p:Pt)=>Math.round((p.z-z0)/C)*w+Math.round((p.x-x0)/C);
 const free=(i:number)=>{if(!state[i]){const ok=o.open(px(i),pz(i));state[i]=ok?1:2;if(ok)height[i]=g.travelHeight(px(i),pz(i));}return state[i]===1;};
 const s=id(a);let t=id(b);const goal=b;for(const i of [s,t]){state[i]=1;height[i]=g.travelHeight(px(i),pz(i));}
 const heap:[number,number][]=[],push=(e:[number,number])=>{let i=heap.push(e)-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=e[0])break;heap[i]=heap[p];i=p;}heap[i]=e;};
 const pop=()=>{const top=heap[0],e=heap.pop()!;if(heap.length){let i=0;for(;;){let k=2*i+1;if(k>=heap.length)break;if(k+1<heap.length&&heap[k+1][0]<heap[k][0])k++;if(heap[k][0]>=e[0])break;heap[i]=heap[k];i=k;}heap[i]=e;}return top;};
 cost[s]=0;push([0,s]);
 while(heap.length){const i=pop()[1];if(shut[i])continue;shut[i]=1;if(i===t)break;const ix=i%w,iz=Math.floor(i/w);
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const jx=ix+dx,jz=iz+dz;if(jx<0||jz<0||jx>=w||jz>=h)continue;const j=jz*w+jx;if(shut[j]||!free(j)||dx&&dz&&(!free(iz*w+jx)||!free(jz*w+ix)))continue;
   const step=Math.hypot(dx,dz)*C,grade=Math.abs(height[j]-height[i])/step;if(grade>R.maximumGrade)continue;
   const c=cost[i]+step*(1+(grade*4)**2)+(o.tree(px(j),pz(j))?R.treeCost:0);if(c<cost[j]){cost[j]=c;from[j]=i;push([c+Math.hypot(px(j)-b.x,pz(j)-b.z),j]);}}}
 if(!shut[t]){let d=near;for(let i=0;i<N;i++)if(shut[i]&&i!==s){const e=Math.hypot(px(i)-goal.x,pz(i)-goal.z);if(e<d){d=e;t=i;}}if(!shut[t])return null;b={x:px(t),z:pz(t)};}
 const path:Pt[]=[];for(let i=t;i>=0;i=from[i])path.push({x:px(i),z:pz(i)});path.reverse();path[0]=a;path[path.length-1]=b;
 const sum=[0];for(let i=1;i<path.length;i++){const c=straight(g,o,path[i-1],path[i]);sum.push(sum[i-1]+(Number.isFinite(c)?c:gap(path[i-1],path[i])*2));}
 const out=[a];for(let i=0;i<path.length-1;){let k=i+1;for(let j=path.length-1;j>i+1;j=i+1+Math.floor((j-i-1)*.7))if(straight(g,o,path[i],path[j])<=(sum[j]-sum[i])*1.05+.5){k=j;break;}out.push(path[k]);i=k;}
 return out;
}
const length=(p:Pt[])=>p.reduce((n,q,i)=>n+(i?gap(p[i-1],q):0),0);
/** The first water on the straight line: the last dry place before it. */
function bankBefore(g:Game,o:Ground,a:Pt,b:Pt):Pt|null{
 const n=Math.ceil(gap(a,b)/1);let dry=a;
 for(let i=0;i<=n;i++){const p={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};if(o.open(p.x,p.z)){dry=p;continue;}if(g.travelHeight(p.x,p.z)<g.waterAt(p.x,p.z)+.3)return dry;}
 return null;
}
export function planDrawnRoad(g:Game,stops:readonly Pt[],team=0,longest:number=R.maximumMetres,/** may end this far from the place asked for */near=0):DrawnRoad{
 const none=(issue:string,line:number[]=[]):DrawnRoad=>({line,metres:0,stone:0,wood:0,issue,note:''});
 if(!roadsPossible(g))return none('Roads are not part of this world');
 if(stops.length<2)return none('');
 const o=ground(g,team),path:Pt[]=[];let note='';
 for(let i=1;i<stops.length&&!note;i++){
  const a=path.at(-1)??settle(g,o,stops[0],stops[1]),b=settle(g,o,stops[i],stops[i-1]);
  if(!a)return none('A road cannot start there');
  const flat=stops[i-1],shore=bankBefore(g,o,a,b??stops[i]);let leg=b&&(wayBetween(g,o,a,b,near)??(near&&!path.length?wayBetween(g,o,b,a,near)?.reverse()??null:null));
  if(leg&&shore&&length(leg)>Math.max(gap(flat,stops[i])*R.detour,gap(a,b!)+40))leg=null; // a bridge is wanted here, not a long way round
  if(!leg){if(!shore)return none(b?'No way through: the ground is too steep or built on':'A road cannot end there',stops.flatMap(p=>[p.x,p.z]));
   note='stops at the water: build a bridge to go on';leg=null;
   // the bank itself may be too steep to pave: end at the last good ground before it
   for(let back=0,d=gap(a,shore);!leg&&back<16&&d-back>1;back+=1.5){const f=(d-back)/d,end={x:a.x+(shore.x-a.x)*f,z:a.z+(shore.z-a.z)*f};if(o.open(end.x,end.z))leg=wayBetween(g,o,a,end);}}
  if(!path.length)path.push(leg?.[0]??a);if(leg)path.push(...leg.slice(1));
 }
 const line=path.flatMap(p=>[p.x,p.z]),metres=length(path),q=roadQuote(metres),t=g.tribe(team),plan:DrawnRoad={line,metres:q.metres,stone:q.stone,wood:q.wood,issue:null,note};
 if(metres<R.minimumMetres)plan.issue=note?'Water in the way: build a bridge first':'Draw a longer road';
 else if(metres>longest)plan.issue=`Too long to lay at once: ${longest} m at most. Draw it in parts`;
 else if(alreadyRoad(g,path))plan.issue='There is already a road here';
 else if(routeCorridors(g).filter(c=>c.surface).length>=FORCES.road.maxRoads)plan.issue='There are as many roads as people can keep up';
 else{const short=[t.stone<q.stone?`${q.stone} stone (${Math.floor(t.stone)} in store)`:'',t.wood<q.wood?`${q.wood} logs (${Math.floor(t.wood)} in store)`:''].filter(Boolean);if(short.length)plan.issue=`${q.metres} m needs ${short.join(' and ')}`;}
 return plan;
}
function alreadyRoad(g:Game,path:Pt[]){
 const roads=routeCorridors(g).filter(c=>c.surface);if(!roads.length)return false;let on=0,n=0;
 for(let i=1;i<path.length;i++){const m=Math.max(1,Math.ceil(gap(path[i-1],path[i])/4));for(let k=0;k<m;k++){const x=path[i-1].x+(path[i].x-path[i-1].x)*k/m,z=path[i-1].z+(path[i].z-path[i-1].z)*k/m;n++;if(roads.some(c=>corridorGap(c,x,z)<3.5))on++;}}
 return on/n>.8;
}
export function layDrawnRoad(g:Game,plan:DrawnRoad,team=0):{road:Corridor|null;reason:string}{
 if(plan.issue!==null)return{road:null,reason:plan.issue||'Draw from one place to another'};
 const road=orderDrawnRoad(g,team,plan.line),n=crewOf(g,road).length;
 return{road,reason:`Road marked out: ${drawnRoadText(plan)}. ${n?`${n} ${n===1?'person goes':'people go'} to lay it.`:'People will lay it when they are free.'}`};
}
