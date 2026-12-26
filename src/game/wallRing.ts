/** One wall line for everybody: the towns of Auto and the rivals (mind/runtime.ts) and the wall a player draws (drawnWall.ts) go round obstacles, count water and
 *  cliffs as closed and choose their gates by the same code. Cells are 4 m sections joined edge to edge. */
import type {Game} from './sim';
import {plotArea} from './plots';
import {RING_CELL,insideHull,type P} from './mind/ring';
export type LoopCell={x:number;z:number;/** wall, gate, or closed by nature */k:'w'|'g'|'n'};
export const WALL_TYPES=new Set<string>(['palisade','stonewall','gate']);
export const cellKey=(x:number,z:number)=>`${Math.round(x/RING_CELL)},${Math.round(z/RING_CELL)}`;
/** Ground nature already closes: nobody can walk anywhere on the cell, because of deep water or a cliff. Ground that is merely too wet or rough to build on is NOT
 * closed (raiders would wade in): the line is bent off it instead. Read from the land itself, so houses and walls never count as nature. */
export function naturalBarrier(g:Game,x:number,z:number):boolean{
 const cell=g.world.size/g.walkW,half=g.world.size/2;
 const shut=(px:number,pz:number)=>{
  if(!g.withinWorld(px,pz,1.5))return true;
  if(g.height(px,pz)<g.waterAt(px,pz)+.1)return true;
  const cx=-half+(Math.floor((px+half)/cell)+.5)*cell,cz=-half+(Math.floor((pz+half)/cell)+.5)*cell,h=g.height(cx,cz);
  return Math.abs(h-g.height(cx+cell,cz))>2.45||Math.abs(h-g.height(cx,cz+cell))>2.45;
 };
 for(const dx of [-1.9,0,1.9])for(const dz of [-1.9,0,1.9])if(!shut(x+dx,z+dz))return false;
 return true;
}
/** Is the point inside the loop of cell centres? (ray casting) */
export const insideLoop=(cells:readonly P[],x:number,z:number)=>{let hit=false;for(let i=0,j=cells.length-1;i<cells.length;j=i++){const p=cells[i],q=cells[j];if((p.z>z)!==(q.z>z)&&x<(q.x-p.x)*(z-p.z)/(q.z-p.z)+p.x)hit=!hit;}return hit;};
/** Bend a blocked stretch by the shortest way: when its two ends are hemmed in themselves, letting go of a few sections either side can save a long detour. */
/** What a free cell could carry, asked of the ground once: many ways round are tried over the same cells. Good only while nothing is built. */
export function groundJudge(g:Game,team:number){
 const seen=new Map<string,'w'|'n'|null>();
 return (x:number,z:number)=>{const id=x+','+z;let v=seen.get(id);if(v===undefined)seen.set(id,v=naturalBarrier(g,x,z)?'n':g.placementIssue('palisade',x,z,team)===null?'w':null);return v;};
}
export function bendRound(g:Game,team:number,cells:LoopCell[],start:number,len:number,held:readonly P[]=[],/** what a free cell could carry; the default asks the ground for a palisade */judge?:(x:number,z:number)=>'w'|'n'|null){
 judge??=groundJudge(g,team);
 const n=cells.length;let best:{next:LoopCell[];len:number}|null=null,cost=Infinity;
 for(let slack=0;slack<=5&&len+2*slack<=n-6;slack++){const next=bend(g,team,cells,(start-slack+n)%n,len+2*slack,held,judge);
  // a gate let go is a gate walled up: only when no bend keeps it
  if(next){const lost=Array.from({length:2*slack},(_,i)=>cells[(start-slack+1+(i<slack?i:i+len)+n)%n]).filter(c=>c.k==='g').length,shut=next.filter((c,k)=>c.k==='g'&&!throughway(g,next,k,'line')).length/* on a corner it opens on to the wall itself: worse than none */,c=next.length+lost*1000+shut*2000;if(c<cost){cost=c;best={next,len:len+2*slack};}}
  if(cost<=n+2)break;}
 return best;
}
/** Bend one blocked stretch of the line round what stands in its way: the shortest edge-joined run of free cells from the last good cell before it to the first good
 * cell after it, outward first (the town keeps its room), inward if the way out is shut. Null when there is no such run. */
