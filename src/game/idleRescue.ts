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
import {survivalStatus,beginWaterCollection,SURVIVAL_RULES} from './survivalNeeds';

export const IDLE_RESCUE_RULES={alertAfter:45,rescueBelowSeconds:240,rescueEvery:30,adultsPerWaterCarrier:5,adultsPerWoodcutter:4,fuelWarnSeconds:180} as const;
const R=IDLE_RESCUE_RULES;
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
  if(s.fuelDemandWoodPerSecond>0&&(s.fuelSeconds<R.fuelWarnSeconds||s.coldResidents>0&&s.fuelSeconds<R.fuelWarnSeconds*4&&!resourceFull(g,0,'wood')))wood=Math.max(0,Math.max(1,Math.ceil(n/R.adultsPerWoodcutter))-s.fuelWorkers);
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

/** Once a second from the economy tick. Returns the number of people given a job (0 mostly). */
export function tickIdleRescue(g:Game):number{
 const st=g.state;if(st.autoWorkEnabled!==false||st.ended||st.paused||!g.tribe(0)?.alive||st.founding||g.awaitingStart)return 0;
 rescueBuilders(g);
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
