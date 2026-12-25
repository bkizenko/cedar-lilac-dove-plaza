import {hasTaskCommitment} from '../workCommitments';
import {orderConstruction,buildingCost,planStatus} from '../construction';
import {buildingEraIssue} from '../methodGates';
import {BUILDINGS} from '../constants';
import {onGuardDuty} from '../guardDuty';
import {productionOwnershipIssue} from '../productionOwnership';
import {fibreOrderIssue} from '../fibre';
/**
 * The founding card (DESIGN-languages-civs-settlements.md section 6.1) and the command that founds a hearth as a chosen charter.
 *
 * Card, pure read: "Why here" lists every live motive at the spot (measureMotives / liveMotives, each with its number and cause) plus the
 * frontier reasons from projectFoundingAt ('unclaimed land beside a rival') and what a claim there would give (frontierClaim.ts); "What it
 * will cost to hold" is projected Allegiance per charter. The projection uses S1's projectAllCharters on a HallView built with the SAME
 * formulas the S2 review uses for a standing hall (route by estimateRouteMetres, the founding party as residents, the capital without them,
 * live legitimacy, frontiers.ts guard needs), so the card's numbers are what the first review then produces.
 *
 * Command: foundHearth places a town hall site (the player pays its cost as for any hall), records its charter and motive, and sends the
 * party: adults build it and all of them make it their home hall. 'daughter' leaves as a daughter city once enough people live there (S2).
 */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import type {Stage} from '../breakaways';
import {clamp01} from '../rulerCore';
import {isDependent} from '../settlement';
import {activeGovernors,governanceOf,govDef} from '../governance';
import {legitimacyOf} from '../societyRuntime';
import {rivalProfile} from '../rivalCompetence';
import {measureMotives} from '../motives/measure';
import {MOTIVE_DEFS,LIVE_THRESHOLD,type MotiveId} from '../motives/index';
import {writtenHold} from '../eras/writing/index';
import {adminCapacity,type HallCount} from './capacity';
import {CHARTERS,type Charter} from './schema';
import {projectAllCharters,projectFoundingAt,PROJECT_RULES,type FoundingReason,type Projection,type ProjectionRealm} from './project';
import type {HallView} from './terms';
import {estimateRouteMetres,linkScore} from './routes';
import {RUNTIME_RULES,residentCounts,ensureCapital} from './runtime';
import {setHallCharter} from './daughter';
import {claimStakes} from './frontierClaim';
import {suggestSpeciality,SPECIALITY_LABELS,type SpecialityId} from './speciality';
import {isCharter} from './incentivesState';
import {offeredPurposes,setTownPurpose,type Good} from './purpose';
import {siteConnected} from './siteReach';

export const FOUNDING_RULES={partyAdults:3,guardMeters:32,noReason:'No pressing reason to settle here.'} as const;
type Spot={x:number;z:number};
export type CardMotive={id:MotiveId;code:string;name:string;score:number;cause:string};
export type FoundingCard={spot:Spot;why:CardMotive[];none?:string;frontier:FoundingReason[];stakes:string[];projections:Projection[];
 party:number[];routeMetres:number;speciality:{id:SpecialityId;label:string};/** what the ground offers a town, richest first */purposes:Good[]};
const dist=(a:Spot,b:Spot)=>Math.hypot(a.x-b.x,a.z-b.z);
const armed=(u:Unit)=>u.militia||!['worker','leader'].includes(u.type);
const free=(g:Game,u:Unit)=>u.team===0&&u.hp>0&&!u.prisoner&&u.type==='worker'&&!isDependent(g,u)&&!u.expedition&&!u.envoy&&!u.visit&&!u.scout&&!u.trade&&!u.foundingJourney&&!u.tributeJourney&&!u.emergency;

