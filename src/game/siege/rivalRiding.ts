/**
 * SIEGE2 riding for every society. The rules in riding.ts bind a rival or a raider camp exactly as they bind the player: the same gates
 * (methods or age), a horse that is a working companion (unit.packAnimal), the same mount, tack and fall rules, the same practice-learned
 * 'riding' skill and the same pace in Game.travelSpeed. This file is only the simple AI that makes use of them. It does not spawn
 * horses: a society's adult walks to a wild horse near them, spends the same two logs of harness and works with it for the taming
 * time, and the horse leaves the wild population (the road packAnimals.packTamingAI takes for a goat). Saddles are paid goods made
 * at the society's own craft shelter by its best nearby hand.
 */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {isDependent} from '../settlement';
import {hasTaskCommitment} from '../workCommitments';
import {packAnimalFrom} from '../packAnimalState';
import {SIEGE_RULES as R} from './rules';
import {siegeGate} from './gates';
import {mountIssue,mountRider,beginSaddle,mountOf} from './riding';
import {saddlesOf,type SiegeState,type TameJob} from './state';

const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const adult=(g:Game,u:Unit,team:number)=>u.team===team&&u.hp>0&&!isDependent(g,u)&&!u.prisoner&&!u.boat&&!u.recalled&&!u.emergency&&(u.type==='worker'||u.type==='spearman'||u.militia===true);
const idleish=(u:Unit)=>!hasTaskCommitment(u)&&!u.jobLock&&!u.carry&&!u.buildOrder&&['idle','hold','gather'].includes(u.order);
const horsed=(u:Unit)=>u.packAnimal?.species==='horse'&&u.packAnimal.hp>0;

/** Every society other than the player's, in order. */
export const otherSocieties=(g:Game)=>g.state.tribes.map((_,i)=>i).filter(i=>i>0);

/** Review step (every R.rival.reviewSeconds): mount willing riders, ask for saddles, start taming a wild horse. */
export function reviewRivalRiding(g:Game,s:SiegeState,note:(t:string,loud?:boolean)=>void){
 for(const team of otherSocieties(g)){
  if(siegeGate(g,team,'ride:horseback')!==null)continue;
  const folk=g.state.units.filter(u=>adult(g,u,team));if(!folk.length)continue;
  let riders=s.mounts.filter(m=>m.team===team).length;
  for(const u of folk){
   if(riders>=R.rival.maxRiders)break;
   if(!horsed(u)||mountOf(s,u.id)||mountIssue(g,u)!==null)continue;
   if(mountRider(g,u.id).accepted)riders++;
  }
  const loose=folk.filter(u=>horsed(u)&&!mountOf(s,u.id)&&mountIssue(g,u)===null).length;
  if(riders+loose>saddlesOf(s,team)+s.mounts.filter(m=>m.team===team&&m.saddle).length+s.tackWork.filter(j=>j.team===team).length)beginSaddle(g,team);
  if(riders>0||loose>0||s.tameWork?.some(j=>j.team===team)||(s.tameWork?.length??0)>=R.maxTameJobs)continue;
  if(g.tribe(team).wood<R.rival.tameWood)continue;
  const wild=g.state.wildlife.filter(a=>a.species==='horse'&&a.hp>0&&!s.tameWork?.some(j=>j.animal===a.id));
  let best:{u:Unit;a:typeof wild[number];d:number}|undefined;
  for(const u of folk){if(!idleish(u)||u.packAnimal)continue;for(const a of wild){const d=dist(u,a);if(d<=R.rival.tameReach&&(!best||d<best.d||d===best.d&&u.id<best.u.id))best={u,a,d};}}
  if(best){(s.tameWork??=[]).push({team,unit:best.u.id,animal:best.a.id,progress:0});}
 }
 void note;
}

/** Taming work, every siege tick: the person walks to the horse, then stays with it. The wood is paid when the work is done. */
export function tickTame(g:Game,s:SiegeState,dt:number,note:(t:string,loud?:boolean)=>void){
 const jobs=s.tameWork;if(!jobs?.length)return;
 for(let i=jobs.length-1;i>=0;i--){
  const j:TameJob=jobs[i],u=g.state.units.find(x=>x.id===j.unit),a=g.state.wildlife.find(x=>x.id===j.animal&&x.hp>0&&x.species==='horse');
  const drop=()=>{if(u&&u.order==='hold'&&u.workReason?.startsWith('Gentling'))u.order='idle';jobs.splice(i,1);};
  if(!u||u.hp<=0||!a||u.team!==j.team||u.packAnimal||u.prisoner||hasTaskCommitment(u)||siegeGate(g,j.team,'ride:horseback')!==null){drop();continue;}
  if(dist(u,a)>3){u.order='move';u.tx=a.x;u.tz=a.z;u.node=null;u.target=null;u.workReason='Going to a wild horse';if(dist(u,a)>R.rival.tameReach*3)drop();continue;}
  a.vx=0;a.vz=0;u.order='hold';u.workReason='Gentling a wild horse';j.progress+=dt;
  if(j.progress<R.rival.tameSeconds)continue;
  const t=g.tribe(j.team);if(t.wood<R.rival.tameWood){drop();continue;}
  t.wood-=R.rival.tameWood;g.state.wildlife=g.state.wildlife.filter(x=>x.id!==a.id);
  u.packAnimal={...packAnimalFrom(a),packHarness:{version:1,preparedAt:g.state.time,wood:R.rival.tameWood,workSeconds:R.rival.tameSeconds}};u.haulage='pack';u.order='idle';u.workReason=undefined;
  jobs.splice(i,1);note(`${g.state.tribes[j.team]?.name??'A neighbouring society'} keeps a horse`);
 }
 if(!jobs.length)delete s.tameWork;
}
