/**
 * Civs runtime (design sections 4.1-4.4 and 9). Package C2. Registered as tick hook 'civs:review' and society event
 * hook 'civs:events'; both return at once when state.civs is absent, so default games and old saves are unchanged.
 *
 * Per step the hook only compares clock windows (no state of its own, so a loaded save resumes the same rotation):
 * - each review window (30 s) ONE society is reviewed, in rotation: vigour from measures the sim already keeps
 *   (civs/measure.ts), one phase step (civs/phase.ts), then decline effects through existing systems;
 * - each season (ARRIVAL_RULES.seasonSeconds) the arrival check runs once (civs/arrivals.ts), a rumour is reported one
 *   season ahead (trader if the player is in contact with a society, otherwise a lookout), lapsed offers close and
 *   taxed posts pay;
 * - a rumour whose time has come lands (civs/landing.ts).
 * motives/measure.ts is never called here (its labour motive runs measureVillageWorkload, which is heavy); the
 * arrival inputs are read from cheap counts instead.
 */
import type {Game} from '../sim';
import {registerTickHook,registerSocietyEventHook,type SocietyEvent} from '../extensions';
import {hash32,makeRng,clamp01} from '../rulerCore';
import {ensureRecord,reviewCiv,recoverWeight,civLine} from './phase';
import {measureVigourInputs} from './measure';
import {newAbroad,seasonAbroad} from './abroad';
import {seasonSecondsOf} from '../calendarPacing';
import {ARRIVAL_RULES,dueLandings,consumeArrival,type ArrivalInputs} from './arrivals';
import {rumourReport} from './rumours';
import {findArrivalSite,landArrival,openSlots,reusableSlots,landingFrame,arrivalGround} from './landing';
import {successorStates} from './successors';
import {seasonBehaviours} from './behaviour';
import {fileReport} from '../realm/reports';
import {lifeEvent} from '../communities';
import {reserveSeconds,isDependent} from '../settlement';
import {hasTaskCommitment} from '../workCommitments';
import {livingPeople} from '../rulersRuntime';
import {legitimacyOf,ensureDecisions,remember} from '../societyRuntime';
import {noteArrivals,noteDepartures} from '../societyCivicRuntime';
import {notifySocietyEvent} from '../extensions';
import type {CivRecord,Rumour} from './schema';
import type {Unit} from '../types';

export const CIVS_RUNTIME={version:1,
 /** one society reviewed per window, in rotation */reviewWindowSeconds:30,
 /** chance per review that one adult of a declining society leaves for a neighbour */leaveChance:.5,
 /** this few, starving, give up their village */lastFew:6,
 /** open-land survey: grid points per side */surveyGrid:6} as const;

const rivalIds=(g:Game)=>g.state.tribes.filter(t=>t.id!==0&&t.id!==3).map(t=>t.id);
// A move cannot transfer a reserved job (even a paused clay claim) or its load to another society.
const busy=(u:Unit)=>!!(u.foundingJourney||u.envoy||u.scout||u.visit||u.expedition||u.trade||u.tributeJourney||u.recalled||u.emergency||u.prisoner||u.buildOrder!==undefined||u.escortId!==undefined||u.refugee||u.militia||
 u.carry>0||Object.values(u.itemCargo??{}).some(Boolean)||hasTaskCommitment(u));
/** Who cannot walk off with the last of a dying village: someone out on a task, or with a piece of work on the bench. What is in hand goes along, and those who stood guard have nothing left to guard. */
export const heldBack=(u:Unit)=>busy({...u,carry:0,itemCargo:undefined,militia:false});
const hallOf=(g:Game,team:number)=>g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));

