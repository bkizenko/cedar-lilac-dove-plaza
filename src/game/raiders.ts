import {downTheBank} from './boats';
import {waysTo,WALL_TYPES} from './approach';
import {gathering} from './raiderMob';
import {raiderOccupationAI,raiderGarrison} from './raiderOccupation';
import {ambushAI,robCarrier} from './bands/road';
import {campMayRaid} from './bands/campWord';
import {arrivalName,captiveBehind,frontierClan,peacefulFrontierVisitor} from './frontierRaids';
import {withdrawCarriedFood,setCarriedFood,receiveCarriedFood} from './tradeFood';
import{campInspectionRange,campRaidGrace,finiteCampGuardAI,campTripAI,beginCampTrip,campGuardsAtHome,FINITE_CAMP_RULES}from'./finiteCamp';
import{limitedRaidAI,observeRaidIntent,RAID_INTENT_RULES,raidThreateningDefender}from'./raidIntent';
import {explicitArmedOrder,hasLocalLootPursuer,hasSavedDefensePost} from './defense';
import {beginOverlandReturn,beginSeaRaiderReturn,SEA_RAIDER_RETURN_RULES} from './seaRaiderReturn';
import {supplyDrops} from './campAnchor';
import {markStolenLoad,stolenMarkRoom} from './stolenCargo';
import {biasReportsToStops} from './waystations';
import {difficulty} from './difficulty';
import {noteRaidCarried} from './raidReports';
import type { Game } from "./sim";
import type { Unit, Building, ResourceNode } from "./types";
import { foodDemand, isDependent } from "./settlement";
import { receiveFood } from "./pantry";
import { applyForagePressure,harvestWildPlant,wildPlantsEnabled } from "./ecology";
import { mulberry32 } from "./rng";
import { findPath } from "./navigation";
import {queueStandDown,withdrawingRaider,canReturnAfterDefense} from './demobilization';
import {underOrder} from './standingOrder';
import {MIN_RAID_PARTY,raidPartyViable} from './raidParty';
import {raidWarAblaze} from './raidWar';
import {raidChaosAI,tooBusyToAnswer} from './raidChaos';

/** Population matters even while a large settlement remains in the Stone Age.
 * A small first village still meets scouts; established towns face actual bands. */
export function seaRaidStrength(population:number,age:number,threat:number,wave:number,roll:number,dangerous=false,capacity=36,loss=0,band=1){
 const ceiling=Math.max(1,Math.min(36,Math.ceil(population*(dangerous?.6:.45)),Math.floor(capacity)));
 if(population<16&&wave<=1)return {count:Math.min(ceiling,roll<.5?1:2),condition:.78,label:"A scouting party from the sea"};
 if(ceiling<MIN_RAID_PARTY)return {count:0,condition:.95,label:"No raid: force too small"};
 const base=Math.max(MIN_RAID_PARTY,Math.min(26,Math.ceil(population*.22)));
 // History increases pressure in small steps, then plateaus. Losses and current
 // capacity can make the next raid smaller even after many successful years.
 const escalation=Math.min(5,Math.floor(Math.max(0,wave-1)/2));
 const count=Math.max(MIN_RAID_PARTY,Math.min(ceiling,Math.round((base+Math.min(3,age)+Math.floor(threat*3)+escalation+(roll<.25?-1:roll>.75?1:0))*(dangerous?1.25:1)*Math.max(.25,Math.min(2,band))*(1-Math.min(.5,loss)))));
 return {count,condition:.95,label:count>=8?"A warband from the sea":"Raiders from the sea"};
}
export function seaRaidArrivalChance(threat:number,night:boolean){return Math.min(.8,threat*.42*(night?1.25:.9));}

/** Count living adults and usable defenses, not children, wealth or historical peaks. */
export function raidReadiness(g:Game){
 const adults=g.state.units.filter(u=>u.team===0&&u.hp>0&&!isDependent(g,u));
 const local=adults.filter(u=>!u.expedition&&!u.foundingJourney&&!u.visit&&!u.envoy&&!u.scout);
 const t=g.tribe(0);let weapons=Math.max(0,t.spears+t.bows+t.blades+(t.items?.ironBlade||0)+(t.items?.bronzeBlade||0)+(t.items?.steelBlade||0));
 let power=0;
 for(const u of local){const armed=u.militia||!['worker','leader'].includes(u.type);const equipped=armed||weapons-->0;power+=(equipped?1:.35)*Math.min(1,u.hp/u.maxHp);}
 const buildings=g.state.buildings.filter(b=>b.team===0&&g.finished(b));
 const towers=Math.min(4,buildings.filter(b=>['watchtower','keep'].includes(b.type)).length);
 return {adults:adults.length,buildings:buildings.length,cap:Math.max(1,Math.ceil(power*(g.state.conflict==='dangerous'?.95:.75)+towers))};
}

