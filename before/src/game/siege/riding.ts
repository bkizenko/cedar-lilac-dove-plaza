/**
 * SIEGE1 riding (ANI-08). A person who has learned the method (gate 'ride:horseback') rides a horse the village already keeps as a
 * working companion (unit.packAnimal, species horse). Nothing is spawned: the horse is the existing animal. Riding is a practice-learned
 * skill ('riding' in skills.ts): every moving second in the saddle banks practice, mastery lifts the pace and lowers the odds of a fall.
 * Tack is a real good: a saddle costs leather, cordage and timber, is made at a workshop by the best tanner or toolmaker nearby (practice
 * banked for them) and is held by the rider; it returns to the stores when the rider dismounts. Pace is applied in Game.travelSpeed
 * through ridingPace, which is exactly 1 when the option is off.
 */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {skillsEnabled,unitRecord,recordPractice,unitSkillSpeed} from '../skillRuntime';
import {entryMastery} from '../skills';
import {isDependent} from '../settlement';
import {SIEGE_RULES as R} from './rules';
import {siegeGate} from './gates';
import {saddlesOf,addSaddles,type SiegeState,type Mount} from './state';

const hash=(a:number,b:number,c=0)=>{let h=(Math.imul(a|0,374761393)^Math.imul((b|0)+7,668265263)^Math.imul((c|0)+53,0xc2b2ae35))>>>0;h=Math.imul(h^(h>>>13),1274126177)>>>0;return((h^(h>>>16))>>>0)/4294967296;};
export const hash01=hash;
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
export const ridingMastery=(g:Game,u:Unit)=>{const r=skillsEnabled(g)?unitRecord(u):undefined;return r?entryMastery(r,'riding'):0;};
const horseOf=(u:Unit)=>u.packAnimal&&u.packAnimal.species==='horse'&&u.packAnimal.hp>0?u.packAnimal:undefined;
export const mountOf=(s:SiegeState|undefined,id:number)=>s?s.mounts.find(m=>m.u===id):undefined;
/** Share of full condition of the horse: hit points and hunger. */
export function horseCondition(u:Unit){const a=horseOf(u);if(!a||a.maxHp<=0)return 0;return clamp(Math.min(a.hp/a.maxHp,1-(a.hunger??0)/100),0,1);}

/** Pace multiplier over walking for a mounted rider; exactly 1 for everyone else and in every game without the option. */
export function ridingPace(g:Game,u:Unit):number{
 const s=g.state.siege;if(!s||!s.mounts.length)return 1;const m=s.mounts.find(x=>x.u===u.id);if(!m)return 1;
 if(!horseOf(u))return 1;
 const base=m.saddle?R.riding.saddled:R.riding.bareback,skill=R.riding.skillBase+R.riding.skillGain*ridingMastery(g,u),cond=.5+.5*horseCondition(u);
 return clamp(base*skill*cond,1,R.riding.max);
}
/** Where tack and devices are made, the same for every society: a finished workshop, or the society's hall while it has no workshop. */
export function craftShop(g:Game,team:number,id?:number){
 const ok=(x:{team:number;hp:number}&Parameters<Game['finished']>[0])=>x.team===team&&x.hp>0&&g.finished(x);
 const shops=g.state.buildings.filter(x=>x.type==='workshop'&&ok(x));
 if(id!==undefined)return shops.find(x=>x.id===id)??(shops.length?undefined:g.state.buildings.find(x=>x.id===id&&x.type==='townhall'&&ok(x)));
 return shops[0]??g.state.buildings.find(x=>x.type==='townhall'&&ok(x));
}
export type MountIssue=string|null;
export function mountIssue(g:Game,u:Unit|undefined):MountIssue{
 const s=g.state.siege;if(!s)return 'Riding is not enabled in this world';
 if(!u||u.hp<=0)return 'Choose a person';
 const gate=siegeGate(g,u.team,'ride:horseback');if(gate)return gate;
 if(isDependent(g,u)||u.prisoner||u.boat||u.draftCartOrder)return 'Only a free adult can ride';
 if(mountOf(s,u.id))return 'Already mounted';
 if(s.mounts.length>=R.maxMounts)return 'Too many riders';
 const a=horseOf(u);if(!a)return 'Needs a horse the village keeps as a working companion';
 if(a.hp<a.maxHp*R.riding.minHorseShare)return 'The horse is too hurt to ride';
 return null;
}
export function mountRider(g:Game,unitId:number){
 const u=g.state.units.find(x=>x.id===unitId),why=mountIssue(g,u);if(why||!u||!g.state.siege)return{accepted:false,reason:why??'No such person'};
 const s=g.state.siege,saddle=saddlesOf(s,u.team)>0&&siegeGate(g,u.team,'ride:tack')===null;
 if(saddle)addSaddles(s,u.team,-1);
 s.mounts.push({u:u.id,team:u.team,saddle,since:g.state.time,moving:0,falls:0});s.stats.rides++;
 return{accepted:true,reason:saddle?'Mounted with a saddle':'Mounted bareback'};
}
function release(s:SiegeState,m:Mount){if(m.saddle)addSaddles(s,m.team??0,1,R.maxSaddles);}
export function dismountRider(g:Game,unitId:number){const s=g.state.siege;if(!s)return false;const i=s.mounts.findIndex(m=>m.u===unitId);if(i<0)return false;release(s,s.mounts[i]);s.mounts.splice(i,1);return true;}

