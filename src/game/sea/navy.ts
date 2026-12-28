/** A people's own fighting ships: built when what they guard is worth more than they cost, manned from the people who are there, and sent where they do most good:
 * beside a rich cargo, after pirates on the route, or before an enemy's harbour. Auto and every other people think the same way; the player can order the same by hand. */
import type {Game} from '../sim';
import {bunkerIssue} from './bunkers';
import type {Building,Unit} from '../types';
import {boardRiverboat,boatCrew,riverboatDestination,riverboatWaterPoint,type Riverboat} from '../boats';
import {PLAN_TEMPLATES,sectionDef,type PlanTemplate} from '../ships/sections';
import {beginSectionalBuild,sectionalBuildIssue,sectionGoodsIssue,shipsOn} from '../ships/yard';
import {boatClass} from '../boatClasses';
import {hasWork,navalBuilderAvailable} from '../navalPorts';
import {improveHarbour} from './planner';
import {tradeOfHull} from '../shipHold';
import {knownSettlementSite} from '../barter';
import {availableToPlanner} from '../workCommitments';
import {isDependent} from '../settlement';
import {supplyDrops} from '../campAnchor';
import {UNITS} from '../constants';
import {weaponDamage} from '../weaponGrades';
import {autoOn,perPeople} from '../autoScope';
import {lend,settled,spares} from '../autoWorth';
import {raidDamageAtSea,seaLosses,seaTradeWorth} from './losses';
import {planKnown,planWork} from './shipChoice';
import {dockAt,docksOf,hullLimit} from './harbour';
import {crews,foes,goHome,isWarship,shipMight} from './war';
import type {NavalOutcome} from '../navalPorts';

