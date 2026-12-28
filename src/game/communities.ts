import {isNomad} from './nomads';
import {goTogether} from './couples';
import {reclaimJourney} from './settlements/reclaim';
import {reconcileResidence} from './settlements/economy';
import {reconcileHouseholdHomes} from './settlements/householdHomes';
import {passageOnFoot,setOutBySea,shoreBy} from './settlements/overseas';
import {motherTown,reviewOutposts,spreadOf,townsWanted} from './settlements/outpost';
import {isStoneCamp} from './stoneStages';
import {settleManualHall,startManualHall} from './settlements/manualHall';
import {buildingCost} from './construction';
import { claimBlocksSettlement } from "./settlements/incentivesState";
import type { Game } from "./sim";
import type { Unit } from "./types";
import { nameTown } from "./naming/society";
import { isDependent, reserveSeconds } from "./settlement";
import { receiveFood, takeFoodLot } from "./pantry";
import { soilQuality } from "./ecology";
import { settlementGround,settlementWater } from "./settlements/siteQuality";
import { rivalKnowsFn } from "./rivalDevelopment";
import { FAMILY_OF, giftsAt } from "./settlements/purpose";
import { expansionParty, partyRisk } from './rulersRuntime';
import { strategyOf } from './strategy/state';
import { noteSettlement } from './societyRuntime';
import { hasTaskCommitment } from './workCommitments';
import { refugeeAI } from './refugees';
import { bloodPriceAI } from './bloodPrice';
export function lifeEvent(g: Game, team: number, text: string, x?: number, z?: number) {
  const history = (g.state.lifeHistory ??= []);
  history.push({ team, text, time: g.state.time });
  if (history.length > 256) history.shift();
  // A birth can land on the same tick as a ten-second herd loss alert.
  // Keep the birth in history without covering the longer alert.
  if (g.state.bannerT > 4 && text.endsWith(' was born')) return;
  if (team === 0 || (x !== undefined && z !== undefined && g.visibleAt(x, z))) g.banner(text, 4);
}
export function communityResidency(g:Game,team:number){
  const halls=g.state.buildings.filter(b=>b.type==='townhall'&&b.team===team&&g.finished(b));
  const residents=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner);
  const counts=new Map<number,number>();
  for(const resident of residents){
    if(resident.homeHall!==undefined)counts.set(resident.homeHall,(counts.get(resident.homeHall)??0)+1);
  }
  const rows=halls.map(hall=>({
    id:hall.id,x:hall.x,z:hall.z,
    name:g.state.communities?.find(record=>record.hall===hall.id&&record.team===team)?.name??'Town Hall',
    residents:counts.get(hall.id)??0,
  }));
  const unassigned=residents.length-rows.reduce((total,row)=>total+row.residents,0);
  return {rows,unassigned};
}
/** How much ore and the like lies in a day's work of a spot: 1 keeps a town busy for years. */
function oreNear(g: Game, spot: { x: number; z: number }, team: number, known: (x: number, z: number) => boolean) {
  let best = 0;
  for (const [good, n] of giftsAt(g, team, spot, known)) if (FAMILY_OF[good] === 'metal' || good === 'brine') best = Math.max(best, n);
  return best;
}
function settlementSite(g: Game, u: Unit, expanding: boolean, from: { x: number; z: number } = u) {
  const place = expanding ? strategyOf(g.state, u.team)?.place : undefined; // the country the ruler has in mind
  if (place) {
    // Across the water the families walk up from a beach, not from home.
    const beach = place.sea ? shoreBy(g, u.team, place)?.land : undefined;
    const found = !place.sea || beach ? siteAround(g, u, place, 0, true, true, beach) : null;
    if (found) return found;
  }
  return siteAround(g, u, from, expanding ? 90 : 25, expanding);
}
function siteAround(g: Game, u: Unit, about: { x: number; z: number }, inner: number, expanding: boolean, place = false, start: { x: number; z: number } = u) {
  const known = rivalKnowsFn(g,u.team);
  let best: { x: number; z: number } | null = null,
    score = -Infinity;
  for (let ring = 1; ring <= 4; ring++)
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8 + u.id,
        r = inner + ring * 16,
        x = about.x + Math.sin(angle) * r,
        z = about.z + Math.cos(angle) * r;
      const spot = g.findOpenSpot(x, z, "townhall", u.team);
      if (!spot || g.height(spot.x, spot.z) < g.waterAt(spot.x,spot.z) + 0.6) continue;
      if (expanding && !known(spot.x,spot.z)) continue;
      if (!g.workBoard.connected(g, start.x, start.z, spot.x, spot.z)) continue;
      if (claimBlocksSettlement(g.state, u.team, spot.x, spot.z)) continue; // S3: a held player claim keeps rivals off its ground
      if (
        g.state.buildings.some(
          (b) => b.hp > 0 && b.type === "townhall" && Math.hypot(b.x - spot.x, b.z - spot.z) < 75,
        )
      )
        continue;
      const food = g.state.forage.filter(
        (n) => n.amount > 0 && Math.hypot(n.x - spot.x, n.z - spot.z) < 40 &&
          (!expanding||known(n.x,n.z)&&g.workBoard.connected(g,spot.x,spot.z,n.x,n.z)),
      ).length;
      const wood = g.state.trees.filter(
        (n) => n.amount > 0 && Math.hypot(n.x - spot.x, n.z - spot.z) < 40 &&
          (!expanding||known(n.x,n.z)&&g.workBoard.connected(g,spot.x,spot.z,n.x,n.z)),
      ).length;
      const fish = expanding ? g.state.fish.filter((n) => n.amount > 0 && Math.hypot(n.x - spot.x, n.z - spot.z) < 60 && known(n.x, n.z)).length : 0;
      const ore=expanding&&place?oreNear(g,spot,u.team,known):0; // a mining town is fed from home
      if (!food && !fish && ore < .5 || wood < 2) continue;
      // Rebuilding refugees can fall back to local survival ground; planned
      // expansion waits for a surveyed, inhabitable catchment.
      const ground=settlementGround(g,spot,expanding?known:()=>true);
      if(expanding&&!ground.usable)continue;
      const fresh=settlementWater(g,spot,u.team,expanding?known:()=>true);
      if(expanding&&g.state.survivalVersion===1&&!fresh)continue;
      const value = Math.min(6,food+2*fish)*2 + Math.min(8,wood) + soilQuality(g,spot.x,spot.z)*3
        + Math.min(8,ground.open)*.7 + Math.min(6,ground.fertile)*1.3
        + (fresh?8-fresh.distance/15:0) + 14*ore - ring;
      if (value > score) {
        score = value;
        best = spot;
      }
    }
  return best;
}
export function tickCommunities(g: Game, dt: number) {
  g.state.communityTimer = (g.state.communityTimer ?? 30) - dt;
  if (g.state.communityTimer > 0) return;
  g.state.communityTimer = 30;
  reconcileResidence(g);
  reconcileHouseholdHomes(g);
  const records = (g.state.communities ??= []);
  for (const hall of g.state.buildings.filter((b) => b.type === "townhall" && b.team !== 3)) {
    if(hall.team===0&&hall.hp>0&&!g.finished(hall)&&!hall.planPaused&&!hall.sitePreparation?.paused){
      // Repair orphaned construction sites in imported/older live saves.
      if(hall.settlerOrigin===undefined&&g.state.buildings.some(b=>b!==hall&&b.team===0&&b.hp>0&&b.type==='townhall'&&g.finished(b))){
        const charter=g.state.settlements?.halls.some(h=>h.hall===hall.id);
        if(charter){hall.settlerOrigin=0;}
        else startManualHall(g,hall);
      }
      if(hall.settlerOrigin!==undefined)settleManualHall(g,hall);
    }
    if(hall.hp>0&&!g.finished(hall))continue;
    let record = records.find((c) => c.hall === hall.id);
    if (!record) {
      if (!g.finished(hall)) continue;
      const named = nameTown(g, hall); // once, in the founders' language; a stored name is never worked out again
      record = {
        hall: hall.id,
        team: hall.team,
        name: named.name,
        ...(named.why ? { why: named.why.slice(0, 80) } : {}),
        founded: g.state.time,
        emptySince: null,
        status: "growing",
      };
      records.push(record);
    }
    const residents = g.state.units.filter((u) => u.hp > 0 && u.team === hall.team && !u.prisoner && u.homeHall === hall.id).length;
    if (hall.hp <= 0) {
      if (record.status !== "abandoned")
        lifeEvent(
          g,
          hall.team,
          record.name + " fell; its surviving people may rebuild",
          hall.x,
          hall.z,
        );
      record.status = "abandoned";
      continue;
    }
    if (!residents) {
      record.emptySince ??= g.state.time;
      // Boris 12-09: placing a new hall made old ones vanish. The player's own halls are never torn down for lacking residents (a new or sparsely housed hall is not abandoned); only other societies' halls are.
      if (hall.team !== 0 && g.state.time - record.emptySince >= 600) {
        hall.hp = 0;
        record.status = "abandoned";
        g.state.walkDirty = true;
        lifeEvent(g, hall.team, record.name + " was abandoned", hall.x, hall.z);
      }
    } else {
      record.emptySince = null;
      record.status =
        reserveSeconds(g, hall.team) < 90 ? "struggling" : residents >= 8 ? "thriving" : "growing";
    }
  }
  reviewOutposts(g);
  for (const t of g.state.tribes) {
    if (t.id === 0 || t.id === 3 || isNomad(g,t.id) || isStoneCamp(g.state,t.id)) continue;
    const halls = g.state.buildings.filter(
      (b) => b.team === t.id && b.type === "townhall" && b.hp > 0,
    );
    const survivors = g.state.units.filter(
      (u) => u.team === t.id && u.hp > 0 && u.type === "worker" && !isDependent(g, u),
    );
    if (!survivors.length || g.state.units.some((u) => u.team === t.id && u.foundingJourney))
      continue;
    const expansion = halls.length > 0;
    const plan = expansion ? expansionParty(g, t.id) : null; // null (old behaviour) unless worldOptions.rulersVersion===1
    const mother = plan ? motherTown(g, t.id, plan.crew, strategyOf(g.state, t.id)?.place) : undefined;
    if (
      expansion &&
      (halls.length >= (plan ? townsWanted(g, t.id) : 5) ||
        (plan ? !mother : g.popNow(t.id) < 12) ||
        reserveSeconds(g, t.id) < (plan?.minReserve ?? 600) ||
        t.wood < (plan ? (buildingCost("townhall", g, t.id).wood || 20) + 24 : 100) ||
        g.state.time - (t.lastSettlement || 0) < (plan ? plan.cooldown * (1.5 - spreadOf(g, t.id)) : 1800) ||
        (plan && !plan.allow))
    )
      continue;
    const timber=buildingCost("townhall",g,t.id).wood||20;
    if (t.wood < timber) continue;
    const crew = goTogether(survivors
      .filter(
        (u) =>
          (!mother || u.homeHall === mother.id) && // families leave the town that has outgrown itself
          u.carry === 0 &&
          !hasTaskCommitment(u) &&
          !Object.values(u.itemCargo || {}).some(n => (n || 0) > 0) &&
          !u.visit &&
          !u.scout &&
          !u.envoy &&
          !u.expedition &&
          !u.recalled && !u.weaponWork && !u.haulageWork && !u.farmToolWork && !u.studyCrop &&
          !u.emergency,
      ), Math.max(2, plan?.crew ?? 3)); // husbands and wives go together (couples.ts)
    if (!crew.length) continue;
    const site = settlementSite(g, crew[0], expansion, mother);
    if (!site) continue;
    const bySea = expansion && !g.workBoard.connected(g, crew[0].x, crew[0].z, site.x, site.z);
    if (bySea) {
      const out = setOutBySea(g, t.id, crew, site);
      if (!out.went.length) continue; // a ship is being built, or the crew is too small: they wait at home
      crew.splice(0, crew.length, ...out.went.sort((a, b) => Number(isDependent(g, a)) - Number(isDependent(g, b))));
    } else if (expansion) {
      // CAT-97: a risky road needs a real armed escort from an organised polity; otherwise the party waits at home.
      const home = mother ?? halls[0], risk = partyRisk(g, t.id, home, site);
      if (risk && risk.escort > 0) {
        const tier = g.state.rulers?.societies?.[String(t.id)]?.civ.polity.tier ?? "band";
        const guards = tier === "band" ? [] : g.state.units.filter(
          (u) => u.team === t.id && u.hp >= u.maxHp * 0.6 && u.militia && !isDependent(g, u) && !hasTaskCommitment(u) &&
            !u.envoy && !u.expedition && !u.scout && !u.visit && !u.foundingJourney && !u.recalled && !u.emergency && u.carry === 0,
        ).slice(0, risk.escort);
        if (guards.length < Math.min(risk.escort, 2)) continue;
        crew.push(...guards);
      }
    }
    t.wood -= timber;
    t.lastSettlement = g.state.time;
    if (expansion) noteSettlement(g, t.id, crew.length);
    for (let i = 0; i < crew.length; i++) {
      const u = crew[i];
      u.foundingJourney = { ...site, leader: i === 0, timber, ...(u.foundingJourney?.ship ? { ship: u.foundingJourney.ship } : {}) };
      u.order = "move";
      u.node = null;
      u.target = null;
      u.tx = site.x;
      u.tz = site.z;
      u.stuckT = 0;
      if (i === 0) {
        u.carry = timber;
        u.carryType = "wood";
        const want = plan?.rations ?? 0;
        if (want > 0 && takeFoodLot(g, t.id, "provisions", want)) u.foundingJourney.rations = want; // real stores leave home with the party
      }
    }
    lifeEvent(
      g,
      t.id,
      expansion
        ? (mother && records.find((c) => c.hall === mother.id && c.hall !== halls[0].id)?.name || t.name) + (bySea ? " sends families over the water" : " sends families to a new hearth") + (plan?.why.length ? " (" + plan.why.slice(0, 2).join("; ") + ")" : "")
        : t.name + " survivors set out to rebuild",
      crew[0].x,
      crew[0].z,
    );
  }
}
/** Unspent party provisions go back to the home pantry (turned back / dispersed) or to the new hearth's stores (arrival). Lost only if the leader dies. */
function landRations(g: Game, u: Unit) {
  const r = u.foundingJourney?.rations ?? 0;
  if (r > 0) receiveFood(g, u.team, r, "provisions");
  if (u.foundingJourney) u.foundingJourney.rations = 0;
}
export function foundingJourneyAI(g: Game, u: Unit, dt: number) {
  const mission = u.foundingJourney;
  if (!mission) return false;
  if (mission.reclaimId!==undefined) return reclaimJourney(g,u,dt);
  if (u.refugee) return refugeeAI(g, u, dt);
  if (u.bloodPrice) return bloodPriceAI(g, u, dt);
  if (mission.ship && passageOnFoot(g, u, dt)) return true;
  if (u.team === 0) {
    u.foundingJourney = undefined;
    u.order = u.carry > 0 ? "return" : "hold";
    u.workReason = u.carry > 0 ? "Returning the founding party's timber" : "Waiting for a town hall placement";
    return true;
  }
  if (u.stuckT > 16) {
    landRations(g, u);
    if (mission.leader) lifeEvent(g, u.team, g.tribe(u.team).name + "'s founding party turned back, unable to find a way through" + (u.carry > 0 ? "; the timber comes home" : ""), u.x, u.z);
    u.foundingJourney = undefined;
    u.order = u.carry > 0 ? "return" : "idle";
    return true;
  }
  let hall = g.state.buildings.find(
    (b) =>
      b.team === u.team &&
      b.type === "townhall" &&
      b.hp > 0 &&
      Math.hypot(b.x - mission.x, b.z - mission.z) < 12,
  );
  const reach = hall ? Math.max(hall.w, hall.d) * 0.55 + 2 : 10;
  if (Math.hypot(u.x - mission.x, u.z - mission.z) > reach) {
    u.tx = mission.x;
    u.tz = mission.z;
    u.workReason = "Traveling to establish a new hearth";
    g.steer(u, dt);
    return true;
  }
  if (!hall) {
    if (!mission.leader) {
      const leader = g.state.units.some(p => p.team === u.team && p.hp > 0 && p.foundingJourney?.leader &&
        p.foundingJourney.x === mission.x && p.foundingJourney.z === mission.z);
      if (!leader) {
        u.foundingJourney = undefined;
        u.order = u.carry > 0 ? "return" : "idle";
        u.workReason = "The founding party has dispersed — returning to ordinary work";
      }
      return true;
    }
    if (u.carryType !== "wood" || u.carry < (mission.timber??20)) {
      landRations(g, u);
      u.foundingJourney = undefined;
      u.order = "idle";
      return true;
    }
    // The river level, vegetation and neighboring construction may change
    // during the journey. Validate again before consuming the carried timber.
    if (g.placementIssue("townhall", mission.x, mission.z, u.team) ||
      !g.workBoard.connected(g, u.x, u.z, mission.x, mission.z)) {
      const replacement = g.findDryFoundation("townhall", mission.x, mission.z, 28,
        (x, z) => g.placementValid("townhall", x, z, u.team) && g.workBoard.connected(g, u.x, u.z, x, z));
      const crew = g.state.units.filter(p => p.team === u.team && p.foundingJourney &&
        p.foundingJourney.x === mission.x && p.foundingJourney.z === mission.z);
      for (const person of crew) {
        if (replacement) {
          person.foundingJourney = { ...person.foundingJourney!, ...replacement };
          person.tx = replacement.x; person.tz = replacement.z; person.order = "move";
          person.stuckT = 0;
          person.workReason = "The original site is unsafe — moving to dry foundations";
        } else {
          landRations(g, person);
          person.foundingJourney = undefined;
          person.order = person.carry > 0 ? "return" : "idle";
          person.workReason = "Settlement site is blocked or flooded — timber retained";
        }
      }
      return true;
    }
    u.carry -= mission.timber??20;
    if (u.carry === 0) u.carryType = null;
    hall = g.makeBld("townhall", mission.x, mission.z, u.team);
    hall.build = 0;
    hall.hp = Math.floor(hall.maxHp * 0.14);
    g.state.buildings.push(hall);
    g.state.walkDirty = true;
    g.tribe(u.team).alive = true;
    lifeEvent(g, u.team, g.tribe(u.team).name + " began raising a new settlement", hall.x, hall.z);
  }
  landRations(g, u);
  u.homeHall = hall.id;
  u.foundingJourney = undefined;
  u.node = hall;
  u.order = "build";
  u.tx = hall.x;
  u.tz = hall.z;
  return true;
}
