/** Foresight at work in a real village. LOOK: draw the sketch (foresight.ts) from what this people has and knows. JUDGE: ask of every work it could begin what the years
 *  ahead are like with it and without it. ACT: the planners that already build, mine, arm and wall read the answer; nothing is built, paid or known here.
 *  LEARN: when a work is done, the time it took and what came of it are set against what was expected, for the people and for the ruler who chose it. SAY: one line, why now.
 *  Every people alike, the player's while Auto is on; worlds without a saved mind keep the older order of works. */
import type {Game} from '../sim';
import type {BldType,Building} from '../types';
import {BUILDINGS,BUILD_TIME} from '../constants';
import {buildingCost} from '../construction';
import {buildingEraIssue} from '../methodGates';
import {sharedAuto} from '../autoScope';
import {knownTo} from '../autoKnown';
import {calendar,foodDemand,isDependent,reserveSeconds} from '../settlement';
import {seasonSecondsOf,yearSecondsOf} from '../calendarPacing';
import {foodSpoilage} from '../pantry';
import {larderOf,WORTH} from '../autoWorth';
import {productionSlots} from '../production';
import {clothedPeople,clothingBare,rawHideStock,readyGarments} from '../clothingDemand';
import {difficulty,exposureHarm} from '../difficulty';
import {SURVIVAL_RULES} from '../survivalNeeds';
import {scanNodesIn} from '../resourceGrid';
import {weaponStockTotal} from '../armingCall';
import {REAPING} from '../cerealProcessing';
import {wildSupply} from '../foragers/tending';
import {rulerOf} from '../rulersRuntime';
import {governanceOf} from '../governance';
import {campaignsAgainst} from '../rivalInvasion';
import {clamp01,hash32,makeRng} from '../rulerCore';
import {abilityOf} from '../strategy/brain';
import {KINDS,believe,done as finished,foresee,imagine,learn,type Foresight,type Judged,type Kind,type Lessons,type Regard,type Village,type Work} from './foresight';
import type {Temperament} from './core';
import type {AheadMemory,MindTeam,RingPlan} from './state';

