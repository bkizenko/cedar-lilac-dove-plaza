/** The ruler's mind at work in the real world.
 *  LOOK   draw a sketch of the world from what this people has measured of itself and seen of others (dated reports, never their real stores).
 *  THINK  imagine.ts plays futures forward and settles a line of steps. Spread over many ticks.
 *  ACT    the step in hand becomes orders (orders.ts) and direction for the planners that already farm, build, trade and fight.
 *  LEARN  each step is compared with what was imagined. Shortfalls change what this people believes about itself and others, and a plan whose promise has faded, or real news, is thought out again. */
import {spyReport} from '../spies';
import {governsItself} from '../warLead';
import type {Game} from '../sim';
import {isRivalTeam} from '../factions';
import {isStoneCamp} from '../stoneStages';
import {isDependent} from '../settlement';
import {rulerOf,rulersEnabled} from '../rulersRuntime';
import {regencyOf,type Dynasty} from '../dynasty';
import {rivalProfile,overallOf} from '../rivalCompetence';
import {agreementsOf,intelOf} from '../societyRuntime';
import {confidenceAt,recordFromSightings} from '../societyIntel';
import {societyRelation} from '../societyRelations';
import {societyPower} from '../rivalConquest';
import {activeCampaign,assessInvasion,warBegins} from '../rivalInvasion';
import {observedPartnerStock} from '../tradeNeeds';
import {dominations} from '../domination';
import {knownSettlementSite} from '../barter';
import {yearSecondsOf} from '../calendarPacing';
import {clamp01,hash32,makeRng} from '../rulerCore';
import {registerInvasionModifier} from '../invasionModifiers';
import type {Ambition} from '../rulerGenome';
import type {MindFacts} from '../mind/core';
import './instinct';
import {DESTINY,nearTo} from './destiny';
import {LAST,chooseStar,nearness,type Star,PLAIN_CRAFT,can,keyOf,forecastOf,liking,might,oddsOf,outcome,purposeParts,purposes,thinker,type Act,type Craft,type Heart,type Mindset,type People,type Plan,type Purpose,type Sketch,type Verb} from './imagine';
import {farmToolRequirement} from '../farmTools';
import {unrestOf,expansionParty} from '../rulersRuntime';
import {rivalStorageTarget} from '../rivalDevelopment';
import {fieldWater,planDitch} from '../irrigation';
import {bestRoad,roadShare} from '../forces/roadPlan';
import {townsWanted} from '../settlements/outpost';
import {holdsTinLode} from '../bronze';
import {survey,type Offer} from './land';
import {carryOut,orderWork,workTin,fieldsToWater,held,knownLodes,likelyGround,tell,type Lode,type Scene} from './orders';
import {MARGIN_MAX,SEEN,doing,ensureStrategy,strategyOf,type Course,type Good,type Pursuit,type Step,type StrategyTeam} from './state';

export const BRAIN={/** real goods in one unit of the sketch */metalUnit:6,wareUnit:10,oreCap:60,tinUnit:1.5,wild:10,farMetres:1100,/** futures imagined per engine tick */slice:8,/** fall in promise that makes a ruler think again */doubt:.03,/** how much better a new thought must look to overturn a plan under way */better:.03,/** least years between two thoughts */restYears:.12,known:6,/** least years an aim is given */aimYears:6} as const;
/** Years a step is given before it counts as failed. */
const GIVEN:Partial<Record<Verb,number>>={store:.8,water:.8,road:1,feast:.2,buyTin:.8,build:.9,house:.8,tools:.7,craft:.4,take:1.6,raid:1.2,demand:1.2,settle:1,pact:.9,search:.8,buyMetal:.7,buyFood:.7,master:1};
const nameOf=(g:Game,t:number|undefined)=>t===undefined?'':g.tribe(t)?.name??'another people';

const CARES:Record<Ambition,Partial<Omit<Heart,'star'>>>={conquest:{might:1},glory:{renown:.6,might:.5},dynasty:{people:.8,rule:.4},faith:{renown:.7,honour:.4},wealth:{plenty:1},legacyBuilding:{renown:1},security:{safe:1},reform:{plenty:.5,people:.4},knowledge:{plenty:.5,renown:.5}};
/** What this ruler would like the world to become. Everyone wants to stand high; they differ in what standing high means. */
export function heartOf(g:Game,team:number,star:Star|undefined=strategyOf(g.state,team)?.star):Heart{
 const r=rulerOf(g,team)?.ruler,x=(k:'boldness'|'honor'|'pride'|'generosity',d=.5)=>r?clamp01(r.traits[k]/100):d;
 const h:Heart={free:.7+.5*x('pride'),safe:.35+.8*(1-x('boldness')),people:.45,might:.8+.4*x('pride'),plenty:.35,renown:.1+.2*x('pride'),honour:1.1*x('honor'),rule:.6+.4*x('pride'),win:1.5+.8*x('pride')};if(star)h.star=star;

 // one whose right to rule is still doubted looks for something to show for it, and fears less what it might cost
 const doubt=strategyOf(g.state,team)?.unproven??0;if(doubt){h.renown+=.9*doubt;h.might+=.6*doubt;h.rule+=.5*doubt;h.safe*=1-.35*doubt;}
 (r?.ambitions??['dynasty','security']).forEach((a,i)=>{for(const [k,v] of Object.entries(CARES[a]??{}))h[k as Exclude<keyof Heart,'star'>]+=v!*(i===0?1.2:.6);});
 return h;
}
export function abilityOf(g:Game,team:number){const r=rulerOf(g,team)?.ruler,p=rivalProfile(g,team),own=r?clamp01((.5*r.comp.stewardship+.5*r.comp.statecraft)/100):.5;return clamp01(p?.5*overallOf(p)+.5*own:own);}
/** Whoever holds a people together is no fool: even the poorest ruler thinks well, the best far better. How good its people are at the work itself is a separate matter. */
export const witOf=(g:Game,team:number)=>.5+.5*abilityOf(g,team);
/** A lesser ruler imagines a few futures, close by, peopled with strangers it misjudges; a great one many, far ahead, and knows its neighbours. */
export function mindsetOf(g:Game,team:number):Mindset{const a=witOf(g,team),r=rulerOf(g,team)?.ruler,patient=r?clamp01(r.traits.prudence/100):.5;return{futures:Math.round(250+2200*a*a),ahead:Math.round(4+8*(.55*a+.45*patient)),blur:Math.round((.65-.55*a)*100)/100};}

