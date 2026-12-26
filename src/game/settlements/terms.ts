/** How far a town feels bound to its capital, worked out from what really passes between them. One rule for every people. docs/DESIGN-ALLEGIANCE.md
 *
 *  Allegiance is one share, 0 to 1 (shown as 0 to 100): how much of the town's own life speaks for staying.
 *  It begins as belonging (who lives there and for how long, worn by years far from the capital's hearing), rises with what the others give (meals, goods, spears
 *  when there is danger), and falls with what is taken, with wrongs remembered, and with the wish to rule itself once it could live alone.
 *  This file is the reckoning only; bonds.ts measures the world. A town steps one warned stage at a time (PLAYER_STAGE_RULES). */
import type {Stage} from '../breakaways';
import {clamp01} from '../rulerCore';
import {isTracked,CHARTER_DEFS} from './charters';
import {TERM_IDS,type Charter,type TermId,type TermValue,type WrongId} from './schema';

export const BOND={/** seconds on foot at which the capital is heard half as well */hearing:150,/** years in which far settlers become a people of their own by half */apart:4,/** years in which strangers become the capital's people by half */join:4,
 /** what a whole year's meals from the others are worth to a town, what giving away a year's livelihood costs it, and what a sure rescue is worth where danger is sure */bread:.4,dues:.5,shield:.5,
 /** how much a town that could live alone minds being ruled from afar; a town that rules itself minds a third as much */freedom:.3,ownRule:1/3,/** a good governor from the capital, a grasping one */good:.15,grasp:.35,
 /** years in which a wrong is half forgotten */forget:3} as const;

/** One town as measured (bonds.ts), or imagined (project.ts). Shares 0..1 unless noted. */
export type HallView={charter:Charter;residents:number;/** seconds on foot to the capital, by the road there is */walk:number;/** years since it was founded, or since it came to this people */years:number;
 /** share of residents who are of the capital's own people; the rest came or were taken */own:number;
 /** last year's meals that came from the others, as a share of its need */fed:number;/** what went out in the last year (food, goods, dues), as a share of its livelihood */given:number;
 /** danger near it, and how much of the help it would need could come from the others */threat:number;help:number;
 /** wrongs remembered, 0 none, 1 grave, and the last of them */wrongs:number;wrong?:WrongId;/** how well it could live alone: hands, own bread, own spears */alone:number;/** its own bread as a share of need */bread:number;
 governor:{quality:number;/** 0..100 */ambition:number}|null};
/** The towns the capital must hear, against those it can (capacity.ts). */
export type RealmContext={load:number;capacity:number};
export type TermRow={id:TermId;kind:'pull'|'hold';/** hundredths of the whole */value:number;cause:string;lever:string};
export type TermDef={id:TermId;label:string;lever:string};
export const TERM_DEFS:Record<TermId,TermDef>={
 kin:{id:'kin',label:'One people',lever:'a road, a governor, or fewer towns to look after'},
 bread:{id:'bread',label:'Fed by the others',lever:'send food'},
 shield:{id:'shield',label:'Defended together',lever:'send guards'},
 governor:{id:'governor',label:'Its governor',lever:'appoint a better one'},
 dues:{id:'dues',label:'What is taken',lever:'lighter dues, or send something back'},
 wrongs:{id:'wrongs',label:'Wrongs',lever:'make good; years heal'},
 freedom:{id:'freedom',label:'Could stand alone',lever:'let it choose its own leader'},
};
export const WRONG_TEXT:Record<WrongId,string>={hunger:'it starved while others ate',raid:'raided, and nobody came',men:'its men were called away',force:'brought to heel by force',taken:'taken in war',unheard:'it asked and was not heard'};

