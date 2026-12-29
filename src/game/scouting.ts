import {rivalDifficulty,difficulty} from './difficulty';
import {journeyPermit} from './rulersRuntime';
import {scoutHomeShare,SCOUT_PROVISION_RULES,loadScoutProvisions,tickScoutProvisions,scoutReturnBudgetLow,scoutHomeApproach,scoutPackedSeconds,scoutTravelSeconds,returnScoutPackAtCache} from './scoutProvisions';
import {hasTaskCommitment} from './workCommitments';
import {recordCoastalReview} from './coastalStrategy';
import {supplyReached} from './campAnchor';
import {connectedForUnit,requestWaterNavigation} from "./waterTravel";
import {isRivalTeam} from "./factions";
import type { Game } from "./sim";
import type { Unit,ResourceNode } from "./types";
import {gathererOccupants} from './guardDuty';
import { isDependent, reserveSeconds } from "./settlement";
import {noteNeighbourSites} from './rivalConquest';
import {notePlayerSite} from './rivalInvasion';
import {strategyOf} from './strategy/state';
import {sharedAuto} from './autoScope';
import {recordSocietyContact,societyRelation,SOCIETY_RELATION_RULES} from "./societyRelations";
export const SCOUTING_RULES={gridWidth:32,/** the first two legs go this far at most: a road beyond that is hard to find in unknown land */farLegMetres:280,paidCanoeFrontierBonusMetres:180,paidCanoeFrontierRadiusMetres:320,sampleRangeMetres:18,foodSampleUnits:8,sampleWorkSeconds:70} as const;
const GRID = SCOUTING_RULES.gridWidth;
export function scoutKnowledge(g: Game, u: Unit) {
  // Player vision already follows actual owned bodies; inherited return packs
  // must not create an invalid NPC-only private memory for team zero.
  if(!isRivalTeam(u.team))return{team:u.team,cells:[] as number[]};
  const memories = (g.state.rivalKnowledge ??= []);
  let memory = memories.find((m) => m.team === u.team);
  if (!memory) {
    memory = { team: u.team, cells: [] };
    memories.push(memory);
  }
  const HALF=g.world.size/2,CELL=g.world.size/GRID;
  const ix = Math.floor((u.x + HALF) / CELL),
    iz = Math.floor((u.z + HALF) / CELL);
  for (let z = iz - 1; z <= iz + 1; z++)
    for (let x = ix - 1; x <= ix + 1; x++)
      if (x >= 0 && z >= 0 && x < GRID && z < GRID && !memory.cells.includes(z * GRID + x))
        memory.cells.push(z * GRID + x);
  return memory;
}
/** Eight ways out, opposite ones after each other; how much they have seen says whose turn it is. */
const scoutBearing=(team:number,seen:number)=>(team*3+Math.floor(seen/9)*3)%8*Math.PI/4;
/** Choose the lowest-cost unknown cell whose outward leg plus return to a
 * real connected cache fits the remaining finite pack. Rank inexpensive
 * distances before terrain/component checks; bounded scouts no longer scan
 * all 1024 component labels on every leg in a large empire. */
