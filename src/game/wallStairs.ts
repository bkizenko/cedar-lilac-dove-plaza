/** How one gets onto a wall and off it: flights of steps against its inner face, every few pieces, and the walk along the top between them. Nobody appears up there.
 *  Where the steps stand follows from the wall itself, the same for every people, so that what is drawn and what is climbed are one thing. */
import type {Game} from './sim';
import type {Building} from './types';
import {inward} from './wallTop';
export const STAIRS={/** a flight to so many pieces */every:4,/** metres along the wall from the piece's middle: first step, last step */from:-3.3,to:.75,/** middle of the flight, inward of the wall's middle */out:1.32,/** where one stands before the first step */foot:2.75,wide:1,steps:11} as const;
const TOPS=new Set(['palisade','stonewall','gate']);
export type Net={at:number;n:number;by:Map<number,Building>;beside:Map<number,number[]>;stairs:Set<number>;/** next piece on the way to the nearest flight, and how many pieces off it is */to:Map<number,{next:number;d:number;stair:number}>};
const nets=new WeakMap<Game,Net>();
export function wallNet(g:Game):Net{
 const old=nets.get(g),now=g.state.time;if(old&&now>=old.at&&now-old.at<1.5&&old.n===g.state.buildings.length)return old;
 const by=new Map<number,Building>(),cell=new Map<string,Building>(),key=(t:number,x:number,z:number)=>t+':'+Math.round(x/2)+':'+Math.round(z/2);
 for(const b of g.state.buildings)if(b.hp>0&&TOPS.has(b.type)&&g.finished(b)){by.set(b.id,b);cell.set(key(b.team,b.x,b.z),b);}
 const beside=new Map<number,number[]>(),near=(b:Building,dx:number,dz:number)=>cell.get(key(b.team,b.x+dx,b.z+dz));
 for(const b of by.values())beside.set(b.id,[[4,0],[-4,0],[0,4],[0,-4]].map(([x,z])=>near(b,x,z)?.id).filter((n):n is number=>n!==undefined));
 const good=(b:Building)=>{if(b.type==='gate')return false;const i=inward(g,b),s={x:i.z,z:i.x},l=near(b,s.x*4,s.z*4),r=near(b,-s.x*4,-s.z*4);if(!l||!r||l.type==='gate'||r.type==='gate')return false;const p=footOf(b,i);return g.walkable(p.x,p.z);};
 const stairs=new Set<number>(),seen=new Set<number>(),to:Net['to']=new Map();
 for(const b of by.values()){if(seen.has(b.id))continue;const run:Building[]=[],q=[b.id];seen.add(b.id);while(q.length){const id=q.pop()!;run.push(by.get(id)!);for(const n of beside.get(id)!)if(!seen.has(n)){seen.add(n);q.push(n);}}
  const can=run.filter(good),pick=can.filter(o=>Math.abs(Math.round((inward(g,o).x?o.z:o.x)/4))%STAIRS.every===0);
  for(const o of pick.length?pick:can.slice(0,1))stairs.add(o.id);}
 let edge=[...stairs];for(const id of edge)to.set(id,{next:id,d:0,stair:id});while(edge.length){const more:number[]=[];for(const id of edge)for(const n of beside.get(id)!)if(!to.has(n)){to.set(n,{next:id,d:to.get(id)!.d+1,stair:to.get(id)!.stair});more.push(n);}edge=more;}
 const net={at:now,n:g.state.buildings.length,by,beside,stairs,to};nets.set(g,net);return net;
}
type P={x:number;z:number};
/** A point of the piece: `along` it, `k` inward. */
export const spotOf=(b:Building,i:P,along:number,k:number):P=>({x:b.x+i.x*k+Math.abs(i.z)*along,z:b.z+i.z*k+Math.abs(i.x)*along});
export const footOf=(b:Building,i:P):P=>spotOf(b,i,STAIRS.from,STAIRS.foot);
/** From the flight's piece to another, piece by piece along the top; null when they do not hang together. */
export function alongTop(g:Game,from:number,goal:number):number[]|null{
 if(from===goal)return[];const n=wallNet(g),was=new Map<number,number>([[from,from]]);let edge=[from];while(edge.length){const more:number[]=[];for(const id of edge)for(const o of n.beside.get(id)??[])if(!was.has(o)){was.set(o,id);if(o===goal){const out=[goal];let at=id;while(at!==from){out.unshift(at);at=was.get(at)!;}return out;}more.push(o);}edge=more;}return null;
}
/** The flight from which this piece is reached soonest. */
export const stairFor=(g:Game,piece:number)=>{const n=wallNet(g),t=n.to.get(piece);return t&&n.by.get(t.stair);};
/** Where someone is on the flight, 0 the ground to 1 the top; then the step over onto the walk. */
export function onFlight(g:Game,b:Building,i:P,k:number,top:number):P&{y:number}{
 const S=STAIRS;if(k<=.08){const a=footOf(b,i),c=spotOf(b,i,S.from,S.out),t=k/.08,x=a.x+(c.x-a.x)*t,z=a.z+(c.z-a.z)*t;return{x,z,y:g.travelHeight(x,z)};}
 if(k<.88){const t=(k-.08)/.8,p=spotOf(b,i,S.from+(S.to-S.from)*t,S.out),y=b.y+(top-b.y)*Math.ceil(t*S.steps)/S.steps;return{...p,y};}
 const t=(k-.88)/.12,p=spotOf(b,i,S.to+.25*t,S.out*(1-t)+.2*t);return{...p,y:top+Math.sin(t*Math.PI)*.42};
}
/** What a shot along a line would strike before it gets there: a wall, or a house. Heights in metres above the sea. */
export const SHOT={wall:3.6,stakes:2.6,house:4.2,step:1.1} as const;
type Solid={at:number;n:number;cells:Map<number,Building>};
const solids=new WeakMap<Game,Solid>();const cellKey=(x:number,z:number)=>(Math.floor(x/2)+4096)*8192+Math.floor(z/2)+4096;
function solidOf(g:Game):Solid{
 const old=solids.get(g),now=g.state.time;if(old&&now>=old.at&&now-old.at<.7&&old.n===g.state.buildings.length)return old;const cells=new Map<number,Building>();
 for(const b of g.state.buildings){if(b.hp<=0||!g.solidBuilding(b)||!g.finished(b))continue;const wall=TOPS.has(b.type),i=wall?inward(g,b):null,w=wall?(i!.x?.7:2):b.w*.42,d=wall?(i!.x?2:.7):b.d*.42;for(let x=b.x-w;x<=b.x+w+.01;x+=Math.min(1.9,2*w))for(let z=b.z-d;z<=b.z+d+.01;z+=Math.min(1.9,2*d))cells.set(cellKey(x,z),b);}
 const s={at:now,n:g.state.buildings.length,cells};solids.set(g,s);return s;
}
export const highOf=(b:Building)=>b.y+(b.type==='palisade'?SHOT.stakes:TOPS.has(b.type)?SHOT.wall:SHOT.house);
/** The solid thing at a point in the air, if any. */
export function solidAt(g:Game,x:number,y:number,z:number):Building|undefined{const s=solidOf(g);if(!s.cells.size)return;const b=s.cells.get(cellKey(x,z));return b&&y<highOf(b)&&b.hp>0?b:undefined;}
const told=new WeakMap<Game,{at:number;m:Map<string,Building|null>}>();
/** Is there something solid between these two that a straight shot cannot pass? Those on a wall see over its own edge. */
export function shotStopped(g:Game,a:{x:number;y:number;z:number;wallStand?:unknown},t:{x:number;y:number;z:number;wallStand?:unknown}):Building|null{
 const s=solidOf(g);if(!s.cells.size)return null;const now=g.state.time;let c=told.get(g);if(!c||now<c.at||now-c.at>.4)told.set(g,c={at:now,m:new Map()});
 const key=(a.wallStand?'t':'')+Math.round(a.x)+','+Math.round(a.z)+'>'+(t.wallStand?'t':'')+Math.round(t.x)+','+Math.round(t.z),was=c.m.get(key);if(was!==undefined)return was;
 const dx=t.x-a.x,dz=t.z-a.z,d=Math.hypot(dx,dz)||.01,y0=a.y+1.45,y1=t.y+1.35,free0=a.wallStand?2.8:.9,free1=t.wallStand?2.8:.7;let hit:Building|null=null;
 for(let q=free0;q<d-free1;q+=SHOT.step){const k=q/d,b=s.cells.get(cellKey(a.x+dx*k,a.z+dz*k));if(b&&b.hp>0&&y0+(y1-y0)*k<highOf(b)){hit=b;break;}}
 c.m.set(key,hit);return hit;
}
