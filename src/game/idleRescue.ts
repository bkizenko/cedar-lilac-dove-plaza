// STAB1 (BT4-3): with Auto work off nobody works until told, and a default start lost its five people by t~1200 with only a chip to say so.
// This is the loud half of that hint and a last-resort rescue. Once, shortly after the start, a banner says nobody is working; if people are
// still waiting for orders while the larder is about to run out, they are put on Food through the ordinary Food order (the player can re-order
// them at once). Auto work on, or anybody already working, leaves everything alone. Optional state: none (rate limits live beside the game).
// FOOD3 (BT6-6): the rescue sent EVERYONE to Food and food-locked them, and automatic water carrying skips locked people, so an unattended
// Auto-off village ended in permanent thirst and cold (food 0 t1746-1902, "Thirsty 5, Cold 2" at winter Y2). Now each review fills the needs in
// order of danger from the people it rescued itself or who are still waiting: water carriers while drinking water is low, wood while firewood is
// short or anybody is cold, and Food for the rest while the larder is thin. People the player has re-ordered since are never touched.
import type {Game} from './sim';
import type {Unit,ResKind} from './types';
import {reserveSeconds,isDependent} from './settlement';
import {resourceFull} from './storageCaps';
import {orderConstruction} from './construction';
import {hasConstructionWork} from './constructionTargets';
import {pendingSitePreparation} from './sitePreparation';
import {hasTaskCommitment} from './workCommitments';
import {survivalStatus,beginWaterCollection,SURVIVAL_RULES} from './survivalNeeds';
import {planMissing} from './construction';
import {planPlayerQuarry,workedOutcropExists,nearestOutcrop} from './settlement';
import {orderExploration} from './explorationOrders';
import {FAM13_RULES,POCKET_CELLS,POCKET_SECONDS,POCKET_REVIEW} from './foodSafeguards';

export const IDLE_RESCUE_RULES={alertAfter:45,rescueBelowSeconds:240,rescueEvery:30,adultsPerWaterCarrier:5,adultsPerWoodcutter:4,fuelWarnSeconds:180} as const;
const R=IDLE_RESCUE_RULES;
/** Owner rule: with Auto work off the game never sends people to cut wood by itself (firewood or building materials). */
const MANUAL_WOOD_RESCUE=false;
const alerted=new WeakSet<Game['state']>(),lastRescue=new WeakMap<Game['state'],number>();
/** Who the rescue itself put to work and on what, so a later review can move them to the need that has become urgent. Never saved. */
const rescued=new WeakMap<Game['state'],Map<number,ResKind>>();

const adults=(g:Game)=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u));
const waitingAdults=(g:Game)=>adults(g).filter(u=>!u.jobLock&&!u.expedition&&!u.scout&&!u.trade&&(u.order==='hold'||u.order==='idle'));
const adultCount=(g:Game)=>adults(g).length;
/** Still doing exactly what the rescue gave them (no re-order since); only these may be moved again. */
const stillRescued=(st:Game['state'],u:Unit)=>{const job=rescued.get(st)?.get(u.id);return !!job&&u.jobLock===true&&u.job===job&&!u.expedition&&!u.scout&&!u.trade&&u.hp>0;};

export type RescueNeeds={water:number;wood:number;food:boolean};
/** What the village is short of right now, as head-counts to fill. Read-only. */
export function rescueNeeds(g:Game):RescueNeeds{
 const n=adultCount(g),s=survivalStatus(g,0);
 let water=0,wood=0;
 if(s.enabled){
  if(s.waterSeconds<SURVIVAL_RULES.waterWarningSeconds)water=Math.max(0,Math.max(1,Math.ceil(n/R.adultsPerWaterCarrier))-s.waterWorkers);
  // STAB2 / BT8-6: cold alone is not a reason to cut when the stores already hold plenty of fuel or are at their cap (sent 2 cutters with 800-965 logs).
  // With Auto work off nobody is sent to cut wood on the player's behalf (owner rule); the alert below still says so.
  if(MANUAL_WOOD_RESCUE&&s.fuelDemandWoodPerSecond>0&&(s.fuelSeconds<R.fuelWarnSeconds||s.coldResidents>0&&s.fuelSeconds<R.fuelWarnSeconds*4&&!resourceFull(g,0,'wood')))wood=Math.max(0,Math.max(1,Math.ceil(n/R.adultsPerWoodcutter))-s.fuelWorkers);
 }
 return {water,wood,food:reserveSeconds(g,0)<R.rescueBelowSeconds};
}

