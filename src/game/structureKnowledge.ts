import{informationOwner,validInformationCustody}from'./informationCustody';
import {fieldWorks,defenderWorth} from './fieldIntel';
import type { Game } from "./sim";
import type { Building, GameState, Unit } from "./types";
import { BUILDINGS } from "./constants";
import { tradeIntelHomeReached } from "./tradeIntelHome";
import { isDependent } from "./settlement";

export const STRUCTURE_KNOWLEDGE_RULES = {
  version: 1,
  reviewSeconds: 2,
  sightMeters: 26,
  maximumShared: 1024,
  maximumCarried: 64,
} as const;
type Site = Pick<Building, "id" | "type" | "team" | "x" | "y" | "z" | "w" | "d" | "hp" | "maxHp">;
export type StructureReport = import("./informationCustody").InformationCustody&{
  version: 1;
  observer: number;
  witnessId: number;
  observedAt: number;
  receivedAt?: number;
  active: boolean;
  site: Site;
  defenders: number;
  defensePower: number;
};
const distance = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);
const free = (u: Unit) => u.hp > 0 && (!u.prisoner || u.prisoner.phase === "released");
const reviews = new WeakMap<Game, { state: GameState; time: number }>();
const key = (p: StructureReport) => `${informationOwner(p,p.observer)}:${p.site.id}`;
function remember(list: StructureReport[], fact: StructureReport, cap: number) {
  const at = list.findIndex((p) => key(p) === key(fact));
  if (at >= 0) {
    if (list[at].observedAt <= fact.observedAt) list[at] = fact;
    return;
  }
  if (list.length >= cap) {
    let oldest = 0;
    for (let i = 1; i < list.length; i++)
      if (list[i].observedAt < list[oldest].observedAt) oldest = i;
    list.splice(oldest, 1);
  }
  list.push(fact);
}
/** Geography is not a report about later structures. NPC reports stay on the
 * observing body until that same body reaches its own real supply entrance. */
