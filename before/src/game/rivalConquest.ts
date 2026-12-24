import {HOME_FOLK} from './fieldIntel';
import {strategyOf} from './strategy/state';
import {yearScaleOf} from './calendarPacing';
/** Rival conquest: a competent, strong rival can press a clearly weaker neighbouring rival until it is annexed.
 *
 * Pressure builds once a minute from what the aggressor can see of a known neighbour (its people and arms against the neighbour's people,
 * arms and fortifications near their own hall) and drains when the balance turns. It crosses a war threshold first (hostility is declared,
 * so the existing raid and siege rules produce real fighting that also thins the defenders) and the neighbour is annexed at full pressure.
 * The annexation is the existing whole-society handover (communityHandover.ts): people, buildings, stores, herds and paid work move intact
 * and nothing is created or destroyed. The player is never annexed here; weak or modest rivals never annex (military ability below
 * ANNEX_MIN_MILITARY), and worlds without a competence profile never run this. Deterministic: no RNG, no clock beyond world time. */
import type {Game} from './sim';
import type {Unit} from './types';
import {isRivalTeam} from './factions';
import {isDependent,reserveSeconds} from './settlement';
import {knownSettlementSite} from './barter';
import {societyRelation,declareSocietyHostility} from './societyRelations';
import {prepareSocietyHandover} from './communityHandover';
import {COMPETENCE_RULES,rivalProfile,type CompetenceState,type ConquestPressure} from './rivalCompetence';
import type {ObservedSettlement} from './settlementKnowledge';

export const CONQUEST_PRESSURE_RULES={reviewSeconds:60,firstSeconds:1500,minAdults:10,minFoodSeconds:450,annexMinMilitary:.5,
 /** pressure at which annexation happens, in aggressor-seconds */threshold:2700,/** share of the threshold at which war is declared */warShare:.35,
 drain:30,reachBase:400,reachPerMilitary:600,reachWorldShare:.95,awarenessBase:300,awarenessPerReach:700,awarenessExpansionShare:.6,fortWeight:2,homeAdvantage:1.15,unarmedWeight:.3,maxTrust:.7} as const;

// Short years should keep the same strategic timetable. Keep travel,
 // combat and review costs in real simulation seconds.
const campaignScale=(g:Game)=>Math.min(1,yearScaleOf(g.state));
const str=(u:Unit)=>Math.max(.2,u.dmg/10)*Math.min(1,u.hp/Math.max(1,u.maxHp));
const armed=(u:Unit)=>!!u.militia||!['worker','leader'].includes(u.type);
const st=(g:Game):CompetenceState|undefined=>g.state.rivalCompetence;
/** Fighting weight of a whole society: armed adults at full value, unarmed adults at a levy's worth; defenders add fortifications and home ground. */
export function societyPower(g:Game,team:number,defending:boolean){
 let p=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner&&!isDependent(g,u))p+=str(u)*(armed(u)?1:defending?HOME_FOLK:CONQUEST_PRESSURE_RULES.unarmedWeight);
 if(!defending)return p;
 const forts=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&['watchtower','keep','barracks'].includes(b.type)&&g.finished(b)).length;
 return (p+forts*CONQUEST_PRESSURE_RULES.fortWeight)*CONQUEST_PRESSURE_RULES.homeAdvantage;
}
/** Power ratio the aggressor needs: a better soldier-state needs less of an edge. */
export const ratioNeeded=(military:number)=>1.9-.5*military;
export type ConquestTarget={team:number;ratio:number;need:number};
/** Best known, reachable, weaker rival for this aggressor, or undefined. Pure read. */
export function conquestTarget(g:Game,team:number):ConquestTarget|undefined{
 const prof=rivalProfile(g,team),R=CONQUEST_PRESSURE_RULES;
 if(!prof||prof.military<R.annexMinMilitary||g.state.time<R.firstSeconds*campaignScale(g)||!g.tribe(team)?.alive)return undefined;
 if(reserveSeconds(g,team)<R.minFoodSeconds||g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&!isDependent(g,u)).length<R.minAdults)return undefined;
 const home=g.campOf(team),reach=Math.min(g.world.size*R.reachWorldShare,R.reachBase+R.reachPerMilitary*prof.military),mine=societyPower(g,team,false),need=ratioNeeded(prof.military);
 let best:ConquestTarget|undefined;
 for(const t of g.state.tribes){
  if(!isRivalTeam(t.id)||t.id===team||!t.alive)continue;
  const site=knownSettlementSite(g,t.id,team);if(!site||Math.hypot(site.x-home.x,site.z-home.z)>reach)continue;
  const mind=strategyOf(g.state,team),course=mind?.course[t.id];if(mind&&course!=='take'&&course!=='squeeze')continue; // pressure falls on those the ruler means to subdue
  const rel=societyRelation(g,team,t.id),back=societyRelation(g,t.id,team);
  if(rel.peaceUntil>g.state.time&&back.peaceUntil>g.state.time||rel.trust>R.maxTrust&&!rel.hostile)continue;
  const ratio=mine/Math.max(.5,societyPower(g,t.id,true));
  if(ratio>=need&&(!best||ratio>best.ratio))best={team:t.id,ratio,need};
 }
 return best;
}
const names=(g:Game,a:number,b:number)=>`${g.tribe(a)?.name??'A society'} has annexed ${g.tribe(b)?.name??'a neighbour'}`;
/** One minute of one aggressor's conquest pressure. Returns the annexed team when the handover happened. */
export function reviewRivalConquest(g:Game,team:number):number|undefined{
 const s=st(g);if(!s)return undefined;const R=CONQUEST_PRESSURE_RULES,list=s.pressure??=[];
 const entry=list.find(p=>p.from===team),target=conquestTarget(g,team),prof=rivalProfile(g,team);
 if(!target||!prof){
  if(entry){entry.value-=R.drain*2;if(entry.value<=0)list.splice(list.indexOf(entry),1);}
  return undefined;
 }
 let p:ConquestPressure|undefined=entry;
 if(p&&p.to!==target.team){p.value=Math.max(0,p.value-R.drain*2);if(p.value>0)return undefined;list.splice(list.indexOf(p),1);p=undefined;}
 if(!p){if(list.length>=COMPETENCE_RULES.pressureCap)return undefined;p={from:team,to:target.team,value:0,since:g.state.time};list.push(p);}
 // A bigger edge and a better soldier-state press faster (about 19 to 56 minutes from nothing).
 p.value+=R.reviewSeconds/campaignScale(g)*(.6+.8*prof.military+Math.min(1,(target.ratio-target.need)/target.need));
 if(p.value>=R.threshold*R.warShare&&!societyRelation(g,team,target.team).hostile)declareSocietyHostility(g,team,target.team);
 if(p.value<R.threshold)return undefined;
 const people=g.state.units.filter(u=>u.team===target.team&&u.hp>0).length,buildings=g.state.buildings.filter(b=>b.team===target.team&&b.hp>0).length;
 const plan=prepareSocietyHandover(g,target.team,team);
 if(!plan.accepted){p.value=R.threshold*R.warShare;return undefined;}
 g.commitCommunityState(plan.state);
 const ns=g.state.rivalCompetence;if(!ns)return target.team;
 ns.pressure=(ns.pressure??[]).filter(q=>q.from!==target.team&&q.to!==target.team&&q.from!==team);
 const log=ns.annexed??=[];log.push({time:g.state.time,winner:team,loser:target.team,people,buildings});while(log.length>COMPETENCE_RULES.annexedCap)log.shift();
 if(societyRelation(g,0,team).known||societyRelation(g,0,target.team).known)g.banner(names(g,team,target.team),8);
 return target.team;
}
/** How far from its nearest people or buildings a rival becomes aware of a neighbour's hall: smoke, hunting parties, traders' talk and rumour,
 * not a sighting. 300 to 1000 m, rising with expansion and diplomacy ability. Settlement sightings used to need a person standing within 26 m of the
 * hall, so two rivals on a pangaea map (about 850 to 1200 m apart) never learned of each other and no annexation could start. */
