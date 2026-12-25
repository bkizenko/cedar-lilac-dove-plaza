import type {Game} from './sim';
import type {Building,Unit} from './types';
import {toolArm} from './toolWeapons';
import {unitCombatRole} from './combatDoctrine';

/** How an armed party gets at a town: every way in is weighed by the time it takes, walking, sailing, squeezing through a gap, or hacking through what stands in the way.
 * One reckoning for raiders, rival hosts and the player's own people. */
type Point={x:number;z:number};
export const APPROACH_RULES={/** metres a second on foot and in a boat */walk:4.4,sail:2.6,cell:2,/** a gate that stands open may be shut in their faces */openGateSeconds:25,/** over a ramp or up a ladder that stands */overWallSeconds:8,/** men before a wall are shot at */underWall:1.5,/** at most this many can strike one stretch of wall */hands:6,/** seconds of trouble for every defender beside a landing */guardSeconds:3,maximumCells:60000} as const;
const R=APPROACH_RULES;
export const WALL_TYPES:ReadonlySet<string>=new Set(['palisade','gate','stonewall']);
/** What a wall is made of decides what it fears. */
export const wallMatter=(b:Pick<Building,'type'>)=>b.type==='stonewall'?'stone':'wood';
type Arm='axe'|'pick'|'mallet'|'blade'|'spear'|'tool'|'fist'|'arrow'|'shot'|'cannon'|'horse';
/** Share of a blow that tells. Axes are made for wood, picks for stone; a spear only pricks either. Rams and torches do their own work elsewhere. */
export const WALL_BITE:Record<'wood'|'stone',Record<Arm,number>>={
 wood:{axe:.85,pick:.5,mallet:.35,blade:.3,spear:.13,tool:.12,fist:.02,arrow:.01,shot:.05,cannon:1,horse:.15},
 stone:{axe:.05,pick:.2,mallet:.12,blade:.02,spear:.012,tool:.012,fist:0,arrow:0,shot:.02,cannon:.9,horse:.015},
};
export function wallArm(u:Unit):Arm{
 const role=unitCombatRole(u);if(role==='artillery')return 'cannon';if(role==='gun')return 'shot';if(u.range>=8)return 'arrow';
 if(u.type==='worker'&&!(u.militia&&u.range>1.8)){const k=toolArm(u)?.kind;return !k||k==='hands'?'fist':k==='axe'?'axe':k==='pick'?'pick':k==='mallet'?'mallet':k==='spear'?'spear':'tool';}
 if(role!=='mounted'&&u.raiderBand!==undefined&&u.id%3===0)return 'axe'; // some of every raider band bring axes for whatever is made of wood
 return role==='mounted'?'horse':u.type==='warden'?'axe':role==='blade'?'blade':'spear';
}
export const wallBite=(u:Unit,t:Pick<Building,'type'>)=>WALL_TYPES.has(t.type)?WALL_BITE[wallMatter(t)][wallArm(u)]:1;
/** Seconds this party needs to hack through, with room for only so many at once. */
export function breachSeconds(party:readonly Unit[],wall:Building):number{
 const rate=party.map(u=>u.dmg*wallBite(u,wall)/Math.max(.3,u.rof)).sort((a,b)=>b-a).slice(0,R.hands).reduce((n,r)=>n+r,0);
 return rate>0?wall.hp/rate*R.underWall:1e6;
}
export type Way={seconds:number;/** the first thing to be broken through, if any */wall?:Building;/** passes a gate that stands open now */gate?:Building};
/** Times from the goal outwards to anywhere on foot, breaking what must be broken. Closed ground is never crossed; walls are, at their price. */
export function waysTo(g:Game,goal:Point,team:number,party:readonly Unit[],reach=260):(from:Point)=>Way|null{
 const half=g.world.size/2,x0=Math.max(-half,goal.x-reach),z0=Math.max(-half,goal.z-reach),x1=Math.min(half,goal.x+reach),z1=Math.min(half,goal.z+reach);
 let cell:number=R.cell;while((x1-x0)/cell*((z1-z0)/cell)>R.maximumCells)cell*=1.4;
 const w=Math.ceil((x1-x0)/cell),h=Math.ceil((z1-z0)/cell),n=w*h,cost=new Float64Array(n).fill(Infinity),through=new Int32Array(n).fill(-1),at=(p:Point)=>{const i=Math.floor((p.x-x0)/cell),j=Math.floor((p.z-z0)/cell);return i<0||j<0||i>=w||j>=h?-1:j*w+i;};
 const size=goal as Partial<Building>,room={x:(size.w??0)/2+1.5,z:(size.d??0)/2+1.5};
 const walls=new Map<number,Building>(),breach=new Map<Building,number>();
 for(const b of g.state.buildings){if(!WALL_TYPES.has(b.type)||b.hp<=0||b.plannedCost||!g.isFoe(team,b.team))continue;
  for(let x=b.x-b.w/2;x<=b.x+b.w/2+.01;x+=Math.min(cell,b.w)/2)for(let z=b.z-b.d/2;z<=b.z+b.d/2+.01;z+=Math.min(cell,b.d)/2){const i=at({x,z});if(i>=0&&!(walls.has(i)&&walls.get(i)!.type==='gate'))walls.set(i,b);}}
 const price=(i:number)=>{const b=walls.get(i);if(b){if(b.crossing)return R.overWallSeconds;if(b.type==='gate'&&b.gateOpen)return R.openGateSeconds;let s=breach.get(b);if(s===undefined)breach.set(b,s=breachSeconds(party,b));return s;}return 0;};
 const open=(i:number)=>{const x=x0+(i%w+.5)*cell,z=z0+(Math.floor(i/w)+.5)*cell;if(Math.abs(x-goal.x)<=room.x&&Math.abs(z-goal.z)<=room.z)return true;/* the mark itself is solid */return g.walkable(x,z)||g.walkable(x+cell*.3,z+cell*.3)||g.walkable(x-cell*.3,z-cell*.3);};
 // A small binary heap keeps this quick on large towns.
 const heap:number[]=[],key=cost,push=(i:number)=>{heap.push(i);let k=heap.length-1;while(k){const p=(k-1)>>1;if(key[heap[p]]<=key[heap[k]])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p;}},pop=()=>{const top=heap[0],last=heap.pop()!;if(heap.length){heap[0]=last;let k=0;for(;;){const a=2*k+1,b=a+1;let m=k;if(a<heap.length&&key[heap[a]]<key[heap[m]])m=a;if(b<heap.length&&key[heap[b]]<key[heap[m]])m=b;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m;}}return top;};
 const s=at(goal);if(s<0)return()=>null;cost[s]=0;push(s);const done=new Uint8Array(n);
 while(heap.length){const i=pop();if(done[i])continue;done[i]=1;const ix=i%w,iz=Math.floor(i/w);
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]] as const){const jx=ix+dx,jz=iz+dz;if(jx<0||jz<0||jx>=w||jz>=h)continue;const j=jz*w+jx;if(done[j])continue;
   const wall=walls.get(j);if(!wall&&!open(j))continue;
   // One wall is broken once, however many squares it covers.
   const p=wall&&walls.get(i)!==wall?price(j):0,c=cost[i]+cell/R.walk*1.15+p;if(c<cost[j]){cost[j]=c;through[j]=wall?wall.id:through[i];push(j);}}}
 return from=>{let i=at(from);if(i<0)return null;if(cost[i]===Infinity){let best=-1;for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const j=at({x:from.x+dx*cell,z:from.z+dz*cell});if(j>=0&&(best<0||cost[j]<cost[best]))best=j;}i=best;}if(i<0||cost[i]===Infinity)return null;
  const id=through[i],b=id<0?undefined:g.state.buildings.find(b=>b.id===id),isOpen=b?.type==='gate'&&!!b.gateOpen;return{seconds:cost[i],...(b&&!b.crossing?isOpen?{gate:b}:{wall:b}:{})};};
}