/** A default founding party: free adults of the most crowded hall (or any), with their dependent children. */
export function defaultParty(g:Game,fromHall?:number,adults:number=FOUNDING_RULES.partyAdults):number[]{
 const counts=residentCounts(g),hall=fromHall??[...counts].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0];
 const gov=new Set(activeGovernors(g,0).map(x=>x.unit));
 const pick=g.state.units.filter(u=>canBuildHall(g,u)&&u.homeHall===hall&&!gov.has(u.id)).sort((a,b)=>b.ageT-a.ageT||a.id-b.id).slice(0,adults);
 const ids=new Set(pick.map(u=>u.id));
 for(const u of g.state.units)if(u.team===0&&u.hp>0&&isDependent(g,u)&&u.parents?.some(p=>ids.has(p)))ids.add(u.id);
 return [...ids];
}
/** The HallView a hall at `spot` would have at its first review with `party` living there (mirrors runtime.ts buildHallView). */
export function hypotheticalView(g:Game,spot:Spot,party:readonly number[]):{view:Omit<HallView,'charter'>;realm:ProjectionRealm;routeMetres:number}{
 const s=g.state,st=s.settlements,counts=residentCounts(g),members=new Set(party);
 const people=s.units.filter(u=>members.has(u.id)&&u.team===0&&u.hp>0&&!u.prisoner);
 for(const u of people)if(u.homeHall!==undefined)counts.set(u.homeHall,(counts.get(u.homeHall)??1)-1);
 const capital=st?ensureCapitalRead(g):s.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));
 const capId=capital?.id??-1,routeMetres=capital?estimateRouteMetres(g,spot,capital):0;
 const seen=(s.observedSettlements||[]).filter(o=>o.observer===0&&o.owner!==0&&o.active);
 let near:typeof seen[number]|undefined,nd=Infinity;for(const o of seen){const d=dist(o,spot);if(d<nd||(d===nd&&near&&o.owner<near.owner)){near=o;nd=d;}}
 const posts=s.buildings.filter(p=>p.team===0&&p.type==='cornerstone'&&g.finished(p));
 const nearRival=Math.min(nd,500),needed=Math.min(8,1+Math.floor(Math.max(0,posts.length-1)/2)+(nearRival<110?2:nearRival<180?1:0));
 const guards=s.units.filter(u=>u.team===0&&u.hp>0&&armed(u)&&!isDependent(g,u)&&!u.shelterId&&dist(u,spot)<FOUNDING_RULES.guardMeters&&!posts.some(p=>dist(u,p)<dist(u,spot))).length;
 const gv=governanceOf(g,0),temple=s.buildings.some(b=>b.team===0&&b.type==='temple'&&b.hp>0&&g.finished(b));
 const foreign=people.filter(u=>(u.originTeam!==undefined&&u.originTeam!==0)||u.enslavedFrom!==undefined).length,residents=people.length;
 const hunger=residents?people.reduce((n,u)=>n+clamp01((u.hunger||0)/RUNTIME_RULES.hungerScale),0)/residents:0;
 const view:Omit<HallView,'charter'>={residents,capitalResidents:counts.get(capId)??0,routeMetres,selfSufficiency:clamp01(residents/10)*.7,levy:0,hunger,
  raidedUnrelieved:false,expiredRequests:0,foreignShare:residents>0?foreign/residents:0,dialectDistance:0,governor:null,
  foreignInfluence:near?clamp01((PROJECT_RULES.mildFrontierMeters-nd)/PROJECT_RULES.mildFrontierMeters):0,
  foreignPost:s.buildings.some(b=>b.team!==0&&b.team!==3&&b.type==='cornerstone'&&b.hp>0&&g.finished(b)&&dist(b,spot)<RUNTIME_RULES.foreignPostMeters),
  rivalDiplomacy:near?rivalProfile(g,near.owner)?.diplomacy??.5:.5,armedResidents:guards,armedNeeded:needed,linkScore:capital?linkScore(g,spot,capital):0,kinSeat:false,
  sharedWorks:clamp01((gv.policies.includes('festivals')?RUNTIME_RULES.sharedWorkFestivals:0)+(temple?RUNTIME_RULES.sharedWorkTemple:0)),
  hostileNear:seen.some(o=>dist(o,spot)<PROJECT_RULES.mildFrontierMeters&&!!g.tribe(o.owner)?.hostile)?1:0,legitimacy:Math.max(0,Math.min(100,legitimacyOf(g,0))),
  frontier:{rivalMeters:nearRival<500?nearRival:null,claimStrength:.25+.75*Math.min(1,guards/needed)}};
 const halls:HallCount[]=st?st.halls.filter(h=>!h.intent&&h.hall!==capId).map(h=>({charter:h.charter,residents:counts.get(h.hall)??0}))
  :s.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b)&&b.id!==capId).map(b=>({charter:'colony' as Charter,residents:counts.get(b.id)??0}));
 const seated=activeGovernors(g,0).length,slots=govDef(gv.gov)?.governors??0;
 return{view,realm:{halls,capacity:adminCapacity(seated,gv.policies.includes('lawCode'))+writtenHold(g,0),governorsFree:Math.max(0,slots-seated)},routeMetres};
}
/** The capital without writing (ensureCapital may re-elect; this only reads the recorded one or the oldest standing hall). */
function ensureCapitalRead(g:Game):Building|undefined{
 const st=g.state.settlements!,cur=g.state.buildings.find(b=>b.id===st.capital&&b.type==='townhall'&&b.team===0&&b.hp>0&&g.finished(b));if(cur)return cur;
 return g.state.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0&&g.finished(b)).sort((a,b)=>a.id-b.id)[0];
}
/** The founding card at a spot. Pure read of the live game. */
export function foundingCard(g:Game,spot:Spot,opts:{party?:number[]}={}):FoundingCard{
 const party=opts.party??defaultParty(g);
 const why=measureMotives(g,0,spot).filter(m=>m.score>=LIVE_THRESHOLD).sort((a,b)=>b.score-a.score).map(m=>({id:m.id,code:MOTIVE_DEFS[m.id].code,name:MOTIVE_DEFS[m.id].name,score:m.score,cause:m.cause}));
 const fp=projectFoundingAt(g,spot,{legitimacy:legitimacyOf(g,0)});
 const hv=hypotheticalView(g,spot,party),sp=suggestSpeciality(g,spot);
 const rival=fp.reasons[0]?.rival??null;
 return{spot,why,...(why.length||fp.reasons.length?{}:{none:FOUNDING_RULES.noReason}),frontier:fp.reasons,stakes:claimStakes(g,rival),
  projections:projectAllCharters(hv.view,hv.realm),party,routeMetres:hv.routeMetres,speciality:{id:sp,label:SPECIALITY_LABELS[sp]},purposes:offeredPurposes(g,spot)};
}
/** The projection the card shows for one charter. */
export const cardProjection=(c:FoundingCard,charter:Charter)=>c.projections.find(p=>p.charter===charter)!;

