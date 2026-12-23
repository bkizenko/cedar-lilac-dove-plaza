/** How a leader sizes up one neighbour, pure core. No rule says "weak, therefore attack". The leader imagines each course played forward over the
 * years they can see, from what they BELIEVE (reports, with their age and gaps), and values the outcomes by what they personally care about.
 * The same neighbour can be prey to one ruler, a market to another and a danger to a third; a poor judge misreads the odds, a good one does not.
 * Randomness is seeded by the caller's generator: tests repeat, worlds do not follow a script. */
import {clamp01} from '../rulerCore';

export const COURSES=['take','squeeze','ripen','lull','trade','court','brace','leave'] as const;
export type Course=typeof COURSES[number];
/** What is believed about a neighbour. Strength is in the same units as `Self.power`. Trends are per year, learned by comparing reports. */
export type Belief={id:number;strength:number;strengthTrend:number;wealth:number;wealthTrend:number;/** 0 heard of only .. 1 fresh sight */confidence:number;/** 0 next door .. 1 as far as anyone would march */distance:number;trust:number;grievance:number;hostile:boolean;allied:boolean;/** 0..1 how much of what we lack they have shown they hold */hasWhatWeLack:number;/** 0..1 share of our trade that is with them */dependence:number};
export type Self={power:number;/** power gained per year if we go on as we are */powerTrend:number;wealth:number;fed:number;weary:number;/** strongest other people who might profit from our army being away, same units, already discounted for distance and trust */thirdParty:number;
 /** what this ruler values, 0..1 each */lust:number;greed:number;pride:number;honour:number;boldness:number;cunning:number;ability:number;years:number};
export type Forecast={course:Course;value:number;odds?:number;why:string[]};
/** Chance to win a decisive fight: even strength at home ground is a losing gamble for the attacker. */
export const winOdds=(mine:number,theirs:number,distance:number)=>1/(1+Math.exp(-2.4*(Math.log(Math.max(.2,mine)/Math.max(.5,theirs*1.25))-.45*distance)));
const at=(now:number,perYear:number,y:number)=>Math.max(.3,now+perYear*y);

