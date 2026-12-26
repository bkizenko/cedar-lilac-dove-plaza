/** BONDAGE AND ITS END. Prisoners may be put to forced work, as most peoples of the past did; it costs guards, breeds hatred, runaways and risings, and shames the master before those who have forbidden it.
 *  A people may forbid it at any time: everybody held in bondage is free that same hour. The same for the player and every other people. */
import type {Game} from '../../sim';
import type {Unit} from '../../types';
import {captiveGuardCoverage} from '../../captivity';
import {endCustodyGuard,forgetCustody} from '../../captiveDealings';
import {invalidatePrisonerGuardQueries} from '../../prisonerGuardQueries';
import {rulerOf} from '../../rulersRuntime';
import {isDependent} from '../../settlement';
import {nudgeSocietyRelation,societyRelation} from '../../societyRelations';
import {ensureWays,waysOf} from '../shared/state';
import {capital,draw,near,onItsOwn,registerEraPart,tell} from '../shared/core';
export const BONDAGE={/** a rising: so many of them, so angry, against so few guards */group:4,reach:45,anger:55,perGuard:3,/** chance a year when all of that holds */rise:.9,/** share of the people in bondage at which free folk begin to fear them */fear:.15,shame:.08,/** age from which rulers begin to end it of their own accord, and what it takes of them */lateAge:6,mercy:62} as const;
const B=BONDAGE;
export const forbidden=(g:Game,team:number)=>waysOf(g,team)?.bondage?.rule==='forbidden';
export const bound=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&u.enslavedFrom!==undefined);
const heldBy=(g:Game,team:number)=>g.state.units.filter(u=>u.hp>0&&u.prisoner?.captorTeam===team&&u.prisoner.phase==='custody'&&!isDependent(g,u));
const free=(u:Unit)=>{delete u.enslavedFrom;delete u.captivityUnrest;};
/** Prisoners in custody go to work under guard. */
export function putToWork(g:Game,team:number):number{
 if(forbidden(g,team))return 0;const l=heldBy(g,team);
 for(const u of l){const from=u.prisoner!.originTeam;endCustodyGuard(g,u);u.prisoner=undefined;forgetCustody(g,u.id);u.enslavedFrom=from;u.captivityUnrest=30;u.homeHall=capital(g,team)?.id;u.order='idle';u.jobLock=false;u.workReason='Forced to work';nudgeSocietyRelation(g,from,team,{grievance:.06,trust:-.05});}
 if(l.length){invalidatePrisonerGuardQueries(g);g.workBoard.reset();}return l.length;
}
/** The law that ends it. */
export function forbid(g:Game,team:number):number{
 const l=bound(g,team);for(const u of l){const from=u.enslavedFrom!;free(u);u.originTribe??={name:g.tribe(from)?.name??'a far people',gen:0};nudgeSocietyRelation(g,from,team,{trust:.08,grievance:-.12});}
 ensureWays(g,team).bondage={...waysOf(g,team)?.bondage,rule:'forbidden',at:g.state.time};
 for(const t of g.state.tribes)if(t.id!==team&&t.id!==3&&t.alive&&forbidden(g,t.id))nudgeSocietyRelation(g,t.id,team,{trust:.05});
 g.workBoard.reset();return l.length;
}
/** Enough of them, angry enough, and too few guards: they take what lies to hand and turn on their masters. */
export function rising(g:Game,team:number):Unit[]{
 const all=bound(g,team).filter(u=>!u.boat&&(u.captivityUnrest??0)>=B.anger);
 for(const u of all){const band=all.filter(o=>near(o,u,B.reach));if(band.length<B.group)continue;
  const guards=g.state.units.filter(o=>o.team===team&&o.hp>0&&o.enslavedFrom===undefined&&!o.prisoner&&(o.militia||!['worker','leader'].includes(o.type))&&near(o,u,B.reach)).length;if(band.length>=Math.max(1,guards)*B.perGuard)return band;}
 return [];
}
export function rise(g:Game,team:number,band:Unit[]){
 const hall=capital(g,team),names=new Set(band.map(u=>g.tribe(u.enslavedFrom!)?.name??''));
 for(const u of band){const name=g.tribe(u.enslavedFrom!)?.name||'a far people';g.interruptMission(u);free(u);u.team=3;u.originTribe={name,gen:0};u.homeHall=undefined;u.homeCamp=undefined;u.militia=true;u.selected=false;u.job=null;u.jobLock=false;u.target=null;u.node=null;u.pillage=-1;u.emergency=undefined;u.order='attack';u.workReason='Rising against their masters';}
 const text=`${band.length} people in bondage rise up${names.size===1&&[...names][0]?`, led by ${[...names][0]}`:''}`;tell(g,team,text,hall);if(team===0)g.banner(text+'!',8);g.workBoard.reset();
}
registerEraPart({id:'bondage',
 review(g,team,years){
  const l=bound(g,team),w=waysOf(g,team)?.bondage;if(forbidden(g,team)){if(l.length)forbid(g,team);return;}
  if(onItsOwn(g,team)&&!w?.chosen){
   const t=rulerOf(g,team)?.ruler?.traits,mercy=t?.mercy??50,age=g.tribe(team).age;
   // Late peoples end it one after another, sooner under a merciful ruler and where neighbours already have.
   const others=g.state.tribes.filter(o=>o.id!==team&&o.id!==3&&o.alive&&forbidden(g,o.id)).length;
   if((age>=B.lateAge&&mercy+others*8+(age-B.lateAge)*12>=B.mercy||mercy>=88)&&draw(g.state.seed|0,team,Math.floor(g.state.time/20),41)<years*2){const n=forbid(g,team);tell(g,team,`${g.tribe(team).name} forbid bondage${n?` and free ${n} people`:''}`,capital(g,team));return;}
   if(team!==0&&mercy<60&&heldBy(g,team).length>=1&&age>=1)putToWork(g,team);
  }
  if(!l.length)return;const share=l.length/Math.max(1,g.popNow(team));
  for(const t of g.state.tribes)if(t.id!==team&&t.id!==3&&t.alive&&forbidden(g,t.id)&&societyRelation(g,t.id,team).known)nudgeSocietyRelation(g,t.id,team,{trust:-B.shame*years*Math.min(1,.3+share*3)});
  const band=rising(g,team);if(band.length&&draw(g.state.seed|0,team,Math.floor(g.state.time),43)<1-Math.pow(1-B.rise,years))rise(g,team,band);
 },
 mood(g,team){const n=bound(g,team).length,share=n/Math.max(1,g.popNow(team));return share>=B.fear?{calm:-Math.min(9,Math.round(share*20)),why:'Free people fear those in bondage'}:null;},
 card(g,b){
  if(b.type!=='townhall')return null;const n=bound(g,b.team).length,h=heldBy(g,b.team).length,no=forbidden(g,b.team);if(!n&&!h&&!no&&g.tribe(b.team).age<1)return null;
  const watched=n?[...captiveGuardCoverage(g,b.team)].length:0,angry=n?Math.round(bound(g,b.team).reduce((s,u)=>s+(u.captivityUnrest??0),0)/n):0;
  return{title:'Bondage',lines:no?['Forbidden here. Nobody can be made to work in chains.']:[n?`${n} work in bondage, ${watched} under guard. Anger ${angry}%.`:'Nobody works in bondage.',...(h?[`${h} prisoners in custody.`]:[])],
   choices:[...(h&&!no?[{id:'bondage:work',label:'Put prisoners to work'}]:[]),{id:'bondage:allow',label:'Allow it',on:!no},{id:'bondage:forbid',label:n?`Forbid it, free all ${n}`:'Forbid it',on:no}]};
 },
 choose(g,team,_b,k){
  const w=ensureWays(g,team);
  if(k==='work'){const n=putToWork(g,team);return n?`${n} put to work. Keep armed people near them.`:null;}
  if(k==='forbid'){const n=forbid(g,team);w.bondage!.chosen=true;return n?`${n} people are free, and stay as neighbours.`:'Bondage is forbidden here.';}
  if(k==='allow'){w.bondage={rule:'allowed',chosen:true,at:g.state.time};return 'Bondage is allowed.';}return null;
 }});