// Explicit Send settlers supersedes ordinary local work, not custody, active
// defenses, physically owned batches or other ongoing long-distance journeys.
export const manualSettlerEligible=(g:Game,u:Unit)=>free(g,u)&&!u.boat&&!u.militia&&!u.standingGuard&&!u.shelterId&&u.escortId===undefined&&u.enslavedFrom===undefined&&
 !onGuardDuty(g,u)&&u.conflictIntent!=='occupy'&&u.conflictIntent!=='capture'&&!u.housingCargo&&!u.tradeCargoPending&&!u.tradeReservation&&!productionOwnershipIssue(g,u)&&!fibreOrderIssue(u);
export function releaseSettlerWork(g:Game,u:Unit){
 g.interruptMission(u);u.jobLock=false;u.huntOnly=false;u.job=null;delete u.nextManualJob;
 u.target=null;u.node=null;u.order=u.carry>0?'return':'hold';
}
export const canBuildHall=(g:Game,u:Unit)=>free(g,u)&&!u.standingGuard&&!u.selected&&!u.stationOnArrival&&!u.militia&&!u.resting&&!u.recalled&&!u.jobLock&&!u.huntOnly&&
 !u.buildOrder&&!u.constructionQueue?.sites.length&&u.drill==null&&!u.target&&!u.housingCargo&&!u.tradeCargoPending&&!u.tradeReservation&&
 !onGuardDuty(g,u)&&!hasTaskCommitment(u)&&!Object.values(u.itemCargo??{}).some(Boolean)&&['idle','hold','gather','return'].includes(u.order);

/** Show the real foundation bill before the choice. A shortfall makes a
 * construction plan, never a free hall or a second resource reservation. */
