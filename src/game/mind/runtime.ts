/** Society mind, runtime glue. Measures `MindFacts` for ANY society from its own stores, people and buildings and from what it has observed
 * of others (retained structure reports, the same custody rule the prestige panel uses), runs the pure core (mind/core.ts), keeps the
 * committed agenda in `state.mind`, and carries the agenda out through the game's ordinary commands: placeBuilding and planExpansion, paid
 * from real stock, judged by placementIssue like any hand-placed building. No goods, people, sight or knowledge are created here.
 * Slice 1 acts on two projects (the town wall ring, contiguous field blocks); the others are measured, ranked and explained while the
 * planners that already own them (autoGrowth, autoDefence, rivalTick, societyRuntime) keep carrying them out. */
import {craftAim} from '../autoLabour';
import {VOLCANO,ashSoil} from '../volcano';
import {savingFor,seasonSafe} from '../autoWorth';
import type {Game} from '../sim';
import type {BldType,Building} from '../types';
import {BUILDINGS} from '../constants';
import {buildingCost,noWayTries,orderConstruction} from '../construction';
import {reserveSeconds,foodDemand,isDependent,farmHarvestEstimate} from '../settlement';
import {yearSecondsOf,simulationDaySeconds} from '../calendarPacing';
import {plotArea,expansionCost,validPlot} from '../plots';
import {habitatAt,soilQuality} from '../ecology';
import {siteReachable} from '../settlements/siteReach';
import {abandonedFieldSpots,clearingApproach,FIELD_SITE_RULES} from '../sitePreparation';
import {nodeShunned} from '../strayPeople';
import {sharedAuto} from '../autoScope';
import {isRivalTeam} from '../factions';
import {isStoneCamp} from '../stoneStages';
import {rivalCanInvest} from '../rivalDevelopment';
import {buildingEraIssue} from '../methodGates';
import {informationOwner} from '../informationCustody';
import {civicPrestige} from '../civicPrestige';
import {settledWarPrestige} from '../warPrestige';
import {gamePrestigeView} from '../prestigeGame';
import {ownPrestigeView,prestigeCurve,usefulTradeCount,PRESTIGE_SCORE_RULES,type PrestigeFacts,type PrestigeView,type PrestigeComponent} from '../prestigeScore';
import {clamp01} from '../rulerCore';
import {MIND_RULES,mindTemperament,standing,goalStates,scoreProjects,reviewAgenda,buildReport,satisfaction,type MindFacts,type Project,type Rival,type MindReport,type Scored,type Standing,type GoalState,type Commitment} from './core';
import {ringCells,offsetHull,insideHull,pickGates,RING_CELL,type P} from './ring';
import {WALL_TYPES,bendRound,cellKey,gateTraffic,groundJudge,insideLoop,naturalBarrier,openWay,throughway} from '../wallRing';
import {ensureMindState,type MindTeam,type RingPlan,type TownWall} from './state';
import {strategyOf} from '../strategy/state';
import {reviewStrategy} from '../strategy/brain';
import {fortStyle,fortPieces,layFortPiece} from '../fortStyle';
import {dangerOf,noteAlarm,DANGER_RULES,type Danger} from './danger';
import {availableToPlanner} from '../workCommitments';
import {ageCostFor} from '../ladder/ladderE';
import {lookAhead,foresightOf,judged,placeInPlan,whyNow} from './ahead';
import {mayLeave} from '../autoWorth';
import {societyMaySpend} from '../societyRuntime';

export const MIND_RUNTIME={/** buildings this near the hall are the town core the wall goes round */coreMetres:34,/** a new, wider ring takes in this much more ground */growMetres:22,/** seconds between looks at a wall being built */wallSeconds:5,/** room left between the outermost footprint and the wall, so the town can still add a row of homes inside it */ringMargin:9,/** a wall is planned round a settled town, not round a camp: this many core buildings and people */minCoreBuildings:5,minPeople:10,/** grown people a lesser town needs of its own before it can wall itself */townHands:6,woodSlack:12,/** from this share closed the rest of the line comes before new homes and savings */finishFrom:.5,/** years a closed wall stands before a wider one, and the timber in store to begin it */widenYears:2,widenWood:150,
 /** a new field block keeps this far from the hall so the town has room inside its wall */fieldStandoff:20,/** largest single field: this many base plots per side (fieldArea.ts lays 3x3 fields) */fieldSide:3,
 /** plots of field one adult can keep (fieldCrewSlots puts three row places on a plot; a season's work is shared) */plotsPerAdult:1,defaultPlotYield:180} as const;
const R=MIND_RUNTIME;
const OPEN_TYPES=new Set<string>(['farm','pen','quarry','lumber','grove','dock','bridge','trench','moat','cairn','cornerstone','snare','vineyard','aqueduct','canal','threshingFloor','trainingGround']);
const HOME_TYPES=new Set<string>(['hut','house']);
export const mindOn=(g:Game)=>g.state.mind?.version===1;
/** Does the mind carry out works for this society? Every society except raiders; the player's only while Auto work is on. */
export const mindActs=(g:Game,team:number)=>mindOn(g)&&team!==3&&!g.state.ended&&!!g.tribe(team)?.alive&&(team!==0||g.state.autoWorkEnabled===true);
const teamState=(g:Game,team:number):MindTeam|undefined=>g.state.mind?.teams[String(team)];
/** Every wall line this society has drawn, the main town's first. */
const ringsOf=(g:Game,team:number):RingPlan[]=>{const t=teamState(g,team);return[t,...Object.values(t?.towns??{})].flatMap(w=>w?.ring?[w.ring]:[]);};
const own=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.hp>0);
export function hallOf(g:Game,team:number):P|null{
 const hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(hall)return hall;
 if(team===0)return g.state.buildings.find(b=>b.team===0&&b.type==='hearth'&&b.hp>0&&g.finished(b))??g.campOf(0)??null;
 return g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0)??null;
}
const adultsOf=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type!=='leader'&&!u.prisoner&&!isDependent(g,u));
/** Every finished hall of a society, the main one first. */
export function townsOf(g:Game,team:number):Building[]{const main=hallOf(g,team),halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));return halls.sort((a,b)=>Number(b===main)-Number(a===main)||a.id-b.id);}
const nearestHall=(halls:readonly Building[],p:P)=>{let best:Building|undefined,d=Infinity;for(const h of halls){const q=Math.hypot(h.x-p.x,h.z-p.z);if(q<d){d=q;best=h;}}return best;};
/** The grown people who live in this town: all of them where there is only one. */
function handsOf(g:Game,team:number,hall:P){
 const all=adultsOf(g,team),halls=townsOf(g,team);if(halls.length<2)return all;
 return all.filter(u=>{const home=halls.find(h=>h.id===u.homeHall)??nearestHall(halls,u);return !!home&&home.x===hall.x&&home.z===hall.z;});
}
const armed=(u:{militia?:boolean;type:string})=>!!u.militia||!['worker','leader'].includes(u.type);

/* ---------- fields: measured area and need ---------- */
export const fieldsOf=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0);
export const fieldArea=(g:Game,team:number,list=fieldsOf(g,team))=>list.reduce((n,b)=>n+plotArea(b),0);
/** Share of the sown ground that bears grain (the rest is eaten without a fire). */
const grainShare=(l:readonly Building[])=>{let a=0,n=0;for(const b of l){const p=plotArea(b);a+=p;if((b.crop?.kind??b.cropType??'grain')==='grain')n+=p;}return a>0?n/a:1;};
/** How many more mouths than today's the grand strategy wants fed, times its learned margin against a bad year. 1 before the first strategy review. */
export function harvestFactor(g:Game,team:number):number{const s=strategyOf(g.state,team);return s?Math.max(1,s.prepare/Math.max(1,g.popNow(team)))*(1+s.margin):1;}
/** Plots of field a year's eating asks for, at what this society's own fields yield per plot, capped by the hands it has. */
export function fieldNeed(g:Game,team:number):{need:number;food:number;hands:number;perPlot:number}{
 const fields=fieldsOf(g,team),area=fieldArea(g,team,fields),Y=yearSecondsOf(g.state);
 const perPlot=area>0?Math.max(40,fields.reduce((n,b)=>n+farmHarvestEstimate(g,b,1,1,1),0)/area):R.defaultPlotYield*Y/1800;
 const food=Math.ceil(foodDemand(g,team,0)*harvestFactor(g,team)*Y/perPlot),hands=Math.max(1,Math.floor(adultsOf(g,team).length*R.plotsPerAdult));
 return{need:Math.max(1,Math.min(food,hands)),food,hands,perPlot};
}