const strandedRaid=(u:Unit)=>u.seaRaid?.phase==='retreat'&&u.seaRaid.plan?.strandedAt!==undefined;
/** Only those who came for the player's people hold the alarm; a raid on somebody else is not our war. */
const invadingRaider=(u:Unit)=>(u.seaRaid?.team??0)===0&&!peacefulFrontierVisitor(u)&&u.team===3&&u.hp>0&&!u.prisoner&&u.homeCamp===undefined&&!u.campSupport&&!strandedRaid(u);

/** End the combat alarm when the band withdraws. Survivors still travel home. */
export function finishSeaRaid(g:Game){
 const campaign=g.state.raidCampaign;
 if(!campaign?.active||g.state.units.some(u=>invadingRaider(u)&&!raiderGarrison(g,u)&&(!withdrawingRaider(u)||hasLocalLootPursuer(g,u))))return;
 const now=raidReadiness(g);
 // New arrivals or construction must not conceal casualties or ruined homes.
 const survivors=campaign.people?campaign.people.filter(id=>g.state.units.some(u=>u.id===id&&u.hp>0&&u.team===0)).length:now.adults;
 const standing=campaign.sites?campaign.sites.filter(id=>g.state.buildings.some(b=>b.id===id&&b.hp>0&&b.team===0)).length:now.buildings;
 campaign.loss=Math.min(1,Math.max(0,(campaign.adults-survivors)/Math.max(1,campaign.adults),(campaign.buildings-standing)/Math.max(1,campaign.buildings)));
 campaign.active=false;
 const leaving=g.state.units.filter(u=>invadingRaider(u)&&u.seaRaid?.phase==='retreat');
 if(leaving.length&&campaign.loss===0)g.banner(leaving.every(u=>u.seaRaid?.plan?.intent==='scout')?'The scouts have seen enough and turn for home.':'The raiders turn for home.',6);
 for(const u of g.state.units){
  if(u.team!==0||!canReturnAfterDefense(g,u)||u.demobilizing)continue;
  // The final target can be cleared before the command executor resumes its
  // ordered advance or post. Those saved orders still own the unit.
  if(underOrder(u)||u.playerTactical||hasSavedDefensePost(u)||!u.emergency&&explicitArmedOrder(g,u))continue;
  if(supplyDrops(g,0).some(b=>Math.hypot(u.x-b.x,u.z-b.z)<60))queueStandDown(g,u,true);
 }
 const hungry=g.tribe(0).food<foodDemand(g)*120;
 g.state.raidT=Math.max(g.state.raidT,480/difficulty(g).raid+Math.round(campaign.loss*900)+(hungry?180:0));
}

/** Seeded land camps have a finite initial band. They never manufacture replacements. */
export function establishRaiderCamps(g: Game) {
  const random = mulberry32(g.state.seed ^ 0x7ad34);
  const home = g.campOf(0);
  const camps = 1 + Math.floor(random() * 2);
  for (let c = 0; c < camps; c++) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const angle = random() * Math.PI * 2;
      // Look for one reachable frontier before falling back to any legal
      // site. A distant island with no ship cannot mount an overland raid.
      const frontier = c===0 && (g.state.worldgenVersion??1)>=21 && attempt<28;
      const radius = frontier ? 110+random()*100 : g.world.islandR * (0.3 + random() * 0.32);
      const x = (frontier?home.x:0)+Math.cos(angle)*radius, z = (frontier?home.z:0)+Math.sin(angle)*radius;
      if(frontier&&(!g.workBoard.connected(g,home.x,home.z,x,z) ||
          g.world.camps.some(site=>Math.hypot(site.x-x,site.z-z)<90)))continue;
      if (Math.hypot(x - home.x, z - home.z) < 100 || !g.walkable(x, z) ||
          g.state.buildings.some(b => Math.hypot(b.x - x, b.z - z) < 70)) continue;
      if (g.placementIssue("hut", x, z, 3)) continue;
      const camp = g.makeBld("hut", x, z, 3);
      camp.build = 1; camp.hp = camp.maxHp; camp.raiderCamp = true;
      g.state.buildings.push(camp); g.state.walkDirty = true;
      // Founders carry an opening reserve, never a free refill at dispatch.
      g.tribe(3).food += 240;
      for (let i = 0; i < MIN_RAID_PARTY+1; i++) {
        const angle = i * Math.PI/2, spot = { x: x + Math.cos(angle) * 6, z: z + Math.sin(angle) * 6 };
        for (let j = 0; j < 16; j++) {
          const a = angle + j * Math.PI / 8, sx = x + Math.cos(a) * 6, sz = z + Math.sin(a) * 6;
          if (g.walkable(sx, sz) && g.workBoard.connected(g, x, z, sx, sz)) { spot.x = sx; spot.z = sz; break; }
        }
        const raider = g.spawnUnit("spearman", spot.x, spot.z, 3);
        raider.homeCamp = camp.id;
        raider.order = "hold";
        raider.workReason = "Watching paths near the raider camp";
      }
      break;
    }
  }
}
/** Existing camp dispatch cannot add people: obsolete shore survivors must not
 * suppress its finite residents. Keep the old population cap for legacy rules. */
