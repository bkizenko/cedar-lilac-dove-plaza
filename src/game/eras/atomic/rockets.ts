/** One blow can end a people, and the people it ends can still answer. So nobody who knows what the other holds dares to march, and everything hangs on knowing: whether a rocket
 *  is really coming, or a tired watch and a flickering screen only say so.
 *  A rocket needs its base, a warhead and fuel. It cannot be called back. Radar gives the time it flies to decide; without radar the blow is the first news.
 * Sources: National Security Archive (George Washington University), false alarms of 1979 and 1980; Arms Control Association, Hotline Agreements (docs/eras/atomic.md). */
import type {Game} from '../../sim';
import type {Building} from '../../types';
import {registerTickHook} from '../../extensions';
import {registerInvasionModifier} from '../../invasionModifiers';
import {campaignsAgainst} from '../../rivalInvasion';
import {knownSettlementSite} from '../../barter';
import {nudgeSocietyRelation,societyRelation} from '../../societyRelations';
import {rulerOf} from '../../rulersRuntime';
import {governsItself} from '../../warLead';
import {fileReport} from '../../realm/reports';
import {lifeEvent} from '../../communities';
import {isDependent} from '../../settlement';
import {serviceOn,serviceSites} from '../../ages/serving';
import {yearSecondsOf} from '../../calendarPacing';
import {ageHas} from '../../ageBenefits';
import {powerAt} from '../../ladder/power';
import {registerCardNote,registerPeace} from '../hooks';
import {choiceId,registerChoices,type Choice} from '../choices';
import {setTerm,termOn} from '../state';
import {FUTURE_CAPS,futureState,itemsOf,nameOf,nextId,pay,peoples,put,standing,stock,type Alarm,type Flight} from '../future';
import {running} from '../grid';
import {FLIGHTS,watched} from '../flights';
import {burst,liftOff,poison,struck} from '../strikes';

export const ROCKETS={fuel:2,/** metres a warhead empties, and how hard */reach:85,power:900,fallout:110,falloutYears:2,/** what everyone else thinks of whoever fired */horror:.3,
 /** false alarms: chance a minute with one well kept radar, and how much worse with too little current; a second radar to compare makes them rare */ghost:.012,flicker:6,second:.15,ghostSeconds:70,watch:60,
 deter:1.6,/** what holding the bomb adds against somebody who has none */bully:.25,dread:2,aimSeconds:60,review:15} as const;
/** Can this people answer? A base with current, a rocket, a warhead, fuel. */
export const canStrike=(g:Game,team:number)=>stock(g,team,'rocket')>=1&&stock(g,team,'warhead')>=1&&stock(g,team,'motorFuel')>=ROCKETS.fuel&&running(g,team,'rocketBase').length>0;
/** What others can know of it: a base stands where they have been, or the bomb has already been used. */
export const feared=(g:Game,team:number)=>stock(g,team,'warhead')>=1&&standing(g,team,'rocketBase').length>0;
export function launchIssue(g:Game,team:number,foe:number):string|null{
 if(!g.tribe(foe)?.alive)return 'They are gone';if(!running(g,team,'rocketBase').length)return 'The base has no current';if(stock(g,team,'warhead')<1)return 'Needs a warhead';if(stock(g,team,'rocket')<1)return 'Needs a rocket';
 if(stock(g,team,'motorFuel')<ROCKETS.fuel)return `Needs ${ROCKETS.fuel} motor fuel`;return knownSettlementSite(g,foe,team)?null:'We do not know where they live';
}
/** One rocket at their town. It is seen on its way only by somebody who watches. */
export function launch(g:Game,team:number,foe:number):Flight|null{
 if(launchIssue(g,team,foe)||!pay(g,team,{rocket:1,warhead:1,motorFuel:ROCKETS.fuel}))return null;const f=futureState(g.state),base=running(g,team,'rocketBase')[0],to=knownSettlementSite(g,foe,team)!;
 liftOff(g,base,.6);const way=Math.max(20,Math.hypot(to.x-base.x,to.z-base.z)/FLIGHTS.rocketPace),now=g.state.time;
 const r=put(f.flights,{id:nextId(f),team,foe,kind:'rocket',x:base.x,z:base.z,tx:to.x,tz:to.z,target:to.id,n:1,at:now,hit:now+way,back:now+way},FUTURE_CAPS.flights);
 if(team===0)lifeEvent(g,0,`We fired at ${nameOf(g,foe)}. Nobody can call it back`);if(watched(g,foe))warn(g,foe,team,now+way,r.id);return r;
}
export function rocketLands(g:Game,f:Flight){
 const year=yearSecondsOf(g.state),done=burst(g,f.tx,f.tz,ROCKETS.reach,ROCKETS.power,'a warhead fell here',1.2);poison(g,f.tx,f.tz,ROCKETS.fallout,ROCKETS.falloutYears*year);struck(g,f.team,f.foe,1);
 for(const t of peoples(g))if(t.id!==f.team&&t.id!==f.foe)nudgeSocietyRelation(g,t.id,f.team,{grievance:ROCKETS.horror,trust:-.5});
 // rockets stand in the open: a base caught by the blow loses them, unless they were dug in and scattered
 if(!standing(g,f.foe,'rocketBase').length){const keep=f.foe===0&&ageHas(g.state,7,'army')?.5:0,it=itemsOf(g,f.foe);it.rocket=Math.floor((it.rocket??0)*keep);}
 const text=f.foe===0?`A warhead of ${nameOf(g,f.team)} has fallen on us`:f.team===0?`Our warhead fell on ${nameOf(g,f.foe)}. ${done.dead} people are dead`:`${nameOf(g,f.team)} has burnt a town of ${nameOf(g,f.foe)} from the sky`;
 lifeEvent(g,0,text,f.tx,f.tz);g.banner(text,8);
 if(governsItself(g.state,f.foe)&&g.tribe(f.foe)?.alive)answerWithAll(g,f.foe,f.team);
}
function answerWithAll(g:Game,team:number,foe:number){let n=0;while(n<6&&launch(g,team,foe))n++;return n;}