/* ---------- measure ---------- */
function ownFacts(g:Game,team:number):PrestigeFacts{
 const t=g.tribe(team);let healthyPopulation=0;
 for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.visit&&(!u.prisoner||u.prisoner.phase==='released')&&(u.sickUntil??0)<=g.state.time)healthyPopulation+=clamp01(u.hp/Math.max(1,u.maxHp));
 const demonstratedPractices=Object.entries(t.productionPractice||{}).filter(([,p])=>p&&p.batches>0&&p.usefulOutputs>0).map(([id])=>id.replace(/(Double|Bulk)$/,''));
 return{healthyPopulation,foodSecurity:reserveSeconds(g,team)/simulationDaySeconds,demonstratedPractices,usefulTrade:usefulTradeCount(g.state.tradeNeeds?.receipts||[],team,g.state.tradeNeeds?.offers||[]),defendedWarAims:settledWarPrestige(g.state,team).value,civicWorks:civicPrestige(g,team).total};
}
const ownView=(g:Game,team:number):PrestigeView=>team===0?gamePrestigeView(g,0,0):ownPrestigeView(team,ownFacts(g,team));
/** The societies `team` knows, each with ONLY what it has seen of them: the prestige panel's observed view, plus a head-count estimate
 * from the homes it has reports of (a seen hut is a seen household). Nothing is read from the other society's stores or people. */
export function knownRivals(g:Game,team:number):Rival[]{
 const out:Rival[]=[],reports=(g.state.structureReports||[]).filter(p=>informationOwner(p,p.observer)===team&&p.active&&p.site.hp>0&&p.observedAt<=g.state.time);
 for(const o of g.state.tribes){
  if(!o||o.id===team||o.id===3||!o.alive)continue;
  const view=gamePrestigeView(g,team,o.id),seen=reports.filter(p=>p.site.team===o.id);
  if(view.knowledge!=='observed'&&!view.identityKnown&&!seen.length)continue;
  const homes=new Map<number,number>();for(const p of seen)if(HOME_TYPES.has(p.site.type))homes.set(p.site.id,BUILDINGS[p.site.type as BldType]?.pop||0);
  let components=view.components;
  if(homes.size){const rule=PRESTIGE_SCORE_RULES.components.healthyPopulation,value=[...homes.values()].reduce((a,b)=>a+b,0);
   components=components.map(c=>c.component==='healthyPopulation'?{...c,points:prestigeCurve(value,rule.cap,rule.half),available:true}:c);}
  out.push({id:o.id,name:o.name,view:{...view,components}});
 }
 return out;
}
export function measure(g:Game,team:number):MindFacts{
 const t=g.tribe(team),pop=g.popNow(team),adults=adultsOf(g,team),mine=own(g,team),fin=mine.filter(b=>g.finished(b));
 const fire=fin.some(b=>b.type==='hearth'||b.type==='townhall'),wood=clamp01((t.wood||0)/(pop*1.5+10));
 const view=ownView(g,team),ownShare:Partial<Record<PrestigeComponent,number>>={};
 for(const c of view.components)if(c.points!==null)ownShare[c.component]=c.points/PRESTIGE_SCORE_RULES.components[c.component].cap;
 const need=fieldNeed(g,team),ring=teamState(g,team)?.ring;
 let subjects=0;if(team===0)for(const o of g.state.tribes)if(o&&isRivalTeam(o.id)&&o.alive&&o.peaceTerm)subjects++;
 return{time:g.state.time,yearSeconds:yearSecondsOf(g.state),pop,adults:adults.length,foodSeconds:reserveSeconds(g,team),warmth:(fire?1:.3)*(.4+.6*wood),beds:g.popCap(team),
  ringClosed:ring?ringStatus(g,team,ring).closed:0,armed:adults.filter(armed).length,towers:fin.filter(b=>b.type==='watchtower'||b.type==='keep').length,threat:dangerOf(g,team,hallOf(g,team),teamState(g,team)).level,
  fieldArea:fieldArea(g,team),fieldNeed:need.need,workplaces:new Set(fin.filter(b=>!HOME_TYPES.has(b.type)&&!WALL_TYPES.has(b.type)&&b.type!=='farm'&&b.type!=='townhall').map(b=>b.type)).size,age:t.age||0,
  own:ownShare,halls:fin.filter(b=>b.type==='townhall').length,subjects};
}

/* ---------- the town wall ring ---------- */
const corners=(b:{x:number;z:number;w:number;d:number})=>[{x:b.x-b.w/2,z:b.z-b.d/2},{x:b.x+b.w/2,z:b.z-b.d/2},{x:b.x-b.w/2,z:b.z+b.d/2},{x:b.x+b.w/2,z:b.z+b.d/2}];
/** Footprint corners of the town core: every standing non-field building near the hall, then anything of the society's (a near field, a far
 * hut) that the wall line would otherwise cut through, so the ring goes round it instead. */
export function townCore(g:Game,team:number,hall:P,core:number=R.coreMetres):{points:P[];buildings:number}{
 const halls=townsOf(g,team),here=nearestHall(halls,hall);
 const mine=own(g,team).filter(b=>!WALL_TYPES.has(b.type)&&(halls.length<2||nearestHall(halls,b)===here)),inCore=new Set<Building>(); // a neighbour town's houses belong to its own wall
 for(const b of mine)if(!OPEN_TYPES.has(b.type)&&Math.hypot(b.x-hall.x,b.z-hall.z)<=core)inCore.add(b);
 const pts=()=>[...corners({x:hall.x,z:hall.z,w:6,d:6}),...[...inCore].flatMap(corners)];
 const buildings=inCore.size;
 for(let pass=0;pass<3;pass++){
  const hull=offsetHull(pts(),R.ringMargin+4);let added=false;
  for(const b of mine){if(inCore.has(b)||b.type==='dock'||b.type==='bridge'||Math.hypot(b.x-hall.x,b.z-hall.z)>core*1.8)continue;
   if(corners(b).some(c=>insideHull(hull,c))){inCore.add(b);added=true;}}
  if(!added)break;
 }
 return{points:pts(),buildings};
}
/** Plan the ring: the hull of the town core plus a margin on the 4 m section grid, water and cliffs counted as closed, and gates where the
 * people actually cross the line (worn trails, the bearings of fields and outlying workplaces). Pure read. */