type Look={offers:Offer[];w:Sketch;ids:number[];lodes:Lode[];metal:Good;scene:Scene};
const landOf=(f:MindFacts,factor:number)=>f.pop*factor*f.fieldArea/Math.max(.5,f.fieldNeed);
/** The world as this ruler believes it to be, itself first. */
export function look(g:Game,team:number,f:MindFacts,t:StrategyTeam|undefined,interlocutor?:number):Look|null{
 const home=g.campOf(team),adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type!=='leader'&&!u.prisoner&&!isDependent(g,u)),d=(u:{x:number;z:number})=>Math.hypot(u.x-home.x,u.z-home.z);
 const walkers=adults.filter(u=>!u.boat).sort((a,b)=>d(a)-d(b)).slice(0,4);if(!walkers.length)return null;
 const tr=g.tribe(team),now=g.state.time,metal:Good=f.age>=2?'iron':'copper',lodes=knownLodes(g,team,metal,walkers),factor=t?Math.max(1,t.prepare/Math.max(1,f.pop))*(1+t.margin):1;
 const records=intelOf(g,team).filter(r=>g.tribe(r.subject)?.alive&&r.subject!==3);
 // An envoy gives us a negotiating partner, never a census or a look in their stores.
 if(interlocutor!==undefined){
  const i=records.findIndex(r=>r.subject===interlocutor);
  const contact=i>=0?records.splice(i,1)[0]:recordFromSightings(team,interlocutor,[],Math.max(Number.EPSILON,now));
  if(contact)records.unshift(contact);
 }
 const known=records.slice(0,BRAIN.known),ids=[team,...known.map(r=>r.subject)],n=ids.length,war=assessInvasion(g,team),row=<T,>(v:(j:number)=>T)=>Array.from({length:n},(_,j)=>v(j));
 const over=(id:number)=>{const x=dominations(g).find(q=>q.phase==='active'&&q.subject===id);return x?ids.indexOf(x.overlord):-1;},pacts=agreementsOf(g).filter(a=>a.kind==='pact'&&a.status==='standing');
 const allied=(a:number,b:number)=>pacts.some(p=>p.a===a&&p.b===b||p.a===b&&p.b===a),ore=(holder?:number)=>Math.min(BRAIN.oreCap,lodes.filter(l=>l.reach&&(holder===undefined?l.holder===undefined||l.leave:l.holder===holder&&!l.leave)).reduce((s,l)=>s+l.amount,0)/BRAIN.metalUnit);
 const guard=(pop:number,power:number)=>Math.max(0,power-.35*.6*pop*.55),year=yearSecondsOf(g.state);
 const views=survey(g,team,home,walkers,metal as 'copper'|'iron');
 const watered=fieldsToWater(g,team);
 const me:People={id:team,pop:f.pop,food:f.foodSeconds/(year/2)*f.pop,land:landOf(f,factor),room:landOf(f,factor)+views.home.land,wild:Math.max(3,views.home.wild),beds:f.beds,ore:ore(),metal:held(g,team,metal)/BRAIN.metalUnit,wares:((tr.wood||0)+(tr.stone||0))/BRAIN.wareUnit,arms:guard(f.pop,societyPower(g,team,false)),
  tools:clamp01(adults.filter(u=>u.farmTool==='copperTools'||u.farmTool==='ironTools').length/Math.max(1,adults.length*.6)),walls:1.2*f.ringClosed,hold:1-clamp01((unrestOf(g,team)?.value??40)/100),fallen:0,store:clamp01(g.stockCap(team)/Math.max(1,rivalStorageTarget(g,team))),
  water:watered.length?watered.filter(b=>fieldWater(g,b).kind!=='dry').length/watered.length:0,road:roadShare(g,team),cash:0,prized:0,river:watered.some(b=>fieldWater(g,b).kind==='dry'&&planDitch(g,team,b).ok),tin:held(g,team,'tin')/BRAIN.tinUnit,tinOre:0,
  cannot:['cash','digTin',...(now-(tr.lastSettlement||0)<(expansionParty(g,team,true)?.cooldown??1800)&&tr.lastSettlement||f.halls>=townsWanted(g,team)?['settle' as const]:[]),...((t?.goodwill??0)>=10?['feast' as const]:[]),...(bestRoad(g,team)?[]:['road' as const]),...(f.age>=1?[]:['buyTin' as const])],renown:1.5*(f.own.civicWorks??0),towns:f.halls,spread:townsWanted(g,team),smith:farmToolRequirement(g,f.age>=2?'ironTools':'copperTools',team)===null,over:over(team),alive:true,bold:rulerOf(g,team)?.ruler?rulerOf(g,team)!.ruler!.traits.boldness/100:.5,broken:0,far:0,
  trust:row(j=>j?societyRelation(g,team,ids[j]).trust:0),grudge:row(j=>j?societyRelation(g,team,ids[j]).grievance:0),pact:row(j=>j>0&&allied(team,ids[j])),met:row(()=>true),
  seat:row(j=>j>0&&!!knownSettlementSite(g,ids[j],team)&&!war.considered.some(x=>x.target===ids[j]&&/not known|too early|ceasefire|peace|far|already invading|puppet|allied|recovering|no land route/i.test(x.why??''))),quiet:Math.max(0,Math.ceil((warBegins(g,team)-now)/(year/2)))};
 // what failed lately is not counted on again until some time has gone by
 const shut:Record<string,number>={};for(const [k,v] of Object.entries(t?.setback??{}))if(v.until>now){const m=/^([a-zA-Z]+)(\d*)$/.exec(k)!,to=m[2]?ids.indexOf(Number(m[2])):-1;if(!m[2]||to>0)shut[keyOf({v:m[1] as Verb,to})]=Math.ceil((v.until-now)/(year/2));}
 const w:Sketch={shut,open:views.offers.length,p:[me,...known.map((r,i)=>{
  const id=r.subject,conf=r.observedAt>0?confidenceAt(r,now):0,rel=societyRelation(g,team,id),stock=observedPartnerStock(g,team,id)?.stock,spy=spyReport(g,team,id),pop=spy?.people??Math.max(4,3+1.2*r.structures);
  // an army nobody has seen is guessed from the size of the place, never taken for nothing
  const power=spy?spy.power+.35*.6*pop*.55:Math.max(r.defensePower,1+.3*r.structures)*(1+.3*(1-conf));
  return{id,pop,food:spy?spy.food/6:stock?(stock.food??pop)/6:pop*.7,land:Math.max(pop*.4,r.fields*7),room:Math.max(pop*.4,r.fields*7)+10,wild:BRAIN.wild,beds:pop*1.2,ore:ore(id),metal:(stock?.[metal as 'copper']??0)/BRAIN.metalUnit,wares:stock?((stock.wood??0)+(stock.stone??0))/BRAIN.wareUnit:pop*.3,arms:guard(pop,power),
   tools:0,walls:clamp01(r.defensePower/12)*.4,hold:.6,fallen:0,store:.5,water:0,road:0,cash:0,prized:0,river:false,tin:((stock as {tinOre?:number}|undefined)?.tinOre??(holdsTinLode(g,id)&&conf>0&&(g.tribe(id)?.age??0)>=1?6:0))/2/BRAIN.tinUnit,tinOre:0,renown:0,towns:Math.max(1,r.halls),smith:(g.tribe(id)?.age??0)>=1&&conf>0,over:over(id),alive:true,bold:t?.temper[id]??.4,broken:0,far:clamp01((r.observedAt>0?Math.hypot(r.x-home.x,r.z-home.z):700)/BRAIN.farMetres),
   // how they feel about us is read from how things stand between us; what they feel about each other, from pacts and wars we have heard of
   trust:row(j=>j===0?rel.trust:0),grudge:row(j=>j===0?rel.grievance:0),pact:row(j=>j!==i+1&&allied(id,ids[j])),met:row(()=>true),seat:row(()=>true),quiet:0} satisfies People;})]};
 return{offers:views.offers,w,ids,lodes,metal,scene:{g,team,f,t:t!,home,walkers,adults,year}};
}
export function phrase(g:Game,s:{v:Verb;to?:number},metal:string):string{
 const o=nameOf(g,s.to);
 return({till:'break new fields',house:'raise homes',craft:'lay in timber and stone',search:`search the hills for ${metal}`,dig:`dig ${metal}`,trespass:`dig ${metal} on ${o} ground without asking`,arm:'arm our people',tools:'make metal tools',wall:'wall ourselves in',buyMetal:`buy ${metal} from ${o}`,buyFood:`buy food from ${o}`,
  gift:`send gifts to ${o}`,pact:`make a pact with ${o}`,demand:`make ${o} pay tribute`,raid:`raid ${o}`,take:`take ${o}`,settle:'send families to found a new town',build:'raise a great work',master:'learn to work metal',store:'build storehouses',water:'dig ditches to our fields',road:'lay a road',cash:'plant crops to sell',feast:'open the stores and feast our people',digTin:'dig tin',buyTin:`buy tin from ${o}`,rest:'look to our own fields and stores'} as Record<Verb,string>)[s.v];
}
/** Put a measured purpose into words. The words name what was lost when the step was imagined away; nothing here is tied to a kind of step. */
function because(g:Game,L:Look,steps:readonly Act[],p:Purpose,metal:string):string{
 const later=p.enables.map(j=>steps[j]).filter(Boolean)[0],parts:string[]=[];
 if(later)parts.push(`so that we can ${phrase(g,{v:later.v,...(later.to>=0?{to:L.ids[later.to]}:{})},metal)}`);
 let feared=-1,dread=.2;for(let j=1;j<L.w.p.length;j++){const o=oddsOf(L.w,j,0)*(1-clamp01(L.w.p[j].trust[0]));if(o>dread){dread=o;feared=j;}}
 const words:Record<Exclude<keyof Heart,'star'>,string>={free:feared>0?`or ${nameOf(g,L.ids[feared])} may end up ruling us`:'to stay our own masters',safe:feared>0?`because ${nameOf(g,L.ids[feared])} could overrun us`:'to be harder to attack',people:'so that more of us can live here',might:'to stand above our neighbours',plenty:'to live better than we do',renown:'to be remembered',honour:'to keep our good name',rule:'so that our own people stay loyal',win:`to ${aimWords(strategyOf(g.state,L.scene.team)?.star)}`};
 for(const x of p.gains.slice(0,later?1:2))parts.push(words[x.k]);
 return parts.join(', ')||'nothing better offers itself yet';
}

