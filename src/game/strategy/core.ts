/** Grand strategy, pure core. Every ruler wants to be foremost; they differ in HOW, in how far ahead they look, and in how well they judge.
 *  AMBITION  the ruler's own ambitions lean toward one of five roads to the top.
 *  STRATEGY  a road is chosen by leaning x measured opening x what this people has learned, and kept for years.
 *  PLAN      the road is a chain of steps; the first unmet step is what the society works on now.
 *  LEARNING  each game year is judged: a road that did not pay is trusted less, a hungry year widens the food margin for the next.
 * No Game import, no Math.random, no clock. Nothing here creates goods, people or knowledge: it only decides what to prepare for. */
import {clamp01,hash32,makeRng} from '../rulerCore';
import type {Ambition} from '../rulerGenome';
import type {Kind} from '../societyDecisions';

export const ROADS=['arms','trade','craft','people','renown'] as const;
export type Road=typeof ROADS[number];
export const ROAD_AIM:Record<Road,string>={arms:'bend the neighbours by force',trade:'make the neighbours need our goods',craft:'master what no neighbour can make',people:'outnumber every neighbour',renown:'raise works no neighbour can match'};
export const STRATEGY_RULES={version:1,/** years a road is held before it may be left for a merely better one */holdYears:3,/** learned trust at which a road is given up early */giveUp:-.45,switchMargin:.12,incumbent:.1,
 /** seconds of food at the year's low that count as hungry / as plenty */hungrySeconds:300,plentySeconds:900,leanMax:.6,leanStart:.15,learnRate:.45} as const;

const LEAN:Record<Ambition,Partial<Record<Road,number>>>={conquest:{arms:1},glory:{arms:.6,renown:.5},dynasty:{people:.9,renown:.2},faith:{renown:.9,people:.2},wealth:{trade:1},legacyBuilding:{renown:1},security:{people:.5,arms:.4},reform:{craft:.7,trade:.3},knowledge:{craft:1}};
/** How well this society plans. All 0..1 except years. */
export type Leader={ability:number;boldness:number;patience:number;cunning:number;ambitions:readonly Ambition[];id:string};
/** Years ahead a leader prepares for: a poor planner barely sees next year, a great patient one about three. */
export const foresightYears=(l:Leader)=>.5+1.5*clamp01(l.ability)+1*clamp01(l.patience);
export type StrategyFacts={pop:number;adults:number;foodSeconds:number;age:number;armed:number;halls:number;subjects:number;workplaces:number;methods:number;trade:number;works:number;partners:number;/** 0..1 best known neighbour worth taking, net of its defences */prize:number;threat:number;openLand:number;stone:number};

export function openings(f:StrategyFacts):Record<Road,number>{
 const fed=clamp01(f.foodSeconds/900);
 return{arms:clamp01(.75*f.prize+.25*clamp01(f.armed/8)),trade:clamp01(.3*clamp01(f.partners/2)+.4*f.trade+.3*fed)*(f.partners?1:.35),craft:clamp01(.35+.3*clamp01(f.workplaces/8)+.35*f.methods),
  people:clamp01(.35+.35*f.openLand+.3*fed),renown:clamp01(.2+.3*clamp01(f.pop/30)+.25*clamp01(f.stone/150)+.25*f.works)};
}
export function leaning(l:Leader):Record<Road,number>{
 const out={arms:.15,trade:.15,craft:.15,people:.2,renown:.1} as Record<Road,number>;
 l.ambitions.forEach((a,i)=>{for(const [r,v] of Object.entries(LEAN[a]??{}))out[r as Road]+=v!*(i===0?.6:.35);});
 out.arms+=.25*(l.boldness-.5);out.trade+=.2*(l.cunning-.5);
 for(const r of ROADS)out[r]=clamp01(out[r]);return out;
}
export type RoadScore={road:Road;score:number};
/** A poor judge misreads the openings (seeded per year); a good one sees them as they are. */
export function scoreRoads(l:Leader,f:StrategyFacts,learned:Partial<Record<Road,number>>,seed:number,team:number,year:number):RoadScore[]{
 const want=leaning(l),open=openings(f),r=makeRng(hash32('strategy',seed,team,year));
 return ROADS.map(road=>({road,score:.45*want[road]+.4*open[road]+.3*(learned[road]??0)+(r()-.5)*.4*(1-l.ability)})).sort((a,b)=>b.score-a.score||ROADS.indexOf(a.road)-ROADS.indexOf(b.road));
}
export type Choice={road:Road;change:'start'|'keep'|'new ruler'|'gave up'|'better road'};
export function chooseRoad(scores:readonly RoadScore[],cur:{road:Road;years:number;sameRuler:boolean;trust:number}|undefined):Choice{
 const best=scores[0].road;if(!cur)return{road:best,change:'start'};
 const R=STRATEGY_RULES,now=scores.find(s=>s.road===cur.road)!.score;
 if(cur.trust<=R.giveUp)return{road:scores.find(s=>s.road!==cur.road)!.road,change:'gave up'};
 if(best===cur.road)return{road:best,change:'keep'};
 if(!cur.sameRuler&&cur.years>=1&&scores[0].score>now+.05)return{road:best,change:'new ruler'};
 if(cur.years>=R.holdYears&&scores[0].score>now+R.incumbent+R.switchMargin)return{road:best,change:'better road'};
 return{road:cur.road,change:'keep'};
}