export function planRing(g:Game,team:number,hall:P,reach?:number):RingPlan|null{
 const core=townCore(g,team,hall,reach);if(core.buildings<R.minCoreBuildings)return null;
 const loop=ringCells(core.points,R.ringMargin);if(loop.length<12)return null;
 const natural=loop.map(c=>naturalBarrier(g,c.x,c.z)),n=loop.length;
 const smooth=gateTraffic(g,team,loop,hall,{hull:offsetHull(core.points,R.ringMargin),reach:R.coreMetres*2.2});
 const count=n<28?2:n<52?3:4,apart=Math.max(4,Math.floor(n/(count+1))),pick=(ok:(k:number)=>boolean)=>pickGates(smooth,natural.map((x,k)=>!x&&ok(k)),count,apart);
 let gates=pick(k=>throughway(g,loop,k));if(!gates.length)gates=pick(k=>throughway(g,loop,k,'line'));if(!gates.length)gates=pick(()=>true);
 return{cx:hall.x,cz:hall.z,plannedAt:g.state.time,...(reach?{core:reach}:{}),cells:loop.map((c,k)=>({x:c.x,z:c.z,k:natural[k]?'n' as const:gates.includes(k)?'g' as const:'w' as const}))};
}
export type RingStatus={total:number;natural:number;built:number;sites:number;open:number;gates:number;gatesBuilt:number;closed:number;/** share of adjacent pairs among built sections that share an edge with another built or natural cell */contiguous:number};
export function ringStatus(g:Game,team:number,plan:RingPlan):RingStatus{
 const at=new Map<string,Building>();for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&WALL_TYPES.has(b.type))at.set(cellKey(b.x,b.z),b);
 const s:RingStatus={total:plan.cells.length,natural:0,built:0,sites:0,open:0,gates:0,gatesBuilt:0,closed:0,contiguous:1};
 const done=plan.cells.map(c=>{const b=at.get(cellKey(c.x,c.z));
  if(c.k==='g')s.gates++;
  if(c.k==='n'&&!b){s.natural++;return true;}
  if(!b){s.open++;return false;}
  if(!g.finished(b)){s.sites++;return false;}
  s.built++;if(c.k==='g')s.gatesBuilt++;return true;});
 s.closed=s.total?(s.natural+s.built)/s.total:0;
 let joined=0,sections=0;
 for(let k=0;k<done.length;k++){if(!done[k]||plan.cells[k].k==='n')continue;sections++;if(done[(k+1)%done.length]||done[(k+done.length-1)%done.length])joined++;}
 s.contiguous=sections>1?joined/sections:1;
 return s;
}
/** The wall the society can raise now: stone where it has the method and the stone, timber otherwise. */
function wallType(g:Game,team:number):BldType{
 const t=g.tribe(team);
 const kept=dangerOf(g,team,null,teamState(g,team)).level>=DANGER_RULES.urgent?0:ageCostFor(g,(t.age||0)+1)?.stone||0; // stone the next age asks for is not walled in unless the danger is at hand
 return fortStyle(g,team).wall==='stonewall'&&(t.stone||0)-kept>=BUILDINGS.stonewall.stone*5?'stonewall':'palisade';
}
/** Payable from real stock with a little timber left over, the same for every society. A people in danger does not lay its wall timber by for the next age (rivals did, and so
 * never raised a section); a council's committed reserve is still respected until the danger is at hand. */
const canPay=(g:Game,team:number,type:BldType,/** the line this is for: a wall half up is worth nothing until it is closed, so it is finished before the timber goes to anything new */plan?:RingPlan)=>{const c=buildingCost(type,g,team),t=g.tribe(team),half=!!plan?.started&&ringStatus(g,team,plan).closed>=R.finishFrom,aim=half?null:savingFor(g,team);
 // a village in want that is saving for a store or a roof builds its wall from what is left over, unless raiders have been at the door or a host is coming
 if(aim&&!WALL_TYPES.has(aim.type)&&!alarmed(g,team)&&((t.wood||0)-(c.wood||0)<aim.wood||(t.stone||0)-(c.stone||0)<aim.stone))return false;
 // the workshop the next age is named for (the first forge) is one bill of seventy logs, and a wall eats them twelve at a time for years: in quiet times it waits, unless it is all but closed
 const craft=craftAim(g,team);if(craft&&!alarmed(g,team)&&((t.wood||0)-(c.wood||0)<craft.wood||!!c.stone&&(t.stone||0)-c.stone<craft.stone)&&!(plan?.started&&ringStatus(g,team,plan).closed>=.85))return false;
 return g.canAfford(team,c)&&(t.wood||0)>=(c.wood||0)+(half?0:R.woodSlack)&&(team===0||!!plan?.started||dangerOf(g,team,null,teamState(g,team)).level>=DANGER_RULES.urgent||societyMaySpend(g,team,type));};
/** A host on the way, or raiders lately at the doors of any of its towns. */
const alarmed=(g:Game,team:number)=>{const ts=teamState(g,team);return dangerOf(g,team,hallOf(g,team),ts).level>=DANGER_RULES.urgent||Object.values(ts?.towns??{}).some(w=>w.alarmAt!==undefined&&g.state.time-w.alarmAt<yearSecondsOf(g.state)/6);};
/** Sections worked on at once: more hands on the wall when the danger is near, never so many that the fields stand empty. */
const siteLimit=(g:Game,team:number,level:number,hall:P)=>{const A=handsOf(g,team,hall).length;if(placeInPlan(g,team,'wall')===0)return Math.max(1,Math.min(6,Math.floor(A/4)));return level>=.4?Math.max(1,Math.min(4,Math.floor(A/6))):Math.max(1,Math.min(3,Math.floor(A/8)));};
function place(g:Game,team:number,type:BldType,x:number,z:number):Building|null{
 const before=g.state.buildings.length;
 if(!g.placementValid(type,x,z,team)||!g.placeBuilding(type,x,z,team,undefined,undefined,false,0,undefined,team===0&&townsOf(g,team).length>1)||g.state.buildings.length===before)return null; // with several towns the caller sends hands of this one (manSite)
 return g.state.buildings[g.state.buildings.length-1];
}
/** Lay the next piece of the ring: every gate first (so no wall is ever raised across the people's way), then wall sections one after
 * another from the main gate round, each joining the last. Returns true when something was placed. */
