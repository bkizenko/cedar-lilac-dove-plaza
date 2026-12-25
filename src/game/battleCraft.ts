/** What generals had learned about fighting a battle, age by age, as judgement: each lesson applies as far as the field in front of them asks for it.
 * Plain numbers for whoever commands (fieldCommand.ts); no script, no named battle re-enacted, and the same for every people. What an age has not learned it does not do.
 * Where each lesson comes from is in docs/BATTLES_BY_AGE.md. The numbers are design choices, not measurements. */
export type HostArms={foot:number;bows:number;riders:number;guns:number};
export type Craft={/** share of the foot sent round, how many foot that takes, how wide */wingShare:number;wingFoot:number;wingOut:number;/** share kept back, and how many foot that takes */reserveShare:number;reserveFoot:number;
 /** metres off at which the front waits for the wing */pin:number;/** seconds of shooting before going in, and how much the stronger our shooters must be */shoot:number;better:number;/** metres at which the front goes in */close:number;/** odds at which a beaten host gives the day up */lost:number};
export const PLAIN_CRAFT:Readonly<Craft>=Object.freeze({wingShare:.22,wingFoot:24,wingOut:15,reserveShare:.14,reserveFoot:36,pin:19,shoot:16,better:1.15,close:9,lost:.6});
type Look={mine:HostArms;theirs:HostArms;all:number;foes:number;odds:number;shooters:number;theirShooters:number};
type Lesson={id:string;/** learned by this age */from:number;/** and overtaken in this one */until?:number;/** plain words for the panels */says:string;/** 0..1: how far this field asks for it */when:(l:Look)=>number;does:Partial<Record<keyof Craft,{to:number}|{by:number}>>};
const part=(n:number,of:number)=>of>0?n/of:0,ramp=(v:number,lo:number,hi:number)=>Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
export const LESSONS:readonly Lesson[]=[
 // small bands: a shower of arrows, a rush, and nobody dies for a lost day
 {id:'rush',from:0,until:2,says:'Loose what you have, then rush them together; go home while you still can',when:()=>1,does:{wingFoot:{to:16},wingShare:{to:.15},reserveShare:{to:0},shoot:{to:8},lost:{to:.75}}},
 {id:'ambush',from:0,until:4,says:'A few who come from the side are worth many who come from the front',when:l=>ramp(l.odds,.7,1.1)*ramp(l.all,10,18),does:{wingShare:{to:.28},wingOut:{to:19}}},
 {id:'arrowsFirst',from:1,says:'Bows before blades, as long as theirs are fewer',when:l=>ramp(part(l.shooters,l.all),.2,.45)*ramp(l.shooters-l.theirShooters,0,6),does:{shoot:{by:1.5},better:{to:1.05}}},
 {id:'lateHelp',from:1,says:'A body that comes late can save a day that was lost',when:l=>ramp(l.all,30,50),does:{reserveShare:{to:.16},reserveFoot:{to:28}}},
 // ranks of spears
 {id:'strongWing',from:2,says:'Mass the best on one wing and let the other hang back',when:l=>ramp(l.odds,.65,.85)*(1-ramp(l.odds,1.3,1.8)),does:{wingShare:{to:.34},wingOut:{to:9},pin:{by:1.15}}},
 {id:'throughTheArrows',from:2,says:'Against bows do not stand: cross the last ground at a run',when:l=>ramp(l.theirShooters-l.shooters,2,10),does:{shoot:{to:2},pin:{by:1.2},close:{to:16}}},
 {id:'horseRound',from:3,says:'Beat their horse first, then ride into the back of their foot',when:l=>ramp(part(l.mine.riders,l.all),.08,.22)*ramp(l.mine.riders-l.theirs.riders,0,6),does:{wingShare:{to:.14},wingOut:{to:21},pin:{by:1.1}}},
 {id:'bothArms',from:3,says:'Let the middle give and close on them from the sides',when:l=>ramp(l.all,36,60)*ramp(part(l.mine.riders,l.all),.1,.25)*(1-ramp(l.odds,1.2,1.7)),does:{wingShare:{to:.36},wingOut:{to:17},reserveShare:{by:.6}}},
 {id:'lines',from:3,says:'Never send in everyone: fresh people in the second line decide it',when:l=>ramp(l.mine.foot,24,40),does:{reserveShare:{to:.24},reserveFoot:{to:24},lost:{by:.9}}},
 // shield walls, knights and longbows
 {id:'holdTheGround',from:4,says:'With good archers stand on your own ground and let them come through the arrows',when:l=>ramp(part(l.shooters,l.all),.35,.6),does:{shoot:{by:2.2},better:{to:.9},close:{to:7},wingShare:{by:.5}}},
 {id:'againstHorse',from:4,says:'Much horse against you: keep the foot together, send nobody wide',when:l=>ramp(l.theirs.riders-l.mine.riders,4,12)*ramp(part(l.theirs.riders,l.foes),.2,.45),does:{wingShare:{to:.08},wingOut:{by:.7},reserveShare:{to:.2}}},
 // pike and shot
 {id:'gunsBegin',from:5,says:'Let the guns speak long before the pikes move, if ours are the better',when:l=>ramp(l.mine.guns-l.theirs.guns,2,8),does:{shoot:{by:2},better:{to:1}}},
 {id:'twoLines',from:5,says:'Two thin lines and a reserve that can turn beat one deep block',when:l=>ramp(l.mine.foot,24,44),does:{reserveShare:{to:.28},reserveFoot:{to:20}}},
 // rifles and field guns
 {id:'neverCharge',from:6,says:'Rifles loaded in a moment stop a charge: shoot, and do not run at them',when:l=>ramp(part(l.mine.guns,l.all),.3,.6),does:{shoot:{by:2.5},close:{to:6},better:{to:.95}}},
 {id:'secondArmy',from:6,says:'Hold them in front while the other body comes in on their flank',when:l=>ramp(l.all,30,50)*ramp(l.odds,.6,.9),does:{wingShare:{to:.38},wingOut:{to:26},pin:{by:1.35}}},
];
const total=(a:HostArms)=>a.foot+a.bows+a.riders+a.guns;
const LIMITS:Record<keyof Craft,readonly [number,number]>={wingShare:[0,.45],wingFoot:[12,60],wingOut:[7,30],reserveShare:[0,.35],reserveFoot:[16,80],pin:[10,40],shoot:[0,60],better:[.8,1.6],close:[5,20],lost:[.35,.9]};
function look(mine:HostArms,theirs:HostArms):Look{const all=total(mine),foes=total(theirs);return{mine,theirs,all,foes,odds:foes?all/foes:2,shooters:mine.bows+mine.guns,theirShooters:theirs.bows+theirs.guns};}
const known=(q:Lesson,age:number)=>age>=q.from&&(q.until===undefined||age<q.until);
/** The lessons this field asks for, strongest first. */
export function lessonsFor(age:number,mine:HostArms,theirs:HostArms):{id:string;says:string;weight:number}[]{
 const l=look(mine,theirs);return LESSONS.filter(q=>known(q,age)).map(q=>({id:q.id,says:q.says,weight:q.when(l)})).filter(q=>q.weight>.05).sort((a,b)=>b.weight-a.weight);
}
/** What a general of this age would do with these arms against those. `bold` runs from 0 (careful) to 1. */
export function craftOf(age:number,mine:HostArms,theirs:HostArms,bold:number):Craft{
 const V=(globalThis as any).__v;if(V==='plain')return{...PLAIN_CRAFT,reserveShare:0};const l=look(mine,theirs),out:Craft={...PLAIN_CRAFT},T=V==='B'||V==='C'?ramp(l.theirShooters-l.shooters,2,10):0;
 for(const q of LESSONS){
  if(!known(q,age))continue;const w=q.when(l)*(q.id==='strongWing'?1-T:1);if(!(w>0))continue;
  for(const key of Object.keys(q.does) as (keyof Craft)[]){if(T&&q.id==='throughTheArrows'&&key!=='shoot')continue;const d=q.does[key]!,goal='to' in d?d.to:out[key]*d.by;out[key]+=(goal-out[key])*w;}
 }
 // Whoever stands idle behind the line is missed in it: only a host with people to spare keeps some back. (Measured: in even fights of 48 a side a host without a reserve did better in 10 of 12, with one in 5 of 12.)
 out.reserveShare*=ramp(l.odds,1.1,1.45);
 if(V==='C')out.wingShare*=1-T;
 // The careful shoot longer, keep more back and leave sooner; the bold go in.
 const b=Math.max(0,Math.min(1,Number.isFinite(bold)?bold:.5))-.5;out.shoot*=1-.9*b;out.reserveShare*=1-.8*b;out.lost*=1-.3*b;out.better*=1+.2*b;
 for(const key of Object.keys(out) as (keyof Craft)[])out[key]=Math.max(LIMITS[key][0],Math.min(LIMITS[key][1],out[key]));
 return out;
}
