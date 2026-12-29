import {governsItself} from './warLead';
import {settlementGround,settlementWater} from './settlements/siteQuality';
import {requestPlayerSeaVoyage,reservedVoyager,needsJourneyPreparation} from './playerSeaVoyages';
import {directedBlocker} from './directedWork';
import {territoryHall} from './settlements/hearthCap';
import {hasTaskCommitment} from './workCommitments';
import {onGuardDuty} from './guardDuty';
import {LIFE_YEAR_SECONDS} from './calendarPacing';
import {takeRaftTimber,TRAIL_RAFT_RULES} from './trailRaft';
import {mulberry32} from './rng';
import {FOOD_PER_PERSON_SECOND,isDependent} from './settlement';
import {receiveFood} from './pantry';
import {lifeEvent} from './communities';
import {isRivalTeam} from './factions';
import {explorationOrderIssue} from './explorationOrders';
import {expeditionAlert} from './journeys';
import {bestShipClass,harbourSlots} from './tradeFleet';
import {TRADE_PARTY_RULES,seaSlotsInUse} from './tradeParties';
import {catchFish,forageRoll,gatherBerries,huntGame,nearOpenWater} from './wildForage';
import {nearestFreshWater} from './waterWorks';
import {riverDistance} from './ecology';
import {foundHearth,canBuildHall} from './settlements/foundingCard';
import {distantTownSite} from './settlements/volunteers';
import type {Game} from './sim';
import type {GameState,Unit} from './types';
import type {WeaponKind} from './tradeParties';
import {rememberSettlement,type ObservedSettlement} from './settlementKnowledge';

/** Exploration parties: named residents leave the village with packed food, then STAY OUT. They never turn home just
 * because they carry supplies. They survive on their own (eat packed food first, then berries, game and fish, drink at
 * water, make camp on land or aboard a boat at night or in a storm), choose targets that trace coastlines and hunt for
 * unseen landmasses instead of clearing fog uniformly. Low food, water or health raise a persistent Recall-advised alert;
 * the player decides. They stay out until recalled or lost, including when the coast is reached. Discoveries, camps, deaths and losses are reported. Water parties use the trade
 * fleet's ship classes, dock and harbour slots. Parties are abstract (like trade parties): members leave the world
 * while away and are put back, with their real condition, at the camp on return. */
export const EXPLORATION_RULES={version:2,landSpeed:3.2,revealRadius:26,seaRevealRadius:44,minCrew:2,maxCrew:6,carryPerPerson:24,
 waterPerPerson:2,foragePeriod:14,forageBelowSeconds:260,forageRadius:30,huntRadius:36,shoreMeters:14,returnMargin:1.35,legSeconds:6,
 campBuildSeconds:25,maxOutSeconds:2400,raiderRadius:35,raidCheckSeconds:10,discoverRadius:50,homeAdultsMin:3,journalLimit:12,
 healthReturn:.5,landmarkSeparation:150,maxBlocked:10,provisionCap:1.5,thirstSeconds:30,hpLossSeconds:160,trailSpacing:12,trailLimit:1024,musterMetres:18} as const;
export type ExplorationMode='land'|'sea';
export type ExplorationPhase='out'|'returning'|'done';
export type ExplorationParty={version:2;id:number;mode:ExplorationMode;phase:ExplorationPhase;x:number;z:number;hx:number;hz:number;goal?:{x:number;z:number};
 members:Unit[];startCrew:number;lost:number;provisions:number;water:number;weapons?:{kind:WeaponKind;n:number};ship?:string;speed:number;startedAt:number;
 camp?:{x:number;z:number;aboard:boolean;builtAt:number};campBuild:number;campsMade:number;forageT:number;forageMiss:number;foraged:{berries:number;game:number;fish:number;water:number};
 thirstT:number;revealed:number;coastCells:number;found:number[];landmasses:{x:number;z:number}[];journal:string[];returnReason?:string;recall?:boolean;/** Recall advised (low food/water/health, long time away); shown until resolved, never acted on automatically. */alert?:string;
 raftWork?:number;raft?:true;landHome?:true;heading:number;blocked:{x:number;z:number}[];legAt:number;checkedAt?:number;legs:number;siteProposal?:{x:number;z:number;reason:string};siteReview?:number;colonyApproved?:boolean;/** Actual travelled waypoints, retraced on recall. Optional for legacy saves. */trail?:{x:number;z:number}[]};
const list=(g:Game)=>(g.state.explorationParties??=[]);
export const explorationParties=(g:Game)=>g.state.explorationParties??[];
const R=EXPLORATION_RULES;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const WATER=.008;

// ---------------------------------------------------------------- frontier scoring (pure, testable)
/** What the scorer needs to know about the world; the real game and tests both provide it. */
export type FrontierMap={n:number;size:number;seen:(ix:number,iz:number)=>boolean;terrain:(x:number,z:number)=>'land'|'water'};
export type FrontierTarget={x:number;z:number;score:number;kind:'coast'|'open'|'fill'};
/** Score every unseen, passable cell. A cell that continues a coastline we have already started to see (it is coastal, and
 * touches seen coastal ground) beats an inland or open-water cell of equal distance, so parties trace a continent's edge.
 * Large blocks of fog beat small enclosed pockets, so a party goes looking for unseen landmasses rather than filling holes. */