export function stepRing(g:Game,team:number,limit=1,town:TownWall|undefined=teamState(g,team)):boolean{
 const plan=town?.ring;if(!plan||!mindActs(g,team))return false;
 if(!plan.started)settleLine(g,team,plan);
 const at=new Map<string,Building>();for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&WALL_TYPES.has(b.type))at.set(cellKey(b.x,b.z),b);
 const cells=plan.cells,n=cells.length,has=(k:number)=>at.get(cellKey(cells[k].x,cells[k].z));
 const open=cells.map((_,k)=>has(k)).filter((b):b is Building=>!!b&&!g.finished(b));
 if(open.length>=limit)return false;
 const started=()=>{if(!plan.started){plan.started=true;if(team===0)g.banner(`${whyNow(g,0,'palisade')??'Auto work began a wall round the town'} · ${cells.filter(c=>c.k==='w').length} sections and ${cells.filter(c=>c.k==='g').length} gates`,5);}};
 for(let k=0;k<n;k++){
  if(cells[k].k!=='g'||has(k))continue;
  if(!canPay(g,team,'gate',plan))return false;
  // the planned cell, else the nearest wall cell along the line that takes a gate
  for(const ask of ['ground','line',null] as const)for(let d=0;d<=Math.max(3,Math.floor(n/6));d++)for(const step of d?[d,-d]:[0]){
   const j=(k+step+n)%n;if(step!==0&&(cells[j].k!=='w'||has(j))||ask&&!throughway(g,cells,j,ask))continue;
   const b=place(g,team,'gate',cells[j].x,cells[j].z);if(!b)continue;
   const a=cells[(j+1)%n],c=cells[(j+n-1)%n];b.gateFacing=Math.abs(a.x-c.x)>=Math.abs(a.z-c.z)?'north':'east';
   if(j!==k){cells[k].k='w';cells[j].k='g';}
   started();return true;
  }
  // no ground for a gate anywhere on this side: the people use the others. The last way out is never given up.
  if(cells.filter(c=>c.k==='g').length>1){cells[k].k='w';continue;}
  return false;
 }
 if(open.some(b=>b.type==='gate'))return false; // every gate stands before the first section closes a path
 const best=wallType(g,team),type=canPay(g,team,best,plan)?best:'palisade';if(!canPay(g,team,type,plan))return false;
 const first=Math.max(0,cells.findIndex(c=>c.k==='g'));
 for(let i=1;i<=n;i++){
  const k=(first+i)%n;if(cells[k].k!=='w'||has(k))continue;
  // stone where it can stand; stakes across a boggy stretch, or a people building in stone could never close its wall
  if(place(g,team,type,cells[k].x,cells[k].z)||type!=='palisade'&&canPay(g,team,'palisade',plan)&&place(g,team,'palisade',cells[k].x,cells[k].z)){started();return true;}
 }
 clearLine(g,team,plan);
 return false;
}
/** Trees and bushes on the line are felled by the people's own hands (ordinary gathering, real timber), a few at a time. */
function clearLine(g:Game,team:number,plan:RingPlan){
 let sent=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.workReason==='Clearing the line of the wall'&&u.order==='gather').length;
 const standing=new Set(g.state.buildings.filter(b=>b.team===team&&b.hp>0&&WALL_TYPES.has(b.type)).map(b=>cellKey(b.x,b.z)));
 let tries=0;
 for(const c of plan.cells){
  if(sent>=3)return;if(c.k==='n'||standing.has(cellKey(c.x,c.z)))continue;
  const node=[...g.state.trees,...g.state.forage].find(n=>n.amount>0&&Math.hypot(n.x-c.x,n.z-c.z)<2.4&&!nodeShunned(g,team,n.id));if(!node||g.state.units.some(u=>u.hp>0&&u.node===node))continue;
  const hands=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!isDependent(g,u)&&!u.jobLock&&!u.carry&&!u.foodRole&&u.job!=='food'&&['idle','gather'].includes(u.order)&&availableToPlanner(u)).sort((a,b)=>Math.hypot(a.x-node.x,a.z-node.z)-Math.hypot(b.x-node.x,b.z-node.z)).filter(u=>!(u.blockedTask===node.id&&(u.retryWorkAt??0)>g.state.time)).slice(0,4);if(!hands.length)continue;
  // the nearest who can really get at it; the nearest as the crow flies may stand on the other side of a cliff or the wall itself
  if(tries++>=6)return;const u=hands.find(u=>clearingApproach(g,u,node));if(!u)continue;
  u.order='gather';u.node=node;u.target=null;u.workReason='Clearing the line of the wall';g.invalidateRoute(u);sent++;
 }
}
/** The town's own line, bent round what stands in its way: the hall and every house or shop it held must still be inside, or the short way round is the wrong side of the town. */
function bendWide(g:Game,team:number,cells:RingPlan['cells'],start:number,len:number,judge=groundJudge(g,team)){
 const ring=ringsOf(g,team).find(p=>p.cells===cells),held:P[]=[...own(g,team).filter(o=>!OPEN_TYPES.has(o.type)&&!WALL_TYPES.has(o.type)&&insideLoop(cells,o.x,o.z)),...(ring?[{x:ring.cx,z:ring.cz}]:[])];
 return bendRound(g,team,cells,start,len,held,judge);
}
const settled=new WeakMap<RingPlan,number>();
/** Before the first section is laid the line is walked once: wherever a tree, a rock or wet ground stops a section, it goes round. */
function settleLine(g:Game,team:number,plan:RingPlan){
 if(g.state.time<(settled.get(plan)??-Infinity))return;settled.set(plan,g.state.time+120);
 const given=new Set<string>(),judge=groundJudge(g,team); // nothing is built meanwhile
 for(let turn=0;turn<12;turn++){
  const cells=plan.cells,n=cells.length,ok=cells.map(c=>c.k==='n'||given.has(cellKey(c.x,c.z))||g.placementIssue(c.k==='g'?'gate':'palisade',c.x,c.z,team)===null||g.state.buildings.some(b=>b.team===team&&b.hp>0&&WALL_TYPES.has(b.type)&&cellKey(b.x,b.z)===cellKey(c.x,c.z)));
  const start=ok.findIndex((v,k)=>v&&!ok[(k+1)%n]);if(start<0)return;
  let len=1;while(len<n-2&&!ok[(start+1+len)%n])len++;
  const gate=Array.from({length:len},(_,i)=>cells[(start+1+i)%n]).some(c=>c.k==='g'),wide=bendWide(g,team,cells,start,len,judge);
  // a long way round costs more than an axe: left as drawn, and the trees there are felled (clearLine)
  const fellable=Array.from({length:len},(_,i)=>cells[(start+1+i)%n]).every(c=>[...g.state.trees,...g.state.forage].some(t=>t.amount>0&&Math.hypot(t.x-c.x,t.z-c.z)<2.4));
  if(!wide||fellable&&wide.next.length>n+4){for(let i=0;i<len;i++){const c=cells[(start+1+i)%n];given.add(cellKey(c.x,c.z));}continue;}
  const {next}=wide;
  if(gate||!next.some(c=>c.k==='g')){const fresh=next.slice(n-wide.len).filter(c=>c.k==='w');const mid=fresh.length>>1,c=fresh.map((c,i)=>({c,i})).sort((p,q)=>Number(throughway(g,next,next.indexOf(q.c)))-Number(throughway(g,next,next.indexOf(p.c)))||Math.abs(p.i-mid)-Math.abs(q.i-mid))[0]?.c;if(c)c.k='g';}
  plan.cells=next;
 }
}
const reroutes=new WeakMap<object,Map<string,number>>();
/** A begun ring whose remaining cells can be paid for but not placed has been built across (a well, a stretched storehouse). Standing sections are all kept.
 * At most once every two minutes. */
export function rerouteRing(g:Game,team:number,hall:P,ts:TownWall):boolean{
 const plan=ts.ring;if(!plan?.started||!canPay(g,team,'gate',plan)||!canPay(g,team,'palisade',plan))return false;
 let m=reroutes.get(g.state);if(!m){m=new Map();reroutes.set(g.state,m);}
 const town=`${team}:${hall.x},${hall.z}`;if(g.state.time<(m.get(town)??-Infinity))return false;m.set(town,g.state.time+120);
 const cells=plan.cells,n=cells.length;
 const standing=new Set(g.state.buildings.filter(b=>b.team===team&&b.hp>0&&WALL_TYPES.has(b.type)).map(b=>cellKey(b.x,b.z)));
 const good=(k:number)=>cells[k].k==='n'||standing.has(cellKey(cells[k].x,cells[k].z));
 const judge=groundJudge(g,team);
 for(let start=0;start<n;start++){ // every blocked stretch is tried: one that cannot be bent must not hold up the others
  if(!good(start)||good((start+1)%n))continue;
  let len=1;while(len<n-2&&!good((start+1+len)%n))len++;
  const wide=bendWide(g,team,cells,start,len,judge);if(!wide)continue;
  // a gate that had to be let go stands inside the new line with a solid wall before it: it comes down, and another is marked where people can pass
  const next=wide.next;
  for(const c of cells){if(c.k!=='g')continue;const at=next.findIndex(o=>cellKey(o.x,o.z)===cellKey(c.x,c.z));
   if(at>=0&&throughway(g,next,at,'line')){next[at].k='g';continue;}
   const near=(ask:'ground'|'line')=>next.filter((o,k)=>o.k==='w'&&!standing.has(cellKey(o.x,o.z))&&throughway(g,next,k,ask)).sort((p,q)=>Math.hypot(p.x-c.x,p.z-c.z)-Math.hypot(q.x-c.x,q.z-c.z))[0],spot=near('ground')??near('line');
   if(!spot&&(at>=0||!next.some(o=>o.k==='g')))continue; // a poor gate is better than none
   if(at>=0)next[at].k='w';if(spot)spot.k='g';
   const old=g.state.buildings.find(b=>b.team===team&&b.hp>0&&b.type==='gate'&&cellKey(b.x,b.z)===cellKey(c.x,c.z));if(old){old.hp=0;old.dismantled=true;standing.delete(cellKey(c.x,c.z));g.state.walkDirty=true;}}
  plan.cells=next;if(team===0)g.banner('Auto work bent the wall line round a building that stood in its way',5);
  return true;
 }
 return false;
}
/** Towers by the gates once the ring is more than half up: one gate at a time, never more than the people can man. */
function stepTowers(g:Game,team:number,hall:P,town:TownWall):boolean{
 if(buildingEraIssue(g,'watchtower',team)!==null||!canPay(g,team,'watchtower'))return false;
 const towers=own(g,team).filter(b=>b.type==='watchtower'||b.type==='keep');
 if(towers.some(b=>!g.finished(b))||towers.filter(b=>insideLoop(town.ring!.cells,b.x,b.z)).length>=Math.floor(handsOf(g,team,hall).length/8))return false;
 const spot=towerSpot(g,team,true,town);return !!spot&&!!place(g,team,'watchtower',spot.x,spot.z);
}
/** What the people's own way of building adds to a closed line (fortStyle.ts): more towers, a ditch, a keep. One work at a time, and no more towers than hands to man them. */
function stepFort(g:Game,team:number,hall:P,plan:RingPlan):boolean{
 const works=own(g,team).filter(b=>['watchtower','keep','trench','moat'].includes(b.type)&&!g.finished(b)&&Math.hypot(b.x-plan.cx,b.z-plan.cz)<120);
 if(works.length){for(const b of works)if(!b.plannedCost&&!b.planPaused)manSite(g,team,b,hall);return true;}
 const hands=handsOf(g,team,hall).length;if(hands<R.townHands)return false;
 const towers=own(g,team).filter(b=>(b.type==='watchtower'||b.type==='keep')&&insideLoop(plan.cells,b.x,b.z)).length;
 for(const p of fortPieces(g,team,plan.cells)){if(p.type==='watchtower'&&towers>=Math.floor(hands/6)||p.why!=='gate tower'&&hands<12||!canPay(g,team,p.type,p.why==='keep'?undefined:plan))continue;if(layFortPiece(g,team,p,true))return true;} // manned at the next look, five seconds on
 return false;
}
/** A closed timber ring is faced anew in stone, one section at a time, by a people that has the craft and stone beyond what its next age asks. Never with an enemy near. */
function stepStone(g:Game,team:number,plan:RingPlan):boolean{
 if(fortStyle(g,team).wall!=='stonewall')return false;
 const spare=(g.tribe(team).stone||0)-(ageCostFor(g,(g.tribe(team).age||0)+1)?.stone||0);if(spare<BUILDINGS.stonewall.stone*5||!canPay(g,team,'stonewall'))return false;
 const line=new Set(plan.cells.filter(c=>c.k==='w').map(c=>cellKey(c.x,c.z))),timber=own(g,team).filter(b=>b.type==='palisade'&&g.finished(b)&&line.has(cellKey(b.x,b.z)));
 for(const old of timber){ // stakes standing in wet ground stay as they are
  if(!g.dryFoundation('stonewall',old.x,old.z))continue;
  const hp=old.hp;old.hp=0;if(place(g,team,'stonewall',old.x,old.z)){g.state.walkDirty=true;return true;}old.hp=hp;
 }
 return false;
}
/** A wall just closed is left closed for a while, and a wider one is marked out only when there is timber to raise a good part of it. Before, the first wall was hardly done when
 * a larger one lay open round it: to whoever looked on, no wall was ever finished. */