function bend(g:Game,team:number,cells:LoopCell[],start:number,len:number,held:readonly P[],judge?:(x:number,z:number)=>'w'|'n'|null):LoopCell[]|null{
 const n=cells.length,C=RING_CELL,key=(x:number,z:number)=>`${x},${z}`,a=cells[start],b=cells[(start+1+len)%n],kept=new Set(Array.from({length:n-len},(_,i)=>{const c=cells[(start+1+len+i)%n];return key(c.x,c.z);}));
 const standing=new Set(g.state.buildings.filter(o=>o.team===team&&o.hp>0&&WALL_TYPES.has(o.type)).map(o=>key(Math.round(o.x/C)*C,Math.round(o.z/C)*C)));
 const inside=(x:number,z:number)=>insideLoop(cells,x,z),reach=C*14;
 // what the wall is for must still be inside
 for(const inward of [false,true]){
  const free=new Map<string,'w'|'n'|null>(),kind=(x:number,z:number)=>{const id=key(x,z);let v=free.get(id);if(v===undefined){v=kept.has(id)||(!inward&&inside(x,z))?null:standing.has(id)?'w':judge?judge(x,z):naturalBarrier(g,x,z)?'n':g.placementIssue('palisade',x,z,team)===null?'w':null;free.set(id,v);}return v;};
  const prev=new Map<string,string|null>([[key(a.x,a.z),null]]),queue:P[]=[{x:a.x,z:a.z}];let found=false;
  for(let q=0;q<queue.length&&!found;q++){
   const p=queue[q];
   for(const [dx,dz] of [[C,0],[-C,0],[0,C],[0,-C]]){
    const x=p.x+dx,z=p.z+dz,id=key(x,z);if(prev.has(id))continue;
    if(x===b.x&&z===b.z){prev.set(id,key(p.x,p.z));found=true;break;}
    if(Math.abs(x-a.x)>reach||Math.abs(z-a.z)>reach||!kind(x,z))continue;
    prev.set(id,key(p.x,p.z));queue.push({x,z});
   }
  }
  if(!found)continue;
  const path:LoopCell[]=[];
  for(let id=prev.get(key(b.x,b.z))!;id&&id!==key(a.x,a.z);id=prev.get(id)!){const [x,z]=id.split(',').map(Number);path.unshift({x,z,k:free.get(id)==='n'?'n':'w'});}
  if(!path.length)continue;
  const out=[];for(let i=0;i<n-len;i++)out.push(cells[(start+1+len+i)%n]); // from b round to a
  const loop=[...out,...path];if(held.every(p=>insideLoop(loop,p.x,p.z)))return loop;
 }
 return null;
}
/** How much each cell of a line is crossed: worn trails over it, and the bearing of the fields and workplaces outside it, spread to its neighbours. */
export function gateTraffic(g:Game,team:number,loop:readonly P[],c:P,o:{hull?:readonly P[];reach?:number}={}):number[]{
 const n=loop.length,traffic=new Array<number>(n).fill(0),{hull,reach=160}=o;
 for(const t of g.state.trails||[]){if(t.x===undefined||t.z===undefined||Math.hypot(t.x-c.x,t.z-c.z)>reach)continue;
  for(let k=0;k<n;k++)if(Math.abs(loop[k].x-t.x)<4&&Math.abs(loop[k].z-t.z)<4)traffic[k]+=t.wear;}
 const bearing=(p:P)=>Math.atan2(p.z-c.z,p.x-c.x),angles=loop.map(bearing);
 for(const b of g.state.buildings.filter(b=>b.team===team&&b.hp>0)){
  if(WALL_TYPES.has(b.type)||(hull?insideHull(hull,b):insideLoop(loop,b.x,b.z)))continue;
  const a=bearing(b);let best=0,bd=Infinity;
  for(let k=0;k<n;k++){let d=Math.abs(angles[k]-a);if(d>Math.PI)d=2*Math.PI-d;if(d<bd){bd=d;best=k;}}
  traffic[best]+=b.type==='farm'?2*plotArea(b):2;
 }
 // the same use spread to the two neighbours, so a gate sits in the middle of a busy stretch rather than at its edge
 return traffic.map((v,k)=>v+.5*(traffic[(k+1)%n]+traffic[(k+n-1)%n]));
}
/** Can people walk through a gate on cell k? Only where the line runs straight past it (a gate on a corner has wall behind it) and there is ground to walk on both sides. */
export function throughway(g:Game,cells:readonly P[],k:number,/** 'line': only ask that the line is straight */ask:'line'|'ground'='ground'):boolean{
 const n=cells.length,a=cells[(k+n-1)%n],b=cells[k],c=cells[(k+1)%n],alongX=a.z===b.z&&c.z===b.z,alongZ=a.x===b.x&&c.x===b.x;if(!alongX&&!alongZ)return false;if(ask==='line')return true;
 const [dx,dz]=alongX?[0,1]:[1,0];
 for(const side of [-1,1]){const x=b.x+dx*side*RING_CELL,z=b.z+dz*side*RING_CELL;if(cells.some(o=>o!==b&&Math.abs(o.x-x)<1&&Math.abs(o.z-z)<1)||!g.walkable(b.x+dx*side*3,b.z+dz*side*3)||!g.walkable(x,z)||!g.walkable(b.x+dx*side*6,b.z+dz*side*6))return false;}
 return true;
}
/** A town whose wall has shut its own people out, or in, opens it: the stretch between the hall and those cut off comes down and is marked for a gate. Null when nobody is cut off or no
 *  stretch would help. Without this a village with bread on both sides of its wall starves. */
