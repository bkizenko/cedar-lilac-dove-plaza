import {governsItself} from './warLead';
import {onceAStep} from './practiceBuilderRegistry';
import {entranceOpen} from './entrances';
import {seekWayHome} from './strayPeople';
import {buildingHousingPlaces} from './buildingFabric';
import {shelterType,stepBuildingFamily} from './buildingQueries';
import {currentDwelling} from './settlements/householdHomes';
import {surveyFor} from './settlements/scoutRoute';
import {takeRaftTimber,TRAIL_RAFT_RULES} from './trailRaft';
import {quotePackJourneyCare,commitPackJourneyCare,returnPackJourneyCare,packJourneyReturnBudgetLow} from './packJourneyCare';
import {planExpeditionProvisions,commitExpeditionProvisions,expeditionProvisionCapacity,expeditionHome,expeditionAtOwnCache,expeditionProvisionNourishment,consumeExpeditionProvisions,returnExpeditionProvisions,addExpeditionForage,expeditionForageRoom,expeditionForageFood,EXPEDITION_FOOD_CATALOGUE} from './expeditionProvisions';
import {rivalFoodConstructionActive} from './rivalFoodProcessing';
import {workdayAt} from "./daylight";
import {yearSecondsOf} from "./calendarPacing";
import {applyForagePressure,harvestWildPlant,wildPlantsEnabled} from "./ecology";
import type { Game } from "./sim";
import type { Unit } from "./types";
import type {FoodKind} from "./types";
import {carriedFoodLots,withdrawCarriedFood} from "./tradeFood";
import {forageAt,forageRoll,wildFoodNear} from "./wildForage";
import { foodDemand, FOOD_PER_PERSON_SECOND, reserveSeconds } from "./settlement";
import { predisposition } from "./people";
export function beginExpedition(g: Game, u: Unit) {
  if (u.expedition) return true;
  const care=quotePackJourneyCare(g,u,expeditionProvisionCapacity(u));if(!care)return false;
  const riskySurvey=!!surveyFor(g,u);
  const plan=planExpeditionProvisions(g,u,care.reservedUnits,care.stockAfterCare,care.maximumHumanUnits,riskySurvey?0:undefined);
  // A deliberate settler survey may set out empty and live off the land.
  // Do not invent provisions or bypass the pack animal care requirement.
  if(!plan&&riskySurvey&&!u.packAnimal&&care.reservedUnits===0){u.expedition={food:0,returning:false,forage:0};return true;}
  if(!plan||!commitPackJourneyCare(g,u,care))return false;
  return commitExpeditionProvisions(g,u,plan);
}
/** Single explorers live off the land like exploration parties: eat packed food, then carried food, then forage
 * (berries, game, fish) on the way. Low food or health never turns them home on their own; it raises a Recall-advised
 * alert (workReason, banner, Explorers panel) and the player decides. Hard stops that stay automatic: raiders/foes
 * close by, a blocked route. */
