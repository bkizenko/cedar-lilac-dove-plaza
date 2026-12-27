/** Outposts and the towns that grow from them, one rule for every people.
 * An outpost is raised where there is something to hold or fetch: a far seam, a border, a long road. When enough people have come to live
 * round it, or its owner wishes, it becomes a town hall: what the outpost cost counts toward the hall, and those who are there are its first townsfolk.
 * How far a people spreads follows from its ground, its ruler and how it lives, measured now, never from a label. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {BUILDINGS} from '../constants';
import {buildingCost} from '../construction';
import {isDependent,reserveSeconds} from '../settlement';
import {lifeEvent} from '../communities';
import {setHallCharter} from './daughter';
import {settleManualHall} from './manualHall';
import {frontierStatus,guardFrontier} from '../frontiers';
import {rivalKnowsFn} from '../rivalDevelopment';
import {expansionInputs} from '../rulersRuntime';
import {settlementGround} from './siteQuality';
import {knownSettlementSite} from '../barter';
import {societyRelation} from '../societyRelations';
import {routeCorridors,corridorOwner} from '../routeWear';
import {isStoneCamp} from '../stoneStages';
import {canReclaimSite,orderReclaim} from './reclaim';

export const OUTPOST_RULES={hallGap:75,/** people living this near belong to the outpost */livingMetres:40,townPeople:6,/** reviews in a row (30 s apart) before a crowd counts as living there */settledReviews:4,reviewSeconds:60,shiftMetres:14,
 seamMetres:[85,330],seamLoad:120,borderMetres:260,longRoadMetres:190,postGap:64,homeMealSeconds:300,spareWood:24,/** poles for a camp of tents, all that early peoples need */campWood:10} as const;
const R=OUTPOST_RULES;
type P={x:number;z:number};
const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
const own=(g:Game,team:number,type:Building['type'])=>g.state.buildings.filter(b=>b.team===team&&b.type===type&&b.hp>0);
const people=(g:Game,b:Building)=>g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&!u.boat&&dist(u,b)<R.livingMetres);
export const hallName=(g:Game,b:Building)=>g.state.communities?.find(c=>c.hall===b.id)?.name??'your town hall';

