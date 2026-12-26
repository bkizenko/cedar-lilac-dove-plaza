import {entryMastery,type SkillId} from './skills';
/** A standing order belongs to one physical pen. Existing saves without an
 * order keep their original milk and Auto Wool duties until the player chooses. */
import type {Game} from './sim';
import type {Building,Livestock,Unit} from './types';
import {herdGestation,herdMaturity,herdRules} from './animalSpecies';
import {insidePen,herdsHaveRoom} from './penGeometry';
import {penPastureReport,surveyPenPasture} from './penPasture';
import {availableToPlanner} from './workCommitments';
import {isDependent,reserveSeconds} from './settlement';
import {yearSecondsOf} from './calendarPacing';
import {activeGovernors} from './governance';
import {onGuardDuty} from './guardDuty';

export const PEN_POLICIES=['keep','harvest','surplus'] as const;
export type PenPolicy=typeof PEN_POLICIES[number];
export const isPenPolicy=(p:unknown):p is PenPolicy=>PEN_POLICIES.some(v=>p===v);
/** 0 = enough to eat .. 1 = the stores are bare. A thin larder takes the surplus; only people who really starve eat the animals that give milk and young, down to one breeding pair.
 *  Until 2026-12-24 a larder of a few minutes was enough to eat a herd down to its last pair, which is why pens stayed at two or three animals for years. */
export function herdHunger(g:Game,team:number):number{
 const thin=Math.max(0,Math.min(1,1-reserveSeconds(g,team)/(yearSecondsOf(g.state)*.15)));if(thin<=THIN)return thin;
 let people=0,starving=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner){people++;if((u.hunger??0)>=60)starving++;}
 return starving*10>=people&&starving>0?thin:THIN;
}
const THIN=.35;
/** Does this pen give up animals now? By its own order, or because a village on Auto is hungry; never one the player told to keep every animal. */
export const cullsNow=(g:Game,b:Building)=>b.penPolicy==='surplus'||b.penPolicy!=='keep'&&!!g.state.autoWorkEnabled&&herdHunger(g,b.team)>.25;
export const harvestEnabled=(b:Building)=>b.penPolicy==='harvest'||b.penPolicy==='surplus';
const stock=(g:Game,b:Building)=>(g.state.livestock??[]).filter(a=>a.pen===b.id&&a.team===b.team&&a.hp>0);
const atHome=(a:Livestock,b:Building)=>a.ledBy===undefined&&insidePen(b,a.x,a.z);
const adult=(g:Game,a:Livestock)=>g.state.time-a.born>=herdMaturity(a.species,g.state);
const assigned=(g:Game,a:Livestock,except?:Unit)=>g.state.units.some(p=>p!==except&&p.hp>0&&
 (p.husbandryWork?.animal===a.id||p.tamingWork?.animal===a.id));
const eligible=(a:Livestock)=>a.species==='goat'||a.species==='sheep'||a.species==='pig';
export const penPlaces=(herd:Livestock[])=>herd.reduce((n,a)=>n+herdRules(a.species).places,0);

/** Leave a present adult of each sex, even if another handler has a competing
 * order for a different animal. Never spend a pregnant dam or working animal. */
export function spareAdults(g:Game,b:Building,herd:Livestock[],except?:Unit,hunger=0){
 const free=herd.filter(a=>(eligible(a)||hunger>.5&&a.species==='cattle')&&atHome(a,b)&&adult(g,a)&&!a.packHarness&&!assigned(g,a,except));
 const protectedIds=new Set<number>();
 for(const species of ['goat','sheep','pig','cattle']){
  const pair=free.filter(a=>a.species===species);
  const male=pair.find(a=>a.sex==='male'),female=pair.find(a=>a.sex==='female');
  if(!male||!female)for(const a of pair)protectedIds.add(a.id);
  else{protectedIds.add(male.id);protectedIds.add(female.id);}
 }
 return free.filter(a=>!protectedIds.has(a.id)&&!(a.pregnancy>0)&&(hunger>.6||!(a.milk>0)&&(a.lactatingUntil??0)<=g.state.time))
  .sort((a,b)=>Number(a.sex==='female')-Number(b.sex==='female')||a.born-b.born||a.id-b.id);
}
export function cullPlan(g:Game,b:Building,keeper?:Unit){
 const herd=stock(g,b),places=penPlaces(herd),target=surveyPenPasture(g,b).eligibleCapacity;
 const hunger=g.state.autoWorkEnabled||b.penPolicy==='surplus'?herdHunger(g,b.team):0;
 const excess=places-Math.floor(target*(1-hunger));
 if(excess<0||!target&&!hunger)return;
 const spare=spareAdults(g,b,herd,keeper,hunger);
 if(excess>0&&spare.length)return {animal:spare[0],count:Math.min(excess,spare.length),replacement:false};
 if(!herdsHaveRoom(g.state,b.team))return;
 // A full enclosure never spends a life on a forecast. The final exchange
 // runs inside the existing fed, hydrated, successful birth step.
 const animal=spare.find(a=>herd.some(m=>m.sex==='female'&&m.species===a.species&&atHome(m,b)&&
  m.pregnancy>=herdGestation(m.species,g.state)));
 if(animal)return {animal,count:1,replacement:true};
}

