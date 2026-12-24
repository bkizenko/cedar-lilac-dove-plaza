/** The few words the player reads. Read only. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {SPECIALITY_LABELS,type SpecialityId} from '../settlements/speciality';
import {FINE_WORTH,purse,landOf} from './runtime';
import {wealthOf,wealthTeam,type FineCloth,type House} from './state';
import {WEALTH} from './rules';
export const FINE_NAME:Record<FineCloth,string>={blueCloth:'dyed blue',purpleCloth:'purple',broadcloth:'fast red'};
const some=(n:number,one:string,many=one+'s')=>n>0?`${n} ${n===1?one:many}`:'';
const fields=(n:number)=>n<.05?'':n<.3?'a strip of land':n<.75?'half a field':n<1.25?'a field':`${Math.round(n)} fields`;
export function holdings(h:House):string{return [fields(landOf(h)),some(h.herd,'animal'),h.grain>=1?`${Math.floor(h.grain)} food put by`:'',some(Math.floor(h.coin),'coin'),h.owes&&h.owes.n>=1?`owes ${Math.ceil(h.owes.n)} food`:''].filter(Boolean).join(', ');}
export function familyLine(g:Game,u:Unit):string|null{
 const w=wealthOf(g.state),h=u.house===undefined?undefined:w?.houses.find(x=>x.id===u.house&&x.team===u.team);if(!w||!h)return null;
 const apart=(wealthTeam(g.state,u.team)?.keep??0)>=WEALTH.least,has=holdings(h),to=h.owes&&w.houses.find(x=>x.id===h.owes!.to);
 return `House of ${h.name} · ${apart?has?has+(to&&h.owes!.n>=1?` to the house of ${to.name}`:''):'nothing of its own':'shares all with the village'}${u.fine?` · wears ${FINE_NAME[u.fine.cloth]}`:''}`;
}
export function homeLine(g:Game,b:Building):string|null{
 const w=wealthOf(g.state);if(!w)return null;const ids=new Set<number>();for(const u of g.state.units)if(u.team===b.team&&u.hp>0&&u.homeDwelling?.building===b.id&&u.house!==undefined)ids.add(u.house);
 if(!ids.size||(wealthTeam(g.state,b.team)?.keep??0)<WEALTH.least)return null;
 const rich=w.houses.filter(h=>ids.has(h.id)).sort((x,y)=>purse(y)+landOf(y)*100-purse(x)-landOf(x)*100)[0];if(!rich)return null;const has=holdings(rich);return `House of ${rich.name}${has?' · '+has:''}`;
}
export function townLine(g:Game,hall:number):string|null{const t=wealthOf(g.state)?.towns[String(hall)];return t&&t.grown>=.2?`Known for: ${(SPECIALITY_LABELS[t.family as SpecialityId]??t.family).toLowerCase()}`:null;}
export type CustomModel={custom:'auto'|'common'|'families';line:string;top:string[];debtors:number;news?:string};
/** For the Government card. */
export function customModel(g:Game,team=0):CustomModel|null{
 const w=wealthOf(g.state);if(!w)return null;const t=wealthTeam(g.state,team),houses=w.houses.filter(h=>h.team===team),apart=(t?.keep??0)>=WEALTH.least;
 const line=!apart?'All is held in common.':t!.keep<.35?'Most is shared; families begin to keep their own.':t!.gini<.35?'Families keep their own and stand much alike.':t!.gini<.55?'Some houses are richer than others.':'A few houses hold most.';
 const top=apart?[...houses].sort((a,b)=>purse(b)+landOf(b)*100+b.herd*20-purse(a)-landOf(a)*100-a.herd*20).slice(0,3).map(h=>`House of ${h.name}: ${holdings(h)||'little'}`):[];
 return {custom:t?.custom??'auto',line,top,debtors:houses.filter(h=>h.owes&&h.owes.n>=1).length,...(t?.news&&g.state.time-(t.newsAt??0)<1800?{news:t.news}:{})};
}
export {FINE_WORTH};