export function nextScoutTarget(g: Game, u: Unit) {
 const cells = new Set(scoutKnowledge(g,u).cells),home=scoutHomeApproach(g,u);
 if(!home)return null;
 const HALF=g.world.size/2,CELL=g.world.size/GRID,budget=scoutPackedSeconds(g,u)-SCOUT_PROVISION_RULES.returnReserveSeconds;
 const hunt=strategyOf(g.state,u.team)?.pursuit,lead=hunt?.way==='search'?hunt.site:undefined; // looking for something: make for the likely ground
 // Nobody tells them where others live. The first walk goes far out, each time another way; after that the nearest blank ground.
 const far=!lead&&isRivalTeam(u.team)&&!!u.scout&&u.scout.legs<2||!lead&&isRivalTeam(u.team)&&!u.scout,way=scoutBearing(u.team,cells.size);
 const options:{x:number;z:number;d:number;score:number}[]=[];
 for(let i=0;i<GRID*GRID;i++){
  const x=((i%GRID)+.5)*CELL-HALF,z=(Math.floor(i/GRID)+.5)*CELL-HALF;if(u.team===0?g.exploredAt(x,z):cells.has(i))continue;
  const d=Math.hypot(x-u.x,z-u.z);
  if(scoutTravelSeconds(u,d+Math.hypot(x-home.spot.x,z-home.spot.z))>budget)continue;
  if(far&&d>SCOUTING_RULES.farLegMetres)continue;
  const out=Math.hypot(x-home.spot.x,z-home.spot.z);
  const lean=lead?1.5*Math.hypot(x-lead.x,z-lead.z):far?-d-out*Math.cos(Math.atan2(x-home.spot.x,z-home.spot.z)-way):0;
  options.push({x,z,d,score:lean+d});
 }
 const canoe=u.haulage==='canoe';
 const possibleBonus=(p:{d:number})=>canoe&&p.d<=SCOUTING_RULES.paidCanoeFrontierRadiusMetres?SCOUTING_RULES.paidCanoeFrontierBonusMetres:0;
 options.sort((a,b)=>a.score-possibleBonus(a)-(b.score-possibleBonus(b)));
 let best:{x:number;z:number}|null=null,score=Infinity;
 for(const p of options){
  if(p.score-possibleBonus(p)>=score)break;
  if(g.height(p.x,p.z)<=g.waterAt(p.x,p.z)+.3||!connectedForUnit(g,u,p.x,p.z))continue;
  const value=p.score-(possibleBonus(p)&&!g.workBoard.connected(g,u.x,u.z,p.x,p.z)?possibleBonus(p):0);
  if(value<score){score=value;best={x:p.x,z:p.z};}
 }
 return best;
}
/** A completed exploration leg can investigate a genuinely nearby wild crop
 * or badly needed loose stone. No unseen distant resource scan: only nodes
 * inside the scout's physical sampling radius are eligible. Actual work and
 * cargo use the ordinary worker gather executor, including seeds and depletion. */
function chooseScoutSample(g:Game,u:Unit):ResourceNode|undefined{
 if(!isRivalTeam(u.team)||!u.scoutProvisions||u.carry||scoutReturnBudgetLow(g,u))return undefined;
 const home=scoutHomeApproach(g,u);if(!home)return undefined;
 const t=g.tribe(u.team),R=SCOUTING_RULES,budget=scoutPackedSeconds(g,u)-SCOUT_PROVISION_RULES.returnReserveSeconds-R.sampleWorkSeconds;
 if(budget<=0||g.state.units.some(e=>e.hp>0&&e.team!==u.team&&g.isFoe(u.team,e.team)&&Math.hypot(e.x-u.x,e.z-u.z)<25))return undefined;
 let best:ResourceNode|undefined,score=-Infinity;
 const consider=(n:ResourceNode,priority:number)=>{
  const d=Math.hypot(n.x-u.x,n.z-u.z);
  if(d>R.sampleRangeMetres||n.amount<4||n.planted||scoutTravelSeconds(u,d+Math.hypot(n.x-home.spot.x,n.z-home.spot.z))>budget||gathererOccupants(g,n)||!g.walkable(n.x,n.z)||!connectedForUnit(g,u,n.x,n.z))return;
  if(priority-d>score){best=n;score=priority-d;}
 };
 for(const n of g.state.forage){
  const crop=n.cropCandidate;
  if(crop&&!t.cultivated?.includes(crop)&&(t.cropSamples?.[crop]||0)<4)consider(n,100);
  else if(!crop&&reserveSeconds(g,u.team)<600)consider(n,30);
 }
 if(t.stone<25)for(const n of g.state.stones)consider(n,40);
 return best;
}

