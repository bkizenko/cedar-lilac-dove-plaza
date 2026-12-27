/** What to make. One rule for every people and every good, so that a new recipe needs no new thinking here.
 *  WANT   what we lack ourselves, and what neighbours have come and asked us for.
 *  WAY    backwards through the real recipes from the thing wanted to what is already in store, the ground, or the bark of a tree: the cheapest way in hours of work.
 *  WORTH  what it is worth to have, over the work it takes. The best is begun; if it cannot be, the next.
 * Nobody is told what to craft: a people beside clay with cold winters and a rope-hungry neighbour comes to different work than one with hides and no trees.
 * Real hands, real materials, the same workshops and rules as the player's. */
import type {Game} from '../sim';
import type {Building,Unit,BldType} from '../types';
import {isRivalTeam} from '../factions';
import {PRODUCTION_RECIPES,productionIssue,beginProduction,equipClothing,type ProductionRecipe,type ItemKind} from '../production';
import {TRADE_GOODS,TRADE_SELECTABLE_KINDS,tradeKindsFor,tradeNeed,tradeSurplus,observedPartnerStock,proposeTradeOffer,proposeBargain,type GoodKind} from '../tradeNeeds';
import {knownSettlementSite} from '../barter';
import {holdsTinLode} from '../bronze';
import {isCropItem} from '../eras/society/crops';
import {nativeCrop} from '../eras/society/tastes';
import {erasHome} from '../eras/seams';
import {craftReputation,mastersEdge} from '../craftReputation';
import {adoptCopperMetallurgy,copperOreEnabled} from '../copperMetallurgy';
import {bargains} from '../commerce/worth';
import {setSought,type Sought} from './sought';
import {surveyFibre,beginFibreGather,fibreGatherIssue,equipBasket,FIBRE_RULES} from '../fibre';
import {surveyClayForTeam,beginClayGatherForTeam,clayIssueForTeam,clayGroundFrozen,POTTERY_RULES} from '../pottery';
import {rivalKnowsFn} from '../rivalDevelopment';
import {reserveSeconds,isDependent} from '../settlement';
import {buildingCost} from '../construction';
import {buildingEraIssue} from '../methodGates';
import {matchesWorkplace,isClothingShelter} from '../workplaceTypes';
import {sharedAuto} from '../autoScope';
import {hasTaskCommitment} from '../workCommitments';
import {atSupplyDrop} from '../campAnchor';
import {WORK_TOOLS,WORK_TOOL_IDS,isWorkToolId,type WorkToolId,type WorkToolClass} from '../workTools';
import {yearSecondsOf} from '../calendarPacing';
import {fetchFlint,flintWorld,nearestFlint} from '../flint';

