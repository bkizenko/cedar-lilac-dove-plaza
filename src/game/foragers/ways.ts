/** What a people lives on, measured from the food it really brought in. The names of the old periods follow from it; no building and no clock gives them. */
import type {Game} from '../sim';
import {FOOD_PER_PERSON_SECOND,isDependent} from '../settlement';
import {yearSecondsOf} from '../calendarPacing';
import {peopleWay} from './state';

export const WAYS={/** share of the wild food that makes a source count */source:.12,/** kept food, as a share of a year's eating */kept:.1,/** a people lives broadly once this much of its year came from the wild */live:.3,/** share of all food from fields and herds that makes farmers */farmed:.25} as const;
export type Way={plants:number;fish:number;game:number;field:number;herd:number;kept:number;/** a year's eating for everyone here */need:number;sources:number;broad:boolean;farming:boolean};
/** A year's food for the people of a team. */
export function yearNeed(g:Game,team:number){let n=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner)n+=isDependent(g,u)?.5:1;return n*FOOD_PER_PERSON_SECOND*yearSecondsOf(g.state);}
export function wayOf(g:Game,team:number):Way|null{
 const p=peopleWay(g,team);if(!p)return null;const sum=(k:'plants'|'fish'|'game'|'field'|'herd'|'kept')=>p.now[k]+(p.last?.[k]??0);
 const plants=sum('plants'),fish=sum('fish'),game=sum('game'),field=sum('field'),herd=sum('herd'),kept=sum('kept'),need=Math.max(1,yearNeed(g,team)),wild=plants+fish+game,all=wild+field+herd;
 const sources=[plants,fish,game].filter(n=>n>0&&n>=WAYS.source*wild).length;
 return{plants,fish,game,field,herd,kept,need,sources,broad:wild>=WAYS.live*need&&sources>=2&&kept>=WAYS.kept*need,farming:field+herd>=WAYS.farmed*all&&field+herd>=WAYS.source*need};
}
/** What still separates a people from the next way of living, in a few words. */
export function wayNext(g:Game,team:number,stage:number):string{
 const w=wayOf(g,team);if(!w)return '';
 if(stage===0){
  if(w.sources<2)return w.fish<=0?'Live from more than one food: fish, hunt and gather':w.game<=0?'Live from more than one food: hunt as well':'Live from more than one food: gather plants as well';
  if(w.kept<WAYS.kept*w.need)return 'Dry or smoke food to keep for winter';
  return 'Bring in more wild food than this';
 }
 return stage===1?'Living well from the wild. Fields or herds would change how you live':'Smelt copper in a kiln';
}