export const mayWiden=(g:Game,team:number,plan:Pick<RingPlan,'closedAt'>)=>plan.closedAt!==undefined&&g.state.time-plan.closedAt>=R.widenYears*yearSecondsOf(g.state)&&(g.tribe(team).wood||0)>=R.widenWood;
/** Town built outside a closed wall: count the solid buildings on either side of the line. */
function outgrown(g:Game,team:number,hall:P,plan:RingPlan):boolean{
 const inside=(x:number,z:number)=>insideLoop(plan.cells,x,z);
 let within=0,without=0;for(const b of own(g,team))if(g.finished(b)&&!OPEN_TYPES.has(b.type)&&!WALL_TYPES.has(b.type)&&Math.hypot(b.x-hall.x,b.z-hall.z)<=(plan.core??R.coreMetres)+R.growMetres)inside(b.x,b.z)?within++:without++;
 return without>=Math.max(4,within*.3);
}
/** A town's wall is built by the people of that town. Hands sent from another town are let go, and the nearest free ones of its own take the site. */
function manSite(g:Game,team:number,b:Building,hall:P){
 const on=g.state.units.filter(u=>u.hp>0&&u.team===team&&u.node===b);
 if(townsOf(g,team).length<2){if(!on.length)g.assignBuilders(b);return;}
 const local=new Set(handsOf(g,team,hall));let hands=0;
 for(const u of on){if(local.has(u)||Math.hypot(u.x-b.x,u.z-b.z)<40){hands++;continue;}if(u.order==='build'&&!u.buildOrder){u.order='idle';u.node=null;g.invalidateRoute(u);}}
 if(hands)return;
 const free=[...local].filter(u=>u.type==='worker'&&!u.militia&&!u.jobLock&&!u.carry&&!u.foodRole&&!u.buildOrder&&['idle','gather'].includes(u.order)&&availableToPlanner(u)).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z)||p.id-q.id);
 if(team===0){const crew=free.slice(0,2);if(crew.length)orderConstruction(g,b,crew);return;}
 for(const u of free.slice(0,2)){u.order='build';u.node=b;u.tx=b.x;u.tz=b.z;u.target=null;g.invalidateRoute(u);}
}
/** A section nobody of ours could walk to, tried more than once, stands on ground cut off from the town and from its gates: no raider comes that way either. It is counted as closed
 * and the goods come back, or four such sections would keep a whole wall open for years (seed 21, study of 2026-12-24). */
export function giveUpUnreachable(g:Game,team:number,plan:RingPlan):number{
 let n=0;const t=g.tribe(team);
 for(const c of plan.cells){if(c.k!=='w')continue;const b=g.state.buildings.find(b=>b.team===team&&b.hp>0&&b.build<1&&(b.type==='palisade'||b.type==='stonewall')&&cellKey(b.x,b.z)===cellKey(c.x,c.z));
  if(!b||b.build>.2||noWayTries(g,b)<2||g.state.units.some(u=>u.hp>0&&u.team===team&&u.type==='worker'&&!u.boat&&(g.buildingWorkReached(u,b)||!!g.interactionSpot(u,b))))continue;
  if(!b.plannedCost)for(const [k,v] of Object.entries(buildingCost(b.type,g,team)))if(k==='wood'||k==='stone')t[k]+=v??0;
  b.hp=0;c.k='n';n++;}
 if(n){g.state.walkDirty=true;g.workBoard.reset();}return n;
}
/** One pass of the wall work: gates and sections, then towers, then stone, then a wider ring for a town that has outgrown its first. */
function wallWork(g:Game,team:number,hall:P,ts:TownWall,danger:Danger){
 const plan=ts.ring!,rs=ringStatus(g,team,plan);
 if(rs.closed<1){
  if(rs.sites)giveUpUnreachable(g,team,plan);
  const limit=siteLimit(g,team,danger.level,hall);let placed=false;for(let i=limit;i>0;i--)if(stepRing(g,team,limit,ts))placed=true;else break;
  // a site whose builders were called away is manned again, and a stretch that cannot be built is bent even while another site is open
  const line=new Set(plan.cells.map(c=>cellKey(c.x,c.z)));for(const b of own(g,team))if(WALL_TYPES.has(b.type)&&line.has(cellKey(b.x,b.z))&&!g.finished(b)&&!b.plannedCost&&!b.planPaused)manSite(g,team,b,hall);
  if(!placed&&rs.sites<limit)rerouteRing(g,team,hall,ts);
  if(rs.closed>.5&&rs.gatesBuilt===rs.gates)stepTowers(g,team,hall,ts);
  return;
 }
 if(stepTowers(g,team,hall,ts)||danger.level>=DANGER_RULES.urgent)return;
 if(outgrown(g,team,hall,plan)&&mayWiden(g,team,plan)){const wider=planRing(g,team,hall,(plan.core??R.coreMetres)+R.growMetres);const held=(c:readonly P[])=>own(g,team).filter(b=>!OPEN_TYPES.has(b.type)&&!WALL_TYPES.has(b.type)&&insideLoop(c,b.x,b.z)).length;if(wider&&held(wider.cells)>held(plan.cells)){ts.ring=wider;if(team===0)g.banner('The town has outgrown its wall: a wider one is marked out',5);return;}}
 if(stepStone(g,team,plan))return;
 stepFort(g,team,hall,plan);
}
/** Is this spot kept clear for the planned wall (or a gate's approach)? Read by Game.findOpenSpot so a hut is not laid on the wall line. */
export function mindReserved(g:Game,team:number,x:number,z:number,type:BldType):boolean{
 if(WALL_TYPES.has(type))return false;const rings=ringsOf(g,team).filter(p=>p.started);if(!rings.length)return false;
 const d=BUILDINGS[type],hw=(d?.w??4)/2+RING_CELL/2+2.5,hd=(d?.d??4)/2+RING_CELL/2+2.5;
 return rings.some(plan=>plan.cells.some(c=>c.k!=='n'&&Math.abs(c.x-x)<hw+(c.k==='g'?3:0)&&Math.abs(c.z-z)<hd+(c.k==='g'?3:0)));
}
/** A watchtower stands inside the wall beside the main gate. Null when there is no ring or no ground there. */
export function towerSpot(g:Game,team:number,bareGatesOnly=false,town:TownWall|undefined=teamState(g,team)):P|null{
 const plan=town?.ring;if(!plan?.started)return null;
 const built=new Set(own(g,team).filter(b=>WALL_TYPES.has(b.type)).map(b=>cellKey(b.x,b.z)));
 const towers=own(g,team).filter(b=>b.type==='watchtower'||b.type==='keep'),guarded=(c:P)=>towers.some(b=>Math.hypot(b.x-c.x,b.z-c.z)<18);
 for(const gate of plan.cells.filter(c=>c.k==='g'&&!(bareGatesOnly&&guarded(c))).sort((a,b)=>Number(guarded(a))-Number(guarded(b)))){
  const len=Math.hypot(plan.cx-gate.x,plan.cz-gate.z)||1,ux=(plan.cx-gate.x)/len,uz=(plan.cz-gate.z)/len;
  for(const [along,side] of [[7,6],[7,-6],[9,8],[9,-8],[11,0],[6,10],[6,-10],[5,13],[5,-13],[13,5],[13,-5]]){
   const x=Math.round((gate.x+ux*along-uz*side)/2)*2,z=Math.round((gate.z+uz*along+ux*side)/2)*2;
   // a tower must not stand on, or lean against, a section that is still to be built: the line would have to bend round it
   const d=BUILDINGS.watchtower;if(plan.cells.some(c=>c.k!=='n'&&Math.abs(c.x-x)<d.w/2+RING_CELL/2+.6&&Math.abs(c.z-z)<d.d/2+RING_CELL/2+.6&&!built.has(cellKey(c.x,c.z))))continue;
   if(g.placementValid('watchtower',x,z,team))return{x,z};
  }
 }
 return null;
}