export function frontierTarget(m:FrontierMap,from:{x:number;z:number},mode:ExplorationMode,heading?:number,skip:readonly {x:number;z:number}[]=[],radius=Infinity):FrontierTarget|null{
 const {n,size}=m,cell=size/n,half=size/2,step=3,probe=cell*3,open=mode==='land'?'land':'water';
 const at=(ix:number,iz:number)=>({x:-half+(ix+.5)*cell,z:-half+(iz+.5)*cell});
 const coastal=(x:number,z:number)=>{const t=m.terrain(x,z);return m.terrain(x+probe,z)!==t||m.terrain(x-probe,z)!==t||m.terrain(x,z+probe)!==t||m.terrain(x,z-probe)!==t;};
 const inside=(ix:number,iz:number)=>ix>=1&&iz>=1&&ix<n-1&&iz<n-1;
 const seenAt=(ix:number,iz:number)=>!inside(ix,iz)||m.seen(ix,iz);
 let best:FrontierTarget|null=null;
 const cx=Math.floor((from.x+half)/cell),cz=Math.floor((from.z+half)/cell),reach=Math.ceil(radius/cell);
 const start=(i:number)=>Math.max(1,Math.floor((i-reach-1)/step)*step+1);
 for(let iz=start(cz);iz<Math.min(n-1,cz+reach+1);iz+=step)for(let ix=start(cx);ix<Math.min(n-1,cx+reach+1);ix+=step){
  if(m.seen(ix,iz))continue;
  const p=at(ix,iz);if(m.terrain(p.x,p.z)!==open)continue;
  if(skip.some(s=>dist(s,p)<cell*2))continue;
  const d=dist(from,p);if(d<cell)continue;
  let edge=0,seenCoast=false,unseenAround=0,samples=0;
  for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){if(!dx&&!dz)continue;
   const sx=ix+dx*step,sz=iz+dz*step;samples++;
   if(seenAt(sx,sz)){edge++;if(!seenCoast){const q=at(Math.max(0,Math.min(n-1,sx)),Math.max(0,Math.min(n-1,sz)));if(coastal(q.x,q.z))seenCoast=true;}}else unseenAround++;
  }
  const edgeFrac=edge/samples,openFrac=unseenAround/samples,isCoast=coastal(p.x,p.z),trace=isCoast&&edge>0&&(seenCoast||edgeFrac>0);
  let score=(trace?10:0)+(isCoast?1.5:0)+(mode==='sea'?9:5)*openFrac+(edge>0?1:0)*1.5-(trace?.045:openFrac>.5?.018:.05)*d;
  if(trace&&heading!==undefined){score+=1.5*Math.cos(Math.atan2(p.z-from.z,p.x-from.x)-heading);}
  if(!best||score>best.score)best={x:p.x,z:p.z,score,kind:trace?'coast':openFrac>.5?'open':'fill'};
 }
 return best;
}
const realMap=(g:Game,mode:ExplorationMode):FrontierMap=>{const n=g.fowW;return{n,size:g.world.size,seen:(ix,iz)=>g.vision[iz*n+ix]!==0,
 terrain:(x,z)=>g.height(x,z)>g.waterAt(x,z)+.3?'land':'water'};};

// ---------------------------------------------------------------- planning / dispatch
const isWater=(g:Game,x:number,z:number)=>g.height(x,z)<g.waterAt(x,z)-.05;
const passable=(g:Game,mode:ExplorationMode,x:number,z:number)=>g.withinWorld(x,z,8)&&(mode==='land'?g.walkable(x,z)&&!isWater(g,x,z):isWater(g,x,z));
/** Land parties begin on a real hall frontage, rather than inside its
 * blocked footprint. A remote crew must walk to the same muster point. */