export const AHEAD={/** hand-seconds for a log and a stone brought in from about 30 m: felling, cutting up, the way home (measured over 32 watched worlds) */log:12,rock:9,/** hand-seconds of sowing and care for a plot of field in a year (measured likewise) */till:120,/** seconds between raids on an exposed town in an ordinary land */raidEvery:600,/** metres round the hall that count as near home */near:75,/** a season's meals a people counts on finding wild although it has seen none of it standing */wildUnseen:6,/** a work in hand this many times longer than thought is given up as a bad reckoning */patience:3,/** seasons after which what came of a work is weighed */weigh:2} as const;
/** Which kind of good each building does. A type that is not listed is left to the planner that asked for it. */
export const KIND_OF:Partial<Record<BldType,Kind>>={hut:'home',house:'home',warehouse:'store',smokehouse:'smoke',hearth:'fire',grindingStone:'mill',oven:'mill',watermill:'mill',windmill:'mill',quarry:'quarry',tailor:'clothes',watchtower:'tower',pen:'pasture',henhouse:'pasture',workshop:'learn',palisade:'wall',stonewall:'wall',gate:'wall',well:'water'};
type RingLeft={closed:number;wood:number;stone:number;sites:number;total:number;left:number};
type Seen={v:Village;works:Work[]};
type Thought=Foresight&{at:number;seen:Seen;line:string};
const thoughts=new WeakMap<object,Map<number,Thought>>();
/** The last look ahead of this people, while it is fresh. Null where the mind does not run, and before the first look. */
export function foresightOf(g:Game,team:number):Thought|null{
 if(g.state.mind?.version!==1||!sharedAuto(g,team))return null;const t=thoughts.get(g.state)?.get(team);
 return t&&t.at<=g.state.time&&g.state.time-t.at<=130?t:null;
}
/** The people's sketch of itself, from its own stores, its own hands and ground it has seen. */
export function sketchOf(g:Game,team:number,hall:{x:number;z:number},ring:RingLeft|null,danger:number,field:{area:number;perPlot:number;grain?:number}):Village{
 const s=g.state,t=g.tribe(team),L=larderOf(g,team),S=seasonSecondsOf(s),cal=calendar(g),mouths=Math.max(1,g.popNow(team)),demand=Math.max(.055,foodDemand(g,team)),meal=demand/mouths*S;
 let hands=0,tools=0,armed=0,carried=0;for(const u of s.units){if(u.team!==team||u.hp<=0||u.prisoner||u.type==='leader'||isDependent(g,u))continue;if(u.militia||u.type!=='worker')armed++;hands++;if(u.farmTool||u.workTools&&Object.keys(u.workTools).length)tools++;if(u.haulage)carried++;}
 let slots=0,towers=0,towns=0,herd=0;for(const b of s.buildings)if(b.team===team&&b.hp>0&&g.finished(b)){if(b.type==='hearth'||b.type==='oven')slots+=productionSlots(b);else if(b.type==='watchtower'||b.type==='keep')towers++;else if(b.type==='townhall')towns++;}
 for(const a of s.livestock??[])if(a.team===team&&a.hp>0)herd++;
 const known=knownTo(g,team),R=AHEAD.near;let wood=0,woodFar=0,stone=0,stoneFar=0,berries=0;
 scanNodesIn(s.trees,hall.x-R,hall.x+R,hall.z-R,hall.z+R,n=>{if(n.amount>0&&known(n.x,n.z)){wood+=n.amount;woodFar+=n.amount*Math.hypot(n.x-hall.x,n.z-hall.z);}return false;});
 scanNodesIn(s.stones,hall.x-R,hall.x+R,hall.z-R,hall.z+R,n=>{if(n.amount>0&&known(n.x,n.z)){stone+=n.amount;stoneFar+=n.amount*Math.hypot(n.x-hall.x,n.z-hall.z);}return false;});
 scanNodesIn(s.forage,hall.x-R,hall.x+R,hall.z-R,hall.z+R,n=>{if(n.amount>0&&known(n.x,n.z))berries+=n.amount;return false;});
 // half the way is walked empty; at 30 m the ordinary work of a log and a stone holds
 const far=(sum:number,n:number)=>n>0?.55+.45*(sum/n)/30:2.2,food=Math.max(1,t.food),cap=g.stockCap(team),rate=foodSpoilage(g,team)*S/food,over=Math.max(0,food-cap)/food,rot=rate/(1+2*over);
 const wild=Math.max(WORTH.feedsLeast,Math.min(WORTH.feedsMost,L.feeds*mouths)),people=clothedPeople(g,team),bare=people.filter(clothingBare).length,pressure=s.conflict==='quiet'?0:difficulty(g).raid;
 const host=campaignsAgainst(g,team).reduce((n,c)=>Math.max(n,c.armyIds.length||6),0),water=t.survival;
 return{phase:cal.phase,left:Math.max(.05,1-(s.time%S)/S),season:S,mouths,hands:Math.max(1,hands),ready:L.reserve/S*mouths,raw:L.raw/S*mouths,fires:slots*S*.62*4/WORTH.mealWork/meal,
  wood:t.wood||0,stone:t.stone||0,log:AHEAD.log*far(woodFar,wood),rock:AHEAD.rock*far(stoneFar,stone),woodNear:wood,stoneNear:stone,fuel:SURVIVAL_RULES.woodPerPersonColdSecond*S*.3,
  plots:field.area,yield:field.perPlot/meal,grain:field.grain??1,till:AHEAD.till,reap:REAPING.secondsPerFood*meal*.62,room:t.cultivated?.length?Math.min((t.seeds||0)/Math.max(1,buildingCost('farm',g,team).seeds||1),hands):0,wild,wildMost:Math.max(AHEAD.wildUnseen,berries/meal*.5+L.foodHands*wild*1.2,/* what the land round home gives in a season without being used up (foragers/tending.ts) */s.foragers?wildSupply(g,team)/4/meal:0),
  beds:g.popCap(team),dressed:s.survivalVersion===1?clamp01(1-Math.max(0,bare-readyGarments(g,team))/Math.max(1,people.length)):1,keep:cap/meal,rot:Math.min(.5,rot),open:Math.min(.8,rot*3+.05),
  tools:clamp01(tools/Math.max(1,hands)),wear:.05,ring:ring?.closed??0,arms:Math.max(armed,0)+weaponStockTotal(g,team),towers,
  raids:pressure<=0?0:Math.min(2,S*pressure/AHEAD.raidEvery*(danger>=1?1:danger>=.5?.8:danger>=.4?.5:danger>=.3?.35:.15)),band:Math.max(host,3+pressure*mouths*.14),
  harm:exposureHarm(g,team),births:.1,skill:1,carry:.28-.18*clamp01(carried*3/Math.max(1,hands)),herd:herd*.12,dry:s.survivalVersion===1&&water&&water.waterLiters<mouths*2?.5:0,towns:Math.max(1,towns)};
}
/** Everything this people could begin or finish now, at its real price. */
export function worksOf(g:Game,team:number,v:Village,ring:RingLeft|null):Work[]{
 const s=g.state,t=g.tribe(team),out:Work[]=[],own=s.buildings.filter(b=>b.team===team&&b.hp>0),has=(k:BldType)=>own.some(b=>b.type===k),meal=Math.max(.055,foodDemand(g,team))/v.mouths*v.season;
 // two sites of a kind are never open at once, so an open one is the work in hand: its goods may be paid already and only the rest of the building is asked for
 const add=(type:BldType,kind:Kind,size:number,shut?:string)=>{const c=buildingCost(type,g,team),site=own.find(b=>b.type===type&&!g.finished(b)),paid=!!site&&!site.plannedCost,era=buildingEraIssue(g,type,team);
  out.push({kind,size,wood:paid?0:c.wood||0,stone:paid?0:c.stone||0,toil:((BUILD_TIME[type]||12)*2+20)*(site?Math.max(.05,1-(site.build||0)):1),as:type,...(site?{begun:true}:{}),...(era?{shut:era}:shut?{shut}:{})});};
 const home:BldType=!buildingEraIssue(g,'house',team)&&has('house')?'house':'hut';
 add(home,'home',BUILDINGS[home].pop||5);
 add('warehouse','store',Math.max(1,v.keep/Math.max(1,own.filter(b=>b.type==='warehouse').length+1)));
 add('smokehouse','smoke',1,own.filter(b=>b.type==='smokehouse').length>=1+Math.floor(v.mouths/30)?'enough of them stand':undefined);
 add('hearth','fire',2*v.season*.62*4/WORTH.mealWork/meal);
 if(v.raw>v.mouths*.5||has('grindingStone'))add(has('grindingStone')?'oven':'grindingStone','mill',1.5*v.season*.62*4/WORTH.mealWork/meal,has('oven')&&own.filter(b=>b.type==='oven').length>=1+Math.floor(v.mouths/25)?'enough of them stand':undefined);
 add('quarry','quarry',400,v.stoneNear<=0?undefined:own.filter(b=>b.type==='quarry').length>=1+Math.floor(v.mouths/70)?'enough of them stand':undefined);
 const bare=(1-v.dressed)*v.mouths;if(bare>=1){const hides=rawHideStock(g,team);
  if(!has('tailor'))add('tailor','clothes',Math.min(bare,Math.max(1,hides/2)),hides<2?'no hides yet':undefined);else out.push({kind:'clothes',size:Math.min(4,bare),wood:0,stone:0,toil:160,...(hides<2?{shut:'no hides yet'}:{})});}
 const plain=Math.max(0,v.hands*.8-v.tools*v.hands);if(plain>=1)out.push({kind:'tools',size:Math.min(4,plain),wood:12,stone:12,toil:140,as:'tools'});
 if(v.arms<v.hands*.8&&s.conflict!=='quiet')out.push({kind:'arms',size:3,wood:8,stone:3,toil:70,as:'spears'});
 if(ring&&ring.left>0)out.push({kind:'wall',size:1-ring.closed,wood:ring.wood,stone:ring.stone,toil:ring.left*(BUILD_TIME.palisade+16),begun:ring.closed>.02,as:'wall'});
 if(s.conflict!=='quiet')add('watchtower','tower',1,v.towers>=1+Math.floor(v.mouths/14)?'enough of them stand':undefined);
 if(v.room>=1)out.push({kind:'field',size:Math.min(4,v.room),wood:0,stone:0,toil:160,as:'farm',...(v.phase===2?{shut:'too late in the year'}:{})});
 if(v.carry>.12)out.push({kind:'haul',size:.15,wood:24,stone:2,toil:90,as:'sleds'});
 add('workshop','learn',1,has('workshop')?'one stands':undefined);
 if(v.dry>0)add('well','water',1);
 if((s.wildlife??[]).some(a=>a.hp>0&&(a.species==='sheep'||a.species==='goat')&&knownTo(g,team)(a.x,a.z)&&Math.hypot(a.x-own[0]?.x,a.z-own[0]?.z)<140))add('pen','pasture',1.2,own.filter(b=>b.type==='pen').length>=1+Math.floor(v.mouths/40)?'enough of them stand':undefined);
 void yearSecondsOf;void t;return out;
}
/** The same facts, seen with different eyes: the people's temper, its ruler's traits and who has a say. */
export function regardOf(g:Game,team:number,m:Temperament):Regard{
 const r=rulerOf(g,team)?.ruler?.traits,x=(k:'boldness'|'prudence'|'pride'|'generosity'|'tradition')=>clamp01((r?.[k]??50)/100),gov=governanceOf(g,team).gov;
 const common=gov==='bandCouncil'||gov==='republic'||gov==='parliamentaryRepublic'?1:gov==='theocracy'||gov==='constitutionalMonarchy'||gov==='merchantRepublic'?.6:0; // who eats with everybody, feels everybody's hunger
 const trade=gov==='merchantRepublic'||gov==='oligarchy'?.25:0,sword=gov==='monarchy'||gov==='feudalKingdom'||gov==='aristocracy'||gov==='chiefdom'?.15:0;
 return{patience:Math.min(.97,.84+.06*m.caution+.07*x('prudence')),fear:Math.max(.5,.6+.5*m.caution+.35*(1-x('boldness'))+sword),grow:.7+.35*m.industry+.3*x('pride'),thrift:.65+.6*m.industry+trade,care:.7+.3*x('generosity')+.4*common,reach:.4+.9*m.curiosity+.3*m.pride-.2*x('tradition')};
}
/* ---------- competence ---------- */
/** 0 a fool .. 1 a master: the people's own ability and its ruler's together, so a new ruler can raise a people or ruin it. The player's Auto is a good steward. */
export function witOf(g:Game,team:number):number{return team===0?.85:clamp01(.64+(abilityOf(g,team)-.52)*1.7);}
/** The poor see two or three seasons and lose the thread; the good see two years and finish what they hold. */
export const witsOf=(w:number)=>({seasons:3+Math.round(6*w),deep:w<.35?2:w<.6?3:4,hold:1+.16*w});
/** Everybody misjudges some kinds of work, fools badly. It is a belief, held until the work has been tried a few times. */
export function misjudge(seed:number,team:number,ruler:string,wit:number,l:Lessons,own:Lessons):Lessons{
 const out:Lessons={...l},blur=.75*Math.pow(1-wit,1.3);
 for(const k of KINDS){const r=makeRng(hash32('misjudge',seed,team,ruler,k)),n=()=>(r()+r()+r()-1.5)*1.6,a=n(),b=n(),s=blur/(1+(own[k]?.tries??0)),base=l[k]??{gives:1,takes:1};out[k]={gives:base.gives*Math.exp(a*s),takes:base.takes*Math.exp(b*s*.7)};}
 return out;
}
/* ---------- learning ---------- */
const amount=(g:Game,team:number,k:Kind,v:Village)=>k==='wall'?v.ring:k==='arms'?v.arms:k==='tools'?v.tools*v.hands:k==='clothes'?v.dressed*v.mouths:k==='field'?v.plots:k==='haul'?-v.carry:g.state.buildings.reduce((n,b)=>n+(b.team===team&&b.hp>0&&KIND_OF[b.type]===k&&g.finished(b)?1:0),0);
/** What the work is expected to move, and can be seen to move: mouths, or the store of food. */
const shows=(k:Kind):'mouths'|'ready'|null=>['home','wall','arms','tower','clothes'].includes(k)?'mouths':['field','fire','mill','pasture','store'].includes(k)?'ready':null;
function teach(m:AheadMemory,ruler:string|undefined,k:Kind,seen:{gives?:number;takes?:number}){
 m.people[k]=learn(m.people[k],seen);if(ruler){if(m.ruler?.id!==ruler)m.ruler={id:ruler,lessons:{}};m.ruler.lessons[k]=learn(m.ruler.lessons[k],seen,.5);}
}
function remember(g:Game,team:number,ts:MindTeam,v:Village,ruler:string|undefined){
 const m=ts.ahead??=({people:{},bets:[]}),now=g.state.time;if(ruler&&m.ruler&&m.ruler.id!==ruler)delete m.ruler;
 // what came of works finished some seasons ago
 m.bets=m.bets.filter(b=>{if(now<b.due)return b.due-now<=v.season*8;const real=b.shows==='mouths'?v.mouths:v.ready,hoped=b.withIt-b.without;
  if(Math.abs(hoped)>1e-3)teach(m,ruler,b.kind,{gives:Math.max(.4,Math.min(1.6,(real-b.without)/hoped))});return false;});
 const h=m.held;if(!h)return m;
 const have=amount(g,team,h.kind,v),step=h.kind==='wall'?v.ring>=.985:have>=h.from+h.size*.8;
 if(step){
  teach(m,ruler,h.kind,{takes:Math.max(.4,Math.min(2.5,(now-h.since)/h.est))});const k=shows(h.kind);
  if(k&&m.bets.length<8){const w={...v};finished(w,{kind:h.kind,size:-h.adds,wood:0,stone:0,toil:0}); // the same years, had it never been built
   const without=imagine(w,[]).seasons[AHEAD.weigh-1],withIt=imagine(v,[]).seasons[AHEAD.weigh-1],read=(x:typeof without)=>k==='mouths'?x.mouths:x.ready;if(Math.abs(read(withIt)-read(without))>.4)m.bets.push({kind:h.kind,due:now+v.season*AHEAD.weigh,shows:k,without:read(without),withIt:read(withIt)});}
  delete m.held;
 }else if(now-h.since>h.est*AHEAD.patience+v.season){teach(m,ruler,h.kind,{takes:2});delete m.held;} // it is not getting done: the next look reckons with twice the work, and may well choose something else
 return m;
}
/* ---------- look ---------- */
export type RingFacts={plan:RingPlan;closed:number;total:number;left:number;gatesLeft:number}|null;
export function lookAhead(g:Game,team:number,ts:MindTeam,at:{hall:{x:number;z:number};ring:RingFacts;danger:number;field:{area:number;perPlot:number;grain?:number};temper:Temperament}):Thought|null{
 if(g.state.mind?.version!==1||!sharedAuto(g,team)||g.state.ended)return null;
 // a slack ruler looks up from the table now and then; a sharp one at every review
 const wit=witOf(g,team),last=thoughts.get(g.state)?.get(team);if(last&&g.state.time>=last.at&&g.state.time-last.at<90*Math.pow(1-wit,1.5))return last;
 const r=at.ring,ring:RingLeft|null=r?{closed:r.closed,total:r.total,sites:0,left:r.left,wood:Math.max(0,r.left-r.gatesLeft)*(buildingCost('palisade',g,team).wood||0)+r.gatesLeft*(buildingCost('gate',g,team).wood||0),stone:r.gatesLeft*(buildingCost('gate',g,team).stone||0)}:null;
 const v=sketchOf(g,team,at.hall,ring,at.danger,at.field),works=worksOf(g,team,v,ring),ruler=rulerOf(g,team)?.ruler?.id,m=remember(g,team,ts,v,ruler);
 const f=foresee(v,works,regardOf(g,team,at.temper),misjudge(g.state.seed,team,ruler??'',wit,believe(m.people,m.ruler?.lessons??{}),m.ruler?.lessons??{}),m.held?.kind,witsOf(wit)),first=f.plan[0];
 if(first&&m.held?.kind!==first.work.kind){const w=first.work,crew=Math.max(1,Math.min(4,v.hands*.25))*LOOK_DAY;m.held={kind:w.kind,since:g.state.time,from:amount(g,team,w.kind,v),size:KIND_OF[w.as as BldType]&&w.kind!=='wall'?1:w.size,adds:w.size,est:Math.max(45,(Math.max(0,w.wood-v.wood)*v.log+Math.max(0,w.stone-v.stone)*v.rock+w.toil)/crew)};}
 const x:Thought={...f,at:g.state.time,seen:{v,works},line:first?sayWhy(first,v,r):f.idle.seasons[0].idle>.2?'Our people are fed, housed and safe for the years we can see. Hands are free':'Everyone is needed at the food'};
 let all=thoughts.get(g.state);if(!all)thoughts.set(g.state,all=new Map());all.set(team,x);return x;
}
const LOOK_DAY=.62;
/* ---------- what the planners ask ---------- */
/** The wants of a planner in the order the years ahead give them. A work that would leave the people worse off waits; what the look ahead cannot judge keeps its place behind what it calls for. */
export function byForesight(g:Game,team:number,wants:readonly BldType[]):BldType[]{
 const f=foresightOf(g,team);if(!f)return [...wants];
 const gain=(t:BldType)=>{const k=KIND_OF[t];if(!k)return undefined;const row=f.worth.find(w=>w.work.kind===k);return row?.gain;},rank=(t:BldType)=>{const k=KIND_OF[t],i=k?f.plan.findIndex(p=>p.work.kind===k):-1;return i<0?undefined:i;};
 const called:BldType[]=f.plan.flatMap(p=>{const t=p.work.as as BldType;return ['home','store','smoke','fire','tower'].includes(p.work.kind)&&BUILDINGS[t]&&!p.work.begun&&!wants.some(w=>KIND_OF[w]===p.work.kind)?[t]:[];});
 return [...wants,...called].map((t,i)=>({t,i,r:rank(t),v:gain(t)})).filter(x=>x.r!==undefined||x.v===undefined||x.v>-.05).sort((a,b)=>(a.r??50+(a.v===undefined?0:-Math.min(20,a.v)))-(b.r??50+(b.v===undefined?0:-Math.min(20,b.v)))||a.i-b.i).map(x=>x.t);
}
/** Could more mouths be fed here? No child is planned and no stranger welcomed into a hunger the people can see coming. Where nobody looks ahead, the older rules of store and beds decide alone. */
export function roomForMore(g:Game,team:number):boolean{
 const f=foresightOf(g,team);return !f||f.idle.seasons.slice(0,5).every(s=>s.pain.hunger<.1);
}
export const judged=(g:Game,team:number,k:Kind):Judged|null=>{const f=foresightOf(g,team);return f?.plan.find(p=>p.work.kind===k)??f?.worth.find(p=>p.work.kind===k)??null;};
/** Place of this kind of work in the plan, 0 the first; -1 when it is not in it. */
export const placeInPlan=(g:Game,team:number,k:Kind)=>foresightOf(g,team)?.plan.findIndex(p=>p.work.kind===k)??-1;
/** Goods the first works of the plan still lack: what cutters and miners fetch, and what lesser things leave alone. */
export function layingBy(g:Game,team:number):{as:string;kind:Kind;wood:number;stone:number}|null{
 const f=foresightOf(g,team),p=f?.plan.find(p=>p.work.wood>0||p.work.stone>0);if(!p)return null;
 const part=p.work.kind==='wall'?Math.min(1,60/Math.max(1,p.work.wood)):1; // a wall is paid section by section
 return{as:p.work.as??p.work.kind,kind:p.work.kind,wood:Math.ceil(p.work.wood*part),stone:Math.ceil(p.work.stone*part)};
}
/** Share of the hands that have nothing better to do than timber, rock and building, as the look ahead sees this season. */
export const handsToSpare=(g:Game,team:number)=>{const s=foresightOf(g,team)?.ahead.seasons[0];return s?clamp01(s.work+s.idle):0;};
/* ---------- one line ---------- */
const SEASONS=['spring','summer','autumn','winter'];
const n=(x:number,one:string,many:string)=>x===1?`one ${one}`:`${x} ${many}`;
function deed(w:Work,r:RingFacts):string{
 switch(w.kind){case 'home':return w.as==='house'?'build a house':'build a hut';case 'store':return 'build a storehouse';case 'smoke':return 'build a smokehouse';case 'fire':return 'light another hearth';case 'mill':return w.as==='oven'?'build an oven':'set up a grinding stone';
  case 'quarry':return 'open a quarry';case 'tools':return 'make better tools';case 'clothes':return 'sew warm clothes';case 'wall':return w.begun?'finish the wall':'raise a wall';case 'arms':return 'make spears and bows';case 'tower':return 'raise a watchtower';case 'haul':return 'build sleds and carts';
  case 'pasture':return 'fence a pasture';case 'learn':return 'open a workshop';case 'water':return 'dig a well';case 'field':return 'lay new fields';default:void r;return 'send families to new land';}
}
/** Why this, why now: the hardship the work takes away and when it would come. */
export function sayWhy(p:Judged,v:Village,r:RingFacts=null):string{
 const w=p.work,what=deed(w,r),when=p.soon<=0?'now':p.soon<4?`by ${SEASONS[(v.phase+p.soon)%4]}`:'next year',bare=Math.round((1-v.dressed)*v.mouths),roofless=Math.round(Math.max(0,v.mouths-v.beds));
 const why=w.kind==='wall'&&w.begun&&r?`${n(r.left,'section is','sections are')} still open, and an open wall keeps nobody out`:p.for==='hunger'?`bread runs short ${when} without it`:p.for==='cold'?w.kind==='clothes'?`${n(Math.max(1,bare),'person has','people have')} no coat ${p.soon<=0?'and it is cold':`and winter is coming`}`:roofless>0?`${n(roofless,'person sleeps','people sleep')} outside and the cold is coming`:`the cold will be hard ${when}`:
  p.for==='raid'?`raiders are to be expected, about ${Math.max(2,Math.round(v.band))} at a time`:p.for==='crowd'?roofless>0?`${n(roofless,'person has','people have')} no bed`:'there will be no bed for the next child':p.for==='thirst'?'clean water is short':w.kind==='home'?'there is bread for more people, but no beds':p.for==='stores'?'food rots faster than we can eat it':p.for==='hands'?'it frees hands for other work':
  w.kind==='field'?'more people can live here with more grain':'there is food in store and hands are free';
 return `We ${what}: ${why}`;
}
/** Why Auto is building this now, for its notice to the player. Null when the look ahead has nothing to say about it. */
export function whyNow(g:Game,team:number,type:BldType):string|null{
 const k=KIND_OF[type],f=foresightOf(g,team);if(!k||!f)return null;const p=f.plan.find(p=>p.work.kind===k)??f.worth.find(p=>p.work.kind===k&&p.gain>0);return p?sayWhy(p,f.seen.v):null;
}
export type {Building,Lessons};