/* ---------- field blocks ---------- */
const fertility=(g:Game,x:number,z:number)=>habitatAt(g,x,z).crops*(.65+soilQuality(g,x,z)*.5)*(1+VOLCANO.good.more*ashSoil(g,x,z));
function blockFertility(g:Game,x:number,z:number,w:number,d:number){let s=0;for(const [i,j] of [[0,0],[-.3,-.3],[.3,-.3],[-.3,.3],[.3,.3]])s+=fertility(g,x+i*w,z+j*d);return s/5;}
/** Lay or extend a field so the society's fields form full, contiguous blocks. In order: stretch an existing field by one row (planExpansion,
 * real seed), else a new field edge to edge with an existing one, else a new block on the best fertile ground near the town. `deficit` is
 * the plots of field still wanted; one call adds at most one field or one row. Returns the plots added (0 when nothing could be done). */
export function layFieldBlock(g:Game,team:number,hall:P,deficit:number):number{
 if(deficit<=0||!g.tribe(team)?.alive)return 0;
 const base=BUILDINGS.farm,fields=fieldsOf(g,team),t=g.tribe(team),auto=sharedAuto(g,team),avoid=auto?abandonedFieldSpots(g):[];
 const rings=ringsOf(g,team);
 const clearOfRing=(x:number,z:number,w:number,d:number)=>!rings.some(plan=>plan.cells.some(c=>c.k!=='n'&&Math.abs(c.x-x)<w/2+RING_CELL/2+3&&Math.abs(c.z-z)<d/2+RING_CELL/2+3));
 // 1. stretch a standing field by one row, the stretch that best matches what is still wanted
 let best:{b:Building;axis:'w'|'d';gain:number;x:number;z:number;size:{w:number;d:number};rank:number}|null=null,stretchable=false;
 for(const b of fields){
  if(!g.finished(b)||b.shape||b.expansion)continue;
  for(const axis of ['w','d'] as const){
   const side=Math.round(b[axis]/base[axis]),other=axis==='w'?b.d/base.d:b.w/base.w;if(side>=R.fieldSide)continue;
   const size={w:b.w,d:b.d};size[axis]=b[axis]+base[axis];
   if(!validPlot('farm',size))continue;
   if(other>deficit+2)continue;
   const funded=g.canAfford(team,expansionCost(b,size)); // a row may overshoot what is wanted by at most two plots: a full block beats a ragged one
   // the new row may go on either side (the field's centre moves half a row) or be split between both, whichever ground is free
   for(const shift of [1,-1,0]){
    const x=b.x+(axis==='w'?shift*base.w/2:0),z=b.z+(axis==='d'?shift*base.d/2:0);
    if(g.placementIssue('farm',x,z,team,size,b.id)!==null||!clearOfRing(x,z,size.w,size.d))continue;
    // the largest standing field first (finish a block before growing another), and its shorter side (toward a square)
    // A blocked rectangle is not a reason to wait for seeds. Compare both
    // edges and the split extension using the soil under the proposed field.
    stretchable=true;
    if(!funded)break;
    const rank=plotArea(b)*10-side+blockFertility(g,x,z,size.w,size.d);
    if(!best||rank>best.rank)best={b,axis,gain:other,x,z,size,rank};
   }
  }
 }
 if(best){
  // the same payment and crop bookkeeping as plotExpansion.planExpansion's field branch, with the centre moved toward the free side
  const b=best.b,cost=expansionCost(b,best.size),oldArea=plotArea(b),newArea=plotArea({...b,...best.size});
  if(g.canAfford(team,cost)){g.spend(team,cost);if(b.crop){b.crop.planted*=oldArea/newArea;b.crop.tended*=oldArea/newArea;}
   b.x=best.x;b.z=best.z;b.w=best.size.w;b.d=best.size.d;g.state.walkDirty=true;g.workBoard.reset();return best.gain;}
 }
 if(stretchable&&deficit<R.fieldSide)return 0; // a row could be added once seed allows: wait for it rather than start a stray plot
 // a field still being laid out is finished (and then stretched) before another is begun, unless much more is wanted
 if(fields.some(b=>!g.finished(b))&&deficit<R.fieldSide)return 0;
 const seeds=t.seeds||0;
 for(let k=Math.max(1,Math.min(R.fieldSide,Math.floor(Math.sqrt(deficit+1))));k>=1;k--){
  const w=base.w*k,d=base.d*k,size={w,d};
  if((team===0||auto)&&seeds<(buildingCost('farm',g,team,size).seeds||0))continue;
  const cands:{x:number;z:number;v:number}[]=[];
  const consider=(x:number,z:number,bonus:number)=>{
   if(avoid.some(a=>Math.hypot(a.x-x,a.z-z)<FIELD_SITE_RULES.avoidMetres)||!clearOfRing(x,z,w,d))return;
   if(Math.max(Math.abs(x-hall.x)-w/2,Math.abs(z-hall.z)-d/2)<R.fieldStandoff&&Math.hypot(x-hall.x,z-hall.z)<R.fieldStandoff+w/2)return;
   if(!g.placementValid('farm',x,z,team,size))return;
   cands.push({x,z,v:blockFertility(g,x,z,w,d)+bonus-Math.hypot(x-hall.x,z-hall.z)/250});
  };
  // 2. edge to edge with a standing field (flush with either end, or centred)
  for(const f of fields)for(const [sx,sz] of [[1,0],[-1,0],[0,1],[0,-1]])for(const slide of [-1,0,1]){
   const x=f.x+sx*(f.w+w)/2+(sz?slide*(f.w-w)/2:0),z=f.z+sz*(f.d+d)/2+(sx?slide*(f.d-d)/2:0);
   consider(Math.round(x*100)/100,Math.round(z*100)/100,.5);
  }
  // 3. a new block on the best fertile ground near the town
  // Exhaust reachable adjoining sites before looking farther away. An
  // inaccessible neighbour must not prevent trying a new block.
  const build=()=>{
   cands.sort((a,b)=>b.v-a.v||a.x-b.x||a.z-b.z);
   let tries=0;
   for(const c of cands){
    if(tries++>=8)break;
    if((team!==0||g.state.worldOptions?.flowFieldVersion===1)&&!siteReachable(g,hall,c))continue;
    const before=g.state.buildings.length;
    if(g.placeBuilding('farm',c.x,c.z,team,size)&&g.state.buildings.length>before)return true;
   }
   return false;
  };
  if(build())return k*k;
  cands.length=0;
  {
   const reach=auto&&g.popNow(team)>=30?80:isRivalTeam(team)?68:52;
   for(let r=R.fieldStandoff+w/2;r<=reach;r+=4)for(let i=0;i<16;i++){const a=i*Math.PI/8+(r%8?Math.PI/16:0);consider(Math.round((hall.x+Math.cos(a)*r)/2)*2,Math.round((hall.z+Math.sin(a)*r)/2)*2,0);}
  }
  if(build())return k*k;
 }
 return 0;
}

