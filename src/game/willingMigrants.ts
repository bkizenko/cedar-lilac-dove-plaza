import type {Game} from './sim';
import {notifySocietyEvent} from './extensions';
import type {Unit} from './types';
import {hash32} from './rulerCore';
import {isRivalTeam} from './factions';
import {isDependent,reserveSeconds} from './settlement';
import {migrantBlocker,migrantConsent,MIGRANT_RULES} from './migrantTrade';
import {migrationSettings} from './migration';
import {unrestOf} from './rulersRuntime';
import {noteArrivals,noteDepartures} from './societyCivicRuntime';
/** Willing migrants: now and then one free adult of a neighbouring society walks to a prosperous player village and stays.
 * Pull is measured, not earned: a food surplus in stores, free housing and safety (no foes about, few wars). Push is the
 * neighbour's own trouble: hunger, poor fortune, a full house, war. A review runs on a fixed seeded window (a hash of the world seed,
 * the window and the team), so the same world always gives the same arrivals. Capped three ways: at most `perReview` people per
 * review, `maxPerYear` per year, and never past housing. The person keeps their own body: they change society and walk from where they
 * stood over a connected land route (no sea crossing, no teleport), and the donor keeps a minimum of adults. Nothing is created or paid. */
export const WILLING_RULES={version:1,reviewSeconds:240,yearSeconds:1800,maxPerYear:4,perReview:1,minimumPull:.55,minimumPush:.15,maxDistance:420,
 reserveGoodSeconds:600,housingFull:4,pullWeights:{food:.4,housing:.3,safety:.3},baseChance:.35,eagerFactor:1.5,/* read when asked: these two modules import each other */get donorMinAdults(){return MIGRANT_RULES.minimumAdultsLeft;},
 dangerMeters:40,perWarSafetyLoss:.25,maxWarSafetyLoss:.5,maxLedger:16} as const;
export type WillingLedger={version:1;arrivals:{at:number;from:number}[];lastWindow:number};
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
export type MigrationPull={score:number;food:number;housing:number;safety:number};
/** Why a village is attractive. Pure read of live state. */
export function migrationPull(g:Game,team=0):MigrationPull{
 const W=WILLING_RULES,people=g.state.units.filter(u=>u.team===team&&u.hp>0);
 const food=clamp(reserveSeconds(g,team)/W.reserveGoodSeconds),housing=clamp((g.popCap(team)-g.popNow(team))/W.housingFull);
 const hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0)??g.campOf(team);
 const danger=g.state.units.some(v=>v.hp>0&&g.isFoe(team,v.team)&&Math.hypot(v.x-hall.x,v.z-hall.z)<W.dangerMeters)||people.some(u=>g.state.units.some(v=>v.hp>0&&g.isFoe(team,v.team)&&Math.hypot(u.x-v.x,u.z-v.z)<W.dangerMeters*.75));
 const wars=g.state.tribes.filter(t=>t.id!==team&&t.id!==3&&t.alive&&g.isFoe(team,t.id)).length;
 const safety=danger?0:1-Math.min(W.maxWarSafetyLoss,wars*W.perWarSafetyLoss);
 const score=food*W.pullWeights.food+housing*W.pullWeights.housing+safety*W.pullWeights.safety;
 return{score,food,housing,safety};
}
/** How badly a neighbouring society pushes its people out (0..1): hunger, poor fortune, a full house, war. */
export function migrationPush(g:Game,donor:number):number{
 const t=g.tribe(donor);if(!t||!t.alive)return 0;
 const hungry=reserveSeconds(g,donor)<120?.5:0,poor=g.tribeFortune(donor)<1?.35:0,full=g.popNow(donor)>=g.popCap(donor)?.25:0,war=g.state.tribes.some(o=>o.id!==donor&&o.alive&&o.id!==3&&g.isFoe(donor,o.id))?.2:0;
 return clamp(hungry+poor+full+war+(unrestOf(g,donor)?.value??0)/100*.45);
}
const ledger=(g:Game)=>g.state.willingMigrants??={version:1,arrivals:[],lastWindow:-1};
export const willingArrivalsThisYear=(g:Game)=>(g.state.willingMigrants?.arrivals??[]).filter(a=>g.state.time-a.at<WILLING_RULES.yearSeconds).length;
function volunteer(g:Game,donor:number,hall:{x:number;z:number},window:number):Unit|null{
 const W=WILLING_RULES,pool=g.state.units.filter(u=>u.team===donor&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!migrantBlocker(g,u)&&Math.hypot(u.x-hall.x,u.z-hall.z)<=W.maxDistance
  &&migrantConsent(g,u,0)>=MIGRANT_RULES.consentThreshold).sort((a,b)=>a.id-b.id);
 if(!pool.length)return null;
 for(let k=0;k<pool.length;k++){const u=pool[(hash32('willing-pick',g.state.seed,window,donor)+k)%pool.length];if(g.workBoard.connected(g,u.x,u.z,hall.x,hall.z))return u;}
 return null;
}
/** One review for the player society. Returns the migrant who left, or null. Exported for tests. */
export function reviewWillingMigrants(g:Game,window=Math.floor(g.state.time/WILLING_RULES.reviewSeconds)):Unit|null{
 const W=WILLING_RULES,policy=g.state.growthPolicy??'welcome';if(policy==='stable')return null;
 const L=ledger(g);if(L.lastWindow>=window)return null;L.lastWindow=window;
 L.arrivals=L.arrivals.filter(a=>g.state.time-a.at<W.yearSeconds);
 if(L.arrivals.length>=W.maxPerYear)return null;
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(!hall)return null;
 if(g.popNow(0)>=g.popCap(0))return null;
 const pull=migrationPull(g,0);if(pull.score<W.minimumPull)return null;
 const donors=g.state.tribes.filter(t=>isRivalTeam(t.id)&&t.alive&&g.popNow(t.id)>W.donorMinAdults&&g.state.units.filter(u=>u.team===t.id&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner).length>W.donorMinAdults)
  .map(t=>({t,push:migrationPush(g,t.id)})).filter(d=>d.push>=W.minimumPush&&!g.isFoe(0,d.t.id)).sort((a,b)=>b.push-a.push||a.t.id-b.t.id);
 if(!donors.length)return null;
 const d=donors[0],chance=Math.min(1,W.baseChance*pull.score*(.5+d.push)*(policy==='open'?W.eagerFactor*1.5:policy==='eager'?W.eagerFactor:1));
 if((hash32('willing',g.state.seed,window,d.t.id)%1000)/1000>=chance)return null;
 const u=volunteer(g,d.t.id,hall,window);if(!u)return null;
 g.interruptMission(u);
 u.team=0;u.order='move';u.job=null;u.jobLock=false;u.node=null;u.target=null;u.selected=false;u.recalled=true;u.homeHall=hall.id;u.stationOnArrival=false;
 u.tx=hall.x+4;u.tz=hall.z+4;u.workReason='Walking to a village that offers more';
 L.arrivals.push({at:g.state.time,from:d.t.id});if(L.arrivals.length>W.maxLedger)L.arrivals.splice(0,L.arrivals.length-W.maxLedger);
 noteArrivals(g,0,1,false);noteDepartures(g,d.t.id,1);g.workBoard.reset();
 notifySocietyEvent(g,{kind:'joined',team:0,from:d.t.id,unitId:u.id,via:'migrant'});
 g.banner(`${u.name||'A resident'} of ${g.tribe(d.t.id)?.name||'a neighbouring village'} leaves to join you`,3);
 return u;
}
/** Severe domestic pressure can cause free adults to abandon their village for a real reachable, safer society.
 * The departing resident retains identity and walks to the destination using the same migration route as arrivals. */