/** Harm expected from them over the years ahead if nothing is done: would they come, and would they win? */
export function danger(b:Belief,s:Self):number{
 const will=clamp01((b.hostile?.45:0)+.5*b.grievance+.25*(1-clamp01(b.trust))-.1)*(b.allied?.15:1);
 let harm=0;for(let y=1;y<=Math.ceil(s.years);y++)harm=Math.max(harm,winOdds(at(b.strength,b.strengthTrend,y),at(s.power,s.powerTrend,y),b.distance));
 return clamp01(will*harm*(.5+.5*s.wealth+.2));
}
/** The value of fighting them `y` years from now, with `extra` power prepared by then. Averages three guesses at their real strength, wider when little is known. */
function war(b:Belief,s:Self,y:number,extra:number,share:number){
 const spread=.15+.75*(1-b.confidence)*(1.3-s.ability),mine=at(s.power,s.powerTrend,y)+extra,prize=(share*(.35+at(b.wealth,b.wealthTrend,y))*(.6*s.greed+.6*s.lust)+.25*s.pride*share);
 const outcomes=[1-spread*.6,1,1+spread].map(k=>{const p=winOdds(mine,at(b.strength,b.strengthTrend,y)*k,b.distance);return{p,v:p*(prize+danger(b,s)*share)-(1-p)*(.55+.35*s.pride)};});
 const v=outcomes.reduce((t,o)=>t+o.v,0)/3,odds=outcomes.reduce((t,o)=>t+o.p,0)/3,worst=Math.min(...outcomes.map(o=>o.v));
 const exposed=.5*clamp01(s.thirdParty/Math.max(1,s.power))*(.4+.6*s.cunning); // a cunning ruler notices who is watching
 const price=.1+.12*b.distance+.35*s.weary+.35*(1-s.fed)+exposed+s.honour*(b.allied?.7:b.trust>.5?.3:.05)+.35*b.dependence;
 return{value:(v*(.45+.55*s.boldness)+worst*.55*(1-s.boldness))-price,odds,exposed};
}
const say=(rows:[boolean,string][])=>rows.filter(r=>r[0]).map(r=>r[1]).slice(0,3);
export function forecast(b:Belief,s:Self):Forecast[]{
 const d=danger(b,s),rising=b.strengthTrend-s.powerTrend,later=Math.max(1,Math.min(3,Math.round(s.years))),keep=Math.pow(.88,later),known=b.confidence>.2;
 const rich=b.wealth>.45,weak=b.strength<s.power*.7,strong=b.strength>s.power*1.2,out:Forecast[]=[];
 const now=war(b,s,0,0,1),sq=war(b,s,0,s.power*.12,.45),ready=war(b,s,later,s.power*.25*later,1);
 if(known){
  out.push({course:'take',value:now.value,odds:now.odds,why:say([[weak,'they are weak'],[rich,'they sit on more than they can guard'],[rising>.6,'they grow stronger each year, so better now than later'],[d>.25,'they would come for us in the end'],[b.hasWhatWeLack>.5,'they hold what we lack']])});
  out.push({course:'squeeze',value:sq.value+.1*s.cunning-.05*s.lust,odds:sq.odds,why:say([[rich,'they can pay'],[weak,'they cannot refuse'],[true,'tribute costs less than a siege']])});
  out.push({course:'ripen',value:ready.value*keep-.05,odds:ready.odds,why:say([[strong,'too strong today'],[ready.odds>now.odds+.08,`better odds in ${later} year${later>1?'s':''} if we arm`],[rich,'the prize is worth preparing for']])});
  // befriend to lower their guard, meaning to turn on them: only worth much to the cunning, and it costs the honourable dearly
  out.push({course:'lull',value:(ready.value+.12)*keep*(.4+.6*s.cunning)-.75*s.honour-.1*(b.hostile?1:0),odds:ready.odds,why:say([[true,'let them think us friends until we are ready'],[strong,'they are too strong to face openly']])});
 }
 const deal=(.18+.5*b.hasWhatWeLack+.2*b.wealth)*(1-.55*b.distance)*(.4+.6*clamp01(b.trust+.4))*(.55+.6*s.greed)*(.35+.65*Math.min(1,b.confidence*2));
 out.push({course:'trade',value:(b.hostile?-.2:0)+deal*Math.min(1,s.years/2)+.25*b.dependence-.35*d,why:say([[b.hasWhatWeLack>.5,'they hold what we lack'],[b.dependence>.3,'we already live partly by their trade'],[strong,'cheaper to buy than to fight'],[true,'both sides gain']])});
 // friendship is worth the danger it removes, theirs and the common enemy's
 out.push({course:'court',value:.05+.6*d*(.3+.7*clamp01(b.trust+.35))+.35*clamp01(s.thirdParty/Math.max(1,s.power))*clamp01(b.strength/Math.max(1,s.power))*(b.hostile?.4:1)-.25*b.grievance-.12*s.pride*(weak?1:0)-(b.allied?.1:0)-.12*(1-b.confidence),why:say([[d>.2,'better a friend than an enemy'],[s.thirdParty>s.power*.6,'we share a stronger enemy'],[strong,'they are strong']])});
 out.push({course:'brace',value:.7*d*(.6+.6*(1-s.boldness))-.06,why:say([[rising>.4,'they are growing faster than we are'],[b.hostile,'they mean us harm'],[b.grievance>.4,'they have not forgotten'],[strong,'they could beat us today']])});
 out.push({course:'leave',value:.06-.5*d,why:say([[!known,'we know too little of them'],[b.distance>.7,'they are far away'],[true,'nothing there is worth the trouble now']])});
 return out;
}
/** Pick a course. Better ones are likelier; how reliably the best is seen depends on the ruler's judgement. A course under way has some pull of its own.
 * `lessons` is what this people has learned from trying each course before. */
export function chooseCourse(rows:readonly Forecast[],s:Self,rng:()=>number,current?:Course,lessons:Partial<Record<Course,number>>={}):Forecast{
 const heat=.025+.13*(1-clamp01(s.ability)),scored=rows.map(f=>({f,v:f.value+.15*(lessons[f.course]??0)+(f.course===current?.06:0)})),top=Math.max(...scored.map(x=>x.v));
 const w=scored.map(x=>Math.exp((x.v-top)/heat)),sum=w.reduce((a,x)=>a+x,0);let roll=rng()*sum;
 for(let i=0;i<w.length;i++){roll-=w[i];if(roll<=0)return scored[i].f;}
 return scored[scored.length-1].f;
}
export const AGGRESSIVE:readonly Course[]=['take','squeeze'];
export const COURSE_WORDS:Record<Course,string>={take:'means to take',squeeze:'means to wring tribute from',ripen:'is arming against',lull:'befriends, for now,',trade:'wants to trade with',court:'seeks the friendship of',brace:'readies for an attack by',leave:'leaves alone'};
