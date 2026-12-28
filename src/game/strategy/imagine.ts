/** How a ruler thinks, pure core. The code below says how the world works. It never says what to want or what to do.
 *  SKETCH   a small picture of the known peoples: mouths, fields, ore, metal, arms, who trusts whom. Other peoples appear as this ruler BELIEVES them to be.
 *  VERBS    what a people can do in half a year, with what it costs and what it changes. No verb is worth anything in itself.
 *  THINK    the ruler plays its own choices forward through hundreds of imagined futures, in which the others act too and luck varies, and keeps the line that
 *           led to the futures it would most like to live in (open-loop tree search). Uses for a thing are therefore found, never assigned.
 *  WHY      the reason for a step is measured by imagining the same future without it.
 * Skill is how many futures, how far ahead, and how well others are judged. What is learned from being wrong is held in `Craft` (own yields) and `boldOf` (others' temper).
 * No Game import, no Math.random, no clock. */
import {clamp01,makeRng} from '../rulerCore';

export type People={id:number;/** persons */pop:number;/** stores, in half-years of one person's food */food:number;/** persons the fields can feed */land:number;/** persons the good ground within reach of home could ever feed: when it is full, more hands grow nothing */room:number;/** persons the wild can feed */wild:number;beds:number;
 /** metal in the ground they can dig */ore:number;metal:number;/** timber, stone and made wares */wares:number;arms:number;/** 0..1 of hands with metal tools */tools:number;walls:number;renown:number;towns:number;/** more towns than this do not suit this people */spread?:number;/** knows how to work metal into arms */smith:boolean;
 /** index of the people that rules them, or -1 */over:number;alive:boolean;/** 0..1 how ready to use force */bold:number;broken:number;/** 0 near .. 1 far, from the thinker */far:number;trust:number[];grudge:number[];pact:boolean[];met:boolean[];/** whose hall we could march on: seen, and no truce in the way */seat:boolean[];/** half-years before any host may be raised */quiet:number;
 /** 0..1 how willingly the people follow: it is what sets hands to work and what a ruler falls without */hold:number;/** times a ruler was thrown down */fallen:number;
 /** 0..1 safe storage against spoilage and bad years */store:number;/** 0..1 watered fields */water:number;/** 0..1 roads between its places */road:number;/** land under a crop grown to sell */cash:number;
 /** what this country can grow to sell, 0 none .. 1.5 prized; and whether fields can be watered *//** 0..1 how far on the way to other worlds */reach?:number;prized:number;river:boolean;tin:number;tinOre:number;/** the country its next settlers would go to, as its scouts describe it */site?:{land:number;wild:number;ore:number;tin:number;far:number};/** things these people have no means to do */cannot?:readonly Verb[]};
export type Sketch={p:People[];/** machines have made the last two roads thinkable */last?:true;/** A proposed truce between the thinker and one neighbour only. */truce?:{partner:number;until:number};/** good places nobody holds yet. Whoever settles first has one, and the rest do not */open?:number;/** half-years imagined so far */t?:number;/** what the thinker has lately tried and failed at, and the half-year until which it would not count on it */shut?:Record<string,number>};
/** What this people has learned about its own hands: 1 is as expected. */
export type Craft={till:number;dig:number;search:number;war:number;trade:number};
export const PLAIN_CRAFT:Craft={till:1,dig:1,search:1,war:1,trade:1};
export const VERBS=['till','house','craft','search','dig','trespass','arm','tools','wall','buyMetal','buyFood','gift','pact','demand','raid','take','settle','build','master','store','water','road','cash','feast','digTin','buyTin','rest'] as const;
export type Verb=typeof VERBS[number];
export const AIMED:readonly Verb[]=['trespass','buyMetal','buyTin','buyFood','gift','pact','demand','raid','take'];
export type Act={v:Verb;to:number};
/** What makes a future good to live in, for this ruler: weights over outcomes, never over acts. */
export type Heart={free:number;safe:number;people:number;might:number;plenty:number;renown:number;honour:number;/** to go on ruling */rule:number;/** to win: how far along its chosen road, and how far ahead of everyone else on theirs */win:number;/** the road to winning it has chosen */star?:Star};
/** The ways a people can win the age. All are open to all, and only one people gets there first.
 *  dominion: rule everyone. crossroads: be the friend and market of everyone. plenty: the greatest, best-fed and most loyal people. legacy: works nobody else can match. escape: leave this world and live on others (destiny.ts). */
export const NEARER:readonly Star[]=['dominion','crossroads','plenty','legacy'],LAST:readonly Star[]=['dominion','escape'];
export const STARS=['dominion','crossroads','plenty','legacy','escape'] as const;
export type Star=typeof STARS[number];
export type Mindset={/** futures imagined */futures:number;/** half-years looked ahead */ahead:number;/** 0..1 error in judging others */blur:number};