/** Societies in the review rotation: living rivals, and fallen ones whose record has not yet closed. */
export function rotation(g:Game):number[]{
 const c=g.state.civs;if(!c)return [];
 return rivalIds(g).filter(id=>g.tribe(id)?.alive||c.records.some(r=>r.team===id&&r.phase!=='collapsed'));
}
/** Reviews one society now. Returns the stored record (or null when there is nothing to review). */
export function reviewTeam(g:Game,team:number):CivRecord|null{
 const c=g.state.civs,t=g.tribe(team);if(!c||!t||team===0||team===3)return null;
 const time=g.state.time,origin=(g.state.rulers?.decisions?.breakaways??[]).some(b=>b.newTeam===team)?'breakaway':'native';
 let rec=ensureRecord(c,team,time,origin);const dead=!t.alive||livingPeople(g,team)===0;
 if(rec.phase==='collapsed'&&!dead){ // refounded outside civs (raiders settling a camp, a captive's return, a community standing up again): a new record
  c.records.splice(c.records.indexOf(rec),1);rec=ensureRecord(c,team,time,origin);}
 const next=reviewCiv(rec,measureVigourInputs(g,team,rec),time,dead);
 const i=c.records.indexOf(rec);c.records[i]=next;
 if(next.phase!==rec.phase)onPhase(g,next,rec.phase,dead);
 const now=c.records.find(r=>r.team===team)!;
 if(now.phase==='declining'&&t.alive&&!lastLeave(g,team))declineEffects(g,now);
 return now;
}
function onPhase(g:Game,rec:CivRecord,from:CivRecord['phase'],dead:boolean){
 const t=g.tribe(rec.team),at=hallOf(g,rec.team)??g.campOf(rec.team),known=(g.state.contacts??[]).includes(rec.team);
 if((rec.phase==='declining'||rec.phase==='rising'||rec.phase==='settled')&&(known||g.testMode))lifeEvent(g,0,civLine(t.name,rec),at.x,at.z);
 if(rec.phase!=='collapsed')return;
 void from;
 if(dead){if(known)lifeEvent(g,0,`${t.name} have fallen`,at.x,at.z);return;}
 // fell with people left: successor states from its other halls, the homeless scatter, the rump carries on declining
 const r=successorStates(g,rec.team);
 if(known||r.successors.length)lifeEvent(g,0,`${t.name} have fallen${r.successors.length?`: ${r.successors.map(id=>g.tribe(id).name).join(', ')} stand on their own`:''}`,at.x,at.z);
 const c=g.state.civs!,cur=c.records.find(x=>x.team===rec.team);
 if(cur&&livingPeople(g,rec.team)>0){cur.phase='declining';cur.phaseSince=g.state.time;}
}
/**
 * Decline through systems that exist: a free adult may leave for the nearest neighbour that has room (a willing
 * migrant: a real person changing society), and a badly ruled people fails to pull out (section 4.2: its 'recover'
 * plan is dropped with chance 1 - recoverWeight(legitimacy), so the next review has to choose again).
 */
export function declineEffects(g:Game,rec:CivRecord){
 const team=rec.team,window=Math.floor(g.state.time/CIVS_RUNTIME.reviewWindowSeconds),r=makeRng(hash32(g.state.seed,'civs:decline',team,window));
 if(r()<CIVS_RUNTIME.leaveChance){
  const home=g.campOf(team);
  const to=rivalIds(g).filter(id=>id!==team&&g.tribe(id)?.alive&&!g.isFoe(team,id)&&hallOf(g,id)&&g.popNow(id)<g.popCap(id))
   .sort((a,b)=>{const ha=hallOf(g,a)!,hb=hallOf(g,b)!;return Math.hypot(ha.x-home.x,ha.z-home.z)-Math.hypot(hb.x-home.x,hb.z-home.z)||a-b;})[0];
  const u=to===undefined?undefined:g.state.units.filter(x=>x.team===team&&x.hp>0&&x.type==='worker'&&!busy(x)&&!isDependent(g,x)).sort((a,b)=>a.id-b.id)[0];
  if(to!==undefined&&u&&livingPeople(g,team)>2){
   const h=hallOf(g,to)!;g.interruptMission(u);u.team=to;u.homeHall=h.id;u.order='move';u.job=null;u.node=null;u.target=null;u.tx=h.x+3;u.tz=h.z+3;u.workReason=`Left a declining people for ${g.tribe(to).name}`;
   noteDepartures(g,team,1);noteArrivals(g,to,1,false);notifySocietyEvent(g,{kind:'joined',team:to,from:team,unitId:u.id,via:'migrant'});
  }
 }
 const d=ensureDecisions(g),key=String(team);
 if(d?.plans[key]?.kind==='recover'&&r()>recoverWeight(legitimacyOf(g,team))){delete d.plans[key];remember(g,team,'plan','could not hold to its plan to recover');}
}