export const NAVY={reviewSeconds:20,buildSeconds:60,/** a warship serves about this many years */years:4,/** worth of goods to a second of work */worthSeconds:6,/** part of a year's trade at risk where pirates or enemies sail */risk:.2,/** seconds of work a year to a point of an enemy fighting ship's hull */fleet:.35,/** with every age of steel and engines an enemy's port can send more harm across the water */shore:.4,crewLeast:4,crewMost:14,stay:260,guardStay:900}as const;
const R=NAVY,dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export const warships=(g:Game,team:number)=>(g.state.boats??[]).filter(b=>b.team===team&&b.hp>0&&isWarship(g,b));
const lying=(g:Game,b:Riverboat)=>!b.war&&!boatCrew(g,b.id).length&&!tradeOfHull(g,b.id)&&!!dockAt(g,b,b.team);
/** Seconds of work a year that enemies on the water cost these people. */
export function seaDanger(g:Game,team:number){
 const pirates=(g.state.sea?.pirates??[]).some(p=>!(p.paid[team]>g.state.time)),enemies=g.state.tribes.filter(t=>t.id!==3&&t.alive&&foes(g,team,t.id)&&docksOf(g,t.id).length).length,trade=seaTradeWorth(g,team);
 return(seaLosses(g,team)+trade*R.risk*((pirates?1:0)+.5*Math.min(2,enemies)))*R.worthSeconds+raidDamageAtSea(g,team)+enemies*250*(1+Math.max(0,(g.tribe(team).age??0)-5)*R.shore)+R.fleet*(g.state.boats??[]).reduce((n,b)=>n+(b.team!==3&&b.hp>0&&foes(g,team,b.team)&&isWarship(g,b)?boatClass(b).maxHp:0),0);
}
export function warPlans(g:Game,team:number):PlanTemplate[]{const all=Object.values(PLAN_TEMPLATES).filter(p=>p.war&&planKnown(g,team,p)).sort((a,b)=>planWork(b)-planWork(a)),steam=all.filter(p=>p.fuel);return steam.length?steam:all; // nobody with engines lays down a war canoe
}
const hands=(g:Game,d:Building)=>g.state.units.filter(u=>navalBuilderAvailable(g,u,d.team)&&u.type==='worker').sort((a,b)=>dist(a,d)-dist(b,d)||a.id-b.id);
/** Lay down the best fighting ship that can be built here now. */
export function buildWarship(g:Game,team:number,dockId?:number,/** no more work than this: a people that cannot use a carrier still builds a destroyer */most=Infinity):NavalOutcome{
 const docks=docksOf(g,team).filter(d=>dockId===undefined||d.id===dockId);if(!docks.length)return{accepted:false,reason:'Finish a dock first'};if(!shipsOn(g))return{accepted:false,reason:'These people do not build such ships'};let why='Nobody here knows how to build a fighting ship yet';
 for(const p of warPlans(g,team))if(planWork(p)<most)for(const d of docks){const short=p.sections.map(id=>sectionGoodsIssue(g,team,sectionDef(id)!)).find(Boolean);if(short){why=`${p.name}: ${short}`;continue;}
  const crew=hands(g,d).slice(0,2).map(u=>u.id);if(!crew.length)return{accepted:false,reason:'Nobody is free to build it'};const issue=sectionalBuildIssue(g,d.id,p.id,crew,team);if(issue){why=issue;continue;}return beginSectionalBuild(g,d.id,p.id,crew,team);}
 return{accepted:false,reason:why};
}
/** Who would go: those already under arms first, then others who can be given a weapon from the stores. */
function crewFor(g:Game,b:Riverboat,limit:number):Unit[]{
 const near=(u:Unit)=>dist(u,b)<150,arms=g.tribe(b.team);let left=(arms.spears??0)+(arms.bows??0)+(arms.blades??0);
 const all=g.state.units.filter(u=>u.team===b.team&&u.hp>u.maxHp*.6&&!u.boat&&!u.prisoner&&!u.haulage&&!isDependent(g,u)&&near(u)&&u.type!=='leader'&&u.type!=='cavalry'&&u.carry===0&&availableToPlanner(u));
 const under=all.filter(u=>u.militia||u.type!=='worker').sort((a,c)=>dist(a,b)-dist(c,b)),plain=all.filter(u=>u.type==='worker'&&!u.militia&&!u.jobLock).sort((a,c)=>dist(a,b)-dist(c,b));
 const out=under.slice(0,limit);for(const u of plain){if(out.length>=limit||left<=0)break;out.push(u);left--;}return out;
}
/** Give a spear, bow or blade from the stores for the voyage; it comes back with them (caravans.ts takes it in again at the stores). */
function arm(g:Game,u:Unit){if(u.type!=='worker'||u.militia)return;const t=g.tribe(u.team),kind=(t.bows??0)>0&&u.id%2===0?'archer':(t.spears??0)>0?'spearman':(t.bows??0)>0?'archer':(t.blades??0)>0?'swordsman':null;if(!kind)return;if(kind==='spearman')t.spears--;else if(kind==='archer')t.bows--;else t.blades!--;
 const d=UNITS[kind];u.type=kind;u.militia=true;u.caravanArmed=true;u.range=d.range;u.dmg=weaponDamage(kind,t.age);u.rof=d.rof;}