/** What stands in the way of a hall or outpost here, by name, with the way round it. */
export function roomIssue(g:Game,team:number,type:'townhall'|'cornerstone',at:P,gap:number):string|null{
 const near=[...own(g,team,'townhall'),...own(g,team,'cornerstone')].map(b=>({b,d:dist(b,at)})).filter(r=>r.d<gap).sort((a,b)=>a.d-b.d);if(!near.length)return null;
 const post=near.find(r=>r.b.type==='cornerstone'),hall=near.find(r=>r.b.type==='townhall');
 if(type==='townhall'&&post&&!hall)return g.finished(post.b)?'Your outpost holds this ground. Select it and choose Make it a town':'Your outpost is being built here. Finish it, then make it a town';
 const r=hall??near[0],name=r.b.type==='townhall'?hallName(g,r.b):'your outpost';return `Needs room beyond ${name}: move ${Math.ceil(gap-r.d)} m further away`;
}
/** Try an answer with the outpost out of the way, and put it back. */
function without<T>(b:Building,fn:()=>T):T{const hp=b.hp;b.hp=0;try{return fn();}finally{b.hp=hp;}}
export type TownPlan={issue:string|null;x:number;z:number;credit:number;pay:Record<string,number>};
export function townPlan(g:Game,b:Building):TownPlan{
 const plan:TownPlan={issue:null,x:b.x,z:b.z,credit:0,pay:{}},no=(issue:string)=>({...plan,issue});
 if(b.type!=='cornerstone'||b.hp<=0||!g.finished(b))return no('Finish the outpost first');
 if(!own(g,b.team,'townhall').some(h=>g.finished(h)))return no('Build your first town hall at home');
 return without(b,()=>{
  let issue=g.placementIssue('townhall',b.x,b.z,b.team);
  if(issue){const spot=g.findDryFoundation('townhall',b.x,b.z,R.shiftMetres,(x,z)=>g.placementValid('townhall',x,z,b.team)&&g.workBoard.connected(g,b.x+3,b.z,x,z));if(spot){plan.x=spot.x;plan.z=spot.z;issue=null;}}
  if(issue)return no(issue);
  const cost=buildingCost('townhall',g,b.team),paid=BUILDINGS.cornerstone;plan.credit=Math.min(cost.wood||0,b.ownCamp?R.campWood:paid.wood);
  for(const [k,n] of Object.entries(cost)){const left=(n||0)-(k==='wood'?plan.credit:0);if(left>0)plan.pay[k]=left;}
  return g.canAfford(b.team,plan.pay)?plan:no(`Needs ${Object.entries(plan.pay).map(([k,n])=>`${n} ${k}`).join(', ')}`);
 });
}
/** Make the outpost a town. Those living there stay as its first people; the player's settlers join them if hands are few. */
export function raiseOutpost(g:Game,id:number,team=0):{accepted:boolean;reason:string}{
 const post=g.state.buildings.find(b=>b.id===id&&b.team===team);if(!post)return{accepted:false,reason:'Choose one of your outposts'};
 const plan=townPlan(g,post);if(plan.issue)return{accepted:false,reason:plan.issue};
 const t=g.tribe(team),locals=people(g,post),hp=post.hp,before=g.state.buildings.at(-1);post.hp=0;t.wood+=plan.credit;
 const placed=g.placeBuilding('townhall',plan.x,plan.z,team,undefined,undefined,false,0,undefined,true),hall=g.state.buildings.at(-1);
 if(!placed||!hall||hall===before||hall.type!=='townhall'){post.hp=hp;t.wood-=plan.credit;return{accepted:false,reason:team===0&&g.state.banner||'The town hall cannot stand here'};}
 g.state.buildings=g.state.buildings.filter(b=>b!==post);if(g.state.selBld===post)g.state.selBld=hall;g.state.walkDirty=true;g.workBoard.reset();
 for(const u of locals)if(!homeStands(g,u,post)||u.homeHall===undefined)u.homeHall=hall.id;
 for(const u of g.state.units)if(u.camper===post.id){u.homeHall=hall.id;delete u.camper;}
 if(team===0){if(g.state.settlements)setHallCharter(g,hall.id,'town');hall.settlerOrigin=0;settleManualHall(g,hall);}
 else if(!g.state.units.some(u=>u.team===team&&u.order==='build'&&u.node===hall))for(const u of locals.filter(u=>u.type==='worker'&&!isDependent(g,u)&&u.carry===0).slice(0,3)){g.interruptMission(u);u.order='build';u.node=hall;u.tx=hall.x;u.tz=hall.z;}
 lifeEvent(g,team,`${team===0?'Your':`${t.name}'s`} outpost is becoming a town`,hall.x,hall.z);
 return{accepted:true,reason:'The outpost is becoming a town'};
}
/** Someone with a hall near enough to walk home to is a visitor here, not a settler. */
function homeStands(g:Game,u:Unit,at:P){const h=u.homeHall===undefined?undefined:g.state.buildings.find(b=>b.id===u.homeHall&&b.hp>0);return !!h&&dist(h,at)<60;}

/** 0 = one great city, 1 = many scattered towns. Tight ground, a restless ruler, herds and boats spread a people; broad good land and settled ways gather it. */
export function spreadOf(g:Game,team:number):number{
 let c=spreads.get(g.state);if(!c)spreads.set(g.state,c=new Map());const hit=c.get(team);if(hit&&hit.until>g.state.time)return hit.v;
 const i=expansionInputs(g,team),ground=settlementGround(g,g.campOf(team),()=>true),heads=Math.max(1,g.popNow(team)),herd=(g.state.livestock??[]).filter(a=>a.team===team&&a.hp>0).length,open=Math.min(1,(ground.open+ground.fertile)/24);
 const v=Math.max(0,Math.min(1,.5+.45*(.5-open)+.2*Math.min(1,herd/heads)+(i?.5*(i.rulerDrive/100-.5)+.15*i.seafaring-.3*(i.cohesion-.5):0)));
 c.set(team,{until:g.state.time+120,v});return v;
}
const spreads=new WeakMap<Game['state'],Map<number,{until:number;v:number}>>();
/** Towns a people means to have, and how big it lets one grow before the next is founded. */
/** A settled people on broad good land under a quiet ruler stays one city and grows upward; its mind can change with the ruler. */
export const CITY_STATE=.25;
export const townsWanted=(g:Game,team:number)=>{const s=spreadOf(g,team);return s<CITY_STATE?1:2+Math.round((6+4*g.tribe(team).age)*s);};
export const splitSize=(g:Game,team:number)=>Math.round(20-16*spreadOf(g,team));

/** The town whose families are ready to go: any finished hall, not only the first, that has outgrown the size this people likes and can spare them.
 * With new country in mind the nearest such town goes; otherwise the fullest. */
export function motherTown(g:Game,team:number,crew=3,toward?:P):Building|undefined{
 const size=splitSize(g,team),count=new Map<number,{all:number;adults:number}>();
 for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner&&u.homeHall!==undefined){const c=count.get(u.homeHall)??{all:0,adults:0};c.all++;if(u.type==='worker'&&!isDependent(g,u))c.adults++;count.set(u.homeHall,c);}
 return own(g,team,'townhall').filter(h=>{const c=count.get(h.id);return !!c&&g.finished(h)&&c.all>=size&&c.adults>=crew+3;})
  .sort((a,b)=>(toward?dist(a,toward)-dist(b,toward):0)||count.get(b.id)!.all-count.get(a.id)!.all||a.id-b.id)[0];
}

