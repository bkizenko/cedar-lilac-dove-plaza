/** How a ruler thinks, pure core. The code below says how the world works. It never says what to want or what to do.
 *  SKETCH   a small picture of the known peoples: mouths, fields, ore, metal, arms, who trusts whom. Other peoples appear as this ruler BELIEVES them to be.
 *  VERBS    what a people can do in half a year, with what it costs and what it changes. No verb is worth anything in itself.
 *  THINK    the ruler plays its own choices forward through hundreds of imagined futures, in which the others act too and luck varies, and keeps the line that
 *           led to the futures it would most like to live in (open-loop tree search). Uses for a thing are therefore found, never assigned.
 *  WHY      the reason for a step is measured by imagining the same future without it.
 * Skill is how many futures, how far ahead, and how well others are judged. What is learned from being wrong is held in `Craft` (own yields) and `boldOf` (others' temper).
 * No Game import, no Math.random, no clock. */
import {clamp01,makeRng} from '../rulerCore';

export type People={id:number;/** persons */pop:number;/** stores, in half-years of one person's food */food:number;/** persons the fields can feed */land:number;/** persons the wild can feed */wild:number;beds:number;
 /** metal in the ground they can dig */ore:number;metal:number;/** timber, stone and made wares */wares:number;arms:number;/** 0..1 of hands with metal tools */tools:number;walls:number;renown:number;towns:number;/** knows how to work metal into arms */smith:boolean;
 /** index of the people that rules them, or -1 */over:number;alive:boolean;/** 0..1 how ready to use force */bold:number;broken:number;/** 0 near .. 1 far, from the thinker */far:number;trust:number[];grudge:number[];pact:boolean[];met:boolean[];/** whose hall we could march on: seen, and no truce in the way */seat:boolean[];/** half-years before any host may be raised */quiet:number};
export type Sketch={p:People[];/** half-years imagined so far */t?:number;/** what the thinker has lately tried and failed at, and the half-year until which it would not count on it */shut?:Record<string,number>};
/** What this people has learned about its own hands: 1 is as expected. */
export type Craft={till:number;dig:number;search:number;war:number;trade:number};
export const PLAIN_CRAFT:Craft={till:1,dig:1,search:1,war:1,trade:1};
export const VERBS=['till','house','craft','search','dig','trespass','arm','tools','wall','buyMetal','buyFood','gift','pact','demand','raid','take','settle','build','master','rest'] as const;
export type Verb=typeof VERBS[number];
export const AIMED:readonly Verb[]=['trespass','buyMetal','buyFood','gift','pact','demand','raid','take'];
export type Act={v:Verb;to:number};
/** What makes a future good to live in, for this ruler: weights over outcomes, never over acts. */
export type Heart={free:number;safe:number;people:number;might:number;plenty:number;renown:number;honour:number};
export type Mindset={/** futures imagined */futures:number;/** half-years looked ahead */ahead:number;/** 0..1 error in judging others */blur:number};

const GRAIN=3.4,EFFORT=.35;
export const hands=(q:People)=>.6*q.pop*(1+.35*q.tools);
const men=(q:People)=>.35*.6*q.pop;
export const might=(q:People)=>men(q)*.55+Math.min(q.arms,men(q)*1.6);
export function defence(w:Sketch,i:number,against:number){
 const q=w.p[i];let d=might(q)*(1.2+.4*q.walls);
 for(let k=0;k<w.p.length;k++)if(k!==i&&k!==against&&w.p[k].alive&&q.pact[k]&&!w.p[k].pact[against])d+=.55*might(w.p[k]);
 return d;
}
const reachOf=(w:Sketch,i:number,j:number)=>1-.35*Math.max(w.p[i].far,w.p[j].far);
export const oddsOf=(w:Sketch,i:number,j:number,craft=1)=>{const a=might(w.p[i])*reachOf(w,i,j)*craft,d=Math.max(.4,defence(w,j,i));return 1/(1+Math.pow(d/Math.max(.1,a),3));};
export const cloneSketch=(w:Sketch):Sketch=>({t:w.t??0,...(w.shut?{shut:w.shut}:{}),p:w.p.map(q=>({...q,trust:q.trust.slice(),grudge:q.grudge.slice(),pact:q.pact.slice(),met:q.met.slice(),seat:q.seat.slice()}))});
const warm=(q:People,k:number,trust:number,grudge:number)=>{q.trust[k]=Math.max(-1,Math.min(1,q.trust[k]+trust));q.grudge[k]=Math.max(0,Math.min(1,q.grudge[k]+grudge));};
const spareFood=(q:People)=>Math.max(0,q.food-.8*q.pop);

