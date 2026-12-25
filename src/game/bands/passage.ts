/** How a band from beyond the map gets in and out: over the edge on foot, or along open water from the edge of the sea to a shore near the town.
 * Nothing appears in the middle of the map. One search per raid. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {waysTo,APPROACH_RULES,WALL_TYPES} from '../approach';
import {UNITS} from '../constants';

export type Point={x:number;z:number};
export type Passage={sea:boolean;/** where they cross the edge of the map */origin:Point;landing:Point;/** by water: the turns between the edge and the landing */route:Point[];metres:number};
export const PASSAGE={margin:10,/** nobody beaches or gathers nearer than this to a building */clearMetres:35,/** a shore this near is looked for closely */reach:260,/** extra metres they put up with to come from their own side */side:.45,sailPerWalk:1.3} as const;
const P=PASSAGE,dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const seamen=(count:number)=>Array.from({length:Math.min(APPROACH_RULES.hands,count)},()=>({type:'spearman',range:UNITS.spearman.range,dmg:UNITS.spearman.dmg,rof:UNITS.spearman.rof}) as Unit);
const wet=(g:Game,x:number,z:number)=>g.withinWorld(x,z,1)&&g.height(x,z)<g.waterAt(x,z)-.05;

/** Distance over open water from the edge of the map to every square of sea, with their own side counted nearer. */
export type Sea={cell:number;n:number;cost:Float64Array;from:Int32Array;at:(p:Point)=>number;centre:(i:number)=>Point};
const waters=new WeakMap<Game['world'],{key:string;water:Uint8Array}>();
function wetSquares(g:Game,n:number,cell:number,centre:(i:number)=>Point):Uint8Array{
 const key=`${n}:${g.world.size}:${g.world.waterY}`,old=waters.get(g.world);if(old?.key===key)return old.water;const water=new Uint8Array(n*n),q=cell*.3;
 for(let i=0;i<n*n;i++){const c=centre(i);water[i]=wet(g,c.x,c.z)&&wet(g,c.x+q,c.z+q)&&wet(g,c.x-q,c.z-q)&&wet(g,c.x+q,c.z-q)&&wet(g,c.x-q,c.z+q)?1:0;}
 waters.set(g.world,{key,water});return water;
}
const seas=new WeakMap<Game['world'],{key:string;sea:Sea}>();
export function openSea(g:Game,bearing:number):Sea{
 const size=g.world.size,n=Math.min(144,Math.max(48,Math.round(size/9))),cell=size/n,key=`${size}:${g.world.waterY}:${Math.round(bearing*8)}`,old=seas.get(g.world);if(old?.key===key)return old.sea;
 const centre=(i:number)=>({x:-size/2+(i%n+.5)*cell,z:-size/2+(Math.floor(i/n)+.5)*cell});
 const water=wetSquares(g,n,cell,centre);
 const cost=new Float64Array(n*n).fill(Infinity),from=new Int32Array(n*n).fill(-1),home={x:Math.sin(bearing)*size*.5,z:Math.cos(bearing)*size*.5},heap:number[]=[];
 const push=(i:number)=>{heap.push(i);let k=heap.length-1;while(k){const p=(k-1)>>1;if(cost[heap[p]]<=cost[heap[k]])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p;}},pop=()=>{const top=heap[0],last=heap.pop()!;if(heap.length){heap[0]=last;let k=0;for(;;){const a=2*k+1,b=a+1;let m=k;if(a<heap.length&&cost[heap[a]]<cost[heap[m]])m=a;if(b<heap.length&&cost[heap[b]]<cost[heap[m]])m=b;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m;}}return top;};
 for(let k=0;k<n;k++)for(const i of [k,(n-1)*n+k,k*n,k*n+n-1])if(water[i]&&cost[i]===Infinity){cost[i]=dist(centre(i),home)*P.side;push(i);}
 const done=new Uint8Array(n*n);
 while(heap.length){const i=pop();if(done[i])continue;done[i]=1;const x=i%n,z=Math.floor(i/n);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const a=x+dx,b=z+dz;if(!dx&&!dz||a<0||b<0||a>=n||b>=n)continue;const j=b*n+a;if(!water[j]||done[j]||dx&&dz&&(!water[z*n+a]||!water[b*n+x]))continue;
   const c=cost[i]+cell*(dx&&dz?1.414:1);if(c<cost[j]){cost[j]=c;from[j]=i;push(j);}}}
 const sea:Sea={cell,n,cost,from,centre,at:p=>{const x=Math.floor((p.x+size/2)/cell),z=Math.floor((p.z+size/2)/cell);return x<0||z<0||x>=n||z>=n?-1:z*n+x;}};
 seas.set(g.world,{key,sea});return sea;
}
/** The way in over water that ends at this square, edge first, straightened. */
function seaRoute(sea:Sea,i:number):Point[]{
 const out:Point[]=[];let dx=9,dz=9;for(let k=i,guard=0;k>=0&&guard<4000;k=sea.from[k],guard++){const p=sea.centre(k),f=sea.from[k];if(f<0){out.push(p);break;}const q=sea.centre(f),ax=Math.sign(q.x-p.x),az=Math.sign(q.z-p.z);if(ax!==dx||az!==dz){out.push(p);dx=ax;dz=az;}}
 return out.reverse().slice(-60);
}
/** A wet square of open sea a boat's length or three from this shore. */
function seaBeside(g:Game,sea:Sea,p:Point):number{
 let best=-1;for(let j=0;j<12;j++){const a=j*Math.PI/6;for(const r of [sea.cell*.8,sea.cell*1.5,sea.cell*2.2]){const x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r;if(!wet(g,x,z)||!wet(g,p.x+Math.sin(a)*r*.6,p.z+Math.cos(a)*r*.6))continue;const i=sea.at({x,z});if(i>=0&&sea.cost[i]<Infinity&&(best<0||sea.cost[i]<sea.cost[best]))best=i;}}
 return best;
}
/** Where they would step ashore for this town, and the way there. Inside the walls when water leads past them, otherwise a free shore. */
export function byWater(g:Game,hall:Point,team:number,bearing:number,count:number):Passage|null{
 const sea=openSea(g,bearing),ours=g.state.buildings.filter(b=>b.hp>0&&b.team===team&&!b.plannedCost&&dist(b,hall)<P.reach+60);
 let best:{p:Point;i:number}|null=null,low=Infinity;
 // Towns deep inland are walked to from the nearest shore, however far: rings go outward until one is found.
 for(let r=30;r<=Math.max(P.reach,g.world.size*.6)&&r*P.sailPerWalk<low;r+=r<100?8:r<P.reach?16:24)for(let k=0;k<40;k++){
  const a=(k+(r%16)/16)*Math.PI/20,p={x:hall.x+Math.sin(a)*r,z:hall.z+Math.cos(a)*r};if(!g.withinWorld(p.x,p.z,12)||r*P.sailPerWalk>=low||!g.walkable(p.x,p.z)||ours.some(b=>dist(b,p)<P.clearMetres)||!g.workBoard.connected(g,hall.x,hall.z,p.x,p.z)&&!reachesBeside(g,hall,p))continue;
  const i=seaBeside(g,sea,p);if(i<0)continue;const c=r*P.sailPerWalk+sea.cost[i]*.25;if(c<low){low=c;best={p,i};}
 }
 // Seamen look at a town before they beach: where walls bar the way from the open shore they row on to any water that leads past them.
 const walled=g.state.buildings.some(b=>b.team===team&&b.hp>0&&!b.plannedCost&&WALL_TYPES.has(b.type)&&dist(b,hall)<110);
 const ways=!walled?()=>null:waysTo(g,hall,3,seamen(count),Math.max(120,best?dist(hall,best.p)+30:0)),usual=best&&ways(best.p);
 if(walled&&(!usual||usual.wall||usual.gate)){
  let seconds=(usual?.seconds??1e6)-40;
  for(let r=8;r<=90;r+=3)for(let k=0;k<64;k++){
   const a=k*Math.PI/32,p={x:hall.x+Math.cos(a)*r,z:hall.z+Math.sin(a)*r};if(!g.withinWorld(p.x,p.z,12)||!g.walkable(p.x,p.z)||g.state.buildings.some(b=>b.hp>0&&Math.abs(b.x-p.x)<b.w/2+1.5&&Math.abs(b.z-p.z)<b.d/2+1.5))continue;
   const way=ways(p);if(!way||way.seconds>=seconds)continue;const i=seaBeside(g,sea,p);if(i<0)continue;
   const guards=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.militia&&dist(u,p)<18).length,total=way.seconds+guards*APPROACH_RULES.guardSeconds;if(total<seconds){seconds=total;best={p,i};}
  }
 }
 if(!best)return null;const route=seaRoute(sea,best.i);if(!route.length)return null;
 let metres=dist(route[route.length-1],best.p);for(let k=1;k<route.length;k++)metres+=dist(route[k-1],route[k]);
 return {sea:true,origin:route[0],landing:best.p,route:route.slice(1),metres};
}
/** The hall itself may stand on closed ground: someone at its door will do. */
const doors=new WeakMap<Game,{at:number;hall:string;p:Point|null}>();
function door(g:Game,hall:Point){const key=hall.x+':'+hall.z,old=doors.get(g);if(old&&old.hall===key&&old.at===g.state.time)return old.p;let p:Point|null=null;for(let r=6;r<=18&&!p;r+=3)for(let k=0;k<16&&!p;k++){const a=k*Math.PI/8,x=hall.x+Math.sin(a)*r,z=hall.z+Math.cos(a)*r;if(g.walkable(x,z))p={x,z};}doors.set(g,{at:g.state.time,hall:key,p});return p;}
/** A town shut in on every side is still come at from without: any ground right outside its walls will do. */
const outside=new WeakMap<Game,{at:number;hall:string;l:Point[]}>();
function outerGround(g:Game,hall:Point):Point[]{
 const key=hall.x+':'+hall.z,old=outside.get(g);if(old&&old.hall===key&&old.at===g.state.time)return old.l;const d=door(g,hall),l:Point[]=[];
 for(const r of [36,48,64,84])for(let k=0;k<16&&l.length<6;k++){const a=k*Math.PI/8,p={x:hall.x+Math.sin(a)*r,z:hall.z+Math.cos(a)*r};if(!g.withinWorld(p.x,p.z,8)||!g.walkable(p.x,p.z)||d&&g.workBoard.connected(g,d.x,d.z,p.x,p.z)||l.some(q=>g.workBoard.connected(g,q.x,q.z,p.x,p.z)))continue;l.push(p);}
 outside.set(g,{at:g.state.time,hall:key,l});return l;
}
const reachesBeside=(g:Game,hall:Point,p:Point)=>{const d=door(g,hall);return !!d&&g.workBoard.connected(g,d.x,d.z,p.x,p.z)||shutIn(g,hall)&&outerGround(g,hall).some(q=>g.workBoard.connected(g,q.x,q.z,p.x,p.z));};
/** Walls and nothing else keep them apart: a town cut off by water or cliff is not reached this way. */
const shutIn=(g:Game,hall:Point)=>g.state.buildings.some(b=>b.hp>0&&!b.plannedCost&&WALL_TYPES.has(b.type)&&dist(b,hall)<110);
/** Over the edge of the map on foot, on their own side if the land goes there. */
export function byLand(g:Game,hall:Point,bearing:number):Passage|null{
 const half=g.world.size/2-P.margin,d=door(g,hall);if(!d)return null;let best:Point|null=null,low=Infinity;const home={x:Math.sin(bearing)*half,z:Math.cos(bearing)*half};
 for(let k=-half;k<=half;k+=Math.max(6,g.world.size/160))for(const p of [{x:k,z:-half},{x:k,z:half},{x:-half,z:k},{x:half,z:k}]){
  if(!g.walkable(p.x,p.z)||!reachesBeside(g,hall,p)||g.state.buildings.some(b=>b.hp>0&&dist(b,p)<P.clearMetres))continue;
  const c=dist(p,home)*P.side+dist(p,hall)*.25;if(c<low){low=c;best=p;}
 }
 return best?{sea:false,origin:best,landing:best,route:[],metres:dist(best,hall)}:null;
}
/** The way this band would take: whichever is shorter for people of that side. */
export function passageTo(g:Game,hall:Point&{team:number},bearing:number,count:number,only?:'land'|'sea'):Passage|null{
 if(g.state.walkDirty)g.rebuildWalk();const land=only==='sea'?null:byLand(g,hall,bearing),sea=only==='land'?null:byWater(g,hall,hall.team,bearing,count);
 if(!land||!sea)return land??sea;const size=g.world.size/2,home={x:Math.sin(bearing)*size,z:Math.cos(bearing)*size},cost=(p:Passage)=>p.metres*(p.sea?1/P.sailPerWalk:1)+dist(p.origin,home)*.6;
 return cost(land)<cost(sea)?land:sea;
}