const far=(s:number)=>s<90?'near the capital':`${Math.round(s/60)} min on foot from the capital`,pct=(x:number)=>`${Math.round(100*x)}%`;
/** How well the capital hears a town: worse with every minute on the road, and with every town more than it has people to look after. */
export const hearing=(walk:number,ctx:RealmContext)=>1/(1+Math.max(0,walk)/BOND.hearing)*Math.min(1,ctx.capacity/Math.max(1e-9,ctx.load));
export function computeTerms(v:HallView,ctx:RealmContext):TermRow[]{
 const B=BOND,near=hearing(v.walk,ctx),apart=v.years/(v.years+B.apart)*(1-near),stranger=(1-clamp01(v.own))*B.join/(B.join+v.years);
 const kin=(1-stranger)*(1-apart),ambition=v.governor?clamp01(v.governor.ambition/100):0,selfRule=v.charter==='town'?B.ownRule:1;
 const raw:Record<TermId,[number,string]>={
  kin:[kin,stranger>.25?`${pct(1-v.own)} of its people are not the capital's; ${far(v.walk)}`:`${far(v.walk)}, ${Math.round(v.years)} years`],
  bread:[B.bread*clamp01(v.fed),v.fed>.05?`${pct(clamp01(v.fed))} of its meals came from the others`:'it eats its own bread'],
  shield:[B.shield*clamp01(v.threat)*clamp01(v.help),v.threat>.05?v.help>.3?'danger near, and help can come':'danger near, and little help could come':'no danger near'],
  governor:[v.governor?B.good*clamp01(v.governor.quality)*(1-ambition)-B.grasp*ambition*clamp01(v.alone):0,v.governor?ambition>.4?'the governor wants the town for himself':'a governor it can speak to':'nobody from the capital sits here'],
  dues:[-B.dues*clamp01(v.given),v.given>.03?`${pct(clamp01(v.given))} of a year's livelihood went out`:'little is taken'],
  wrongs:[-Math.max(0,v.wrongs),v.wrongs>.02&&v.wrong?WRONG_TEXT[v.wrong]:'nothing held against you'],
  freedom:[-B.freedom*clamp01(v.alone)*(1-near)*v.years/(v.years+B.apart)*selfRule,v.alone>.5?selfRule<1?'it could live alone, and rules itself':'it could live alone, and is ruled from afar':'it could not live alone'],
 };
 return TERM_IDS.map(id=>{const value=Math.round(raw[id][0]*1000)/10||0;return{id,kind:value<0?'pull' as const:'hold' as const,value,cause:raw[id][1],lever:TERM_DEFS[id].lever};});
}
export type HallEvaluation={tracked:boolean;terms:TermRow[];sum:number;allegiance:number;pressure:number;top:TermRow[]};
/** The largest causes by size. */
export const topTerms=(terms:readonly TermRow[],n=3):TermRow[]=>terms.filter(t=>t.value!==0).sort((a,b)=>Math.abs(b.value)-Math.abs(a.value)||TERM_IDS.indexOf(a.id)-TERM_IDS.indexOf(b.id)).slice(0,n);
export const allegianceOf=(sum:number):number=>Math.round(Math.max(0,Math.min(100,sum))*10)/10;
export const pressureFromAllegiance=(a:number):number=>1-a/100;
/** Grumbling is not leaving. Only nothing left to stay for can become a break, and only after it has lasted. */
export const PLAYER_STAGE_RULES={restive:45,autonomous:20,breakaway:0,recovery:10,zeroSeconds:300} as const;
export function stageFor(cur:Stage,allegiance:number):Stage{
 const R=PLAYER_STAGE_RULES;
 switch(cur){
  case 'loyal':return allegiance<=R.restive?'restive':'loyal';
  case 'restive':return allegiance<=R.autonomous?'autonomous':allegiance>R.restive+R.recovery?'loyal':'restive';
  case 'autonomous':return allegiance<=0?'breakaway':allegiance>R.autonomous+R.recovery?'restive':'autonomous';
  case 'breakaway':return allegiance>0?'autonomous':'breakaway';
 }
}
/** A town leaves only when nothing speaks for staying any more, that has lasted, and it could live by itself. */
export const independenceReady=(v:HallView,zeroFor:number):boolean=>zeroFor>=PLAYER_STAGE_RULES.zeroSeconds&&v.residents>=4&&v.alone>=.4;

/** An untracked place (daughter city; outpost under 6 residents) has no politics. */
export function evaluateHall(v:HallView,ctx:RealmContext):HallEvaluation{
 if(!isTracked(v.charter,v.residents))return{tracked:false,terms:[],sum:0,allegiance:100,pressure:0,top:[]};
 const terms=computeTerms(v,ctx),sum=Math.round(terms.reduce((t,x)=>t+x.value,0)*10)/10,allegiance=allegianceOf(sum);
 return{tracked:true,terms,sum,allegiance,pressure:pressureFromAllegiance(allegiance),top:topTerms(terms)};
}
export const toTermValues=(terms:readonly TermRow[]):TermValue[]=>terms.map(t=>({id:t.id,value:t.value}));
export const charterName=(c:Charter)=>CHARTER_DEFS[c].label;
