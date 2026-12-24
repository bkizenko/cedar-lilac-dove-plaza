/** Orders: carrying out one step of a plan with real hands through the game's own means: gatherers, posts, scouts, trade offers, envoys, hosts.
 * Each returns '' when under way, or the plain reason nothing is happening, which the ruler hears. No goods, sight or knowledge are created here. */
import type {Game} from '../sim';
import type {ResourceNode,Unit} from '../types';
import {availableToPlanner} from '../workCommitments';
import {knownSettlementSite} from '../barter';
import {rivalKnowsFn} from '../rivalDevelopment';
import {findCrossing} from '../crossings';
import {BUILDINGS} from '../constants';
import {societyRelation,nudgeSocietyRelation} from '../societyRelations';
import {agreementsOf,remember} from '../societyRuntime';
import {dominations} from '../domination';
import {activeCampaign,assessInvasion} from '../rivalInvasion';
import {beginRivalVisit} from '../rivalTrade';
import {observedPartnerStock,proposeTradeOffer,tradeSurplus,TRADE_GOODS,TRADE_SELECTABLE_KINDS,tradeKindsFor,type GoodKind} from '../tradeNeeds';
import {dispatchTeamScout} from '../scouting';
import {FARM_TOOLS,beginFarmToolWork,farmToolRequirement} from '../farmTools';
import {beginCopperStudy,copperStudyIssue} from '../materialStudy';
import {CIVIC_PRESTIGE_RULES} from '../civicPrestige';
import {buildingEraIssue} from '../methodGates';
import {buildingCost} from '../construction';
import {enableIrrigation,digDitch,fieldWater} from '../irrigation';
import {routeCorridors,corridorOwner,roadSurfaced} from '../routeWear';
import {orderRoad} from '../forces/roadCrews';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../tradeFood';
import {planExpansion} from '../plotExpansion';
import {storeRoomWanted,storeStep} from '../storePlanning';
import {FOOD_PER_PERSON_SECOND} from '../settlement';
import {rivalCastBronze} from '../rivalOperations';
import {beginProduction,productionIssue} from '../production';
import {BRONZE_RULES} from '../bronze';
import type {Verb} from './imagine';
import {DEEDS_MAX,type Good,type Pursuit,type StrategyTeam} from './state';