export function canScheduleSeaRaid(g: Game) {
  return g.state.conflict !== "quiet" &&
    g.state.time >= campRaidGrace(g) &&
    g.state.units.some(u=>u.team!==3&&u.hp>0&&!isDependent(g,u)) &&
    !g.state.units.some(u=>invadingRaider(u)&&u.raiderBand===undefined&&!raiderGarrison(g,u))&&(g.state.finiteRaiderCampVersion===1||g.state.units.filter(u=>u.hp>0&&strandedRaid(u)).length<RAID_INTENT_RULES.maximumStrandedPeople);
}

/** Scheduled pressure may dispatch an observed, provisioned camp resident.
 * It never materializes a new body, vessel, shore landing or food allowance.
 * Missing reports/crew/route provisions leave the same finite world unchanged;
 * ordinary camp patrols continue gathering their own evidence independently. */
export function dispatchExistingCampRaid(g:Game){
 if(g.state.conflict==='quiet'||g.state.finiteRaiderCampVersion!==1)return false;
 for(const camp of g.state.buildings){
  if(camp.team!==3||!camp.raiderCamp||!g.finished(camp)||!camp.campEconomy||g.state.time-camp.campEconomy.lastDispatchAt<FINITE_CAMP_RULES.dispatchIntervalSeconds)continue;
  const reports=biasReportsToStops(g,camp.campEconomy.knownSites.filter(r=>campMayRaid(g,camp,r.team)&&g.state.time-r.observedAt<=FINITE_CAMP_RULES.reportLifetimeSeconds));
  for(const report of reports){
   // A raid is never a lone raider: dry-run every candidate first, and launch
   // nobody unless a party of MIN_RAID_PARTY can actually go.
   let able=g.state.units.filter(u=>u.hp>0&&u.team===3&&u.homeCamp===camp.id&&beginCampTrip(g,u,report,true));
   // Every trip leaves a defender at the camp, so one guard at home always stays:
   // without this the dry run passes three, only two may actually leave, and the
   // paid party turns back without ever raiding.
   able=able.slice(0,Math.max(0,campGuardsAtHome(g,camp)-1));
   if(!raidPartyViable(able.length))continue;
   const resistance=report.defence??0;
   const strength=able.reduce((sum,u)=>sum+Math.max(.2,u.dmg/10)*u.hp/u.maxHp,0);
   if(resistance>strength*1.5)continue;
   const wanted=Math.max(MIN_RAID_PARTY,Math.ceil(resistance)+1,Math.floor(able.length*.7));
   able=able.slice(0,wanted);
   const sent:Unit[]=[];
   for(const u of able){if(beginCampTrip(g,u,report))sent.push(u);}
   if(!sent.length)continue;
   if(!raidPartyViable(sent.length)){
    // Provisioning failed mid-launch: the stragglers turn back instead of raiding short-handed.
    for(const u of sent){if(u.seaRaid){u.seaRaid.phase='retreat';if(u.seaRaid.plan)u.seaRaid.plan.reason='Withdrawing: party too small to raid';}}
    continue;
   }
   for(const u of sent)if(u.seaRaid?.plan)u.seaRaid.plan.initialBand=sent.length;
   // A bigger party does not only steal: every third one burns and fights to cover the rest.
   if(sent.length>=6)sent.forEach((u,i)=>{const p=u.seaRaid?.plan;if(i%3===2&&p&&p.intent==='loot')p.selectedIntent=p.intent='destructive';});
   for(const u of sent)if(u.seaRaid?.plan){if(sent.length>1)u.seaRaid.plan.objectiveBandId=sent[0].seaRaid!.plan!.bandId;}
   for(const u of sent)if(u.seaRaid)u.seaRaid.team=report.team;
   const ready=raidReadiness(g);g.state.raidWave++;if(report.team!==0)return true;
   g.state.raidCampaign={active:true,adults:ready.adults,buildings:ready.buildings,loss:0,
    people:g.state.units.filter(p=>p.team===0&&p.hp>0&&!isDependent(g,p)).map(p=>p.id),
    sites:g.state.buildings.filter(b=>b.team===0&&g.finished(b)).map(b=>b.id)};
   return true;
  }
 }
 return false;
}

/** Land at a real shore connected to the player's landmass, never in deep water.
 * The landing is kept outside the village; its inhabitants still have time to react. */
