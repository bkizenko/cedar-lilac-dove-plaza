/** Society mind, runtime glue. Measures `MindFacts` for ANY society from its own stores, people and buildings and from what it has observed
 * of others (retained structure reports, the same custody rule the prestige panel uses), runs the pure core (mind/core.ts), keeps the
 * committed agenda in `state.mind`, and carries the agenda out through the game's ordinary commands: placeBuilding and planExpansion, paid
 * from real stock, judged by placementIssue like any hand-placed building. No goods, people, sight or knowledge are created here.
 * Slice 1 acts on two projects (the town wall ring, contiguous field blocks); the others are measured, ranked and explained while the
 * planners that already own them (autoGrowth, autoDefence, rivalTick, societyRuntime) keep carrying them out. */
import type {Game} from '../sim';
import type {BldType,Building} from '../types';
import {BUILDINGS} from '../constants';
import {buildingCost} from '../construction';
import {reserveSeconds,foodDemand,isDependent,farmHarvestEstimate} from '../settlement';
import {yearSecondsOf,simulationDaySeconds} from '../calendarPacing';
import {plotArea,expansionCost,validPlot} from '../plots';
import {habitatAt,soilQuality} from '../ecology';
import {siteReachable} from '../settlements/siteReach';
import {abandonedFieldSpots,autoFieldRules,FIELD_SITE_RULES} from '../sitePreparation';
import {isRivalTeam} from '../factions';
import {isStoneCamp} from '../stoneStages';
import {rivalCanInvest} from '../rivalDevelopment';
import {buildingEraIssue} from '../methodGates';
import {campaignsAgainst} from '../rivalInvasion';
import {informationOwner} from '../informationCustody';
import {civicPrestige} from '../civicPrestige';
import {settledWarPrestige} from '../warPrestige';
import {gamePrestigeView} from '../prestigeGame';
import {ownPrestigeView,prestigeCurve,usefulTradeCount,PRESTIGE_SCORE_RULES,type PrestigeFacts,type PrestigeView,type PrestigeComponent} from '../prestigeScore';
import {clamp01} from '../rulerCore';
import {MIND_RULES,mindTemperament,standing,goalStates,scoreProjects,reviewAgenda,buildReport,satisfaction,type MindFacts,type Project,type Rival,type MindReport,type Scored,type Standing,type GoalState,type Commitment} from './core';
import {ringCells,offsetHull,insideHull,pickGates,RING_CELL,type P} from './ring';
import {ensureMindState,type MindTeam,type RingPlan} from './state';
import {strategyOf} from '../strategy/state';
import {reviewStrategy} from '../strategy/runtime';

export const MIND_RUNTIME={/** buildings this near the hall are the town core the wall goes round */coreMetres:34,/** room left between the outermost footprint and the wall, so the town can still add a row of homes inside it */ringMargin:9,/** a wall is planned round a settled town, not round a camp: this many core buildings and people */minCoreBuildings:5,minPeople:10,woodSlack:12,
 /** a new field block keeps this far from the hall so the town has room inside its wall */fieldStandoff:20,/** largest single field: this many base plots per side (fieldArea.ts lays 3x3 fields) */fieldSide:3,
 /** plots of field one adult can keep (fieldCrewSlots puts three row places on a plot; a season's work is shared) */plotsPerAdult:1,defaultPlotYield:180} as const;
const R=MIND_RUNTIME;
const OPEN_TYPES=new Set<string>(['farm','pen','quarry','lumber','grove','dock','bridge','trench','moat','cairn','cornerstone','snare','vineyard','aqueduct','canal','threshingFloor']);
const WALL_TYPES=new Set<string>(['palisade','stonewall','gate']);
const HOME_TYPES=new Set<string>(['hut','house']);
export const mindOn=(g:Game)=>g.state.mind?.version===1;
/** Does the mind carry out works for this society? Every society except raiders; the player's only while Auto work is on. */
export const mindActs=(g:Game,team:number)=>mindOn(g)&&team!==3&&!g.state.ended&&!!g.tribe(team)?.alive&&(team!==0||g.state.autoWorkEnabled===true);
const teamState=(g:Game,team:number):MindTeam|undefined=>g.state.mind?.teams[String(team)];
const own=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.hp>0);
export function hallOf(g:Game,team:number):P|null{
 const hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(hall)return hall;
 if(team===0)return g.state.buildings.find(b=>b.team===0&&b.type==='hearth'&&b.hp>0&&g.finished(b))??g.campOf(0)??null;
 return g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0)??null;
}
const adultsOf=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type!=='leader'&&!u.prisoner&&!isDependent(g,u));
const armed=(u:{militia?:boolean;type:string})=>!!u.militia||!['worker','leader'].includes(u.type);