export function landExpeditionMuster(g:Game,order:Pick<ExplorationOrder,'hallId'>,crew:readonly Unit[]){
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&g.finished(b)&&(order.hallId===undefined||b.id===order.hallId));
 const camp=hall??g.campOf(0),candidates:{x:number;z:number}[]=[];
 if(passable(g,'land',camp.x,camp.z))candidates.push({x:camp.x,z:camp.z});
 if(hall)for(const u of crew){const spot=g.interactionSpot(u,hall);if(spot&&passable(g,'land',spot.x,spot.z))candidates.push(spot);}
 for(let r=4;r<=14;r+=2)for(let i=0;i<12;i++){const a=i*Math.PI/6,x=camp.x+Math.cos(a)*r,z=camp.z+Math.sin(a)*r;if(passable(g,'land',x,z))candidates.push({x,z});}
 // Prefer the closest valid meetup to the camp, not the strongest worker's remote location.
 const reachable=(u:Unit,p:{x:number;z:number})=>{
  const d=dist(u,p);
  if(d<=R.musterMetres){let clear=true;const steps=Math.max(1,Math.ceil(d));for(let i=1;i<=steps;i++)if(!passable(g,'land',u.x+(p.x-u.x)*i/steps,u.z+(p.z-u.z)*i/steps)){clear=false;break;}if(clear)return true;}
  return g.workBoard.connected(g,u.x,u.z,p.x,p.z);
 };
 return candidates.find(p=>crew.every(u=>reachable(u,p)));
}
const ownDock=(g:Game)=>g.state.buildings.find(b=>b.team===0&&b.type==='dock'&&b.hp>0&&g.finished(b));
function waterNear(g:Game,at:{x:number;z:number}){for(let r=6;r<=40;r+=6)for(let a=0;a<12;a++){const x=at.x+Math.cos(a/12*Math.PI*2)*r,z=at.z+Math.sin(a/12*Math.PI*2)*r;if(g.withinWorld(x,z,8)&&isWater(g,x,z))return{x,z};}return null;}
export const explorationPackLimit=(crew:number)=>crew*R.carryPerPerson;
const weaponStock=(g:Game,kind:WeaponKind)=>Math.floor((g.tribe(0) as unknown as Record<string,number>)[kind]||0);
/** A journey can interrupt ordinary labour, not a paid batch, active defence or another journey. */
export function explorationResidentIssue(g:Game,u:Unit):string|null {
 const issue=explorationOrderIssue(g,u)??directedBlocker(g,u,{allowCargo:true});
 if(issue)return issue;
 if(u.standingGuard||onGuardDuty(g,u)||u.drill!=null||u.escortId!==undefined||u.order==='attack'||u.order==='attackmove'||u.demobilizing||u.hp<u.maxHp*.5)return 'On essential duty or recovering';
 if(u.scoutProvisions||u.campMoveId!==undefined||u.seaExplorationId!==undefined||u.packAnimal||u.draftCart)return 'On a journey or caring for a working animal';
 if(u.housingCargo||u.farmToolCargoId!==undefined||u.weaponCargo||u.armorCargoId!==undefined||Object.values(u.itemCargo||{}).some(n=>n>0))return 'Delivering a specialised load';
 if(hasTaskCommitment({...u,waterWork:undefined,plantingWork:undefined}))return 'Finishing reserved work';
 return null;
}
function inJourneyScope(g:Game,u:Unit,hallId?:number){
 if(hallId===undefined)return true;
 const halls=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type==='townhall');
 return (halls.some(b=>b.id===u.homeHall)?u.homeHall:territoryHall(halls,u)?.id)===hallId;
}
export function explorationCandidates(g:Game,hallId?:number){
 return g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.militia&&inJourneyScope(g,u,hallId)).map(u=>({id:u.id,name:u.name||`Resident ${u.id}`,
 issue:explorationResidentIssue(g,u),rank:(u.selected?-100:0)+(u.haulage?40:0)+(u.carry>0||(u.waterWork?.liters||0)>0?15:0)+(u.order==='idle'?0:u.order==='hold'?1:u.jobLock?9:u.order==='gather'?3:5)})).sort((a,b)=>a.rank-b.rank||a.id-b.id);
}
export type ExplorationOrder={mode:ExplorationMode;members:number[];crew?:number;hallId?:number;provisions:number;weapon?:WeaponKind;weapons?:number;goal?:{x:number;z:number}};
export function autoExplorationMembers(g:Game,o:Pick<ExplorationOrder,'mode'|'hallId'|'crew'>){
 const eligible=explorationCandidates(g,o.hallId).filter(c=>!c.issue);
 const home=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.militia&&!u.prisoner&&inJourneyScope(g,u,o.hallId)&&!reservedVoyager(g,u.id)).length;
 const n=Math.max(0,Math.min(o.mode==='sea'?5:R.maxCrew,Number.isSafeInteger(o.crew)?o.crew!:3,home-R.homeAdultsMin));
 return eligible.slice(0,n).map(c=>c.id);
}
function resolvedOrder(g:Game,o:ExplorationOrder){return o.members.length?o:{...o,members:autoExplorationMembers(g,o)};}
export function explorationIssue(g:Game,o:ExplorationOrder):string|null{
 if(o.mode!=='land'&&o.mode!=='sea')return'Choose land or water.';
 if(!Array.isArray(o.members)||!o.members.every(Number.isSafeInteger))return'Choose who goes.';
 const automatic=!o.members.length;o=resolvedOrder(g,o);
 const ids=[...new Set(o.members)],crew=ids.length;
 if(crew<R.minCrew)return automatic?'Not enough available adults.':`Send at least ${R.minCrew} people.`;
 if(crew>R.maxCrew)return`Send up to ${R.maxCrew} people.`;
 const cand=explorationCandidates(g,o.hallId);
 for(const id of ids){const c=cand.find(c=>c.id===id);if(!c)return'Someone chosen cannot go.';if(c.issue)return`${c.name}: ${c.issue}.`;}
 const adults=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.militia&&!u.prisoner&&inJourneyScope(g,u,o.hallId)&&!reservedVoyager(g,u.id)).length;
 if(adults<crew+R.homeAdultsMin)return`Keep ${R.homeAdultsMin} adults home.`;
 if(!Number.isFinite(o.provisions)||o.provisions<1)return'Pack some food.';
 if(o.provisions>explorationPackLimit(crew))return`The party can carry at most ${explorationPackLimit(crew)} food.`;
 if(g.tribe(0).food<o.provisions)return'Not enough food in stores.';
 if(o.weapon){const n=o.weapons??0;if(!Number.isSafeInteger(n)||n<1||n>crew)return'Arm between 1 and the whole party.';if(weaponStock(g,o.weapon)<n)return`Not enough ${o.weapon} in stores.`;}
 if(o.goal&&(![o.goal.x,o.goal.z].every(Number.isFinite)||!g.withinWorld(o.goal.x,o.goal.z,8)))return'That first heading is off the map.';
 if(o.mode==='sea'){
  if(crew>5)return 'A riverboat seats five people.';
  if(o.weapon)return 'Boat parties use their own equipment.';
 }
 return null;
}
export function dispatchExploration(g:Game,o:ExplorationOrder){
 const issue=explorationIssue(g,o);if(issue)return{accepted:false,reason:issue};
 o=resolvedOrder(g,o);
 const crew=g.state.units.filter(u=>o.members.includes(u.id));
 if(o.mode==='sea'||crew.some(needsJourneyPreparation))return requestPlayerSeaVoyage(g,o);
 const muster=landExpeditionMuster(g,o,crew);
 if(!muster||crew.some(u=>dist(u,muster)>R.musterMetres))return requestPlayerSeaVoyage(g,o);
 return dispatchAbstractExploration(g,o);
}
export function dispatchAbstractExploration(g:Game,o:ExplorationOrder,paid=false,arrivedAt?:{x:number;z:number},homeOverride?:{x:number;z:number}){
 const ids=[...new Set(o.members)],members=ids.map(id=>g.state.units.find(u=>u.id===id)!);
 const camp=g.state.buildings.find(b=>b.id===o.hallId&&b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b))??g.campOf(0),dock=o.mode==='sea'?ownDock(g):undefined,start=arrivedAt??(dock?waterNear(g,dock):landExpeditionMuster(g,o,members));
 if(!start||!passable(g,o.mode,start.x,start.z))return{accepted:false,reason:'No safe expedition departure point.'};
 const home=homeOverride??(arrivedAt?camp:start);
 if(!paid)g.spend(0,{food:o.provisions});
 const arms=o.weapon&&o.weapons?{kind:o.weapon,n:o.weapons}:undefined;
 if(arms&&!paid)(g.tribe(0) as unknown as Record<string,number>)[arms.kind]-=arms.n;
 const cls=o.mode==='sea'?bestShipClass(g,0):undefined;
 const gone=new Set(ids);g.state.units=g.state.units.filter(u=>!gone.has(u.id));
 for(const u of members){g.interruptMission(u);g.invalidateRoute(u);}
 const p:ExplorationParty={version:2,id:g.id(),mode:o.mode,phase:'out',x:start.x,z:start.z,hx:home.x,hz:home.z,members:members.map(u=>({...u,recalled:undefined,stationOnArrival:undefined})),startCrew:ids.length,lost:0,
  provisions:o.provisions,water:ids.length*R.waterPerPerson,speed:o.mode==='sea'?TRADE_PARTY_RULES.seaSpeed*(cls?.speed??1):R.landSpeed,startedAt:g.state.time,campBuild:0,campsMade:0,
  ...(dist(start,home)<2?{trail:[{x:start.x,z:start.z}]}:{}),forageT:0,forageMiss:0,foraged:{berries:0,game:0,fish:0,water:0},thirstT:0,revealed:0,coastCells:0,found:[],landmasses:[],journal:[],heading:0,blocked:[],legAt:g.state.time,legs:0,
  ...(o.goal?{goal:{x:o.goal.x,z:o.goal.z}}:{}),...(arms?{weapons:arms}:{}),...(cls?{ship:cls.id}:{})};
 if(o.goal)p.heading=Math.atan2(o.goal.z-p.z,o.goal.x-p.x);
 list(g).push(p);
 const reason=`${o.mode==='sea'?'Sailing':'Exploration'} party of ${ids.length} (${arms?`${arms.n} ${arms.kind}`:'unarmed'}) sets out with ${o.provisions} food. They will stay out, live off the land and chart coasts until you recall them; you will be warned if food, water or health run low.`;
 note(g,p,reason);return{accepted:true,reason,id:p.id};
}
/** Order a party home; it finishes its current step and walks or sails back. */
export function recallExploration(g:Game,id:number){const p=explorationParties(g).find(p=>p.id===id&&p.phase==='out');if(!p)return false;p.recall=true;return true;}