/** Practice, falls and upkeep of riders; called from the siege tick. */
export function tickRiding(g:Game,s:SiegeState,dt:number,note:(t:string,loud?:boolean)=>void){
 for(let i=s.mounts.length-1;i>=0;i--){
  const m=s.mounts[i],u=g.state.units.find(x=>x.id===m.u);
  if(!u||u.hp<=0||!horseOf(u)||u.prisoner||u.boat){release(s,m);s.mounts.splice(i,1);continue;}
  if(Math.hypot(u.vx||0,u.vz||0)<.15)continue;
  recordPractice(g,u,'riding',dt);m.moving+=dt;
  if(m.moving<R.riding.fallSeconds)continue;m.moving-=R.riding.fallSeconds;
  const mas=ridingMastery(g,u),odds=R.riding.fallOdds*(1-mas*.8)*(m.saddle?R.riding.saddleOddsFactor:1)*(1+(1-horseCondition(u)));
  if(hash(g.state.seed|0,u.id,Math.floor(g.state.time/R.riding.fallSeconds)+m.falls)>=odds)continue;
  const share=R.riding.fallShare[0]+(R.riding.fallShare[1]-R.riding.fallShare[0])*hash(g.state.seed|0,u.id,Math.floor(g.state.time)+1);
  u.hp=Math.max(1,u.hp-u.maxHp*share);m.falls++;s.stats.falls++;
  note(`${u.name||`Rider ${u.id}`} was thrown from a horse`,share>.2);
 }
}

/** Saddle work: paid up front from the stores, made at a workshop by the nearby adult with the best tanning or toolmaking practice. */
/** Why a saddle cannot be started now (null = it can). Pure. */
export function saddleIssue(g:Game,team:number,workplaceId?:number):string|null{
 const s=g.state.siege;if(!s)return 'Riding is not enabled in this world';
 const gate=siegeGate(g,team,'ride:tack');if(gate)return gate;
 if(s.tackWork.length>=R.maxTackJobs||saddlesOf(s,team)+s.tackWork.filter(j=>j.team===team).length>=(team===0?R.maxSaddles:R.rival.maxRiders))return 'Enough saddles are made or under way';
 if(!craftShop(g,team,workplaceId))return 'Needs a finished crafting shelter (workshop)';
 const t=g.tribe(team),c=R.riding.saddle,items=t.items??{};
 if(t.wood<c.wood||(items.leather||0)<c.leather||(items.cordage||0)<c.cordage)return `A saddle takes ${c.leather} leather, ${c.cordage} cordage and ${c.wood} timber`;
 return null;
}
export function beginSaddle(g:Game,team:number,workplaceId?:number){
 const why=saddleIssue(g,team,workplaceId),s=g.state.siege;if(why||!s)return{accepted:false,reason:why??'Riding is not enabled in this world'};
 const b=craftShop(g,team,workplaceId)!,t=g.tribe(team),c=R.riding.saddle,items=t.items??(t.items={});
 t.wood-=c.wood;items.leather=(items.leather||0)-c.leather;items.cordage=(items.cordage||0)-c.cordage;
 s.tackWork.push({team,workplace:b.id,progress:0,duration:c.workSeconds});return{accepted:true,reason:'Saddle materials reserved at the workshop'};
}
export function tickTack(g:Game,s:SiegeState,dt:number,note:(t:string,loud?:boolean)=>void){
 for(let i=s.tackWork.length-1;i>=0;i--){
  const j=s.tackWork[i],b=g.state.buildings.find(x=>x.id===j.workplace&&x.hp>0&&x.team===j.team);
  if(!b){s.tackWork.splice(i,1);continue;} // the workshop is gone; the paid goods are lost with it
  let best:Unit|undefined,bm=-1;
  for(const u of g.state.units){if(u.team!==j.team||u.hp<=0||u.type!=='worker'||isDependent(g,u)||u.prisoner||u.boat||Math.hypot(u.x-b.x,u.z-b.z)>R.riding.reach)continue;
   const r=skillsEnabled(g)?unitRecord(u):undefined,m=r?Math.max(entryMastery(r,'tanning'),entryMastery(r,'toolmaking')):0;if(m>bm+1e-9||Math.abs(m-bm)<=1e-9&&best&&u.id<best.id){bm=m;best=u;}}
  if(!best)continue;j.makerId=best.id;recordPractice(g,best,'tanning',dt);
  j.progress+=dt*(skillsEnabled(g)?unitSkillSpeed(g,best,'tanning'):1);
  if(j.progress>=j.duration){s.tackWork.splice(i,1);addSaddles(s,j.team,1,R.maxSaddles);s.stats.saddles++;note('A saddle is finished');}
 }
}