const KEYS=['free','safe','people','might','plenty','renown','honour','rule','win'] as const;
const GRAIN=3.4,EFFORT=.35;
/** People who believe in their ruler work; sullen ones do the least they can. */
export const hands=(q:People)=>.6*q.pop*(1+.55*q.tools)*(.7+.5*q.hold);
const men=(q:People)=>.35*.6*q.pop;
export const might=(q:People)=>(men(q)*.55+Math.min(q.arms,men(q)*1.6))*(.75+.4*q.hold);
export function defence(w:Sketch,i:number,against:number){
 const q=w.p[i];let d=might(q)*(1.2+.4*q.walls);
 for(let k=0;k<w.p.length;k++)if(k!==i&&k!==against&&w.p[k].alive&&q.pact[k]&&!w.p[k].pact[against])d+=.55*might(w.p[k]);
 return d;
}
/** distance wears an army down; roads carry it and its bread */
const reachOf=(w:Sketch,i:number,j:number)=>1-.35*(1-.5*w.p[i].road)*Math.max(w.p[i].far,w.p[j].far);
export const oddsOf=(w:Sketch,i:number,j:number,craft=1)=>{const a=might(w.p[i])*reachOf(w,i,j)*craft,d=Math.max(.4,defence(w,j,i));return 1/(1+Math.pow(d/Math.max(.1,a),3));};
export const cloneSketch=(w:Sketch):Sketch=>({t:w.t??0,...(w.truce?{truce:w.truce}:{}),...(w.open!==undefined?{open:w.open}:{}),...(w.shut?{shut:w.shut}:{}),p:w.p.map(q=>({...q,trust:q.trust.slice(),grudge:q.grudge.slice(),pact:q.pact.slice(),met:q.met.slice(),seat:q.seat.slice()}))});
const warm=(q:People,k:number,trust:number,grudge:number)=>{q.trust[k]=Math.max(-1,Math.min(1,q.trust[k]+trust));q.grudge[k]=Math.max(0,Math.min(1,q.grudge[k]+grudge));};
const spareFood=(q:People)=>Math.max(0,q.food-.8*q.pop);

