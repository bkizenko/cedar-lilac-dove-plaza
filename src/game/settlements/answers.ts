/** What a capital can do for a town that grumbles. The player picks one; another ruler picks by who he is and what the town's trouble is. The deeds are the same:
 *  real food on a real back, real spears at the gate, a leader of its own, or a friendly farewell. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {isDependent,reserveSeconds} from '../settlement';
import {availableToPlanner,hasTaskCommitment} from '../workCommitments';
import {onGuardDuty} from '../guardDuty';
import {carryingCapacity} from '../haulage';
import {foodInventory,takeFoodLot,FOOD_KINDS} from '../pantry';
import {rulerOf} from '../rulersRuntime';
import {BREAKAWAY_RULES} from '../breakaways';
import {firstTown} from './purpose';
import {freshHold,sendFood} from './townRuns';
import {healTown,noteCarried,wrongTown} from './bonds';
import type {HallView} from './terms';

export const ANSWERS={/** people who walk over to guard a town, and who stay home */guards:3,home:2,/** what being heard heals */heard:.35,load:40,/** seconds of food the rest must keep */spare:240} as const;
export type Answer={ok:boolean;reason:string};
const armed=(u:Unit)=>!!u.militia||!['worker','leader'].includes(u.type);
/** A load of food for a town, carried there. */
export function sendFoodTo(g:Game,b:Building):Answer{
 const from=firstTown(g,b.team);if(!from||from===b)return{ok:false,reason:'Choose another town'};
 if(reserveSeconds(g,b.team)<ANSWERS.spare)return{ok:false,reason:'There is no food to spare'};
 const free=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&u.homeHall===from.id&&u.type==='worker'&&!u.militia&&!isDependent(g,u)&&!u.selected&&availableToPlanner(u)&&!onGuardDuty(g,u)&&!!g.interactionSpot(u,b)).sort((x,y)=>carryingCapacity(y,'food')-carryingCapacity(x,'food')||x.id-y.id)[0];
 if(!free)return{ok:false,reason:'Nobody is free to carry it'};
 const n=sendFood(g,free,from,b,ANSWERS.load);return n?{ok:true,reason:`${n} food is on the way`}:{ok:false,reason:'There is no food to spare'};
}
/** Spears from the other towns go and stay. */
export function sendGuardsTo(g:Game,b:Building):Answer{
 const from=firstTown(g,b.team),pool=g.state.units.filter(u=>u.team===b.team&&u.hp>=u.maxHp*.5&&armed(u)&&u.type!=='leader'&&u.homeHall!==b.id&&!u.prisoner&&!isDependent(g,u)&&!hasTaskCommitment(u)&&!u.emergency&&!u.selected&&!u.expedition&&!u.scout&&!u.envoy&&!u.visit&&!u.boat&&u.carry===0&&['idle','hold','gather'].includes(u.order))
  .sort((x,y)=>Math.hypot(x.x-b.x,x.z-b.z)-Math.hypot(y.x-b.x,y.z-b.z)||x.id-y.id);
 let sent=0;for(const u of pool.slice(0,Math.max(0,Math.min(ANSWERS.guards,pool.length-(from?ANSWERS.home:0))))){
  const spot=g.interactionSpot(u,b);if(!spot)continue;g.interruptMission(u);u.node=null;u.target=null;u.jobLock=false;u.job=null;u.order='move';u.stationOnArrival=true;u.tx=spot.x;u.tz=spot.z;u.homeHall=b.id;u.workReason='Going to guard the town';g.invalidateRoute(u);sent++;}
 return sent?{ok:true,reason:`${sent} ${sent===1?'goes':'go'} to guard the town`}:{ok:false,reason:'No spare fighters'};
}
/** The town chooses who leads it. It minds far less being ruled from afar. */
export function freeLeader(g:Game,b:Building):Answer{if(b.townFree)return{ok:false,reason:'It already chooses its own leader'};b.townFree=true;const o=g.state.governance?.[String(b.team)];if(o&&String(b.id) in o.governors)delete o.governors[String(b.id)];return{ok:true,reason:'The town chooses its own leader'};}
/** Food and logs from the common store, handed over to make good. */
export function makeGood(g:Game,b:Building):Answer{
 const R=BREAKAWAY_RULES,t=g.tribe(b.team);if(t.food<R.concedeFood||t.wood<R.concedeWood)return{ok:false,reason:`Needs ${R.concedeFood} food and ${R.concedeWood} wood`};
 const lots=foodInventory(t),total=FOOD_KINDS.reduce((n,k)=>n+lots[k],0),h=b.townHold??=freshHold();
 for(const k of FOOD_KINDS){const n=lots[k]*R.concedeFood/total;if(n>0&&takeFoodLot(g,b.team,k,n))h.food[k]=(h.food[k]??0)+n;}
 t.wood-=R.concedeWood;noteCarried(g,b,'food',R.concedeFood,'gift');noteCarried(g,b,'wood',R.concedeWood,'gift');healTown(g,b,.7);return{ok:true,reason:'Gifts and a hearing'};
}
/** It asked and somebody listened; or nobody did. */
export const heard=(g:Game,b:Building)=>healTown(g,b,ANSWERS.heard);
export const unheard=(g:Game,b:Building)=>wrongTown(g,b,'unheard',.12);

export type RulerAnswer='food'|'guards'|'leader'|'gifts'|'farewell'|'force'|'wait';
/** What another ruler does about a town that holds back, or that claims its freedom. His temper and the facts decide; nothing is rolled. */
export function rulerAnswer(g:Game,b:Building,v:HallView,leaving:boolean):RulerAnswer{
 const r=rulerOf(g,b.team)?.ruler?.traits,pride=r?.pride??50,mercy=((r?.mercy??50)+(r?.generosity??50))/2,bold=r?.boldness??50,t=g.tribe(b.team);
 let mine=0,theirs=0;for(const u of g.state.units)if(u.team===b.team&&u.hp>0&&armed(u)&&!u.prisoner)u.homeHall===b.id?theirs++:mine++;
 const strong=mine>=BREAKAWAY_RULES.coerceFighters&&mine/(1+v.walk/300)>2*(theirs+v.residents*.25);
 if(leaving)return strong&&pride+bold>mercy+70&&!t.recoveryUntil?'force':t.food>=BREAKAWAY_RULES.concedeFood*4&&t.wood>=BREAKAWAY_RULES.concedeWood*2&&v.walk<240&&pride>=40&&!b.townFree?'gifts':'farewell';
 if(v.wrong==='hunger'||v.bread<.5&&v.fed<.2)return'food';
 if(v.threat>.3&&v.help>.2||v.wrong==='raid')return'guards';
 if(!b.townFree&&v.alone>.4&&pride<75)return'leader';
 return v.wrongs>.15&&mercy>=45&&t.food>=BREAKAWAY_RULES.concedeFood*4&&t.wood>=BREAKAWAY_RULES.concedeWood*2?'gifts':'wait';
}