/* ---------- projects, review, report ---------- */
const pctOf=(x:number)=>Math.round(clamp01(x)*100);
export function proposeProjects(g:Game,team:number,f:MindFacts,rivals:readonly Rival[]):Project[]{
 const t=g.tribe(team),out:Project[]=[],ts=teamState(g,team),hall=hallOf(g,team),sat=satisfaction(f);
 const add=(p:Omit<Project,'feasible'|'acts'>&{feasible?:boolean;acts?:boolean})=>out.push({feasible:!p.blocked,acts:false,...p});
 const safe=f.yearSeconds*MIND_RULES.fedYearShare;
 add({id:'larder',goal:'survive',title:'Fill the larder',progress:clamp01(f.foodSeconds/safe),target:Math.round(safe),unit:'s of food in store',cost:{},gain:.5,reason:sat.survive.why});
 add({id:'housing',goal:'grow',title:'House the people',progress:clamp01(f.beds/Math.max(1,f.pop+3)),target:f.pop+3,unit:'beds',cost:{wood:BUILDINGS.hut.wood},gain:.4,reason:sat.grow.why});
 const need=fieldNeed(g,team);
 add({id:'fields',goal:'produce',title:'Lay full field blocks',progress:clamp01(f.fieldArea/f.fieldNeed),target:f.fieldNeed,unit:'plots of field',cost:{seeds:4*Math.max(0,f.fieldNeed-f.fieldArea)},gain:.6,acts:true,
  blocked:(t.cultivated?.length||0)===0?'no crop is cultivated yet':undefined,reason:`a year's eating asks ${need.food} plots; ${f.adults} adults can keep ${need.hands}`});
 const plan=ts?.ring??(hall?planRing(g,team,hall):null),rs=plan?ringStatus(g,team,plan):null;
 if(rs&&plan){
  const left=rs.open+rs.sites,wood=left*BUILDINGS.palisade.wood+(rs.gates-rs.gatesBuilt)*BUILDINGS.gate.wood;
  add({id:'enclose',goal:'secure',title:'Enclose the town',progress:rs.closed,target:rs.total,unit:'sections of the ring closed',cost:{wood},gain:.5,acts:true,begun:!!plan.started,
   blocked:f.pop<R.minPeople?'too few people to spare for a wall':(t.wood||0)<BUILDINGS.gate.wood+R.woodSlack&&rs.closed<1?'not enough timber for the next section':undefined,
   reason:`${rs.total} sections round the town${rs.natural?`, ${rs.natural} closed by water or cliff`:''}, ${rs.gates} gates; ${left} still open`});
 }
 const wantArmed=Math.max(2,Math.ceil(f.adults*MIND_RULES.guardShare));
 add({id:'guard',goal:'secure',title:'Keep a guard',progress:clamp01(f.armed/wantArmed),target:wantArmed,unit:'armed adults',cost:{wood:20},gain:.35,blocked:f.adults<6?'too few adults to arm':undefined,reason:f.threat>0?'enemies are known':'a town without arms invites a raid'});
 add({id:'workshops',goal:'produce',title:'Raise more kinds of workplace',progress:clamp01(f.workplaces/(4+2*f.age)),target:4+2*f.age,unit:'kinds of workplace',cost:{wood:40},gain:.3,reason:sat.produce.why});
 add({id:'methods',goal:'advance',title:f.age<5?'Master the methods of the next age':'Keep every method in use',progress:clamp01(f.own.demonstratedPractices??0),target:100,unit:'%',cost:{},gain:.5,reason:sat.advance.why});
 add({id:'trade',goal:'reach',title:'Trade with known peoples',progress:clamp01(f.own.usefulTrade??0),target:100,unit:'%',cost:{},gain:.4,blocked:rivals.length?undefined:'no other people is known to trade with',reason:`${rivals.length} known people${rivals.length===1?'':'s'}`});
 add({id:'works',goal:'reach',title:'Raise works that are seen from afar',progress:clamp01(f.own.civicWorks??0),target:100,unit:'%',cost:{wood:80,stone:40},gain:.35,reason:`civic works at ${pctOf(f.own.civicWorks??0)}% of renown`});
 add({id:'settle',goal:'reach',title:'Found a daughter hall',progress:clamp01((f.halls-1)/3),target:3,unit:'daughter halls',cost:{wood:100,food:200},gain:.3,blocked:f.pop<20?'too few people to send a founding party':undefined,reason:`${f.halls} hall${f.halls===1?'':'s'} stand`});
 add({id:'terms',goal:'dominate',title:'Bring a rival to terms',progress:clamp01(f.subjects/2),target:2,unit:'peoples under terms',cost:{food:300},gain:.4,blocked:!rivals.length?'no rival is known':f.armed<6?'too few armed adults to press anyone':undefined,reason:sat.dominate.why});
 return out;
}
export type Assessment={facts:MindFacts;standing:Standing;goals:GoalState[];scored:Scored[];rivals:Rival[]};
/** Measure, rank and score for one society. Pure read. */
export function assess(g:Game,team:number):Assessment{
 const facts=measure(g,team),rivals=knownRivals(g,team),s=standing(ownView(g,team),rivals),goals=goalStates(facts,mindTemperament(g.state.seed,team),s);
 return{facts,standing:s,goals,rivals,scored:scoreProjects(proposeProjects(g,team,facts,rivals),goals,g.state.seed,team,g.state.time)};
}
/** Why the wall waits, or null when it may be worked on now. Bread always comes first; then there must be something to fear (or a wall already begun); homes come before it
 * unless a host is on the way. */