/** STAB2 / BT8-1 (second case): with Auto work off and every adult locked to Food, a paid hut stood 880 s with no builder because nobody was free to pick it up.
 * A finished-paying site (no unpaid plan, not paused) that no one has worked on for BUILDER_RESCUE_SECONDS gets its single nearest adult, preferring an idle one,
 * and otherwise one the rescue itself put to work. Never someone the player is directing to build; one builder, once per site per review. */
export const BUILDER_RESCUE_SECONDS=150;
const siteSeen=new WeakMap<Game['state'],Map<number,number>>();
function rescueBuilders(g:Game){
 const st=g.state;let seen=siteSeen.get(st);if(!seen){seen=new Map();siteSeen.set(st,seen);}
 const live=new Set<number>();
 for(const b of st.buildings){
  if(b.team!==0||b.hp<=0||b.planPaused||b.plannedCost||g.finished(b)||b.build>0&&st.units.some(u=>u.buildOrder===b.id)){continue;}
  if(!hasConstructionWork(b)||st.units.some(u=>u.hp>0&&u.team===0&&(u.buildOrder===b.id||u.sitePreparationId===b.id)))continue;
  live.add(b.id);const first=seen.get(b.id)??st.time;seen.set(b.id,first);
  if(st.time-first<BUILDER_RESCUE_SECONDS)continue;
  const pool=adults(g).filter(u=>!u.militia&&!u.emergency&&!u.buildOrder&&u.carry===0&&!u.expedition&&!u.scout&&!u.trade&&!u.waterWork&&u.order!=='build'&&(!u.jobLock||(rescued.get(st)?.has(u.id)??false)||u.job==='food'||u.job==='wood'||u.job==='stone')).sort((a,c)=>Number(!!a.jobLock)-Number(!!c.jobLock)||Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z));
  const u=pool[0];if(!u)continue;
  if(orderConstruction(g,b,[u])){seen.set(b.id,st.time);g.banner('A building site had no builder for a while: one resident was sent to it.',6);}
 }
 for(const id of [...seen.keys()])if(!live.has(id))seen.delete(id);
}


/** MAN2 / BT9-3 (shared-routes worlds, Auto off): a hut and a warehouse placed at t39 and t130 stood unbuilt until t~1000. Every adult was locked to Food, so nobody cut the 52 logs and then
 * nobody mined the 3 stone ("No outcrop is worked: build a quarry"). A paid-for-later site that is short of logs or stone with nobody working that material now gets up to two hands
 * on it: idle people first, otherwise Food gatherers (only while the larder is not thin). Stone with no worked outcrop first gets a quarry planned beside the nearest one.
 * `materialShortages` is also what the HUD chip reads, so the player is told in plain words. Read-only. */
