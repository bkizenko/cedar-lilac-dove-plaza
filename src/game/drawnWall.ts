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
import {wallPieces} from './wallCurve';
import {fortPieces,fortStyle,layFortPiece} from './fortStyle';
import {WALL_TYPES,bendRound,cellKey,gateTraffic,insideLoop,naturalBarrier,type LoopCell} from './wallRing';
export type WallShape='line'|'box'|'circle'|'around';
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
/** A line that meets a field, a house or water on its way goes round it by the shortest way, if there is one that is not absurdly long. */
function lineRound(cells:LoopCell[],fine:(c:LoopCell)=>boolean,free:(x:number,z:number)=>boolean):LoopCell[]{
 let out=cells;const C=RING_CELL;
 for(let turn=0;turn<6;turn++){
  const ok=out.map(fine),i=ok.findIndex((v,k)=>v&&k+1<out.length&&!ok[k+1]);if(i<0)break;let j=i+1;while(j<out.length&&!ok[j])j++;if(j>=out.length)break;
  const a=out[i],b=out[j],id=(x:number,z:number)=>`${Math.round((x-a.x)/C)},${Math.round((z-a.z)/C)}`,kept=new Set(out.filter((_,k)=>k<i||k>j).map(c=>id(c.x,c.z))),most=(j-i)*4+16,from=new Map<string,P|null>([[id(a.x,a.z),null]]),queue:{p:P;d:number}[]=[{p:a,d:0}],goal=id(b.x,b.z);let found=false;
  for(let q=0;q<queue.length&&!found;q++){const {p,d}=queue[q];if(d>=most)break;for(const [x,z] of [[p.x+C,p.z],[p.x-C,p.z],[p.x,p.z+C],[p.x,p.z-C]]){const k=id(x,z);if(from.has(k)||kept.has(k))continue;if(k===goal){from.set(k,p);found=true;break;}if(!free(x,z))continue;from.set(k,p);queue.push({p:{x,z},d:d+1});}}
  if(!found)break;const way:LoopCell[]=[];for(let p=from.get(goal);p&&p!==a;p=from.get(id(p.x,p.z)))way.unshift({x:p.x,z:p.z,k:'w'});
  if(!way.length)break;out=[...out.slice(0,i+1),...way,...out.slice(j)];
 }
 return out;
}
/** Four sides, one gate in the middle of each: north, east, south and west. Fewer gates go to the busiest of these sides, more to the busiest places left. */
function ringGates(g:Game,team:number,cells:readonly DrawnCell[],good:boolean[],any:boolean[],need:number):number[]{
 const n=cells.length,middle=centroid(cells),use=gateTraffic(g,team,cells,middle),picked:number[]=[],x=cells.map(c=>c.x),z=cells.map(c=>c.z),mx=(Math.min(...x)+Math.max(...x))/2,mz=(Math.min(...z)+Math.max(...z))/2;
 const far=(k:number)=>picked.every(p=>{const d=Math.abs(p-k);return Math.min(d,n-d)>=DRAWN_WALL.gateSteps;}),turn=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
 const sides=[-Math.PI/2,0,Math.PI/2,Math.PI].map(side=>{let best=-1,d=Math.PI/5;cells.forEach((c,k)=>{if(!good[k])return;const e=turn(Math.atan2(c.z-mz,c.x-mx),side);if(e<d-1e-9){d=e;best=k;}});
  return{k:best,use:cells.reduce((v,c,k)=>v+(turn(Math.atan2(c.z-mz,c.x-mx),side)<=Math.PI/4?use[k]:0),0)};}).filter(s=>s.k>=0);
 for(const s of need<sides.length?[...sides].sort((a,b)=>b.use-a.use):sides)if(picked.length<need&&far(s.k))picked.push(s.k);
 for(const allowed of [good,any]){if(picked.length>=need||allowed===any&&picked.length)break;const left=allowed.map((ok,k)=>ok&&far(k));for(const k of pickGates(use,left,need-picked.length,Math.max(DRAWN_WALL.gateSteps,Math.floor(n/(need+1)))))picked.push(k);
  if(picked.length<need)for(const k of pickGates(use,allowed.map((ok,k)=>ok&&far(k)),need-picked.length,DRAWN_WALL.gateSteps))picked.push(k);}
 return picked;
}
const lineMarks=(n:number,gates:number)=>Array.from({length:gates},(_,i)=>Math.round((i+1)*(n-1)/(gates+1)));
/** A line keeps its gates evenly along it: one stands in the middle. */
function lineGates(good:boolean[],any:boolean[],need:number):number[]{
 const picked:number[]=[];for(const allowed of [good,any])for(const mark of lineMarks(good.length,need)){if(picked.length>=need||picked.some(p=>Math.abs(p-mark)<=2))continue;let best=-1;allowed.forEach((ok,k)=>{if(ok&&Math.abs(k-mark)<=6&&picked.every(p=>Math.abs(p-k)>=2)&&(best<0||Math.abs(k-mark)<Math.abs(best-mark)))best=k;});if(best>=0)picked.push(best);}
 return picked;
}
/** On a slanted line the sections turn at every step. Where a gate will stand three of them must lie in a row, or people could not walk straight through. */
export function straightAtGates(cells:P[],gates:number):P[]{
 const out=cells.map(c=>({x:c.x,z:c.z})),step=(i:number)=>({x:out[i+1].x-out[i].x,z:out[i+1].z-out[i].z}),same=(a:P,b:P)=>a.x===b.x&&a.z===b.z;
 for(const mark of lineMarks(out.length,Math.max(0,Math.min(DRAWN_WALL.maximumGates,Math.floor(gates))))){
  if(mark<1||mark>out.length-2)continue;if([0,1,-1].some(d=>mark+d>=1&&mark+d<=out.length-2&&same(step(mark+d-1),step(mark+d))))continue;
  const want=step(mark-1);for(let k=mark+1;k<out.length-1;k++)if(same(step(k),want)){const other=step(mark); // every step from here to k is of the other kind: they now come after the straightened one
   for(let i=mark+1;i<=k;i++)out[i]={x:out[mark].x+want.x+(i-mark-1)*other.x,z:out[mark].z+want.z+(i-mark-1)*other.z};break;}
 }
 return out;
}
/** The plan as it will look: pieces along the line, gates across it. */
export function wallPreview(g:Game,plan:DrawnWall){
 const cells=plan.cells.map((c,id)=>({id,type:c.k==='g'?'gate':'palisade',x:c.x,z:c.z,k:c.k})).filter(c=>c.k!=='n'),pieces=wallPieces(cells);
 return cells.flatMap(c=>{const wall=c.k==='g'?'gate' as const:c.k==='have'?'old' as const:'wall' as const,y=g.height(c.x,c.z),ok=c.k!=='gap',list=pieces.get(c.id);return list?.length?list.map(p=>({x:p.x,z:p.z,y,ok,wall,yaw:p.yaw,length:p.length})):[{x:c.x,z:c.z,y,ok,wall}];});
}
const words=(issue:string)=>/water|wet|shore/i.test(issue)?'water':/steep|cliff|rock/i.test(issue)?'steep ground':/Explore/i.test(issue)?'unexplored ground':/close|building|occupied/i.test(issue)?'buildings':/tree|clear|stump|outcrop|stone/i.test(issue)?'trees or rocks':issue.toLowerCase().slice(0,40);
/** Plan the wall. Pure read. */
export function planDrawnWall(g:Game,type:DrawnWallType,shape:WallShape,a:P,b:P,wanted:number,team=0,seen:WallVerdicts=new Map(),/** a line already worked out (wallAround.ts), and gates put by hand */given?:{cells:readonly P[];gates?:readonly P[]}):DrawnWall{
 const loop=shape!=='line',plan:DrawnWall={type,shape,cells:[],sections:0,gates:0,natural:0,joined:0,gaps:0,metres:0,cost:{},issue:null,note:''};
 const ask=(t:string,x:number,z:number)=>{const k=`${t}:${x},${z}`;let v=seen.get(k);if(v===undefined)seen.set(k,v=g.placementIssue(t as DrawnWallType,x,z,team));return v;};
 const shut=(x:number,z:number)=>{const k=`n:${x},${z}`;let v=seen.get(k);if(v===undefined)seen.set(k,v=naturalBarrier(g,x,z)?'n':null);return v==='n';};
 const outline=given?given.cells.map(c=>({x:c.x,z:c.z})):loop&&shape!=='around'?drawnOutline(shape,a,b):straightAtGates(joinedConstructionLine(g.state.buildings,type,a,b,team),wanted);
 if(loop&&outline.length<12){plan.issue=shape==='around'?'No town of yours here to go round':'Drag it larger';return plan;}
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
   if(round&&round.next.length<=n+Math.max(16,len*4))cells=round.next;else for(let i=0;i<len;i++){const c=cells[(start+1+i)%n];given.add(cellKey(c.x,c.z));}
  }
 }
 if(!loop)cells=lineRound(cells,fine,(x,z)=>ask(type,x,z)===null);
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
  const room=(strict:boolean)=>plan.cells.map((c,i)=>c.k==='w'&&(!strict||straight(i))&&ask('gate',c.x,c.z)===null);
  const by=(given?.gates??[]).map(p=>{let k=-1,d=9;const ok=room(true);plan.cells.forEach((c,i)=>{const e=Math.hypot(c.x-p.x,c.z-p.z);if(ok[i]&&e<d){d=e;k=i;}});return k;}).filter((k,i,l)=>k>=0&&l.indexOf(k)===i);
  for(const i of by.length?by.slice(0,need):loop?ringGates(g,team,plan.cells,room(true),room(false),need):lineGates(room(true),room(false),need))plan.cells[i].k='g';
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
/** Put a gate where a wall section stands: the nearest section with wall on both sides in a row. The section comes down, its goods come back, the gate looks across the wall. */
export function wallGateSpot(g:Game,x:number,z:number,team=0):{section:Building;facing:'north'|'east'}|null{
 const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&WALL_TYPES.has(b.type)),at=(px:number,pz:number)=>own.some(o=>Math.abs(o.x-px)<.3&&Math.abs(o.z-pz)<.3);let best:{section:Building;facing:'north'|'east'}|null=null,d=6;
 for(const b of own){if(b.type==='gate')continue;const e=Math.hypot(b.x-x,b.z-z);if(e>=d)continue;const h=at(b.x-4,b.z)&&at(b.x+4,b.z)&&!at(b.x,b.z-4)&&!at(b.x,b.z+4),v=at(b.x,b.z-4)&&at(b.x,b.z+4)&&!at(b.x-4,b.z)&&!at(b.x+4,b.z);if(!h&&!v)continue;d=e;best={section:b,facing:h?'north':'east'};}
 return best;
}
export function placeGateInWall(g:Game,spot:NonNullable<ReturnType<typeof wallGateSpot>>,team=0):Building|null{
 const old=spot.section,t=g.tribe(team),paid=old.plannedCost?{}:buildingCost(old.type,g,team),hp=old.hp;old.hp=0;
 const n=g.state.buildings.length;g.state.walkDirty=true;
 if(!g.placeBuilding('gate',old.x,old.z,team)||g.state.buildings.length===n){old.hp=hp;return null;}
 const b=g.state.buildings[n];b.gateFacing=spot.facing;old.dismantled=true;for(const k of ['wood','stone'] as const)t[k]+=Math.floor((paid[k]??0)*.75);g.workBoard.reset();return b;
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
/** The ditch and towers this people adds to a closed line (fortStyle.ts), as plans that wait for goods. The keep is a building of its own and is asked for by itself. */
export function layWallWorks(g:Game,plan:DrawnWall,team=0,each?:(b:Building)=>void):{laid:Building[];text:string}{
 if(plan.shape==='line'||plan.issue)return{laid:[],text:''};const said=g.state.banner,saidFor=g.state.bannerT,sfx=g.onSfx,laid:Building[]=[];g.onSfx=()=>{};
 try{for(const p of fortPieces(g,team,plan.cells.map(c=>({x:c.x,z:c.z,k:c.k==='g'?'g' as const:c.k==='n'||c.k==='gap'?'n' as const:'w' as const})),{...fortStyle(g,team),/* asked for by hand */ditch:true})){if(p.why==='keep')continue;const b=layFortPiece(g,team,p,true);if(b){laid.push(b);each?.(b);}}}finally{g.onSfx=sfx;g.state.banner=said;g.state.bannerT=saidFor;}
 const n=(t:string)=>laid.filter(b=>b.type===t).length,ditch=(n('trench')+n('moat'))*RING_CELL;
 return{laid,text:[n('watchtower')?`${n('watchtower')} tower${n('watchtower')===1?'':'s'}`:'',ditch?`${ditch} m of ditch`:''].filter(Boolean).join(' and ')};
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