export const keyOf=(a:Act)=>a.v+(a.to>=0?a.to:'');
/** A host needs enough grown people to spare, a season when war is thinkable, and a hall to march on. */
const host=(q:People,to:number)=>q.quiet<=0&&.6*q.pop>=8&&q.seat[to];
export function can(w:Sketch,i:number,a:Act):boolean{
 const q=w.p[i],o=a.to>=0?w.p[a.to]:undefined;if(!q.alive||q.cannot?.includes(a.v))return false;
 if(w.truce&&(w.t??0)<w.truce.until&&(a.v==='raid'||a.v==='take'||a.v==='demand')&&
    ((i===0&&a.to===w.truce.partner)||(a.to===0&&i===w.truce.partner)))return false;
 if(i===0&&w.shut&&(w.shut[keyOf(a)]??0)>(w.t??0))return false;
 if(o&&(!o.alive||a.to===i||!q.met[a.to]))return false;
 switch(a.v){
  case 'dig':return q.ore>=1;case 'tools':return q.smith&&q.metal>=1&&q.tools<.95;case 'search':return true;
  case 'house':return q.beds<q.pop*1.8;case 'till':return q.land<q.room-.5&&q.land+q.wild<q.pop*2.2;case 'wall':return q.walls<1.5;case 'build':return q.wares>=6;
  case 'settle':return (w.open??1)>=1&&q.pop>=12&&q.food>.5*q.pop&&q.wares>=6&&q.towns<(q.spread??6);case 'arm':return q.arms<men(q)*1.6;case 'master':return !q.smith&&q.metal>=1.5&&q.wares>=4&&q.food>.35*q.pop;
  case 'store':return q.store<.95;case 'water':return q.river&&q.water<.95;case 'road':return (q.towns>1||w.p.length>1)&&q.road<.95;
  case 'cash':return q.prized>0&&q.cash<.5*q.land;case 'feast':return q.food>.6*q.pop&&q.hold<.95;case 'digTin':return q.tinOre>=.5;case 'buyTin':return !!o&&o.tin>=.3&&o.trust[i]>-.25&&(q.wares>=3||spareFood(q)>=3);
  case 'trespass':return !!o&&o.ore>=1&&!q.pact[a.to];
  case 'buyMetal':return !!o&&o.metal>=2&&o.trust[i]>-.25&&(q.wares>=3||spareFood(q)>=3);
  case 'buyFood':return !!o&&spareFood(o)>=3&&o.trust[i]>-.25&&(q.wares>=3||q.metal>=1);
  case 'gift':return !!o&&(q.wares>=3||q.metal>=2||spareFood(q)>=4)&&q.trust[a.to]<.9;
  case 'pact':return !!o&&!q.pact[a.to]&&o.trust[i]>.2;
  case 'demand':return host(q,a.to)&&!!o&&o.over<0&&!q.pact[a.to];
  case 'raid':case 'take':return host(q,a.to)&&!!o&&q.over!==a.to;
  default:return true;
 }
}
export function acts(w:Sketch,i:number):Act[]{
 const out:Act[]=[];for(const v of VERBS)if(AIMED.includes(v)){for(let j=0;j<w.p.length;j++){const a={v,to:j};if(j!==i&&can(w,i,a))out.push(a);}}else{const a={v,to:-1};if(can(w,i,a))out.push(a);}
 return out;
}
/** One people does one thing for half a year. Returns the share of its hands that took. */
export function perform(w:Sketch,i:number,a:Act,craft:Craft,rng:()=>number):number{
 const q=w.p[i],L=hands(q),work=EFFORT*L*(1+.15*q.road),o=a.to>=0?w.p[a.to]:undefined;
 switch(a.v){
  case 'till':q.land=Math.max(q.land,Math.min(q.room,q.land+work*.9*craft.till));return EFFORT;
  case 'house':{const m=Math.min(q.wares,work*.5);q.wares-=m;q.beds+=work*.7+m;return EFFORT;}
  case 'craft':q.wares+=work*.8;return EFFORT;
  case 'search':if(rng()<.4*craft.search)q.ore+=30;{const k=q.seat.findIndex((s,j)=>!s&&j!==i&&w.p[j].alive);if(k>=0&&rng()<.35)q.seat[k]=true;}return .15;
  case 'dig':{const m=Math.min(q.ore,work*.6*craft.dig);q.ore-=m;q.metal+=m;return EFFORT;}
  case 'trespass':{const m=Math.min(o!.ore,work*.5*craft.dig);o!.ore-=m;q.metal+=m;q.broken+=.1;warm(o!,i,-.2,.25);return EFFORT;}
  case 'arm':{const room=men(q)*1.6-q.arms,m=q.smith?Math.min(q.metal,work*.6,room):0;const b=q.smith?Math.min(m,q.tin*8):0;q.metal-=m;q.tin-=b/8;q.arms+=Math.min(room,m+.5*b+Math.min(room-m,work*.1));return EFFORT*.8;}
  case 'tools':{const per=.35*L,m=Math.min(q.metal,work*.6,(1-q.tools)*per),b=Math.min(m,q.tin*8);q.metal-=m;q.tin-=b/8;q.tools=Math.min(1,q.tools+(m+.4*b)/Math.max(1,per));return EFFORT*.6;}
  case 'wall':{const m=Math.min(q.wares,work*.5);q.wares-=m;q.walls=Math.min(1.5,q.walls+(work*.5+m)/(10+.5*q.pop));return EFFORT;}
  case 'build':{const m=Math.min(q.wares,work);q.wares-=m;q.renown+=m/20/((1+q.renown)*(1+q.renown));q.hold=Math.min(1,q.hold+.05);return EFFORT;} // a great work shows a house that can feed and order many hands, and its people take pride in it
  case 'settle':{const s=q.site??{land:5,wild:4,ore:0,tin:0,far:.25};if(w.open!==undefined)w.open--;q.hold=Math.min(1,q.hold+.04);/* the restless leave to be their own masters */q.food-=(.15+.25*s.far)*q.pop;q.wares-=4;
   if(rng()<.3*s.far)return EFFORT; // a long road does not always end where it was meant to
   // new ground is broken over years; the wild food, the ore and the room are there from the first day
   q.land+=.25*s.land;q.room+=s.land;q.wild+=s.wild;q.beds+=5;q.ore+=s.ore;q.tinOre+=s.tin;q.towns++;delete q.site;return EFFORT;}
  case 'store':{const m=Math.min(q.wares,work*.5);q.wares-=m;q.store=Math.min(1,q.store+(work*.5+m)/(5+.4*q.pop));return EFFORT;}
  case 'water':q.water=Math.min(1,q.water+work/(7+.45*q.pop));return EFFORT;
  case 'road':{const m=Math.min(q.wares,work*.3);q.wares-=m;q.road=Math.min(1,q.road+(work*.7+m)/(8+4*q.towns));return EFFORT;}
  case 'cash':{const n=Math.min(.5*q.land-q.cash,work*.6);q.cash+=n;return EFFORT;}
  case 'feast':q.food-=.35*q.pop;q.hold+=.28*(1-q.hold);return .1;
  case 'digTin':{const m=Math.min(q.tinOre,work*.25*craft.dig);q.tinOre-=m;q.tin+=m;return EFFORT;}
  case 'buyTin':{if(rng()>clamp01(.55+.45*o!.trust[i])*craft.trade)return .08;const n=Math.min(o!.tin*.7,Math.max(q.wares,spareFood(q))/8,1.5);if(q.wares>=spareFood(q)){q.wares-=n*8;o!.wares+=n*8;}else{q.food-=n*8;o!.food+=n*8;}q.tin+=n;o!.tin-=n;warm(q,a.to,.06,-.04);warm(o!,i,.08,-.05);return .12;}
  case 'master':q.wares-=4;q.metal-=1.4;if(rng()<.7)q.smith=true;return EFFORT*.6; // the first metal is spent finding out how
  case 'gift':{const f=spareFood(q);if(q.wares>=3){const n=Math.min(6,q.wares*.5);q.wares-=n;o!.wares+=n;}else if(f>=4){q.food-=4;o!.food+=4;}else{q.metal-=2;o!.metal+=2;}
   warm(o!,i,.22,-.2);warm(q,a.to,.06,-.05);return .08;}
  case 'pact':{const shared=w.p.some((k,x)=>x!==i&&x!==a.to&&k.alive&&might(k)>might(o!)&&o!.trust[x]<0);if(rng()<clamp01(o!.trust[i]+(shared?.35:0))){q.pact[a.to]=o!.pact[i]=true;warm(o!,i,.15,-.1);warm(q,a.to,.15,-.1);}return .05;}
  case 'buyMetal':case 'buyFood':{
   if(rng()>clamp01(.55+.45*o!.trust[i])*craft.trade)return .08;
   if(a.v==='buyMetal'){const pay=Math.min(o!.metal*3*.7,Math.max(q.wares,spareFood(q)),18);if(q.wares>=spareFood(q)){q.wares-=pay;o!.wares+=pay;}else{q.food-=pay;o!.food+=pay;}q.metal+=pay/3;o!.metal-=pay/3;}
   else{const pay=Math.min(spareFood(o!)*.7,Math.max(q.wares,q.metal*3),18);if(q.wares>=q.metal*3){q.wares-=pay;o!.wares+=pay;}else{q.metal-=pay/3;o!.metal+=pay/3;}q.food+=pay;o!.food-=pay;}
   warm(q,a.to,.06,-.04);warm(o!,i,.08,-.05);return .12;}
  case 'demand':{const odds=oddsOf(w,i,a.to,craft.war);if(q.grudge[a.to]<.25)q.broken+=.2;warm(o!,i,-.3,.3);if(rng()<clamp01((odds-.55)*2.2)){if(q.over===a.to)q.over=-1;o!.over=i;}return .25;}
  case 'raid':case 'take':{
   if(q.pact[a.to]){q.pact[a.to]=o!.pact[i]=false;q.broken++;for(let k=0;k<w.p.length;k++)if(k!==i)warm(w.p[k],i,-.35,.1);}
   // force against a people who gave no cause is remembered by everyone who hears of it
   else if(q.grudge[a.to]<.25){const all=a.v==='take';q.broken+=all?1:.5;for(let k=0;k<w.p.length;k++)if(k!==i&&k!==a.to)warm(w.p[k],i,all?-.35:-.2,all?.15:.08);}
   warm(o!,i,-.5,.45);const won=rng()<oddsOf(w,i,a.to,craft.war)*(a.v==='raid'?1.1:1),hard=a.v==='take'?1:.4;
   q.pop*=1-(won?.05:.14)*hard;q.hold=clamp01(q.hold+(won?.06:-.14)*hard);q.arms*=1-(won?.15:.45)*hard;
   if(!won){o!.pop*=1-.05*hard;o!.arms*=1-.15*hard;return EFFORT*hard;}
   if(a.v==='raid'){for(const k of ['food','metal','wares'] as const){const n=o![k]*.35;o![k]-=n;q[k]+=n;}o!.pop*=.95;o!.arms*=.85;return EFFORT*hard;}
   q.pop+=o!.pop*.35;q.land+=o!.land*.6;q.room+=o!.room;q.wild+=o!.wild*.5;q.beds+=o!.beds*.6;if(o!.smith)q.smith=true;q.ore+=o!.ore;q.metal+=o!.metal*.6;q.food+=o!.food*.5;q.wares+=o!.wares*.5;q.towns+=o!.towns;q.tin+=o!.tin*.6;q.tinOre+=o!.tinOre;q.cash+=o!.cash*.6;q.prized=Math.max(q.prized,o!.prized);
   // the conquered do not love their new master; roads and settlers bind them, a far garrison does not
   q.hold=clamp01(q.hold-.35*(1-.5*q.road)*o!.pop/Math.max(1,q.pop));o!.alive=false;o!.pop=0;
   for(let k=0;k<w.p.length;k++)if(k!==i&&w.p[k].alive){warm(w.p[k],i,-.15,.12);if(w.p[k].over===a.to)w.p[k].over=i;}
   return EFFORT;}
  default:return 0;
 }
}
/** Half a year passes for one people: it eats what it grew, and grows or starves. */
export function live(w:Sketch,i:number,busy:number,rng:()=>number){
 const q=w.p[i];if(!q.alive)return;q.quiet--;const L=hands(q),bad=rng()<.1?.6+.25*q.water:.9+.2*rng();
 const fields=(q.land-q.cash)*(1+.12*q.water)+q.wild; // a ditch adds an eighth to a harvest; metal tools save hands, they do not make corn
 q.food+=Math.min(fields,Math.max(0,L*(1-busy)-.3*q.cash)*GRAIN)*bad-q.pop;q.food-=Math.max(0,q.food)*.08*(1-.8*q.store);
 q.land=Math.max(q.land,Math.min(q.room,q.land+.03*L));q.beds+=.02*L;q.wares+=.03*L+q.cash*q.prized*.45*(1+.4*q.road)*bad;q.water*=.985;q.road*=.985;q.store*=.99;
 // how the people feel about being ruled: fed, housed, proud and near their ruler, or hungry, overworked, crowded and far
 const ease=.42+.22*clamp01(q.food/(1.2*q.pop))+.18*q.renown/(q.renown+1.5)+.1*clamp01(q.wares/q.pop)-(busy>.3?.06:0)-(q.food<=0?.3:0)-(q.over>=0?.1:0);q.hold+=(clamp01(ease)-q.hold)*.25;
 if(q.hold<.3&&rng()<(.3-q.hold)*1.6){q.fallen++;q.hold=.5;q.wares*=.7;q.food*=.75;q.arms*=.8;if(q.towns>1){q.towns--;q.pop*=.8;q.land*=.8;q.room*=.75;q.beds*=.85;}} // thrown down; the outlying places go their own way
 // the people at home do not mind a new town; it is the far town that may go its own way, once there are more than one house can govern
 if(q.towns>2&&rng()<.03*(q.towns-2)*(1-.8*q.road)*(1.4-q.hold)){const k=.7/q.towns;q.towns--;q.pop*=1-k;q.land*=1-k;q.room*=1-k;q.wild*=1-k;q.beds*=1-k;}
 if(q.over>=0){const o=w.p[q.over];if(!o.alive)q.over=-1;else{for(const k of ['food','metal','wares'] as const){const n=Math.max(0,q[k])*.12;q[k]-=n;o[k]+=n;}warm(q,q.over,-.03,.05);if(might(q)*1.2>might(o))q.over=-1;}}
 if(q.food<0){q.pop-=Math.min(.35*q.pop,-q.food*.5);q.food=0;}
 else if(q.pop<q.beds&&q.food>.25*q.pop)q.pop=Math.min(q.beds,q.pop*(1.03+.1*clamp01(q.food/(1.5*q.pop)))); // well-fed homes fill faster
 q.food=Math.min(q.food,(2+2.5*q.store)*q.pop);q.tools*=.98;q.arms=Math.min(q.arms*.98,men(q)*1.8);if(q.pop<2){q.alive=false;q.pop=0;}
}
/** How the thinker expects another people to act: by its needs, its fears and its temper, with room for surprise. */
export function expectOf(w:Sketch,i:number,rng:()=>number):Act{
 const q=w.p[i],n=(v:Verb,to=-1):Act=>({v,to});
 if(q.food<.3*q.pop&&rng()<.8)return q.land+q.wild<q.pop*1.3?n('till'):n('rest');
 let prey=-1,best=0,fear=-1,dread=0;
 for(let j=0;j<w.p.length;j++){if(j===i||!w.p[j].alive||!q.met[j])continue;
  const pull=oddsOf(w,i,j)*(.35+.65*q.grudge[j]+.3*(1-clamp01(q.trust[j])))*(q.pact[j]?.1:1);if(pull>best){best=pull;prey=j;}
  const d=oddsOf(w,j,i)*(1-clamp01(q.trust[j]))*(q.pact[j]?.1:1);if(d>dread){dread=d;fear=j;}}
 const r=rng();
 if(prey>=0&&can(w,i,n('raid',prey))&&r<q.bold*best*.55)return n(rng()<.45?'raid':oddsOf(w,i,prey)>.65?'take':'demand',prey);
 if(fear>=0&&rng()<dread*.7){const friend=q.trust.findIndex((t,j)=>j!==i&&j!==fear&&w.p[j].alive&&t>.2&&!q.pact[j]);if(friend>=0&&rng()<.3)return n('pact',friend);return rng()<.6&&can(w,i,n('arm'))?n('arm'):can(w,i,n('wall'))?n('wall'):n('rest');}
 if(can(w,i,n('settle'))&&rng()<.08+.2*q.bold)return n('settle'); // others want the empty valley too
 const list=acts(w,i).filter(a=>!['raid','take','demand','trespass'].includes(a.v));return list[Math.floor(rng()*list.length)]??n('rest');
}
/** The luck of one imagined future: the same future deals the same luck to the same people in the same season whatever the ruler chooses, so that two choices are compared like for like. */
export type Luck=(depth:number,i:number)=>()=>number;
export const luckOf=(future:number):Luck=>(d,i)=>makeRng(Math.imul(future^Math.imul(d+1,0x9E3779B1)^Math.imul(i+1,0x85EBCA6B),0xC2B2AE35)>>>0);
/** Half a year for the whole sketch. */
export function halfYear(w:Sketch,me:number,mine:Act,craft:Craft,luck:Luck){
 for(let k=0;k<w.p.length;k++){const i=(me+k)%w.p.length;if(!w.p[i].alive)continue;const rng=luck(w.t??0,i),a=i===me?(can(w,i,mine)?mine:{v:'rest' as Verb,to:-1}):expectOf(w,i,rng);live(w,i,perform(w,i,a,i===me?craft:PLAIN_CRAFT,rng),rng);}
 w.t=(w.t??0)+1;
}
export type Outcome=Omit<Heart,'star'>;
/** How near a people is to winning by one road: 0 for a young people among equals, 1 when nobody could dispute it. The roads are scaled alike, so that none looks half won at the start. */
export function nearness(w:Sketch,i:number,star:Star):number{
 const q=w.p[i];if(!q.alive||q.over>=0)return 0;
 switch(star){
  case 'dominion':{let all=0,mine=q.pop;for(const o of w.p)if(o.alive){all+=o.pop;if(o!==q&&o.over===i)mine+=o.pop*.8;}const fair=1/w.p.length;return clamp01((.6*mine/Math.max(1,all)+.4*realmShare(w,i)-fair)/(1-fair))*.85+.15*q.pop/(q.pop+60);}
  case 'crossroads':{let n=0,f=0,rich=0,all=0;for(let j=0;j<w.p.length;j++){const o=w.p[j];if(!o.alive)continue;all+=o.wares+3*o.metal;if(j===i){rich=o.wares+3*o.metal;continue;}n++;f+=(o.pact[i]?.7:0)+.3*clamp01(o.trust[i]);}return n?(.55*f/n+.45*clamp01((rich/Math.max(1,all)-1/(n+1))*(n+1)/n))*(n/(n+1))*(.25+.75*q.pop/(q.pop+30)):0;}
  case 'escape':return .5*(q.reach??0)+.5*(.35*q.tools+.35*clamp01((q.wares+3*q.metal)/(1.5*q.pop))+.3*q.pop/(q.pop+60))*(.5+.5*q.hold);
  case 'plenty':return q.pop/(q.pop+60)*(.5+.3*clamp01(q.food/(1.6*q.pop))+.2*q.hold);
  default:return q.renown/(q.renown+2.5)*(.3+.7*q.pop/(q.pop+30));
 }
}
/** The road each people seems to be on: whichever it is furthest along. */
const lead=(w:Sketch,i:number)=>{let b=0;for(const s of w.last?LAST:NEARER)b=Math.max(b,nearness(w,i,s));return b;};
/** The ground a people calls its own, and its share of all that is held: rulers measure themselves against each other, never against what would be enough. */
const ground=(q:People)=>q.room+q.wild+6*q.towns;
export const realmShare=(w:Sketch,i:number)=>{let all=0;for(const o of w.p)if(o.alive)all+=ground(o);let mine=ground(w.p[i]);for(const o of w.p)if(o.alive&&o.over===i)mine+=.7*ground(o);return mine/Math.max(1,all);};
/** What a people can still become, beyond the years a ruler sees ahead: the grandchildren live on the ground taken now, and ground a neighbour has taken is lost to them. */
const roomToGrow=(w:Sketch,i:number)=>{const q=w.p[i],g=ground(q);let most=0;for(let j=0;j<w.p.length;j++)if(j!==i&&w.p[j].alive)most=Math.max(most,ground(w.p[j]));return .5*g/(g+90)+.5*g/(g+most+1);};
const race=(w:Sketch,me:number,star:Star)=>{let rival=0;for(let j=0;j<w.p.length;j++)if(j!==me&&w.p[j].alive&&w.p[j].over!==me)rival=Math.max(rival,lead(w,j));const n=nearness(w,me,star);return clamp01(.75*n+.25*(.5+n-rival));};
/** What a future looks like from the inside, each 0..1. */
export function outcome(w:Sketch,me:number,star:Star='plenty'):Outcome{
 const q=w.p[me];if(!q.alive)return{free:0,safe:0,people:0,might:0,plenty:0,renown:0,honour:0,rule:0,win:0};
 let people=0,power=0,dread=0,subjects=0;
 for(let j=0;j<w.p.length;j++){const o=w.p[j];if(!o.alive)continue;people+=o.pop;power+=might(o);if(j===me)continue;if(o.over===me)subjects++;dread=Math.max(dread,oddsOf(w,j,me)*(1-.8*clamp01(o.trust[me]))*(o.pact[me]?.25:1)*(.4+.6*o.bold));}
 return{free:q.over<0?1:.25,safe:1-dread,people:.3*q.pop/(q.pop+30)+.35*q.pop/Math.max(1,people)+.35*roomToGrow(w,me),might:clamp01(.4*might(q)/Math.max(.1,power)+.55*realmShare(w,me)+.2*subjects),
  plenty:clamp01(.35*q.food/(1.5*q.pop)+.35*q.tools+.3*(q.wares+3*q.metal)/(q.wares+3*q.metal+q.pop)),renown:q.renown/(q.renown+1.5),honour:1/(1+q.broken),rule:q.hold/(1+q.fallen),win:race(w,me,star)};
}
export const liking=(o:Outcome,h:Heart):number=>{let v=0,n=0;for(const k of KEYS){v+=o[k]*h[k];n+=h[k];}return v/n;};
/** Others as they might really be: the less is known and the poorer the judge, the wider the guesses. */
function guess(w:Sketch,me:number,blur:number,rng:()=>number):Sketch{
 const c=cloneSketch(w);if(blur<=0)return c;
 for(let j=0;j<c.p.length;j++){if(j===me)continue;const q=c.p[j],k=()=>Math.exp((rng()+rng()-1)*blur*1.6);const s=k();q.pop*=s;q.land*=s;q.beds*=s;q.arms*=k();q.food*=k();q.metal*=k();q.bold=clamp01(q.bold*k());}
 return c;
}
/** Instinct: a small network trained by self-play (scripts/train-instinct). It says what a seasoned ruler with this heart would probably do next; the search then thinks for itself. */
export const FEATURES={self:35,goal:12,aim:9};
const lg=(x:number)=>Math.log1p(Math.max(0,x));
export function senses(w:Sketch,me:number,h:Heart):number[]{
 const q=w.p[me],m=men(q);let n=0,dread=0,prey=0,subj=0,best=0;for(let j=0;j<w.p.length;j++){const o=w.p[j];if(j===me||!o.alive)continue;n++;if(o.over===me)subj++;const d=oddsOf(w,j,me)*(1-clamp01(o.trust[me]))*(o.pact[me]?.2:1);if(d>dread)dread=d;const a=oddsOf(w,me,j);if(a>prey)prey=a;best=Math.max(best,o.pop);}
 let t=0;for(const k of KEYS)t+=h[k];
 return [lg(q.pop)/4,q.food/(q.pop+1),(q.land+q.wild)/(q.pop+1),q.beds/(q.pop+1),lg(q.ore)/4,lg(q.metal)/3,q.wares/(q.pop+1),q.arms/(m+1),q.tools,q.walls,q.renown/(q.renown+1.5),lg(q.towns),+q.smith,+(q.over>=0),q.broken/(1+q.broken),Math.max(0,q.quiet)/4,q.hold,q.store,q.water,q.road,q.land/(q.room+1),q.prized,+q.river,lg(q.tin),lg(q.tinOre),n/4,dread,prey,subj/3,q.pop/(q.pop+best+1),+!!q.site,(q.site?.land??0)/10,(q.site?.wild??0)/10,lg(q.site?.ore??0)/4,q.site?.far??0,
  ...KEYS.map(k=>4*h[k]/t),...NEARER.map(s=>+(h.star===s))/* what the instinct was trained on */].slice(0,FEATURES.self+KEYS.length+NEARER.length);
}
export function regards(w:Sketch,me:number,a:Act):number[]{
 if(a.to<0)return NONE;const q=w.p[me],o=w.p[a.to];return [1,oddsOf(w,me,a.to),oddsOf(w,a.to,me),q.trust[a.to],o.trust[me],q.grudge[a.to],+q.pact[a.to],lg(o.pop)/4,lg(o.wares+3*o.metal)/4];
}
const NONE=[0,0,0,0,0,0,0,0,0];
export type Net={h:number;s:number[];v:number[];t:number[];b:number[];o:number[];vo:number[]};
let net:Net|undefined;export const teach=(n:Net|undefined)=>{net=n;};
/** How strongly each act comes to mind. */
export function urges(w:Sketch,me:number,h:Heart,list:readonly Act[]):number[]{
 const N=net!,H=N.h,x=senses(w,me,h),base=N.b.slice();for(let i=0;i<x.length;i++){const xi=x[i];if(xi)for(let k=0;k<H;k++)base[k]+=xi*N.s[i*H+k];}
 return list.map(a=>{const vi=VERBS.indexOf(a.v),t=regards(w,me,a);let y=N.vo[vi];for(let k=0;k<H;k++){let z=base[k]+N.v[vi*H+k];if(a.to>=0)for(let i=0;i<t.length;i++)z+=t[i]*N.t[i*H+k];if(z>0)y+=z*N.o[k];}return y;});
}
/** A ruler's own unconsidered habits, used to finish a future the search has not reached. */
const drift=(w:Sketch,me:number,rng:()=>number):Act=>{const q=w.p[me];if(q.food<.35*q.pop)return{v:q.land+q.wild<q.pop*1.3?'till':'rest',to:-1};const l=acts(w,me);return l[Math.floor(rng()*l.length)];};
/** The line of steps that comes to mind at once, before any thinking. */
export function instinct(start:Sketch,me:number,h:Heart,steps:number,luck:Luck):Act[]{
 const w=cloneSketch(start),out:Act[]=[];if(!net)return out;
 for(let d=0;d<steps&&w.p[me].alive;d++){const l=acts(w,me),u=urges(w,me,h,l);let k=0;for(let i=1;i<u.length;i++)if(u[i]>u[k])k=i;out.push(l[k]);halfYear(w,me,l[k],PLAIN_CRAFT,luck);}
 return out;
}
type Node={n:number;sum:number;kids:Map<string,{a:Act;node:Node}>};
export type Plan={steps:Act[];value:number;expect:Outcome;futures:number;/** the best line that begins differently, for comparison */other?:{a:Act;value:number}};
/** Think. Resumable: call `think(n)` until `left` is 0, so that no single moment of the game pays for a long thought.
 * The plan is thought out one step at a time: once the first step is settled, the ruler imagines itself having taken it, and thinks afresh about the next. */
