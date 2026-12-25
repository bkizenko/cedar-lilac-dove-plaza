import {cisternTotals} from '@/game/cisterns';
/**
 * Game-reading half of the glanceable layer. Read-only: nothing here mutates the sim, sends a command or rolls a number.
 * Supply days come from the same food and water rules the sim runs; alerts come from the same fields the old notification stack read.
 */
import {plural} from '@/game/plural';
import type {Game} from '@/game/sim';
import {reserveSeconds} from '@/game/settlement';
import {simulationDaySeconds,yearSecondsOf} from '@/game/calendarPacing';
import {SURVIVAL_RULES,collectedWaterDemand} from '@/game/survivalNeeds';
import {coldAdvice} from '@/game/coldAdvice';
import {planStatus,siteBlockedWords} from '@/game/construction';
import {pendingSitePreparation,sitePreparationStatus} from '@/game/sitePreparation';
import {BUILDINGS} from '@/game/constants';
import {exposedHarvestUnits} from '@/game/production';
import {foodAlerts} from '@/game/foodGuard';
import {harvestBacklogAlert} from '@/game/cerealProcessing';
import {measureVillageWorkload} from '@/game/villageWorkload';
import type {Unit} from '@/game/types';
import type {Alert} from './glanceModel';
import {wildAlert} from '@/game/wildCraftControl';
import {materialShortages} from '@/game/idleRescue';
import {workedOutcropExists} from '@/game/settlement';
import {visibleLandDefenseThreat} from '@/game/defense';

export const RAIDER_SIGHT_METERS=140;
const residents=(g:Game)=>g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.expedition&&!u.visit);

/** Days of food at the current appetite, from the sim's own reserve rule. Null when nobody eats. */
export function foodDays(g:Game):number|null{
 const s=reserveSeconds(g,0);return Number.isFinite(s)?s/simulationDaySeconds:null;
}
/** Days of collected water at the survival rule's per-person draw. Null before survival rules apply or with no current draw. */
export function drinkingLiters(g:Game){
 const jars=g.tribe(0).survival?.waterLiters;
 return jars===undefined?undefined:jars+cisternTotals(g,0).stored;
}
export function waterDays(g:Game,total=drinkingLiters(g)):number|null{
 if(g.state.survivalVersion!==1)return null;const stock=total;if(stock===undefined)return null;
 const use=collectedWaterDemand(g,0)*simulationDaySeconds;
 return use>0?stock/use:null;
}

/** Foes the player can currently see within raider range of the hall or any own resident, nearest to home first. */
export function visibleRaiders(g:Game){
 const home=g.campOf(0),mine=residents(g).filter(u=>!u.prisoner);
 const halls=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type==='townhall'&&g.finished(b));
 const distance=(u:Unit)=>halls.reduce((d,h)=>Math.min(d,Math.hypot(u.x-h.x,u.z-h.z)),Math.hypot(u.x-home.x,u.z-home.z));
 const seen:{u:Unit;d:number}[]=[];
 for(const u of g.state.units){
  if(u.team===0||u.visit||u.caravanArmed&&u.carry>0||u.envoy||!visibleLandDefenseThreat(g,u))continue;
  const d=distance(u);
  if(d<=RAIDER_SIGHT_METERS||mine.some(m=>Math.hypot(u.x-m.x,u.z-m.z)<=RAIDER_SIGHT_METERS/2))seen.push({u,d});
 }
 return seen.sort((a,b)=>a.d-b.d).map(row=>row.u);
}

/** UI4 / BT9-3,4: a construction site that has made no progress for this many simulation seconds is flagged (about two game hours of waiting). */
export const STUCK_SITE_SECONDS=120;
type SiteMark={p:number;at:number};
const siteWatch=new WeakMap<Game,{state:Game['state'];marks:Map<number,SiteMark>}>();
/** Own unfinished sites that have not advanced for `seconds`, longest-waiting first, each with the plain-words reason. Keeps its own clock per game; a new game starts clean. */
export function stuckSites(g:Game,seconds=STUCK_SITE_SECONDS){
 let w=siteWatch.get(g);if(!w||w.state!==g.state){w={state:g.state,marks:new Map()};siteWatch.set(g,w);}
 const now=g.state.time,out:{b:Game['state']['buildings'][number];waited:number;reason:string}[]=[],live=new Set<number>();
 for(const b of g.state.buildings){
  if(b.team!==0||b.hp<=0||b.build>=1||b.planPaused||b.renovation)continue;
  live.add(b.id);
  // progress moves when the site is paid (drawing -> raising), when raising advances, or when clearing removes a source
  const prep=pendingSitePreparation(b),p=prep?-sitePreparationStatus(g,b).remaining.length:(b.plannedCost?0:1)+b.build;
  const m=w.marks.get(b.id);if(!m||m.p!==p){w.marks.set(b.id,{p,at:now});continue;}
  const waited=now-m.at;if(waited<seconds)continue;
  let reason=siteBlockedWords(g,b)??planStatus(g,b);
  if(!b.plannedCost&&!prep&&reason.startsWith('Building'))reason='No builder is working on it: select a few people and press Build, or check that someone is free and can walk to it.';
  out.push({b,waited,reason});
 }
 for(const id of [...w.marks.keys()])if(!live.has(id))w.marks.delete(id);
 return out.sort((a,c)=>c.waited-a.waited);
}
const waitWords=(s:number)=>s>=120?`${Math.round(s/60)} min`:`${Math.round(s)} s`;

