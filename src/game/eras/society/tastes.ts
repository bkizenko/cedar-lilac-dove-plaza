/** WHAT PEOPLE GET A TASTE FOR. A crop that grows in one land only is wanted in all the others: whoever has tasted it wants it again, more every year. That draws traders over the sea and makes the land where it grows
 *  worth holding. Opium and tobacco take hold hardest, make people ill, and are missed the most. A people may forbid either. The same for the player and every other people. */
import type {Game} from '../../sim';
import {yearSecondsOf} from '../../calendarPacing';
import {registerRecipeIssue} from '../../extensions';
import {rulerOf} from '../../rulersRuntime';
import {isDependent} from '../../settlement';
import {markFatal} from '../../losses';
import {registerPlace} from '../seams';
import {nearHome,provinceOf} from '../renaissance/land';
import {ensureWays,waysOf} from '../shared/state';
import {capital,draw,has,onItsOwn,registerEraPart,tell} from '../shared/core';
import {CROPS,CROP_ITEMS,CROP_ITEM_NAMES,GROW_OF,isCropItem,type CropItem} from './crops';
export const TASTES={/** metres: one stretch of country has one rich crop */country:260,/** of ten countries where something would grow, so many have it */some:.72,/** first years: a people that has never tasted it takes so little */curious:.18,/** a habit is lost in so many years without */forget:2.5,/** persons who fall ill in a year for each hundred who are used to it */ill:3,/** of those, how many die */dies:.12,banned:-4,rebel:.4} as const;
const T=TASTES;
const hash=(a:number,b:number,c:number)=>{let h=Math.imul(a^0x3c6ef372,0x85ebca6b)^Math.imul(b+0x1b873593,0xc2b2ae35)^Math.imul(c+0x7f4a7c15,0x27d4eb2f);h=Math.imul(h^(h>>>15),0x2c1b3c6d);return((h^(h>>>13))>>>0)/4294967296;};
/** The rich crop of this spot, if it has one: the climate allows it and the soil of this stretch of country happens to be right. */
export function cropAt(g:Pick<Game,'world'|'state'>,x:number,z:number):CropItem|null{
 const land=provinceOf(g,x,z);if(!land||g.state.away)return null;const i=Math.floor(x/T.country+1e3),j=Math.floor(z/T.country+1e3),s=g.state.seed|0,fit=CROP_ITEMS.filter(k=>CROPS[k].lands.includes(land));
 return !fit.length||hash(s,i*7919+j,1)>T.some?null:fit[Math.floor(hash(s,i*7919+j,2)*fit.length)];
}
const known=(g:Game,team:number,k:CropItem)=>g.tribe(team).age>=CROPS[k].age;
const spot=(g:Game,team:number)=>nearHome(g,team,(x,z)=>{const k=cropAt(g,x,z);return!!k&&known(g,team,k);});
const homes=new WeakMap<Game,Map<number,{at:number;age:number;crop:CropItem|null}>>();
/** What a people can grow round its halls: what its plantation stands on, else what lies in reach. Looked up now and then. */
export function nativeCrop(g:Game,team:number):CropItem|null{
 const b=g.state.buildings.find(b=>b.team===team&&b.type==='plantation'&&b.hp>0);if(b){const k=cropAt(g,b.x,b.z);return k&&known(g,team,k)?k:null;}
 let m=homes.get(g);if(!m)homes.set(g,m=new Map());const age=g.tribe(team).age,hit=m.get(team);if(hit&&hit.age===age&&g.state.time-hit.at<300&&g.state.time>=hit.at)return hit.crop;
 const p=spot(g,team),crop=p?cropAt(g,p.x,p.z):null;m.set(team,{at:g.state.time,age,crop});return crop;
}
registerPlace('plantation',(g,x,z)=>cropAt(g,x,z)?null:'No rich crop grows in this soil. Try another stretch of country',(g,team)=>spot(g,team));
for(const k of CROP_ITEMS)registerRecipeIssue(GROW_OF[k],(g,team)=>nativeCrop(g,team)===k?waysOf(g,team)?.tastes?.ban?.[k]?`${CROP_ITEM_NAMES[k]} is forbidden here`:null:`${CROP_ITEM_NAMES[k].replace(/^./,c=>c.toUpperCase())} does not grow in this land`);
export const habitOf=(g:Game,team:number,k:CropItem)=>waysOf(g,team)?.tastes?.habit[k]??0;
export const bannedCrop=(g:Game,team:number,k:string)=>waysOf(g,team)?.tastes?.ban?.[k]===true;
/** May this people buy and use it: old enough to have met it, and not forbidden. */
export const cropKnown=(g:Game,team:number,k:string)=>isCropItem(k)&&g.tribe(team).age>=Math.max(1,CROPS[k].age-1)&&!bannedCrop(g,team,k);
const yearly=(g:Game,team:number,k:CropItem)=>g.popNow(team)*CROPS[k].year*(T.curious+(1-T.curious)*habitOf(g,team,k));
/** What they would like to have in store: a year's use. */
export const cropWant=(g:Game,team:number,k:CropItem)=>cropKnown(g,team,k)&&g.popNow(team)>=10?Math.max(1,Math.ceil(yearly(g,team,k))):0;
const store=(g:Game,team:number)=>(g.tribe(team).items??={}) as Record<string,number>;
registerEraPart({id:'tastes',
 review(g,team,years){
  const it=store(g,team),had=waysOf(g,team)?.tastes;if(!had&&!CROP_ITEMS.some(k=>(it[k]??0)>0))return;const t=ensureWays(g,team).tastes??={habit:{},lack:{}};
  for(const k of CROP_ITEMS){
   const C=CROPS[k],h=t.habit[k]??0,use=t.ban?.[k]?0:yearly(g,team,k)*years,got=Math.min(it[k]??0,use);if(got>0)it[k]=(it[k]??0)-got;const share=use>0?got/use:0;
   if(share>.5){t.habit[k]=Math.min(1,h+C.hooks*years*(1.1-h)*.5);delete t.lack[k];}
   else if(h>0){t.lack[k]=(t.lack[k]??0)+years;const left=h-years/T.forget;if(left<=.02){delete t.habit[k];delete t.lack[k];}else t.habit[k]=left;}
   if(C.harm&&share>.5&&h>.3){const n=g.popNow(team)*h*C.harm*T.ill/100*years;if(draw(g.state.seed|0,team,Math.floor(g.state.time),k.length*7+k.charCodeAt(0))<n){const l=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)),u=l[Math.floor(draw(g.state.time,team,k.charCodeAt(1))*l.length)];
     if(u){if(draw(u.id,Math.floor(g.state.time),3)<T.dies*C.harm){u.hp=0;markFatal(u,'illness');tell(g,team,`${u.name||'Somebody'} died of ${CROP_ITEM_NAMES[k]}`,u);}else u.sickUntil=Math.max(u.sickUntil??0,g.state.time+yearSecondsOf(g.state)*.12);}}}
  }
  // A people that sees what opium does may forbid it: sooner under a careful ruler, and in late ages.
  if(onItsOwn(g,team)&&!t.chosen&&!t.ban?.opium&&(t.habit.opium??0)>.45&&nativeCrop(g,team)!=='opium'){const p=rulerOf(g,team)?.ruler?.traits?.prudence??50;if(p+g.tribe(team).age*5>=70&&draw(g.state.seed|0,team,Math.floor(g.state.time/20),61)<years*.6)forbid(g,team,'opium',true);}
 },
 mood(g,team){
  const t=waysOf(g,team)?.tastes;if(!t)return null;let calm=0,why='',most=0;const say=(n:number,s:string)=>{calm+=n;if(Math.abs(n)>most){most=Math.abs(n);why=s;}};
  for(const k of CROP_ITEMS){const h=t.habit[k]??0;if(h<.15)continue;if(t.ban?.[k])say(-(CROPS[k].miss*.6+2)*h,`${CROP_ITEM_NAMES[k].replace(/^./,c=>c.toUpperCase())} is forbidden, and sold in the dark`);else if((t.lack[k]??0)>0)say(-CROPS[k].miss*h,CROPS[k].lack);else say(CROPS[k].calm*h,CROPS[k].why);}
  calm=Math.max(-14,Math.min(10,Math.round(calm)));return calm?{calm,why}:null;
 },
 card(g,b){
  if(b.type!=='market'&&b.type!=='townhall'||b.type==='townhall'&&has(g,b.team,'market'))return null;const t=waysOf(g,b.team)?.tastes,own=nativeCrop(g,b.team),used=t?CROP_ITEMS.filter(k=>(t.habit[k]??0)>=.1):[];if(!own&&!used.length)return null;
  const lines=[...(own?[`${CROP_ITEM_NAMES[own].replace(/^./,c=>c.toUpperCase())} grow${own==='spices'?'':'s'} in our land.`]:[]),...used.map(k=>`${CROP_ITEM_NAMES[k].replace(/^./,c=>c.toUpperCase())}: ${Math.round((t!.habit[k]??0)*100)}% are used to it, ${Math.floor(store(g,b.team)[k]??0)} in store.`)];
  return{title:'Tastes',lines,choices:(['opium','tobacco'] as const).filter(k=>g.tribe(b.team).age>=CROPS[k].age-1&&((t?.habit[k]??0)>0||own===k||t?.ban?.[k])).map(k=>({id:'tastes:'+k,label:t?.ban?.[k]?`Allow ${k}`:`Forbid ${k}`,on:!!t?.ban?.[k]}))};
 },
 choose(g,team,_b,k){if(k!=='opium'&&k!=='tobacco')return null;const on=!bannedCrop(g,team,k);forbid(g,team,k,on);waysOf(g,team)!.tastes!.chosen=true;return on?`${k==='opium'?'Opium':'Tobacco'} is forbidden. Those who want it will be angry for a while.`:`${k==='opium'?'Opium':'Tobacco'} may be sold again.`;}
});
export function forbid(g:Game,team:number,k:CropItem,on:boolean){const t=ensureWays(g,team).tastes??={habit:{},lack:{}};if(on){(t.ban??={})[k]=true;tell(g,team,`${g.tribe(team).name} forbid ${CROP_ITEM_NAMES[k]}`,capital(g,team));}else if(t.ban){delete t.ban[k];if(!Object.keys(t.ban).length)delete t.ban;}}
