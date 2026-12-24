/** A whole wall from one drag: a line, a box or a circle of palisade or stone, with its gates. The line goes round what stands in its way, water and cliffs close it
 *  where they already do, and it joins walls and gates that stand on it (wallRing.ts, the same code the towns of Auto and the rivals use).
 *  Every section is laid through the ordinary placement path: paid if the goods are in store, a plan that waits for them if not. */
import type {Game} from './sim';
import type {Building,Cost} from './types';
import {BUILDINGS} from './constants';
import {buildingCost} from './construction';
import {queueConstruction} from './constructionQueue';
import {reviewSitePreparations} from './sitePreparation';
import {isDependent} from './settlement';
import {hasTaskCommitment} from './workCommitments';
import {joinedConstructionLine} from './linearConstruction';
import {RING_CELL,centroid,pickGates,ringCells,type P} from './mind/ring';
import {WALL_TYPES,bendRound,cellKey,gateTraffic,insideLoop,naturalBarrier,type LoopCell} from './wallRing';
export type WallShape='line'|'box'|'circle';
export type DrawnWallType='palisade'|'stonewall';
export const DRAWN_WALL={/** longest side or diameter */maximumMetres:200,minimumMetres:12,maximumGates:8,gateSteps:4,/** hands called to one wall, however long */maximumCrew:8} as const;
export const isDrawnWall=(t:unknown):t is DrawnWallType=>t==='palisade'||t==='stonewall';
/** `have`: a wall or gate of ours already stands (or is laid out) there. `gap`: nothing can stand there, and `issue` says why. */
export type DrawnCell={x:number;z:number;k:'w'|'g'|'n'|'have'|'gap';issue?:string};
export type DrawnWall={type:DrawnWallType;shape:WallShape;cells:DrawnCell[];sections:number;gates:number;natural:number;joined:number;gaps:number;metres:number;cost:Cost;/** why nothing can be laid */issue:string|null;/** one short line about what could not be laid */note:string};
/** Verdicts per cell, kept for the length of one drag. */
export type WallVerdicts=Map<string,string|null>;
const clamp=(n:number,m:number)=>Math.max(-m,Math.min(m,n));
/** Section centres of the drawn outline: a box from corner to corner, a circle from its middle outward. */
export function drawnOutline(shape:'box'|'circle',a:P,b:P):P[]{
 const M=DRAWN_WALL.maximumMetres;
 if(![a.x,a.z,b.x,b.z].every(Number.isFinite))return[];
 if(shape==='circle'){const r=Math.min(M/2,Math.hypot(b.x-a.x,b.z-a.z));return r*2<DRAWN_WALL.minimumMetres?[]:ringCells([a],r);}
 const x=a.x+clamp(b.x-a.x,M),z=a.z+clamp(b.z-a.z,M);
 if(Math.min(Math.abs(x-a.x),Math.abs(z-a.z))<DRAWN_WALL.minimumMetres)return[];
 // straight sides on the section grid, once round
 const C=RING_CELL,q=(n:number)=>Math.round(n/C)*C,x0=q(Math.min(a.x,x)),x1=q(Math.max(a.x,x)),z0=q(Math.min(a.z,z)),z1=q(Math.max(a.z,z)),out:P[]=[];
 for(let i=x0;i<x1;i+=C)out.push({x:i,z:z0});for(let j=z0;j<z1;j+=C)out.push({x:x1,z:j});for(let i=x1;i>x0;i-=C)out.push({x:i,z:z1});for(let j=z1;j>z0;j-=C)out.push({x:x0,z:j});
 return out;
}
const words=(issue:string)=>/water|wet|shore/i.test(issue)?'water':/steep|cliff|rock/i.test(issue)?'steep ground':/Explore/i.test(issue)?'unexplored ground':/close|building|occupied/i.test(issue)?'buildings':/tree|clear|stump|outcrop|stone/i.test(issue)?'trees or rocks':issue.toLowerCase().slice(0,40);
/** Plan the wall. Pure read. */
export function planDrawnWall(g:Game,type:DrawnWallType,shape:WallShape,a:P,b:P,wanted:number,team=0,seen:WallVerdicts=new Map()):DrawnWall{
 const loop=shape!=='line',plan:DrawnWall={type,shape,cells:[],sections:0,gates:0,natural:0,joined:0,gaps:0,metres:0,cost:{},issue:null,note:''};
 const ask=(t:string,x:number,z:number)=>{const k=`${t}:${x},${z}`;let v=seen.get(k);if(v===undefined)seen.set(k,v=g.placementIssue(t as DrawnWallType,x,z,team));return v;};
 const shut=(x:number,z:number)=>{const k=`n:${x},${z}`;let v=seen.get(k);if(v===undefined)seen.set(k,v=naturalBarrier(g,x,z)?'n':null);return v==='n';};
 const outline=loop?drawnOutline(shape,a,b):joinedConstructionLine(g.state.buildings,type,a,b,team);
 if(loop&&outline.length<12){plan.issue='Drag it larger';return plan;}
 const ours=new Map<string,Building>();for(const o of g.state.buildings)if(o.team===team&&o.hp>0&&WALL_TYPES.has(o.type))ours.set(cellKey(o.x,o.z),o);
 let cells:LoopCell[]=outline.map(p=>({x:p.x,z:p.z,k:loop&&shut(p.x,p.z)?'n':'w'}));
 const fine=(c:LoopCell)=>c.k==='n'||ours.has(cellKey(c.x,c.z))||ask(type,c.x,c.z)===null;
 if(loop){
  // go round what stands in the way, as long as what was inside stays inside; what cannot be passed stays open and is named
  const held=g.state.buildings.filter(o=>o.team===team&&o.hp>0&&!WALL_TYPES.has(o.type)&&insideLoop(cells,o.x,o.z)),given=new Set<string>();
  const judge=(x:number,z:number)=>shut(x,z)?'n' as const:ask(type,x,z)===null?'w' as const:null;
  for(let turn=0;turn<16;turn++){
   const n=cells.length,ok=cells.map(c=>fine(c)||given.has(cellKey(c.x,c.z))),start=ok.findIndex((v,i)=>v&&!ok[(i+1)%n]);if(start<0)break;
   let len=1;while(len<n-2&&!ok[(start+1+len)%n])len++;
   const round=bendRound(g,team,cells,start,len,held,judge);
   if(round&&round.next.length<=n+Math.max(6,len*2))cells=round.next;else for(let i=0;i<len;i++){const c=cells[(start+1+i)%n];given.add(cellKey(c.x,c.z));}
  }
 }
 let blocked=false;
 for(const c of cells){
  const own=ours.get(cellKey(c.x,c.z)),issue=c.k==='n'||own?null:ask(type,c.x,c.z);
  if(!loop&&issue)blocked=true; // a line stops at the first thing in its way
  plan.cells.push(own?{x:c.x,z:c.z,k:'have'}:c.k==='n'?{x:c.x,z:c.z,k:'n'}:issue||blocked?{x:c.x,z:c.z,k:'gap',issue:issue??'Beyond what stands in the way'}:{x:c.x,z:c.z,k:'w'});
 }
 const n=plan.cells.length,at=(i:number)=>loop?plan.cells[(i+n)%n]:plan.cells[i];
 const standing=plan.cells.filter(c=>c.k==='have'&&ours.get(cellKey(c.x,c.z))!.type==='gate').length,need=Math.min(DRAWN_WALL.maximumGates,Math.max(loop?1:0,Math.floor(wanted)))-standing;
 if(need>0){
  const solid=(c?:DrawnCell)=>c?.k==='w'||c?.k==='have',straight=(i:number)=>{const p=at(i-1),q=at(i+1);return solid(p)&&solid(q)&&(p.x===q.x||p.z===q.z);};
  const middle=centroid(plan.cells),use=gateTraffic(g,team,plan.cells,middle),hall=g.state.buildings.filter(o=>o.team===team&&o.hp>0&&o.type==='townhall').sort((p,q)=>Math.hypot(p.x-middle.x,p.z-middle.z)-Math.hypot(q.x-middle.x,q.z-middle.z))[0];
  // with nothing else to go by, a gate looks toward the hall
  const wish=plan.cells.map((c,i)=>use[i]+(hall&&!insideLoop(plan.cells,hall.x,hall.z)?1/(1+Math.hypot(c.x-hall.x,c.z-hall.z)):0));
  const room=(strict:boolean)=>plan.cells.map((c,i)=>c.k==='w'&&(!strict||straight(i))&&ask('gate',c.x,c.z)===null);
  let picked=pickGates(wish,room(true),need,Math.max(DRAWN_WALL.gateSteps,Math.floor(n/(need+1))));
  if(picked.length<need)picked=pickGates(wish,room(true),need,DRAWN_WALL.gateSteps);
  if(!picked.length)picked=pickGates(wish,room(false),1,1);
  for(const i of picked)plan.cells[i].k='g';
 }
 for(const c of plan.cells){if(c.k==='w')plan.sections++;else if(c.k==='g')plan.gates++;else if(c.k==='n')plan.natural++;else if(c.k==='have')plan.joined++;else plan.gaps++;}
 plan.metres=(plan.sections+plan.gates)*RING_CELL;
 for(const [t,k] of [[type,plan.sections],['gate',plan.gates]] as const)if(k)for(const [res,v] of Object.entries(buildingCost(t,g,team)))if(v)plan.cost[res as keyof Cost]=(plan.cost[res as keyof Cost]??0)+v*k;
 const why=plan.cells.find(c=>c.k==='gap')?.issue;
 if(!plan.sections&&!plan.gates)plan.issue=why??(plan.joined?'A wall already stands here':'Nothing can be built here');
 else if(loop&&!plan.gates&&!standing)plan.issue='No room for a gate: draw it on more open ground';
 plan.note=[plan.natural?`water or cliffs close ${plan.natural*RING_CELL} m`:'',plan.gaps?`${plan.gaps} left open: ${words(why??'')}`:'',plan.gates+standing<wanted?`room for ${plan.gates+standing} gate${plan.gates+standing===1?'':'s'}`:''].filter(Boolean).join(' · ');
 if(plan.note)plan.note=plan.note[0].toUpperCase()+plan.note.slice(1);
 return plan;
}
const costText=(c:Cost)=>Object.entries(c).filter(([,v])=>(v??0)>0).map(([k,v])=>`${v} ${k==='wood'?'logs':k}`).join(' · ');
/** "38 sections · 2 gates · 160 m · 300 logs". */
export const drawnWallText=(p:DrawnWall)=>[`${p.sections} section${p.sections===1?'':'s'}`,p.gates?`${p.gates} gate${p.gates===1?'':'s'}`:'',`${p.metres} m`,costText(p.cost)].filter(Boolean).join(' · ');
/** One gang works its way round the wall while everybody else stays at their work. */
function crewFor(g:Game,sites:Building[]){
 const middle=centroid(sites),hands=g.state.units.filter(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!u.prisoner&&!u.militia&&!isDependent(g,u)),
  free=hands.filter(u=>!u.jobLock&&!u.constructionQueue&&u.buildOrder===undefined&&!u.resting&&!u.emergency&&!u.recalled&&['idle','hold','gather','return'].includes(u.order)&&!hasTaskCommitment(u)),
  far=(u:(typeof hands)[number])=>Math.hypot(u.x-middle.x,u.z-middle.z)+(u.order==='idle'||u.order==='hold'?0:70),
  crew=free.sort((a,b)=>far(a)-far(b)||a.id-b.id).slice(0,Math.max(2,Math.min(DRAWN_WALL.maximumCrew,Math.floor(hands.length/5))));
 if(crew.length)sites.forEach((b,i)=>queueConstruction(g,b,[...new Set([crew[(i*2)%crew.length],crew[(i*2+1)%crew.length]])]));
 if(sites.some(b=>b.sitePreparation))reviewSitePreparations(g,true);
}
/** Lay every foundation at once, the gates first. `each` is told of every site as it is laid (the undo reads the stores there). */
export function layDrawnWall(g:Game,plan:DrawnWall,team=0,each?:(b:Building)=>void):{laid:Building[];reason:string}{
 if(plan.issue)return{laid:[],reason:plan.issue};
 const n=plan.cells.length,first=Math.max(0,plan.cells.findIndex(c=>c.k==='g')),laid:Building[]=[],round=Array.from({length:n},(_,i)=>(first+i)%n);
 const sfx=g.onSfx,said=g.state.banner,saidFor=g.state.bannerT;g.onSfx=()=>{};let stop='',refused=0;
 try{
  for(const kind of ['g','w'] as const)for(const i of round){
   const c=plan.cells[i];if(c.k!==kind||stop)continue;
   const before=g.state.buildings.length;
   if(!g.placeBuilding(kind==='g'?'gate':plan.type,c.x,c.z,team,undefined,undefined,false,0,undefined,true)||g.state.buildings.length===before){if(/^Authority|capacity/.test(g.state.banner??''))stop=g.state.banner!;else refused++;continue;}
   const b=g.state.buildings[before];
   if(kind==='g'){const p=plan.cells[(i+n-1)%n],q=plan.cells[(i+1)%n],open=plan.shape==='line'&&(i===0||i===n-1),u=open?plan.cells[i===0?1:n-2]??c:p,v=open?c:q;b.gateFacing=Math.abs(u.x-v.x)>=Math.abs(u.z-v.z)?'north':'east';}
   laid.push(b);each?.(b);
  }
 }finally{g.onSfx=sfx;g.state.banner=said;g.state.bannerT=saidFor;}
 if(team===0&&laid.length)crewFor(g,laid);
 if(laid.length)g.onSfx('place');
 const gates=laid.filter(b=>b.type==='gate').length,waiting=laid.filter(b=>b.plannedCost).length;
 return{laid,reason:stop||(laid.length?`${BUILDINGS[plan.type].name} laid out: ${laid.length-gates} sections, ${gates} gate${gates===1?'':'s'}${waiting?` · ${waiting} wait for goods`:''}${refused?` · ${refused} could not be laid`:''}${plan.note?` · ${plan.note}`:''}`:'Nothing could be laid there')};
}
