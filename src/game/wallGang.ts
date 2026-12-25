/** The gang on a wall laid by hand. In natural games (docs in the test) a drawn ring stayed open for years for plain reasons: a builder's list holds 64 sites and what
 *  was over the limit belonged to nobody; one or two people were called once and never replaced; and when the timber ran out with Auto work off, nobody cut any.
 *  Here the gang is looked at every few seconds: every section belongs to someone, those who died, took arms or left are replaced, and when goods run out the gang
 *  fetches them itself. The wall begun first is closed first. Hunger still comes before stone. */
import type {Game} from './sim';
import type {Building,ResourceNode,Unit} from './types';
import {WALL_TYPES,cellKey} from './wallRing';
import {CONSTRUCTION_QUEUE_RULES,queueConstruction} from './constructionQueue';
import {freeConstructionHands} from './construction';
import {pendingSitePreparation} from './sitePreparation';
import {closestHall} from './realm/hallGeometry';
import {isDependent,reserveSeconds} from './settlement';
import {stepAside} from './plotExpansion';
import {nodeShunned} from './strayPeople';
export const WALL_GANG={reviewSeconds:5,/** ready sections one hand can look after */sectionsPerHand:5,maximum:8,share:5,/** seconds of ready food under which only a small gang works, and under which nobody does */thinFood:240,noFood:90,fetchMetres:160,/** hands of one town, when there are several */townMetres:110} as const;
const R=WALL_GANG,due=new WeakMap<Game['state'],number>();
type Hand=Unit&{constructionQueue?:{sites:number[];paused?:true}};
const able=(g:Game,u:Unit)=>u.team===0&&u.type==='worker'&&u.hp>0&&!u.militia&&!u.prisoner&&!isDependent(g,u);
/** Every unfinished section, gate, wall tower and ditch of the player's; Auto (mind/runtime.ts) only decides how many of its own line are begun at once. */
export function handLaidSections(g:Game):Building[]{
 const works=['trench','moat','watchtower'],walls=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&WALL_TYPES.has(b.type)),beside=(b:Building)=>works.includes(b.type)&&walls.some(w=>Math.hypot(w.x-b.x,w.z-b.z)<12);
 const open=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&(WALL_TYPES.has(b.type)||beside(b))&&!g.finished(b)&&!b.planPaused&&!b.sitePreparation?.paused);
 return open;
}
/** Walls touch at their ends: sections in one run are one wall. The wall begun first (the oldest section in it) comes first. */
export function wallsApart(sites:readonly Building[]):Building[][]{
 const left=new Map(sites.map(b=>[cellKey(b.x,b.z),b])),out:Building[][]=[];
 for(const b of sites){if(!left.delete(cellKey(b.x,b.z)))continue;const run=[b];
  for(let i=0;i<run.length;i++)for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const k=cellKey(run[i].x+dx*4,run[i].z+dz*4),o=left.get(k);if(o){left.delete(k);run.push(o);}}
  out.push(run.sort((p,q)=>p.id-q.id));}
 return out.sort((p,q)=>p[0].id-q[0].id);
}
/** One look at the gang. Returns how many people are on it. */
export function reviewWallGang(g:Game):number{
 const sites=handLaidSections(g);if(!sites.length)return 0;
 const food=reserveSeconds(g,0);if(food<R.noFood)return 0;
 // each town builds its own wall
 const halls=g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(halls.length<2)return gangFor(g,sites,food);
 const by=new Map<number,Building[]>();for(const b of sites){const h=closestHall(halls,b)!.id;by.set(h,[...(by.get(h)??[]),b]);}
 let n=0;for(const list of by.values())n+=gangFor(g,list,food,R.townMetres);return n;
}
function gangFor(g:Game,sites:Building[],food:number,/** nobody is called from further off than this */reach=Infinity):number{
 const order=wallsApart(sites).flat(),ids=new Set(order.map(b=>b.id)),people=(g.state.units as Hand[]).filter(u=>able(g,u)),t=g.tribe(0);
 const gang=people.filter(u=>!u.constructionQueue?.paused&&(u.constructionQueue?.sites.some(id=>ids.has(id))||u.buildOrder!==undefined&&ids.has(u.buildOrder)));
 const held=new Set(gang.flatMap(u=>[...(u.constructionQueue?.sites??[]),...(u.buildOrder!==undefined?[u.buildOrder]:[])]));
 const unpaid=order.filter(b=>b.plannedCost),ready=order.length-unpaid.length,cost=(b:Building,k:'wood'|'stone')=>b.plannedCost?.[k]??0;
 const full=gang.length>0&&order.some(b=>!held.has(b.id))&&gang.every(u=>(u.constructionQueue?.sites.length??0)>=CONSTRUCTION_QUEUE_RULES.maximumSites);
 const want=Math.max(full?gang.length+1:0,Math.min(food<R.thinFood?2:R.maximum,Math.max(2,Math.floor(people.length/R.share)),Math.max(2,Math.ceil((ready+(unpaid.length?R.sectionsPerHand:0))/R.sectionsPerHand))));
 // new hands take the sections nobody has, first
 const orphans=()=>order.filter(b=>!held.has(b.id)),give=(u:Hand,list:Building[])=>{let room=CONSTRUCTION_QUEUE_RULES.maximumSites-(u.constructionQueue?.sites.length??0);for(const b of list){if(room<=0)break;if(u.constructionQueue?.sites.includes(b.id))continue;if(!queueConstruction(g,b,[u]).accepted)break;held.add(b.id);room--;}};
 if(gang.length<want){
  const first=order[0],free=freeConstructionHands(g).filter(u=>Math.hypot(u.x-first.x,u.z-first.z)<reach&&(u.job!=='food'&&!u.foodRole||u.order==='idle'||u.order==='hold')&&g.workBoard.connected(g,u.x,u.z,first.x,first.z)) as Hand[],far=(u:Unit)=>Math.hypot(u.x-first.x,u.z-first.z)+(u.order==='idle'||u.order==='hold'?0:70);
  for(const u of free.sort((a,b)=>far(a)-far(b)||a.id-b.id).slice(0,want-gang.length)){give(u,[...orphans(),...order.filter(b=>held.has(b.id))]);if(u.constructionQueue)gang.push(u);}
 }
 for(const u of [...gang].sort((a,b)=>(a.constructionQueue?.sites.length??0)-(b.constructionQueue?.sites.length??0))){const l=orphans();if(!l.length)break;give(u,l);}
 // somebody asleep or idle on the ground of a section would hold it up for good
 for(const b of order){if(b.plannedCost&&!g.canAfford(0,b.plannedCost))continue;if(!pendingSitePreparation(b))stepAside(g,b,-1);}
 // goods: whoever has nothing to build goes for what the wall still lacks
 const lack=(k:'wood'|'stone')=>unpaid.reduce((n,b)=>n+cost(b,k),0)-(t[k]||0);
 const kinds=(['wood','stone'] as const).filter(k=>lack(k)>0);if(!kinds.length)return gang.length;
 const affordable=unpaid.some(b=>g.canAfford(0,b.plannedCost!));let turn=0;
 for(const u of gang){
  if(u.carry>0||u.jobLock||u.buildOrder!==undefined||!['idle','hold'].includes(u.order)||affordable)continue;
  const k=kinds[turn++%kinds.length],node=nearest(g,u,k);if(!node)continue;
  u.job=k;u.order='gather';u.node=node;u.target=null;u.workReason=k==='wood'?'Cutting timber for the wall':'Fetching stone for the wall';g.invalidateRoute(u);
 }
 return gang.length;
}
function nearest(g:Game,u:Unit,k:'wood'|'stone'):ResourceNode|null{
 const list=(k==='wood'?g.state.trees:g.state.stones).filter(n=>n.amount>0&&Math.hypot(n.x-u.x,n.z-u.z)<R.fetchMetres&&g.exploredAt(n.x,n.z)&&!nodeShunned(g,u.team,n.id)&&!(u.blockedTask===n.id&&(u.retryWorkAt??0)>g.state.time)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z));
 let tries=0;for(const n of list){if(tries++>12)break;if(g.workBoard.connected(g,u.x,u.z,n.x,n.z)&&!g.state.units.some(o=>o!==u&&o.hp>0&&o.node===n))return n;}
 return null;
}
export function tickWallGang(g:Game){const at=due.get(g.state)??0;if(at>g.state.time&&at<=g.state.time+R.reviewSeconds)return;due.set(g.state,g.state.time+R.reviewSeconds);if(!g.state.ended)reviewWallGang(g);}