export function rivalAwarenessRadius(g:Game,team:number):number{
 const p=rivalProfile(g,team);if(!p)return 0;const R=CONQUEST_PRESSURE_RULES;
 return R.awarenessBase+R.awarenessPerReach*(R.awarenessExpansionShare*p.expansion+(1-R.awarenessExpansionShare)*p.diplomacy);
}
/** Record (or refresh) the neighbouring halls this rival is aware of, using the ordinary observed-settlement memory that trade, raids and conquest
 * already read; mark a remembered hall gone when none stands there any more and the rival's own people are still within awareness of the spot.
 * Returns the number of facts written. Pure read of positions; deterministic. */
export function noteNeighbourSites(g:Game,team:number):number{
 const radius=rivalAwarenessRadius(g,team);if(radius<=0)return 0;
 const mine:{id:number;x:number;z:number}[]=[];
 for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner)mine.push(u);
 for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&g.finished(b))mine.push(b);
 const nearest=(x:number,z:number)=>{let best:{id:number;x:number;z:number}|undefined,d=Infinity;for(const a of mine){const e=Math.hypot(a.x-x,a.z-z);if(e<d){d=e;best=a;}}return {best,d};};
 const memories=g.state.observedSettlements??=[];let written=0;
 for(const t of g.state.tribes){
  if(!isRivalTeam(t.id)||t.id===team||!t.alive)continue;
  const halls=g.state.buildings.filter(b=>b.team===t.id&&b.type==='townhall'&&b.hp>0&&g.finished(b));
  for(const hall of halls){
   const {best,d}=nearest(hall.x,hall.z);if(!best||d>radius||best.id===hall.id)continue;
   const fact:ObservedSettlement={version:1,observer:team,owner:t.id,siteId:hall.id,x:hall.x,z:hall.z,observedAt:g.state.time,witnessId:best.id,active:true};
   const i=memories.findIndex(m=>m.observer===team&&m.siteId===hall.id);
   if(i>=0)memories[i]=fact;else if(memories.length<1024)memories.push(fact);else continue;
   written++;
  }
  for(const m of memories){
   if(m.observer!==team||m.owner!==t.id||!m.active)continue;
   if(halls.some(h=>h.id===m.siteId&&h.x===m.x&&h.z===m.z))continue;
   const {best,d}=nearest(m.x,m.z);if(best&&d<=radius&&best.id!==m.siteId){m.active=false;m.observedAt=g.state.time;m.witnessId=best.id;}
  }
 }
 return written;
}
/** Per-frame entry: each living rival with a profile reviews once a minute, in team order. */
export function tickRivalConquest(g:Game){
 const s=st(g);if(!s||g.state.time<CONQUEST_PRESSURE_RULES.firstSeconds*campaignScale(g)-CONQUEST_PRESSURE_RULES.reviewSeconds)return;
 const due=s.nextReview??={};
 for(const t of [...g.state.tribes]){
  if(!isRivalTeam(t.id)||!t.alive||!rivalProfile(g,t.id))continue;
  const key=String(t.id);if((due[key]??0)>g.state.time)continue;
  due[key]=g.state.time+CONQUEST_PRESSURE_RULES.reviewSeconds;
  noteNeighbourSites(g,t.id);
  if(reviewRivalConquest(g,t.id)!==undefined)break; // the state object was replaced; later reviews run next minute
 }
}
