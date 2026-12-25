import type {Game} from '../sim';
import type {Unit} from '../types';
import {isDependent,reserveSeconds} from '../settlement';
import {governsItself,warUnderWay} from '../warLead';
import {availableToPlanner} from '../workCommitments';
import {startDrill} from '../soldierLife';
import {armsLevel} from '../armsSkill';

/** In winter, when the fields sleep, everybody learns to stand in a rank and hold a spear: neighbours together, a group at a time, while the others keep the place going.
 *  A people that leads itself does so when it has food to spare; the player says yes or no once. */
export const WINTER_RULES={reviewSeconds:15,/** one turn at it */turnSeconds:150,/** the most of the grown people away from work at a time: in peace, and for a people with a war on or with war in mind */share:.3,warShare:.5,
 group:16,least:4,/** food in hand, seconds */food:360,/** good enough: others go first */enough:.6} as const;
const R=WINTER_RULES;
type S={winterTraining?:boolean};
export const trainsInWinter=(g:Game,team:number)=>team===0?(g.state as S).winterTraining===true:governsItself(g.state,team);
export function setWinterTraining(g:Game,on:boolean){(g.state as S).winterTraining=on;reviewed.delete(g);}
const reviewed=new WeakMap<Game,number>();
const grown=(g:Game,u:Unit)=>u.hp>u.maxHp*.6&&!u.prisoner&&!u.boat&&u.type!=='leader'&&!isDependent(g,u);
/** How ready the people are as a whole, for the training ground's card. */
export function trainingReport(g:Game,team=0){
 const all=g.state.units.filter(u=>u.team===team&&grown(g,u)),n=Math.max(1,all.length),mean=(f:(u:Unit)=>number)=>all.reduce((s,u)=>s+f(u),0)/n;
 return{people:all.length,now:all.filter(u=>u.drilling).length,keepRank:all.filter(u=>(u.discipline??0)>=.15).length,discipline:mean(u=>u.discipline??0),spear:mean(u=>armsLevel(u,'spear')),winter:g.clockState().season==='Winter',on:trainsInWinter(g,team)};
}
export function tickWinterTraining(g:Game){
 const now=g.state.time,due=reviewed.get(g)??-1;if(now<due&&due-now<=R.reviewSeconds)return;reviewed.set(g,now+R.reviewSeconds);
 if(g.clockState().season!=='Winter'||g.isNight()||g.state.weather==='storm')return;
 for(const t of g.state.tribes){
  if(!t?.alive||t.id===3||!trainsInWinter(g,t.id)||reserveSeconds(g,t.id)<R.food)continue;
  const all=g.state.units.filter(u=>u.team===t.id&&grown(g,u)),busy=all.filter(u=>u.drilling).length,war=!!warUnderWay(g.state,t.id)||t.id!==0&&(t.aggro??0)>.6,room=Math.floor(all.length*(war?R.warShare:R.share))-busy;
  if(room<R.least||g.state.units.some(e=>e.hp>0&&e.team!==t.id&&(e.militia||e.type!=='worker')&&g.isFoe(t.id,e.team)&&all.some(u=>Math.hypot(u.x-e.x,u.z-e.z)<70)))continue;
  // Food, water, building and errands go on; the rest take turns, the least practised first, with those who live near them.
  const free=all.filter(u=>!u.drilling&&!u.selected&&!u.target&&u.type==='worker'&&!u.militia&&u.job!=='food'&&!u.foodRole&&!u.waterWork&&availableToPlanner(u)&&(u.discipline??0)<R.enough);
  const first=free.sort((a,b)=>(a.discipline??0)-(b.discipline??0)||a.id-b.id)[0];if(!first)continue;
  const near=free.filter(u=>Math.hypot(u.x-first.x,u.z-first.z)<70).sort((a,b)=>Math.round((a.discipline??0)*8)-Math.round((b.discipline??0)*8)||Math.hypot(a.x-first.x,a.z-first.z)-Math.hypot(b.x-first.x,b.z-first.z)).slice(0,Math.min(R.group,room));
  if(near.length>=R.least)startDrill(g,near,R.turnSeconds,true);
 }
}
