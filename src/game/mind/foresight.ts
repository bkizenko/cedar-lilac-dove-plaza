/** Foresight, pure core: a people looks some seasons ahead and asks of every work it could begin "how much better do we live with it than without it?"
 *
 *  Nothing here says what is good to build. The village is a small sketch (mouths, hands, meals, raw food, timber, rock, beds, coats, tools, an unclosed wall), the
 *  seasons are played through it, and a work is only a change to that sketch which costs goods and hands first. So:
 *   - a full larder makes one more field worth nothing, and the hands it frees go to whatever is scarce now. Nobody had to write "when food is plentiful, quarry".
 *   - a wall protects when it is closed. What is already standing is paid for, so the last sections are cheap and win over anything new: a people ends what it starts.
 *   - a work that comes too late for the winter is worth what it brings afterwards, less what its hands would have done meanwhile.
 *  Food is counted in season-meals (one person's food for one season), work in hand-seconds. No Game import, no clock, no chance. */
export const KINDS=['field','home','store','smoke','fire','mill','quarry','tools','clothes','wall','arms','tower','haul','pasture','learn','water','town'] as const;
export type Kind=typeof KINDS[number];
export type Village={/** 0 spring .. 3 winter, the season under way */phase:number;/** share of it still to come */left:number;/** seconds in a season */season:number;
 mouths:number;hands:number;/** season-meals */ready:number;raw:number;/** raw food the fires turn into meals in a season */fires:number;
 wood:number;stone:number;/** hand-seconds to bring in one */log:number;rock:number;/** known timber and rock near home; when it is gone the way is three times as long */woodNear:number;stoneNear:number;
 /** logs a person burns in a mild season; twice that in winter */fuel:number;
 plots:number;/** season-meals a plot brings at harvest */yield:number;/** share of the crop that is grain and wants a fire; roots and pulses are eaten as they are */grain:number;/** hand-seconds of sowing and care a plot takes in a year */till:number;/** 0..1 how well the standing crop was kept so far */kept?:number;/** hand-seconds to reap and carry in a season-meal */reap:number;/** ground and seed for this many more */room:number;/** season-meals one hand gathers wild in a season, and what the wild gives all together */wild:number;wildMost:number;
 beds:number;/** 0..1 of the people with a coat */dressed:number;/** season-meals kept out of the wet, and the share lost in a season under a roof and in the open */keep:number;rot:number;open:number;
 /** 0..1 of the hands with a good tool */tools:number;/** 0..1 */wear:number;/** 0..1 closed share of the wall */ring:number;arms:number;towers:number;/** raids to be expected in a season, and men in one */raids:number;band:number;
 /** what cold and hunger do here, 1 ordinary */harm:number;/** children raised in a season, share of the people, when there is bread and a bed */births:number;/** work that everything done here is worth more by */skill:number;/** share of the working day lost to carrying */carry:number;herd:number;/** 0..1 thirst: people short of clean water */dry:number;towns:number};
export type Work={kind:Kind;/** how much of it one round of this work brings: plots, beds, season-meals of room ... */size:number;wood:number;stone:number;/** seeds and other goods in store already */food?:number;/** hand-seconds on the site itself */toil:number;/** already under way: what is asked for is only what is left */begun?:boolean;/** cannot be begun now */shut?:string;/** what the game calls it */as?:string};
/** What this people counts as living well. Character and government change these weights, never the facts. */
export type Regard={/** how much a season later still counts, .8 .. .97 */patience:number;/** the harm of a raid, in its own eyes */fear:number;/** what one more mouth is worth beside the well-being of those there are */grow:number;/** stores, tools and buildings left at the end */thrift:number;/** the worst off count more than the rest */care:number;/** knowing more, standing higher */reach:number};
export const PLAIN_REGARD:Regard={patience:.9,fear:1,grow:1,thrift:1,care:1,reach:1};
/** What was learned: 1 is as first believed. `gives` scales the good a kind of work does, `takes` the hands it asks. */
export type Lesson={gives:number;takes:number;/** how often it was put to the test */tries?:number};export type Lessons=Partial<Record<Kind,Lesson>>;
export const LOOK={seasons:8,/** share of a season a grown person works */day:.62,/** hand-seconds at the fire for a season-meal, set by the caller through `fires` */cook:.1,/** plans are followed this deep */deep:4,/** a work must better the years ahead by this much for every head to be begun at all: a season in a hundred lived well */least:.01,/** what is in hand is kept unless another is better by this much */hold:1.12} as const;