// ---------------------------------------------------------------- the party's day
function note(g:Game,p:ExplorationParty,text:string,at?:{x:number;z:number}){p.journal.push(text);if(p.journal.length>R.journalLimit)p.journal.shift();lifeEvent(g,0,text,at?.x,at?.z);}
const health=(p:ExplorationParty)=>p.members.length?p.members.reduce((s,u)=>s+Math.max(0,u.hp)/u.maxHp,0)/p.members.length:0;
function lose(g:Game,p:ExplorationParty,why:string){
 if(!p.members.length)return;let k=0;for(let i=1;i<p.members.length;i++)if(p.members[i].hp<p.members[k].hp)k=i;
 const [gone]=p.members.splice(k,1);p.lost++;note(g,p,`${gone.name||'An explorer'} is lost: ${why}.`);
}
function reveal(g:Game,p:ExplorationParty){
 const half=g.world.size/2,r=p.mode==='sea'?R.seaRevealRadius:R.revealRadius,n=g.fowW,cell=g.world.size/n;let fresh=0;
 let landSeen:{x:number;z:number}|undefined;
 for(let z=p.z-r;z<=p.z+r;z+=cell/2)for(let x=p.x-r;x<=p.x+r;x+=cell/2){
  if(Math.hypot(x-p.x,z-p.z)>r)continue;const ix=Math.floor((x+half)/g.world.size*n),iz=Math.floor((z+half)/g.world.size*n);
  if(ix<0||iz<0||ix>=n||iz>=n)continue;const i=iz*n+ix;
  if(g.vision[i]<1){g.vision[i]=1;fresh++;const land=g.height(x,z)>g.waterAt(x,z)+.3;
   if(land!==(g.height(x+cell*3,z)>g.waterAt(x+cell*3,z)+.3)||land!==(g.height(x,z+cell*3)>g.waterAt(x,z+cell*3)+.3))p.coastCells++;
   if(land&&!landSeen)landSeen={x,z};}
 }
 p.revealed+=fresh;
 // A landmass counts as new when it is not walkable-connected to home and not near one already reported.
 if(landSeen&&p.mode==='sea'&&!p.landmasses.some(l=>dist(l,landSeen!)<R.landmarkSeparation)&&dist({x:p.hx,z:p.hz},landSeen)>60&&!g.workBoard.connected(g,g.campOf(0).x,g.campOf(0).z,landSeen.x,landSeen.z)){
  if(p.landmasses.length>=32)p.landmasses.shift();p.landmasses.push(landSeen);note(g,p,'Your sailors have sighted a new landmass.',landSeen);
 }
 for(const hall of g.state.buildings){
  if(hall.type!=='townhall'||!isRivalTeam(hall.team)||hall.hp<=0||!g.finished(hall)||dist(hall,p)>R.discoverRadius)continue;
  const witnessId=p.members[0]?.id;if(witnessId===undefined||g.state.observedSettlements?.some(m=>m.observer===0&&m.siteId===hall.id&&m.active))continue;
  const fact:ObservedSettlement={version:1,observer:0,owner:hall.team,siteId:hall.id,x:hall.x,z:hall.z,observedAt:g.state.time,witnessId,active:true};
  rememberSettlement(g.state,fact);
  if(!p.found.includes(hall.team)){p.found.push(hall.team);note(g,p,`Your explorers found ${g.tribe(hall.team).name}.`,hall);}
 }
}
const crewSeconds=(p:ExplorationParty)=>p.members.length*FOOD_PER_PERSON_SECOND;
const trailLengthCache=new WeakMap<ExplorationParty,{count:number;last:{x:number;z:number};meters:number}>();
/** Food the whole party needs to get home from here (with the margin a careful leader keeps). */
export function explorationReturnNeed(p:ExplorationParty){
 const trail=p.trail;let meters=dist(p,{x:p.hx,z:p.hz});
 if(trail?.length){const last=trail.at(-1)!;let cache=trailLengthCache.get(p);if(!cache||cache.count!==trail.length||cache.last!==last){let length=dist(trail[0],{x:p.hx,z:p.hz});for(let i=1;i<trail.length;i++)length+=dist(trail[i-1],trail[i]);cache={count:trail.length,last,meters:length};trailLengthCache.set(p,cache);}meters=Math.max(meters,cache.meters+dist(p,last));}
 return crewSeconds(p)*(meters/Math.max(1,p.speed))*R.returnMargin;
}
function nearWater(g:Game,p:ExplorationParty){if(p.mode==='sea')return true;for(let a=0;a<8;a++){const x=p.x+Math.cos(a/8*Math.PI*2)*R.shoreMeters,z=p.z+Math.sin(a/8*Math.PI*2)*R.shoreMeters;if(g.withinWorld(x,z,2)&&isWater(g,x,z))return true;}return false;}
/** One foraging attempt at the party's position: berries first, then game, then fish. Returns what was found. */
function forageOnce(g:Game,p:ExplorationParty,slot:number){
 const room=Math.max(0,explorationPackLimit(p.startCrew)*R.provisionCap-p.provisions),crew=p.members.length;
 if(room<=0)return'full';
 // Shared with single explorers and boat crews (wildForage): berries, then game, then fish from the bank or the boat.
 const roll=forageRoll(g,0x5fa1,p.id,slot),armed=(p.weapons?.n||0)>0||crew>=3;
 const b=p.mode==='land'?gatherBerries(g,p,room,crew,R.forageRadius):null;if(b){p.provisions+=b.amount;p.foraged.berries+=b.amount;return'berries';}
 const meat=p.mode==='land'?huntGame(g,p,room,roll,armed||roll<.24,0):0;if(meat>0){p.provisions+=meat;p.foraged.game+=meat;return'game';}
 if(nearOpenWater(g,p)){const fish=catchFish(g,p.mode==='sea'?{x:p.x,z:p.z}:p,room,crew,roll);if(fish>0){p.provisions+=fish;p.foraged.fish+=fish;return'fish';}}
 return null;
}
function drink(g:Game,p:ExplorationParty,dt:number){
 const cap=p.members.length*R.waterPerPerson;if(p.water>=cap*.98||!(nearestFreshWater(g,p.x,p.z,R.shoreMeters)||g.state.weather==='rain'||g.state.weather==='storm'||(!g.world.waterBodies?.length&&riverDistance(g,p.x,p.z)<R.shoreMeters)))return;
 const got=Math.min(cap-p.water,dt*.5*p.members.length);p.water+=got;p.foraged.water+=got;
}
/** A scout can only recommend ground it has reached and genuinely surveyed.
 * One bounded local sample every 90 simulation seconds, rather than a world scan. */