export function hallRequirements(g:Game,site?:Spot){
 const cost=buildingCost('townhall',g,0),d=BUILDINGS.townhall;
 const ground=site&&g.state.slopeModel==='graded'?g.siteAssessment('townhall',site.x,site.z,d.w,d.d):null;
 const logs=(cost.wood??0)+(ground?.ok?ground.extraWood:0),stone=(cost.stone??0)+(ground?.ok?ground.extraStone:0);
 const t=g.tribe(0),short=logs>t.wood||stone>t.stone;
 const issue=buildingEraIssue(g,'townhall')??(g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0).length>=56?'The village has reached its hall limit.':null);
 const bill=(site?'Hall':'Base hall')+' · '+logs+' logs'+(stone?' · '+stone+' stone':'');
 return {issue,bill,logs,stone,short,line:bill+'. '+(issue??(!site?'Scouts need ground 220 m from every known hall. You can pick a closer site in Halls.':short?'The site will wait for supplies.':g.state.weather==='storm'?'The crew will wait for clear weather.':'One adult can start work.'))};
}
export type FoundResult={ok:boolean;reason:string;hall?:number;allegiance?:number;stage?:Stage};
/** Found a hearth at a spot as a chosen charter, sending `party` (default: defaultParty). */
export function foundHearth(g:Game,spot:Spot,charter:Charter,opts:{party?:number[];motive?:MotiveId;speciality?:SpecialityId;purpose?:Good|'all';originHall?:number;expeditionOrigin?:Spot;direct?:true}={}):FoundResult{
 const st=g.state.settlements;if(!st)return{ok:false,reason:'Settlement records are off in this game'};
 if(!isCharter(charter)||!(CHARTERS as readonly string[]).includes(charter))return{ok:false,reason:'Unknown charter'};
 if(g.state.ended)return{ok:false,reason:'The game has ended.'};
 if(g.state.founding)return{ok:false,reason:'Finish planting the first hall before founding another.'};
 if(!ensureCapital(g,st))return{ok:false,reason:'Raise your first hall before founding another'};
 const eligible=opts.direct?manualSettlerEligible:canBuildHall;
 const party=(opts.party??defaultParty(g)).filter(id=>g.state.units.some(u=>u.id===id&&u.team===0&&u.hp>0&&!u.prisoner&&(isDependent(g,u)||eligible(g,u))));
 if(!party.length)return{ok:false,reason:'Nobody free to found the hearth'};
 const builders=g.state.units.filter(u=>party.includes(u.id)&&eligible(g,u)).sort((a,b)=>a.carry-b.carry);
 if(!builders.length)return{ok:false,reason:'Waiting for one of the settlers to finish other work.'};
 const gate=buildingEraIssue(g,'townhall');if(gate)return{ok:false,reason:gate};
 const card=foundingCard(g,spot,{party});
 // never pay for a hall nobody can walk to (across open water): the clearing could not even start
 {const halls=g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));
  const near=halls.find(h=>h.id===opts.originHall)??halls.sort((a,b)=>dist(a,spot)-dist(b,spot)||a.id-b.id)[0];
  if(opts.expeditionOrigin?!siteConnected(g,opts.expeditionOrigin,spot):near&&!siteConnected(g,near,spot))return{ok:false,reason:'No dry route reaches that ground: pick a site on the same shore'};}
 const issue=g.placementIssue('townhall',spot.x,spot.z,0);if(issue)return{ok:false,reason:issue};
 const previous=g.state.banner,before=new Set(g.state.buildings.map(b=>b.id));
 if(!g.placeBuilding('townhall',spot.x,spot.z,0,undefined,undefined,false,0,undefined,true))return{ok:false,reason:g.state.banner&&previous!==g.state.banner?g.state.banner:'The crew could not reserve this clearing. Try other explored ground.'};
 const hall=g.state.buildings.find(b=>!before.has(b.id)&&b.type==='townhall'&&b.team===0);if(!hall)return{ok:false,reason:'The hall could not be placed'};
 const r=setHallCharter(g,hall.id,charter);if(!r.ok)return{ok:false,reason:r.reason};
 const rec=st.halls.find(h=>h.hall===hall.id);
 if(rec){rec.motive=opts.motive??card.why[0]?.id??'land';rec.foundedAt=g.state.time;if(charter!=='daughter'&&opts.speciality)rec.speciality=opts.speciality;}
 if(opts.purpose&&charter!=='daughter')setTownPurpose(g,hall.id,opts.purpose);
 dispatchFounders(g,hall,party,builders,!!opts.direct);
 const p=cardProjection(card,charter);
 return{ok:true,reason:`${party.length} set out to found a hearth as ${charter==='town'?'a chartered town':charter==='daughter'?'a daughter city':'a'+(charter==='outpost'?'n outpost':' colony')} · ${planStatus(g,hall)}`,hall:hall.id,allegiance:p.allegiance,stage:p.stage};
}

/** A charter and a hand-placed site send the same people to the same physical workspots. */
export function dispatchFounders(g:Game,hall:Building,party:number[],builders:Unit[],direct=false){
 if(direct)for(const u of builders)releaseSettlerWork(g,u);
 // One settler holds an unfunded plan. The others can gather its materials.
 if(!g.finished(hall)&&builders.length)orderConstruction(g,hall,hall.plannedCost?builders.slice(0,1):builders);
 for(const id of party){
  const u=g.state.units.find(x=>x.id===id)!;
  u.homeHall=hall.id;
  if(u.buildOrder===hall.id||u.sitePreparationId===hall.id)continue;
  if((!direct&&(u.carry>0||hasTaskCommitment(u)))||(!isDependent(g,u)&&!builders.includes(u)))continue;
  const target=g.interactionSpot(u,hall)??hall;
  u.order='move';u.tx=target.x;u.tz=target.z;u.node=null;u.target=null;g.invalidateRoute(u);
  u.workReason='Founding a new hearth';
 }
 g.workBoard.reset();
 g.banner('Town Hall site marked · '+party.length+' settlers dispatched',7);
}
