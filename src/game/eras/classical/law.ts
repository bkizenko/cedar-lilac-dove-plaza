/** WHO BELONGS. People taken in war or bondage live in the town for years. Kept apart they work and wait, and some of them remember how to fight.
 *  Made citizens, family by family, they stop waiting, and those who were citizens before grumble that it is worth less now. */
import type {Game} from '../../sim';
import type {Unit} from '../../types';
import {rulerOf} from '../../rulersRuntime';
import {yearSecondsOf} from '../../calendarPacing';
import {personName} from '../../people';
import {ensureWays,waysOf} from '../shared/state';
import {onItsOwn,people,registerEraPart,tell} from '../shared/core';
export const LAW={apart:16,envy:9,/** years for everyone to be sworn in, and for the old citizens to get used to it */swear:1.5,settle:3,least:.06} as const;
export const isStranger=(u:Unit)=>u.originTribe!==undefined||u.enslavedFrom!==undefined;
export const strangersOf=(g:Game,team:number)=>people(g,team).filter(isStranger);
/** Swearing in: bondage, foreign name and the grudge that went with it end together. */
export function swearIn(u:Unit){delete u.originTribe;delete u.enslavedFrom;delete u.captivityUnrest;}
export function reviewLaw(g:Game,team:number,years:number){
 const list=strangersOf(g,team),l=waysOf(g,team)?.law;if(!list.length&&!l)return;const share=list.length/Math.max(1,g.popNow(team));
 if(onItsOwn(g,team)&&!l?.chosen&&l?.strangers!=='citizens'&&g.tribe(team).age>=2&&share>=.12){const t=rulerOf(g,team)?.ruler?.traits;if(!t||t.mercy+t.prudence>=100||share>.35)grant(g,team,true);}
 if(waysOf(g,team)?.law?.strangers!=='citizens'||!list.length)return;
 const due=Math.max(1,Math.round(g.popNow(team)*years/LAW.swear));
 for(const u of list.sort((a,b)=>Number(b.originTribe?.gen===1)-Number(a.originTribe?.gen===1)||a.id-b.id).slice(0,due)){const n=personName(u);swearIn(u);if(list.length<=due&&u===list[Math.min(due,list.length)-1])tell(g,team,`${n} takes the oath. Nobody here is a stranger now.`,u);}
}
function grant(g:Game,team:number,on:boolean){const w=ensureWays(g,team),was=w.law?.strangers;if(was!==(on?'citizens':'apart'))w.law={strangers:on?'citizens':'apart',at:g.state.time,...(w.law?.chosen?{chosen:true}:{})};}
registerEraPart({id:'law',review:reviewLaw,
 mood:(g,team)=>{const l=waysOf(g,team)?.law,n=strangersOf(g,team).length,share=n/Math.max(1,g.popNow(team));
  if(l?.strangers==='citizens'){const k=1-(g.state.time-l.at)/yearSecondsOf(g.state)/LAW.settle;return k>0?{calm:-Math.round(LAW.envy*k*Math.min(1,.4+share*2)),why:'Old citizens grudge the new ones'}:null;}
  return share>=LAW.least&&g.tribe(team).age>=2?{calm:-Math.min(10,Math.round(LAW.apart*share)),why:'Those kept apart have no say'}:null;},
 card:(g,b)=>{if(b.type!=='mootHall'&&b.type!=='townhall')return null;const n=strangersOf(g,b.team).length,l=waysOf(g,b.team)?.law;if(!n||b.type==='townhall'&&g.state.buildings.some(x=>x.team===b.team&&x.type==='mootHall'&&g.finished(x)))return null;const c=l?.strangers==='citizens';
  return{title:'Who belongs',lines:[`${n} here came from other peoples.`,c?'They are being sworn in, family by family.':'They live apart. Some remember how to fight.'],choices:[{id:'law:apart',label:'Keep them apart',on:!c},{id:'law:citizens',label:'Make them citizens',on:c}]};},
 choose:(g,team,_b,k)=>{if(k!=='apart'&&k!=='citizens')return null;grant(g,team,k==='citizens');waysOf(g,team)!.law!.chosen=true;return k==='citizens'?'They will be sworn in. Your old citizens will grumble.':'They stay apart.';}});
