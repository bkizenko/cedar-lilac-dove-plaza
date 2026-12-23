/** Pursuits, pure core: a leader wants something, sees what stands in the way, weighs the real ways round it, commits to one, and changes course when it is not working.
 * One reasoning for every good. Copper, iron and stone differ only in the facts handed in, so a new good needs no new rule here.
 *  WANT  what the leader's road to the top needs most and does not have.
 *  WAYS  each way is priced alike: worth of the good x believed odds, less for the wait, less effort, coloured by who the leader is.
 *  LOOK BACK  every way carries a date by which it should have shown something. If it has not, it is a setback with a named cause, and that way is trusted less.
 * No Game import, no Math.random, no clock. Nothing here creates goods or knowledge. */
import {clamp01} from '../rulerCore';
import type {Self} from './regard';
import type {Road} from './core';

export const GOODS=['copper','iron','stone'] as const;
export type Good=typeof GOODS[number];
export const WAYS=['dig','bridge','search','poach','trade','court','take','forgo'] as const;
export type Way=typeof WAYS[number];
export const PURSUIT_RULES={/** reviews of a pursuit under way, seconds */reviewSeconds:10,/** what a war costs whoever starts it, whatever the prize: small wants are not worth one */warPrice:.2,heat:.02,heatDull:.07,holdBonus:.14,/** years a good is left alone after a people decides to do without */forgoYears:3,triedMax:10,
 /** years each way is given to show its first result, and again after each result */patience:{dig:.7,bridge:1,search:1,poach:.7,trade:.8,court:1.2,take:2.2,forgo:3} as Record<Way,number>} as const;
/** `value` 0..1: how much this leader's plans depend on it. */
export type Want={good:Good;amount:number;value:number;use:string};
export type Holdings={age:number;copper:number;iron:number;stone:number;forge:boolean;tools:boolean};
/** What the road to the top is short of. Worth follows use: a forge and blades for the warlike, tools and the next age for makers, wares for traders, walls and halls for builders. */
export function wantsOf(road:Road,h:Holdings):Want[]{
 const out:Want[]=[],add=(good:Good,amount:number,value:number,use:string)=>{if(h[good]<amount*.6)out.push({good,amount,value:clamp01(value),use});};
 const c={arms:.85,craft:.8,trade:.65,renown:.45,people:.4}[road];
 if(h.age>=1)add('copper',h.forge?30:20,c+.1,h.forge?(road==='arms'?'blades for the fighters':'the step into the Iron Age'):'a forge');
 else if(!h.tools)add('copper',12,c,road==='arms'?'metal in the hand before anyone else':road==='trade'?'a ware every neighbour will want':'the first metal tools');
 if(h.age>=2)add('iron',24,c,road==='arms'?'iron blades':'iron tools');
 add('stone',h.age>=1?60:32,road==='renown'?.6:.42,h.age>=1?'walls and halls':'the hearths and halls of a settled town');
 return out.sort((a,b)=>b.value-a.value||GOODS.indexOf(a.good)-GOODS.indexOf(b.good));
}
/** One way as the facts present it. `odds` is belief, never truth; `years` until it pays; `effort` 0..1 of what the people can spare. `blocked` names why it cannot even be tried. */
export type Option={way:Way;odds:number;years:number;effort:number;target?:number;site?:{x:number;z:number};why:string;blocked?:string;/** 0..1 how much the target would resent it, and how far we trust them */resent?:number;trust?:number;allied?:boolean};
export type Scored=Option&{value:number};
export type Tried={good:Good;way:Way;target?:number;at:number;why:string};
/** What a leader would feel about a way, apart from whether it works. This is where two rulers with the same facts part company. */
export function taste(o:Option,s:Self):number{
 const bond=(o.allied?1:0)+clamp01(o.trust??0);
 switch(o.way){
  case 'take':return .45*s.lust+.2*s.pride+.25*(s.boldness-.5)-s.honour*(.15+.5*bond)-.3*s.weary;
  case 'poach':return .2*s.cunning+.15*(s.boldness-.5)-s.honour*(.2+.3*bond)-.25*(o.resent??0)*(1-s.boldness);
  case 'trade':return .4*(s.greed-.4)+.1*s.honour-.15*s.lust;
  case 'court':return .15*s.honour+.15*s.cunning-.25*s.pride-.2*s.lust;
  case 'search':return .1*(s.boldness-.5);
  case 'forgo':return .1*(1-s.boldness)-.25*s.pride*.5;
  default:return .05;
 }
}
export function scoreWays(w:Want,options:readonly Option[],s:Self,lessons:Partial<Record<Way,number>>,tried:readonly Tried[],now:number,year:number):Scored[]{
 const patience=.72+.2*clamp01(s.years/3); // how much a year's wait costs: a short-sighted leader discounts hard
 return options.map(o=>{
  if(o.blocked)return{...o,value:-1};
  // what failed lately is remembered: the same way with the same people is worth less until memory fades
  const burned=tried.filter(t=>t.good===w.good&&t.way===o.way&&t.target===o.target).reduce((n,t)=>n+Math.pow(.6,(now-t.at)/year),0);
  const base=o.way==='forgo'?.1:w.value*clamp01(o.odds)*Math.pow(patience,o.years)-.35*clamp01(o.effort)-(o.way==='take'?PURSUIT_RULES.warPrice:0);
  return{...o,value:Math.round((base+w.value*.6*taste(o,s)+.15*(lessons[o.way]??0)-.28*Math.min(2,burned))*1000)/1000};
 }).sort((a,b)=>b.value-a.value||WAYS.indexOf(a.way)-WAYS.indexOf(b.way));
}
/** Pick a way: the better it looks the likelier, and the better the judge the surer. Undefined when nothing can be tried. */
export function chooseWay(rows:readonly Scored[],s:Self,rng:()=>number):Scored|undefined{
 const open=rows.filter(r=>!r.blocked);if(!open.length)return undefined;
 const heat=PURSUIT_RULES.heat+PURSUIT_RULES.heatDull*(1-clamp01(s.ability)),w=open.map(r=>Math.exp((r.value-open[0].value)/heat));
 let roll=rng()*w.reduce((a,x)=>a+x,0);for(let i=0;i<open.length;i++){roll-=w[i];if(roll<=0)return open[i];}
 return open[0];
}
export const WAY_WORDS:Record<Way,(good:string,who:string)=>string>={
 dig:g=>`dig ${g} on open ground`,bridge:g=>`bridge the water that lies before the ${g}`,search:g=>`send people to look for ${g}`,poach:(g,w)=>`dig ${g} on ${w} ground without asking`,
 trade:(g,w)=>`buy ${g} from ${w}`,court:(g,w)=>`win over ${w}, who hold the ${g}`,take:(g,w)=>`take the ${g} from ${w}`,forgo:g=>`do without ${g}`};