export function reviewDomesticDeparture(g:Game):boolean{
 const unrest=unrestOf(g,0)?.value??0;if(unrest<55)return false;
 const halls=g.state.buildings.filter(b=>b.team!==0&&b.team!==3&&b.type==='townhall'&&b.hp>0&&g.finished(b)&&g.tribe(b.team)?.alive&&!g.isFoe(0,b.team)&&g.popNow(b.team)<g.popCap(b.team)&&reserveSeconds(g,b.team)>=180);
 const candidates=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.selected&&!u.jobLock&&!migrantBlocker(g,u)).sort((a,b)=>(b.hunger??0)-(a.hunger??0)||a.id-b.id).slice(0,8);
 if(g.popNow(0)<8||!candidates.length||!halls.length)return false;
 for(const u of candidates){
  const h=halls.filter(h=>Math.hypot(h.x-u.x,h.z-u.z)<WILLING_RULES.maxDistance).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)).find(h=>g.workBoard.connected(g,u.x,u.z,h.x,h.z));
  if(!h)continue;
  g.interruptMission(u);u.team=h.team;u.homeHall=h.id;u.homeCamp=undefined;u.selected=false;u.job=null;u.jobLock=false;u.node=null;u.target=null;u.order='move';u.recalled=true;u.stationOnArrival=false;u.tx=h.x;u.tz=h.z;u.workReason='Leaving unrest behind for a safer hearth';
  noteDepartures(g,0,1);noteArrivals(g,h.team,1,false);notifySocietyEvent(g,{kind:'joined',team:h.team,from:0,unitId:u.id,via:'migrant'});g.workBoard.reset();
  g.banner((u.name||'A resident')+' left for '+g.tribe(h.team).name+' because of unrest',5);return true;
 }
 return false;
}
export function tickWillingMigrants(g:Game){
 const window=Math.floor(g.state.time/WILLING_RULES.reviewSeconds);if(window<1||g.state.time<600)return;
 if(g.state.lastDomesticDepartureReview!==window){g.state.lastDomesticDepartureReview=window;reviewDomesticDeparture(g);}
 if(g.state.willingMigrants&&g.state.willingMigrants.lastWindow>=window)return;
 reviewWillingMigrants(g,window);
}
export function validWillingState(v:unknown,now:number):boolean{
 if(v===undefined)return true;if(!v||typeof v!=='object'||Array.isArray(v))return false;
 const s=v as WillingLedger;if(s.version!==1||!Number.isSafeInteger(s.lastWindow)||s.lastWindow<-1||s.lastWindow>1e9||!Array.isArray(s.arrivals)||s.arrivals.length>WILLING_RULES.maxLedger)return false;
 return s.arrivals.every(a=>!!a&&Number.isFinite(a.at)&&a.at>=0&&a.at<=now&&Number.isSafeInteger(a.from)&&a.from>=1&&a.from<=8);
}