export function wallsCanWait(f:MindFacts,begun=false,/** share of the line already closed */closed=0):string|null{
 const half=begun&&closed>=R.finishFrom&&closed<1;
 if(f.foodSeconds<(f.threat>=DANGER_RULES.urgent||half?300:450))return 'food comes first';
 if(!begun&&f.threat<DANGER_RULES.wallFrom)return 'nothing near is worth a wall';
 if(f.beds<f.pop&&f.threat<DANGER_RULES.urgent&&!half)return 'homes come first';
 return null;
}
/** A rival may break new ground whenever its measured area is short, unless a field is still being laid. The older count of farm buildings read one stretched field as one farm. */
const fieldAllowed=(g:Game,team:number)=>rivalCanInvest(g,team,'farm')||!isStoneCamp(g.state,team)&&g.canAfford(team,buildingCost('farm',g,team))&&!fieldsOf(g,team).some(b=>!g.finished(b)||b.expansion);
/** One society's review: re-plan the ring until it is begun, update the committed agenda, then carry out the works the mind owns. */
export function reviewMind(g:Game,team:number):Commitment[]{
 const state=ensureMindState(g.state),ts=state.teams[String(team)]??(state.teams[String(team)]={agenda:[],reviewAt:0});
 const hall=hallOf(g,team);
 if(ts.ring?.started&&!insideLoop(ts.ring.cells,ts.ring.cx,ts.ring.cz))delete ts.ring; // a line bent to the wrong side of the town by an earlier version is drawn anew
 if(hall&&!ts.ring?.started){const plan=g.popNow(team)>=R.minPeople&&!fortStyle(g,team).past?planRing(g,team,hall,ts.ring?.core):null;if(plan)ts.ring=plan;else delete ts.ring;}
 if(hall)noteAlarm(g,team,hall,ts);
 const a=assess(g,team),{agenda}=reviewAgenda(ts.agenda,a.scored,g.state.time);ts.agenda=agenda;
 if(!mindActs(g,team))return agenda;
 reviewStrategy(g,team,a.facts);
 if(!hall)return agenda;
 // the years ahead: what every work would bring this people, and in what order (ahead.ts). The planners read it until the next review.
 {const plan=ts.ring,rs=plan?ringStatus(g,team,plan):null,need=fieldNeed(g,team);
  lookAhead(g,team,ts,{hall,ring:plan&&rs?{plan,closed:rs.closed,total:rs.total,left:rs.open+rs.sites,gatesLeft:rs.gates-rs.gatesBuilt}:null,danger:a.facts.threat,field:{area:a.facts.fieldArea,perPlot:need.perPlot,grain:grainShare(fieldsOf(g,team))},temper:mindTemperament(g.state.seed,team)});}
 const on=(id:string)=>agenda.some(c=>c.id===id);
 // A wall is raised by a people with bread in store and a reason to fear, and one in real danger does not weigh it against its other works.
 const review=(at:P,town:TownWall,danger:Danger,willing:boolean,facts:MindFacts)=>{
  const ring=town.ring;if(!ring)return;
  if(ring.started&&openWay(g,team,ring.cells,at)!==null&&team===0)g.banner('The wall had shut people out: a way through was opened for a gate',6);
  if(ring.closedAt===undefined&&ringStatus(g,team,ring).closed>=1){ring.closedAt=g.state.time;if(team===0)g.banner('The wall round the town is closed: every way in is through a gate',6);}
  const fed=seasonSafe(g,team,450)?{...facts,foodSeconds:Math.max(facts.foodSeconds,450)}:facts; // raw food in the house is food (autoWorth.ts)
  // A wall once begun is finished, whatever else the council takes up next. Whether to begin one is asked of the years ahead (ahead.ts): it is one work among all, worth what it keeps safe.
  const due=(willing||!!ring.started||danger.level>=.4)&&wallsCanWait(fed,!!ring.started,ring.started?ringStatus(g,team,ring).closed:0)===null;
  const seen=at===hall?judged(g,team,'wall'):null,rank=seen?placeInPlan(g,team,'wall'):-1,called=rank>=0&&(rank<=1||!!ring.started)&&mayLeave(g,team,450,2,45);
  const go=ring.started||!seen?due||called:called||danger.level>=DANGER_RULES.urgent&&due;
  wallPass(g).set(`${team}:${at.x},${at.z}`,{at:g.state.time+R.wallSeconds,danger,go,hall:at,town});
  if(go)wallWork(g,team,at,town,danger);
 };
 for(const key of [...wallPass(g).keys()])if(key.startsWith(`${team}:`))wallPass(g).delete(key); // a hall lost since the last look has no wall to work on
 review(hall,ts,dangerOf(g,team,hall,ts),on('enclose'),a.facts);
 reviewTowns(g,team,ts,(at,town,danger)=>review(at,town,danger,true,{...a.facts,threat:danger.level}));
 // Rival fields: the same need the report shows, laid as blocks. The player's field timing stays with planPlayerFoodField (seed, season), which lays blocks through layFieldBlock.
 // Feeding is not left to the agenda's competition: like the roll it replaces (farms < foodFields), a rival lays field whenever its fields fall short of its need.
 if(isRivalTeam(team)&&!sharedAuto(g,team)&&a.facts.fieldArea+.5<a.facts.fieldNeed&&fieldAllowed(g,team))layFieldBlock(g,team,hall,a.facts.fieldNeed-a.facts.fieldArea);
 return agenda;
}
/** The other towns: each remembers its own raids and draws its own line, with its own people. Bread and beds are judged for the whole society, whose stores it shares. */
function reviewTowns(g:Game,team:number,ts:MindTeam,work:(hall:Building,town:TownWall,danger:Danger)=>void){
 const others=townsOf(g,team).slice(1);
 if(ts.towns){for(const id of Object.keys(ts.towns))if(!others.some(h=>String(h.id)===id))delete ts.towns[id];if(!Object.keys(ts.towns).length)delete ts.towns;}
 for(const hall of others){
  const town=ts.towns?.[String(hall.id)]??{},people=handsOf(g,team,hall).length;noteAlarm(g,team,hall,town);
  if(town.ring?.started&&!insideLoop(town.ring.cells,town.ring.cx,town.ring.cz))delete town.ring;
  const danger=dangerOf(g,team,hall,town,people);
  if(!town.ring?.started){const plan=people>=R.townHands&&danger.level>=DANGER_RULES.wallFrom?planRing(g,team,hall,town.ring?.core):null;if(plan)town.ring=plan;else delete town.ring;}
  if(!town.ring&&town.alarmAt===undefined)continue;
  (ts.towns??={})[String(hall.id)]=town;work(hall,town,danger);
 }
}
/** Between reviews: the last review's leave to build, and when to look again, for each town. Not saved; a loaded game asks the next review. */
type Pass={at:number;danger:Danger;go:boolean;hall:P;town:TownWall};
const passes=new WeakMap<object,Map<string,Pass>>();
const wallPass=(g:Game)=>{let m=passes.get(g.state);if(!m)passes.set(g.state,m=new Map());return m;};
/** Every society, each on its own 20 s review (staggered by team so they do not all think in one step). */
export function tickMind(g:Game){
 const state=g.state.mind;if(!state||g.state.ended)return;
 for(const t of g.state.tribes){
  if(!t||t.id===3||!t.alive)continue;
  const ts=state.teams[String(t.id)]??(state.teams[String(t.id)]={agenda:[],reviewAt:g.state.time+2+(t.id%5)*3});
  if(g.state.time<ts.reviewAt){ // a wall under way is looked at more often, so its builders are not idle between reviews
   for(const [key,p] of wallPass(g))if(p.go&&g.state.time>=p.at&&key.startsWith(`${t.id}:`)&&p.town.ring?.started&&mindActs(g,t.id)){p.at=g.state.time+R.wallSeconds;wallWork(g,t.id,p.hall,p.town,p.danger);}
   continue;
  }
  ts.reviewAt=g.state.time+MIND_RULES.reviewSeconds;
  reviewMind(g,t.id);
 }
}
/** The society's own account of itself: aim, committed projects with progress, one-line reasons. Pure read (the agenda shown is the saved one;
 * before the first review it is what the next review would commit to). */
export function mindReport(g:Game,team:number):MindReport|null{
 if(!g.tribe(team)?.alive)return null;
 const a=assess(g,team),saved=teamState(g,team)?.agenda,agenda=saved?.length?saved:reviewAgenda([],a.scored,g.state.time).agenda;
 const report=buildReport(team,mindTemperament(g.state.seed,team),a.standing,a.goals,a.scored,agenda,id=>g.tribe(id)?.name??'another people'),seen=foresightOf(g,team);
 return seen?{...report,now:seen.line}:report;
}
/** What `viewer` can tell of another society's aim, from the buildings it has reports of and nothing else. Null when nothing has been seen. */
export function apparentAim(g:Game,viewer:number,subject:number):{aim:string;seen:number;observedAt:number}|null{
 const seen=new Map<number,{type:string;at:number}>();
 for(const p of g.state.structureReports||[]){if(informationOwner(p,p.observer)!==viewer||p.site.team!==subject||!p.active||p.site.hp<=0||p.observedAt>g.state.time)continue;
  const old=seen.get(p.site.id);if(!old||old.at<p.observedAt)seen.set(p.site.id,{type:p.site.type,at:p.observedAt});}
 if(!seen.size)return null;
 const n=(pred:(t:string)=>boolean)=>[...seen.values()].filter(s=>pred(s.type)).length;
 const walls=n(t=>WALL_TYPES.has(t)),guard=n(t=>t==='watchtower'||t==='barracks'||t==='keep'),fields=n(t=>t==='farm'),homes=n(t=>HOME_TYPES.has(t)),halls=n(t=>t==='townhall');
 const works=n(t=>!WALL_TYPES.has(t)&&!HOME_TYPES.has(t)&&!['farm','townhall','watchtower','barracks','keep','warehouse','hearth'].includes(t));
 const rows:[string,number][]=[[`securing their town (${walls} wall sections, ${guard} guard works seen)`,walls*.5+guard*2],[`feeding more mouths (${fields} fields seen)`,fields*1.2],[`growing (${homes} homes seen)`,homes],[`building up their crafts (${works} workplaces seen)`,works*1.1],[`reaching outward (${halls} halls seen)`,halls>1?halls*3:0]];
 rows.sort((a,b)=>b[1]-a[1]);
 return{aim:rows[0][1]>0?`They appear to be ${rows[0][0]}`:'Too little has been seen to tell what they are about',seen:seen.size,observedAt:Math.max(...[...seen.values()].map(s=>s.at))};
}