/* ---------- the warning ---------- */
export function warn(g:Game,team:number,foe:number,until:number,flight:number):Alarm{
 const f=futureState(g.state),a=put(f.alarms,{id:nextId(f),team,foe,at:g.state.time,until,flight},FUTURE_CAPS.alarms);
 // a line that both sides keep open settles a false alarm before anybody answers it
 const line=serviceOn(g,team,'keepHotline')&&serviceOn(g,foe,'keepHotline');if(line&&!flight)a.said='wait';
 if(team===0){const s=Math.round(until-g.state.time),hall=g.campOf(0);
  if(line&&!flight){lifeEvent(g,0,`The radar showed a rocket. ${nameOf(g,foe)} swore on the hotline that nothing has flown, and nothing had`);return a;}
  const text=`Radar: a rocket from ${nameOf(g,foe)}, ${s} seconds away${line?'. Nobody answers the hotline':serviceSites(g,0,'manRadar').length>1?(flight?'. Both stations see it':'. Only one station sees it'):'. It has been wrong before'}`;
  fileReport(g,{scope:{kind:'realm'},severity:'decision',cause:`rocket alarm ${a.id}`,text,jump:hall,expiresAt:until,options:[{id:choiceId('alarm',0,`wait-${a.id}`),label:'Wait'},...(launchIssue(g,0,foe)?[]:[{id:choiceId('alarm',0,`fire-${a.id}`),label:'Fire before it lands'}])]});g.banner(text,8);
 }
 return a;
}
const nerve=(g:Game,team:number)=>{const t=rulerOf(g,team)?.ruler?.traits;return{bold:(t?.boldness??50)/100,wise:(t?.prudence??50)/100};};
/** A ruler with the screen in front of him. Two stations that agree, or one that has been wrong before; a hot head or a cool one; a grudge. */
export function answerAlarm(g:Game,a:Alarm):'wait'|'fire'{
 if(!canStrike(g,a.team))return 'wait';const many=serviceSites(g,a.team,'manRadar').length>1,sure=many?(a.flight?.95:.03):.5,{bold,wise}=nerve(g,a.team),grudge=societyRelation(g,a.team,a.foe).grievance;
 const p=sure*(.45+.5*bold+.35*grudge-.55*wise);let h=(g.state.seed^Math.imul(a.id+7,0x9e3779b1))>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;return((h^(h>>>13))>>>0)/4294967296<p?'fire':'wait';
}
function settle(g:Game,a:Alarm,what:'wait'|'fire'){a.said=what;if(what==='fire')answerWithAll(g,a.team,a.foe);}
/** What a radar sees when there is nothing: a flock, a moonrise, a failing part. More of it when the current flickers, far less when a second station can be asked. */
export function ghostChance(g:Game,team:number):number{
 const on=serviceSites(g,team,'manRadar');if(!on.length)return 0;const worst=Math.min(...on.map(b=>powerAt(g,b)));return ROCKETS.ghost*(worst<.95?ROCKETS.flicker:1)*(on.length>1?ROCKETS.second:1);
}
const at=new WeakMap<Game,{look:number;ghost:number}>();
registerTickHook('atomic:alarms',g=>{
 if(g.state.ladderG!==1)return;const now=g.state.time;let c=at.get(g);if(!c||now+ROCKETS.watch*2<c.ghost)at.set(g,c={look:now,ghost:now+ROCKETS.watch});if(now<c.look)return;c.look=now+3;
 const f=g.state.future;if(f?.alarms.length){
  for(const a of f.alarms)if(!a.said&&now-a.at>=6&&governsItself(g.state,a.team))settle(g,a,answerAlarm(g,a));
  for(const a of f.alarms)if(now>=a.until&&!a.flight&&a.team===0&&a.said!=='fire')lifeEvent(g,0,'The time passed and nothing fell. The radar was wrong');
  f.alarms=f.alarms.filter(a=>now<a.until);
 }
 if(now<c.ghost)return;c.ghost=now+ROCKETS.watch;
 for(const t of peoples(g)){
  if(t.age<8||(f?.alarms??[]).some(a=>a.team===t.id))continue;const p=ghostChance(g,t.id);if(!p)continue;
  const foe=peoples(g).filter(o=>o.id!==t.id&&feared(g,o.id)&&(g.isFoe(t.id,o.id)||societyRelation(g,t.id,o.id).grievance>.25)).sort((a,b)=>societyRelation(g,t.id,b.id).grievance-societyRelation(g,t.id,a.id).grievance)[0];if(!foe)continue;
  let h=(g.state.seed^Math.imul(Math.floor(now/ROCKETS.watch)*64+t.id,0x85ebca6b))>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;if(((h^(h>>>13))>>>0)/4294967296<p)warn(g,t.id,foe.id,now+ROCKETS.ghostSeconds,0);
 }
});
/** Losing everything: the enemy stands in the town and few are left. The only time a sane ruler fires first. */
export function lost(g:Game,team:number):boolean{
 const siege=campaignsAgainst(g,team).some(c=>c.phase==='siege'),hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0),n=g.state.units.filter(u=>u.team===team&&u.hp>0&&!isDependent(g,u)).length;
 return siege&&(!hall||hall.hp<hall.maxHp*.45||n<10);
}
const last=new WeakMap<Game,number>();
registerTickHook('atomic:last',g=>{
 if(g.state.ladderG!==1)return;const now=g.state.time,n=last.get(g)??0;if(now<n&&n-now<=ROCKETS.review)return;last.set(g,now+ROCKETS.review);
 for(const t of peoples(g))if(t.id!==0&&t.age>=8&&canStrike(g,t.id)&&lost(g,t.id)){const by=campaignsAgainst(g,t.id).find(c=>c.phase==='siege');if(by&&nerve(g,t.id).bold>.3)answerWithAll(g,t.id,by.team);}
});
// nobody marches on a town that can end his own; whoever holds the bomb walks taller among those who do not
registerInvasionModifier((g,from,to)=>g.state.ladderG!==1?0:feared(g,to)?(feared(g,from)?-Infinity:-ROCKETS.deter):feared(g,from)?ROCKETS.bully:0);
registerPeace('atomic:dread',(g,team)=>{if(g.state.ladderG!==1||feared(g,team))return null;const t=peoples(g).find(t=>t.id!==team&&feared(g,t.id)&&(g.isFoe(team,t.id)||societyRelation(g,team,t.id).grievance>.4));return t?{calm:-ROCKETS.dread,why:`${nameOf(g,t.id)} could burn us from the sky`}:null;});