/** PLAY2 / BT11b-9: a shortage of a stone or two clears on the next delivery; the chip waits until a material has stayed short this long (simulation seconds). */
export const SHORTAGE_CHIP_SECONDS=12;
const shortSince=new WeakMap<Game,{state:Game['state'];since:Map<string,number>}>();
export function settledShortages<T extends {kind:string}>(g:Game,short:T[]):T[]{
 let w=shortSince.get(g);if(!w||w.state!==g.state){w={state:g.state,since:new Map()};shortSince.set(g,w);}
 const now=g.state.time,live=new Set(short.map(m=>m.kind));
 for(const k of [...w.since.keys()])if(!live.has(k)||(w.since.get(k)!>now))w.since.delete(k);
 for(const k of live)if(!w.since.has(k))w.since.set(k,now);
 return short.filter(m=>now-(w!.since.get(m.kind)??now)>=SHORTAGE_CHIP_SECONDS);
}
/**
 * Every current problem, each with the place it is happening when it has one. Per-person alerts point at the worst-off person.
 * `workloadPercent` is passed in (it is expensive and the caller already throttles it).
 */
export function detectAlerts(g:Game,workloadPercent:number|null=null):Alert[]{
 const out:Alert[]=[];if(g.fieldOnly)return out; // two armies on open ground: nothing of a village to warn about
 const at=(u:{x:number;z:number;y?:number})=>({x:u.x,y:u.y??g.height(u.x,u.z),z:u.z});
 let starving=0,thirsty=0,freezing=0,full=0,noEntrance=0;
 type Worst={u:Unit;v:number}|null;
 let worstHunger=null as Worst,worstThirst=null as Worst,worstCold=null as Worst,firstFull=null as Unit|null;
 for(const u of g.state.units){
  if(u.team!==0||u.hp<=0)continue;
  if(u.workReason?.includes('cache full')){full++;firstFull??=u;}
  if(u.workReason==='No reachable workplace entrance')noEntrance++;
  const h=u.hunger??0;if(h>=60){starving++;if(!worstHunger||h>worstHunger.v)worstHunger={u,v:h};}
  const th=u.thirstSeconds??0;if(th>=SURVIVAL_RULES.thirstGraceSeconds){thirsty++;if(!worstThirst||th>worstThirst.v)worstThirst={u,v:th};}
  const c=u.coldSeconds??0;if(c>=SURVIVAL_RULES.coldGraceSeconds){freezing++;if(!worstCold||c>worstCold.v)worstCold={u,v:c};}
 }
 const raiders=visibleRaiders(g);
 if(raiders.length){
  const attackers=raiders.filter(u=>u.seaRaid?.plan?.intent!=='scout'||u.order==='attack'||u.order==='attackmove');
  const scouting=!attackers.length,group=scouting?raiders:attackers;
  out.push({kind:'raiders',severity:scouting?'warning':'critical',count:group.length,
   title:scouting?'Scouts sighted':'Raiders near',tip:`${group.length} ${scouting?'scout':'raider'}${group.length===1?'':'s'} in sight`,at:at(group[0])});
 }
 // BT9-1: the chip appears as soon as the store is about to run dry, not only once people are already dying of thirst.
 const lowWater=(()=>{
  if(g.state.survivalVersion!==1)return null;const stock=drinkingLiters(g);if(stock===undefined)return null;
  const use=collectedWaterDemand(g,0);if(!(use>0))return null;
  const secs=stock/use;return secs<SURVIVAL_RULES.waterWarningSeconds?{empty:stock<=0,secs,drinkers:Math.max(1,Math.round(use/SURVIVAL_RULES.waterLitersPerPersonSecond))}:null;
 })();
 if(thirsty)out.push({kind:'thirsty',severity:'critical',count:thirsty,title:lowWater?.empty?'Out of water':'Thirsty: water',tip:`${thirsty} dangerously thirsty${lowWater?.empty?', no water in store':''}: Water → Collect water. One carrier brings one trip at a time, send several.`,at:worstThirst?at(worstThirst.u):undefined});
 else if(lowWater)out.push({kind:'thirsty',severity:lowWater.empty?'critical':'warning',count:lowWater.drinkers,title:lowWater.empty?'Out of water':'Water is low',tip:lowWater.empty?`No drinking water in store for ${plural(lowWater.drinkers,'person','people')}: Water → Collect water, send several carriers.`:`Drinking water runs out in ${Math.max(1,Math.round(lowWater.secs))} s: Water → Collect water.`});
 if(starving)out.push({kind:'starving',severity:'critical',count:starving,tip:`${starving} starving`,at:worstHunger?at(worstHunger.u):undefined});
 if(freezing)out.push({kind:'freezing',severity:'critical',count:freezing,tip:`${freezing} freezing`,at:worstCold?at(worstCold.u):undefined});
 // COLD1: the chip appears at 20 s of exposure (before damage) with a plain 'what to do' sentence; the critical 'freezing' card still takes over at 180 s.
 {const adv=coldAdvice(g,0);if(adv)out.push({kind:'cold',severity:'warning',count:adv.cold,tip:adv.tip,at:adv.worst?at(adv.worst):undefined});}
 if(full)out.push({kind:'full',severity:'warning',count:full,tip:`${full} blocked by full material stores`,at:firstFull?at(firstFull):undefined});
 // STAB2 / BT8-5: a hearth or workshop packed against its neighbours can have no free entrance; its workers stood idle for 1400 s with no signal.
 if(noEntrance)out.push({kind:'harvest',severity:'warning',count:noEntrance,tip:`${noEntrance} ${noEntrance===1?'person cannot':'people cannot'} reach their workplace entrance: it is boxed in. Move or demolish a crowding building.`});
 // MAN2 / BT9-3: a hut stood unbuilt for 900 s with only a per-person line saying it was waiting for logs and then stone; say which material blocks the village.
 {const short=g.state.worldOptions?.flowFieldVersion===1?settledShortages(g,materialShortages(g)):[];
  if(short.length)out.push({kind:'materials',severity:'warning',count:short.reduce((n,m)=>n+m.amount,0),tip:short.map(m=>`${m.sites===1?'A building is':`${m.sites} buildings are`} waiting for ${m.amount} ${m.kind==='wood'?'logs':'stone'}: select people and press ${m.kind==='wood'?'Wood':'Stone'}${m.kind==='stone'&&!workedOutcropExists(g,0)?' (no outcrop is worked yet: build a quarry beside one, Build > Industry)':''}`).join('. ')+'.'});}
 const harvest=harvestBacklogAlert(g),exposed=harvest?0:exposedHarvestUnits(g,0);
 if(exposed>=8)out.push({kind:'exposed',severity:'warning',count:Math.floor(exposed),tip:`${Math.floor(exposed)} harvest units exposed to spoilage`});
 for(const tip of foodAlerts(g))out.push({kind:'harvest',severity:'warning',count:1,tip});
 if(harvest)out.push({kind:'harvest',severity:'warning',count:1,tip:harvest});
 if(workloadPercent!==null&&workloadPercent>100)out.push({kind:'backlog',severity:'warning',count:Math.ceil(workloadPercent),tip:`Work backlog, ${Math.ceil(workloadPercent)}% of capacity`});
 const stuck=stuckSites(g);
 if(stuck.length){const s0=stuck[0];out.push({kind:'stuck',severity:'warning',count:stuck.length,tip:`${BUILDINGS[s0.b.type]?.name??'A building'} site has had no work for ${waitWords(s0.waited)}: ${s0.reason}${stuck.length>1?` (+${stuck.length-1} more)`:''}`,at:at(s0.b)});}
 const wild=wildAlert(g);if(wild)out.push({kind:'wild',severity:'warning',count:wild.count,tip:wild.tip,at:{x:wild.x,y:g.height(wild.x,wild.z),z:wild.z}});
 return out;
}
const workloads=new WeakMap<object,{at:number;percent:number|null}>();
/** Weighing everybody's work is the dearest thing the panels ask for: once in four seconds, and one answer for all of them. */
export const workloadOf=(g:Game)=>{const now=performance.now(),had=workloads.get(g.state);if(had&&now-had.at<4000)return had.percent;const percent=measureVillageWorkload(g).workloadPercent;workloads.set(g.state,{at:now,percent});return percent;};

export type WinterOutlook={phase:'autumn'|'winter';thawDays:number;winterStartDays:number;foodDays:number;shortfallDays:number;level:'critical'|'low'};
/**
 * Winter countdown: food days left against days until the first thaw (the start of spring, the next calendar year turn).
 * Null unless it is autumn or winter, food days are finite and the stock will not last to the thaw. Pure read of the calendar and reserve rule.
 */
export function winterOutlook(g:Game):WinterOutlook|null{
 const fd=foodDays(g);if(fd===null)return null;
 const year=yearSecondsOf(g.state),t=g.state.time%year,q=year/4,phase=Math.floor(t/q);
 if(phase<2)return null;
 const thawDays=(year-t)/simulationDaySeconds,winterStartDays=Math.max(0,(3*q-t)/simulationDaySeconds);
 const need=phase===3?thawDays:thawDays;
 if(fd>=need)return null;
 const shortfall=need-fd;
 return {phase:phase===3?'winter':'autumn',thawDays,winterStartDays,foodDays:fd,shortfallDays:shortfall,level:fd<=Math.min(3,need/2)?'critical':'low'};
}