/* ---------- fields: measured area and need ---------- */
export const fieldsOf=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0);
export const fieldArea=(g:Game,team:number,list=fieldsOf(g,team))=>list.reduce((n,b)=>n+plotArea(b),0);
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
 const foes=g.state.tribes.some(o=>o&&o.alive&&o.id!==team&&o.id!==3&&g.isFoe(team,o.id)),marching=campaignsAgainst(g,team).length>0;
 const need=fieldNeed(g,team),ring=teamState(g,team)?.ring;
 let subjects=0;if(team===0)for(const o of g.state.tribes)if(o&&isRivalTeam(o.id)&&o.alive&&o.peaceTerm)subjects++;
 return{time:g.state.time,yearSeconds:yearSecondsOf(g.state),pop,adults:adults.length,foodSeconds:reserveSeconds(g,team),warmth:(fire?1:.3)*(.4+.6*wood),beds:g.popCap(team),
  ringClosed:ring?ringStatus(g,team,ring).closed:0,armed:adults.filter(armed).length,towers:fin.filter(b=>b.type==='watchtower'||b.type==='keep').length,threat:clamp01((foes?.4:0)+(marching?.6:0)),
  fieldArea:fieldArea(g,team),fieldNeed:need.need,workplaces:new Set(fin.filter(b=>!HOME_TYPES.has(b.type)&&!WALL_TYPES.has(b.type)&&b.type!=='farm'&&b.type!=='townhall').map(b=>b.type)).size,age:t.age||0,
  own:ownShare,halls:fin.filter(b=>b.type==='townhall').length,subjects};
}

/* ---------- the town wall ring ---------- */
const cellKey=(x:number,z:number)=>`${Math.round(x/RING_CELL)},${Math.round(z/RING_CELL)}`;
const corners=(b:{x:number;z:number;w:number;d:number})=>[{x:b.x-b.w/2,z:b.z-b.d/2},{x:b.x+b.w/2,z:b.z-b.d/2},{x:b.x-b.w/2,z:b.z+b.d/2},{x:b.x+b.w/2,z:b.z+b.d/2}];
/** Footprint corners of the town core: every standing non-field building near the hall, then anything of the society's (a near field, a far
 * hut) that the wall line would otherwise cut through, so the ring goes round it instead. */
export function townCore(g:Game,team:number,hall:P):{points:P[];buildings:number}{
 const mine=own(g,team).filter(b=>!WALL_TYPES.has(b.type)),inCore=new Set<Building>();
 for(const b of mine)if(!OPEN_TYPES.has(b.type)&&Math.hypot(b.x-hall.x,b.z-hall.z)<=R.coreMetres)inCore.add(b);
 const pts=()=>[...corners({x:hall.x,z:hall.z,w:6,d:6}),...[...inCore].flatMap(corners)];
 const buildings=inCore.size;
 for(let pass=0;pass<3;pass++){
  const hull=offsetHull(pts(),R.ringMargin+4);let added=false;
  for(const b of mine){if(inCore.has(b)||b.type==='dock'||b.type==='bridge'||Math.hypot(b.x-hall.x,b.z-hall.z)>R.coreMetres*1.8)continue;
   if(corners(b).some(c=>insideHull(hull,c))){inCore.add(b);added=true;}}
  if(!added)break;
 }
 return{points:pts(),buildings};
}
/** Ground nature already closes: open water, or a slope too steep to walk. */
function naturalBarrier(g:Game,x:number,z:number):boolean{
 if(!g.dryFoundation('palisade',x,z))return true;
 const h=g.height(x,z),grade=Math.max(Math.abs(g.height(x+2,z)-h),Math.abs(g.height(x-2,z)-h),Math.abs(g.height(x,z+2)-h),Math.abs(g.height(x,z-2)-h))/2;
 return grade>1;
}
/** Plan the ring: the hull of the town core plus a margin on the 4 m section grid, water and cliffs counted as closed, and gates where the
 * people actually cross the line (worn trails, the bearings of fields and outlying workplaces). Pure read. */