export function tickStructureKnowledge(g: Game, force = false) {
  const last = reviews.get(g);
  if (
    !force &&
    last?.state === g.state &&
    g.state.time >= last.time &&
    g.state.time - last.time < STRUCTURE_KNOWLEDGE_RULES.reviewSeconds
  )
    return;
  reviews.set(g, { state: g.state, time: g.state.time });
  const size = STRUCTURE_KNOWLEDGE_RULES.sightMeters,
    cell = (x: number, z: number) => `${Math.floor(x / size)},${Math.floor(z / size)}`;
  const buildings = new Map<string, Building[]>(),
    people = new Map<string, Unit[]>(),
    byId = new Map<number, Building>();
  for (const b of g.state.buildings) {
    byId.set(b.id, b);
    if (!g.finished(b)) continue;
    const k = cell(b.x, b.z),
      list = buildings.get(k) || [];
    list.push(b);
    buildings.set(k, list);
  }
  for (const u of g.state.units)
    if (free(u)) {
      const k = cell(u.x, u.z),
        list = people.get(k) || [];
      list.push(u);
      people.set(k, list);
    }
  const shared = g.state.structureReports || [],
    memories = new Map<string, StructureReport[]>();
  for (const p of shared)
    if (p.active) {
      const k = cell(p.site.x, p.site.z),
        list = memories.get(k) || [];
      list.push(p);
      memories.set(k, list);
    }
  for (const u of g.state.units) {
    if (!free(u) || u.team === 3) continue;
    const seen: Building[] = [],
      local: Unit[] = [],
      nearbyMemories: StructureReport[] = [];
    const cx = Math.floor(u.x / size),
      cz = Math.floor(u.z / size);
    for (let x = cx - 1; x <= cx + 1; x++)
      for (let z = cz - 1; z <= cz + 1; z++) {
        nearbyMemories.push(...(memories.get(`${x},${z}`) || []));
        for (const b of buildings.get(`${x},${z}`) || [])
          if (b.team !== u.team && b.team !== 3 && distance(u, b) <= size) seen.push(b);
        for (const p of people.get(`${x},${z}`) || []) if (distance(u, p) <= size) local.push(p);
      }
    const cargo = u.structureReportCargo || [];
    for (const old of [...nearbyMemories, ...cargo]) {
      if (informationOwner(old,old.observer) !== u.team || !old.active || distance(u, old.site) > size) continue;
      const b = byId.get(old.site.id);
      if (
        b &&
        g.finished(b) &&
        b.team === old.site.team &&
        b.x === old.site.x &&
        b.z === old.site.z
      )
        continue;
      remember(
        cargo,
        { ...old, receivedAt: undefined, witnessId: u.id, observedAt: g.state.time, active: false },
        STRUCTURE_KNOWLEDGE_RULES.maximumCarried,
      );
    }
    for (const b of seen) {
      const defenders = local.filter(
          (p) => p.team === b.team && !isDependent(g, p) && distance(p, b) < 55,
        ),
        strength = defenders.reduce(
          (n, p) =>
            n + defenderWorth(p),
          0,
        ),
        forts = fieldWorks(g,u,b,seen);
      const site: Site = {
        id: b.id,
        type: b.type,
        team: b.team,
        x: b.x,
        y: b.y,
        z: b.z,
        w: b.w,
        d: b.d,
        hp: b.hp,
        maxHp: b.maxHp,
      };
      remember(
        cargo,
        {
          version: 1,
          observer: u.team,
          witnessId: u.id,
          observedAt: g.state.time,
          active: true,
          site,
          defenders: defenders.length,
          defensePower: strength + forts,
        },
        STRUCTURE_KNOWLEDGE_RULES.maximumCarried,
      );
    }
    if (cargo.length) u.structureReportCargo = cargo;
    if(cargo.length){const reports=(g.state.structureReports??=[]),pending:StructureReport[]=[];const home=tradeIntelHomeReached(g,u);for(const fact of cargo){if(informationOwner(fact,fact.observer)===u.team&&(home||u.team===0&&fact.holderTeam===undefined))remember(reports,{...fact,receivedAt:g.state.time,site:{...fact.site}},STRUCTURE_KNOWLEDGE_RULES.maximumShared);else pending.push(fact);}u.structureReportCargo=pending.length?pending:undefined;}
  }
}
/** What was seen from the air: buildings within r of a place, told at home by those who flew. The same dated reports as a scout's. */
export function recordStructureSightings(g: Game, team: number, x: number, z: number, r: number) {
  const witness = g.state.units.find((u) => u.team === team && u.hp > 0 && !u.prisoner && !isDependent(g, u));
  if (!witness || team === 3) return 0;
  const reports = (g.state.structureReports ??= []);
  let n = 0;
  for (const b of g.state.buildings) {
    if (b.team === team || b.team === 3 || b.hp <= 0 || !g.finished(b) || Math.hypot(b.x - x, b.z - z) > r) continue;
    const guards = g.state.units.filter((p) => p.team === b.team && p.hp > 0 && !p.prisoner && !isDependent(g, p) && distance(p, b) < 55);
    remember(reports, {
      version: 1, observer: team, witnessId: witness.id, observedAt: g.state.time, receivedAt: g.state.time, active: true,
      site: { id: b.id, type: b.type, team: b.team, x: b.x, y: b.y, z: b.z, w: b.w, d: b.d, hp: b.hp, maxHp: b.maxHp },
      defenders: guards.length, defensePower: guards.reduce((s, p) => s + defenderWorth(p), 0),
    }, STRUCTURE_KNOWLEDGE_RULES.maximumShared);
    n++;
  }
  return n;
}
export function knownStructures(g: Game, observer: number, owner?: number) {
  tickStructureKnowledge(g);
  return (g.state.structureReports || []).filter(
    (p) => informationOwner(p,p.observer) === observer && p.site.team!==observer && p.active && (owner === undefined || p.site.team === owner),
  );
}
/** An inert dated target for planning only. Never pass this object to combat. */
export function rememberedStructure(p: StructureReport): Building {
  return {
    ...p.site,
    kind: "building",
    selected: false,
    queue: [],
    rally: null,
    cd: 0,
    build: 1,
    reclaimed: false,
  };
}
function structureReportValidator(s: GameState) {
  const num = (n: unknown, min: number, max: number) =>
      typeof n === "number" && Number.isFinite(n) && n >= min && n <= max,
    id = (n: unknown) => Number.isSafeInteger(n) && num(n, 1, s.nextId - 1),
    team = (n: unknown) => Number.isInteger(n) && Number(n) !== 3 && !!s.tribes[Number(n)],
    keys = (o: object, allowed: string[]) => Object.keys(o).every((k) => allowed.includes(k)),
    half = (s.worldOptions?.size || 1040) / 2 + 32;
  return (p: StructureReport, shared: boolean) =>
    !!p &&
    keys(p, [
      "version",
      "holderTeam",
      "handoverId",
      "observer",
      "witnessId",
      "observedAt",
      "receivedAt",
      "active",
      "site",
      "defenders",
      "defensePower",
    ]) &&
    validInformationCustody(s,p,p.observer,p.witnessId) &&
    p.version === 1 &&
    team(p.observer) &&
    id(p.witnessId) &&
    num(p.observedAt, 0, s.time) &&
    (shared ? num(p.receivedAt, p.observedAt, s.time) : p.receivedAt === undefined) &&
    typeof p.active === "boolean" &&
    Number.isInteger(p.defenders) &&
    num(p.defenders, 0, 10000) &&
    num(p.defensePower, 0, 1e6) &&
    !!p.site &&
    keys(p.site, ["id", "type", "team", "x", "y", "z", "w", "d", "hp", "maxHp"]) &&
    id(p.site.id) &&
    team(p.site.team) &&
    p.site.team !== p.observer &&
    Object.hasOwn(BUILDINGS, p.site.type) &&
    [p.site.x, p.site.z].every((n) => num(n, -half, half)) &&
    num(p.site.y, -10000, 10000) &&
    [p.site.w, p.site.d].every((n) => num(n, 0.01, 1000)) &&
    num(p.site.hp, 0, p.site.maxHp) &&
    num(p.site.maxHp, 0.01, 1e9);
}