export const MATERIAL_RESCUE_RULES={hands:2,reviewSeconds:20} as const;
export function materialShortages(g:Game):{kind:'wood'|'stone';amount:number;sites:number}[]{
 const out=new Map<'wood'|'stone',{amount:number;sites:number}>();
 for(const b of g.state.buildings){
  if(b.team!==0||b.hp<=0||b.planPaused||!b.plannedCost||g.finished(b))continue;
  for(const n of planMissing(g,b))if(n.kind==='wood'||n.kind==='stone'){const e=out.get(n.kind)??{amount:0,sites:0};e.amount=Math.max(e.amount,n.amount);e.sites++;out.set(n.kind,e);}
 }
 return [...out].map(([kind,e])=>({kind,...e}));
}
const materialClock=new WeakMap<Game['state'],number>(),materialHands=new WeakMap<Game['state'],Map<number,'wood'|'stone'>>();
function rescueMaterials(g:Game){
 const st=g.state;if(st.worldOptions?.flowFieldVersion!==1)return;
 if((materialClock.get(st)??-Infinity)>st.time)return;materialClock.set(st,st.time+MATERIAL_RESCUE_RULES.reviewSeconds);
 const short=materialShortages(g),hands0=materialHands.get(st)??new Map<number,'wood'|'stone'>();materialHands.set(st,hands0);
 // Hands lent to a finished need go back to Food (the order the player gave them); anyone re-ordered since is left alone.
 {const back:Unit[]=[];for(const [id,kind] of [...hands0]){const u=st.units.find(x=>x.id===id);if(!u||u.hp<=0||!u.jobLock||u.job!==kind){hands0.delete(id);continue;}if(!short.some(m=>m.kind===kind)){back.push(u);hands0.delete(id);}}
  if(back.length){const before=g.selectedUnits().map(u=>u.id);g.clearSelect();for(const u of back)u.selected=true;g.assignJob('food');g.clearSelect();for(const u of st.units)if(before.includes(u.id))u.selected=true;}}
 if(!short.length)return;
 const parts:string[]=[];
 for(const m of short){
  if(m.kind==='wood'&&!MANUAL_WOOD_RESCUE)continue; // Auto work is off here: wood is the player's to order
  if(m.kind==='stone'&&!workedOutcropExists(g,0)){
   if(planPlayerQuarry(g,true))continue;
   // No outcrop is even known: one scout goes looking (a hut and a warehouse waited 900 s on "No stone is known nearby").
   if(!nearestOutcrop(g,0,400)&&!adults(g).some(u=>u.order==='explore'||u.expedition||u.exploreAfterDelivery)&&reserveSeconds(g,0)>=90){
    const scout=[...waitingAdults(g),...adults(g).filter(u=>u.jobLock&&u.job==='food'&&u.order==='gather')].find(u=>u.carry===0&&!u.militia&&!u.emergency&&!u.buildOrder&&!u.waterWork&&!u.studyCrop);
    if(scout&&orderExploration(g,scout)===null)g.banner('Buildings are waiting for stone and no outcrop is known: one person was sent to explore for stone.',8);
   }
   continue;}
  const working=adults(g).filter(u=>u.order==='gather'&&u.job===m.kind&&!u.waterWork).length;
  // One Food gatherer is lent while the larder holds 45 s, two while it holds six; idle people are always enough.
  const reserve=reserveSeconds(g,0),food=reserve>=45,need=Math.min(MATERIAL_RESCUE_RULES.hands,reserve>=360?2:1)-working;if(need<=0)continue;
  const pool=adults(g).filter(u=>!u.militia&&!u.emergency&&!u.buildOrder&&u.carry===0&&!u.expedition&&!u.scout&&!u.trade&&!u.waterWork&&!u.studyCrop&&!u.sitePreparationId&&u.productionProjectId===undefined&&
   (waitingAdults(g).includes(u)||food&&u.jobLock===true&&u.job==='food'&&u.order==='gather')).sort((a,c)=>Number(!!a.jobLock)-Number(!!c.jobLock));
  const hands=pool.slice(0,need);if(!hands.length)continue;
  const before=g.selectedUnits().map(u=>u.id);
  g.clearSelect();for(const u of hands)u.selected=true;g.assignJob(m.kind);
  for(const u of hands)if(u.jobLock&&u.job===m.kind)hands0.set(u.id,m.kind);
  g.clearSelect();for(const u of st.units)if(before.includes(u.id))u.selected=true;
  parts.push(`${hands.length} to ${m.kind==='wood'?'cut logs':'dig stone'}`);
 }
 if(parts.length)g.banner(`A building is waiting for materials (${short.map(m=>`${m.amount} ${m.kind==='wood'?'logs':'stone'}`).join(', ')}): sent ${parts.join(', ')}. Select them to give other orders.`,8);
}


/** STAB3 (BT11b-9): with Auto work on a paid, started site that nobody is working (seed 178642132: a hut at 43% from before t4800 to t6000, population capped at 15) gets one nearby adult after
 * AUTO_BUILDER_RULES.seconds. The work board normally fills sites, but any cause that leaves every free hand scoring something else (slots held by people who are no longer builders, long
 * routes, an unreachable approach for the first pick) used to leave the site standing for thousands of seconds. One hand per site per review, never someone carrying, armed, locked to a job,
 * committed elsewhere or without a way to the site; not while the larder is under 45 s. Shared-routes worlds with Auto work on only. */