export function findRaiderLanding(g: Game) {
  if (g.state.walkDirty) g.rebuildWalk();
  const home = g.campOf(0), preferred = Math.atan2(home.z, home.x);
  const width = Math.sqrt(g.walk.length), cell = g.world.size / width;
  const index = (x: number, z: number) => Math.floor((z + (g.world.size/2)) / cell) * width + Math.floor((x + (g.world.size/2)) / cell);
  const goals: {x:number;z:number}[] = [];
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8, x = home.x + Math.cos(angle) * 9, z = home.z + Math.sin(angle) * 9;
    if (g.walkable(x, z)) goals.push({x,z});
  }
  if (!goals.length) return null;
  for (let sweep = 0; sweep < 32; sweep++) {
    const offset = Math.ceil(sweep / 2) * Math.PI / 16 * (sweep % 2 ? 1 : -1);
    const angle = preferred + offset;
    for (let radius = g.world.islandR * 1.25; radius > 24; radius -= 6) {
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (Math.hypot(x - home.x, z - home.z) < 80 || !g.walkable(x, z)) continue;
      let shore = false;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        if (g.height(x + Math.cos(a) * 10, z + Math.sin(a) * 10) < g.waterAt(x+Math.cos(a)*10,z+Math.sin(a)*10)) { shore = true; break; }
      }
      if (!shore || !g.workBoard.connected(g, home.x, home.z, x, z)) continue;
      const goal = goals.slice().sort((a,b) => Math.hypot(a.x-x,a.z-z) - Math.hypot(b.x-x,b.z-z))[0];
      // Component membership alone is insufficient: the runtime pathfinder has
      // a finite search budget. Reject a landing whose journey exceeds it.
      if (findPath(g.walk, width, index(x,z), index(goal.x,goal.z))) return { x, z };
    }
  }
  return null;
}

function localForage(g: Game, u: Unit, camp: Building, dt: number) {
  let node = u.node && "kind" in u.node && u.node.kind === "forage" ? u.node as ResourceNode : null;
  if (node && (node.amount < 1 || u.stuckT > 6)) {
    u.blockedTask = node.id; u.retryWorkAt = g.state.time + 30;
    u.node = null; node = null; u.gatherT = 0;
  }
  if (!node && g.tribe(3).food >= Math.max(84, foodDemand(g, 3) * 520)) return false;
  if (!node) {
    const candidates = g.state.forage.filter(n => n.amount >= 1 &&
      Math.hypot(n.x - camp.x, n.z - camp.z) < 55 &&
      (Math.hypot(n.x - camp.x, n.z - camp.z) < 22 || Math.hypot(n.x - u.x, n.z - u.z) < 22) &&
      !(u.blockedTask === n.id && (u.retryWorkAt || 0) > g.state.time) &&
      !g.state.units.some(other => other !== u && other.hp > 0 && other.homeCamp !== undefined && other.node === n));
    candidates.sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z));
    node = candidates.find(n => g.walkable(n.x, n.z) && g.workBoard.connected(g, u.x, u.z, n.x, n.z)) || null;
    if (!node) return false;
    u.node = node; u.gatherT = 0; u.stuckT = 0;
  }
  u.target = null; u.order = "gather"; u.tx = node.x; u.tz = node.z;
  u.workReason = "Gathering food for the raider camp";
  if (Math.hypot(u.x - node.x, u.z - node.z) > 1.8) g.steer(u, dt);
  else {
    u.gatherT += dt;
    if (u.gatherT >= 8) {
      const amount = harvestWildPlant(g,node,Math.min(5,Math.floor(node.amount)));
      if(!wildPlantsEnabled(g)){node.amount-=amount;applyForagePressure(node,amount);}
      node.regenT = node.amount <= 0 ? 240 + (node.pressure || 0) * 900 : 0;
      u.carry = amount; u.carryType = "food"; u.carryFood = node.cropCandidate || "berries";
      u.node = null; u.gatherT = 0; u.order = "return";
    }
  }
  return true;
}

