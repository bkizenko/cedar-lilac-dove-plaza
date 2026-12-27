/** WHOLE PLANS OF BATTLE. battleCraft.ts holds what a general has learned as numbers; here is what he sets out to do with the bodies of his host before the lines meet: one strong wing first and the rest held back,
 *  a middle that gives way while both wings close, a weak side as bait, a flight that is not one, a ride through the gap. He takes the plan that these arms against those ask for, or none. No battle is re-enacted, no
 *  outcome is written; a plan can fail. Sources: docs/BATTLES_BY_AGE.md. Pure reads and numbers: the orders are given in fieldCommand.ts. */
import type {HostArms} from './battleCraft';
export type PlanName='strongWing'|'givingMiddle'|'bait'|'falseFlight'|'throughTheGap';
export type Field={age:number;mine:HostArms;theirs:HostArms;/** companies of foot */bodies:number;odds:number;bold:number;/** 0..1, the same for one host */luck:number};
const all=(a:HostArms)=>a.foot+a.bows+a.riders+a.guns,ramp=(v:number,lo:number,hi:number)=>Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
export const PLANS:Readonly<Record<PlanName,{from:number;/** after this battle, for the notes */after:string;/** what the men are told */says:string;fits:(f:Field)=>number}>>={
 strongWing:{from:2,after:'Leuctra, 371 BC',says:'The best go in first on one side, the rest hang back',fits:f=>f.bodies>=2&&f.mine.foot>=20?ramp(f.odds,.5,.75)*(1-ramp(f.odds,1.25,1.7))*(1-ramp(f.theirs.bows+f.theirs.guns-f.mine.bows-f.mine.guns,4,14)):0},
 givingMiddle:{from:3,after:'Cannae, 216 BC',says:'The middle gives ground, the wings close round them',fits:f=>f.bodies>=2&&f.mine.riders>=6&&f.mine.foot>=24&&f.theirs.foot*2>all(f.theirs)?ramp(f.mine.riders-f.theirs.riders,-2,6)*ramp(f.odds,.55,.8)*(1-ramp(f.odds,1.5,2))*1.05:0},
 falseFlight:{from:1,after:'the steppe, and perhaps Hastings, 1066',says:'Ride at them, turn as if beaten, and turn again when they run after us',fits:f=>{const fast=f.mine.riders/(all(f.mine)||1);return f.mine.riders>=8&&f.theirs.riders<f.mine.riders*.6?ramp(fast,.45,.7)*1.1:0;}},
 throughTheGap:{from:3,after:'Gaugamela, 331 BC',says:'Draw their line wide with the horse, then ride in where it opens',fits:f=>f.mine.riders>=8&&f.mine.foot>=16?ramp(f.mine.riders,6,14)*ramp(f.mine.riders-f.theirs.riders,-1,5)*(1-ramp(f.odds,1.1,1.6))*(.7+.3*f.bold):0},
 bait:{from:6,after:'Austerlitz, 1805',says:'Leave one side weak, and strike where they came from',fits:f=>f.bodies>=3&&all(f.mine)>=36?ramp(f.odds,.65,.9)*(1-ramp(f.odds,1.4,1.8)):0},
};
/** The plan this field asks for, or null: go at them in the ordinary way. A leader does not always see it, and the bold see it sooner. */
export function planFor(f:Field):PlanName|null{
 let best:PlanName|null=null,most=.35;for(const k of Object.keys(PLANS) as PlanName[]){if(f.age<PLANS[k].from)continue;const v=PLANS[k].fits(f)*(.8+.4*((f.luck*7.13+k.length*.37)%1));if(v>most){most=v;best=k;}}return best;
}
/** The widest hole in a line, given where its people stand along it: only between bodies, not past the ends. */
export function widestGap(along:readonly number[],least=7):{at:number;wide:number}|null{
 if(along.length<8)return null;const s=[...along].sort((a,b)=>a-b),lo=Math.floor(s.length*.12),hi=Math.ceil(s.length*.88)-1;let at=0,wide=0;for(let i=lo;i<hi;i++)if(s[i+1]-s[i]>wide){wide=s[i+1]-s[i];at=(s[i+1]+s[i])/2;}return wide>=least?{at,wide}:null;
}