export function planRing(g:Game,team:number,hall:P):RingPlan|null{
 const core=townCore(g,team,hall);if(core.buildings<R.minCoreBuildings)return null;
 const loop=ringCells(core.points,R.ringMargin);if(loop.length<12)return null;
 const natural=loop.map(c=>naturalBarrier(g,c.x,c.z)),n=loop.length,traffic=new Array<number>(n).fill(0);
 const hull=offsetHull(core.points,R.ringMargin);
 for(const t of g.state.trails||[]){if(t.x===undefined||t.z===undefined||Math.hypot(t.x-hall.x,t.z-hall.z)>R.coreMetres*2.2)continue;
  for(let k=0;k<n;k++)if(Math.abs(loop[k].x-t.x)<4&&Math.abs(loop[k].z-t.z)<4)traffic[k]+=t.wear;}
 const bearing=(p:P)=>Math.atan2(p.z-hall.z,p.x-hall.x),angles=loop.map(bearing);
 for(const b of own(g,team)){
  if(WALL_TYPES.has(b.type)||insideHull(hull,b))continue;
  const a=bearing(b);let best=0,bd=Infinity;
  for(let k=0;k<n;k++){let d=Math.abs(angles[k]-a);if(d>Math.PI)d=2*Math.PI-d;if(d<bd){bd=d;best=k;}}
  traffic[best]+=b.type==='farm'?2*plotArea(b):2;
 }
 // the same use spread to the two neighbours, so a gate sits in the middle of a busy stretch rather than at its edge
 const smooth=traffic.map((v,k)=>v+.5*(traffic[(k+1)%n]+traffic[(k+n-1)%n]));
 const count=n<28?2:n<52?3:4,gates=pickGates(smooth,natural.map(x=>!x),count,Math.max(4,Math.floor(n/(count+1))));
 return{cx:hall.x,cz:hall.z,plannedAt:g.state.time,cells:loop.map((c,k)=>({x:c.x,z:c.z,k:natural[k]?'n' as const:gates.includes(k)?'g' as const:'w' as const}))};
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
 return buildingEraIssue(g,'stonewall',team)===null&&(t.stone||0)>=BUILDINGS.stonewall.stone*5?'stonewall':'palisade';
}
const canPay=(g:Game,team:number,type:BldType)=>isRivalTeam(team)?rivalCanInvest(g,team,type):g.canAfford(team,buildingCost(type,g,team))&&(g.tribe(team).wood||0)>=(buildingCost(type,g,team).wood||0)+R.woodSlack;
function place(g:Game,team:number,type:BldType,x:number,z:number):Building|null{
 const before=g.state.buildings.length;
 if(!g.placementValid(type,x,z,team)||!g.placeBuilding(type,x,z,team)||g.state.buildings.length===before)return null;
 return g.state.buildings[g.state.buildings.length-1];
}
/** Lay the next piece of the ring: every gate first (so no wall is ever raised across the people's way), then wall sections one after
 * another from the main gate round, each joining the last. One open site at a time. Returns true when something was placed. */