export function validStructureKnowledge(s: GameState) {
  const valid = structureReportValidator(s);
  const list = s.structureReports;
  if (
    list !== undefined &&
    (!Array.isArray(list) ||
      list.length > STRUCTURE_KNOWLEDGE_RULES.maximumShared ||
      list.some((p) => !valid(p, true)) ||
      new Set(list.map(key)).size !== list.length)
  )
    return false;
  for (const u of s.units)
    if (u.structureReportCargo !== undefined) {
      const rows = u.structureReportCargo;
      if (
        !Array.isArray(rows) ||
        !rows.length ||
        rows.length > STRUCTURE_KNOWLEDGE_RULES.maximumCarried ||
        rows.some((p) => !valid(p, false) || p.witnessId !== u.id) ||
        new Set(rows.map(key)).size !== rows.length
      )
        return false;
    }
  return true;
}

/** A single lost handover must not erase unrelated observations on the same scout.
 * Preserve the original order and keep the first valid account for each site and holder.
 * The caller rechecks the full candidate before committing either list. */
export function repairStructureReports(s: GameState) {
  const valid = structureReportValidator(s);
  function retained(rows: StructureReport[], witness?: Unit) {
    const seen = new Set<string>();
    return rows.filter(p => {
      if (!valid(p, !witness) || (witness && p.witnessId !== witness.id)) return false;
      const id = key(p);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }

  const shared = s.structureReports;
  if (shared !== undefined && (!Array.isArray(shared) || shared.length > STRUCTURE_KNOWLEDGE_RULES.maximumShared)) return null;
  const reports = shared && retained(shared);
  const droppedShared = (shared?.length ?? 0) - (reports?.length ?? 0);
  let droppedCarried = 0;
  const units = s.units.slice();
  for (const [i, u] of s.units.entries()) {
    const cargo = u.structureReportCargo;
    if (cargo === undefined) continue;
    if (!Array.isArray(cargo) || cargo.length > STRUCTURE_KNOWLEDGE_RULES.maximumCarried) return null;
    const kept = retained(cargo, u);
    if (kept.length && kept.length === cargo.length) continue;
    // An empty cargo field is itself one invalid record.
    droppedCarried += cargo.length ? cargo.length - kept.length : 1;
    units[i] = {...u};
    if (kept.length) units[i].structureReportCargo = kept;
    else delete units[i].structureReportCargo;
  }
  if (!droppedShared && !droppedCarried) return null;
  return {reports, units, droppedShared, droppedCarried};
}