export function thinker(start:Sketch,me:number,heart:Heart,mind:Mindset,craft:Craft,seed:number){
 const rng=makeRng(seed),stages=Math.max(1,Math.min(6,mind.ahead-1)),share=Math.ceil(mind.futures/(stages+2)),whole=mind.ahead*(mind.ahead+1)/2;
 const settled:Act[]=[];let node0:Node={n:0,sum:0,kids:new Map()},due=share*3,left=share*3+share*(stages-1),low=1,high=0,first:Node|undefined;
 const luck:Luck=()=>rng;
 const one=()=>{
  const w=guess(start,me,mind.blur,rng),path=[node0];let node=node0,grown=false,sum=0;
  for(let d=0;d<mind.ahead&&w.p[me].alive;d++){
   let a:Act;
   if(d<settled.length)a=settled[d];
   else if(!grown){
    const list=acts(w,me),fresh=list.filter(x=>!node.kids.has(keyOf(x)));
    // widen slowly: a branch must have been thought about before every variation on it is tried
    if(fresh.length&&node.kids.size<1+Math.ceil(2.2*Math.sqrt(node.n))){a=fresh[Math.floor(rng()*fresh.length)];const kid={a,node:{n:0,sum:0,kids:new Map()}};node.kids.set(keyOf(a),kid);node=kid.node;path.push(node);grown=true;}
    else{let best=-Infinity,pick:{a:Act;node:Node}|undefined;const span=Math.max(.02,high-low);
     for(const x of list){const k=node.kids.get(keyOf(x));if(!k)continue;const u=(k.node.sum/k.node.n-low)/span+.6*Math.sqrt(Math.log(node.n+1)/k.node.n);if(u>best){best=u;pick=k;}}
     if(!pick){a=drift(w,me,rng);grown=true;}else{a=pick.a;node=pick.node;path.push(node);}}
   }else a=drift(w,me,rng);
   halfYear(w,me,a,craft,luck);sum+=(d+1)*liking(outcome(w,me,heart.star),heart); // where things end up counts for more than the road there; a people that has died has nothing for the rest
  }
  const v=sum/whole;low=Math.min(low,v);high=Math.max(high,v);for(const x of path){x.n++;x.sum+=v;}
 };
 const settle=()=>{const k=[...node0.kids.values()].sort((x,y)=>y.node.n-x.node.n)[0];first??=node0;if(!k){left=0;return;}settled.push(k.a);node0=k.node;due=share;};
 /** One line played out in imagined world k. World k has the same neighbours and the same luck whatever line is tried in it, so lines are compared like for like. */
 const value=(steps:readonly Act[],k:number)=>{const s=(seed+Math.imul(k+1,0x9E3779B1))>>>0,w=guess(start,me,mind.blur,makeRng(s^0x1234567)),fate=makeRng(s^0x51ed27),L=luckOf(s);let sum=0;
  for(let d=0;d<mind.ahead&&w.p[me].alive;d++){halfYear(w,me,steps[d]??drift(w,me,fate),craft,L);sum+=(d+1)*liking(outcome(w,me,heart.star),heart);}return sum/whole;};
 const every:Act[]=VERBS.flatMap(v=>AIMED.includes(v)?start.p.map((_,to):Act=>({v,to})).filter(a=>a.to!==me):[{v,to:-1} as Act]);
 /** The second look: at each step, what if something else were done here? Better answers replace the first thought. */
 function* reconsider():Generator<void,void,void>{
  const few=Math.max(4,Math.round(mind.futures/160)),many=few*4;let budget=mind.futures,mine:number[]=[];
  const at=function*(steps:readonly Act[],k0:number,k1:number,out:number[]){for(let k=k0;k<k1;k++){out[k]=value(steps,k);budget--;yield;}};
  const mean=(x:readonly number[],n:number)=>{let s=0;for(let i=0;i<n;i++)s+=x[i];return s/n;};
  yield* at(settled,0,many,mine);
  // is what first came to mind better than what was reasoned out?
  const first=instinct(guess(start,me,mind.blur,makeRng(seed^0x77aa)),me,heart,settled.length||stages,luckOf(seed^0x3c3c));
  if(first.length){const v:number[]=[];yield* at(first,0,many,v);if(mean(v,many)>mean(mine,many)){settled.splice(0,settled.length,...first);mine=v;}}
  for(let pass=0;pass<2;pass++){let moved=false;
   for(let i=0;i<settled.length;i++){
    if(budget<=0)return;
    const tries:{steps:Act[];v:number[]}[]=[];
    for(const a of every){if(keyOf(a)===keyOf(settled[i])||i===0&&!can(start,me,a))continue;const steps=settled.map((q,j)=>j===i?a:q),v:number[]=[];yield* at(steps,0,few,v);tries.push({steps,v});}
    tries.sort((x,y)=>mean(y.v,few)-mean(x.v,few));
    for(const x of tries.slice(0,3))yield* at(x.steps,few,many,x.v);
    const best=tries.slice(0,3).sort((x,y)=>mean(y.v,many)-mean(x.v,many))[0];
    if(best&&mean(best.v,many)>mean(mine,many)+.001){settled.splice(0,settled.length,...best.steps);mine=best.v;moved=true;}
   }
   if(!moved)return;
  }
 }
 let second:Generator<void,void,void>|undefined,done=false;
 return{get left(){return done?0:left+1;},think(n:number){for(;n>0&&!done;n--){if(left>0){one();left--;if(--due<=0||left===0)settle();}else done=!!(second??=reconsider()).next().done;}return done?0:left+1;},
  plan():Plan{
   const f=first??node0,firsts=[...f.kids.values()].sort((x,y)=>y.node.n-x.node.n),lead=settled[0]?f.kids.get(keyOf(settled[0])):firsts[0],alt=firsts.filter(x=>x!==lead&&x.node.n>4).slice(0,4).sort((x,y)=>y.node.sum/y.node.n-x.node.sum/x.node.n)[0];
   return{steps:settled.slice(),value:lead?lead.node.sum/lead.node.n:0,expect:forecastOf(start,me,settled,craft,mind,seed^0x5bd1,40,heart.star).mean,futures:f.n,...(alt?{other:{a:alt.a,value:alt.node.sum/alt.node.n}}:{})};
  }};
}
/** Play one given line many times and average how it ends. */
export function forecastOf(start:Sketch,me:number,steps:readonly Act[],craft:Craft,mind:Mindset,seed:number,times:number,star?:Star){
 const mean:Outcome={free:0,safe:0,people:0,might:0,plenty:0,renown:0,honour:0,rule:0,win:0},rng=makeRng(seed);let alive=0;
 for(let t=0;t<times;t++){const w=guess(start,me,mind.blur,rng),luck=luckOf(seed+t);for(let d=0;d<Math.max(steps.length,Math.min(mind.ahead,4));d++)halfYear(w,me,steps[d]??{v:'rest',to:-1},craft,luck);const o=outcome(w,me,star);for(const k of KEYS)mean[k]+=o[k]/times;if(w.p[me].alive)alive+=1/times;}
 return{mean,alive};
}
/** Which road can this people actually win by? Each is imagined well ahead with a seasoned ruler's instinct, against rivals running their own; a ruler leans to what it loves and does not change its mind for nothing. */
export function chooseStar(start:Sketch,me:number,heart:Heart,craft:Craft,mind:Mindset,seed:number,now?:Star):{star:Star;hope:number;near:number}{
 const t=heart.might+heart.plenty+heart.honour+heart.people+heart.renown||1,love:Record<Star,number>={dominion:heart.might/t,crossroads:.5*(heart.plenty+heart.honour)/t,plenty:heart.people/t,legacy:heart.renown/t,escape:.5*(heart.people+heart.renown+heart.honour)/t};
 let best={star:now??'plenty' as Star,hope:-1,near:0},top=-1;
 for(const star of start.last?LAST:NEARER){const h={...heart,star},plan=instinct(start,me,h,12,luckOf(seed)),w=forecastOf(start,me,plan,craft,mind,seed,16,star).mean.win,near=nearness(start,me,star),v=w+.6*love[star]+(star===now?.05:0);if(v>top){top=v;best={star,hope:w,near};}}
 return best;
}
/** What a step is FOR: imagine the same line without it and see what is lost, and which later steps stop working. Nothing here is a stock phrase tied to a verb. */
export type Purpose={step:number;/** outcomes this step protects or raises, strongest first */gains:{k:keyof Outcome;d:number}[];/** later steps that depend on it */enables:number[]};
export function purposes(start:Sketch,me:number,plan:Plan,heart:Heart,craft:Craft,mind:Mindset,seed:number):Purpose[]{const w=purposeParts(start,me,plan,heart,craft,mind,seed);for(;;){const r=w.next();if(r.done)return r.value;}}
/** The same, with a rest after each step. */
export function* purposeParts(start:Sketch,me:number,plan:Plan,heart:Heart,craft:Craft,mind:Mindset,seed:number):Generator<void,Purpose[]>{
 const full=forecastOf(start,me,plan.steps,craft,mind,seed,140,heart.star).mean;
 const works=(steps:readonly Act[])=>{const ok=steps.map(()=>0),rng=makeRng(seed);for(let t=0;t<24;t++){const w=guess(start,me,mind.blur,rng),luck=luckOf(seed+t);steps.forEach((a,i)=>{if(can(w,me,a))ok[i]+=1/24;halfYear(w,me,a,craft,luck);});}return ok;};
 const base=works(plan.steps),out:Purpose[]=[];
 for(let i=0;i<plan.steps.length;i++){yield;const cut=plan.steps.map((a,j)=>j===i?{v:'rest' as Verb,to:-1}:a),without=forecastOf(start,me,cut,craft,mind,seed,140,heart.star).mean,ok=works(cut);
  out.push({step:i,gains:KEYS.map(k=>({k,d:(full[k]-without[k])*heart[k]})).filter(x=>x.d>.006).sort((a,b)=>b.d-a.d),enables:base.flatMap((b,j)=>j>i&&b-ok[j]>.25?[j]:[])});}
 return out;
}