/** Man a ship lying at the quay. Returns how many go. */
export function manShip(g:Game,b:Riverboat,want:number=R.crewMost):number{
 if(!lying(g,b))return boatCrew(g,b.id).length;if(bunkerIssue(g,b))return 0;const crew=crewFor(g,b,Math.min(want,b.capacity));if(crew.length<R.crewLeast||!supplyDrops(g,b.team).length)return 0;
 const n=boardRiverboat(g,b.id,crew,b.team,true,170);if(n)for(const u of crew)if(u.boat?.id===b.id){arm(g,u);u.order='hold';u.target=null;u.node=null;}return n;
}
export type SeaTask={kind:'guard'|'hunt'|'hold';target?:number;x?:number;z?:number;worth:number;words:string};
/** What is worth doing with this ship now, best first. */
export function seaTasks(g:Game,b:Riverboat):SeaTask[]{
 const out:SeaTask[]=[],c=crews(g),d=boatClass(b),mine=Math.min(R.crewMost,b.capacity)*(1.3)*(b.hp/d.maxHp),taken=new Set((g.state.boats??[]).filter(x=>x.team===b.team&&x.war).map(x=>x.war!.target));
 for(const x of g.state.boats??[]){if(x.hp<=0)continue;const w=dist(x,b);
  if(x.team===b.team){const o=tradeOfHull(g,x.id);if(o&&!taken.has(x.id)&&w<260&&['load','out'].includes(o.water!.leg)&&seaLosses(g,b.team)>0)out.push({kind:'guard',target:x.id,worth:o.volume*.6+20,words:'Guarding our cargo'});}
  else if(foes(g,b.team,x.team)&&c.has(x.id)&&w<230){const m=shipMight(g,x,c.get(x.id)!);if(m<mine*1.1)out.push({kind:'hunt',target:x.id,worth:80+m*8-w*.2,words:'After an enemy ship'});}}
 for(const t of g.state.tribes){if(t.id===3||t.id===b.team||!t.alive||!foes(g,b.team,t.id))continue;if(!knownSettlementSite(g,t.id,b.team))continue;
  const enemy=warships(g,t.id).filter(x=>c.has(x.id)||lying(g,x)).length;for(const dk of docksOf(g,t.id)){const at=riverboatWaterPoint(g,dk.x,dk.z,26);if(!at||enemy>warships(g,b.team).length)continue;const p=riverboatDestination(g,b,at.x,at.z);if(!p||dist(p,at)>12)continue;out.push({kind:'hold',x:p.x,z:p.z,worth:40+seaTradeWorth(g,t.id)*.25,words:`Before the harbour of ${t.name}`});}}
 return out.sort((a,b)=>b.worth-a.worth);
}
export function sendShip(g:Game,b:Riverboat,t:SeaTask,own=false){b.war={v:1,kind:t.kind,...(t.target!==undefined?{target:t.target}:{}),...(t.x!==undefined?{x:t.x,z:t.z}:{}),until:g.state.time+(t.kind==='guard'?R.guardStay:own?R.stay*4:R.stay),...(own?{own:true as const}:{})};}
const clock=perPeople(),yard=perPeople();
export function tickNavy(g:Game){
 if(g.state.conflict==='quiet')return;
 for(const t of g.state.tribes){if(t.id===3||!t.alive||!autoOn(g,t.id)||!clock.due(g.state,t.id,R.reviewSeconds))continue;const mine=warships(g,t.id);
  for(const b of mine){
   if(b.war||tradeOfHull(g,b.id))continue;const crew=boatCrew(g,b.id);
   if(crew.length){if(t.id!==0&&crew.every(u=>u.boat?.phase==='aboard')&&!crew.some(u=>u.expedition||u.societyMissionId||u.coastalVoyageId))goHome(g,b);continue;}
   if(b.hp<boatClass(b).maxHp*.5||!dockAt(g,b,t.id)||g.state.weather==='storm')continue;const task=seaTasks(g,b)[0];if(!task||task.worth<35||!spares(g,t.id,5,90))continue;
   const n=manShip(g,b);if(n){lend(g,t.id,Math.min(3,n));sendShip(g,b,task);if(t.id===0)g.banner(task.words,4);}}
  if(!docksOf(g,t.id).length||!yard.due(g.state,t.id,R.buildSeconds)||g.state.ships?.builds.some(b=>b.team===t.id))continue;
  const danger=seaDanger(g,t.id);if(danger<=0||!settled(g,t.id,300)||!spares(g,t.id,2,150))continue;const worth=danger*R.years/(1+mine.length);
  // each ship guards less than the one before it
  if(mine.length>=Math.max(2,hullLimit(g,t.id)/3))continue;
  // the hulls that pay need a slipway: that comes first, and nobody else would ask for it
  const docks=docksOf(g,t.id),slip=(p:PlanTemplate)=>p.sections.some(id=>sectionDef(id)!.yard.includes('slipway')),paying=warPlans(g,t.id).filter(p=>planWork(p)<worth);
  if(paying.length&&paying.every(slip)&&!docks.some(d=>hasWork(g,d.id,'slipway'))){if(improveHarbour(g,docks[0].id,t.id,'slipway').accepted)lend(g,t.id,1);continue;}
  const laid=buildWarship(g,t.id,undefined,worth);if(laid.accepted){lend(g,t.id,2);continue;}
  if(/ m deep and she needs/.test(laid.reason)){const d=docks[0],part=(['jetty','breakwater','deepQuay','dredge'] as const).find(w=>!hasWork(g,d.id,w));if(part&&improveHarbour(g,d.id,t.id,part).accepted)lend(g,t.id,1);}
 }
}
