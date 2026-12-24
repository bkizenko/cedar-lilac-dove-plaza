/** GUILDS, FAIRS, CREDIT AND BOOKS: what a walled town adds, and what each of them costs. */
import type {Game} from '../../sim';
import {calendar,reserveSeconds} from '../../settlement';
import {governanceOf} from '../../governance';
import {grantClaim} from '../../rulersRuntime';
import {yearSecondsOf,seasonSecondsOf} from '../../calendarPacing';
import {commitFoodWithdrawal,planFoodWithdrawal} from '../../tradeFood';
import {serviceOn} from '../../ages/serving';
import {blendCoin,ensureWays,fairNow,ownedWages,waysOf,type FairRecord} from '../shared/state';
import {has,onItsOwn,registerEraPart,tell} from '../shared/core';
/* ---- guilds ---- */
registerEraPart({id:'guild',
 review:(g,team)=>{if(!onItsOwn(g,team)||!has(g,team,'guildHall'))return;const r=ensureWays(g,team).guild??={};if(r.chosen)return;
  // masters shut the door where merchants rule, and must open it when hands are short
  if((waysOf(g,team)?.hands?.short??0)>.1)r.rule='open';else if(['merchantRepublic','oligarchy'].includes(governanceOf(g,team).gov))r.rule='closed';else delete r.rule;},
 mood:(g,team)=>waysOf(g,team)?.guild?.rule==='closed'&&serviceOn(g,team,'holdGuild')?{calm:-4,why:'The guild keeps young people out of the crafts'}:null,
 card:(g,b)=>{if(b.type!=='guildHall')return null;const r=waysOf(g,b.team)?.guild?.rule;return{title:'The guild',lines:[r==='closed'?'Few masters, fine work, few apprentices.':r==='open'?'Anyone may learn. Work is a little rougher.':'Masters set the rules of each craft.'],choices:[{id:'guild:closed',label:'Masters only',on:r==='closed'},{id:'guild:open',label:'Open to all who learn',on:r==='open'}]};},
 choose:(g,team,_b,k)=>{if(k!=='closed'&&k!=='open')return null;ensureWays(g,team).guild={rule:k,chosen:true};return k==='closed'?'Shops work faster. Hardly anyone new learns a craft.':'Crafts are open to all. More will learn them.';}});
/* ---- fairs and credit ---- */
export const FAIR={bread:16,wood:6,reserve:300,/** interest a year, years until it is due, and what one people lends another at once */interest:.2,due:2,loan:40,keep:30} as const;
const fairOf=(g:Game,team:number):FairRecord=>ensureWays(g,team).fair??={held:0,dues:0};
/** Another people with coin to spare that has not been cheated by this one before. */
export function lender(g:Game,team:number):number|undefined{const burnt=waysOf(g,team)?.fair?.burnt??[];
 return g.state.tribes.filter(t=>t.id!==team&&t.id!==3&&t.alive&&(t.id!==0||onItsOwn(g,0))&&!g.isFoe(team,t.id)&&!burnt.includes(t.id)&&(t.items?.coins??0)>=FAIR.loan+FAIR.keep).sort((a,b)=>(b.items!.coins??0)-(a.items!.coins??0)||a.id-b.id)[0]?.id;}
