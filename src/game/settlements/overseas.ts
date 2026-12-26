/** Families who settle across the water. When no dry way leads to the place a people has chosen, those who go take their timber and food down to the quay,
 * cross in the ships that are really there, and raise their hall on the other shore. With no ship, one is asked for first and they wait at home.
 * The same for every people. Where to go is the ruler's choice among the shores its own sailors have seen (strategy/land.ts); this is the way there. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {boardRiverboat,boatCrew,canRowRiverboat,commandRiverboat,landRiverboat,riverboatDestination,riverboatWaterPoint,type Riverboat} from '../boats';
import {boatClass} from '../boatClasses';
import {tradeOfHull} from '../shipHold';
import {requestWaterNavigation} from '../waterTravel';
import {knownCoastalLaunchSites} from '../coastalStrategy';
import {rivalKnowsFn} from '../rivalDevelopment';
import {askForShip} from '../shipwright';
import {dockAt} from '../sea/harbour';
import {observedSeaStorm} from '../seaStorms';
import {seaExplorationOwnsBoat} from '../seaExplorationReservations';
import {buildingCost} from '../construction';
import {isDependent} from '../settlement';
import {hasTaskCommitment} from '../workCommitments';
import {receiveFood} from '../pantry';
import {lifeEvent} from '../communities';
import {lastSurvey,survey} from '../strategy/land';
import {answerSeaColony,playerSeaVoyages} from '../playerSeaVoyages';
import {dispatchExploration,exploredColonySite} from '../explorationParties';
import {autoOn} from '../autoScope';
import {foundHearth} from './foundingCard';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {motherTown,townsWanted} from './outpost';

type P={x:number;z:number};
/** One settler's place in a ship. Everybody in her carries the same record, so whoever lives can finish the voyage. */
export type Passage={id:number;/** water off the new shore, and the beach */sea:P;land:P;/** where they go aboard */home:P;/** she waits for the late until then */by:number;sailed?:number;/** when they began to step ashore */ashore?:number};
export const OVERSEAS={waitSeconds:240,boardReach:24,landReach:10,/** a town lies no farther from its beach */inland:190,nearSea:4,/** longest crossing before they turn for home */longest:900,sound:.4,harbourReach:170,harbourSeconds:60,stuck:12,/** as long as stepping ashore may take */stepAshore:20,askAgain:10} as const;
const R=OVERSEAS,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
const passage=(u:Unit)=>u.foundingJourney?.ship;
const knows=(g:Game,team:number)=>team===0?(x:number,z:number)=>g.exploredAt(x,z):rivalKnowsFn(g,team);
const home=(g:Game,u:Unit|undefined,p:P)=>!!u&&g.workBoard.connected(g,u.x,u.z,p.x,p.z);
/** Ships lying at our own quays with nobody aboard and nothing to do. */
export function freeShips(g:Game,team:number):Riverboat[]{
 return(g.state.boats??[]).filter(b=>b.team===team&&b.hp>boatClass(b).maxHp*R.sound&&!b.war&&!b.exploration&&!tradeOfHull(g,b.id)&&!seaExplorationOwnsBoat(g,b.id)&&!boatCrew(g,b.id).length&&!g.state.playerSeaVoyages?.some(v=>v.boat===b.id)&&!g.state.coastalVoyages?.some(v=>v.boatId===b.id&&v.phase!=='complete'&&v.phase!=='lost')&&dockAt(g,b,team)).sort((a,b)=>b.capacity-a.capacity||a.id-b.id);
}
/** Water we could set out from: a ship, a quay, or a shore where a quay could stand. */
function launches(g:Game,team:number):P[]{
 const ships=freeShips(g,team);if(ships.length)return ships.slice(0,2);
 const docks=g.state.buildings.filter(b=>b.team===team&&b.type==='dock'&&b.hp>0).map(d=>riverboatWaterPoint(g,d.x,d.z)).filter((p):p is P=>!!p);
 return docks.length?docks.slice(0,2):knownCoastalLaunchSites(g,team,knows(g,team)).slice(0,2).map(s=>s.launch);
}
/** Firm ground beside the water. */
const dry=(g:Game,x:number,z:number)=>g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.3;
/** Beaches within a walk of a place, nearest first: out from it in every direction to the first water, then the last firm ground before it. */
export function beachesBy(g:Game,p:P,seen:(x:number,z:number)=>boolean):P[]{
 const out:P[]=[];
 for(let i=0;i<32;i++){const cx=Math.cos(i*Math.PI/16),cz=Math.sin(i*Math.PI/16);
  for(let r=4;r<=R.inland;r+=4){const x=p.x+cx*r,z=p.z+cz*r;if(!g.withinWorld(x,z,8))break;if(g.height(x,z)>=g.waterAt(x,z)+.1)continue;
   for(let k=0;k<=8;k++){const a=p.x+cx*(r-k),b=p.z+cz*(r-k);if(dry(g,a,b)&&g.height(a,b)>g.waterAt(a,b)+.5){/* a tide must not take the beach while they step ashore */if(seen(a,b)&&riverboatWaterPoint(g,a,b,8)&&g.workBoard.connected(g,a,b,p.x,p.z))out.push({x:a,z:b});break;}}
   break;}}
 return out.sort((a,b)=>dist(a,p)-dist(b,p));
}
export type SeaWay={/** water off the new shore, and the beach */sea:P;land:P;/** where our people go aboard */home:P};
/** Firm ground beside a ship or a quay, from which our people can step aboard. */
function boardingPlace(g:Game,team:number,from:P):P|null{
 const folk=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.boat).sort((a,b)=>dist(a,from)-dist(b,from)).slice(0,4);
 for(let r=2;r<=R.boardReach-4;r+=2)for(let i=0;i<24;i++){const x=from.x+Math.cos(i*Math.PI/12)*r,z=from.z+Math.sin(i*Math.PI/12)*r;if(dry(g,x,z)&&folk.some(u=>g.workBoard.connected(g,u.x,u.z,x,z)))return{x,z};}
 return null;
}
function wayFrom(g:Game,team:number,from:P,p:P):SeaWay|null{
 if(requestWaterNavigation(g,true).status!=='ready')return null;const home=boardingPlace(g,team,from);if(!home)return null;
 for(const land of beachesBy(g,p,knows(g,team)).slice(0,8)){const sea=riverboatDestination(g,from,land.x,land.z);if(sea&&dist(sea,land)<=R.landReach-1)return{sea,land,home};}
 return null;
}
/** The way over the sea to a place, when we have seen a beach there that a boat of ours could reach. */
export function shoreBy(g:Game,team:number,p:P):SeaWay|null{for(const from of launches(g,team)){const w=wayFrom(g,team,from,p);if(w)return w;}return null;}
/** A town has outgrown itself and no shore across the water is known: reason enough to go and look. */
export function seeksShore(g:Game,team:number):boolean{
 const s=lastSurvey(g,team);if(s?.offers.some(o=>o.sea))return false;
 return g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0).length<townsWanted(g,team)&&!!motherTown(g,team,2);
}
/** The best ground across the water that the player's own people have seen, or nothing. */
export function farPlace(g:Game):P|null{
 const folk=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.boat&&!isDependent(g,u)).slice(0,6);if(!folk.length)return null;
 for(const o of survey(g,0,g.campOf(0),folk,g.tribe(0).age>=2?'iron':'copper').offers){if(!o.sea)continue;const site=exploredColonySite(g,o);if(site&&shoreBy(g,0,site))return site;}
 return null;
}
export type SetOut={went:Unit[];why:string};
/** Send these people, and the small children of theirs who live with them, in the ships there are. Nobody goes when there is no ship: one is asked for. */
export function setOutBySea(g:Game,team:number,adults:readonly Unit[],site:P):SetOut{
 const ways=freeShips(g,team).map(b=>({b,c:wayFrom(g,team,b,site)})).filter((w):w is {b:Riverboat;c:SeaWay}=>!!w.c);
 if(!ways.length){const a=askForShip(g,team,undefined,0,true);return{went:[],why:a.reason};}
 const left=[...adults].sort((a,b)=>a.id-b.id),went:Unit[]=[],kids=g.state.units.filter(u=>u.team===team&&u.hp>0&&isDependent(g,u)&&!u.boat&&!u.foundingJourney&&!u.emergency&&!hasTaskCommitment(u));
 for(const {b,c} of ways){
  const crew:Unit[]=[];
  while(left.length&&crew.length<b.capacity){const u=left[0];if(!home(g,u,c.home)){left.shift();continue;}left.shift();crew.push(u);
   for(const k of kids)if(crew.length<b.capacity&&!went.includes(k)&&!crew.includes(k)&&k.parents?.includes(u.id)&&home(g,k,c.home))crew.push(k);}
  if(crew.filter(u=>canRowRiverboat(g,u)).length<2)continue; // one pair of hands is no crew
  for(const u of crew){g.interruptMission(u);u.foundingJourney={x:site.x,z:site.z,leader:false,ship:{id:b.id,sea:{...c.sea},land:{...c.land},home:{...c.home},by:g.state.time+R.waitSeconds}};}
  went.push(...crew);if(!left.length)break;
 }
 return{went,why:went.length?'':'Too few hands for a ship'};
}
function stay(g:Game,u:Unit,why:string){
 const m=u.foundingJourney;if(m?.rations)receiveFood(g,u.team,m.rations,'provisions');
 u.foundingJourney=undefined;if(u.boat)return;u.order=u.carry>0?'return':'idle';u.node=null;u.target=null;u.workReason=why;g.invalidateRoute(u);
}
/** One settler ashore: down to the ship, or up from the beach. Returns false once the sea is behind them. */
export function passageOnFoot(g:Game,u:Unit,dt:number):boolean{
 const m=u.foundingJourney!,p=m.ship!,b=g.state.boats?.find(b=>b.id===p.id&&b.hp>0&&b.team===u.team);
 if(p.sailed!==undefined){if(u.team===0)return ashoreTogether(g,u,p,m);delete m.ship;u.stuckT=0;u.order='move';u.tx=m.x;u.tz=m.z;g.invalidateRoute(u);return false;}
 if(!b){stay(g,u,'The ship is gone');return true;}
 u.order='move';u.workReason='Going down to the ship';
 if(dist(u,b)<=R.boardReach&&boardRiverboat(g,b.id,[u],u.team,true,R.boardReach))return true;
 u.tx=p.home.x;u.tz=p.home.z;if(dist(u,p.home)>1.5)g.steer(u,dt);return true;
}
/** The player's settlers wait on the beach for the last of them, then lay out their town as any founding party does. */
function ashoreTogether(g:Game,u:Unit,p:Passage,site:P):boolean{
 u.order='hold';u.workReason='Waiting on the beach for the others';const now=g.state.time;if(now<(p.ashore??0))return true;
 const folk=g.state.units.filter(x=>x.team===0&&x.hp>0&&x.foundingJourney?.ship?.id===p.id);if(folk.some(x=>x.boat))return true;
 const kept=folk.map(x=>x.foundingJourney!);for(const x of folk){x.foundingJourney=undefined;x.order='idle';x.stationOnArrival=undefined;x.jobLock=false;}
 const at=g.placementIssue('townhall',site.x,site.z,0)?exploredColonySite(g,site)??site:site,r=foundHearth(g,at,'town',{party:folk.map(x=>x.id),expeditionOrigin:{x:u.x,z:u.z}});
 if(r.ok){lifeEvent(g,0,'Our people have landed and begin a new town.',at.x,at.z);return true;}
 if(now-p.sailed!>R.longest)return true; // they make do with the shore they have and go to work
 folk.forEach((x,i)=>{x.foundingJourney={...kept[i],ship:{...kept[i].ship!,ashore:now+R.askAgain}};x.order='hold';x.workReason=r.reason;});return true;
}
const clocks=new WeakMap<object,{sea:number;quay:number}>();
export function tickOverseas(g:Game){
 const now=g.state.time;let c=clocks.get(g.state);if(!c||now<c.sea-R.harbourSeconds)clocks.set(g.state,c={sea:0,quay:0});if(now<c.sea)return;c.sea=now+1;
 const ships=new Map<number,Unit[]>();for(const u of g.state.units){const p=passage(u);if(p&&u.hp>0){const l=ships.get(p.id);if(l)l.push(u);else ships.set(p.id,[u]);}}
 for(const [id,folk] of ships)voyage(g,id,folk);
 if(now>=c.quay){c.quay=now+R.harbourSeconds;for(const t of g.state.tribes)if(t.alive&&t.id!==3&&(t.id!==0||g.state.autoWorkEnabled===true))farHarbour(g,t.id);if(autoOn(g,0)&&g.state.fullAutonomy)lookOverseas(g);}
}
function voyage(g:Game,id:number,folk:Unit[]){
 const b=g.state.boats?.find(b=>b.id===id&&b.hp>0),p=passage(folk[0])!,now=g.state.time,aboard=folk.filter(u=>u.boat?.phase==='aboard'&&u.boat.id===id);
 if(!b){for(const u of folk)if(!u.boat)stay(g,u,'The ship is lost');return;}
 const captain=g.state.units.find(u=>u.id===b.captain&&u.hp>0);
 if(p.sailed===undefined){
  if(aboard.length<folk.length&&now<p.by)return;
  if(aboard.filter(u=>canRowRiverboat(g,u)).length<2){landRiverboat(g,id,p.home)||landRiverboat(g,id);for(const u of folk)stay(g,u,'The crossing is put off');return;}
  if(observedSeaStorm(g,b)||!captain)return; // they lie at the quay until it blows over
  // Timber, food and the word go with somebody who is aboard.
  const lead=folk.find(u=>u.foundingJourney!.leader);if(lead&&!aboard.includes(lead)){const heir=aboard.find(u=>canRowRiverboat(g,u))!,a=lead.foundingJourney!,h=heir.foundingJourney!;h.leader=true;if(a.timber!==undefined&&lead.carryType==='wood'&&heir.carry===0){h.timber=a.timber;heir.carry=a.timber;heir.carryType='wood';lead.carry-=a.timber;if(lead.carry<=0){lead.carry=0;lead.carryType=null;}}if(a.rations){h.rations=a.rations;a.rations=0;}}
  if(!commandRiverboat(g,id,p.sea.x,p.sea.z,true)){landRiverboat(g,id);for(const u of folk)stay(g,u,'No way over the water');return;}
  for(const u of folk)if(aboard.includes(u))u.foundingJourney!.ship!.sailed=now;else stay(g,u,'The ship left without them');
  lifeEvent(g,b.team,`${g.tribe(b.team).name}: ${aboard.length} people put to sea to settle another shore`,b.x,b.z);return;
 }
 const wading=folk.filter(u=>u.boat?.phase==='landing');if(wading.length&&!aboard.length){const at=p.ashore??=now;if(now-at>R.stepAshore){p.ashore=now;landRiverboat(g,id);}return;} // the tide took the beach: another spot beside the ship
 if(!aboard.length||!captain)return;
 if(dist(b,p.sea)<=R.nearSea||dist(b,p.land)<=R.landReach){if(landRiverboat(g,id,p.land)||landRiverboat(g,id))return;}
 if(now-p.sailed>R.longest){ // no way in: home again while there is food
  if(dist(b,p.home)<=R.boardReach||now-p.sailed>R.longest*2){if(landRiverboat(g,id,p.home)||landRiverboat(g,id))for(const u of folk)stay(g,u,'Back from the sea');}
  else if(captain.order!=='move'||captain.stuckT>R.stuck){captain.stuckT=0;const q=riverboatWaterPoint(g,p.home.x,p.home.z);if(q)commandRiverboat(g,id,q.x,q.z,true);}
  return;
 }
 if(captain.order!=='move'||captain.stuckT>R.stuck){captain.stuckT=0;commandRiverboat(g,id,p.sea.x,p.sea.z,true);}
}
/** Under full Auto: families want land and no dry ground is left, so a boat goes to look; and what the sailors ask for is granted. */
function lookOverseas(g:Game){
 for(const v of playerSeaVoyages(g))if(v.phase==='sailing'&&v.siteProposal&&!v.colonyApproved)answerSeaColony(g,v.id,true);
 if(playerSeaVoyages(g).length||!g.state.settlements?.parties?.some(p=>p.approved&&p.waitingFor&&!p.site)||farPlace(g))return;
 dispatchExploration(g,{mode:'sea',members:[],crew:4,provisions:24});
}
/** A town no road leads to needs a quay: the ship that brought them lies there from then on. */
function farHarbour(g:Game,team:number){
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(halls.length<2)return;
 const docks=g.state.buildings.filter(b=>b.team===team&&b.type==='dock'&&b.hp>0);
 for(const h of halls.slice(1)){
  if(g.workBoard.connected(g,halls[0].x+4,halls[0].z+6,h.x+4,h.z+6))continue;
  const own=docks.find(d=>dist(d,h)<R.harbourReach&&g.workBoard.connected(g,h.x+4,h.z+6,d.x,d.z)||dist(d,h)<60);
  if(own){if(g.finished(own))for(const b of g.state.boats??[])if(b.team===team&&b.hp>0&&b.dock!==own.id&&!boatCrew(g,b.id).length&&dist(b,own)<R.harbourReach&&!docks.some(d=>d.id===b.dock&&dist(d,b)<R.harbourReach))b.dock=own.id;else if(!g.state.units.some(u=>u.team===team&&u.hp>0&&(u.buildOrder===own.id||u.node===own&&u.order==='build')))raise(g,own,h);continue;}
  const t=g.tribe(team),cost=buildingCost('dock',g,team);if(!g.canAfford(team,cost)||t.wood<(cost.wood??0)+20)continue;
  const at=beachesBy(g,{x:h.x+4,z:h.z+6},knows(g,team)).find(p=>g.placementValid('dock',p.x,p.z,team)&&!!riverboatWaterPoint(g,p.x,p.z));
  if(at&&g.placeBuilding('dock',at.x,at.z,team)){const d=g.state.buildings.at(-1)!;if(d.type==='dock'&&d.team===team)raise(g,d,h);return;}
 }
}
function raise(g:Game,dock:Building,hall:Building){
 const u=g.state.units.filter(u=>u.team===dock.team&&u.hp>0&&u.homeHall===hall.id&&u.type==='worker'&&!u.militia&&!u.boat&&!u.prisoner&&!isDependent(g,u)&&!u.carry&&!u.jobLock&&!u.buildOrder&&!u.emergency&&!u.foundingJourney&&!hasTaskCommitment(u)&&!!g.interactionSpot(u,dock)).sort((a,b)=>dist(a,dock)-dist(b,dock))[0];
 if(!u)return;g.interruptMission(u);u.order='build';u.node=dock;u.tx=dock.x;u.tz=dock.z;u.workReason='Building a quay for the ships from home';
}
registerTickHook('settlements:overseas',g=>tickOverseas(g));
const point=(p:unknown):p is P=>!!p&&Number.isFinite((p as P).x)&&Number.isFinite((p as P).z);
registerStateSanitizer('settlements:overseas',s=>{for(const u of s.units??[]){const m=u?.foundingJourney;if(!m||m.ship===undefined)continue;const p=m.ship as Partial<Passage>;if(!p||!Number.isSafeInteger(p.id)||!point(p.sea)||!point(p.land)||!point(p.home)||!Number.isFinite(p.by)||[p.sailed,p.ashore].some(n=>n!==undefined&&!Number.isFinite(n))||!s.boats?.some(b=>b.id===p.id))delete m.ship;}});
