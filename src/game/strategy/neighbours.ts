/** Sizing up neighbours, runtime. Turns dated reports into beliefs, lets regard.ts imagine the courses, keeps the one chosen, and learns from how it went.
 * Never reads another people's stores or army: strength, wealth and goods are what our own people saw and when (intel records, trade observations). */
import type {Game} from '../sim';
import {intelOf,agreementsOf,remember} from '../societyRuntime';
import {societyRelation} from '../societyRelations';
import {societyPower} from '../rivalConquest';
import {rulerOf,wearinessOf} from '../rulersRuntime';
import {confidenceAt,wealthSigns} from '../societyIntel';
import {yearSecondsOf} from '../calendarPacing';
import {clamp01,hash32,makeRng} from '../rulerCore';
import {registerInvasionModifier} from '../invasionModifiers';
import {AGGRESSIVE,COURSE_WORDS,chooseCourse,forecast,type Belief,type Course,type Self} from './regard';
import {foresightYears,leaning,type Leader,type StrategyFacts} from './core';
import {strategyOf,type Regard,type StrategyTeam} from './state';

export const NEIGHBOUR_RULES={/** share of a game year between reconsiderations of one neighbour */reviewShare:.5,/** a change this large in what is believed reopens the question at once */shock:.4,maximum:8,farMetres:1100} as const;
const R=NEIGHBOUR_RULES;
function tradeShare(g:Game,team:number,other:number){
 const done=(g.state.tradeNeeds?.offers??[]).filter(o=>o.paid&&(o.from===team||o.to===team));if(!done.length)return 0;
 return clamp01(done.filter(o=>o.from===other||o.to===other).length/Math.max(3,done.length));
}
/** 0..1: of the goods we are short of, how much our own people have seen in their halls. */
function shortOfWhatTheyHave(g:Game,team:number,other:number,f:StrategyFacts){
 const t=g.tribe(team),seen=(g.state.tradeNeeds?.observations??[]).find(o=>o.viewer===team&&o.partner===other)?.stock;
 const lack:Record<string,number>={food:clamp01((700-f.foodSeconds)/500),wood:clamp01((80-t.wood)/80),stone:clamp01((40-t.stone)/40),copper:f.age>=1?clamp01((20-(t.copper||0))/20):.3,iron:f.age>=2?clamp01((20-(t.iron||0))/20):.1};
 let best=0;for(const [k,v] of Object.entries(lack))if(v>0)best=Math.max(best,v*(seen?clamp01((seen[k as keyof typeof seen]??0)/40):.3));
 return best;
}
export function beliefAbout(g:Game,team:number,other:number,f:StrategyFacts,prior:Regard|undefined):Belief|null{
 const r=intelOf(g,team).find(x=>x.subject===other);if(!r||!g.tribe(other)?.alive)return null;
 const now=g.state.time,home=g.campOf(team),rel=societyRelation(g,team,other),conf=r.observedAt>0?confidenceAt(r,now):0;
 // nothing seen of their arms is not proof they have none: an unseen army is guessed from the size of the place
 const strength=Math.max(r.defensePower*1.15,1+.35*r.structures+1.5*Math.max(0,r.halls-1))*(1+.6*(1-conf)*.5);
 return{id:other,strength,wealth:wealthSigns(r),strengthTrend:prior?.strengthTrend??0,wealthTrend:prior?.wealthTrend??0,confidence:conf,distance:clamp01((r.observedAt>0?Math.hypot(r.x-home.x,r.z-home.z):700)/R.farMetres),
  trust:rel.trust,grievance:rel.grievance,hostile:rel.hostile,allied:agreementsOf(g,team).some(a=>a.kind==='pact'&&a.status!=='lapsed'&&(a.a===other||a.b===other)),hasWhatWeLack:shortOfWhatTheyHave(g,team,other,f),dependence:tradeShare(g,team,other)};
}
export function selfView(g:Game,team:number,l:Leader,f:StrategyFacts,t:StrategyTeam):Self{
 const lean=leaning(l),r=rulerOf(g,team)?.ruler,power=societyPower(g,team,false);
 return{power,powerTrend:t.powerTrend??0,wealth:clamp01(g.tribeFortune(team)/4),fed:clamp01(f.foodSeconds/600),weary:clamp01(wearinessOf(g,team)/100),thirdParty:0,lust:clamp01(lean.arms*1.2),greed:clamp01(.25+lean.trade+.2*lean.renown),
  pride:clamp01((r?.traits.pride??50)/100),honour:clamp01((r?.traits.honor??50)/100),boldness:l.boldness,cunning:l.cunning,ability:l.ability,years:foresightYears(l)};
}
export const pursuitSelf=selfView;
/** What a pursuit in hand asks of us toward one neighbour; it outranks general opinion because it comes from a need. */
function needed(t:StrategyTeam,other:number):{course:Course;why:string}|undefined{
 const p=t.pursuit;if(!p||p.target!==other)return undefined;
 return p.way==='take'?{course:'take',why:`they hold the ${p.good} we need for ${p.use}`}:p.way==='trade'?{course:'trade',why:`we need their ${p.good}`}:p.way==='court'?{course:'court',why:`they could let us dig ${p.good}`}:undefined;
}
/** One review of every neighbour this society knows of. */
export function reviewNeighbours(g:Game,team:number,l:Leader,f:StrategyFacts,t:StrategyTeam){
 const now=g.state.time,year=yearSecondsOf(g.state),self=selfView(g,team,l,f,t),book=t.regard??={};
 if(t.powerAt===undefined||now-t.powerAt>=year){if(t.powerAt!==undefined)t.powerTrend=.5*(t.powerTrend??0)+.5*(self.power-(t.powerSeen??self.power))/((now-t.powerAt)/year);t.powerAt=now;t.powerSeen=self.power;}
 const beliefs=intelOf(g,team).slice(0,R.maximum).map(r=>beliefAbout(g,team,r.subject,f,book[r.subject])).filter((b):b is Belief=>!!b);
 for(const key of Object.keys(book))if(!beliefs.some(b=>String(b.id)===key))delete book[key];
 for(const b of beliefs){
  const old=book[b.id],need=needed(t,b.id);
  if(old&&!(need&&need.course!==old.course)){const shock=Math.abs(b.strength-old.strength)/Math.max(1,old.strength)>R.shock||b.hostile!==old.hostile;if(now-old.at<year*R.reviewShare&&!shock||now-old.at<30)continue;}
  let belief=b;
  if(old){
   const years=Math.max(.1,(now-old.at)/year),mix=.5; // trends are learned by comparing what was believed then with what is believed now
   belief={...b,strengthTrend:(1-mix)*old.strengthTrend+mix*(b.strength-old.strength)/years,wealthTrend:(1-mix)*old.wealthTrend+mix*(b.wealth-old.wealth)/years};
   if(now-old.at>=year*.4){ // did the course pay? our growth in people and arms, and for the friendly ones their goodwill
    const paid=Math.max(-1,Math.min(1,(f.pop-old.ourPop)/Math.max(3,old.ourPop*.2)*.5+(self.power-old.ourPower)/Math.max(2,old.ourPower*.3)*.3+(b.trust-old.trust)*(AGGRESSIVE.includes(old.course)?0:2)));
    const book2=t.lessons??={},was=book2[old.course]??0;book2[old.course]=Math.round((was+.35*(.5+.5*l.ability)*(paid-was))*100)/100;
   }
  }
  const third=Math.max(0,...beliefs.filter(o=>o.id!==b.id).map(o=>o.strength*(1-.6*o.distance)*(1-clamp01(o.trust))*(o.allied?.1:1)));
  const rng=makeRng(hash32('regard',g.state.seed,team,b.id,Math.floor(now))),free=forecast(belief,{...self,thirdParty:third}),forced=need&&free.find(r=>r.course===need.course),pick=need?{course:need.course,why:[need.why],odds:forced?.odds}:chooseCourse(free,self,rng,old?.course,t.lessons);
  const changed=old?.course!==pick.course;
  book[b.id]={course:pick.course,since:changed?now:old!.since,at:now,why:pick.why,odds:pick.odds??null,strength:b.strength,wealth:b.wealth,strengthTrend:belief.strengthTrend,wealthTrend:belief.wealthTrend,trust:b.trust,hostile:b.hostile,ourPop:f.pop,ourPower:self.power};
  if(changed){const text=`${COURSE_WORDS[pick.course]} ${g.tribe(b.id).name}`+(pick.why[0]?`: ${pick.why.join('; ')}`:'');t.log.push({t:now,text});if(t.log.length>8)t.log.shift();if(old||pick.course!=='leave')remember(g,team,'plan',text,b.id);}
 }
}
export const regardFor=(g:Game,team:number,other:number):Regard|undefined=>strategyOf(g.state,team)?.regard?.[other];
/** War is for those a ruler means to subdue. Someone being courted, traded with or feared is not marched on because the odds happen to look good today. */
registerInvasionModifier((g,from,to)=>{const r=regardFor(g,from,to);return !r?0:r.course==='take'?.6:r.course==='squeeze'?.35:r.course==='leave'?-.8:-Infinity;});