/** A letter is written at the fair; the coins change owner, and nobody has to carry them over the hills. */
export function borrow(g:Game,team:number):string|null{
 const f=fairOf(g,team),from=lender(g,team);if(f.loan||from===undefined||!fairNow(g,team))return null;const a=g.tribe(from).items!,b=g.tribe(team).items??={};a.coins=(a.coins??0)-FAIR.loan;b.coins=(b.coins??0)+FAIR.loan;
 blendCoin(g,team,FAIR.loan,waysOf(g,from)?.coin?.fine??1);f.loan={from,n:FAIR.loan,at:g.state.time};return `${from===0?'Your village':g.tribe(from).name} lends ${FAIR.loan} coins on a letter. It is due in ${FAIR.due} years.`;
}
export function repay(g:Game,team:number):boolean{
 const f=waysOf(g,team)?.fair,l=f?.loan;if(!f||!l)return false;const n=Math.ceil(l.n),i=g.tribe(team).items??={};if((i.coins??0)<n)return false;
 i.coins=(i.coins??0)-n;const t=g.tribe(l.from);if(t?.alive){(t.items??={}).coins=(t.items.coins??0)+n;blendCoin(g,l.from,n,waysOf(g,team)?.coin?.fine??1);}delete f.loan;return true;
}
export function reviewFair(g:Game,team:number,years:number){
 let f=waysOf(g,team)?.fair;const own=onItsOwn(g,team),market=has(g,team,'market');
 if(!f){if(!own||!market||g.tribe(team).age<4)return;f=fairOf(g,team);}
 if(own&&!f.chosen)f.on=market&&g.tribe(team).age>=4&&!waysOf(g,team)?.fever?.shut&&g.state.tribes.some(t=>t.id!==team&&t.id!==3&&t.alive&&!g.isFoe(team,t.id));
 const c=calendar(g);
 if(f.on&&market&&c.phase===2&&f.year!==c.year&&reserveSeconds(g,team)>FAIR.reserve&&(g.tribe(team).wood||0)>=FAIR.wood+20){
  const lots=planFoodWithdrawal(g,team,FAIR.bread);if(lots&&commitFoodWithdrawal(g,team,lots)){g.tribe(team).wood-=FAIR.wood;f.year=c.year;f.held++;f.until=g.state.time+Math.min(c.remaining,seasonSecondsOf(g.state)*.6);const b=g.state.buildings.find(b=>b.team===team&&b.type==='market');tell(g,team,'The fair opens. Strangers set up their stalls by the market.',b);}}
 const l=f.loan;if(l){l.n*=1+FAIR.interest*years;const coins=g.tribe(team).items?.coins??0;
  if(own&&coins>=Math.ceil(l.n)+(waysOf(g,team)?.coin?.pay?FAIR.keep:0))repay(g,team);
  else if(g.state.time-l.at>FAIR.due*yearSecondsOf(g.state)&&!repay(g,team)){(f.burnt??=[]).push(l.from);const who=l.from===0?'you':g.tribe(l.from).name;delete f.loan;grantClaim(g,l.from,team,'tribute',45,10);
   tell(g,team,`The letter fell due and was not paid. ${l.from===0?'You have':who+' has'} a claim now, and will never lend again.`);}}
 else if(own&&fairNow(g,team)){const c=waysOf(g,team)?.coin;if(c?.pay&&c.owed>(ownedWages.get(c)??0)*.5&&c.owed>4)borrow(g,team);}
}
registerEraPart({id:'fair',review:reviewFair,
 card:(g,b)=>{if(b.type!=='market'||g.tribe(b.team).age<4&&!waysOf(g,b.team)?.fair)return null;const f=waysOf(g,b.team)?.fair,now=fairNow(g,b.team),l=f?.loan,from=lender(g,b.team);
  return{title:'Autumn fair',lines:[now?'The fair is on. Traders come twice as often, and so may fevers.':f?.on?`Opens each autumn. Costs ${FAIR.bread} food and ${FAIR.wood} logs.`:'Traders from every friendly people would come each autumn.',...(f?.dues?[`It has brought ${f.dues} coins in dues.`]:[]),...(l?[`You owe ${Math.ceil(l.n)} coins to ${g.tribe(l.from).name}.`]:[])],
   choices:[{id:'fair:on',label:'Hold a fair',on:!!f?.on},{id:'fair:off',label:'No fair',on:!f?.on},...(l?[{id:'fair:repay',label:`Repay ${Math.ceil(l.n)} coins`,issue:(g.tribe(b.team).items?.coins??0)<Math.ceil(l.n)?'Not enough coins':null}]:now&&from!==undefined?[{id:'fair:borrow',label:`Borrow ${FAIR.loan} coins from ${g.tribe(from).name}`}]:[])]};},
 choose:(g,team,_b,k)=>{if(k==='borrow')return borrow(g,team);if(k==='repay')return repay(g,team)?'The letter is paid and torn up.':null;if(k!=='on'&&k!=='off')return null;const f=fairOf(g,team);f.on=k==='on';f.chosen=true;return f.on?'A fair will be held each autumn.':'There will be no fair.';}});
/* ---- books ---- */
/** The books lie where they are copied. When a monastery burns, its share of them burns too, and with them what nobody remembers any more. */
export function reviewBooks(g:Game,team:number){
 const n=g.state.buildings.filter(b=>b.team===team&&b.type==='monastery'&&b.hp>0&&g.finished(b)).length,r=waysOf(g,team)?.books;if(!n&&!r)return;const w=ensureWays(g,team).books??={houses:n},i=g.tribe(team).items;
 if(n<w.houses&&i&&(i.book??0)>=1){const lost=Math.min(i.book!,Math.ceil(i.book!*(w.houses-n)/w.houses));i.book=i.book!-lost;tell(g,team,`The monastery is gone, and ${lost} ${lost===1?'book':'books'} with it.`);}
 w.houses=n;
}
registerEraPart({id:'books',review:reviewBooks,card:(g,b)=>b.type!=='monastery'?null:{title:'Books',lines:[(g.tribe(b.team).items?.book??0)>=1?`${Math.floor(g.tribe(b.team).items!.book!)} books. While they last, no craft is forgotten.`:'No books yet. A craft dies with the last who knows it.']}});