export const EXPLORER_FORAGE_RULES={periodSeconds:14,missCooldownSeconds:30,forageBelow:4,healthAlert:.5} as const;
const nextForage=new WeakMap<Unit,number>(),lastAlert=new WeakMap<Unit,string>();
function homeNeed(g:Game,u:Unit){const home=expeditionHome(g,u);if(!home)return null;const distance=Math.hypot(u.x-home.spot.x,u.z-home.spot.z);return{home,distance,need:Math.max(2,(distance/Math.max(1,u.speed))*FOOD_PER_PERSON_SECOND*1.4)};}
/** Why the player should consider recalling this explorer, or null. Never acted on automatically. */
export function expeditionAlert(g:Game,u:Unit):string|null{
  if(!u.expedition||u.expedition.returning)return null;
  if(u.hp<u.maxHp*EXPLORER_FORAGE_RULES.healthAlert)return 'hurt and weak';
  const h=homeNeed(g,u);if(!h)return null;
  const carried=u.carryType==='food'?u.carry:0;
  if(expeditionProvisionNourishment(u)+carried<=h.need)return 'food would not get them home';
  if(packJourneyReturnBudgetLow(g,u,h.distance/Math.max(1,u.speed)))return 'pack-animal care would not last the way home';
  return null;
}
/** Player Recall for a single explorer: walk home with whatever they carry. */
export function recallExplorer(g:Game,u:Unit){
  const e=u.expedition;if(!e||u.hp<=0)return false;const h=homeNeed(g,u);if(!h)return false;
  e.returning=true;u.order='move';u.tx=h.home.spot.x;u.tz=h.home.spot.z;u.workReason='Recalled — returning home';g.invalidateRoute(u);lastAlert.delete(u);return true;
}
/** Eat from carried food (edible kinds only) into the journey pack when the pack is nearly empty. */
function eatCarriedFood(g:Game,u:Unit){
  if(u.carryType!=='food'||u.carry<=0)return false;
  const room=expeditionForageRoom(u);if(room<=1e-9)return false;
  const lots=carriedFoodLots(u);let moved=false;
  for(const kind of Object.keys(lots) as FoodKind[]){
    if(!EXPEDITION_FOOD_CATALOGUE.edible(kind))continue;
    const want=Math.min(lots[kind]||0,expeditionForageRoom(u),6);if(want<=1e-9)continue;
    const taken=withdrawCarriedFood(u,want,kind);if(!taken)continue;
    addExpeditionForage(g,u,taken[kind]||0,u.x,u.z,kind);moved=true;
  }
  return moved;
}
export function expeditionAI(g: Game, u: Unit, dt: number) {
  const e = u.expedition;
  if (!e) return false;
  const home=expeditionHome(g,u);
  if(expeditionAtOwnCache(g,u)&&(e.returning||u.order!=="explore")){
    returnPackJourneyCare(g,u);returnExpeditionProvisions(g,u);lastAlert.delete(u);
    if(e.returning){u.order="idle";u.node=null;u.workReason="Expedition home — unused provisions returned";}
    return false;
  }
  consumeExpeditionProvisions(u,dt*FOOD_PER_PERSON_SECOND*predisposition(u).appetite);
  const distance=home?Math.hypot(u.x-home.spot.x,u.z-home.spot.z):Infinity;
  if(!home&&e.returning){u.workReason='No reachable home cache yet';return false;}
  if (home && e.returning && (u.order !== "move" || Math.hypot(u.tx - home.spot.x, u.tz - home.spot.z) > 1))
    e.returning = false;
  if (u.order !== "explore" && !e.returning) return false;
  const threat = g.state.units.some(
    (p) => p.hp > 0 && g.isFoe(u.team, p.team) && Math.hypot(p.x - u.x, p.z - u.z) < 20,
  );
  if(!e.returning&&expeditionProvisionNourishment(u)<2)eatCarriedFood(g,u);
  if (expeditionForageRoom(u)>1e-9 && !threat && !e.returning && expeditionProvisionNourishment(u) < 12) {
    const patch = g.state.forage.find((n) => n.amount >= 1 && Math.hypot(n.x - u.x, n.z - u.z) < 5 && expeditionForageFood(g,n)!==null);
    if (patch) {
      e.forage += dt;
      u.workReason = "Foraging nearby wild food for the journey";
      if (e.forage >= 8) {
        e.forage -= 8;
        const taken=harvestWildPlant(g,patch,Math.min(1,expeditionForageRoom(u)));
        if(!wildPlantsEnabled(g)){patch.amount-=taken;applyForagePressure(patch,taken);if(patch.amount<=0)patch.regenT=240+(patch.pressure||0)*900;}
        addExpeditionForage(g,u,taken,patch.x,patch.z,expeditionForageFood(g,patch)!);
      }
      if (e.forage > 0) return true;
    } else if(expeditionProvisionNourishment(u)<EXPLORER_FORAGE_RULES.forageBelow&&g.state.time>=(nextForage.get(u)??0)&&(e.forage>0||wildFoodNear(g,u,true)||(nextForage.set(u,g.state.time+EXPLORER_FORAGE_RULES.missCooldownSeconds),false))){
      // Hungry with nothing underfoot: stop and work the land around (same rules as exploration parties).
      e.forage+=dt;u.workReason="Foraging, hunting or fishing on the trail";
      if(e.forage>=EXPLORER_FORAGE_RULES.periodSeconds){
        e.forage=0;const slot=Math.floor(g.state.time/EXPLORER_FORAGE_RULES.periodSeconds),room=expeditionForageRoom(u);
        const armed=u.type!=='worker'||!!u.militia||!!u.caravanArmed||forageRoll(g,0x17bc,u.id,slot)<.35;
        const got=forageAt(g,u,room,{hands:1,armed,roll:forageRoll(g,0x5e1f,u.id,slot),team:u.team});
        if(got)addExpeditionForage(g,u,got.amount,u.x,u.z,got.kind==='fish'?'cookedFish':got.kind==='game'?'meat':'berries');
        else nextForage.set(u,g.state.time+EXPLORER_FORAGE_RULES.missCooldownSeconds);
      }
      if(e.forage>0)return true;
    }
  }
  // Dedicated settlement and animal searches keep their bounded missions.
  if ((u.goatSearchPen!==undefined||surveyFor(g,u))&&(threat||u.stuckT>8))e.returning=true;
  if(threat&&!e.returning&&u.order==='explore'){
   const foe=g.state.units.find(p=>p.hp>0&&g.isFoe(u.team,p.team)&&Math.hypot(p.x-u.x,p.z-u.z)<20);
   if(foe){const a=Math.atan2(u.z-foe.z,u.x-foe.x);for(const turn of [0,.6,-.6,1.2,-1.2]){const x=u.x+Math.cos(a+turn)*20,z=u.z+Math.sin(a+turn)*20;if(g.walkable(x,z)){u.tx=x;u.tz=z;u.stuckT=0;g.invalidateRoute(u);break;}}}
  }
  if(!e.returning&&!u.haulage&&!u.haulageWork&&!surveyFor(g,u)&&u.goatSearchPen===undefined){
   if(e.raftWork!==undefined){e.raftWork+=dt;u.workReason='Building a timber raft on the trail';if(e.raftWork>=TRAIL_RAFT_RULES.workSeconds){delete e.raftWork;u.haulage='canoe';u.stuckT=0;g.invalidateRoute(u);}return true;}
   if(u.stuckT>5&&g.walkable(u.x,u.z)&&[0,1,2,3,4,5,6,7].some(i=>{const x=u.x+Math.cos(i*Math.PI/4)*12,z=u.z+Math.sin(i*Math.PI/4)*12;return g.withinWorld(x,z,8)&&g.height(x,z)<g.waterAt(x,z)-.1;})&&takeRaftTimber(g,u)){e.raftWork=0;return true;}
  }
  const alert=e.returning?null:expeditionAlert(g,u);
  // nobody sits at home to call them back: whoever governs themselves turn round while they still can
  if(alert&&governsItself(g.state,u.team)){e.returning=true;lastAlert.delete(u);}
  else if(alert){if(lastAlert.get(u)!==alert&&u.team===0)g.banner(`${u.name||'An explorer'}: ${alert} — Open Journeys to recall`,6);lastAlert.set(u,alert);}else lastAlert.delete(u);
  const offShift = !workdayAt(g.state.time,g.dayPhase()*24,yearSecondsOf(g.state)).working;
  if (offShift && !g.state.nightWork && !threat && !e.returning && expeditionProvisionNourishment(u)>2 && distance > 18) {
    u.fatigue = Math.max(0, (u.fatigue || 0) - dt / 15);
    u.workReason = "Night camp — resting with journey provisions";
    return true;
  }
  if(expeditionForageRoom(u)>1e-9&&e.returning&&expeditionProvisionNourishment(u)<2){const patch=g.state.forage.find(n=>n.amount>=1&&Math.hypot(n.x-u.x,n.z-u.z)<4&&expeditionForageFood(g,n)!==null);if(patch){e.forage+=dt;if(e.forage>=8){e.forage=0;const taken=harvestWildPlant(g,patch,Math.min(1,expeditionForageRoom(u)));if(!wildPlantsEnabled(g)){patch.amount-=taken;applyForagePressure(patch,taken);if(patch.amount<=0)patch.regenT=240+(patch.pressure||0)*900;}addExpeditionForage(g,u,taken,patch.x,patch.z,expeditionForageFood(g,patch)!);}}}
  if (e.returning&&home) {
    u.order = "move";
    u.tx = home.spot.x;
    u.tz = home.spot.z;
    u.workReason = threat?"Returning — foes on the trail":u.stuckT>8?"Returning — the way is blocked":"Recalled — returning home";
    g.steer(u, dt);
    return true;
  }
  if(alert)u.workReason=`Exploring · Recall advised: ${alert}`;
  return false;
}
/** Who lies where, counted once a step for a people and kept true as each of them lies down or gets up. */
function bedsOf(g:Game,ordinary:boolean,team:number){
  const taken=new Map<number,number>(),where=new Map<number,[number|undefined,number|undefined]>();
  const add=(id:number|undefined,n:number)=>{if(id!==undefined)taken.set(id,(taken.get(id)||0)+n);};
  const move=(p:Unit)=>{
    const was=where.get(p.id);if(was){add(was[0],-1);add(was[1],-1);where.delete(p.id);}if(p.hp<=0)return;
    const d=ordinary&&p.team===team&&!p.prisoner?currentDwelling(p):undefined,now:[number|undefined,number|undefined]=[p.shelterId,d===p.shelterId?undefined:d];
    if(now[0]!==undefined||now[1]!==undefined){add(now[0],1);add(now[1],1);where.set(p.id,now);}
  };
  for(const p of g.state.units)move(p);return{taken,move};
}
/** The roof somebody is on the way to. He goes on to it while there is room: two houses that fill and empty in turn had people walk to and fro between them, tired out, for a whole season. */
const boundFor=new WeakMap<Unit,{id:number;at:number}>();
export function routineRest(g: Game, u: Unit, dt: number) {
  u.shelterId=undefined;
  if (
    (u.type !== "worker" && !(u.militia&&u.huntOnly)) ||
    u.foundingJourney ||
    u.expedition ||
    u.envoy ||
    u.visit ||
    u.scout ||
    u.recalled ||
    u.emergency ||
    u.pillage >= 0 ||
    !["idle", "gather", "build", "return", "hold"].includes(u.order)
  )
    return false;
  if(u.carry>0&&u.order==="return")return false;
  // Recovery has an end: a recovered adult resumes work even before sunrise.
  // Idle adults must reach the work board in a food shortage without a manual order.
  const adult=!u.maturesAt||u.maturesAt<=g.state.time;
  const fatigue=u.fatigue||0;
  const offShift=adult&&!g.state.nightWork&&!workdayAt(g.state.time,g.dayPhase()*24,yearSecondsOf(g.state)).working;
  const urgentFood=offShift&&
    ((u.job==="food"&&u.order==="gather")||(u.order==="idle"&&!u.jobLock)||rivalFoodConstructionActive(g,u))&&reserveSeconds(g,u.team)<240;
  if(fatigue<=.12)u.resting=undefined;
  if(!u.resting&&fatigue>=.85)u.resting=true;
  const resting=u.resting||(!g.state.nightWork&&(adult?offShift&&!urgentFood:g.clockState().period==="Night"))||g.state.weather==="storm";
  if (!resting) {
    if (/^(Sleeping|Sheltering|Seeking shelter|Night camp)/.test(u.workReason || "")) u.workReason = undefined;
    u.fatigue = Math.max(0,Math.min(1, fatigue + (u.order==="hold"||u.order==="idle"?-dt/60:dt/240)));
    return false;
  }
  // Distant gatherers camp by their work at night instead of spending every
  // short game day repeating a round trip. Severe storms still require shelter.
  // The actor pass keeps shelters in building order. Recheck type for the live-list fallback
  // and always read ownership, completion and position from the current building.
  const shelters=stepBuildingFamily(g,'shelter');
  // a building site far from every house: its builders camp on the way or beside it, or they would walk to and fro and never lay a stone
  const site=u.order==="build"&&u.node&&"build" in u.node?u.node:undefined,farSite=!!site&&!shelters.some(b=>b.team===u.team&&g.finished(b)&&Math.hypot(b.x-site.x,b.z-site.z)<80);
  const distantWork=(!!u.job&&u.order==="gather"||farSite||u.order==="build"&&u.buildOrder!==undefined||!!u.sitePreparationId)&&g.state.weather!=="storm"&&
    !shelters.some(b=>b.team===u.team&&shelterType(b.type)&&Math.abs(b.x-u.x)<18&&Math.abs(b.z-u.z)<18&&g.finished(b)&&Math.hypot(b.x-u.x,b.z-u.z)<18);
  if(distantWork){u.fatigue=Math.max(0,(u.fatigue||0)-dt/30);u.workReason="Night camp — resting by the gathering grounds";return true;}
  // Residents already inside their own dwelling occupy their reserved place once.
  // Recount live assignments for each decision because earlier actors may have arrived or died.
  const ordinary=g.state.weather!=='storm'&&!!g.state.settlements,home=ordinary?currentDwelling(u):undefined;
  const beds=onceAStep(g,'beds'+Number(ordinary)+':',u.team,()=>bedsOf(g,ordinary,u.team));beds.move(u);const occupancy=beds.taken;
  const rejected=new Set<number>(),old=boundFor.get(u),bound=old&&g.state.time-old.at<20&&g.state.time>=old.at?old.id:undefined;
  let shelter:typeof g.state.buildings[number]|undefined;
  let entrance:ReturnType<Game['interactionSpot']>=null;
  // Usually one pass; only a blocked entrance triggers another candidate search.
  while(!entrance){
    let nearest=Infinity;shelter=undefined;
    for(const b of shelters){
      if(rejected.has(b.id)||b.team!==u.team||!shelterType(b.type)||!g.finished(b)||
        (occupancy.get(b.id)||0)-Number(home===b.id)>=Math.max(b.type==="keep"?12:0,buildingHousingPlaces(b)))continue;
      const squared=(b.x-u.x)**2+(b.z-u.z)**2,distance=b.id===home&&squared<=90**2?-1:b.id===bound?-.5:squared;
      if(distance<nearest){nearest=distance;shelter=b;}
    }
    if(!shelter&&rejected.size){
      // The house has a free front, others walk in and out: it is this person who stands where no way leads home.
      const open=shelters.filter(b=>rejected.has(b.id)&&entranceOpen(g,b)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];
      if(open){if(seekWayHome(g,u,dt,open))return true;u.workReason='Cut off here. No way home for now';return false;}
    }
    if(!shelter){u.workReason=rejected.size?"Shelter unreachable: its door is boxed in. Clear space at its entrance":"No shelter room — build more huts";return false;}
    entrance=g.interactionSpot(u,shelter);
    if(!entrance)rejected.add(shelter.id);
  }
  if(!shelter)return false;
  if (Math.hypot(u.x - entrance.x, u.z - entrance.z) > 1) {
    u.tx = entrance.x;
    u.tz = entrance.z;
    g.steer(u, dt);
    u.workReason = "Seeking shelter for rest";boundFor.set(u,{id:shelter.id,at:g.state.time});
    return true;
  }
  u.fatigue = Math.max(0, (u.fatigue || 0) - dt / 20);
  boundFor.delete(u);u.shelterId=shelter.id;beds.move(u);
  u.workReason =
    g.state.weather === "storm" ? "Sheltering inside from the storm" : "Sleeping inside by the hearth";
  if (!u.sickUntil && (u.hunger || 0) < 10) u.hp = Math.min(u.maxHp, u.hp + (dt * u.maxHp) / 900);
  return true;
}