export function stepRing(g:Game,team:number):boolean{
 const ts=teamState(g,team),plan=ts?.ring;if(!plan||!mindActs(g,team))return false;
 const at=new Map<string,Building>();for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&WALL_TYPES.has(b.type))at.set(cellKey(b.x,b.z),b);
 const cells=plan.cells,n=cells.length,has=(k:number)=>at.get(cellKey(cells[k].x,cells[k].z));
 if(cells.some((_,k)=>{const b=has(k);return !!b&&!g.finished(b);}))return false;
 const started=()=>{if(!plan.started){plan.started=true;if(team===0)g.banner(`Auto work began a wall round the town: ${cells.filter(c=>c.k==='w').length} sections and ${cells.filter(c=>c.k==='g').length} gates`,5);}};
 for(let k=0;k<n;k++){
  if(cells[k].k!=='g'||has(k))continue;
  if(!canPay(g,team,'gate'))return false;
  // the planned cell, else the nearest wall cell along the line that takes a gate
  for(const step of [0,1,-1,2,-2,3,-3]){
   const j=(k+step+n)%n;if(step!==0&&(cells[j].k!=='w'||has(j)))continue;
   const b=place(g,team,'gate',cells[j].x,cells[j].z);if(!b)continue;
   const a=cells[(j+1)%n],c=cells[(j+n-1)%n];b.gateFacing=Math.abs(a.x-c.x)>=Math.abs(a.z-c.z)?'north':'east';
   if(j!==k){cells[k].k='w';cells[j].k='g';}
   started();return true;
  }
  return false; // no ground for this gate yet: wait rather than wall the way shut
 }
 const type=wallType(g,team);if(!canPay(g,team,type))return false;
 const first=Math.max(0,cells.findIndex(c=>c.k==='g'));
 for(let i=1;i<=n;i++){
  const k=(first+i)%n;if(cells[k].k!=='w'||has(k))continue;
  if(place(g,team,type,cells[k].x,cells[k].z)){started();return true;}
 }
 return false;
}
const reroutes=new WeakMap<object,Map<number,number>>();
/** A begun ring whose remaining cells can be paid for but not placed has been built across (a well, a stretched storehouse) or meets ground it
 * cannot take. Each blocked stretch is bent outward round the obstacle: the shortest edge-joined run of free cells from the last good cell
 * before it to the first good cell after it, never inside the old line. Standing sections are all kept. At most once every two minutes. */
