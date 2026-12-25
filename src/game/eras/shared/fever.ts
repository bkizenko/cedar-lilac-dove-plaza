/** SICKNESS THAT TRAVELS. It passes from person to person wherever they gather, whoever they belong to, and walks home with traders and soldiers.
 *  Foul water breeds the flux; a crowded town breeds fevers; a big crowded town with full barns can breed plague. Those who live through one are safe from it for years.
 *  Drains and pipes end the flux. Warm shared baths, whatever else they are good for, pass everything on.
 *  Nursing saves half. Gates can be shut, which costs trade. */
import type {Game} from '../../sim';
import type {Building,Unit} from '../../types';
import {registerStateSanitizer} from '../../extensions';
import {markFatal} from '../../losses';
import {serviceOn} from '../../ages/serving';
import {buildingHousingPlaces} from '../../buildingFabric';
import {DENSITY,stackedShare} from '../../townDensity';
import {waterQuality} from '../../waterQuality';
import {yearScaleOf,yearSecondsOf} from '../../calendarPacing';
import {ensureWays,fairNow,waysOf,type FeverRecord} from './state';
import {capital,draw,near,onItsOwn,registerEraPart,tell,townName} from './core';
export type Ill={k:Illness;at:number;until:number;/** it began in another people's town */from?:number};
export type Illness='flux'|'fever'|'plague';
/** spread: how many a sick person passes it to in a full, crowded town. dies: share of those who fall ill, tended or not. */
export const FEVER={reach:46,/** seconds in a Classic year */lasts:150,hidden:.35,few:24,full:70,spread:{flux:2.4,fever:2.2,plague:3},dies:{flux:.03,fever:.07,plague:.3},safeYears:{flux:1,fever:8,plague:12},
 nursed:.5,alms:.8,starved:2,shut:.12,/** a people this small is spared the worst */least:9,names:{flux:'The flux',fever:'Fever',plague:'Plague'},
 born:{fluxPeople:30,fluxFoul:.25,flux:.8,feverPeople:45,feverCrowd:.15,fever:.6,plaguePeople:75,plagueCrowd:.25,plagueFood:600,plague:.15}} as const;