export function campRaidAI(g: Game, u: Unit, dt: number) {
  if(finiteCampGuardAI(g,u,dt))return true;
  if (u.homeCamp === undefined) return false;
  const camp = g.state.buildings.find(b => b.id === u.homeCamp && b.raiderCamp && b.hp > 0);
  if (!camp) {
    u.order = "hold"; u.target = null; u.node = null;
    u.workReason = "Camp destroyed — the surviving band is scattered";
    return true;
  }
  const retaliate = g.state.units.find(e => e.hp > 0 && e.team !== 3 &&
    (e.target === u || e.target === camp) && Math.hypot(e.x - u.x, e.z - u.z) < 20);
  if (retaliate) {u.target = retaliate; u.order = "attack"; g.combatAI(u, dt); return true;}
  if (u.carry > 0 && u.carryType) {
    u.tx = camp.x; u.tz = camp.z; u.order = "return";
    u.workReason = "Carrying supplies to the raider camp";
    if (!g.buildingWorkReached(u, camp)) g.steer(u, dt);
    else {
      if (u.carryType === "food") receiveCarriedFood(g,3,u);
      else g.tribe(3)[u.carryType] += u.carry;
      u.carry = 0; u.carryType = null; u.carryFood = undefined; u.target = null; u.node = null;
      u.order = "hold"; u.wanderT = 5;
    }
    return true;
  }
  u.wanderT -= dt;
  const roaming = g.state.time >= 300 && g.state.conflict !== "quiet";
  const sight = g.isNight() ? 12 : 22;
  if (roaming) {
    // Camp patrols look for soft opportunities; escorts and watchposts matter.
    const guarded=(x:number,z:number,team:number)=>g.state.units.some(v=>v.team===team&&v.hp>0&&(v.militia||!['worker','leader'].includes(v.type))&&Math.hypot(v.x-x,v.z-z)<14)||g.state.buildings.some(b=>b.team===team&&g.finished(b)&&['watchtower','keep'].includes(b.type)&&Math.hypot(b.x-x,b.z-z)<22);
    const victim = g.state.units.find(e => e.team !== 3 && e.hp > 0 && e.carry > 0 && e.carryType &&
      Math.hypot(e.x - u.x, e.z - u.z) < sight && Math.hypot(e.x - camp.x, e.z - camp.z) < 65 && !guarded(e.x,e.z,e.team));
    if (victim) {
      u.tx = victim.x; u.tz = victim.z; u.order = "move"; u.node = null;
      u.workReason = "Intercepting an unguarded carrier";
      if (Math.hypot(u.x - victim.x, u.z - victim.z) > 2) g.steer(u, dt);
      else if (!stolenMarkRoom(g, u)) { u.order = "hold"; u.workReason = "Cannot keep track of another stolen load"; }
      else {
        const stolen = robCarrier(g,u,victim,4);if(!stolen)return;
        if (victim.team === 0) g.banner(`A raider stole ${stolen} goods from a carrier — escort the route or clear the camp`, 5);
      }
      return true;
    }
    const store = g.state.buildings.find(b => b.team !== 3 && g.finished(b) && b.type === "warehouse" &&
      Math.hypot(b.x - u.x, b.z - u.z) < sight && Math.hypot(b.x - camp.x, b.z - camp.z) < 65 && !guarded(b.x,b.z,b.team) && !(u.blockedTask===b.id&&(u.retryWorkAt||0)>g.state.time));
    if (store) {
      u.tx = store.x; u.tz = store.z; u.order = "move"; u.node = null;
      if (!g.buildingWorkReached(u, store)) g.steer(u, dt);
      else {
        const stolen=stolenMarkRoom(g,u)?Math.min(4,Math.max(0,g.tribe(store.team).food)):0;
        if(!stolen){u.blockedTask=store.id;u.retryWorkAt=g.state.time+90;u.order="hold";u.workReason="The store is empty — looking elsewhere";return true;}
        g.tribe(store.team).food -= stolen; u.carry = stolen; u.carryType = "food"; u.carryFood = "provisions"; markStolenLoad(g, u, store.team);
        if (store.team === 0) g.banner("Raiders stole food from a storehouse — defend it or clear their camp", 5);
      }
      return true;
    }
  }
  // One scout investigates. Keep the rest close enough to guard the camp
  // and muster, instead of sending the entire garrison out among predators.
  const finite = g.state.finiteRaiderCampVersion===1;
  const patrol=roaming&&finite&&g.state.time>=campRaidGrace(g)-130&&g.tribe(3).food>24&&
   !camp.campEconomy?.knownSites.some(r=>campMayRaid(g,camp,r.team)&&g.state.time-r.observedAt<FINITE_CAMP_RULES.reportLifetimeSeconds)&&
   g.state.units.find(p=>p.team===3&&p.hp>p.maxHp*.6&&p.homeCamp===camp.id&&!p.prisoner)?.id===u.id;
  if (!patrol&&localForage(g, u, camp, dt)) return true;
  // Finish each leg before choosing another. The old five-second redirect kept
  // distant patrols circling in place and regularly selected water/cliffs.
  if (u.order === "move" && u.stuckT <= 6) {
    if (g.steer(u, dt)) {u.order = "hold"; u.wanderT = 5;}
    return true;
  }
  if (u.wanderT <= 0 || u.stuckT > 6) {
    // Like neighbouring societies, a patrol can follow settlement smoke.
    // This supplies a bearing only. It must reach local sight, observe the
    // defences and carry a report home alive before anyone can use it.
    if(patrol){
      const signals=g.state.buildings.filter(b=>g.isFoe(3,b.team)&&g.finished(b)&&
        (b.type==='townhall'||b.type==='warehouse')&&Math.hypot(b.x-u.x,b.z-u.z)<=FINITE_CAMP_RULES.smokeMeters&&
        !camp.campEconomy?.knownSites.some(r=>r.siteId===b.id&&g.state.time-r.observedAt<FINITE_CAMP_RULES.reportLifetimeSeconds));
      signals.sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z));
      for(const site of signals){
        const d=Math.hypot(u.x-site.x,u.z-site.z);
        const range=campInspectionRange(g,site);
        if(d<range){u.order='hold';u.wanderT=FINITE_CAMP_RULES.observationSeconds;return true;}
        // Sample the near side first, then either bank if water/cliffs block it.
        const bearing=Math.atan2(u.z-site.z,u.x-site.x);
        for(const turn of [0,1,-1,2,-2,3,-3,4]){
          const angle=bearing+turn*Math.PI/4;
          const x=site.x+Math.cos(angle)*(range-1.5),z=site.z+Math.sin(angle)*(range-1.5);
          if(!g.walkable(x,z)||!g.workBoard.connected(g,u.x,u.z,x,z))continue;
          u.tx=x;u.tz=z;u.order='move';u.stuckT=0;u.workReason='Following smoke on the horizon';
          g.steer(u,dt);return true;
        }
      }
    }
    const radius = patrol?Math.min(g.world.islandR*.9,Math.hypot(camp.x,camp.z)+40+Math.floor(g.state.time/120)%4*38):roaming && !finite ? 28 + ((Math.floor(g.state.time / 90) + u.id) % 3) * 14 : 8;
    const base = patrol?Math.atan2(-camp.z,-camp.x)+((Math.floor(g.state.time/45)%9)-4)*.16:(g.state.time / 11 + u.id) % (Math.PI * 2);
    for (let i = 0; i < 12; i++) {
      const angle = base + i * Math.PI / 6;
      const x = camp.x + Math.cos(angle) * radius, z = camp.z + Math.sin(angle) * radius;
      if (!g.walkable(x, z) || !g.workBoard.connected(g, u.x, u.z, x, z)) continue;
      u.tx = x; u.tz = z; u.order = "move"; u.stuckT = 0;
      u.workReason = patrol?"Scouting for occupied stores":roaming ? "Patrolling nearby paths for supply carriers" : "Watching paths near the raider camp";
      g.steer(u, dt); return true;
    }
    u.order = "hold"; u.wanderT = 5;
  }
  return true;
}