export function rerouteRing(g:Game,team:number,hall:P,ts:MindTeam):boolean{
 const plan=ts.ring;if(!plan?.started||!canPay(g,team,'gate')||!canPay(g,team,wallType(g,team)))return false;
 let m=reroutes.get(g.state);if(!m){m=new Map();reroutes.set(g.state,m);}
 if(g.state.time<(m.get(team)??-Infinity))return false;m.set(team,g.state.time+120);
 const cells=plan.cells,n=cells.length,C=RING_CELL,key=(x:number,z:number)=>`${x},${z}`;
 const standing=new Set(g.state.buildings.filter(b=>b.team===team&&b.hp>0&&WALL_TYPES.has(b.type)).map(b=>cellKey(b.x,b.z)));
 const good=(k:number)=>cells[k].k==='n'||standing.has(cellKey(cells[k].x,cells[k].z));
 const start=cells.findIndex((_,k)=>good(k)&&!good((k+1)%n));if(start<0)return false;
 let len=1;while(len<n&&!good((start+1+len)%n))len++;
 const a=cells[start],b=cells[(start+1+len)%n],onLine=new Set(cells.map(c=>key(c.x,c.z)));
 // inside the old line? (ray casting over the loop of cell centres)
 const inside=(x:number,z:number)=>{let hit=false;for(let i=0,j=n-1;i<n;j=i++){const p=cells[i],q=cells[j];if((p.z>z)!==(q.z>z)&&x<(q.x-p.x)*(z-p.z)/(q.z-p.z)+p.x)hit=!hit;}return hit;};
 const free=new Map<string,'w'|'n'|null>();let inward=false;const kind=(x:number,z:number)=>{const id=key(x,z);let v=free.get(id);if(v===undefined){v=onLine.has(id)||(!inward&&inside(x,z))?null:naturalBarrier(g,x,z)?'n':g.placementIssue('palisade',x,z,team)===null?'w':null;free.set(id,v);}return v;};
 // outward first (the town keeps its room); if the way out is shut (a field block against the wall), the line may cut inward instead
 const reach=C*14;let prev=new Map<string,string|null>(),found=false;
 for(const pass of [false,true]){
 inward=pass;free.clear();prev=new Map<string,string|null>([[key(a.x,a.z),null]]);const queue:P[]=[{x:a.x,z:a.z}];
 while(queue.length&&!found){
  const p=queue.shift()!;
  for(const [dx,dz] of [[C,0],[-C,0],[0,C],[0,-C]]){
   const x=p.x+dx,z=p.z+dz,id=key(x,z);if(prev.has(id))continue;
   if(x===b.x&&z===b.z){prev.set(id,key(p.x,p.z));found=true;break;}
   if(Math.abs(x-a.x)>reach||Math.abs(z-a.z)>reach||!kind(x,z))continue;
   prev.set(id,key(p.x,p.z));queue.push({x,z});
  }
 }
 if(found)break;
 }
 if(!found)return false;
 const path:{x:number;z:number;k:'w'|'n'}[]=[];
 for(let id=prev.get(key(b.x,b.z))!;id&&id!==key(a.x,a.z);id=prev.get(id)!){const [x,z]=id.split(',').map(Number);path.unshift({x,z,k:free.get(id)==='n'?'n':'w'});}
 if(!path.length)return false;
 const out=[];for(let i=0;i<n-len;i++)out.push(cells[(start+1+len+i)%n]); // from b round to a
 plan.cells=[...out,...path];
 if(team===0)g.banner('Auto work bent the wall line round a building that stood in its way',5);
 return true;
}
/** Is this spot kept clear for the planned wall (or a gate's approach)? Read by Game.findOpenSpot so a hut is not laid on the wall line. */
export function mindReserved(g:Game,team:number,x:number,z:number,type:BldType):boolean{
 const plan=teamState(g,team)?.ring;if(!plan?.started||WALL_TYPES.has(type))return false;
 const d=BUILDINGS[type],hw=(d?.w??4)/2+RING_CELL/2+2.5,hd=(d?.d??4)/2+RING_CELL/2+2.5;
 return plan.cells.some(c=>c.k!=='n'&&Math.abs(c.x-x)<hw+(c.k==='g'?3:0)&&Math.abs(c.z-z)<hd+(c.k==='g'?3:0));
}
/** A watchtower stands inside the wall beside the main gate. Null when there is no ring or no ground there. */
export function towerSpot(g:Game,team:number):P|null{
 const plan=teamState(g,team)?.ring;if(!plan?.started)return null;
 for(const gate of plan.cells.filter(c=>c.k==='g')){
  const len=Math.hypot(plan.cx-gate.x,plan.cz-gate.z)||1,ux=(plan.cx-gate.x)/len,uz=(plan.cz-gate.z)/len;
  for(const [along,side] of [[7,6],[7,-6],[9,8],[9,-8],[11,0]]){
   const x=Math.round((gate.x+ux*along-uz*side)/2)*2,z=Math.round((gate.z+uz*along+ux*side)/2)*2;
   if(g.placementValid('watchtower',x,z,team))return{x,z};
  }
 }
 return null;
}

/* ---------- field blocks ---------- */
const fertility=(g:Game,x:number,z:number)=>habitatAt(g,x,z).crops*(.65+soilQuality(g,x,z)*.5);
function blockFertility(g:Game,x:number,z:number,w:number,d:number){let s=0;for(const [i,j] of [[0,0],[-.3,-.3],[.3,-.3],[-.3,.3],[.3,.3]])s+=fertility(g,x+i*w,z+j*d);return s/5;}
/** Lay or extend a field so the society's fields form full, contiguous blocks. In order: stretch an existing field by one row (planExpansion,
 * real seed), else a new field edge to edge with an existing one, else a new block on the best fertile ground near the town. `deficit` is
 * the plots of field still wanted; one call adds at most one field or one row. Returns the plots added (0 when nothing could be done). */
