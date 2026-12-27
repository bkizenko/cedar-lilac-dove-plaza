/** SHARES, BOOMS AND CRASHES. An exchange lets people own a part of a ship or a workshop. Prices follow what a people really earns, and also what everybody hopes: rising prices make more hope, until there is nobody left to buy.
 *  A boom quickens every workshop; a crash empties purses, idles hands, and pulls down every people that trades in the same shares. The same for the player and every other people. Sources: docs/research/crime-and-money.md. */
import type {Game} from '../../sim';
import {registerPace} from '../../ages/serving';
import {yearSecondsOf} from '../../calendarPacing';
import {rulerOf} from '../../rulersRuntime';
import {societyRelation} from '../../societyRelations';
import {ensureWays,waysOf,type ExchangeRecord} from '../shared/state';
import {capital,draw,has,onItsOwn,registerEraPart,tell} from '../shared/core';
import {livingOf} from './living';
export const EXCHANGE={/** how fast hope feeds on rising prices, and how it cools */feed:1.5,cool:.32,news:.5,/** above this hope a fall may start by itself, chance a year for each .1 above */high:.55,odds:.5,/** a crash takes hope to here, and purses lose so much */after:-.5,purse:.35,/** years of hard times */slump:1.6,/** how much of a crash reaches those who trade with them */spread:.32,/** share of pace won or lost at full hope or in a slump */boom:.12,bust:.14,/** what a tight law does to both */tame:.35} as const;
const E=EXCHANGE;
export const sharesOf=(g:Game,team:number)=>waysOf(g,team)?.exchange;
/** What a people earns, as a plain number: hands, the age of its tools, coin in store. */
export const earnings=(g:Game,team:number)=>g.popNow(team)*(1+g.tribe(team).age*.35)*(1+.8*((livingOf(g,team)?.shops??.17)+(livingOf(g,team)?.trade??.03)))+(g.tribe(team).items?.coins??0)*.1;
export const slumping=(g:Game,team:number)=>(sharesOf(g,team)?.slumpUntil??0)>g.state.time;
/** Everybody sells at once. */
export function crash(g:Game,team:number,from?:number){
 const x=sharesOf(g,team);if(!x)return;const t=g.tribe(team),items=t.items as Record<string,number>|undefined,lost=Math.floor((items?.coins??0)*E.purse*(x.tight?.5:1));x.hope=E.after*(x.tight?.6:1);x.price=x.fair*Math.exp(x.hope);x.slumpUntil=g.state.time+yearSecondsOf(g.state)*E.slump*(x.tight?.6:1);x.crashes=Math.min(99,(x.crashes??0)+1);if(items&&lost)items.coins-=lost;
 const text=from===undefined?`Everybody sells: the shares of ${t.name} are worth little now`:`The crash at ${g.tribe(from).name} pulls down the shares of ${t.name}`;tell(g,team,text,capital(g,team));if(team===0||societyRelation(g,0,team).known)g.banner(text+(team===0&&lost?`. ${lost} coins are gone`:''),7);
 if(from===undefined)for(const o of g.state.tribes){const y=o.id!==team&&o.alive?sharesOf(g,o.id):undefined;if(!y||y.slumpUntil&&y.slumpUntil>g.state.time||g.isFoe(team,o.id)||!societyRelation(g,team,o.id).known)continue;y.hope-=E.spread*(y.tight?.4:1);if(y.hope+E.spread>E.high*.8)crash(g,o.id,team);}
}
registerPace('exchange:hope',(g,team)=>{const x=sharesOf(g,team);if(!x)return 1;return slumping(g,team)?1-E.bust*(x.tight?.5:1):1+E.boom*Math.max(0,Math.min(1,x.hope))*(x.tight?.45:1);});
registerEraPart({id:'exchange',
 review(g,team,years){
  const w=waysOf(g,team);if(!has(g,team,'exchange')){if(w?.exchange)delete w.exchange;return;}const fair=earnings(g,team),x:ExchangeRecord=ensureWays(g,team).exchange??={price:fair,fair,hope:0,past:[]},s=g.state.seed|0,now=Math.floor(g.state.time),was=x.price;
  if(onItsOwn(g,team)&&!x.chosen){const p=rulerOf(g,team)?.ruler?.traits.prudence??50;x.tight=(x.crashes??0)*18+p>=78;}
  const grown=Math.log(fair/Math.max(1,x.fair));x.fair=fair;const tame=x.tight?E.tame:1,news=(draw(s,team,now,81)-.47)*E.news*Math.sqrt(years);
  if(slumping(g,team))x.hope+=(0-x.hope)*Math.min(1,years*.6);else x.hope+=(grown*2+news+(x.rise??0)*E.feed*years)*tame-x.hope*E.cool*years*(x.tight?2:1);
  x.hope=Math.max(-1,Math.min(1.4,x.hope));x.price=x.fair*Math.exp(x.hope);x.rise=Math.max(-.6,Math.min(.6,(x.rise??0)*.7+Math.log(x.price/Math.max(1,was))/Math.max(.02,years)*.3));
  if(!x.past.length||g.state.time-(x.seenAt??-1e9)>=60){x.seenAt=g.state.time;x.past.push(Math.round(x.price/Math.max(1,x.fair)*100));if(x.past.length>12)x.past.shift();}
  if(!slumping(g,team)&&x.hope>E.high&&draw(s,team,now,83)<(x.hope-E.high)*10*E.odds*years*(x.tight?.4:1))crash(g,team);
 },
 mood(g,team){const x=sharesOf(g,team);if(!x)return null;if(slumping(g,team))return{calm:x.tight?-3:-7,why:'Savings are gone and shops stand idle'};return x.hope>.3?{calm:2,why:'Everybody is getting rich'}:null;},
 card(g,b){
  if(b.type!=='exchange')return null;const x=sharesOf(g,b.team);if(!x)return null;const k=Math.round(x.price/Math.max(1,x.fair)*100),bars='▁▂▃▄▅▆▇█',hi=Math.max(150,...x.past);
  return{title:'Shares',lines:[`${k}% of what they earn. ${x.past.map(p=>bars[Math.max(0,Math.min(7,Math.floor(p/hi*7.99)))]).join('')}`,slumping(g,b.team)?'Hard times: savings are gone and shops stand idle.':x.hope>E.high?'Everybody buys. It cannot last.':x.hope>.2?'Prices climb, and workshops with them.':x.hope<-.2?'Nobody wants to buy.':'A quiet market.',...(x.crashes?[`${x.crashes} ${x.crashes===1?'crash':'crashes'} so far.`]:[])],
   choices:[{id:'exchange:open',label:'Let them trade',on:!x.tight},{id:'exchange:tight',label:'Watch the banks',on:!!x.tight}]};
 },
 choose(g,team,_b,k){const x=sharesOf(g,team);if(!x||k!=='open'&&k!=='tight')return null;x.tight=k==='tight';x.chosen=true;return x.tight?'Smaller booms, smaller crashes.':'Anybody may borrow to buy. Bigger booms, and bigger crashes.';}
});