/** Evaluate only locally observed targets; distant reserves are never inspected. */
export function raiderTarget(g:Game,u:Unit){
 const candidates=g.state.buildings.filter(b=>b.hp>0&&!b.plannedCost&&Math.hypot(b.x-u.x,b.z-u.z)<65&&g.isFoe(u.team,b.team)&&!['trench','moat'].includes(b.type)&&!raidWarAblaze(g,b));
 if(!candidates.length)return null;
 const armed=g.state.units.filter(v=>v.hp>0&&(v.type!=='worker'||v.militia)&&Math.hypot(v.x-u.x,v.z-u.z)<84&&g.isFoe(u.team,v.team));
 const score=(b:Building)=>{
  const guards=armed.filter(v=>Math.hypot(v.x-b.x,v.z-b.z)<18).length;
  const towers=candidates.filter(v=>['watchtower','keep'].includes(v.type)&&Math.hypot(v.x-b.x,v.z-b.z)<22).length;
  const value=b.type==='warehouse'?55:['farm','dock','lumber'].includes(b.type)?35:b.type==='hut'?20:0;
  return value-Math.hypot(b.x-u.x,b.z-u.z)*.4-guards*20-towers*25-b.hp*.025;
 };
 // If supplies are enclosed, the reachable weakest perimeter becomes the target.
 const worth=new Map(candidates.map(b=>[b,score(b)]));
 return candidates.sort((a,b)=>worth.get(b)!-worth.get(a)!).find(b=>!!g.interactionSpot(u,b))||null;
}
/** Has this raider's fight gone on long enough to judge it? */
/** The share of a band that must still stand for the rest to stay: thieves go first, those who came to rule last. */
const STAY_WHILE:Record<string,number>={plunder:.8,scouting:.85,trade:.9,war:.7,conquest:.65};
/** Badly hurt people save themselves; a raider's life is worth more than one blow more. */
const TOO_HURT=.42;
type Strength={at:number;most:Map<string,number>;now:Map<string,number>};
const strengths=new WeakMap<Game,Strength>(),raidKey=(u:Unit)=>`${u.raiderBand??''}:${Math.round(u.seaRaid!.goalX)}:${Math.round(u.seaRaid!.goalZ)}`;
/** How much of the band that landed is still on its feet, 0..1. A few alone are no band and judge for themselves. */
function standing(g:Game,u:Unit):number{
 let s=strengths.get(g);const t=g.state.time;if(!s||s.at>t){s={at:-1,most:new Map(),now:new Map()};strengths.set(g,s);}
 if(t-s.at>=1){s.at=t;s.now.clear();for(const v of g.state.units)if(v.team===3&&v.seaRaid&&v.frontierArrival&&v.hp>v.maxHp*.35&&!v.prisoner&&!v.rout)s.now.set(raidKey(v),(s.now.get(raidKey(v))??0)+1);
  for(const k of s.most.keys())if(!s.now.has(k))s.most.delete(k);for(const [k,n] of s.now)s.most.set(k,Math.max(s.most.get(k)??0,n));}
 const k=raidKey(u),most=s.most.get(k)??0;return most<4?1:(s.now.get(k)??0)/most;
}
const holdsHall=(g:Game)=>(g.state.occupations??[]).some(o=>o.controllerTeam===3&&(o.phase==='holding'||o.phase==='held'));
const firstBlow=new WeakMap<Unit,number>(),STRIKE_SECONDS=45;
function raidMet(g:Game,u:Unit,defenders:readonly Unit[]){
 const at=firstBlow.get(u);if(at!==undefined&&at<=g.state.time)return g.state.time-at>=12;
 if(u.hp<u.maxHp*.98||defenders.some(v=>Math.hypot(v.x-u.x,v.z-u.z)<=Math.max(4,Math.min(u.range,v.range)+1)))firstBlow.set(u,g.state.time);
 return false;
}
// A jam or a lost landing is not evidence of a siege. Only attack the
// first barrier on a path to the exit. Recheck immediately when a gate opens.
type EscapePlan={raid:NonNullable<Unit['seaRaid']>;revision:number;at:number;wall?:Building};
const escapePlans=new WeakMap<Unit,EscapePlan>();
function escapeWall(g:Game,u:Unit,raid:NonNullable<Unit['seaRaid']>){
 if(g.workBoard.connected(g,u.x,u.z,raid.x,raid.z)||!g.walkable(raid.x,raid.z))return;
 const revision=g.navigationRevision(),now=g.state.time,old=escapePlans.get(u);
 const valid=(b:Building)=>b.hp>0&&!b.plannedCost&&g.isFoe(u.team,b.team)&&WALL_TYPES.has(b.type)&&
  !(b.type==='gate'&&b.gateOpen)&&!b.crossing&&Math.hypot(b.x-u.x,b.z-u.z)<65;
 if(old?.raid===raid&&old.revision===revision&&now>=old.at&&now-old.at<SEA_RAIDER_RETURN_RULES.retrySeconds){
  return old.wall&&valid(old.wall)?old.wall:undefined;
 }
 const plan:EscapePlan={raid,revision,at:now};
 escapePlans.set(u,plan);
 if(!g.state.buildings.some(valid))return;
 const distance=Math.hypot(u.x-raid.x,u.z-raid.z);
 const wall=waysTo(g,raid,u.team,[u],distance+45)(u)?.wall;
 if(wall&&valid(wall)&&g.interactionSpot(u,wall))plan.wall=wall;
 return plan.wall;
}

