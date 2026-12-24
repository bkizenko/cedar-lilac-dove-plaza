/** WHO OWNS THE MILL. Wind and water grind what thirty women ground before, but the wheel belongs to someone. If it is the ruler's, a share of every sack stays in his
 *  barn: it pays soldiers without a coin, and in hunger it is opened. People count the sacks too. One night they may come for it. The town can buy the mill instead. */
import type {Game} from '../../sim';
import type {Building} from '../../types';
import {registerProductionPracticeHook} from '../../extensions';
import {reserveSeconds} from '../../settlement';
import {governanceOf} from '../../governance';
import {yearSecondsOf} from '../../calendarPacing';
import {coinOf,ensureWays,waysOf,type MillRecord} from '../shared/state';
import {draw,isSoldier,near,onItsOwn,people,registerEraPart,tell} from '../shared/core';
export const MILL={/** one sack in thirteen, and what the town asks to keep the wheel turning */toll:1/13,/** toll of a year, against what a head eats, that people bear quietly */anger:60,cool:18,break:70,/** armed men by the mill who can stop it */guards:3,crowd:6,price:24,open:90,room:600} as const;
const isWheel=(t:string)=>t==='watermill'||t==='windmill';
export const millOf=(g:Game,team:number):MillRecord=>ensureWays(g,team).mill??={anger:0,taken:0};
registerProductionPracticeHook('eras:toll',(g,ev)=>{
 const n=ev.outputs.flour??0;if(n<=0||waysOf(g,ev.team)?.mill?.rule!=='ruler')return;const b=g.state.buildings.find(b=>b.id===ev.project.workplace);if(!b||!isWheel(b.type))return;
 const items=g.tribe(ev.team).items??={},c=coinOf(g,ev.team),m=millOf(g,ev.team),take=Math.min(items.flour??0,n*MILL.toll,Math.max(0,MILL.room-c.flour));if(take<=0)return;
 items.flour=(items.flour??0)-take;c.flour+=take;m.taken+=take;m.anger=Math.min(100,m.anger+take/Math.max(8,g.popNow(ev.team))*MILL.anger);
});
/** The barn is opened: flour goes back to everyone. */
export function openBarn(g:Game,team:number):number{const c=waysOf(g,team)?.coin,n=c?.flour??0;if(!c||n<=0)return 0;const i=g.tribe(team).items??={};i.flour=(i.flour??0)+n;c.flour=0;return n;}
export function reviewMill(g:Game,team:number,years:number){
 let m=waysOf(g,team)?.mill;const wheels=g.state.buildings.filter(b=>b.team===team&&isWheel(b.type)&&b.hp>0&&g.finished(b));if(!m&&!wheels.length)return;m??=millOf(g,team);
 if(onItsOwn(g,team)&&!m.chosen&&wheels.length){
  const lords=['monarchy','feudalKingdom','aristocracy','chiefdom','theocracy'].includes(governanceOf(g,team).gov),army=people(g,team).filter(isSoldier).length;
  if(!m.rule||m.rule==='free'&&lords&&army>=3&&g.tribe(team).age>=3&&(m.brokenAt===undefined||g.state.time-m.brokenAt>6*yearSecondsOf(g.state)))m.rule=lords&&army>=3&&g.tribe(team).age>=3?'ruler':'free';}
 m.anger=Math.max(0,m.anger-MILL.cool*years*(m.rule==='ruler'?.5:2));
 if(reserveSeconds(g,team)<MILL.open){const n=openBarn(g,team);if(n>=1){m.anger=Math.max(0,m.anger-30);tell(g,team,`Hunger is near. The mill barn is opened: ${Math.round(n)} flour for all.`);}}
 if(m.rule==='ruler'&&m.anger>=MILL.break&&g.isNight()&&wheels.length)breakIn(g,team,m,wheels[Math.floor(draw(g.state.time,team,5)*wheels.length)]);
}
/** They come at night, if there are enough of them close by and too few guards. What was taken goes home; the wheel is smashed. */
export function breakIn(g:Game,team:number,m:MillRecord,b:Building):boolean{
 const round=people(g,team).filter(u=>near(u,b,70)),guards=round.filter(u=>isSoldier(u)&&near(u,b,30)).length,crowd=round.filter(u=>!isSoldier(u)&&u.type==='worker').length;
 if(crowd<MILL.crowd||guards>=MILL.guards)return false;
 b.hp=Math.max(b.maxHp*.25,b.hp-b.maxHp*.5);const n=openBarn(g,team);m.rule='free';delete m.chosen;m.anger=0;m.brokenAt=g.state.time;
 tell(g,team,`In the night people broke into the mill${n>=1?` and carried ${Math.round(n)} flour home`:''}. Nobody will pay toll there now.`,b);return true;
}
registerEraPart({id:'mill',review:reviewMill,
 mood:(g,team)=>{const m=waysOf(g,team)?.mill;return m?.rule==='ruler'&&m.anger>=25?{calm:-Math.round(m.anger/12),why:'People resent the toll at the mill'}:null;},
 card:(g,b)=>{if(!isWheel(b.type))return null;const m=waysOf(g,b.team)?.mill,rule=m?.rule??'free',flour=Math.floor(waysOf(g,b.team)?.coin?.flour??0);
  return{title:'Whose mill',lines:[rule==='ruler'?`One sack in thirteen goes to your barn: ${flour} flour there. It pays soldiers first.`:rule==='town'?'The town owns it. Nobody pays toll.':'Everyone grinds free.',...(rule==='ruler'?[(m?.anger??0)<25?'People grumble, no more.':(m?.anger??0)<MILL.break?'People resent it.':'They may come for it at night. Three guards would stop them.']:[])],
   choices:[{id:'mill:free',label:'Free for all',on:rule==='free',issue:rule==='town'?'The town owns it now':null},{id:'mill:ruler',label:'Yours, for a toll',on:rule==='ruler',issue:rule==='town'?'The town owns it now':null},{id:'mill:town',label:`Sell it to the town · ${MILL.price} coins`,on:rule==='town',issue:rule==='town'?'The town owns it now':(waysOf(g,b.team)?.coin?.hands??0)<MILL.price?`People hold only ${Math.floor(waysOf(g,b.team)?.coin?.hands??0)} of ${MILL.price} coins`:null},...(flour>=1?[{id:'mill:open',label:'Open the barn'}]:[])]};},
 choose:(g,team,_b,k)=>{const m=millOf(g,team);
  if(k==='open'){const n=Math.round(openBarn(g,team));m.anger=Math.max(0,m.anger-30);return `${n} flour goes to everyone.`;}
  if(k==='town'){const c=coinOf(g,team);if(c.hands<MILL.price)return null;c.hands-=MILL.price;const i=g.tribe(team).items??={};i.coins=(i.coins??0)+MILL.price;m.anger=0;}
  if(k!=='free'&&k!=='ruler'&&k!=='town')return null;m.rule=k;m.chosen=true;return k==='ruler'?'One sack in thirteen now goes to your barn.':k==='town'?'The town has bought its mill. There will be no toll.':'Everyone grinds free.';}});