export const AUTO_BUILDER_RULES={seconds:60,reviewSeconds:10,minReserve:45} as const;
const autoSeen=new WeakMap<Game['state'],Map<number,number>>(),autoClock=new WeakMap<Game['state'],number>();
function rescueAutoBuilders(g:Game){
 const st=g.state;if(st.worldOptions?.flowFieldVersion!==1||st.autoWorkEnabled!==true)return;
 if((autoClock.get(st)??-Infinity)>st.time)return;autoClock.set(st,st.time+AUTO_BUILDER_RULES.reviewSeconds);
 let seen=autoSeen.get(st);if(!seen){seen=new Map();autoSeen.set(st,seen);}
 const live=new Set<number>();
 for(const b of st.buildings){
  if(b.team!==0||b.hp<=0||b.planPaused||b.plannedCost||g.finished(b)||!hasConstructionWork(b)||pendingSitePreparation(b)||b.renovation||b.expansion)continue;
  const worked=st.units.some(u=>u.hp>0&&u.team===0&&u.type==='worker'&&!u.militia&&(u.buildOrder===b.id||u.sitePreparationId===b.id||u.order==='build'&&u.node===b));
  if(worked)continue;
  live.add(b.id);const first=seen.get(b.id)??st.time;seen.set(b.id,first);
  if(st.time-first<AUTO_BUILDER_RULES.seconds||reserveSeconds(g,0)<AUTO_BUILDER_RULES.minReserve)continue;
  const pool=adults(g).filter(u=>!u.militia&&!u.emergency&&!u.buildOrder&&u.sitePreparationId===undefined&&!u.jobLock&&u.carry===0&&!u.expedition&&!u.scout&&!u.trade&&!u.waterWork&&!u.studyCrop&&!u.recalled&&!u.resting&&!u.shelterId&&!u.visit&&!u.envoy&&!u.foundingJourney&&!u.tributeJourney&&u.drill==null&&!hasTaskCommitment(u)&&u.productionProjectId===undefined&&['idle','hold','gather'].includes(u.order)&&(g.buildingWorkReached(u,b)||!!g.interactionSpot(u,b))).sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z));
  if(pool[0]&&orderConstruction(g,b,[pool[0]]))seen.set(b.id,st.time);
 }
 for(const id of [...seen.keys()])if(!live.has(id))seen.delete(id);
}

/** FAM13: see FAM13_RULES. Idle people sealed into a small walk region away from the hall are set down on the nearest ground that reaches it. */
const pocketSeen=new WeakMap<Game['state'],Map<number,number>>(),pocketClock=new WeakMap<Game['state'],number>();
function releasePockets(g:Game){
 const st=g.state;if(!FAM13_RULES.releasePockets||st.worldOptions?.flowFieldVersion!==1||st.autoWorkEnabled!==true)return;
 if((pocketClock.get(st)??-Infinity)>st.time)return;pocketClock.set(st,st.time+POCKET_REVIEW);
 let seen=pocketSeen.get(st);if(!seen){seen=new Map();pocketSeen.set(st,seen);}
 const home=g.campOf(0),wb=g.workBoard,live=new Set<number>();
 for(const u of st.units){
  if(u.team!==0||u.hp<=0||u.order!=='idle'||u.carry>0||u.boat||u.expedition||u.scout||u.trade||u.visit)continue;
  if(wb.connected(g,u.x,u.z,home.x,home.z))continue;
  if(wb.componentCells(g,u.x,u.z)>POCKET_CELLS)continue; // another settlement or island, not a pocket
  live.add(u.id);const first=seen.get(u.id)??st.time;seen.set(u.id,first);
  if(st.time-first<POCKET_SECONDS)continue;
  const near=(x:number,z:number)=>g.walkable(x,z)&&wb.connected(g,x,z,home.x,home.z)&&!st.buildings.some(b=>g.solidBuilding(b)&&Math.abs(x-b.x)<b.w*.4+u.r&&Math.abs(z-b.z)<b.d*.4+u.r);
  search:for(let radius=2;radius<=30;radius+=2)for(let i=0;i<24;i++){
   const x=u.x+Math.sin(i*Math.PI/12)*radius,z=u.z+Math.cos(i*Math.PI/12)*radius;
   if(!near(x,z))continue;
   u.x=x;u.z=z;u.y=g.height(x,z);u.tx=x;u.tz=z;u.node=null;u.target=null;u.order='idle';u.workCheckAt=0;u.stuckT=0;seen.delete(u.id);live.delete(u.id);break search;
  }
 }
 for(const id of [...seen.keys()])if(!live.has(id))seen.delete(id);
}