export function seaRaidAI(g:Game,u:Unit,dt:number){
 const raid=u.seaRaid;
 if(u.team!==3||u.homeCamp!==undefined||!raid)return false;
 campTripAI(g,u);
 observeRaidIntent(g,u);
 const nearby=g.state.units.filter(v=>v.hp>0&&Math.hypot(v.x-u.x,v.z-u.z)<18);
 const defenders=nearby.filter(v=>!peacefulFrontierVisitor(v)&&g.isFoe(u.team,v.team)&&(raid.plan?raidThreateningDefender(u,v):(v.type!=='worker'||v.militia)));
 const allies=nearby.filter(v=>v.team===u.team);
 const clan=u.frontierArrival?frontierClan(u):undefined;
 const committedAttack=raid.plan?.intent==='destructive'||raid.plan?.intent==='annihilation'||clan?.style==='war'||clan?.style==='conquest';
 const alliesHealthy=allies.filter(v=>v.hp>v.maxHp*.35).length;
 // Numbers are weighed by the whole band, and only once blows have been traded: nobody sails here to turn at the first sight of farmers.
 const met=raidMet(g,u,defenders),band=met?g.state.units.filter(v=>v.team===u.team&&v.hp>v.maxHp*.35&&v.seaRaid?.phase==='raid'&&Math.hypot(v.x-u.x,v.z-u.z)<60).length:allies.length;
 const withdrawal=u.hp<u.maxHp*TOO_HURT?'Withdrawing: serious injury':
  met&&(!committedAttack?defenders.length>band*(.5+(clan?.courage??2))+1:alliesHealthy<2&&defenders.length>5)?`Withdrawing: ${defenders.length} nearby defenders overwhelm ${band} raiders`:
  // Nobody dies for a sack of grain: a band that has lost a good part of its people goes, with or without goods. Only whoever is at a store already still fills their hands.
  raid.plan?.intent!=='annihilation'&&!(u.conflictIntent==='occupy'&&holdsHall(g))&&standing(g,u)<STAY_WHILE[clan?.style??'plunder']&&!tooBusyToAnswer(g,u)?'Withdrawing: too many have fallen':
  // A raid is a blow and away. Only those who came to stay fight on.
  met&&u.conflictIntent!=='occupy'&&raid.plan?.intent!=='annihilation'&&g.state.time-(firstBlow.get(u)??g.state.time)>=STRIKE_SECONDS?'Leaving: struck and away':
  g.state.time>raid.departAt?'Withdrawing: outward journey deadline reached':
  u.carry>0&&clan?.style!=='war'&&!(raid.plan?.intent==='capture'&&!u.escortId&&!raid.plan.metrics.captives)?'Leaving with carried supplies':null;
 if(withdrawal){
  if(raid.phase!=='retreat'&&raid.plan){raid.plan.metrics.withdrawals++;raid.plan.reason=withdrawal;}
  raid.phase='retreat';
 }
 if(raid.phase==='retreat'){
  if(u.conflictIntent==='occupy')u.conflictIntent=undefined;
  const breaching=u.target?.kind==='building'&&WALL_TYPES.has(u.target.type);
  u.order='move';u.target=null;u.tx=raid.x;u.tz=raid.z;
  if(Math.hypot(u.x-raid.x,u.z-raid.z)<5){
   u.order='hold';u.target=null;
   if(!u.frontierArrival&&g.state.time>=raid.thinkAt){raid.thinkAt=g.state.time+SEA_RAIDER_RETURN_RULES.retrySeconds;beginSeaRaiderReturn(g,u);}
   return true;
  }
  if(u.frontierArrival&&captiveBehind(g,u)){u.order='hold';u.workReason='Dragging a captive along';return true;}
  u.workReason=u.carry?'Withdrawing to shore with stolen supplies':'Withdrawing from the raid';
  if(breaching||u.stuckT>3){
   // A camp party can lose its original landing to water or construction.
   // Keep frontier parties on their own route and never award cargo remotely.
   if(!u.frontierArrival&&g.state.time>=raid.thinkAt&&!g.walkable(raid.x,raid.z)){
    raid.thinkAt=g.state.time+SEA_RAIDER_RETURN_RULES.retrySeconds;
    if(beginOverlandReturn(g,u))return true;
   }
   const wall=escapeWall(g,u,raid);
   if(wall){u.target=wall;u.order='attack';g.combatAI(u,dt);return true;}
  }
  if(!downTheBank(g,u,raid,dt))g.steer(u,dt);return true;
 }
 if(gathering(g,u)){u.order='hold';u.target=null;u.workReason='Waiting for the rest of the band';return true;}
 if(raidChaosAI(g,u,dt))return true;
 if(u.frontierArrival?.ambush&&!defenders.some(v=>Math.hypot(v.x-u.x,v.z-u.z)<=7)&&ambushAI(g,u,dt))return true;
 // Fight an intercepting guard before resuming the shared village objective.
 // Otherwise the periodic building retarget overrides combat every three seconds.
 const intercept=defenders.filter(v=>Math.hypot(v.x-u.x,v.z-u.z)<=Math.max(7,u.range+2))
   .sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];
 if(intercept&&!tooBusyToAnswer(g,u)){u.target=intercept;u.order='attack';g.combatAI(u,dt);return true;}
 if(raiderOccupationAI(g,u,dt))return true;
 if(limitedRaidAI(g,u,dt))return true;
 if(raid.plan?.intent!=='annihilation'&&!defenders.some(v=>Math.hypot(v.x-u.x,v.z-u.z)<7)){
  const ruin=g.state.buildings.find(b=>b.hp<=0&&b.lootTeam===3&&b.raidLoot&&Object.values(b.raidLoot).some(v=>(v||0)>0)&&Math.hypot(b.x-u.x,b.z-u.z)<12);
  if(ruin){
   if(!stolenMarkRoom(g,u)){u.workReason="Waiting for stolen cargo provenance capacity";return true;}
   if(g.attackDistance(u,ruin)>u.r+1.8){u.tx=ruin.x;u.tz=ruin.z;g.steer(u,dt);return true;}
   const kind=(['food','wood','stone','copper','iron'] as const).find(k=>(ruin.raidLoot![k]||0)>0)!;
   const amount=Math.min(raid.plan?8:12,ruin.raidLoot![kind]!);if(raid.plan)raid.plan.metrics.lootTaken+=amount;ruin.raidLoot![kind]!-=amount;u.carry=amount;u.carryType=kind;u.carryFood=kind==='food'?'provisions':undefined;markStolenLoad(g,u,ruin.team,raid.plan?.objectiveBandId??raid.plan?.bandId);noteRaidCarried(g,u,ruin.team,kind,amount);raid.phase='retreat';return true;
  }
 }
 if(g.state.time>=raid.thinkAt){
  raid.thinkAt=g.state.time+3;
  // Keep a locally acquired objective through a real terrain detour. Re-ranking
  // every three seconds as it crosses the sight radius can reverse the band
  // forever between two shores, despite a valid connected route.
  const current=u.target?.kind==='building'?u.target:null;
  const committed=current&&current.hp>0&&g.isFoe(u.team,current.team)&&!current.plannedCost&&
    !['trench','moat'].includes(current.type)&&u.stuckT<=6&&!!g.interactionSpot(u,current);
  const mark=committed?current:raiderTarget(g,u);
  if(clan&&raid.phase==='raid'&&mark)u.workReason=arrivalName(u)+' · attacking settlement';
  if(mark){u.target=mark;u.order='attack';u.tx=mark.x;u.tz=mark.z;}
  else if(!u.target||u.target.hp<=0){u.target=null;u.order='attackmove';u.tx=raid.goalX;u.tz=raid.goalZ;}
 }
 g.combatAI(u,dt);return true;
}