/* ---------- the player's own hand ---------- */
registerChoices('alarm',{
 list:(g,b)=>b.type!=='radarStation'?[]:(g.state.future?.alarms??[]).filter(a=>a.team===0&&!a.said).flatMap((a):Choice[]=>[{answer:`wait-${a.id}`,label:`Wait: it may be nothing (${Math.max(0,Math.round(a.until-g.state.time))}s)`},{answer:`fire-${a.id}`,label:`Fire at ${nameOf(g,a.foe)} before it lands`,blocked:launchIssue(g,0,a.foe)}]),
 run:(g,_b,answer)=>{const[what,id]=answer.split('-'),a=g.state.future?.alarms.find(a=>a.id===Number(id)&&a.team===0&&!a.said);if(!a)return{ok:false,reason:'It is too late to choose'};
  if(what==='fire'){const why=launchIssue(g,0,a.foe);if(why)return{ok:false,reason:why};settle(g,a,'fire');return{ok:true,reason:'Our rockets are flying'};}a.said='wait';return{ok:true,reason:'We wait'};}});
registerChoices('launch',{
 list:(g,b:Building)=>b.type!=='rocketBase'?[]:peoples(g).filter(t=>t.id!==0&&!!knownSettlementSite(g,t.id,0)).slice(0,6).map(t=>termOn(g.state,`aim:${t.id}`)?{answer:`fire-${t.id}`,label:`Fire at ${t.name}. This cannot be undone`,blocked:launchIssue(g,0,t.id)}:{answer:`aim-${t.id}`,label:`Aim at ${t.name}`,blocked:launchIssue(g,0,t.id)}),
 run:(g,_b,a)=>{const[what,id]=a.split('-'),foe=Number(id);if(what==='aim'){setTerm(g.state,`aim:${foe}`,ROCKETS.aimSeconds);return{ok:true,reason:`Aimed at ${nameOf(g,foe)}. Press again to fire`};}
  if(!termOn(g.state,`aim:${foe}`))return{ok:false,reason:'Aim first'};return launch(g,0,foe)?{ok:true,reason:'It is flying'}:{ok:false,reason:launchIssue(g,0,foe)??'It did not fly'};}});
registerCardNote('atomic:base',(g,b)=>b.type==='rocketBase'?`${Math.floor(stock(g,b.team,'rocket'))} rockets, ${Math.floor(stock(g,b.team,'warhead'))} warheads`:null);
registerCardNote('atomic:radar',(g,b)=>{if(b.type!=='radarStation')return null;const n=serviceSites(g,b.team,'manRadar').length;return n>1?'Two stations can be compared':n&&powerAt(g,b)<.95?'The current flickers: do not trust the screen':n?'One station alone can be wrong':null;});