export const MAKING={/** seconds between looks */every:12,/** food in store below which nobody is spared */larder:240,/** adults to one pair of crafting hands */adultsPerMaker:5,/** what a neighbour asked for counts this long, in years */asked:1.5,/** a thing for sale must still be carried and bargained over */sale:.7,/** work in fetching one unit of raw stuff */fibre:11,clay:9,/** how deep a chain is thought through */deep:6,/** what a bargain costs over the worth of the goods */haggle:1.4,/** work in carrying a unit home */haul:6,/** years that news of a neighbour's stores stays good */news:2,/** things made ahead for buyers, before one has been sold */ahead:4,/** things a new workshop is expected to make */life:16,reach:150} as const;
/** Food has its own planner, metal its own (bronze.ts, orders.ts). */
const craftable=(r:ProductionRecipe)=>{const q=PRODUCTION_RECIPES[r];return !q.food&&!q.grain&&!Object.keys(q.foodInputs??{}).length&&Object.keys(q.outputs).length>0&&!q.outputs.flour&&!q.outputs.chaff&&!q.outputs.roughGrain&&!q.outputs.greenMalt;};
/** Read on first use: the recipe book may still be loading when this file is. */
let book:Map<string,ProductionRecipe[]>|undefined;
const makers=()=>{if(book)return book;book=new Map();for(const r of Object.keys(PRODUCTION_RECIPES) as ProductionRecipe[])if(craftable(r))for(const k of Object.keys(PRODUCTION_RECIPES[r].outputs)){const l=book.get(k);if(l)l.push(r);else book.set(k,[r]);}return book;};
const GARMENTS=['woolCoat','hideCoat','leatherClothes','skinClothes','lightClothes'] as const;
const bareOf=(u:Unit)=>!u.garment||u.garment.condition<=.08;
export type Want={good:ItemKind;units:number;worth:number;why:'ours'|'asked'|'gain'};
/** What an hour of a person's work is worth, in the same measure as goods. */
const HOUR=.06;
const JOB:Record<WorkToolClass,string>={axe:'wood',pickaxe:'stone',fishing:'food'};
/** A tool is worth the work it will save its holder before it breaks, against what that hand holds now. Nobody is told to like metal. */
function toolWants(g:Game,team:number):Want[]{
 const out:Want[]=[],stock=g.tribe(team).items??{},hands=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)),fishers=(g.state.fish??[]).some(f=>f.amount>0&&Math.hypot(f.x-g.campOf(team).x,f.z-g.campOf(team).z)<120);
 for(const cls of ['axe','pickaxe','fishing'] as const){if(cls==='fishing'&&!fishers)continue;
  // how many work at it in a usual day, and what they hold
  const doing=hands.filter(u=>u.job===JOB[cls]).length*(cls==='fishing'?.35:1),users=Math.max(cls==='pickaxe'?1:Math.ceil(hands.length/6),Math.round(doing)),held=hands.map(u=>{const h=u.workTools?.[cls];return h&&h.left>60?WORK_TOOLS[h.id as WorkToolId].speed:0;}).filter(Boolean).sort((a,b)=>b-a).slice(0,users);while(held.length<users)held.push(1);
  for(const id of WORK_TOOL_IDS)if(WORK_TOOLS[id].cls===cls){const t=WORK_TOOLS[id],ready=WORK_TOOL_IDS.filter(x=>WORK_TOOLS[x].cls===cls&&WORK_TOOLS[x].speed>=t.speed).reduce((n,x)=>n+(stock[x as ItemKind]??0),0),poor=held.filter(s=>t.speed>s*1.25),units=poor.length-ready;
   if(units>0)out.push({good:id as ItemKind,units,worth:t.lifeSeconds*(t.speed/(poor.reduce((a,b)=>a+b,0)/poor.length)-1)*HOUR*.5,why:'ours'});}}
 return out;
}
export function wantsOf(g:Game,team:number):Want[]{
 const out:Want[]=[],since=g.state.time-MAKING.asked*yearSecondsOf(g.state),stock=g.tribe(team).items??{};
 // once a shelter stands, clothing is the village's own daily work (autoClothing.ts), as it is for the player
 const sews=sharedAuto(g,team)&&g.state.survivalVersion===1&&g.state.buildings.some(b=>b.team===team&&b.hp>0&&isClothingShelter(b.type)&&g.finished(b));
 const people=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner),bare=people.filter(bareOf).length-GARMENTS.reduce((n,k)=>n+(stock[k]??0),0);
 for(const w of toolWants(g,team))out.push(w);
 // ore in a heap is no use to anyone: metal short of need is worth a fire
 {const n=tradeNeed(g,team,'copper');if((stock.copperOre??0)>0)out.push({good:'copperMetal' as ItemKind,units:Math.max(n,MAKING.ahead),worth:TRADE_GOODS.copper.worth*(n>0?1.5:.9),why:n>0?'ours':'gain'});}
 for(const k of makers().keys()){const good=TRADE_GOODS[k as GoodKind];
  if((GARMENTS as readonly string[]).includes(k)){if(bare>0&&!sews)out.push({good:k as ItemKind,units:bare,worth:(good?.worth??2.5)*1.5,why:'ours'});}
  else if(isWorkToolId(k)){}
  else if(good){const n=tradeNeed(g,team,k as GoodKind);if(n>0)out.push({good:k as ItemKind,units:n,worth:good.worth,why:'ours'});}
  if(good){let n=0;for(const o of g.state.tradeNeeds?.offers??[])if(o.to===team&&o.get.kind===k&&o.createdAt>since&&o.phase!=='complete'&&!g.isFoe(o.from,team))n=Math.max(n,o.get.amount);n-=Math.max(0,(stock[k as ItemKind]??0)-Math.ceil(people.length/6)-1);if(n>0)out.push({good:k as ItemKind,units:n,worth:good.worth*MAKING.sale,why:'asked'});}
 }
 // Work for gain: what people we know are short of, or anyone will take, made ahead if it is worth more than the stuff and the hours in it. Practised hands work faster and are better paid, so each people drifts to what it does best and buys the rest.
 for(const k of makers().keys()){const good=TRADE_GOODS[k as GoodKind];if(!good||good.cat==='resource'||out.some(w=>w.good===k)||(stock[k as ItemKind]??0)>=MAKING.ahead+Math.ceil(people.length/6)+1||!tradeKindsFor(g,[k as GoodKind]).length||!TRADE_SELECTABLE_KINDS.includes(k as GoodKind))continue;
  let buyers=0;for(const p of g.state.tribes){if(p.id===team||p.id===3||!p.alive||g.isFoe(team,p.id))continue;const seen=observedPartnerStock(g,team,p.id);if(seen&&(seen.stock[k as GoodKind]??0)<2)buyers++;}
  if(buyers)out.push({good:k as ItemKind,units:Math.min(MAKING.ahead,1+buyers),worth:good.worth*MAKING.sale*(1+mastersEdge(g.tribe(team).age)*craftReputation(g,team,k)),why:'gain'});}
 // what we cannot make but could fetch from one neighbour for another: the middleman's living
 for(const o of g.state.tradeNeeds?.offers??[])if(o.to===team&&o.createdAt>since&&o.phase==='declined'&&!g.isFoe(o.from,team)&&!makers().has(o.get.kind)&&TRADE_GOODS[o.get.kind].cat!=='resource'&&!isWorkToolId(o.get.kind)&&(stock[o.get.kind as ItemKind]??0)<o.get.amount&&!out.some(w=>w.good===o.get.kind))out.push({good:o.get.kind as ItemKind,units:o.get.amount,worth:TRADE_GOODS[o.get.kind].worth,why:'asked'});
 return out;
}
type Step={do:'make';recipe:ProductionRecipe}|{do:'fetch';raw:'plantFibre'|'clay'|'flint'}|{do:'place';type:BldType}|{do:'buy';good:GoodKind;amount:number;from:number[]};
type Way={work:number;first:Step;/** everything the chain eats, so that it is kept and looked for */uses:Sought;/** nobody known has some of it: worth asking after, not worth starting */dream?:true};
const RAW=['wood','stone','copper'] as const;
/** Metals lie in the open store under another name than the recipes use. */
const METAL:Record<string,'copper'|'iron'>={copperMetal:'copper',ironMetal:'iron'};
const onHand=(t:NonNullable<ReturnType<Game['tribe']>>,k:string)=>METAL[k]?t[METAL[k]]||0:t.items?.[k as ItemKind]??0;
/** Who is known to have a thing to spare: what our own people saw in their stores, or a land famous for it. */
function sellers(g:Game,team:number,good:GoodKind):number[]{
 const old=MAKING.news*yearSecondsOf(g.state),out:{id:number;n:number}[]=[];
 for(const p of g.state.tribes){if(p.id===team||p.id===3||!p.alive||g.isFoe(team,p.id)||!knownSettlementSite(g,p.id,team))continue;const seen=observedPartnerStock(g,team,p.id),n=seen&&seen.ageSeconds<old?seen.stock[good]??0:good==='tinOre'&&holdsTinLode(g,p.id)&&p.age>=1?6:0;if(n>=TRADE_GOODS[good].lot)out.push({id:p.id,n});}
 return out.sort((a,b)=>b.n-a.n||a.id-b.id).map(x=>x.id);
}
function buying(g:Game,team:number,good:string,amount:number):Way|null{
 const k=(METAL[good]??good) as GoodKind;if(!TRADE_GOODS[k]||!TRADE_SELECTABLE_KINDS.includes(k)||!tradeKindsFor(g,[k]).length)return null;const from=sellers(g,team,k);
 return {...(from.length?{}:{dream:true as const}),work:(TRADE_GOODS[k].worth*MAKING.haggle/HOUR*.5+MAKING.haul)*(from.length?1:3),first:{do:'buy',good:k,amount:Math.max(TRADE_GOODS[k].lot,Math.ceil(amount)),from},uses:{[k]:Math.ceil(amount)}};
}
/** The cheapest way to one unit of a thing, and what must be done first. */
export function wayTo(g:Game,team:number,good:string,deep:number=MAKING.deep,seen:readonly string[]=[],memo=new Map<string,Way|null>(),amount=1):Way|null{
 if(memo.has(good))return memo.get(good)!;if(deep<=0||seen.includes(good))return null;
 const t=g.tribe(team);let best:Way|null=buying(g,team,good,amount);
 if(good==='plantFibre')best={work:MAKING.fibre,first:{do:'fetch',raw:'plantFibre'},uses:{}};else if(good==='clay')best=clayGroundFrozen(g)?null:{work:MAKING.clay,first:{do:'fetch',raw:'clay'},uses:{}};
 else if(good==='flint'&&nearestFlint(g,team))best={work:MAKING.clay,first:{do:'fetch',raw:'flint'},uses:{}};
 for(const r of makers().get(good)??[]){
  if(r==='knapFlint'&&flintWorld(g)||isCropItem(good)&&nativeCrop(g,team)!==good)continue;
  const q=PRODUCTION_RECIPES[r],out=(q.outputs as Record<string,number>)[good];let work=(q.workSeconds+(q.exposureSeconds??0)*.1+(q.wood+q.water)*2)/out,first:Step={do:'make',recipe:r},ok=true,dream=false;const uses:Sought={};
  for(const [k,n] of Object.entries(q.inputs)){uses[METAL[k]??k]=(uses[METAL[k]??k]??0)+n;const lack=n-onHand(t,k);if(lack<=0)continue;const w=wayTo(g,team,k,deep-1,[...seen,good],memo,lack);if(!w){ok=false;break;}work+=w.work*lack/out;dream||=!!w.dream;for(const [x,m] of Object.entries(w.uses))uses[x]=Math.max(uses[x]??0,m);if(first.do==='make'&&first.recipe===r)first=w.first;}
  // stuff that lies in the open store, not on the shelf: have it, or know somebody who sells it
  if(ok)for(const k of RAW){const n=q[k]??0,have=Math.floor(t[k]||0);if(!n)continue;if(k!=='wood')uses[k]=(uses[k]??0)+n;if(have>=n)continue;const w=k==='wood'?null:k==='copper'?wayTo(g,team,'copperMetal',deep-1,[...seen,good],memo,n-have):buying(g,team,k,n-have);if(!w){ok=false;break;}work+=w.work*(n-have)/out;dream||=!!w.dream;if(first.do==='make'&&first.recipe===r)first=w.first;}
  if(!ok)continue;
  work/=1+mastersEdge(t.age)*craftReputation(g,team,good);
  if(!g.state.buildings.some(b=>b.team===team&&b.hp>0&&matchesWorkplace(b.type,q.workplace))){const c=buildingCost(q.workplace,g,team);if(buildingEraIssue(g,q.workplace,team))continue;if(!g.canAfford(team,c)){dream=true;for(const k of ['stone','copper'] as const)if(c[k])uses[k]=(uses[k]??0)+c[k]!;}work+=(60+5*((c.wood||0)+(c.stone||0)))/MAKING.life;first={do:'place',type:q.workplace};}
  else if(!g.state.buildings.some(b=>b.team===team&&b.hp>0&&matchesWorkplace(b.type,q.workplace)&&g.finished(b)))continue; // it is being built
  if(!best||Number(dream)-Number(!!best.dream)<0||dream===!!best.dream&&work<best.work)best={work,first,uses,...(dream?{dream:true as const}:{})};
 }
 if(!seen.length)memo.set(good,best);return best;
}
const free=(g:Game,u:Unit)=>u.hp>u.maxHp*.5&&u.type==='worker'&&!u.militia&&!u.prisoner&&!isDependent(g,u)&&!u.jobLock&&!u.buildOrder&&!u.recalled&&!u.emergency&&!u.resting&&!u.shelterId&&!u.expedition&&!u.envoy&&!u.visit&&!u.scout&&!u.foundingJourney&&!u.tributeJourney&&!u.trade&&!u.boat&&u.drill==null&&!hasTaskCommitment(u)&&!u.carry&&!Object.values(u.itemCargo??{}).some(Boolean)&&!u.studyCrop&&['idle','gather','hold'].includes(u.order)&&u.job!=='food';
/** Go and bargain for it, with what the seller is likeliest to want: what they once asked us for, then what they had little of. */
function buy(g:Game,team:number,s:Extract<Step,{do:'buy'}>):boolean{
 // a full load that pays both sides comes first; a small errand only if it is sorely needed
 for(const to of s.from.slice(0,3)){const b=bargains(g,team,to,{get:s.good,want:s.amount,firm:true})[0];if(b&&proposeBargain(g,b,true).ok)return true;}
 for(const to of s.from.slice(0,3)){const seen=observedPartnerStock(g,team,to)?.stock,asked=new Set((g.state.tradeNeeds?.offers??[]).filter(o=>o.from===to&&o.to===team).map(o=>o.get.kind));
  const gives=tradeKindsFor(g,TRADE_SELECTABLE_KINDS).filter(k=>k!==s.good&&tradeSurplus(g,team,k)>=TRADE_GOODS[k].lot).map(k=>({k,x:(asked.has(k)?3:0)+(seen&&!(seen[k]??0)?1:0)+Math.min(1,tradeSurplus(g,team,k)*TRADE_GOODS[k].worth/40)})).sort((a,b)=>b.x-a.x);
  for(const {k} of gives.slice(0,8)){const r=proposeTradeOffer(g,team,to,k,s.good,s.amount);if(r.ok){r.offer.firm=true;return true;}if(r.reason==='already-trading'||r.reason==='no-land-route'||r.reason==='partner-unknown')break;}}
 return false;
}
function begin(g:Game,team:number,s:Step,hands:Unit[]):boolean{
 if(s.do==='buy')return buy(g,team,s);
 if(s.do==='make'&&s.recipe==='smeltCopper'&&!copperOreEnabled(g,team))adoptCopperMetallurgy(g,team);
 const by=(p:{x:number;z:number})=>hands.slice().sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)).slice(0,6);
 if(s.do==='make'){for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&matchesWorkplace(b.type,PRODUCTION_RECIPES[s.recipe].workplace)&&g.finished(b))for(const u of by(b))if(!productionIssue(g,s.recipe,b.id,u.id)&&beginProduction(g,s.recipe,b.id,u.id))return true;return false;}
 if(s.do==='place'){if(g.state.buildings.some(b=>b.team===team&&b.hp>0&&!g.finished(b)&&b.type!=='hut'&&b.type!=='house'&&b.type!=='farm'))return false;const own=erasHome(g,team,s.type),h=own??g.campOf(team),p=own===null?null:g.findOpenSpot(h.x,h.z,s.type,team);return !!p&&!!g.placeBuilding(s.type,p.x,p.z,team);}
 const knows=rivalKnowsFn(g,team),home=g.campOf(team),near=(p:{x:number;z:number})=>Math.hypot(p.x-home.x,p.z-home.z)<=MAKING.reach;
 if(s.raw==='flint')return fetchFlint(g,team,hands);
 if(s.raw==='plantFibre'){const look=()=>(g.state.fibre?.patches??[]).filter(p=>p.knownTeams.includes(team)&&p.remaining>=FIBRE_RULES.batch&&near(p)).sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z)).slice(0,5);
  if(!look().length)for(const u of hands.slice(0,3))surveyFibre(g,u.id,true,team,knows);
  for(const p of look())for(const u of by(p).slice(0,3))if(!fibreGatherIssue(g,u.id,p.id,team)&&beginFibreGather(g,u.id,p.id,team))return true;return false;}
 const look=()=>(g.state.clay?.deposits??[]).filter(d=>d.surveyedBy.includes(team)&&d.remaining>=POTTERY_RULES.clayBatch&&near(d)).slice(0,5);
 if(!look().length)for(const u of hands.slice(0,2))surveyClayForTeam(g,team,u.id,p=>knows(p.x,p.z));
 for(const d of look())for(const u of by(d).slice(0,3))if(!clayIssueForTeam(g,team,u.id,d.id)&&beginClayGatherForTeam(g,team,u.id,d.id))return true;
 return false;
}
/** What is made is put to use: clothes on the bare, baskets on those who carry. */
function putToUse(g:Game,team:number){
 const stock=g.tribe(team).items;if(!stock)return;let n=0;
 for(const u of g.state.units){if(n>=3)break;if(u.team!==team||u.hp<=0||u.prisoner||u.garmentRepair)continue;
  if(bareOf(u)){if(sharedAuto(g,team))continue;const k=GARMENTS.find(k=>(stock[k]??0)>=1);if(k&&atSupplyDrop(g,u,team)&&!(u.spareGarment&&u.spareGarment.condition>0)&&equipClothing(g,u.id,k,team))n++;}
  else if(!u.basket&&(stock.basket??0)>=1&&u.type==='worker'&&!isDependent(g,u)&&atSupplyDrop(g,u,team)&&equipBasket(g,u.id,team))n++;}
}
const due=new WeakMap<object,Map<number,number>>();
export function reviewMaking(g:Game,team:number):boolean{
 const t=g.tribe(team);if(!isRivalTeam(team)||!t?.alive)return false;let m=due.get(g.state);if(!m)due.set(g.state,m=new Map());const now=g.state.time;if((m.get(team)??0)>now)return false;m.set(team,now+MAKING.every);
 putToUse(g,team);if(reserveSeconds(g,team)<MAKING.larder){setSought(g.state,team,{});return false;}
 const mine=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)),busy=mine.filter(u=>u.fibreWork||u.clayWork).length+(g.state.production?.projects??[]).filter(p=>p.team===team&&craftable(p.recipe)&&!['complete','lost','stored'].includes(p.phase)).length;
 if(busy>=Math.max(1,Math.floor(mine.length/MAKING.adultsPerMaker)))return false;
 const hands=mine.filter(u=>free(g,u));if(!hands.length)return false;
 const memo=new Map<string,Way|null>(),list=wantsOf(g,team).map(w=>({w,way:wayTo(g,team,w.good,MAKING.deep,[],memo)})).filter((x):x is {w:Want;way:Way}=>!!x.way&&(x.w.why!=='gain'||!x.way.dream&&x.way.work*HOUR<x.w.worth)).map(x=>({...x,score:x.w.worth*Math.min(1,.4+.15*x.w.units)/x.way.work})).sort((a,b)=>b.score-a.score);
 const look:Sought={};for(const x of list.slice(0,5))for(const [k,n] of Object.entries(x.way.uses))look[k]=Math.max(look[k]??0,n);setSought(g.state,team,look);
 for(const x of list.filter(x=>!x.way.dream).slice(0,6))if(begin(g,team,x.way.first,hands))return true;
 return false;
}