export function openWay(g:Game,team:number,cells:LoopCell[],hall:P):number|null{
 const door=[3,5,7,9].flatMap(r=>Array.from({length:12},(_,i)=>({x:hall.x+Math.cos(i*Math.PI/6)*r,z:hall.z+Math.sin(i*Math.PI/6)*r}))).find(p=>g.walkable(p.x,p.z)&&insideLoop(cells,p.x,p.z));if(!door)return null;
 const joined=(x:number,z:number,p:P=door)=>g.workBoard.connected(g,p.x,p.z,x,z);
 const away=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&g.walkable(u.x,u.z)&&Math.hypot(u.x-hall.x,u.z-hall.z)<160&&!insideLoop(cells,u.x,u.z)&&!joined(u.x,u.z));
 if(away.length<2)return null;
 let best=-1,most=0;
 for(let k=0;k<cells.length;k++){
  if(cells[k].k==='n'||!throughway(g,cells,k))continue;
  const b=g.state.buildings.find(b=>b.team===team&&b.hp>0&&WALL_TYPES.has(b.type)&&cellKey(b.x,b.z)===cellKey(cells[k].x,cells[k].z));if(!b||b.type==='gate')continue;
  const alongX=cells[(k+1)%cells.length].z===cells[k].z,[dx,dz]=alongX?[0,4]:[4,0],p={x:b.x+dx,z:b.z+dz},q={x:b.x-dx,z:b.z-dz},inP=joined(p.x,p.z),inQ=joined(q.x,q.z);if(inP===inQ)continue;
  const out=inP?q:p,helped=away.filter(u=>joined(u.x,u.z,out)).length;if(helped>most){most=helped;best=k;}
 }
 if(best<0)return null;
 const b=g.state.buildings.find(b=>b.team===team&&b.hp>0&&WALL_TYPES.has(b.type)&&cellKey(b.x,b.z)===cellKey(cells[best].x,cells[best].z))!;
 b.hp=0;b.dismantled=true;cells[best].k='g';g.state.walkDirty=true;g.workBoard.reset();return most;
}