export type PostReason='seam'|'border'|'road';
/** The best ground for a new outpost and why, from what this people knows. */
export function outpostSite(g:Game,team:number):(P&{why:PostReason})|null{
 const knows=rivalKnowsFn(g,team),halls=own(g,team,'townhall').filter(b=>g.finished(b)),held=[...own(g,team,'townhall'),...own(g,team,'cornerstone')];if(!halls.length)return null;
 const free=(p:P)=>held.every(b=>dist(b,p)>=R.postGap),from=(p:P)=>Math.min(...halls.map(h=>dist(h,p))),picks:(P&{why:PostReason;score:number})[]=[];
 const seams=[...g.state.copper,...g.state.iron,...g.state.stones].filter(n=>n.amount>0&&free(n)&&knows(n.x,n.z));
 for(const n of seams.slice(0,60)){const d=from(n);if(d<R.seamMetres[0]||d>R.seamMetres[1])continue;const load=seams.reduce((s,m)=>s+(dist(m,n)<30?m.amount:0),0);if(load>=R.seamLoad)picks.push({x:n.x,z:n.z,why:'seam',score:Math.min(3,load/200)-d/200});}
 for(const p of g.state.tribes){if(p.id===team||p.id===3||!p.alive)continue;const s=knownSettlementSite(g,p.id,team);if(!s)continue;const h=[...halls].sort((a,b)=>dist(a,s)-dist(b,s))[0],d=dist(h,s);if(d>R.borderMetres||d<R.postGap*2)continue;
  const rel=societyRelation(g,team,p.id),worry=rel.grievance+(rel.hostile?1:0)-rel.trust*.5;if(worry<=.1)continue;const f=Math.max(R.postGap,d*.45)/d,at={x:h.x+(s.x-h.x)*f,z:h.z+(s.z-h.z)*f};if(free(at)&&knows(at.x,at.z))picks.push({...at,why:'border',score:1+worry});}
 for(const c of routeCorridors(g)){if(c.len<R.longRoadMetres||c.trips<2||corridorOwner(c)!==team)continue;const k=Math.floor(c.pts.length/4)*2,at={x:c.pts[k],z:c.pts[k+1]};if(free(at)&&knows(at.x,at.z))picks.push({...at,why:'road',score:.5+Math.min(1.5,c.trips/8)});}
 for(const p of picks.sort((a,b)=>b.score-a.score).slice(0,4)){
  const walker=g.state.units.find(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.boat&&!u.prisoner&&!isDependent(g,u));if(!walker)return null;
  const spot=g.findDryFoundation('cornerstone',p.x,p.z,20,(x,z)=>free({x,z})&&knows(x,z)&&g.placementValid('cornerstone',x,z,team)&&g.workBoard.connected(g,walker.x,walker.z,x,z));if(spot)return{x:spot.x,z:spot.z,why:p.why};}
 return null;
}
const settled=new WeakMap<Building,number>(),due=new WeakMap<Game['state'],Map<number,number>>();
/** Every people's outposts, once a community census (30 s). Player outposts grow by themselves only under Auto. */
export function reviewOutposts(g:Game){
 let d=due.get(g.state);if(!d)due.set(g.state,d=new Map());
 for(const t of g.state.tribes){
  if(t.id===3||!t.alive||isStoneCamp(g.state,t.id)||t.id===0&&g.state.autoWorkEnabled!==true)continue;
  const posts=own(g,t.id,'cornerstone').filter(b=>g.finished(b)),halls=own(g,t.id,'townhall');let raised=false;
  for(const b of posts){const n=people(g,b).filter(u=>!homeStands(g,u,b)).length;settled.set(b,n>=R.townPeople?(settled.get(b)??0)+1:0);
   if(!raised&&!b.ownCamp/* tents pitched on purpose stay tents until their people say otherwise */&&settled.get(b)!>=R.settledReviews&&(t.id===0||halls.length<townsWanted(g,t.id))&&halls.every(h=>g.finished(h)))raised=raiseOutpost(g,b.id,t.id).accepted;}
  if(raised||t.id===0||g.state.time<(d.get(t.id)??0))continue;d.set(t.id,g.state.time+R.reviewSeconds);
  if(reserveSeconds(g,t.id)<R.homeMealSeconds||g.popNow(t.id)<10)continue;
  const ruin=g.state.units.some(u=>u.team===t.id&&u.foundingJourney)?undefined:g.state.buildings.find(b=>b.type!=='bridge'&&b.team!==t.id&&halls.some(h=>dist(h,b)<300)&&canReclaimSite(g,b,t.id));
  if(ruin&&halls.length<townsWanted(g,t.id)&&orderReclaim(g,ruin.id,t.id).accepted)continue;
  for(const b of posts){const s=frontierStatus(g,b);if(s.nearRival<R.borderMetres&&s.guards<s.needed&&guardFrontier(g,b.id,t.id))break;}
  if(posts.length>=1+Math.round(4*spreadOf(g,t.id))||own(g,t.id,'cornerstone').length>posts.length||t.wood<(t.age<=1?R.campWood:BUILDINGS.cornerstone.wood)+R.spareWood)continue;
  const p=outpostSite(g,t.id),tents=t.age<=1,off=tents?BUILDINGS.cornerstone.wood-R.campWood:0,had=g.state.buildings.length;if(!p)continue;t.wood+=off;const up=g.placeBuilding('cornerstone',p.x,p.z,t.id);if(!up)t.wood-=off;
  const post=g.state.buildings.at(-1);if(up&&tents&&g.state.buildings.length>had&&post?.type==='cornerstone'){post.ownCamp=1;post.maxHp=120;post.hp=Math.min(post.hp,40);}
  if(up)lifeEvent(g,t.id,`${t.name} ${tents?'makes a camp':'raises an outpost'} ${p.why==='seam'?'by a far seam':p.why==='border'?'on its border':'on a long road'}`,p.x,p.z);
 }
}