export function exploredColonySite(g:Game,p:{x:number;z:number}){
 if(!distantTownSite(g,p)||!g.walkable(p.x,p.z))return;
 const nearby=(nodes:readonly {x:number;z:number;amount:number}[])=>nodes.filter(n=>n.amount>0&&dist(p,n)<100&&g.exploredAt(n.x,n.z));
 const wood=nearby(g.state.trees),berries=nearby(g.state.forage),stone=nearby(g.state.stones),fish=nearby(g.state.fish),oreNodes=[...stone,...nearby(g.state.copper),...nearby(g.state.iron)];
 if(wood.reduce((sum,n)=>sum+n.amount,0)<12)return;
 let best:{x:number;z:number;reason:string;score:number}|undefined;
 for(const r of [0,10,20])for(let i=0;i<(r?8:1);i++){
  const a=i*Math.PI/4,q={x:p.x+r*Math.cos(a),z:p.z+r*Math.sin(a)};
  if(!g.exploredAt(q.x,q.z)||!g.walkable(q.x,q.z)||!distantTownSite(g,q)||g.placementIssue('townhall',q.x,q.z,0))continue;
  const fresh=settlementWater(g,q,0,(x,z)=>g.exploredAt(x,z));
  if(g.state.survivalVersion===1&&!fresh)continue;
  const timber=wood.reduce((sum,n)=>sum+(dist(q,n)<65?n.amount:0),0);
  const food=berries.reduce((sum,n)=>sum+(dist(q,n)<55?n.amount:0),0)+fish.reduce((sum,n)=>sum+(dist(q,n)<55?n.amount:0),0);
  const ground=settlementGround(g,q,(x,z)=>g.exploredAt(x,z));
  const fertile=ground.fertile>=2;
  if(timber<12||food<5&&!fertile)continue;
  if(!ground.usable)continue;
  const open=Math.min(8,ground.open);
  const ore=oreNodes.some(n=>dist(q,n)<65);
  const score=open+Math.min(food/5,3)+(fresh?5-fresh.distance/25:0)+Math.min(6,ground.fertile)+(ore?1.5:0);
  const reason=[fresh?'Fresh water':'',food>=5?'Food':'',fertile?'Fertile land':'','Timber',ore?'Minerals':''].filter(Boolean).join(' · ');
  if(!best||score>best.score)best={...q,reason,score};
 }
 if(best)return{x:best.x,z:best.z,reason:best.reason};
}
/** Accept a proposal without duplicating its detached residents; they reach the proposed site
 * on foot before becoming the founders. Refusal keeps them scouting. */
export function answerExplorerColony(g:Game,id:number,accept:boolean){
 const p=explorationParties(g).find(p=>p.id===id&&p.phase==='out'&&p.siteProposal&&!p.colonyApproved);
 if(!p?.siteProposal)return{accepted:false,reason:'Proposal unavailable'};
 const site=p.siteProposal;
 if(!accept){delete p.siteProposal;p.siteReview=g.state.time+600;return{accepted:true,reason:'Keep exploring'};}
 if(!distantTownSite(g,site)||g.placementIssue('townhall',site.x,site.z,0)){delete p.siteProposal;return{accepted:false,reason:'Site no longer available'};}
 p.colonyApproved=true;p.goal={x:site.x,z:site.z};return{accepted:true,reason:'Founding party dispatched'};
}
function settleExplorers(g:Game,p:ExplorationParty){
 const site=p.siteProposal;
 if(!site)return false;
 // Restore the actual explorers only at their travelled position; no teleport to a remote hall.
 const residents:Unit[]=p.members.map(u=>({...u,x:p.x,z:p.z,y:g.height(p.x,p.z),order:'idle' as const,selected:false,stationOnArrival:undefined,recalled:undefined,node:null,target:null,resting:undefined,boat:undefined,expedition:undefined,jobLock:false}));
 g.state.units.push(...residents);
 if(!residents.some(u=>canBuildHall(g,u))){g.state.units=g.state.units.filter(u=>!residents.includes(u));return false;}
 const result=foundHearth(g,site,'town',{party:residents.map(u=>u.id),expeditionOrigin:{x:p.x,z:p.z}});
 if(!result.ok){g.state.units=g.state.units.filter(u=>!residents.includes(u));return false;}
 if(p.weapons)(g.tribe(0) as unknown as Record<string,number>)[p.weapons.kind]+=p.weapons.n;
 if(p.provisions>0)receiveFood(g,0,Math.floor(p.provisions),'provisions');
 p.phase='done';note(g,p,'Explorers founded a new town.',site);return true;
}
function pickGoal(g:Game,p:ExplorationParty){
 // Hungry and missed a forage: go toward known food rather than farther into the unknown.
 const hungry=p.provisions<crewSeconds(p)*R.forageBelowSeconds;
 if(p.water<p.members.length*.75&&g.state.survivalVersion===1){
  const fresh=nearestFreshWater(g,p.x,p.z,130);
  if(fresh)for(let i=0;i<12;i++){const a=i*Math.PI/6,q={x:fresh.x+Math.cos(a)*8,z:fresh.z+Math.sin(a)*8};if(passable(g,p.mode,q.x,q.z)&&dist(p,q)>2)return q;}
 }
 if(hungry&&p.forageMiss>=1){
  let known:{x:number;z:number}|undefined,best= 180;
  const offer=(q:{x:number;z:number})=>{const d=dist(q,p);if(d>R.forageRadius*.5&&d<best&&g.exploredAt(q.x,q.z)&&passable(g,p.mode,q.x,q.z)){known=q;best=d;}};
  if(p.mode==='land'){
   for(const n of g.state.forage)if(n.amount>=1)offer(n);
   for(const n of g.state.wildlife)if(n.hp>0&&n.species!=='bird'&&n.species!=='wolf')offer(n);
  }
  for(const n of g.state.fish)if(n.amount>=1&&dist(n,p)<best+20){
   if(p.mode==='sea')offer(n);else for(let i=0;i<8;i++){const a=i*Math.PI/4;offer({x:n.x+12*Math.cos(a),z:n.z+12*Math.sin(a)});}
  }
  if(known){p.forageMiss=0;return{x:known.x,z:known.z};}
 }
 const t=frontierTarget(realMap(g,p.mode),p,p.mode,p.heading,p.blocked,180);
 if(t)return{x:t.x,z:t.z};
 if(p.raft){
  const other=p.mode==='land'?'sea':'land',n=frontierTarget(realMap(g,other),p,other,p.heading,p.blocked,180);
  if(n)return{x:n.x,z:n.z};
 }
 // All known ground: keep travelling, looking for food and new routes.
 for(let i=0;i<24;i++){
  const a=p.heading+(i+1)*2.399963;
  const x=p.x+Math.cos(a)*35,z=p.z+Math.sin(a)*35;
  if(g.withinWorld(x,z,8)&&(passable(g,p.mode,x,z)||p.raft&&passable(g,p.mode==='land'?'sea':'land',x,z)))return{x,z};
 }
 return null;
}
const routePoint=(g:Game,p:ExplorationParty,x:number,z:number)=>passable(g,p.mode,x,z)||!!p.raft&&passable(g,p.mode==='sea'?'land':'sea',x,z);
/** Check the complete physical segment, not merely its far endpoint. This
 * prevents large elapsed steps from jumping a narrow inlet or obstacle. */