/** Unclaimed room that passes the real hall placement test, 0..1, from a coarse grid over the inhabited reach. */
export function measureOpenLand(g:Game):number{
 const f=landingFrame(g),n=CIVS_RUNTIME.surveyGrid,unclaimed=arrivalGround(g);
 const probe=rivalIds(g).find(id=>g.tribe(id))??1;let land=0,open=0;
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const x=(-1+(2*i+1)/n)*f.reach,z=(-1+(2*j+1)/n)*f.reach;
  if(!g.walkable(x,z))continue;land++;
  if(!unclaimed(x,z))continue;
  if(g.placementValid('townhall',x,z,probe))open++;
 }
 return land?open/land:0;
}
/** The arrival check inputs, from cheap counts (no motive measures in the tick). */
export function arrivalInputs(g:Game):ArrivalInputs{
 const s=g.state,f=landingFrame(g),live=rivalIds(g).filter(id=>g.tribe(id)?.alive);
 const player=hallOf(g,0),near=player?Math.min(Infinity,...live.map(id=>hallOf(g,id)).filter(Boolean).map(h=>Math.hypot(h!.x-player.x,h!.z-player.z))):Infinity;
 const famine=live.length?live.reduce((n,id)=>n+clamp01(1-reserveSeconds(g,id)/600),0)/live.length:0;
 return {seed:s.seed,time:s.time,freeSlots:openSlots(g),openLand:measureOpenLand(g),coastal:!f.pangaea&&(g.world.dockSites?.length??0)>0,
  frontierContest:Number.isFinite(near)?clamp01((400-near)/250):0,famine,exileClaim:live.some(id=>(s.contacts??[]).includes(id))};
}
/** The trader who brings word: a living, peaceful society the player is in contact with (lowest id), else none (a lookout). */
export const traderSource=(g:Game)=>rivalIds(g).find(id=>g.tribe(id)?.alive&&!g.tribe(id).hostile&&(g.state.contacts??[]).includes(id));