/** Somebody with a hard-won craft is the last to be sent out with the sheep. */
const CRAFTS:readonly SkillId[]=['smithing','toolmaking','building','shipwright','pottery','weaving'];
const craftMaster=(u:Unit)=>!!u.skills&&CRAFTS.some(k=>entryMastery(u.skills!,k)>=.4);
/** Replace only missing hands. Do not undo an explicit release, pull someone
 * from a reserved job or treat another society's workers as our own. */
export function staffPen(g:Game,b:Building){
 // Paused, unladen recurring care is not a paid project. Keep any actual
 // supplies/harvest reserved, but release stale empty assignments from former
 // keepers so a later search or regular work can use those people.
 for(const u of g.state.units){const w=u.husbandryWork;
  if(w?.pen===b.id&&w.action==='care'&&w.paused&&!['idle','hold'].includes(u.order)&&!u.carry&&!Object.values(u.itemCargo??{}).some(n=>n>0)&&!w.harvest&&!w.animal&&!w.waterLiters&&!w.beddingUnits&&w.phase!=='deliver')delete u.husbandryWork;
 }
 if(b.keeperPaused||!g.finished(b)||!stock(g,b).some(a=>a.ledBy===undefined))return;
 const report=penPastureReport(g,b);
 if(report.keepers>=report.keepersNeeded)return;
 const officials=new Set(activeGovernors(g,b.team).map(r=>r.unit));
 const distance=(u:Unit)=>Math.hypot(u.x-b.x,u.z-b.z);
 const candidates=g.state.units.filter(u=>u.team===b.team&&u.type==='worker'&&u.hp>0&&!u.militia&&!u.selected&&
  !u.standingGuard&&!u.refugee&&u.haulage!=='canoe'&&!u.target&&u.enslavedFrom===undefined&&!officials.has(u.id)&&!onGuardDuty(g,u)&&
  !isDependent(g,u)&&availableToPlanner(u)&&!g.state.settlements?.journeys?.some(j=>j.unitId===u.id));
 candidates.sort((a,b)=>Number(craftMaster(a))-Number(craftMaster(b))||Number(!!a.foodRole)-Number(!!b.foodRole)||Number(a.order==='gather')-Number(b.order==='gather')||distance(a)-distance(b)||a.id-b.id);
 const u=candidates.find(u=>g.workBoard.connected(g,u.x,u.z,b.x,b.z)&&g.interactionSpot(u,b));
 if(!u)return;
 g.interruptMission(u);u.husbandryWork={pen:b.id,action:'care',phase:'pen',progress:0};
 u.order='hold';u.node=null;u.job=null;u.target=null;u.workReason='Walking to tend the herd';g.invalidateRoute(u);g.workBoard.reset();
}
export function penHarvestReport(g:Game,b:Building){
 const home=stock(g,b).filter(a=>atHome(a,b)||a.ledBy===undefined&&b.grazing?.animals.includes(a.id)); // out at grass they are still this pen's
 const milk=Math.floor(home.reduce((n,a)=>n+(herdRules(a.species).milkPerSecond>0?a.milk:0),0));
 const wool=home.reduce((n,a)=>n+(a.species==='sheep'&&adult(g,a)?Math.floor(a.fleece?.units??0):0),0);
 const hands=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&u.husbandryWork?.pen===b.id&&!u.husbandryWork.paused);
 const worker=hands.find(u=>u.husbandryWork?.harvest||u.husbandryWork?.phase==='deliver')??hands[0];
 const surplus=cullPlan(g,b,worker)?.count??0;
 const activity=b.keeperPaused?'Automatic care paused':!home.length&&!worker?'Waiting for the herd':
  worker?.workReason??(worker?'Tending the herd':'Waiting for a free adult with a route to the pen');
 return {milk,wool,surplus,activity};
}