type Body=Unit&{ill?:Ill;safe?:Partial<Record<Illness,number>>};
export const illOf=(u:Unit)=>(u as Body).ill;
const immune=(u:Body,k:Illness,now:number)=>(u.safe?.[k]??-1)>now;
const kinds=['flux','fever','plague'] as const;
export function infect(g:Game,u:Unit,k:Illness,from?:number):boolean{
 const b=u as Body,now=g.state.time;if(b.ill||immune(b,k,now)||u.hp<=0||u.type==='leader'&&g.popNow(u.team)<20)return false;
 b.ill={k,at:now,until:now+FEVER.lasts*yearScaleOf(g.state)*(.8+.4*draw(u.id,now,3)),...(from!==undefined?{from}:{})};return true;
}
export const shows=(g:Game,i:Ill)=>g.state.time>=i.at+(i.until-i.at)*FEVER.hidden;
/** A waterworks that runs also washes the drains. */
export const drained=(g:Game,team:number)=>g.state.buildings.some(b=>b.team===team&&b.type==='aqueduct'&&b.hp>0&&g.finished(b));
const record=(g:Game,team:number):FeverRecord=>ensureWays(g,team).fever??={dead:0};
/** Everyone sick runs their course, wherever they are. */
export function runCourse(g:Game){
 const now=g.state.time;for(const u of g.state.units as Body[]){const i=u.ill;if(!i||u.hp<=0)continue;
  if(now<i.until){if(shows(g,i)&&!((u.sickUntil??0)>=i.until)){u.sickUntil=i.until;u.hp=Math.max(1,u.hp-u.maxHp*.2);}continue;}
  delete u.ill;(u.safe??={})[i.k]=now+FEVER.safeYears[i.k]*yearSecondsOf(g.state);
  const risk=FEVER.dies[i.k]*(serviceOn(g,u.team,'nurseSick')?FEVER.nursed:1)*(serviceOn(g,u.team,'feedPoor')?FEVER.alms:1)*((u.hunger??0)>30?FEVER.starved:1);
  if(draw(u.id,i.at,11)>=risk||g.popNow(u.team)<=FEVER.least)continue;
  u.hp=0;markFatal(u,'illness');const r=record(g,u.team);r.dead++;const h=waysOf(g,u.team)?.hands;if(h)h.lost++;}
}
/** One town, whoever is in it today. */
export function spreadIn(g:Game,hall:Building,seconds:number){
 const now=g.state.time,F=FEVER,here=(g.state.units as Body[]).filter(u=>u.hp>0&&near(u,hall,F.reach));if(!here.length)return;
 const own=here.filter(u=>u.team===hall.team&&!u.prisoner),n=own.length;if(n<4)return;
 let beds=0;for(const b of g.state.buildings)if(b.team===hall.team&&b.hp>0&&near(b,hall,F.reach*1.5)&&g.finished(b))beds+=buildingHousingPlaces(b);
 const crowd=Math.max(0,Math.min(1,(n/Math.max(1,beds)-.85)/.5)),team=hall.team,rec=waysOf(g,team)?.fever,shut=rec?.shut===true;
 const foul=waterQuality(g,team).contamination*(drained(g,team)?.35:1),baths=serviceOn(g,team,'fillBaths'),fair=fairNow(g,team);
 const packed=Math.min(1.2,n/F.full)*(.6+.8*crowd)*(1+DENSITY.fever*stackedShare(g,team,b=>near(b,hall,F.reach*1.5))*(drained(g,team)?DENSITY.drained:1));
 // where it begins
 const y=seconds/yearSecondsOf(g.state),B=F.born,luck=draw(now,hall.id,29);
 const start:Illness|null=n>=B.plaguePeople&&crowd>=B.plagueCrowd&&g.tribe(team).food>=B.plagueFood&&luck<B.plague*y?'plague':n>=B.feverPeople&&crowd>=B.feverCrowd&&luck<B.fever*crowd*y?'fever':n>=B.fluxPeople&&foul>=B.fluxFoul&&luck<B.flux*foul*y?'flux':null;
 if(start){const u=own[Math.floor(draw(now,hall.id,31)*n)];if(u)infect(g,u,start);}
 for(const k of kinds){
  let sick=0,stranger:Body|undefined;for(const u of here)if(u.ill?.k===k){const out=u.team!==team;sick+=out?(shut?F.shut:fair?2:1):1;if(out||u.ill.from!==undefined)stranger??=u;}if(!sick)continue;
  const pass=F.spread[k]*(k==='flux'?Math.min(1,foul*2):packed)*(baths?1.2:1),chance=1-Math.exp(-pass*sick/Math.max(n,F.few)*seconds/(F.lasts*yearScaleOf(g.state)));
  let first=!own.some(u=>u.ill?.k===k),caught=0;
  for(const u of here){if(u.ill||draw(u.id,now,k.length*7+k.charCodeAt(1))>=chance*(u.team!==team&&shut?F.shut:1))continue;if(infect(g,u,k,u.team!==team?team:first&&stranger?stranger.ill?.from??stranger.team:undefined)&&u.team===team)caught++;}
  if(caught&&first&&n>=8){const by=stranger&&stranger.team!==team?` with people of ${g.tribe(stranger.team)?.name??'another town'}`:stranger?` with travellers back from ${g.tribe(stranger.ill?.from??0)?.name??'abroad'}`:'';const r=record(g,team);r.news=`${F.names[k]} came to ${townName(g,hall)}${by}.`;r.at=now;tell(g,team,r.news,hall);first=false;}
 }
}
export function reviewFever(g:Game,team:number,years:number){
 const seconds=years*yearSecondsOf(g.state);for(const h of g.state.buildings)if(h.team===team&&h.type==='townhall'&&h.hp>0&&g.finished(h))spreadIn(g,h,seconds);
 const last=courseAt.get(g.state)??-1;if(last!==Math.floor(g.state.time/5)){courseAt.set(g.state,Math.floor(g.state.time/5));runCourse(g);}
 // a people that decides for itself shuts the gates on plague it has seen among strangers, and opens them when it is over
 const rec=waysOf(g,team)?.fever;if(!onItsOwn(g,team)||rec?.chosen)return;
 const home=capital(g,team);if(!home)return;const bad=(g.state.units as Body[]).some(u=>u.ill&&u.ill.k!=='flux'&&shows(g,u.ill)&&u.hp>0&&(u.team!==team?near(u,home,90):u.ill.k==='plague'));
 if(bad&&!rec?.shut)record(g,team).shut=true;else if(!bad&&rec?.shut)delete rec.shut;
}
const courseAt=new WeakMap<object,number>();
export const sickNow=(g:Game,team:number)=>{const n={flux:0,fever:0,plague:0};for(const u of g.state.units as Body[])if(u.team===team&&u.hp>0&&u.ill&&shows(g,u.ill))n[u.ill.k]++;return n;};
registerEraPart({id:'fever',review:reviewFever,
 mood:(g,team)=>{const s=sickNow(g,team),n=s.plague+s.fever;return n>=Math.max(3,g.popNow(team)*.08)?{calm:-Math.min(8,Math.round(n/g.popNow(team)*40)),why:'Many lie sick'}:null;},
 card:(g,b)=>{if(b.type!=='townhall'&&b.type!=='hospital')return null;const s=sickNow(g,b.team),r=waysOf(g,b.team)?.fever,ill=kinds.filter(k=>s[k]).map(k=>`${s[k]} with ${k==='flux'?'the flux':k}`);
  if(!ill.length&&!r)return null;
  return{title:'Sickness',lines:[ill.length?`Sick now: ${ill.join(', ')}.`:'Nobody lies sick.',...(r?.news&&g.state.time-(r.at??0)<yearSecondsOf(g.state)?[r.news]:[]),...(r?.dead?[`${r.dead} have died of it.`]:[]),...(s.flux&&!drained(g,b.team)?['Foul water feeds the flux. A fountain house or an aqueduct ends it.']:[])],
   choices:[{id:'fever:open',label:'Gates open',on:!r?.shut},{id:'fever:shut',label:'Strangers wait outside',on:!!r?.shut}]};},
 choose:(g,team,_b,k)=>{if(k!=='open'&&k!=='shut')return null;const r=record(g,team);r.chosen=true;r.shut=k==='shut';return r.shut?'Strangers wait outside. Fewer traders will come.':'The gates are open to all.';}});
const fin=(x:unknown)=>typeof x==='number'&&Number.isFinite(x);
registerStateSanitizer('eras:ill',s=>{for(const u of (s.units??[]) as Body[]){if(!u||typeof u!=='object')continue;const i=u.ill as Ill|undefined;if(i!==undefined&&(!i||typeof i!=='object'||!kinds.includes(i.k)||!fin(i.at)||!fin(i.until)||i.from!==undefined&&!Number.isSafeInteger(i.from)))delete u.ill;
 if(u.safe!==undefined){if(!u.safe||typeof u.safe!=='object')delete u.safe;else for(const k of Object.keys(u.safe) as Illness[])if(!kinds.includes(k)||!fin(u.safe[k]))delete u.safe[k];}}});