/** Seconds between looks beyond the edge: a season of this world, never longer than a Classic one. */
export const seasonLook=(g:Game)=>Math.min(ARRIVAL_RULES.seasonSeconds,Math.max(150,seasonSecondsOf(g.state)));
/** How good this land looks to people elsewhere: room to settle, and somebody who does well here. */
export function landDraw(g:Game,openLand:number){let best=0;for(const t of g.state.tribes)if(t.alive&&t.id!==3)best=Math.max(best,clamp01(g.popNow(t.id)/90)*clamp01(reserveSeconds(g,t.id)/500));return clamp01(.55*openLand+.45*best);}
/** The countries past the edge live their season; if some of their people have cause to leave and there is room here, word of them comes ahead. */
function fromAbroad(g:Game,i:ArrivalInputs):Rumour|null{
 const c=g.state.civs!,A=c.abroad??=newAbroad(g.state.seed),busy=c.rumours.length>=ARRIVAL_RULES.maxPending;
 const out=seasonAbroad(A,g.state.seed,landDraw(g,i.openLand),!busy&&i.freeSlots>0&&i.openLand>=ARRIVAL_RULES.minOpenLand,!!i.coastal);if(!out)return null;
 const r:Rumour={id:c.nextId++,at:g.state.time,side:out.side,kind:out.kind,lands:g.state.time+seasonLook(g),people:out.people,why:out.why},from=traderSource(g);if(from!==undefined)r.heardFrom=from;c.rumours.push(r);return r;
}
/** The last of a starving people do not wait to die beside an empty store: they walk to the nearest who will have them, and their village is left to the weather. */
export function lastLeave(g:Game,team:number):number{
 if(livingPeople(g,team)>CIVS_RUNTIME.lastFew||reserveSeconds(g,team)>90)return 0;const home=g.campOf(team);
 const far=(id:number)=>{const h=hallOf(g,id)!;return Math.hypot(h.x-home.x,h.z-home.z);};
 const to=g.state.tribes.filter(t=>t&&t.id!==team&&t.id!==3&&t.alive&&!g.isFoe(team,t.id)&&hallOf(g,t.id)&&g.popNow(t.id)<g.popCap(t.id)&&reserveSeconds(g,t.id)>240&&(t.id!==0||g.state.growthPolicy!=='stable')).sort((a,b)=>far(a.id)-far(b.id)).find(t=>{const h=hallOf(g,t.id)!;return g.workBoard.connected(g,home.x,home.z,h.x,h.z);});
 if(!to)return 0;const h=hallOf(g,to.id)!;let n=0;
 for(const u of g.state.units){if(u.team!==team||u.hp<=0||u.prisoner||u.type==='leader'||heldBack(u))continue;g.interruptMission(u);u.team=to.id;u.homeHall=h.id;u.order='move';u.job=null;u.node=null;u.target=null;u.tx=h.x+3;u.tz=h.z+3;u.workReason=`Nothing left at home; walking to ${to.name}`;n++;notifySocietyEvent(g,{kind:'joined',team:to.id,from:team,unitId:u.id,via:'refugee'});}
 if(n){noteDepartures(g,team,n);noteArrivals(g,to.id,n,true);const name=g.tribe(team).name;remember(g,to.id,'plan',`took in the last ${n} of ${name}`,team);if((g.state.contacts??[]).includes(team)||to.id===0)lifeEvent(g,0,`The last ${n} of ${name} walk to ${to.id===0?'your hall':to.name}`,home.x,home.z);}
 return n;
}
/** Once per season. Returns the rumour written, if any. */
export function seasonCheck(g:Game){
 const c=g.state.civs;if(!c)return null;
 seasonBehaviours(g);
 const inputs=arrivalInputs(g);
 // Recheck sites on every coast when the coarse grid missed potential towns.
 if(inputs.freeSlots>0&&inputs.openLand<ARRIVAL_RULES.minOpenLand&&!c.rumours.length){
  const probe=rivalIds(g).find(id=>g.tribe(id))??1;
  for(const side of ['n','s','e','w'] as const){
   if(findArrivalSite(g,probe,side,'landSeekers',g.state.seed)){inputs.openLand=ARRIVAL_RULES.minOpenLand;break;}
  }
 }
 const r=fromAbroad(g,inputs);
 if(r){
  const rep=rumourReport(r),f=landingFrame(g),d={n:{x:0,z:-1},s:{x:0,z:1},e:{x:1,z:0},w:{x:-1,z:0}}[r.side];
  const row=fileReport(g,{scope:{kind:'realm'},severity:'notice',cause:`civs:rumour:${r.id}`,text:rep.text,jump:{x:d.x*f.reach,z:d.z*f.reach}});
  if(!row)g.banner(rep.text,3.5);
 }
 return r;
}
/** Lands every rumour whose time has come. A landing that finds no slot or no ground turns back (the rumour is spent). */
export function landDue(g:Game){
 const c=g.state.civs;if(!c)return [];
 const out=[];
 for(const r of dueLandings(c,g.state.time)){
  const noPeers=!rivalIds(g).some(i=>g.tribe(i).alive&&livingPeople(g,i)>0);
  const few=!noPeers&&rivalIds(g).filter(i=>g.tribe(i).alive&&livingPeople(g,i)>0).length<FEWEST_PEOPLES;
  const size=noPeers?Math.min(100,Math.max(24,Math.ceil(g.popNow(0)*.72))):few?Math.min(70,Math.max(12,Math.ceil(g.popNow(0)*.35))):0;
  let res:ReturnType<typeof landArrival>=null;
  try{res=noPeers||few?landArrival(g,r,'Strong',size):landArrival(g,r,undefined,r.kind==='seaRaiders'?0:r.people??0);}
  catch(error){g.reportSimulationError('civs:landing',error);}
  if(res&&r.why){const row=c.records.find(x=>x.team===res!.team);if(row)row.causes=[{hunger:'came away from hunger',war:'came away from a lost war',crowding:'came for land',riches:'came for trade'}[r.why]];}
  if(!res&&noPeers){
   // A failed survey is not retried on every simulation frame. The same
   // families look for another coast next season.
   r.lands=g.state.time+ARRIVAL_RULES.seasonSeconds;
   r.side=RUMOUR_SIDES[(RUMOUR_SIDES.indexOf(r.side)+1)%RUMOUR_SIDES.length];
   continue;
  }
  if(res)consumeArrival(c,r.id);
  else c.rumours=c.rumours.filter(p=>p.id!==r.id);
  if(res)out.push(res);else g.banner('The strangers who were seen did not come ashore',2.5);
 }
 return out;
}
import {RUMOUR_SIDES,emptyCivsState} from './schema';