export const GROUND_METRES=110,DIG_RANGE=420,POST_METRES=150,LODE_METRES=45;
type P={x:number;z:number};
const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
const nodesOf=(g:Game,good:Good):ResourceNode[]=>good==='tin'?[]:good==='copper'?g.state.copper:good==='iron'?g.state.iron:g.state.stones;
const nameOf=(g:Game,t:number)=>g.tribe(t)?.name??'another people';
const others=(g:Game,team:number)=>g.state.tribes.filter(t=>t&&t.id!==team&&t.id!==3&&t.alive);
export function tell(g:Game,team:number,t:StrategyTeam,text:string,other?:number){(t.deeds??=[]).push({t:g.state.time,text});if(t.deeds.length>DEEDS_MAX)t.deeds.shift();remember(g,team,'plan',text,other);}
/** Friends and subjects let us dig on their ground. */
export function mayDigThere(g:Game,team:number,holder:number){
 return agreementsOf(g,team).some(a=>a.kind==='pact'&&a.status==='standing'&&(a.a===holder||a.b===holder))||dominations(g).some(d=>d.phase==='active'&&d.overlord===team&&d.subject===holder);
}
export type Lode={x:number;z:number;amount:number;away:number;reach:boolean;holder?:number;leave:boolean};
/** Every deposit our people have seen, with whose ground it lies on as far as we know, nearest first. */
export function knownLodes(g:Game,team:number,good:Good,walkers:readonly Unit[]):Lode[]{
 const knows=rivalKnowsFn(g,team),halls=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&['townhall','cornerstone'].includes(b.type)),home=g.campOf(team);
 const theirs=others(g,team).map(t=>({id:t.id,site:knownSettlementSite(g,t.id,team)})).filter((x):x is {id:number;site:NonNullable<typeof x.site>}=>!!x.site);
 const out:Lode[]=[];
 for(const n of nodesOf(g,good)){
  if(n.amount<=0)continue;const away=Math.min(dist(n,home),...halls.map(h=>dist(h,n)));
  if(away>DIG_RANGE||!knows(n.x,n.z))continue;
  const near=theirs.map(t=>({id:t.id,d:dist(t.site,n)})).filter(t=>t.d<GROUND_METRES&&t.d<away).sort((a,b)=>a.d-b.d)[0];
  out.push({x:n.x,z:n.z,amount:n.amount,away,reach:walkers.some(u=>g.workBoard.connected(g,u.x,u.z,n.x,n.z)),...(near?{holder:near.id}:{}),leave:!!near&&mayDigThere(g,team,near.id)});
 }
 return out.sort((a,b)=>a.away-b.away);
}
/** Likeliest unseen ground: metal lies in hills, and a skyline can be read from afar. What lies there cannot. */
export function likelyGround(g:Game,team:number,good:Good,home:P):P|undefined{
 const N=32,cell=g.world.size/N,half=g.world.size/2,known=new Set(g.state.rivalKnowledge?.find(m=>m.team===team)?.cells??[]);let best:P|undefined,low=Infinity;
 for(let i=0;i<N*N;i++){if(known.has(i))continue;
  const x=(i%N+.5)*cell-half,z=(Math.floor(i/N)+.5)*cell-half,d=Math.hypot(x-home.x,z-home.z);if(d>560)continue;
  const h=g.height(x,z);if(h<=g.waterAt(x,z)+.3)continue;
  const score=d-(good==='stone'?0:4*Math.min(35,Math.max(0,h-6)));if(score<low){low=score;best={x,z};}}
 return best;
}
export const held=(g:Game,team:number,good:Good)=>{const t=g.tribe(team);if(good==='tin')return (t.items?.tin||0)+Math.floor((t.items?.tinOre||0)/2);return (t[good]||0)+(good==='copper'?Math.floor((t.items?.copperOre||0)/3):0);};
export type Scene={g:Game;team:number;f:{foodSeconds:number};t:StrategyTeam;home:P;walkers:Unit[];adults:Unit[];year:number};
const who=(g:Game,o:{target?:number})=>o.target===undefined?'':nameOf(g,o.target);
const SPENT='the ground there is worked out';
const free=(g:Game,u:Unit)=>availableToPlanner(u)&&!u.studyCrop&&!u.copperStudy&&!u.weaponWork&&!u.farmToolWork&&!u.haulageWork&&!(u.itemCargo&&Object.values(u.itemCargo).some(n=>(n||0)>0));
function dig(c:Scene,p:Pursuit):string{
 const {g,team}=c,site=p.site;if(!site)return 'the place is forgotten';
 const nodes=nodesOf(g,p.good).filter(n=>n.amount>0&&dist(n,site)<LODE_METRES);if(!nodes.length)return SPENT;
 const hauling=(u:Unit)=>u.job===p.good&&['gather','return'].includes(u.order),crew=c.adults.filter(hauling),want=Math.min(4,Math.max(1,Math.floor(c.adults.length/5)));
 // a far lode is worked from a post beside it, not by walking half a day with every load
 const drops=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&['townhall','cornerstone','warehouse'].includes(b.type)),near=Math.min(...drops.map(b=>dist(b,site)));
 if(near>POST_METRES&&p.way==='dig'&&g.tribe(team).wood>=BUILDINGS.cornerstone.wood+16&&!g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.type==='cornerstone'&&!g.finished(b))){
  const spot=g.findDryFoundation('cornerstone',site.x,site.z,18,(x,z)=>g.placementValid('cornerstone',x,z,team));if(spot&&g.placeBuilding('cornerstone',spot.x,spot.z,team))tell(g,team,c.t,`raises a post beside the ${p.good}`);
 }
 if(c.f.foodSeconds<240)return crew.length?'':'no one can be spared from the food';
 if(crew.length>=want)return '';
 const hands=c.adults.filter(u=>!hauling(u)&&u.type==='worker'&&free(g,u)&&(c.f.foodSeconds>420||u.job!=='food')).sort((a,b)=>Number(a.job==='food')-Number(b.job==='food')||dist(a,site)-dist(b,site));
 let sent=0,cut=0;
 for(const u of hands){if(crew.length+sent>=want||sent>=2)break;const n=nodes.filter(n=>g.workBoard.connected(g,u.x,u.z,n.x,n.z)).sort((a,b)=>dist(a,u)-dist(b,u))[0];if(!n){cut++;continue;}
  g.interruptMission(u);u.node=n;u.job=p.good as Exclude<Good,'tin'>;u.jobLock=false;u.order='gather';u.gatherT=0;u.tx=n.x;u.tz=n.z;u.workReason=p.way==='poach'?`Digging ${p.good} on ${who(g,p)} ground, unasked`:`Sent to dig ${p.good}: it is needed for ${p.use}`;sent++;}
 if(sent)g.workBoard.reset();
 return crew.length+sent?'':cut?'nobody can reach it on foot':'every hand is needed elsewhere';
}
/** Digging on another people's ground is noticed by whoever is near, and resented. */
function trespass(c:Scene,p:Pursuit){
 const {g,team}=c,by=p.target;if(by===undefined||!p.site||mayDigThere(g,team,by))return;
 const thief=g.state.units.find(u=>u.team===team&&u.hp>0&&u.job===p.good&&u.order==='gather'&&dist(u,p.site!)<LODE_METRES);if(!thief)return;
 const witness=g.state.units.find(v=>v.team===by&&v.hp>0&&!v.prisoner&&dist(v,thief)<45);if(!witness)return;
 const first=societyRelation(g,by,team).grievance<.1;
 nudgeSocietyRelation(g,by,team,{grievance:.025,trust:-.03});
 if(first)remember(g,by,'plan',`saw ${nameOf(g,team)} digging ${p.good} on our ground without leave`,team);
 if(first&&by===0)g.banner(`${nameOf(g,team)} are digging ${p.good} near your village without asking.`,7);
}
const REFUSED:Record<string,string>={'no-surplus':'they have none to spare','no-need':'they want nothing we have','low-value':'our goods are worth too little to them','no-land-route':'no way leads there on foot and we have no boat that can go','foe':'they are enemies now','cooldown':'they have just refused','already-trading':'','no-boat':'no boat was free to take it','no-carriers':'nobody was free to carry it','home-short':'too few would be left at home','partner-unknown':'we do not know the way to their hall'};
function bargain(c:Scene,p:Pursuit):string{
 const {g,team}=c,to=p.target!,good=(p.good==='tin'?'tinOre':p.good) as GoodKind,mine=(g.state.tradeNeeds?.offers??[]).filter(o=>o.from===team&&o.to===to&&o.createdAt>=p.wayAt);
 if(mine.some(o=>['proposed','loading','outbound','returning'].includes(o.phase)))return '';
 const no=mine.filter(o=>o.phase==='declined'&&o.get.kind===good),last=no.at(-1);
 if(no.filter(o=>o.reason==='no-surplus').length>=2)p.by=Math.min(p.by,g.state.time); // told twice that there is none: stop asking
 let why=last?REFUSED[last.reason]??last.reason:'';
 const gives=tradeKindsFor(g,TRADE_SELECTABLE_KINDS).filter(k=>k!==good&&tradeSurplus(g,team,k)>=TRADE_GOODS[k].lot).sort((a,b)=>tradeSurplus(g,team,b)*TRADE_GOODS[b].worth-tradeSurplus(g,team,a)*TRADE_GOODS[a].worth);
 for(const give of gives.slice(0,8)){const r=proposeTradeOffer(g,team,to,give,good,Math.max(TRADE_GOODS[good].lot,p.amount-held(g,team,p.good)));if(r.ok){r.offer.firm=true;return why;}why=REFUSED[r.reason]??why;}
 return why||(gives.length?'they would not deal':'we have nothing to spare for it');
}
function woo(c:Scene,p:Pursuit):string{
 const {g,team}=c,to=p.target!,rel=societyRelation(g,team,to);if(rel.hostile)return 'they count us as enemies';
 if(g.state.units.some(u=>u.team===team&&u.hp>0&&u.visit))return '';
 if(rel.known&&g.state.time-rel.lastContactSeconds<500)return '';
 const site=knownSettlementSite(g,to,team);if(!site)return 'we do not know the way to their hall';
 const gift=(['wood','stone','food'] as const).find(k=>k!==p.good&&tradeSurplus(g,team,k)>=8);if(!gift)return 'we have no gift to send';
 for(const u of c.adults)if(u.type==='worker'&&!u.militia&&free(g,u)&&beginRivalVisit(g,u,site,gift,8))return '';
 return 'nobody was free to go';
}
/** Metal into the hands of those who dig and reap: one paid set at a time, each made at a bench by the one who will use it. */
function toolUp(c:Scene):string{
 const {g,team}=c,kind=g.tribe(team).age>=2&&held(g,team,'iron')>=4?'ironTools' as const:'copperTools' as const;
 if(g.state.units.some(u=>u.team===team&&u.hp>0&&u.farmToolWork&&!u.farmToolWork.paused))return '';
 const issue=farmToolRequirement(g,kind,team);if(issue)return issue[0].toLowerCase()+issue.slice(1);
 for(const u of [...c.adults].filter(u=>u.type==='worker').sort((a,b)=>Number(b.job==='food')-Number(a.job==='food')||a.id-b.id))if(beginFarmToolWork(g,kind,team,undefined,u.id))return '';
 const s=FARM_TOOLS[kind],t=g.tribe(team);return t[kind==='ironTools'?'iron':'copper']<4?'the metal is all used':t.wood<s.wood?'no timber for the handles':'every hand that could use them is busy or has them';
}
/** Raise the works people come to see, the one that adds most first; a second of a kind impresses less. */
function greatWork(c:Scene):string{
 const {g,team}=c,own=g.state.buildings.filter(b=>b.team===team&&b.hp>0),V=CIVIC_PRESTIGE_RULES;
 if(own.some(b=>b.type in V.landmarkValue&&!g.finished(b)))return '';
 const kinds=(Object.keys(V.landmarkValue) as (keyof typeof V.landmarkValue)[]).filter(k=>!buildingEraIssue(g,k,team)).map(k=>({k,gain:V.landmarkValue[k]*V.duplicateMultiplier**own.filter(b=>b.type===k).length})).filter(x=>x.gain>2).sort((a,b)=>b.gain-a.gain);
 if(!kinds.length)return 'we know of nothing greater to raise';
 for(const {k} of kinds){if(!g.canAfford(team,buildingCost(k,g,team)))continue;const s=g.findOpenSpot(c.home.x,c.home.z,k,team);if(s&&g.placeBuilding(k,s.x,s.z,team))return '';}
 return 'we have not laid in enough for it';
}
/** Learning to work metal: a shelter with a bench, and some of the first metal spent on trials. Later ages need a forge. */
function learnSmithing(c:Scene):string{
 const {g,team}=c,t=g.tribe(team),own=g.state.buildings.filter(b=>b.team===team&&b.hp>0),kind=t.age>=1?'forge' as const:'workshop' as const,b=own.find(b=>b.type===kind);
 if(!b){if(!g.canAfford(team,buildingCost(kind,g,team)))return `we cannot yet pay for a ${kind==='forge'?'forge':'crafting shelter'}`;const s=g.findOpenSpot(c.home.x,c.home.z,kind,team);return s&&g.placeBuilding(kind,s.x,s.z,team)?'':'there is no room for it';}
 if(!g.finished(b)||kind==='forge')return '';
 if(g.state.units.some(u=>u.team===team&&u.hp>0&&u.copperStudy&&!u.copperStudy.paused))return '';
 return beginCopperStudy(g,b.id,team)?'':(copperStudyIssue(g,b.id,team)??'nobody was free to try').toLowerCase();
}
/** Safe storage: enlarge the store that stands; a new one near home only when the homes call for it. */
function storeUp(c:Scene):string{
 const {g,team}=c;if(g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.type==='warehouse'&&(!g.finished(b)||b.expansion)))return '';
 if(!storeRoomWanted(g,team,true))return 'our stores already hold a year of food';
 const step=storeStep(g,team);if(step?.kind==='enlarge'&&planExpansion(g,step.b,step.axis,team))return '';if(step?.kind!=='new')return step?.kind==='save'?'not enough timber to enlarge the storehouse':'the stores we have are enough for our homes';
 if(!g.canAfford(team,buildingCost('warehouse',g,team)))return 'not enough timber for a storehouse';const s=g.findOpenSpot(c.home.x,c.home.z,'warehouse',team);return s&&g.placeBuilding('warehouse',s.x,s.z,team)?'':'there is no room for it';
}
export const fieldsToWater=(g:Game,team:number)=>{enableIrrigation(g);return g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0&&g.finished(b));};
function waterFields(c:Scene):string{
 const {g,team}=c,open=fieldsToWater(g,team).filter(b=>fieldWater(g,b).kind==='dry');if(open.some(b=>fieldWater(g,b).digging!==undefined))return '';
 let why='every field in reach has water';for(const b of open){const r=digDitch(g,team,b.id);if(r.ok)return '';why=r.reason;}return why[0].toLowerCase()+why.slice(1);
}
/** The worn ways our own carriers use most: these are what a road is worth laying on. */
export const waysOf=(g:Game,team:number)=>routeCorridors(g).filter(k=>corridorOwner(k)===team).sort((a,b)=>(b.byTeam[team]||0)-(a.byTeam[team]||0));
function layRoad(c:Scene):string{
 const {g,team}=c,w=waysOf(g,team);if(w.some(k=>k.surface&&k.surface.team===team&&!roadSurfaced(k)))return '';
 let why='no way is worn enough yet';for(const k of w.slice(0,6)){const r=orderRoad(g,team,k.id);if(r.accepted)return '';if(!/beaten|already/.test(r.reason))why=r.reason;}return why[0].toLowerCase()+why.slice(1);
}
/** Real food leaves the stores and is shared out. People remember who fed them. */
function feast(c:Scene):string{
 const {g,team,t,f}=c;if((t.goodwill??0)>=12)return '';
 const lots=planFoodWithdrawal(g,team,Math.ceil(.35*g.popNow(team)*(c.year/2)*FOOD_PER_PERSON_SECOND));if(!lots||f.foodSeconds<300)return 'there is not enough put by to share';
 if(!commitFoodWithdrawal(g,team,lots))return 'the stores could not be opened';t.goodwill=Math.min(30,(t.goodwill??0)+14);return '';
}
/** Tin ore is no use until a kiln has turned it to metal; then it goes into the copper. */
export function workTin(g:Game,team:number):boolean{
 const t=g.tribe(team);if(t.age<1)return false;if(rivalCastBronze(g,team))return true;
 if((t.items?.tinOre||0)<BRONZE_RULES.smeltOre)return false;
 if((t.items?.charcoal||0)<BRONZE_RULES.smeltCharcoal){ // no fire hot enough without charcoal
  if(g.state.production?.projects.some(p=>p.team===team&&p.recipe==='makeCharcoal'&&!['complete','lost'].includes(p.phase)))return false;
  for(const h of g.state.buildings.filter(b=>b.team===team&&b.type==='hearth'&&b.hp>0&&g.finished(b)))for(const u of g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.militia&&Math.hypot(u.x-h.x,u.z-h.z)<60&&free(g,u)&&u.carry===0).slice(0,4))if(!productionIssue(g,'makeCharcoal',h.id,u.id)&&beginProduction(g,'makeCharcoal',h.id,u.id))return true;
  return false;}
 if(g.state.production?.projects.some(p=>p.team===team&&p.recipe==='smeltTin'&&!['complete','lost'].includes(p.phase)))return false;
 if(!g.state.buildings.some(b=>b.team===team&&b.type==='kiln'&&b.hp>0)){const h=g.campOf(team);if(g.canAfford(team,buildingCost('kiln',g,team))&&!buildingEraIssue(g,'kiln',team)){const s=g.findOpenSpot(h.x,h.z,'kiln',team);return !!s&&!!g.placeBuilding('kiln',s.x,s.z,team);}return false;}
 for(const k of g.state.buildings.filter(b=>b.team===team&&b.type==='kiln'&&b.hp>0&&g.finished(b)))for(const u of g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.militia&&Math.hypot(u.x-k.x,u.z-k.z)<60&&free(g,u)&&u.carry===0).slice(0,4))if(!productionIssue(g,'smeltTin',k.id,u.id)&&beginProduction(g,'smeltTin',k.id,u.id))return true;
 return false;
}
export function carryOut(c:Scene,p:Pursuit):string{
 const {g,team}=c;
 switch(p.way){
  case 'dig':return dig(c,p);
  case 'poach':{const why=dig(c,p);trespass(c,p);return why;}
  case 'trade':return bargain(c,p);
  case 'court':return woo(c,p);
  case 'search':{const ground=likelyGround(g,team,p.good,c.home);if(!ground)return 'no unseen country is left in reach';p.site=ground;
   if(g.state.units.some(u=>u.team===team&&u.hp>0&&u.scout))return '';return dispatchTeamScout(g,team,300)?'':'nobody could be spared to go';}
  case 'bridge':{if(!p.site)return 'the place is forgotten';if(g.state.buildings.some(b=>b.team===team&&b.type==='bridge'&&b.hp>0&&!g.finished(b)))return '';
   if(!g.canAfford(team,BUILDINGS.bridge))return 'not enough timber for a bridge';const s=findCrossing(g,p.site,c.home,team);return s&&g.placeBuilding('bridge',s.x,s.z,team)?'':'no crossing narrow enough is known';}
  case 'take':{const w=activeCampaign(g,team);if(w)return w.target===p.target?'':'the host is away at another war';const a=assessInvasion(g,team);return a.choice?.target===p.target?'':(a.considered.find(x=>x.target===p.target)?.why??a.blocked??'').toLowerCase();}
  default:return '';
 }
}
/** Steps that need no goods fetched but do need somebody told to begin. */
export function orderWork(c:Scene,v:Verb):string{return v==='tools'?toolUp(c):v==='build'?greatWork(c):v==='master'?learnSmithing(c):v==='store'?storeUp(c):v==='water'?waterFields(c):v==='road'?layRoad(c):v==='feast'?feast(c):'';}