/** Once a second from the economy tick. Returns the number of people given a job (0 mostly). */
export function tickIdleRescue(g:Game):number{
 const st=g.state;if(st.autoWorkEnabled===true&&!st.ended&&!st.paused&&g.tribe(0)?.alive&&!st.founding&&!g.awaitingStart){rescueAutoBuilders(g);releasePockets(g);}
 if(st.autoWorkEnabled!==false||st.ended||st.paused||!g.tribe(0)?.alive||st.founding||g.awaitingStart)return 0;
 rescueBuilders(g);rescueMaterials(g);
 const waiting=waitingAdults(g);
 const everyone=waiting.length>0&&waiting.length>=adultCount(g);
 if(everyone&&st.time>=R.alertAfter&&!alerted.has(st)){alerted.add(st);g.banner(`Nobody is working: Auto work is off. Select your people and press Food (keep one on Village > Work > Collect water), or turn Auto work on.`,10);}
 if((lastRescue.get(st)??-Infinity)+R.rescueEvery>st.time)return 0;
 const needs=rescueNeeds(g);
 if(!needs.water&&!needs.wood&&!needs.food)return 0;
 const book=rescued.get(st)??new Map<number,ResKind>();rescued.set(st,book);
 for(const id of [...book.keys()]){const u=st.units.find(x=>x.id===id);if(!u||!stillRescued(st,u))book.delete(id);}
 // Idle people first, then people already put on Food by an earlier rescue, who are moved only when water or warmth needs hands.
 const pool:Unit[]=[...waiting];
 if(needs.water||needs.wood)for(const u of adults(g))if(stillRescued(st,u)&&book.get(u.id)==='food'&&!pool.includes(u))pool.push(u);
 if(!pool.length)return 0;
 lastRescue.set(st,st.time);
 const before=g.selectedUnits().map(u=>u.id);
 const only=(us:Unit[])=>{g.clearSelect();for(const u of us)u.selected=true;};
 const put=(us:Unit[],job:ResKind)=>{if(!us.length)return;only(us);g.assignJob(job);for(const u of us)if(u.jobLock&&u.job===job)book.set(u.id,job);};
 const parts:string[]=[];let given=0;
 // Water: one carrier at a time through the ordinary water order, so loads are delivered by the normal executor.
 let carriers=0;
 for(let i=0;i<needs.water&&pool.length;i++){
  const u=pool[0];book.delete(u.id);
  if(u.jobLock){g.interruptMission(u);u.job=null;u.jobLock=false;u.node=null;u.target=null;u.order='idle';}
  only([u]);
  if(!beginWaterCollection(g,0,true).accepted){if(!u.jobLock&&!u.waterWork&&needs.food)put([u],'food');break;}
  pool.shift();carriers++;given++;
 }
 if(carriers)parts.push(`${carriers} to carry water`);
 // Warmth: firewood while fuel is short or anybody is cold.
 const woodcutters=pool.splice(0,Math.min(needs.wood,pool.length));
 if(woodcutters.length){for(const u of woodcutters)book.delete(u.id);put(woodcutters,'wood');given+=woodcutters.length;parts.push(`${woodcutters.length} to cut firewood`);}
 // Food: everyone idle that is left while the larder is thin; people already on Food stay as they are.
 if(needs.food){
  const hands=pool.filter(u=>!stillRescued(st,u)||book.get(u.id)!=='food');
  put(hands,'food');if(hands.length){given+=hands.length;parts.push(`${hands.length} to gather food`);}
 }
 g.clearSelect();for(const u of g.state.units)if(before.includes(u.id))u.selected=true;
 if(!parts.length)return 0;
 if(!needs.water&&!needs.wood)g.banner(`Food is running out and ${given===1?'one person was':`${given} people were`} idle: sent to gather food. Select them to give other orders.`,8);
 else g.banner(`Auto work is off and the village is short of ${[needs.water&&'water',needs.wood&&'warmth',needs.food&&'food'].filter(Boolean).join(', ')}: sent ${parts.join(', ')}. Select them to give other orders.`,8);
 return given;
}