const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
/** What the finished work changes. `gives` is what experience says of it. */
export function done(v:Village,w:Work,gives=1):void{
 const n=w.size*gives;
 switch(w.kind){
  case 'field':{const k=Math.min(n,v.room);v.plots+=k;v.room-=k;break;}
  case 'home':v.beds+=n;break;
  case 'store':v.keep+=n;break;
  case 'smoke':v.rot*=1-.35*clamp(gives,0,1.5);v.open*=1-.35*clamp(gives,0,1.5);break;
  case 'fire':v.fires+=n;break;
  case 'mill':v.fires+=n;break;
  case 'quarry':v.rock*=1-clamp(.45*gives,0,.7);v.stoneNear+=n;break;
  case 'tools':v.tools=clamp(v.tools+n/Math.max(1,v.hands));break;
  case 'clothes':v.dressed=clamp(v.dressed+n/Math.max(1,v.mouths));break;
  case 'wall':v.ring=clamp(v.ring+w.size);break;
  case 'arms':v.arms+=n;break;
  case 'tower':v.towers+=n;break;
  case 'haul':v.carry*=1-clamp(n,0,.5);break;
  case 'pasture':v.herd+=n;break;
  case 'learn':v.skill*=1+.05*n;break;
  case 'water':v.dry*=1-clamp(.8*gives);break;
  case 'town':v.towns++;v.room+=8*n;v.wildMost+=v.hands*.4*v.wild*n;v.woodNear+=1500;v.stoneNear+=500;v.beds+=5;break;
 }
}
/** A half-built wall keeps nobody out: raiders use the gap. */
export const shield=(ring:number)=>ring>=.985?1:.12*ring*ring;
/** The share of what a raid could do that it does, against these people. */
export function hurt(v:Village):number{
 if(v.band<=0)return 0;const stand=Math.min(v.arms,v.hands*.7)+.25*Math.max(0,v.hands*.5-v.arms)+1.5*Math.min(v.towers,3);
 const force=v.band/(1+1.6*shield(v.ring));return clamp(force/(force+stand*1.1));
}
export type Pain={hunger:number;cold:number;raid:number;crowd:number;thirst:number};
export type Season={mouths:number;well:number;pain:Pain;ready:number;wood:number;stone:number;/** hand-share at food, fuel, works, and with nothing to do */food:number;fuel:number;work:number;idle:number;/** food lost, share of the store */lost:number;finished:number};
export type Future={score:number;seasons:Season[];/** season in which each work of the plan was finished, or -1 */when:number[]};
type Job={w:Work;wood:number;stone:number;toil:number};
/** Play the coming seasons with these works done in this order. */
export function imagine(from:Village,plan:readonly Work[],r:Regard=PLAIN_REGARD,learned:Lessons={},seasons:number=LOOK.seasons):Future{
 const v={...from},jobs:Job[]=plan.map(w=>{const k=learned[w.kind]?.takes??1;return{w,wood:w.wood,stone:w.stone,toil:w.toil*k};}),when=plan.map(()=>-1),out:Season[]=[];let at=0,score=0,well=1,keep=1;
 const start={mouths:v.mouths,hands:v.hands};let hands=v.hands;
 for(let s=0;s<seasons;s++){
  const span=s?1:clamp(v.left,.05,1),phase=(v.phase+s)%4,winter=phase===3,T=v.season*span*LOOK.day;
  // tired, hungry, cold people do less; good tools and practice do more; the way to the wood and the store takes its share
  const each=T*(.45+.55*well)*(1+.35*v.tools)*v.skill*(1-v.carry);let free=hands*each;const all=Math.max(1e-6,free),risk=1-Math.exp(-v.raids*span);free*=1-.12*risk; // horns, shelter, the watch
  const wood=(n:number)=>{const near=Math.min(n,v.woodNear);return near*v.log+(n-near)*v.log*3;},rock=(n:number)=>{const near=Math.min(n,v.stoneNear);return near*v.rock+(n-near)*v.rock*3;};
  const fetchWood=(n:number)=>{const cost=wood(n),k=cost>free?free/Math.max(1e-6,cost):1;free-=cost*k;v.woodNear=Math.max(0,v.woodNear-n*k);v.wood+=n*k;};
  const fetchStone=(n:number)=>{const cost=rock(n),k=cost>free?free/Math.max(1e-6,cost):1;free-=cost*k;v.stoneNear=Math.max(0,v.stoneNear-n*k);v.stone+=n*k;};
  // the fire comes first in winter
  const burn=v.mouths*v.fuel*(winter?2:phase===2?1.3:1)*span;if(v.wood<burn)fetchWood(burn-v.wood);const warm=burn>0?clamp(v.wood/burn):1;v.wood=Math.max(0,v.wood-burn);const fuel=1-free/all;
  // bread: what must be eaten this season is found first, then the standing fields are kept, then as much wild food as is wanted until the next harvest
  const eat=v.mouths*span,toHarvest=phase<=2?2-phase:6-phase,crop=v.plots*v.yield,perHand=Math.max(.01,v.wild*(winter?.45:phase===2?1.15:1)*span);let most=v.wildMost*(winter?.4:1)*span;
  const gather=(n:number)=>{const k=Math.min(n,most,Math.max(0,free)/each*perHand);if(k<=0)return;most-=k;free-=k/perHand*each;v.raw+=k*.5;v.ready+=k*.5;};
  v.ready+=v.herd*span;
  if(phase===2){const ripe=crop*(s?1:.6)*clamp(.35+.65*(v.kept??.9)),in_=Math.min(ripe,free*.8/Math.max(1e-6,v.reap));free-=in_*v.reap;v.raw+=in_*v.grain;v.ready+=in_*(1-v.grain);} // nothing feeds a hand better than reaping, and what is not cut before winter is lost
  gather(eat-v.ready-Math.min(v.raw,v.fires*span));
  if(phase<2&&v.plots>0){const need=v.plots*v.till*.5*(s?1:span),k=Math.min(need,free*.8),part=need>0?k/need:1;v.kept=phase===0?part:((v.kept??.9)+part)/2;free-=k;}
  // the works, one after another: timber, rock, then the building. `share` of the hands still free goes to them before more food than this season's is laid in, the rest after
  let finished=0,worked=0;
  const build=(share:number)=>{const back=free*(1-share),was=free-back;free=was;
  while(at<jobs.length&&free>1e-6){const j=jobs[at];
    if(j.wood>0){const n=Math.min(j.wood,v.wood);v.wood-=n;j.wood-=n;if(j.wood>1e-6){fetchWood(j.wood);const m=Math.min(j.wood,v.wood);v.wood-=m;j.wood-=m;}}
    if(j.stone>0){const n=Math.min(j.stone,v.stone);v.stone-=n;j.stone-=n;if(j.stone>1e-6){fetchStone(j.stone);const m=Math.min(j.stone,v.stone);v.stone-=m;j.stone-=m;}}
    if(j.wood>1e-6||j.stone>1e-6)break;
    const k=Math.min(j.toil,free);j.toil-=k;free-=k;if(j.toil>1e-6)break;
    done(v,j.w,learned[j.w.kind]?.gives??1);when[at]=s;at++;finished++;
   }
   worked+=was-free;free+=back;};
  build(.4);
  const ahead=v.mouths*(toHarvest+(phase===2?0:.35))-(phase<2?crop*.75:0);gather(eat+Math.min(v.mouths*3.5,Math.max(v.mouths*.5,ahead))-v.ready-v.raw);
  const cooked=Math.min(v.raw,v.fires*span,(free/Math.max(1e-6,each))/LOOK.cook);v.raw-=cooked;v.ready+=cooked;free-=cooked*LOOK.cook*each;
  const food=1-free/all-fuel-worked/all;
  build(1);
  const work=worked/all;
  // hands with nothing better to do lay in some timber and rock
  if(free>1e-6){const n=Math.min(Math.max(0,v.mouths*6-v.wood),free*.5/v.log);if(n>0)fetchWood(n);const m=Math.min(Math.max(0,v.mouths*3-v.stone),free*.4/v.rock);if(m>0)fetchStone(m);}
  // eating, rot, cold, raids
  const ate=Math.min(eat,v.ready+v.raw*.4),hunger=clamp(1-ate/Math.max(1e-6,eat));const fromReady=Math.min(v.ready,ate);v.ready-=fromReady;v.raw=Math.max(0,v.raw-(ate-fromReady)/.4);
  const store=v.ready+v.raw,inside=Math.min(store,v.keep),lost=clamp(store>0?(inside*v.rot+(store-inside)*v.open)/store*span:0,0,.9);v.ready*=1-lost;v.raw*=1-lost;
  const bare=1-v.dressed,out0=clamp(1-v.beds/Math.max(1,v.mouths)),cold=(winter?1:phase===2?.3:.05)*clamp(.45*bare+.4*out0+.6*(1-warm))*v.harm*span,crowd=.12*out0;
  const raid=risk*hurt(v),thirst=.25*v.dry;
  v.ready*=1-.2*raid;v.raw*=1-.15*raid;v.wood*=1-.15*raid;
  const pain:Pain={hunger,cold:Math.min(1,cold),raid:Math.min(1,.5*raid*r.fear),crowd,thirst};
  well=clamp(1-(.9*hunger+.7*pain.cold+.8*pain.raid+crowd+thirst));
  // care for the worst off: the same hardship weighs more than its share
  const felt=clamp(1-(1-well)*(.6+.6*r.care),-1,1);
  const dead=clamp(.3*Math.pow(hunger,1.4)+.05*Math.min(1,cold)+.05*raid,0,.6);
  const room=Math.max(0,v.beds-v.mouths),born=hunger>.02||v.ready<v.mouths*.5?0:Math.min(room,v.mouths*v.births*span);
  v.mouths=Math.max(0,v.mouths*(1-dead)+born);hands=Math.max(0,hands*(1-dead)+(s>=5?born*.7:born*.15));
  v.tools=Math.max(0,v.tools-v.wear*span);v.dressed=Math.max(0,v.dressed-.05*span*v.harm);
  score+=keep*span*(Math.min(v.mouths,start.mouths)*felt+Math.max(0,v.mouths-start.mouths)*felt*r.grow);keep*=Math.pow(r.patience,span);
  out.push({mouths:v.mouths,well,pain,ready:v.ready,wood:v.wood,stone:v.stone,food,fuel,work,idle:free/all,lost,finished});
 }
 // what the years leave behind: people, bread, skill, roofs, a wall. It goes on giving after the last season looked at.
 const after=keep*2;
 score+=after*(v.mouths*well*.8*r.grow+Math.min(v.ready+v.raw*.6,v.mouths*3)*.25*r.thrift)+after*r.reach*.35*(Math.max(0,v.skill-from.skill)*10+(v.towns-from.towns)*2)+after*r.thrift*v.hands*(.12*(v.tools-from.tools)+.25*(from.carry-v.carry))+after*r.fear*.5*(shield(v.ring)-shield(from.ring))*v.mouths*clamp(v.raids*2);
 return{score,seasons:out,when};
}
export type Judged={work:Work;/** how much better the years ahead are with it, in people living well for a season */gain:number;/** the hardship it takes away, or 'more' when it only adds */for:keyof Pain|'more'|'hands'|'stores';/** season of the hardship, 0 is now */soon:number;/** seasons until it stands */done:number};
export type Foresight={plan:Judged[];/** every work looked at, against doing nothing new */worth:Judged[];/** the years ahead if nothing new is begun */idle:Future;ahead:Future};
/** What does this work take away from the years ahead? The largest difference between the two futures names the reason. */
export function reasonFor(without:Future,withIt:Future):{for:Judged['for'];soon:number}{
 let best:{k:Judged['for'];v:number;s:number}={k:'more',v:.004,s:0};
 for(const k of ['hunger','cold','raid','crowd','thirst'] as const){let sum=0,first=-1,worst=0;
  without.seasons.forEach((a,i)=>{const d=a.pain[k]-(withIt.seasons[i]?.pain[k]??0);sum+=d*(k==='hunger'?1.2:1);if(d>.01&&first<0)first=i;if(d>worst)worst=d;});
  if(sum>best.v)best={k,v:sum,s:Math.max(0,first)};}
 if(best.k==='more'){const hands=withIt.seasons.reduce((n,s,i)=>n+(without.seasons[i].food+without.seasons[i].fuel-s.food-s.fuel),0),kept=without.seasons.reduce((n,s,i)=>n+(s.lost-withIt.seasons[i].lost),0);
  if(kept>.05&&kept>hands)best={k:'stores',v:kept,s:0};else if(hands>.05)best={k:'hands',v:hands,s:0};}
 return{for:best.k,soon:best.s};
}
/** How good the reckoning is: seasons looked ahead, works weighed after one another, and how firmly the work in hand is held to. */
export type Wits={seasons:number;deep:number;hold:number};
export const GOOD_WITS:Wits={seasons:LOOK.seasons,deep:LOOK.deep,hold:LOOK.hold};
/** Look ahead and settle on what to do, in order. `held` is the kind in hand: it is kept unless something else is clearly better. */
export function foresee(v:Village,works:readonly Work[],r:Regard=PLAIN_REGARD,learned:Lessons={},held?:Kind,wits:Wits=GOOD_WITS):Foresight{
 const idle=imagine(v,[],r,learned,wits.seasons),open=works.filter(w=>!w.shut),worth:Judged[]=[],plan:Judged[]=[];let base=idle,chosen:Work[]=[];
 for(let depth=0;depth<wits.deep;depth++){
  let best:{w:Work;f:Future;gain:number}|null=null,top=-Infinity;
  for(const w of open){if(chosen.includes(w))continue;
   const f=imagine(v,[...chosen,w],r,learned,wits.seasons),gain=f.score-base.score;
   if(!depth)worth.push({work:w,gain,...reasonFor(base,f),done:f.when[0]});
   const pull=gain*(gain>0&&!depth&&(w.begun||w.kind===held)?wits.hold:1);
   if(pull>top){top=pull;best={w,f,gain};}
  }
  if(!best||best.gain<LOOK.least*v.mouths)break;
  plan.push({work:best.w,gain:best.gain,...reasonFor(base,best.f),done:best.f.when[chosen.length]});chosen=[...chosen,best.w];base=best.f;
 }
 worth.sort((a,b)=>b.gain-a.gain);return{plan,worth,idle,ahead:base};
}
/** What came of it against what was expected: a lesson moves toward the truth, a third of the way each time. */
export function learn(old:Lesson|undefined,seen:Partial<Lesson>,share=.34):Lesson{
 const o:Lesson=old??{gives:1,takes:1},to=(a:number,b:number|undefined)=>b===undefined||!Number.isFinite(b)?a:Math.max(.25,Math.min(3,a+(b-a)*share));
 return{tries:(o.tries??0)+1,gives:Math.min(1.75,to(o.gives,seen.gives===undefined?undefined:o.gives*seen.gives)),takes:to(o.takes,seen.takes===undefined?undefined:o.takes*seen.takes)};
}
/** What a people remembers and what its ruler has lived through, together. */
export function believe(people:Lessons,ruler:Lessons):Lessons{
 const out:Lessons={};for(const k of KINDS){const a=people[k],b=ruler[k];if(!a&&!b)continue;const p=a??{gives:1,takes:1},q=b??p;out[k]={gives:.6*p.gives+.4*q.gives,takes:.6*p.takes+.4*q.takes};}return out;
}
