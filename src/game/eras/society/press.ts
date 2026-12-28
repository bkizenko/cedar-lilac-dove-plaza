/** NEWSPAPERS. A people with a printing shop and paper to spare prints what happened, and everybody hears of it: also of what went wrong.
 *  Leave it free and bad news weighs on them, but they trust what they read. Let the ruler write it and it soothes, until nobody believes a word: then it is worse than none. The same for every people. */
import type {Game} from '../../sim';
import {rulerOf} from '../../rulersRuntime';
import {nudgeSocietyRelation,societyRelation} from '../../societyRelations';
import {ensureWays,waysOf,type PressRecord} from '../shared/state';
import {has,onItsOwn,registerEraPart,tell} from '../shared/core';
export const PRESS={/** issues a year, and paper to one */issues:4,paper:1,/** points of unrest for each piece of bad news, and the most of them */bad:1.5,worst:7,heard:2,praise:6,
 /** how fast belief goes in a year, how much faster while things go badly, and how it mends */doubtRuler:.22,doubtWatched:.07,lie:.12,mend:.35,trust:.03,lines:3} as const;
const P=PRESS;
const BAD=/\b(died|dies|dead|death|killed|starv|hungry|hunger|fire|burn|burnt|lost|sick|fever|stole|theft|robbed|murder|rise up|fled|left us|raid|broke|collapse|crash|short of|attacked|captured|drown)/i;
export const badNews=(text:string)=>BAD.test(text);
export const pressOf=(g:Game,team:number)=>waysOf(g,team)?.press;
/** The next sheet: the freshest things that happened to this people, as the rule lets them be told. */
export function printIssue(g:Game,team:number,p:PressRecord):boolean{
 const items=g.tribe(team).items??={};if((items.paper??0)<P.paper){p.silent=true;return false;}
 items.paper=(items.paper??0)-P.paper;
 const fresh=(g.state.lifeHistory??[]).filter(e=>e.team===team&&e.time>p.at&&!/^(\[|New quest)/.test(e.text)),seen=new Set<string>(),all=fresh.reverse().filter(e=>!seen.has(e.text)&&!!seen.add(e.text)).map(e=>e.text.slice(0,110));
 const bad=all.filter(badNews),good=all.filter(t=>!badNews(t)),kept=p.rule==='ruler'?good:p.rule==='watched'?[...good,...bad.slice(0,1)]:[...bad,...good];
 p.hidden=p.rule==='free'?0:Math.min(9,bad.length-(p.rule==='watched'?Math.min(1,bad.length):0));p.bad=Math.min(9,bad.length);p.news=kept.slice(0,P.lines);p.at=g.state.time;p.issues++;p.silent=undefined;return true;
}
const running=(p?:PressRecord):p is PressRecord=>!!p&&p.issues>0&&!p.silent;
registerEraPart({id:'press',
 review(g,team,years){
  let p=pressOf(g,team);if(!has(g,team,'printShop')){if(p)p.silent=true;return;}
  if(!p)p=ensureWays(g,team).press={rule:'free',doubt:0,due:1,at:g.state.time-1e4,issues:0,bad:0,hidden:0,news:[]};
  if(onItsOwn(g,team)&&!p.chosen){const mercy=rulerOf(g,team)?.ruler?.traits?.mercy??50;p.rule=p.doubt>.7||mercy>=55?'free':mercy<35?'ruler':'watched';}
  p.due+=years*P.issues;if(p.due>=1){p.due=0;const first=!p.issues;if(printIssue(g,team,p)&&first){tell(g,team,'The first newspaper is printed');if(team===0)g.banner('The first newspaper is out',5);}}
  if(!running(p))return;
  const add=p.rule==='ruler'?P.doubtRuler+P.lie*p.hidden:p.rule==='watched'?P.doubtWatched+P.lie*.5*p.hidden:-P.mend;p.doubt=Math.max(0,Math.min(1,p.doubt+add*years));
  // peoples who may read what they like, and read each other, come to know each other
  if(p.rule==='free')for(const t of g.state.tribes)if(t.id!==team&&t.id!==3&&t.alive&&!g.isFoe(team,t.id)&&societyRelation(g,t.id,team).known){const o=pressOf(g,t.id);if(running(o)&&o.rule==='free')nudgeSocietyRelation(g,t.id,team,{trust:P.trust*years});}
 },
 mood(g,team){
  const p=pressOf(g,team);if(!running(p))return null;
  if(p.rule==='ruler')return p.doubt<.5?{calm:Math.round(P.praise*(1-2*p.doubt)),why:'The paper praises the ruler'}:{calm:-Math.round(P.praise*1.5*(2*p.doubt-1)),why:'Nobody believes the paper'};
  const calm=P.heard-Math.min(P.worst,p.bad*P.bad)*(p.rule==='watched'?.5:1)-(p.rule==='watched'?4*p.doubt:0);return{calm:Math.round(calm),why:calm<0?'Bad news in the paper':'People read the news'};
 },
 card(g,b){
  if(b.type!=='printShop')return null;const p=pressOf(g,b.team);if(!p)return{title:'Newspaper',lines:['The first one is being set.']};
  return{title:'Newspaper',lines:p.silent?['No paper left to print on.']:[...(p.news.length?p.news:['Nothing new.']),...(p.doubt>=.5?['Few still believe it.']:p.doubt>=.25?['People begin to doubt it.']:[])],
   choices:[{id:'press:free',label:'Print everything',on:p.rule==='free'},{id:'press:watched',label:'Read it first',on:p.rule==='watched'},{id:'press:ruler',label:'Only praise',on:p.rule==='ruler'}]};
 },
 choose(g,team,_b,k){
  const p=pressOf(g,team);if(!p||k!=='free'&&k!=='watched'&&k!=='ruler')return null;p.rule=k;p.chosen=true;
  return k==='free'?'They print what they see, good and bad.':k==='watched'?'You read it before the people do.':'The paper has only good to say of you.';
 }});