/** Said as the ruler would say it. */
export const aimWords=(s:Star|undefined)=>({dominion:'rule every people',crossroads:'be friend and market to every people',plenty:'be the greatest and best fed people',legacy:'raise works no one will forget',escape:'leave this world and live on others'})[s??'plenty'];
/** Which of the places our scouts have seen would serve us best? Each is lived in for some years in the imagination. Whether to go at all is weighed afterwards, against everything else. */
function choosePlace(g:Game,team:number,L:Look,t:StrategyTeam){
 const me=L.w.p[0];delete t.place;delete me.site;if(!L.offers.length){me.cannot=[...(me.cannot??[]),'settle'];return;}
 const mind=mindsetOf(g,team),heart=heartOf(g,team,t.star),seed=hash32('place',g.state.seed,team,Math.floor(g.state.time)),years=Array(6).fill({v:'rest',to:-1}) as Act[];let top=-1;
 for(const o of L.offers){const site={land:o.land,wild:o.wild,ore:Math.min(BRAIN.oreCap,o.ore/BRAIN.metalUnit+2*o.rich),tin:Math.min(12,o.tin/BRAIN.tinUnit/2),far:clamp01(o.away/BRAIN.farMetres)},w:Sketch={...L.w,p:[{...me,site},...L.w.p.slice(1)]};
  const v=liking(forecastOf(w,0,[{v:'settle',to:-1},...years],t.craft,{...mind,ahead:7},seed,40,t.star).mean,heart);if(v>top){top=v;me.site=site;t.place={x:o.x,z:o.z,why:`${o.best}, ${o.sea?'over the water':`${Math.round(o.away)} m away`}`,...(o.sea?{sea:true as const}:{})};}}
}
type Thought={end?:{work?:ReturnType<typeof purposeParts>;plan:Plan;acts:Act[];why?:ReturnType<typeof purposes>;hope?:number};for:string;t:ReturnType<typeof thinker>;L:Look;heart:Heart;mind:Mindset;seed:number;why:string;news:boolean};
/** Thoughts in progress are not saved: a ruler interrupted by a reload begins the thought again. */
const thoughts=new WeakMap<object,Map<number,Thought>>();
const busyMinds=(g:Game)=>{let m=thoughts.get(g.state);if(!m)thoughts.set(g.state,m=new Map());return m;};
function begin(g:Game,team:number,L:Look,t:StrategyTeam,why:string,news=false){
 const mind=mindsetOf(g,team),held=yearSecondsOf(g.state)*BRAIN.aimYears;
 // an aim is held for years: only a new ruler, a long trial without progress, or ruin makes a people look for another
 // An heir raised on the old ruler's purpose often keeps it: the more a house honours its past, the surer. Some purposes are sworn for as long as the people lasts.
 const r=rulerOf(g,team)?.ruler,past=r?clamp01(r.traits.tradition/100):.5,heir=!!t.star&&t.starBy!==t.rulerId;
 if(heir){const keeps=t.vow==='sworn'?.96:t.vow==='house'?.45+.5*past:.1+.3*past;if(makeRng(hash32('heir',g.state.seed,team,t.rulerId))()<keeps){t.starBy=t.rulerId;t.starAt=g.state.time;t.starFrom=t.near??0;tell(g,team,t,`took up the purpose of those before: to ${aimWords(t.star)}`);}}
 const hold=t.vow==='sworn'?Infinity:t.vow==='house'?held*4:held,ruin=t.vow==='sworn'?.12:t.vow==='house'?.3:.5;
 if(g.tribe(team).age>=DESTINY.age){L.w.last=true;L.w.p.forEach((q,i)=>{const id=L.ids[i];if(id!==undefined&&g.tribe(id))q.reach=nearTo(g,id,'leave');});}
 const stale=!t.star||!!L.w.last&&!LAST.includes(t.star)||t.starBy!==t.rulerId||g.state.time-(t.starAt??0)>hold&&(t.near??0)<=(t.starFrom??0)+.05||(t.near??0)<(t.starFrom??0)*ruin;
 if(stale){const will=makeRng(hash32('vow',g.state.seed,team,t.rulerId,Math.floor(g.state.time)))(),deep=r?clamp01(.45*r.traits.ambition/100+.35*past+.2*r.traits.pride/100):.5;t.vow=will<.35*deep?'sworn':will<.35*deep+.7*deep?'house':'own';const pick=chooseStar(L.w,0,heartOf(g,team),t.craft,mind,hash32('star',g.state.seed,team,Math.floor(g.state.time)),t.starBy===t.rulerId?undefined:t.star);t.starAt=g.state.time;t.starBy=t.rulerId;t.starFrom=pick.near;
 if(pick.star!==t.star){tell(g,team,t,`${t.star?`gave up trying to ${aimWords(t.star)} and now means`:'means'} to ${aimWords(pick.star)}`);t.star=pick.star;t.told=0;}}
 choosePlace(g,team,L,t);
 const heart=heartOf(g,team,t.star),seed=hash32('think',g.state.seed,team,Math.floor(g.state.time));
 busyMinds(g).set(team,{for:t.rulerId,t:thinker(L.w,0,heart,mind,t.craft,seed),L,heart,mind,seed,why,news});
}
/** A little thinking each tick, for whoever is thinking. */
export function tickThoughts(g:Game){
 const m=thoughts.get(g.state);if(!m?.size)return;
 for(const [team,x] of m){const t=strategyOf(g.state,team);if(!t||!g.tribe(team)?.alive){m.delete(team);continue;}if(x.t.think(BRAIN.slice)>0||weigh(t,x,team))continue;m.delete(team);resolve(g,team,t,x);}
}
/** For studies only (scripts/study.mjs): replaces a ruler's choice, so that thinking can be compared with chance in the same world. Never set in the game. */
export const STUDY:{choose?:(w:Sketch,team:number)=>Act[]|undefined;/** what a ruler sees, each time it looks */watch?:(team:number,w:Sketch)=>void;/** what it saw, wanted and chose */chose?:(team:number,w:Sketch,heart:Heart,acts:readonly Act[],hope:number)=>void}={};
/** The last weighing of a finished thought, a part each tick, so that no picture waits for it. True while something is left. */
function weigh(t:StrategyTeam,x:Thought,team:number):boolean{
 const {L,heart,mind,seed}=x;
 if(!x.end){const plan=x.t.plan();let acts=STUDY.choose?.(L.w,team)??plan.steps;if(!acts.length)acts=[{v:'rest',to:-1}];x.end={plan,acts};return true;}
 if(!x.end.why){x.end.work??=purposeParts(L.w,0,{...x.end.plan,steps:x.end.acts},heart,t.craft,mind,seed^0x33);const r=x.end.work.next();if(!r.done)return true;x.end.why=r.value;while(x.end.acts.length>1&&x.end.acts.at(-1)!.v==='rest')x.end.acts=x.end.acts.slice(0,-1);return true;}
 if(x.end.hope===undefined){x.end.hope=liking(forecastOf(L.w,0,x.end.acts,t.craft,mind,seed^0x77,120,heart.star).mean,heart);return true;}
 return false;
}
function resolve(g:Game,team:number,t:StrategyTeam,x:Thought){
 const {L,heart,mind,seed}=x,{plan,acts}=x.end!,why=x.end!.why!,hope=x.end!.hope!;
 // on mere news a ruler stays the course unless the new thought is clearly better than what is left of the old plan
 if(x.news&&t.steps[t.at]){const now=t.steps.slice(t.at).map((q):Act=>({v:q.v,to:q.to===undefined?-1:L.ids.indexOf(q.to)}));
  if(now.every((q,i)=>t.steps[t.at+i].to===undefined||q.to>0)&&can(L.w,0,now[0])&&hope<=liking(forecastOf(L.w,0,now,t.craft,mind,seed^0x77,120,heart.star).mean,heart)+BRAIN.better){t.thoughtAt=g.state.time;return;}}
 t.steps=acts.map((a,i):Step=>({v:a.v,...(a.to>=0?{to:L.ids[a.to]}:{}),why:because(g,L,acts,why[i],L.metal)}));t.at=0;t.thoughtAt=g.state.time;
 t.hope=hope;STUDY.chose?.(team,L.w,heart,acts,hope);
 const s=t.steps,spot=t.place&&acts.some(a=>a.v==='settle')?`. The new town is for ${t.place.why}`:'',rest=s.slice(1).map(q=>phrase(g,q,L.metal)).filter((q,i,l)=>q!==l[i-1]&&!(i===0&&q===phrase(g,s[0],L.metal))).slice(0,3),alt=plan.other&&phrase(g,{v:plan.other.a.v,...(plan.other.a.to>=0?{to:L.ids[plan.other.a.to]}:{})},L.metal);
 tell(g,team,t,`${x.why}resolved to ${phrase(g,s[0],L.metal)}, ${s[0].why}${rest.length?`; then ${rest.join(', then ')}`:''}${alt?`. The other thought was to ${alt}`:''}${spot}`,s[0].to);
 start(g,team,t,L);
}
function measure(L:Look,t:StrategyTeam):StrategyTeam['seen']{const q=L.w.p[0],to=t.steps[t.at]?.to,j=to===undefined?-1:L.ids.indexOf(to);return{land:t.steps[t.at]?.v==='search'?L.lodes.filter(l=>l.reach).length:q.land,arms:q.arms,metal:q.metal,trust:j>0?q.trust[j]:0,towns:q.towns,beds:q.beds,tools:q.tools,walls:q.walls,renown:q.renown,wares:q.wares,hold:q.hold,store:q.store,water:q.water,road:q.road,tin:q.tin};}
/** Work that needs a few hands at home and can go on beside anything else. */
const HOME:readonly Verb[]=['tools','master','arm','build','store','water','road','feast'];
/** A ruler with idle hands and full stores does not wait for its envoys: what else, done now, would make this same plan turn out best? Found by imagining the plan with each added. */
function beside(g:Game,team:number,t:StrategyTeam,L:Look){
 const mind=mindsetOf(g,team),heart=heartOf(g,team),rest=t.steps.slice(t.at,t.at+4).map((q):Act=>({v:q.v,to:q.to===undefined?-1:L.ids.indexOf(q.to)})),seed=hash32('side',g.state.seed,team,Math.floor(g.state.time));delete t.side;
 let top=-1,pick:Verb|undefined;for(const v of HOME){const a={v,to:-1};if(v===rest[0]?.v||!can(L.w,0,a))continue;const x=liking(forecastOf(L.w,0,[a,...rest],t.craft,mind,seed,60,t.star).mean,heart);if(x>top){top=x;pick=v;}}
 if(!pick)return;const idle=liking(forecastOf(L.w,0,[{v:'rest',to:-1},...rest],t.craft,mind,seed,60,t.star).mean,heart);if(top<=idle)return;
 const steps:Act[]=[{v:pick,to:-1},...rest];t.side={v:pick,why:because(g,L,steps,purposes(L.w,0,{steps,value:0,expect:{} as Plan['expect'],futures:0},heart,t.craft,mind,seed^5)[0],L.metal)};
}
/** Turn the step in hand into orders and direction. */
function start(g:Game,team:number,t:StrategyTeam,L:Look){
 const s=t.steps[t.at],now=g.state.time,year=yearSecondsOf(g.state),q=L.w.p[0];t.stepAt=now;t.stepBy=now+(GIVEN[s?.v]??.5)*year;t.blocker='';delete t.blockAt;t.seen=measure(L,t);delete t.pursuit;t.course={};if(!s){delete t.side;return;}beside(g,team,t,L);
 for(let j=1;j<L.ids.length;j++)t.course[L.ids[j]]=q.pact[j]?'trade':oddsOf(L.w,j,0)>.5&&q.trust[j]<.2?'brace':'leave';
 const toward:Partial<Record<Verb,Course>>={take:'take',raid:'squeeze',demand:'squeeze',gift:'court',pact:'court',buyMetal:'trade',buyTin:'trade',buyFood:'trade'};if(s.to!==undefined&&toward[s.v])t.course[s.to]=toward[s.v]!;
 const metal=L.metal,use=s.why,want=(good:Good,way:Pursuit['way'],amount:number,x:Partial<Pursuit>={}):Pursuit=>({good,way,amount,use,wayAt:now,got:0,stock:held(g,team,good),by:t.stepBy,blocker:'',...x});
 const more=held(g,team,metal)+Math.max(12,Math.round(.35*.6*q.pop*.6*BRAIN.metalUnit)),open=L.lodes.find(l=>l.reach&&(l.holder===undefined||l.leave)),theirs=L.lodes.find(l=>l.reach&&l.holder===s.to&&s.to!==undefined);
 if(s.v==='dig'&&open)t.pursuit=want(metal,'dig',more,{site:{x:open.x,z:open.z}});
 else if(s.v==='trespass'&&theirs)t.pursuit=want(metal,'poach',more,{target:s.to,site:{x:theirs.x,z:theirs.z}});
 else if(s.v==='search')t.pursuit=want(metal,'search',more,{site:likelyGround(g,team,metal,L.scene.home)});
 else if(s.v==='buyMetal')t.pursuit=want(metal,'trade',more,{target:s.to});
 else if(s.v==='buyTin')t.pursuit=want('tin','trade',held(g,team,'tin')+3,{target:s.to});
 else if(s.v==='buyFood')t.pursuit=want('food','trade',held(g,team,'food')+60,{target:s.to});
 else if(s.v==='gift'||s.v==='pact')t.pursuit=want(metal,'court',0,{target:s.to});
 else if(s.v==='take'||s.v==='raid'||s.v==='demand')t.pursuit=want(metal,'take',0,{target:s.to});
 else if(s.v==='craft'||s.v==='master'&&held(g,team,'stone')<40){const stone=knownLodes(g,team,'stone',L.scene.walkers).find(l=>l.reach&&(l.holder===undefined||l.leave));if(stone)t.pursuit=want('stone','dig',Math.max(40,held(g,team,'stone')+20),{site:{x:stone.x,z:stone.z}});}
}
/** Did the step do what it was meant to? null while it is under way. `share` compares it with what was imagined. */
function judge(g:Game,team:number,t:StrategyTeam,L:Look):{ok:boolean;share:number}|null{
 const s=t.steps[t.at],now=g.state.time,q=L.w.p[0],due=now>=t.stepBy||t.blockAt!==undefined&&now-t.blockAt>.35*yearSecondsOf(g.state),p=t.pursuit;if(!s)return{ok:true,share:1};
 if(s.to!==undefined&&!g.tribe(s.to)?.alive)return{ok:s.v==='take',share:1};const j=s.to===undefined?-1:L.ids.indexOf(s.to);
 switch(s.v){
  case 'dig':case 'trespass':case 'buyMetal':case 'buyTin':case 'buyFood':{const share=p?p.got/Math.max(1,p.amount-(p.stock-p.got)):0;return share>=1?{ok:true,share}:due?{ok:share>.3,share}:null;}
  case 'search':return L.lodes.filter(l=>l.reach).length>t.seen.land?{ok:true,share:1.2}:due?{ok:false,share:0}:null;
  case 'pact':return q.pact[j]?{ok:true,share:1}:due?{ok:false,share:0}:null;
  case 'gift':return due?{ok:q.trust[j]>t.seen.trust+.03,share:1}:null;
  case 'master':return q.smith?{ok:true,share:1}:due?{ok:false,share:0}:null;
  case 'settle':return q.towns>t.seen.towns?{ok:true,share:1}:due?{ok:false,share:0}:null;
  case 'demand':case 'raid':if(j>0&&L.w.p[j].over===0)return{ok:true,share:1};return due&&activeCampaign(g,team)?.target!==s.to?{ok:false,share:0}:null;
  case 'take':return due&&activeCampaign(g,team)?.target!==s.to?{ok:false,share:0}:null;
  case 'till':return due?{ok:true,share:clamp01((q.land-t.seen.land)/Math.max(1,.35*.6*q.pop*.9))*1.4}:null;
  case 'arm':return due?{ok:q.arms>t.seen.arms+.3,share:1}:null;
  case 'house':return due?{ok:q.beds>t.seen.beds,share:1}:null;
  case 'tools':return due||q.tools>=.95?{ok:q.tools>t.seen.tools+.01,share:1}:null;
  case 'build':return q.renown>t.seen.renown+.02?{ok:true,share:1}:due?{ok:false,share:0}:null;
  case 'store':return q.store>t.seen.store+.02||q.store>=.98?{ok:true,share:1}:due?{ok:false,share:0}:null;
  case 'water':return q.water>t.seen.water+.01?{ok:true,share:1}:due?{ok:false,share:0}:null;
  case 'road':return q.road>t.seen.road+.01?{ok:true,share:1}:due?{ok:false,share:0}:null;
  case 'feast':return (t.goodwill??0)>=12?{ok:true,share:1}:due?{ok:false,share:0}:null;
  case 'wall':return due?{ok:q.walls>t.seen.walls||q.arms>t.seen.arms,share:1}:null;
  case 'craft':return due?{ok:q.wares>t.seen.wares,share:1}:null;
  default:return due?{ok:true,share:1}:null;
 }
}
const LESSON:Partial<Record<Verb,keyof Craft>>={till:'till',dig:'dig',trespass:'dig',search:'search',take:'war',raid:'war',demand:'war',buyMetal:'trade',buyFood:'trade'};
/** What a people sees of others' conduct changes what it expects of them. */
function learnTempers(g:Game,team:number,t:StrategyTeam,share:number){
 for(const r of intelOf(g,team)){const id=r.subject,war=activeCampaign(g,id),rel=societyRelation(g,team,id),was=t.temper[id]??.4,seen=war&&(war.target===team||societyRelation(g,team,war.target).known)||rel.hostile?1:.25;t.temper[id]=Math.round((was+(seen-was)*share*(seen>was?1:.35))*1000)/1000;}
}
const newsOf=(L:Look,f:MindFacts)=>[L.ids.join(','),L.w.p[0].pact.map(Number).join('')+L.w.p.map(q=>q.over).join(''),L.lodes.filter(l=>l.reach).length,f.halls,f.foodSeconds<120?'hungry':'fed',Math.floor(f.threat*2)].join('/');
/** What a success is worth to a ruler whose right is doubted. A loss tells against them. */
const PROOF:Partial<Record<Verb,number>>={take:.6,raid:.35,demand:.35,build:.3,settle:.3,pact:.15,feast:.12,master:.15};
/** How far a people doubts its new ruler. Most successions are quiet: a grown heir with a good claim simply rules. Doubt needs a reason: a child on the seat, a weak or irregular claim, or a people that has just thrown the last one down. */
function doubtOf(g:Game,team:number):number{
 const d=(g.state as {rulers?:{societies:Record<string,{dynasty:Dynasty}>}}).rulers?.societies[String(team)]?.dynasty,p=d?.people[d.rulerId];if(!d||!p)return 0;
 const weak=clamp01((38-p.claimStrength)/38),odd=p.legit?0:.35,child=regencyOf(d)?.4:0,liked=p.ruler?clamp01((p.ruler.traits.charisma+p.ruler.comp.statecraft)/200):.5,why=Math.max(weak*.7,odd,child);
 return why<.12?0:clamp01(why*(1.4-.7*liked));
}
/** Called with each review of the society's mind (every 20 s for every people). */
export function reviewStrategy(g:Game,team:number,f:MindFacts){
 const all=ensureStrategy(g.state),key=String(team),now=g.state.time,year=yearSecondsOf(g.state),id=rulerOf(g,team)?.ruler?.id??'';let t=all.teams[key];
 if(!t&&!id&&rulersEnabled(g))return; // no ruler yet: a people without a will sets out for nothing
 if(!t)t=all.teams[key]={steps:[],at:0,stepAt:now,stepBy:now,blocker:'',hope:0,seen:Object.fromEntries(SEEN.map(q=>[q,0])) as StrategyTeam['seen'],setback:{},craft:{...PLAIN_CRAFT},temper:{},news:'',thoughtAt:-1e9,rulerId:id,course:{},prepare:f.pop+1,margin:.15,low:f.foodSeconds,yearAt:now,deeds:[]};
 // hungry years teach every people, clever or not, to plant more than it needs; fat ones let it forget slowly
 const a=abilityOf(g,team);t.low=Math.min(t.low,f.foodSeconds);
 if(now-t.yearAt>=year){if(t.low<300)t.margin=Math.min(MARGIN_MAX,t.margin+.18*(.5+.5*a));else if(t.low>900)t.margin=Math.max(0,t.margin-.05);t.low=f.foodSeconds;t.yearAt=now;}
 t.goodwill=Math.max(0,(t.goodwill??0)-14*20/year);if(t.unproven)t.unproven=Math.max(0,Math.round((t.unproven-.07*20/year)*1e4)/1e4);if(doing(g.state,team,'arm')||doing(g.state,team,'tools')||(g.tribe(team).items?.tinOre||0)>=6)workTin(g,team);
 const step=t.steps[t.at];t.prepare=Math.ceil(f.pop*(step?.v==='till'?1.5:step?.v==='house'?1.4:step?.v==='settle'?1.35:1.15+.15*a))+1;
 // The player's own ruler thinks things through only while the people govern themselves; their council does the daily work, so of the ruler's plans only war is ordered from here.
 const council=team===0&&governsItself(g.state,0);if(!council&&t.steps.length&&team===0){t.steps=[];t.at=0;t.course={};delete t.pursuit;delete t.side;}
 if(!isRivalTeam(team)&&!council||isStoneCamp(g.state,team))return;
 const L=look(g,team,f,t);if(!L||L.scene.adults.length<3)return;
 STUDY.watch?.(team,L.w);learnTempers(g,team,t,.05);
 if(t.star){t.near=Math.round(nearness(L.w,0,t.star)*1000)/1000;const mark=t.near>=.8?2:t.near>=.6?1:0;
  // the player hears of a rival closing in on victory only if the two have met
  if(mark>(t.told??0)){t.told=mark;if(team!==0&&societyRelation(g,0,team).known)g.banner(`${nameOf(g,team)} ${mark===2?'is close to its aim':'is well on its way'}: to ${aimWords(t.star)}.`,8);}}
 const p=t.pursuit;if(p){const s=held(g,team,p.good);if(s>p.stock)p.got+=s-p.stock;p.stock=s;}
 const thinking=busyMinds(g).has(team);
 const think=(why:string,news=false)=>{if(!thinking)begin(g,team,L,t!,why,news);};
 if(id!==t.rulerId){t.unproven=t.rulerId?doubtOf(g,team):0;t.rulerId=id;busyMinds(g).delete(team);begin(g,team,L,t,'a new ruler looked at things afresh and ');t.news=newsOf(L,f);return;}
 if(!step){if(!thinking){think('');t.news=newsOf(L,f);}return;}
 const done=judge(g,team,t,L);
 if(done){
  const k=LESSON[step.v];if(k){const got=Math.max(.25,Math.min(1.8,done.share||.25));t.craft[k]=Math.round(Math.max(.25,Math.min(1.8,t.craft[k]+.35*(.5+.5*a)*(got-t.craft[k])))*100)/100;}
  if(step.to!==undefined&&!done.ok&&['buyMetal','buyFood','gift','pact'].includes(step.v))t.temper[step.to]=clamp01((t.temper[step.to]??.4)+.05);
  const what=phrase(g,step,L.metal),why=t.blocker;t.at++;
  if(t.unproven){const shown=PROOF[step.v]??0;if(shown){const was=t.unproven;t.unproven=clamp01(was+(done.ok?-shown:.35*shown));if(done.ok&&was>=.3&&t.unproven<.15)tell(g,team,t,`has shown the people who rules: none doubt it now`);}}
  const mark=step.v+(step.to??'');if(done.ok&&(step.v==='build'||t.side?.v==='build'&&L.w.p[0].renown>t.seen.renown+.02))t.goodwill=Math.min(30,(t.goodwill??0)+6);if(done.ok)delete t.setback[mark];else{const n=Math.min(4,(t.setback[mark]?.n??0)+1);t.setback[mark]={n,until:now+year*.5*2**(n-1)};L.w.shut![keyOf({v:step.v,to:step.to===undefined?-1:L.ids.indexOf(step.to)})]=2**(n-1);}
  if(!done.ok){t.steps=[];t.at=0;think(`could not ${what}${why?`: ${why}`:''}; `);t.news=newsOf(L,f);return;}
  const rest=t.steps.slice(t.at),acts=rest.map((q):Act=>({v:q.v,to:q.to===undefined?-1:L.ids.indexOf(q.to)})),lost=!rest.length||acts.some((q,i)=>rest[i].to!==undefined&&q.to<1)||!can(L.w,0,acts[0]);
  const mind=mindsetOf(g,team),promise=lost?0:liking(forecastOf(L.w,0,acts,t.craft,mind,hash32('hope',g.state.seed,team,Math.floor(now)),50,t.star).mean,heartOf(g,team));
  if(lost||promise<t.hope-BRAIN.doubt){think(rest.length?step.v==='rest'?'':`managed to ${what}, but things have changed; `:step.v==='rest'?'':`managed to ${what}; `);t.steps=[];t.at=0;}
  else{t.hope=promise;start(g,team,t,L);if(step.v!=='rest'||t.steps[t.at].v!=='rest')tell(g,team,t,`${step.v==='rest'?'':`managed to ${what}; `}now to ${phrase(g,t.steps[t.at],L.metal)}, ${t.steps[t.at].why}`,t.steps[t.at].to);}
  t.news=newsOf(L,f);return;
 }
 const news=newsOf(L,f);if(news!==t.news&&now-t.thoughtAt>year*BRAIN.restYears&&!activeCampaign(g,team)){t.news=news;think('saw things change and ',true);}
 if(council){if(p?.way==='take'){p.blocker=carryOut(L.scene,p);t.blocker=p.blocker;}return;}
 if(p){p.blocker=carryOut(L.scene,p);t.blocker=p.blocker;}
 if(t.side)orderWork(L.scene,t.side.v);
 const why=orderWork(L.scene,step.v);if(['tools','build','master','store','water','road','feast'].includes(step.v))t.blocker=why;
 if(!t.blocker)delete t.blockAt;else t.blockAt??=now;
}
export const courseToward=(g:Game,team:number,other:number):Course|undefined=>strategyOf(g.state,team)?.course[other];
/** War is for those a ruler has resolved to subdue. */
registerInvasionModifier((g,from,to)=>{const c=courseToward(g,from,to);const r=societyRelation(g,from,to),wronged=r.grievance>=.45||r.hostile&&r.grievance>=.25;if((!c||c==='leave'||c==='brace')&&wronged&&isRivalTeam(from))return .25; // a deep wrong is answered, whatever else is in hand
 if(!c&&strategyOf(g.state,from)&&(isRivalTeam(from)||from===0))return -Infinity; // a people the ruler has not even considered is not marched on
 return !c?0:c==='take'?.9:c==='squeeze'?.6:-Infinity;});
export {outcome,might};
export type {Plan};