function routeSegment(g:Game,p:ExplorationParty,from:{x:number;z:number},to:{x:number;z:number}){
 const n=Math.max(1,Math.ceil(dist(from,to)));
 for(let i=1;i<=n;i++)if(!routePoint(g,p,from.x+(to.x-from.x)*i/n,from.z+(to.z-from.z)*i/n))return false;
 return true;
}
/** Keep bounded real waypoints, including actual turns. Loops retraced on
 * the outbound journey are erased if the reunion segment is traversable. */
function trackTrail(g:Game,p:ExplorationParty,before:{x:number;z:number}){
 const t=p.trail;if(!t?.length)return;
 const last=t[t.length-1],now={x:p.x,z:p.z};
 if(dist(last,now)<R.trailSpacing&&routeSegment(g,p,last,now))return;
 if(!routeSegment(g,p,last,now)&&dist(last,before)>.1)t.push(before);
 // Avoid growing indefinitely when the party comes back through known points.
 for(let i=t.length-3;i>=Math.max(0,t.length-80);i--){if(dist(t[i],now)<2&&routeSegment(g,p,t[i],now)){t.splice(i+1);return;}}
 t.push(now);
 if(t.length>R.trailLimit)t.splice(0,t.length-R.trailLimit);
}
function nextReturnWaypoint(g:Game,p:ExplorationParty){
 const trail=p.trail;
 if(trail?.length){while(trail.length&&dist(p,trail[trail.length-1])<1.5)trail.pop();if(trail.length)return trail[trail.length-1];}
 return {x:p.hx,z:p.hz};
}
function step(g:Game,p:ExplorationParty,dt:number){
 const goal=p.goal??(p.phase==='returning'?nextReturnWaypoint(g,p):undefined);if(!goal)return false;
 if(p.phase==='returning'&&!p.goal)p.goal=goal;
 const d=dist(p,goal),len=Math.min(d,p.speed*dt);if(d<1.5)return true;
 const base=Math.atan2(goal.z-p.z,goal.x-p.x),before={x:p.x,z:p.z};
 for(const turn of [0,.5,-.5,1,-1,1.6,-1.6]){
  const a=base+turn,x=p.x+Math.cos(a)*len,z=p.z+Math.sin(a)*len;
  if(routeSegment(g,p,before,{x,z})){
   p.x=x;p.z=z;p.heading=a;
   // Keep a route on the outward leg, including across a portable raft crossing.
   if(p.phase==='out')trackTrail(g,p,before);
   if(p.raft){p.mode=isWater(g,x,z)?'sea':'land';p.speed=p.mode==='sea'?TRAIL_RAFT_RULES.speed:R.landSpeed;}
   return dist(p,goal)<1.5;
  }
 }
 return 'blocked' as const;
}
function startReturn(g:Game,p:ExplorationParty,why:string){
 if(p.phase!=='out')return;p.phase='returning';delete p.alert;delete p.colonyApproved;delete p.siteProposal;p.returnReason=why;p.goal=undefined;p.camp=undefined;p.campBuild=0;
 note(g,p,`The party turns for home: ${why}.`);
}
function isNight(g:Game){return g.clockState().period==='Night'||g.state.weather==='storm';}
function finish(g:Game,p:ExplorationParty){
 let home={x:p.hx,z:p.hz};
 if(!g.walkable(home.x,home.z)){
  const points:{x:number;z:number}[]=[];
  for(let d=2;d<=45;d+=2)for(let i=0;i<16;i++){const a=i*Math.PI/8,x=home.x+Math.cos(a)*d,z=home.z+Math.sin(a)*d;if(g.withinWorld(x,z,4)&&g.walkable(x,z))points.push({x,z});}
  if(!points.length){p.alert='No safe shore to disembark';return;}
  home=points[0];
 }
 for(const u of p.members){Object.assign(u,{x:home.x,z:home.z,y:g.height(home.x,home.z),order:'idle',target:null,node:null,expedition:undefined,boat:undefined});g.state.units.push(u);}
 if(p.weapons)(g.tribe(0) as unknown as Record<string,number>)[p.weapons.kind]+=p.weapons.n;
 if(p.provisions>0)receiveFood(g,0,Math.floor(p.provisions),'provisions');
 p.phase='done';
 const bits=[`${p.revealed} patches charted`,p.coastCells?`${p.coastCells} coast cells traced`:'',p.landmasses.length?`${p.landmasses.length} new landmass${p.landmasses.length>1?'es':''} sighted`:'',p.found.length?`${p.found.length} neighbour${p.found.length>1?'s':''} found`:'',p.campsMade?`${p.campsMade} camp${p.campsMade>1?'s':''} made`:'',`${Math.round(p.foraged.berries+p.foraged.game+p.foraged.fish)} food foraged`].filter(Boolean);
 lifeEvent(g,0,p.members.length?`Your ${p.mode==='sea'?'sailors':'explorers'} are home (${p.members.length} returned${p.lost?`, ${p.lost} lost`:''}): ${bits.join(', ')}.`:`Your exploration party never came home (${p.lost} lost).`);
}
function raidCheck(g:Game,p:ExplorationParty){
 const slot=Math.floor(g.state.time/R.raidCheckSeconds);if(p.checkedAt===slot)return;p.checkedAt=slot;
 if(!g.state.units.some(u=>u.team===3&&u.hp>0&&dist(u,p)<R.raiderRadius))return;
 const armed=(p.weapons?.n||0)/Math.max(1,p.members.length+p.lost);
 if(p.phase==='out'&&!p.journal.at(-1)?.includes('evading raiders')){
  note(g,p,'Explorers are evading raiders. Recall them from Explorers if needed.',p);
 }
 if(armed>=.5){p.heading+=Math.PI;p.goal=undefined;return;}
 const r=mulberry32((g.state.seed^0x3ea1)+p.id*7919+slot*2654435761>>>0)();
 if(r<(armed>0?.35:.8)){const n=Math.max(1,Math.ceil(p.members.length/(armed>0?3:2)));for(let i=0;i<n&&p.members.length;i++)lose(g,p,'killed by raiders');}
 if(p.members.length){p.heading+=Math.PI;p.goal=undefined;}
}
export function tickExplorationParties(g:Game,dt:number){
 const parties=list(g);if(!parties.length)return;
 for(const p of parties){
  if(p.phase==='done')continue;
  if(!p.members.length){p.phase='done';lifeEvent(g,0,`Your exploration party never came home (${p.lost} lost).`);continue;}
  const crew=p.members.length;
  // Eat packed food first; only an empty pack means hunger.
  const eat=crew*FOOD_PER_PERSON_SECOND*dt,ate=Math.min(p.provisions,eat);p.provisions-=ate;
  const starving=ate+1e-9<eat;
  const waterNeed=crew*WATER*dt,drank=Math.min(p.water,waterNeed);p.water-=drank;drink(g,p,dt);
  const thirsty=drank+1e-9<waterNeed&&g.state.survivalVersion===1;p.thirstT=thirsty?p.thirstT+dt:Math.max(0,p.thirstT-dt*3);
  const resting=!!p.camp;
  for(const u of p.members){
   u.ageT+=dt;if(u.ageT>(58+u.id%20)*LIFE_YEAR_SECONDS&&Math.random()<.00003*dt){u.hp=0;continue;}
   if(starving||p.thirstT>R.thirstSeconds)u.hp-=u.maxHp*dt/R.hpLossSeconds*(starving&&p.thirstT>R.thirstSeconds?2:1);
   else if(resting&&!starving)u.hp=Math.min(u.maxHp,u.hp+u.maxHp*dt/600);
  }
  for(let i=p.members.length-1;i>=0;i--)if(p.members[i].hp<=0){const [gone]=p.members.splice(i,1);p.lost++;note(g,p,`${gone.name||'An explorer'} died of ${starving?'hunger':'thirst and exposure'}.`);}
  if(!p.members.length){p.phase='done';lifeEvent(g,0,'The last explorer has died.');continue;}
  raidCheck(g,p);if(!p.members.length){p.phase='done';continue;}
  // A player's recall takes priority over foraging and camping. Old saves can contain
  // a founding approval whose proposal was previously cleared by a stale answer.
  if(p.phase==='out'){
   if(p.recall)startReturn(g,p,'ordered home');
   else if(p.colonyApproved&&!p.siteProposal)delete p.colonyApproved;
  }
  // Camp: when night or a storm closes in, stop and make camp (on shore, or aboard the boat); strike it in the morning.
  if((p.phase==='out'||p.phase==='returning')&&!p.recall){
   if(isNight(g)){
    if(!p.camp){p.campBuild+=dt;if(p.campBuild>=R.campBuildSeconds){p.campBuild=0;p.camp={x:p.x,z:p.z,aboard:p.mode==='sea',builtAt:g.state.time};p.campsMade++;
     note(g,p,p.mode==='sea'?'The crew anchors and sleeps aboard the boat.':'The party makes camp for the night.');}}
   }else if(p.camp){p.camp=undefined;p.campBuild=0;note(g,p,'Camp is struck; the party moves on.');}
  }
  const hungrySoon=p.provisions<crewSeconds(p)*R.forageBelowSeconds||p.water<crew*R.waterPerPerson*.3;
  // Foraging: stand and work for a period, then resolve one attempt. Camped parties forage around camp.
  if(hungrySoon&&(p.forageT>0||p.forageMiss===0||p.camp||Math.floor(g.state.time/40)%2===0)){
   p.forageT+=dt;
   if(p.forageT>=R.foragePeriod){p.forageT=0;const got=forageOnce(g,p,Math.floor(g.state.time/R.foragePeriod));
    if(got&&got!=='full'){p.forageMiss=0;if(p.foraged.berries+p.foraged.game+p.foraged.fish>0&&Math.round(p.foraged.berries+p.foraged.game+p.foraged.fish)%7===0)note(g,p,`The party ${got==='fish'?'fishes':got==='game'?'hunts':'gathers berries'} and eats well.`);}
    else if(!got){p.forageMiss++;if(p.phase==='out'&&p.forageMiss>=2&&!p.colonyApproved)p.goal=undefined;}}
   if(p.phase==='out'&&hungrySoon&&p.forageT>0&&!starving&&p.forageMiss===0)continue; // standing still while foraging
  }
  if(p.camp){
   if(!p.recall&&p.forageMiss<2&&p.thirstT<R.thirstSeconds*.5)continue;
   if(!p.recall&&!starving&&p.thirstT<R.thirstSeconds*.5)continue;
   p.camp=undefined;p.campBuild=0;
  }
  if(p.phase==='out'){
   const out=g.state.time-p.startedAt,need=explorationReturnNeed(p);
   // Low food, water or health never turns a party home on its own: the player is warned (persistent alert and a
   // highlighted Recall) and decides. A recall was already applied before camp/forage above.
   {
    const water=g.state.survivalVersion===1&&p.water<crew*WATER*dist(p,{x:p.hx,z:p.hz})/p.speed*R.returnMargin&&!nearWater(g,p);
    const alert=health(p)<R.healthReturn?'the party is hurt and weak':p.provisions<need?'food would not get them home':water?'water would not get them home':out>R.maxOutSeconds?'they have been away a long time':undefined;
    if(alert&&governsItself(g.state,0)){p.recall=true;p.returnReason=alert;}
    else if(alert&&alert!==p.alert){note(g,p,`Recall advised: ${alert}. They stay out until you recall them.`,p);g.banner(`Explorers: ${alert} — open Explorers to Recall`,6);}
    if(alert)p.alert=alert;else delete p.alert;
   }
   if(p.phase==='out'){
    if(p.colonyApproved&&p.siteProposal){
     if(dist(p,p.siteProposal)<5&&p.mode==='land'){
      if(settleExplorers(g,p))continue;
      delete p.colonyApproved;delete p.siteProposal;p.siteReview=g.state.time+600;
      note(g,p,'The proposed settlement could not be founded. Exploring resumes.');
     }else if(!p.goal)p.goal={x:p.siteProposal.x,z:p.siteProposal.z};
    }
    if(p.mode==='land'&&g.state.settlements&&!p.siteProposal&&p.members.length>=2&&g.state.time>=(p.siteReview??0)){p.siteReview=g.state.time+90;const site=exploredColonySite(g,p);if(site){p.siteProposal=site;note(g,p,'Explorers request permission to found a colony.',site);}}
    if(!p.colonyApproved&&(!p.goal||dist(p,p.goal)<4||g.state.time-p.legAt>R.legSeconds*20)){
     const next=pickGoal(g,p);
     if(next){p.goal=next;p.legAt=g.state.time;p.legs++;}else{p.goal=undefined;p.heading+=1.6;}
    }
   }
  }
  // If land travel repeatedly reaches an obstruction, lash together an
  // actual portable raft using harvested local timber, without dock stock.
  if(!p.raft&&p.mode==='land'){
   if(p.raftWork!==undefined){
    p.raftWork+=dt*p.members.length;
    if(p.raftWork>=TRAIL_RAFT_RULES.workSeconds){delete p.raftWork;p.raft=true;p.landHome=true;p.blocked=[];p.goal=undefined;note(g,p,'Explorers finished a timber raft for the next crossing.');}
    continue;
   }
   if(p.blocked.length>=2&&waterNear(g,p)&&takeRaftTimber(g,p,p.members.length)){p.raftWork=0;note(g,p,'The party gathers timber and builds a raft.');continue;}
  }
  // Old checkpoints used a hall center rather than a reachable frontage.
  if(p.phase==='returning'&&dist(p,{x:p.hx,z:p.hz})<5){finish(g,p);continue;}
  const r=step(g,p,dt);
  if(r==='blocked'){if(p.phase==='out'&&p.goal){if(p.colonyApproved){delete p.colonyApproved;delete p.siteProposal;p.siteReview=g.state.time+600;}p.blocked.push(p.goal);if(p.blocked.length>R.maxBlocked)p.blocked.shift();p.goal=undefined;if(p.blocked.length>=R.maxBlocked){p.blocked.shift();p.heading+=1.3;}}
   else if(p.phase==='returning'){if(p.goal&&p.trail?.length&&dist(p.goal,p.trail[p.trail.length-1])<.1)p.trail.pop();p.heading+=.8;p.goal=undefined;for(let i=0;i<12;i++){const a=p.heading+i*Math.PI/6,x=p.x+Math.cos(a)*18,z=p.z+Math.sin(a)*18;if(passable(g,p.mode,x,z)){p.goal={x,z};break;}}if(!p.raft&&p.raftWork===undefined&&p.mode==='land'&&waterNear(g,p)&&takeRaftTimber(g,p,p.members.length))p.raftWork=0;}}
  else if(r===true&&p.phase==='returning'){if(dist(p,{x:p.hx,z:p.hz})<5){finish(g,p);continue;}if(p.goal&&p.trail?.length&&dist(p.goal,p.trail[p.trail.length-1])<.1)p.trail.pop();p.goal=undefined;}
  reveal(g,p);
 }
 if(parties.some(p=>p.phase==='done'))g.state.explorationParties=parties.filter(p=>p.phase!=='done');
}
/** Every active Recall-advised warning: parties and single explorers. The HUD shows these until resolved. */
export function explorationAlerts(g:Game):{kind:'party'|'unit';id:number;text:string}[]{
 const out:{kind:'party'|'unit';id:number;text:string}[]=[];
 for(const p of explorationParties(g))if(p.phase==='out'&&p.alert)out.push({kind:'party',id:p.id,text:`${p.mode==='sea'?'Sailing party':'Exploration party'}: ${p.alert}`});
 for(const u of g.state.units)if(u.team===0&&u.hp>0&&u.expedition&&!u.expedition.returning&&u.order==='explore'){const a=expeditionAlert(g,u);if(a)out.push({kind:'unit',id:u.id,text:`${u.name||`Resident ${u.id}`}: ${a}`});}
 return out;
}
export function explorationStatus(g:Game,p:ExplorationParty){
 const what=p.mode==='sea'?'sailing party':'party',crew=p.members.length;
 if(p.camp)return`Your ${what} (${crew}) is camped${p.camp.aboard?' aboard':''}; ${Math.round(p.provisions)} food left`;
 if(p.phase==='returning')return`${crew} returning · ${Math.round(p.provisions)} food`;
 return`Your ${what} (${crew}) is exploring, ${Math.round(dist(p,{x:p.hx,z:p.hz}))} m out; ${Math.round(p.provisions)} food, ${p.revealed} charted${p.alert?` · Recall advised: ${p.alert}`:''}`;
}
export function validExplorationPartyState(s:GameState){
 const l=s.explorationParties;if(l===undefined)return true;if(!Array.isArray(l)||l.length>s.nextId)return false;
 const fin=(...n:number[])=>n.every(Number.isFinite),ids=new Set(s.units.map(u=>u.id));
 return l.every(p=>{
  if(!p||p.version!==2||!Number.isSafeInteger(p.id)||p.id<=0||p.id>=s.nextId||!['out','returning'].includes(p.phase)||!['land','sea'].includes(p.mode))return false;
  if(!fin(p.x,p.z,p.hx,p.hz,p.speed,p.provisions,p.water,p.startedAt,p.heading,p.revealed,p.coastCells,p.thirstT,p.forageT,p.campBuild,p.legAt,p.legs,p.lost,p.campsMade,p.forageMiss)||p.provisions<0||p.provisions>1000||p.water<0||p.speed<=0)return false;
  if(!Array.isArray(p.members)||!p.members.length||p.members.length>R.maxCrew||!Number.isSafeInteger(p.startCrew)||p.startCrew<1||p.startCrew>R.maxCrew)return false;
  if(!p.members.every(u=>!!u&&Number.isSafeInteger(u.id)&&u.id>0&&u.id<s.nextId&&u.team===0&&fin(u.hp,u.maxHp,u.x,u.z)&&u.maxHp>0&&!ids.has(u.id)))return false;
  if(new Set(p.members.map(u=>u.id)).size!==p.members.length)return false;
 for(const u of p.members)ids.add(u.id);
 if(p.trail!==undefined&&(!Array.isArray(p.trail)||p.trail.length>R.trailLimit||!p.trail.every(point=>!!point&&fin(point.x,point.z))))return false;
  if(!Number.isSafeInteger(p.lost)||p.lost<0||p.lost>64)return false;
  if(p.goal!==undefined&&!(fin(p.goal.x,p.goal.z)))return false;
  if(p.colonyApproved!==undefined&&typeof p.colonyApproved!=='boolean'||p.siteReview!==undefined&&!fin(p.siteReview)||p.siteProposal!==undefined&&(!p.siteProposal||!fin(p.siteProposal.x,p.siteProposal.z)||typeof p.siteProposal.reason!=='string'||p.siteProposal.reason.length>150))return false;
  if(p.camp!==undefined&&!(fin(p.camp.x,p.camp.z,p.camp.builtAt)&&typeof p.camp.aboard==='boolean'))return false;
  if(p.weapons!==undefined&&!(['spears','bows','blades'].includes(p.weapons.kind)&&Number.isSafeInteger(p.weapons.n)&&p.weapons.n>=1&&p.weapons.n<=64))return false;
  if(!p.foraged||!fin(p.foraged.berries,p.foraged.game,p.foraged.fish,p.foraged.water))return false;
  if(!Array.isArray(p.found)||p.found.length>16||!p.found.every(i=>Number.isSafeInteger(i)&&!!s.tribes[i]))return false;
  if(!Array.isArray(p.landmasses)||p.landmasses.length>32||!p.landmasses.every(m=>!!m&&fin(m.x,m.z)))return false;
  if(!Array.isArray(p.blocked)||p.blocked.length>R.maxBlocked+1||!p.blocked.every(m=>!!m&&fin(m.x,m.z)))return false;
  if(!Array.isArray(p.journal)||p.journal.length>R.journalLimit||!p.journal.every(t=>typeof t==='string'&&t.length<400))return false;
  if(p.raft!==undefined&&p.raft!==true||p.raftWork!==undefined&&(!Number.isFinite(p.raftWork)||p.raftWork<0||p.raftWork>TRAIL_RAFT_RULES.workSeconds))return false;
  if(p.alert!==undefined&&!(typeof p.alert==='string'&&p.alert.length<200))return false;
 return p.returnReason===undefined||typeof p.returnReason==='string'&&p.returnReason.length<200;
 });
}