// Peer status depends on a living population and a working capital. Keep the
// same rival through small changes in population instead of flooding the map.
export function foundCoastalPeer(g:Game){
 const c=g.state.civs??(g.state.civs=emptyCivsState());
 if(!g.tribe(0).alive||g.state.ended)return null;
 const target=Math.min(100,Math.max(24,Math.ceil(g.popNow(0)*.72)));
 for(let i=0;i<3;i++){
  const id=c.nextId++,at=g.state.time;
  const result=landArrival(g,{id,at,lands:at,side:RUMOUR_SIDES[id%4],kind:'veteransColony'},'Strong',target);
  if(result){c.arrivals++;g.state.walkDirty=true;return result;}
 }
 return null;
}
export function ensurePeer(g:Game){
 if(!rivalIds(g).some(i=>g.tribe(i).alive&&livingPeople(g,i)>0))return foundCoastalPeer(g);
 return null;
}
/** Other peoples a living world has at the least. */
export const FEWEST_PEOPLES=3;
/** The tick hook body. */
export function tickCivs(g:Game,dt:number){
 if(g.state.away)return; // no strangers come to another world
 const c=g.state.civs??(g.state.time>300?(g.state.civs=emptyCivsState()):undefined);if(!c)return;
 const t=g.state.time,prev=t-Math.max(0,dt),W=CIVS_RUNTIME.reviewWindowSeconds,S=seasonLook(g);
 if(Math.floor(t/45)!==Math.floor(prev/45)){
  const living=rivalIds(g).filter(i=>g.tribe(i).alive&&livingPeople(g,i)>0);
  // A world needs neighbours. While fewer than three other peoples live in it, empty land draws newcomers without waiting for chance.
  if(t>300&&living.length<FEWEST_PEOPLES&&!c.rumours.length&&(openSlots(g)>0||reusableSlots(g,true).length>0)){
   const id=c.nextId++,side=RUMOUR_SIDES[id%4],lands=t+(living.length?ARRIVAL_RULES.seasonSeconds*.4:ARRIVAL_RULES.seasonSeconds);
   c.rumours.push({id,at:t,lands,side,kind:'landSeekers'});
   g.banner('Travelers report families seeking new land beyond the frontier',4);
  }
 }
 if(Math.floor(t/W)!==Math.floor(prev/W)){const list=rotation(g);if(list.length)reviewTeam(g,list[Math.floor(t/W)%list.length]);}
 if(Math.floor(t/S)!==Math.floor(prev/S))seasonCheck(g);
 if(c.rumours.length&&c.rumours.some(r=>r.lands<=t))landDue(g);
}
/**
 * A society that loses its last person closes its record at once. Its buildings stay standing until its slot is reset
 * (they become ruins then): turning them to rubble at the fall would let raiderSettlement.ts' freeSocietySlot take the
 * slot at once, without the reset.
 */
export function onCivsEvent(g:Game,ev:SocietyEvent){
 const c=g.state.civs;if(!c||ev.kind!=='societyFell'||ev.team===0||ev.team===3)return;
 const rec=ensureRecord(c,ev.team,g.state.time);
 if(rec.phase!=='collapsed'){rec.phase='collapsed';rec.phaseSince=g.state.time;rec.vigour=0;rec.causes=['no living people'];}
 heirsTakeName(g,ev.team);
}

/** A name outlives a hall. The strongest people that once broke away from the fallen take it up. */
export function heirsTakeName(g:Game,team:number):number|null{
 const old=g.tribe(team);if(!old)return null;
 const heir=(g.state.rulers?.decisions?.breakaways??[]).filter(b=>b.parent===team&&b.newTeam!==undefined&&g.tribe(b.newTeam!)?.alive).map(b=>b.newTeam!).sort((a,b)=>g.popNow(b)-g.popNow(a))[0];
 if(heir===undefined||heir===0||g.popNow(heir)<8)return null;const t=g.tribe(heir),was=t.name;if(was===old.name)return null;
 t.name=t.short=old.name;old.name=`Old ${old.name}`;old.short=old.name;remember(g,heir,'breakaway',`took up the name of ${t.name}, whose hall has fallen`,team);
 const h=hallOf(g,heir)??g.campOf(heir);if((g.state.contacts??[]).includes(heir))lifeEvent(g,0,`${was} now call themselves ${t.name}: the old hall has fallen and they are its heirs`,h.x,h.z);return heir;
}
registerTickHook('civs:review',tickCivs);
registerSocietyEventHook('civs:events',onCivsEvent);