/** One step of the road: `have` of `need`, and the decision-layer plans that serve it. */
export type Step={id:string;title:string;have:number;need:number;serves:Partial<Record<Kind,number>>};
/** The chain for a road at the present size. Later steps need the earlier ones: soldiers need bread, masons need spare hands. */
export function stepsFor(road:Road,f:StrategyFacts,l:Leader):Step[]{
 const base:Step[]=[
  {id:'granary',title:'Hold food through a bad season',have:f.foodSeconds,need:450,serves:{stockpile:8,trade:4}},
  {id:'hands',title:'Raise enough hands to spare some from the fields',have:f.pop,need:16,serves:{grow:22}}];
 const more=(need:number):Step=>({id:'households',title:'Fill the land with households',have:f.pop,need,serves:{grow:18,settle:10}});
 if(road==='arms')return[...base,{id:'arms',title:'Arm and drill enough to win',have:f.armed,need:Math.max(6,Math.ceil(f.adults*(.25+.2*l.boldness))),serves:{fortify:16,grow:8}},more(26),{id:'strike',title:'Bring a neighbour to terms',have:f.subjects,need:2,serves:{raid:28,grow:6}}];
 if(road==='trade')return[...base,{id:'partners',title:'Find peoples to trade with',have:f.partners,need:2,serves:{trade:16,ally:12}},{id:'routes',title:'Make trade a habit',have:f.trade*100,need:70,serves:{trade:26,ally:12}},more(30)];
 if(road==='craft')return[...base,{id:'shops',title:'Keep more kinds of workshop',have:f.workplaces,need:6+2*f.age,serves:{grow:10,trade:8}},{id:'methods',title:'Master the next age',have:f.methods*100,need:90,serves:{trade:12,grow:10}},more(30)];
 if(road==='renown')return[...base,more(24),{id:'works',title:'Raise works seen from afar',have:f.works*100,need:80,serves:{grow:8,stockpile:6,ally:8}}];
 return[...base,more(24),{id:'daughters',title:'Send families to found daughter towns',have:f.halls,need:4,serves:{settle:30,grow:14}},more(60)];
}
/** The first unmet step. A step already passed is only returned to when it has slipped well below its mark, so a people does not dither between two. */
export function currentStep(s:readonly Step[],on?:string):Step{
 const at=s.findIndex(x=>x.id===on);return s.find((x,i)=>x.have<(i<at?x.need*.6:x.need))??s[s.length-1];
}

/** People to have fields, beds and stores ready for: today's plus the growth foreseen, never more than a third again beyond what a year has shown possible. */
export function peopleToPrepareFor(pop:number,l:Leader,road:Road):number{
 const yearly=.1+.12*clamp01(l.ability)+(road==='people'?.06:0);
 return Math.ceil(pop*Math.min(1.7,1+yearly*foresightYears(l)))+1;
}
/** Extra harvest kept against a bad year: learned from hungry years, forgotten slowly in fat ones. A dull society learns half as fast. */
export function learnMargin(prior:number,lowestFoodSeconds:number,ability:number):number{
 const R=STRATEGY_RULES,k=.5+.5*clamp01(ability);
 if(lowestFoodSeconds<R.hungrySeconds)return Math.min(R.leanMax,prior+.18*k);
 if(lowestFoodSeconds>R.plentySeconds)return Math.max(0,prior-.05);
 return prior;
}
/** What the road is meant to raise, one number, so that a year on it can be judged. */
export function yieldOf(road:Road,f:StrategyFacts):number{
 return road==='arms'?f.armed*.5+f.subjects*8+f.halls*3+f.pop*.1:road==='trade'?f.trade*20+f.partners+f.pop*.1:road==='craft'?f.age*8+f.workplaces+f.methods*12:road==='renown'?f.works*25+f.pop*.1:f.pop*.5+f.halls*3;
}
/** Trust in a road after a year on it, -1..1. */
export function learnRoad(prior:number,before:number,after:number,ability:number):number{
 const gain=(after-before)/Math.max(1.5,before*.15),v=Math.max(-1,Math.min(1,gain));
 return Math.round(Math.max(-1,Math.min(1,prior+STRATEGY_RULES.learnRate*(.5+.5*clamp01(ability))*(v-prior)))*100)/100;
}