export function layFieldBlock(g:Game,team:number,hall:P,deficit:number):number{
 if(deficit<=0||!g.tribe(team)?.alive)return 0;
 const base=BUILDINGS.farm,fields=fieldsOf(g,team),t=g.tribe(team),auto=team===0&&autoFieldRules(g),avoid=auto?abandonedFieldSpots(g):[];
 const plan=teamState(g,team)?.ring;
 const clearOfRing=(x:number,z:number,w:number,d:number)=>!plan||!plan.cells.some(c=>c.k!=='n'&&Math.abs(c.x-x)<w/2+RING_CELL/2+3&&Math.abs(c.z-z)<d/2+RING_CELL/2+3);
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
  if(team===0&&seeds<(buildingCost('farm',g,team,size).seeds||0))continue;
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
   const reach=isRivalTeam(team)?68:auto&&g.popNow(0)>=30?80:52;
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
/** Why the next wall section waits, or null when it may be raised now. */
export function wallsCanWait(f:MindFacts):string|null{
 if(f.threat>=.6)return null;
 if(f.pop<18&&f.threat<.3)return 'too few hands to raise and hold a wall';
 if(f.beds-f.pop<2)return 'homes come first';
 if(f.foodSeconds<450)return 'food comes first';
 return null;
}
/** A rival may break new ground whenever its measured area is short, unless a field is still being laid. The older count of farm buildings read one stretched field as one farm. */
const fieldAllowed=(g:Game,team:number)=>rivalCanInvest(g,team,'farm')||!isStoneCamp(g.state,team)&&g.canAfford(team,buildingCost('farm',g,team))&&!fieldsOf(g,team).some(b=>!g.finished(b)||b.expansion);
/** One society's review: re-plan the ring until it is begun, update the committed agenda, then carry out the works the mind owns. */
export function reviewMind(g:Game,team:number):Commitment[]{
 const state=ensureMindState(g.state),ts=state.teams[String(team)]??(state.teams[String(team)]={agenda:[],reviewAt:0});
 const hall=hallOf(g,team);
 if(hall&&!ts.ring?.started){const plan=g.popNow(team)>=R.minPeople?planRing(g,team,hall):null;if(plan)ts.ring=plan;else delete ts.ring;}
 const a=assess(g,team),{agenda}=reviewAgenda(ts.agenda,a.scored,g.state.time);ts.agenda=agenda;
 if(!mindActs(g,team))return agenda;
 reviewStrategy(g,team,a.facts);
 if(!hall)return agenda;
 const on=(id:string)=>agenda.some(c=>c.id===id);
 if(ts.ring){
  const rs=ringStatus(g,team,ts.ring);
  if(rs.closed>=1){if(ts.ring.closedAt===undefined){ts.ring.closedAt=g.state.time;if(team===0)g.banner('The wall round the town is closed: every way in is through a gate',6);}}
  // Timber and hands go to beds and bread first. A wall is raised by a people with room and food to spare, or by one that is truly threatened.
  else if(on('enclose')&&wallsCanWait(a.facts)===null&&!stepRing(g,team)&&rs.sites===0)rerouteRing(g,team,hall,ts);
 }
 // Rival fields: the same need the report shows, laid as blocks. The player's field timing stays with planPlayerFoodField (seed, season), which lays blocks through layFieldBlock.
 // Feeding is not left to the agenda's competition: like the roll it replaces (farms < foodFields), a rival lays field whenever its fields fall short of its need.
 if(isRivalTeam(team)&&a.facts.fieldArea+.5<a.facts.fieldNeed&&fieldAllowed(g,team))layFieldBlock(g,team,hall,a.facts.fieldNeed-a.facts.fieldArea);
 return agenda;
}
/** Every society, each on its own 20 s review (staggered by team so they do not all think in one step). */
export function tickMind(g:Game){
 const state=g.state.mind;if(!state||g.state.ended)return;
 for(const t of g.state.tribes){
  if(!t||t.id===3||!t.alive)continue;
  const ts=state.teams[String(t.id)]??(state.teams[String(t.id)]={agenda:[],reviewAt:g.state.time+2+(t.id%5)*3});
  if(g.state.time<ts.reviewAt)continue;ts.reviewAt=g.state.time+MIND_RULES.reviewSeconds;
  reviewMind(g,t.id);
 }
}
/** The society's own account of itself: aim, committed projects with progress, one-line reasons. Pure read (the agenda shown is the saved one;
 * before the first review it is what the next review would commit to). */
export function mindReport(g:Game,team:number):MindReport|null{
 if(!g.tribe(team)?.alive)return null;
 const a=assess(g,team),saved=teamState(g,team)?.agenda,agenda=saved?.length?saved:reviewAgenda([],a.scored,g.state.time).agenda;
 return buildReport(team,mindTemperament(g.state.seed,team),a.standing,a.goals,a.scored,agenda,id=>g.tribe(id)?.name??'another people');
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