/** Every people looks beyond its own hills. The player's do it while Auto governs; by hand the player sends whom they like. */
const sendsScouts=(g:Game,team:number)=>isRivalTeam(team)||team===0&&g.state.fullAutonomy===true&&sharedAuto(g,0);
/** A handful of people cannot spare the one who would find something: he is a fifth of them. */
const grown=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner).length;
export function tickScouts(g: Game, dt: number) {
  tickScoutProvisions(g,dt);
  g.state.scoutTimer = (g.state.scoutTimer ?? 120) - dt;
  if (g.state.scoutTimer > 0) return;
  g.state.scoutTimer = 90/Math.max(1,difficulty(g).rivalAggression);
  for (const t of g.state.tribes) if(grown(g,t.id)>=6)dispatchTeamScout(g,t.id);
}
/** Send one scout for this society if it can spare one. `least` lowers the food it must hold, for a people that has something to find. */
export function dispatchTeamScout(g:Game,team:number,least?:number):boolean{
  for (const t of [g.tribe(team)]) {
    if (
      !t || !sendsScouts(g,t.id) ||
      !t.alive ||
      reserveSeconds(g,t.id)<Number(least??journeyPermit(g,t.id,'explore')?.reserve??450)*scoutHomeShare(g,t.id)/Math.max(1,rivalDifficulty(g,t.id).aggression) || g.popNow(t.id)<5 ||
      g.state.units.filter((u) => u.team === t.id && u.hp > 0 && u.scout).length>=Math.min(4,Math.max(1,Math.floor(g.popNow(t.id)/25)))
    )
      continue;
    const candidates = g.state.units.filter(
      (u) =>
        u.team === t.id &&
        u.type === "worker" &&
        u.hp >=u.maxHp*SCOUT_PROVISION_RULES.departureHealthFraction && (u.thirstSeconds||0)<SCOUT_PROVISION_RULES.departureMaximumThirstSeconds &&
        !isDependent(g, u) && !u.prisoner&&!u.militia&&!hasTaskCommitment(u)&&
        !u.societyMissionId&&!u.coastalVoyageId&&!u.coastalCommissionId && !u.emergency &&
        !u.recalled && !u.envoy && !u.scout && !u.scoutProvisions && u.drill == null && u.buildOrder === undefined &&
        !u.jobLock && !u.tamingWork&&!u.husbandryWork && !u.tributeJourney && !u.visit && !u.weaponWork && !u.haulageWork && !u.farmToolWork && !u.studyCrop &&
        !u.foundingJourney &&
        u.carry === 0 &&
        ["idle", "hold", "gather"].includes(u.order),
    );
    candidates.sort((a,b)=>Number(b.haulage==='canoe')-Number(a.haulage==='canoe')||a.id-b.id);
    if(candidates[0]?.haulage==='canoe'&&requestWaterNavigation(g,false).status==='pending'){g.state.scoutTimer=Math.min(g.state.scoutTimer??1,1);recordCoastalReview(g,t.id,'scout-water-preparing','Preparing the current amphibious route');continue;}
    // A blocked pedestrian must not prevent a canoe owner or another resident
    // from surveying a reachable frontier. Do not expose unknown resources.
    let u:Unit|undefined,target:{x:number;z:number}|null=null;
    for(const candidate of candidates.slice(0,8)){
      target=nextScoutTarget(g,candidate);
      if(target){u=candidate;break;}
    }
    if (!u||!target) continue;
    g.interruptMission(u);
    u.scout = { legs: 0, returning: false,preparing:true };
    u.node = null;
    u.target = null;
    u.order = "move";
    u.tx = target.x;
    u.tz = target.z;
    u.stuckT = 0;
    return true;
  }
  return false;
}
export function scoutAI(g: Game, u: Unit, dt: number) {
  if (!u.scout) return false;
  scoutKnowledge(g, u);
  const m = u.scout;
  if(m.preparing){
    const home=scoutHomeApproach(g,u);
    if(!home){u.scout=undefined;u.order='idle';return true;}
    u.order='move';u.workReason='Walking home to load finite scouting food and water';u.tx=home.spot.x;u.tz=home.spot.z;
    if(!supplyReached(g,u,home.drop,home.spot)){g.steer(u,dt);return true;}
    if(!loadScoutProvisions(g,u)){u.scout=undefined;u.order='idle';return true;}
    const target=nextScoutTarget(g,u);if(!target){returnScoutPackAtCache(g,u);u.scout=undefined;u.order='idle';return true;}
    if(u.haulage==='canoe')recordCoastalReview(g,u.team,'paid-canoe-scout-departed');
    m.preparing=undefined;u.tx=target.x;u.tz=target.z;return true;
  }
  if(scoutReturnBudgetLow(g,u))m.returning=true;
  // The scout retains ownership while the real gather worker runs below.
  // A saved gather order and node preserve progress without another receipt
  // or a new ad-hoc harvest ledger. Leave before the finite return budget.
  if(u.order==='gather'){
    const sample=u.node&&'kind' in u.node&&(u.node.kind==='forage'||u.node.kind==='stone')?u.node as ResourceNode:null;
    if(!m.returning&&sample&&sample.amount>0&&u.carry<SCOUTING_RULES.foodSampleUnits&&u.stuckT<8){
      u.workReason='Investigating a discovered resource — gathering real samples';return false;
    }
    m.returning=true;u.order='move';u.node=null;u.job=null;g.invalidateRoute(u);
  }else if(u.order==='return'||u.order==='idle'){m.returning=true;u.order='move';u.node=null;u.job=null;}
  if (u.stuckT > 16 && m.returning) {
    u.scout = undefined;
    u.order = "return";u.recalled=true;u.stationOnArrival=false;
    u.workReason="Scouting return needs a reachable camp, store or crossing";
    return true;
  }
  if (u.stuckT > 8 || m.legs >= (journeyPermit(g,u.team,'explore')?.legs ?? 5) || reserveSeconds(g,u.team)<(journeyPermit(g,u.team,'explore')?.recall??180)*scoutHomeShare(g,u.team)) m.returning = true;
  if (m.returning) {
    const destination=scoutHomeApproach(g,u);
    if(!destination){
      u.scout=undefined;u.recalled=true;u.stationOnArrival=false;u.order='return';
      u.workReason='Scouting return needs a reachable camp or store';return true;
    }
    u.tx = destination.spot.x;
    u.tz = destination.spot.z;
    u.workReason = "Bringing scouting knowledge home";
    if (supplyReached(g,u,destination.drop,destination.spot)) {
      returnScoutPackAtCache(g,u);u.scout = undefined;
      // Any retained cargo stays on its existing return executor; scouting
      // never credits supplies or duplicates the communal cache itself.
      u.order = u.carry>0?"return":"idle";u.node=null;u.stuckT=0;
      if(u.carry>0){u.recalled=true;u.stationOnArrival=false;} // existing priority receipt before a new job/visit intercepts the scout
      u.workReason='Home from scouting — joining village work';
      return true;
    }
  } else {
    u.workReason = "Exploring beyond their village";
    // Record genuine meetings during scouting, even before the scout makes it home.
    // Only inspect immediate neighbours when a scout reaches a leg or a new contact.
    if(Math.floor(g.state.time/2)>Math.floor((g.state.time-dt)/2)){
      noteNeighbourSites(g,u.team);if(isRivalTeam(u.team))notePlayerSite(g,u.team);
      const radius=SOCIETY_RELATION_RULES.contactRadiusMeters;
      const other=g.state.units.find(v=>v.team!==u.team&&v.team!==3&&v.hp>0&&Math.hypot(v.x-u.x,v.z-u.z)<=radius);
      if(other)recordSocietyContact(g,u,other);
      else {const hall=g.state.buildings.find(b=>b.type==='townhall'&&b.team!==u.team&&b.team!==3&&b.hp>0&&Math.hypot(b.x-u.x,b.z-u.z)<=radius+Math.max(b.w,b.d)*.5);if(hall)recordSocietyContact(g,u,hall);}
    }
  }
  if (g.steer(u, dt) && !m.returning) {
    m.legs++;
    const sample=chooseScoutSample(g,u);
    if(sample){
      u.node=sample;u.job=sample.kind==='stone'?'stone':'food';u.order='gather';u.gatherT=0;u.workReason='Investigating a discovered resource — gathering real samples';g.invalidateRoute(u);return true;
    }
    const next = nextScoutTarget(g, u);
    if (next) {
      u.tx = next.x;
      u.tz = next.z;
    } else m.returning = true;
  }
  return true;
}