export const keyOf=(a:Act)=>a.v+(a.to>=0?a.to:'');
/** A host needs enough grown people to spare, a season when war is thinkable, and a hall to march on. */
const host=(q:People,to:number)=>q.quiet<=0&&.6*q.pop>=8&&q.seat[to];
export function can(w:Sketch,i:number,a:Act):boolean{
 const q=w.p[i],o=a.to>=0?w.p[a.to]:undefined;if(!q.alive)return false;
 if(i===0&&w.shut&&(w.shut[keyOf(a)]??0)>(w.t??0))return false;
 if(o&&(!o.alive||a.to===i||!q.met[a.to]))return false;
 switch(a.v){
  case 'dig':return q.ore>=1;case 'tools':return q.smith&&q.metal>=1&&q.tools<.95;case 'search':return true;
  case 'house':return q.beds<q.pop*1.8;case 'till':return q.land+q.wild<q.pop*2.2;case 'wall':return q.walls<1.5;case 'build':return q.wares>=6;
  case 'settle':return q.pop>=18&&q.food>.5*q.pop&&q.towns<6;case 'arm':return q.arms<men(q)*1.6;case 'master':return !q.smith&&q.metal>=1.5&&q.wares>=4&&q.food>.35*q.pop;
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
 const q=w.p[i],L=hands(q),work=EFFORT*L,o=a.to>=0?w.p[a.to]:undefined;
 switch(a.v){
  case 'till':q.land+=work*.9*craft.till;return EFFORT;
  case 'house':{const m=Math.min(q.wares,work*.5);q.wares-=m;q.beds+=work*.7+m;return EFFORT;}
  case 'craft':q.wares+=work*.8;return EFFORT;
  case 'search':if(rng()<.4*craft.search)q.ore+=30;{const k=q.seat.findIndex((s,j)=>!s&&j!==i&&w.p[j].alive);if(k>=0&&rng()<.35)q.seat[k]=true;}return .15;
  case 'dig':{const m=Math.min(q.ore,work*.6*craft.dig);q.ore-=m;q.metal+=m;return EFFORT;}
  case 'trespass':{const m=Math.min(o!.ore,work*.5*craft.dig);o!.ore-=m;q.metal+=m;q.broken+=.1;warm(o!,i,-.2,.25);return EFFORT;}
  case 'arm':{const room=men(q)*1.6-q.arms,m=q.smith?Math.min(q.metal,work*.6,room):0;q.metal-=m;q.arms+=m+Math.min(room-m,work*.1);return EFFORT*.8;}
  case 'tools':{const per=.35*L,m=Math.min(q.metal,work*.6,(1-q.tools)*per);q.metal-=m;q.tools=Math.min(1,q.tools+m/Math.max(1,per));return EFFORT*.6;}
  case 'wall':{const m=Math.min(q.wares,work*.5);q.wares-=m;q.walls=Math.min(1.5,q.walls+(work*.5+m)/(10+.5*q.pop));return EFFORT;}
  case 'build':{const m=Math.min(q.wares,work);q.wares-=m;q.renown+=m/20/(1+q.renown);return EFFORT;}
  case 'settle':q.land+=6;q.wild+=6;q.beds+=6;q.food-=.3*q.pop;q.towns++;return EFFORT;
  case 'master':q.wares-=4;q.metal-=1.4;if(rng()<.7)q.smith=true;return EFFORT*.6; // the first metal is spent finding out how
  case 'gift':{const f=spareFood(q);if(q.wares>=3){const n=Math.min(6,q.wares*.5);q.wares-=n;o!.wares+=n;}else if(f>=4){q.food-=4;o!.food+=4;}else{q.metal-=2;o!.metal+=2;}
   warm(o!,i,.22,-.2);warm(q,a.to,.06,-.05);return .08;}
  case 'pact':{const shared=w.p.some((k,x)=>x!==i&&x!==a.to&&k.alive&&might(k)>might(o!)&&o!.trust[x]<0);if(rng()<clamp01(o!.trust[i]+(shared?.35:0))){q.pact[a.to]=o!.pact[i]=true;warm(o!,i,.15,-.1);warm(q,a.to,.15,-.1);}return .05;}
  case 'buyMetal':case 'buyFood':{
   if(rng()>clamp01(.55+.45*o!.trust[i])*craft.trade)return .08;
   if(a.v==='buyMetal'){let pay=Math.min(o!.metal*3*.7,Math.max(q.wares,spareFood(q)),18);if(q.wares>=spareFood(q)){q.wares-=pay;o!.wares+=pay;}else{q.food-=pay;o!.food+=pay;}q.metal+=pay/3;o!.metal-=pay/3;}
   else{let pay=Math.min(spareFood(o!)*.7,Math.max(q.wares,q.metal*3),18);if(q.wares>=q.metal*3){q.wares-=pay;o!.wares+=pay;}else{q.metal-=pay/3;o!.metal+=pay/3;}q.food+=pay;o!.food-=pay;}
   warm(q,a.to,.06,-.04);warm(o!,i,.08,-.05);return .12;}
  case 'demand':{const odds=oddsOf(w,i,a.to,craft.war);if(q.grudge[a.to]<.25)q.broken+=.2;warm(o!,i,-.3,.3);if(rng()<clamp01((odds-.55)*2.2)){if(q.over===a.to)q.over=-1;o!.over=i;}return .25;}
  case 'raid':case 'take':{
   if(q.pact[a.to]){q.pact[a.to]=o!.pact[i]=false;q.broken++;for(let k=0;k<w.p.length;k++)if(k!==i)warm(w.p[k],i,-.35,.1);}
   // force against a people who gave no cause is remembered by everyone who hears of it
   else if(q.grudge[a.to]<.25){const all=a.v==='take';q.broken+=all?1:.5;for(let k=0;k<w.p.length;k++)if(k!==i&&k!==a.to)warm(w.p[k],i,all?-.35:-.2,all?.15:.08);}
   warm(o!,i,-.5,.45);const won=rng()<oddsOf(w,i,a.to,craft.war)*(a.v==='raid'?1.1:1),hard=a.v==='take'?1:.4;
   q.pop*=1-(won?.05:.14)*hard;q.arms*=1-(won?.15:.45)*hard;
   if(!won){o!.pop*=1-.05*hard;o!.arms*=1-.15*hard;return EFFORT*hard;}
   if(a.v==='raid'){for(const k of ['food','metal','wares'] as const){const n=o![k]*.35;o![k]-=n;q[k]+=n;}o!.pop*=.95;o!.arms*=.85;return EFFORT*hard;}
   q.pop+=o!.pop*.35;q.land+=o!.land*.6;q.wild+=o!.wild*.5;q.beds+=o!.beds*.6;if(o!.smith)q.smith=true;q.ore+=o!.ore;q.metal+=o!.metal*.6;q.food+=o!.food*.5;q.wares+=o!.wares*.5;q.towns+=o!.towns;o!.alive=false;o!.pop=0;
   for(let k=0;k<w.p.length;k++)if(k!==i&&w.p[k].alive){warm(w.p[k],i,-.15,.12);if(w.p[k].over===a.to)w.p[k].over=i;}
   return EFFORT;}
  default:return 0;
 }
}
/** Half a year passes for one people: it eats what it grew, and grows or starves. */
export function live(w:Sketch,i:number,busy:number,rng:()=>number){
 const q=w.p[i];if(!q.alive)return;q.quiet--;const L=hands(q),bad=rng()<.1?.6:.9+.2*rng();
 q.food+=Math.min(q.land+q.wild,L*(1-busy)*GRAIN)*bad-q.pop;q.land+=.03*L;q.beds+=.02*L;q.wares+=.03*L;
 if(q.over>=0){const o=w.p[q.over];if(!o.alive)q.over=-1;else{for(const k of ['food','metal','wares'] as const){const n=Math.max(0,q[k])*.12;q[k]-=n;o[k]+=n;}warm(q,q.over,-.03,.05);if(might(q)*1.2>might(o))q.over=-1;}}
 if(q.food<0){q.pop-=Math.min(.35*q.pop,-q.food*.5);q.food=0;}
 else if(q.pop<q.beds&&q.food>.25*q.pop)q.pop=Math.min(q.beds,q.pop*(1.03+.1*clamp01(q.food/(1.5*q.pop)))); // well-fed homes fill faster
 q.food=Math.min(q.food,3.5*q.pop);q.tools*=.98;q.arms=Math.min(q.arms*.98,men(q)*1.8);if(q.pop<2){q.alive=false;q.pop=0;}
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
export type Outcome=Heart;
/** What a future looks like from the inside, each 0..1. */
export function outcome(w:Sketch,me:number):Outcome{
 const q=w.p[me];if(!q.alive)return{free:0,safe:0,people:0,might:0,plenty:0,renown:0,honour:0};
 let people=0,power=0,dread=0,subjects=0;
 for(let j=0;j<w.p.length;j++){const o=w.p[j];if(!o.alive)continue;people+=o.pop;power+=might(o);if(j===me)continue;if(o.over===me)subjects++;dread=Math.max(dread,oddsOf(w,j,me)*(1-.8*clamp01(o.trust[me]))*(o.pact[me]?.25:1)*(.4+.6*o.bold));}
 return{free:q.over<0?1:.25,safe:1-dread,people:.5*q.pop/(q.pop+30)+.5*q.pop/Math.max(1,people),might:clamp01(.8*might(q)/Math.max(.1,power)+.2*subjects),
  plenty:clamp01(.35*q.food/(1.5*q.pop)+.35*q.tools+.3*(q.wares+3*q.metal)/(q.wares+3*q.metal+q.pop)),renown:q.renown/(q.renown+1.5),honour:1/(1+q.broken)};
}
const KEYS=['free','safe','people','might','plenty','renown','honour'] as const;
export const liking=(o:Outcome,h:Heart)=>{let v=0,n=0;for(const k of KEYS){v+=o[k]*h[k];n+=h[k];}return v/n;};
/** Others as they might really be: the less is known and the poorer the judge, the wider the guesses. */
function guess(w:Sketch,me:number,blur:number,rng:()=>number):Sketch{
 const c=cloneSketch(w);if(blur<=0)return c;
 for(let j=0;j<c.p.length;j++){if(j===me)continue;const q=c.p[j],k=()=>Math.exp((rng()+rng()-1)*blur*1.6);const s=k();q.pop*=s;q.land*=s;q.beds*=s;q.arms*=k();q.food*=k();q.metal*=k();q.bold=clamp01(q.bold*k());}
 return c;
}
/** A ruler's own unconsidered habits, used to finish a future the search has not reached. */
const drift=(w:Sketch,me:number,rng:()=>number):Act=>{const q=w.p[me];if(q.food<.35*q.pop)return{v:q.land+q.wild<q.pop*1.3?'till':'rest',to:-1};const l=acts(w,me);return l[Math.floor(rng()*l.length)];};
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
   halfYear(w,me,a,craft,luck);sum+=(d+1)*liking(outcome(w,me),heart); // where things end up counts for more than the road there; a people that has died has nothing for the rest
  }
  const v=sum/whole;low=Math.min(low,v);high=Math.max(high,v);for(const x of path){x.n++;x.sum+=v;}
 };
 const settle=()=>{const k=[...node0.kids.values()].sort((x,y)=>y.node.n-x.node.n)[0];first??=node0;if(!k){left=0;return;}settled.push(k.a);node0=k.node;due=share;};
 /** One line played out in imagined world k. World k has the same neighbours and the same luck whatever line is tried in it, so lines are compared like for like. */
 const value=(steps:readonly Act[],k:number)=>{const s=(seed+Math.imul(k+1,0x9E3779B1))>>>0,w=guess(start,me,mind.blur,makeRng(s^0x1234567)),fate=makeRng(s^0x51ed27),L=luckOf(s);let sum=0;
  for(let d=0;d<mind.ahead&&w.p[me].alive;d++){halfYear(w,me,steps[d]??drift(w,me,fate),craft,L);sum+=(d+1)*liking(outcome(w,me),heart);}return sum/whole;};
 const every:Act[]=VERBS.flatMap(v=>AIMED.includes(v)?start.p.map((_,to):Act=>({v,to})).filter(a=>a.to!==me):[{v,to:-1} as Act]);
 /** The second look: at each step, what if something else were done here? Better answers replace the first thought. */
 function* reconsider():Generator<void,void,void>{
  const few=Math.max(4,Math.round(mind.futures/160)),many=few*4;let budget=mind.futures,mine:number[]=[];
  const at=function*(steps:readonly Act[],k0:number,k1:number,out:number[]){for(let k=k0;k<k1;k++){out[k]=value(steps,k);budget--;yield;}};
  const mean=(x:readonly number[],n:number)=>{let s=0;for(let i=0;i<n;i++)s+=x[i];return s/n;};
  yield* at(settled,0,many,mine);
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
   return{steps:settled.slice(),value:lead?lead.node.sum/lead.node.n:0,expect:forecastOf(start,me,settled,craft,mind,seed^0x5bd1,40).mean,futures:f.n,...(alt?{other:{a:alt.a,value:alt.node.sum/alt.node.n}}:{})};
  }};
}
/** Play one given line many times and average how it ends. */
export function forecastOf(start:Sketch,me:number,steps:readonly Act[],craft:Craft,mind:Mindset,seed:number,times:number){
 const mean:Outcome={free:0,safe:0,people:0,might:0,plenty:0,renown:0,honour:0},rng=makeRng(seed);let alive=0;
 for(let t=0;t<times;t++){const w=guess(start,me,mind.blur,rng),luck=luckOf(seed+t);for(let d=0;d<Math.max(steps.length,Math.min(mind.ahead,4));d++)halfYear(w,me,steps[d]??{v:'rest',to:-1},craft,luck);const o=outcome(w,me);for(const k of KEYS)mean[k]+=o[k]/times;if(w.p[me].alive)alive+=1/times;}
 return{mean,alive};
}
/** What a step is FOR: imagine the same line without it and see what is lost, and which later steps stop working. Nothing here is a stock phrase tied to a verb. */
export type Purpose={step:number;/** outcomes this step protects or raises, strongest first */gains:{k:keyof Outcome;d:number}[];/** later steps that depend on it */enables:number[]};
export function purposes(start:Sketch,me:number,plan:Plan,heart:Heart,craft:Craft,mind:Mindset,seed:number):Purpose[]{
 const full=forecastOf(start,me,plan.steps,craft,mind,seed,140).mean;
 const works=(steps:readonly Act[])=>{const ok=steps.map(()=>0),rng=makeRng(seed);for(let t=0;t<24;t++){const w=guess(start,me,mind.blur,rng),luck=luckOf(seed+t);steps.forEach((a,i)=>{if(can(w,me,a))ok[i]+=1/24;halfYear(w,me,a,craft,luck);});}return ok;};
 const base=works(plan.steps);
 return plan.steps.map((_,i)=>{const cut=plan.steps.map((a,j)=>j===i?{v:'rest' as Verb,to:-1}:a),without=forecastOf(start,me,cut,craft,mind,seed,140).mean,ok=works(cut);
  return{step:i,gains:KEYS.map(k=>({k,d:(full[k]-without[k])*heart[k]})).filter(x=>x.d>.006).sort((a,b)=>b.d-a.d),enables:base.flatMap((b,j)=>j>i&&b-ok[j]>.25?[j]:[])};});
}
