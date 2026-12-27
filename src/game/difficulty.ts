import {sharedAuto} from './autoScope';
import {strategyOf} from './strategy/state';
import { isRivalTeam } from "./factions";
import { rivalMultipliers } from "./rivalCompetence";
import type { Game } from "./sim";
const profile = (p: {
  name: string;
  food: number;
  spoil: number;
  raid: number;
  band: number;
  damage: number;
  abundance: number;
  climate: number;
  provisions: number;
  decisionInterval: number;
  conflictPressure: number;
  /** Rival-only: gather work period (lower = faster), birth cadence, raid/army drive, opening stock. */
  rivalWork: number;
  rivalGrowth: number;
  rivalAggression: number;
  rivalStock: number;
  description: string;
}) => p;
/** All modifiers are explicit. Resource stocks are finite opening endowments;
 * no profile changes pathing, command admission, accuracy or worker obedience. */
/** Seconds of opening food a rival band is endowed with: one full year, so a failed first harvest is survivable. */
export const RIVAL_FIRST_HARVEST_SECONDS = 1800;
export const DIFFICULTIES = {
  // The two easy settings make the neighbours milder, never poorer: they live and grow as at Normal.
  "super-easy": profile({
    name: "Super easy",
    food: 0.55,
    spoil: 0.35,
    raid: 0.35,
    band: 0.5,
    damage: 0.55,
    abundance: 1.5,
    climate: 0.55,
    provisions: 1.6,
    decisionInterval: 1.15,
    conflictPressure: 0.45,
    rivalWork: 1,
    rivalGrowth: 1,
    rivalAggression: 0.5,
    rivalStock: 1,
    description: "Larger opening reserves, milder seasons and more forgiving neighbors.",
  }),
  easy: profile({
    name: "Easy",
    food: 0.75,
    spoil: 0.65,
    raid: 0.65,
    band: 0.75,
    damage: 0.75,
    abundance: 1.25,
    climate: 0.8,
    provisions: 1.3,
    decisionInterval: 1.05,
    conflictPressure: 0.7,
    rivalWork: 1,
    rivalGrowth: 1,
    rivalAggression: 0.75,
    rivalStock: 1,
    description: "More opening supplies, milder seasons and lighter attacks.",
  }),
  normal: profile({
    name: "Normal",
    food: 1,
    spoil: 1,
    raid: 1,
    band: 1,
    damage: 1,
    abundance: 1,
    climate: 1,
    provisions: 1,
    decisionInterval: 1,
    conflictPressure: 1,
    rivalWork: 1,
    rivalGrowth: 1,
    rivalAggression: 1,
    rivalStock: 1,
    description: "Standard supplies, seasons, food needs and rival pressure.",
  }),
  hard: profile({
    name: "Hard",
    food: 1.15,
    spoil: 1.3,
    raid: 1.3,
    band: 1.15,
    damage: 1.2,
    abundance: 0.9,
    climate: 1.15,
    provisions: 0.85,
    decisionInterval: 0.85,
    conflictPressure: 1.25,
    rivalWork: 0.6,
    rivalGrowth: 1.3,
    rivalAggression: 1.4,
    rivalStock: 1.25,
    description: "Tighter opening reserves, harsher seasons and quicker rivals.",
  }),
  survival: profile({
    name: "Survival",
    food: 1.3,
    spoil: 1.65,
    raid: 1.65,
    band: 1.35,
    damage: 1.45,
    abundance: 0.8,
    climate: 1.3,
    provisions: 0.7,
    decisionInterval: 0.7,
    conflictPressure: 1.5,
    rivalWork: 0.5,
    rivalGrowth: 1.6,
    rivalAggression: 1.9,
    rivalStock: 1.5,
    description: "Sparse reserves, severe seasons and little tolerance for intrusion.",
  }),
  apocalypse: profile({
    name: "Apocalypse",
    food: 1.5,
    spoil: 2,
    raid: 2,
    band: 1.6,
    damage: 1.8,
    abundance: 0.65,
    climate: 1.5,
    provisions: 0.5,
    decisionInterval: 0.55,
    conflictPressure: 1.8,
    rivalWork: 0.4,
    rivalGrowth: 2,
    rivalAggression: 2.6,
    rivalStock: 2,
    description: "Extreme seasonal pressure, lean openings and punishing attacks.",
  }),
} as const;
export type Difficulty = keyof typeof DIFFICULTIES;
export function difficultyId(value: unknown): Difficulty {
  if (value === undefined) return "normal";
  if (typeof value !== "string" || !Object.hasOwn(DIFFICULTIES, value))
    throw new Error("Unknown difficulty preset");
  return value as Difficulty;
}
export function difficulty(g: Game) {
  return DIFFICULTIES[difficultyId(g.state.difficulty)];
}
/** How hard a chill that has passed the grace time hurts. Every people sews, dresses and warms itself by the same rules (autoClothing.ts), so all feel it alike; raiders, who keep no village, and other peoples in older worlds, who cannot sew, feel the plain cold. */
export const EXPOSURE_HARM: Record<Difficulty, number> = { "super-easy": 0.5, easy: 0.8, normal: 1.5, hard: 2.2, survival: 3, apocalypse: 4 };
export const exposureHarm = (g: Game, team: number) => (team === 0 || (isRivalTeam(team) && sharedAuto(g, team)) ? EXPOSURE_HARM[difficultyId(g.state.difficulty)] : 1);
export function difficultyTemperature(g: Game, celsius: number) {
  const scale = difficulty(g).climate;
  return scale === 1 ? celsius : 12 + (celsius - 12) * scale;
}
/** Rival-only multipliers; the player and neutral teams always get 1. A world with a rival competence profile
 * (rivalCompetence.ts) scales each rival's work period, birth cadence and army/raid drive by its own abilities on top of the
 * difficulty preset; worlds without one are unchanged. */
export function rivalDifficulty(g: Game, team: number) {
  const p = difficulty(g);
  if (!isRivalTeam(team)) return { work: 1, growth: 1, aggression: 1 };
  const m = rivalMultipliers(g, team), c = sharedAuto(g, team) ? { econ: 1, growth: 1, military: m.military } : m; // competence shows in what a people decides, not in how fast its hands move
  return { work: p.rivalWork / c.econ, growth: p.rivalGrowth * c.growth, aggression: p.rivalAggression * c.military };
}
/** Food-use scale: the player's difficulty factor; rivals eat 1 / rivalGrowth (a transparent Hard+ economy edge, a handicap below Normal). */
export function foodUseScale(g: Game, team: number) {
  const p = difficulty(g);
  return team === 0 ? p.food : isRivalTeam(team) ? 1 / p.rivalGrowth : 1;
}
/** Rooms of spare housing a rival keeps ahead of its people: 3 at Normal and below, more when its growth multiplier is above 1 (Hard 5, Apocalypse 9). */
export function rivalHousingLead(g: Game, team: number) {
  const lead = 3 + Math.round(6 * Math.max(0, rivalDifficulty(g, team).growth - 1)), plan = strategyOf(g.state, team);
  return plan ? Math.max(lead, Math.min(12, plan.prepare - g.popNow(team) + 2)) : lead; // beds for the growth the ruler is planning for
}
export function difficultyGrievance(g: Game, change: number) {
  return change > 0 ? change * difficulty(g).conflictPressure : change;
}
/** Apply once while constructing a new world. Strict saved state restores its
 * exact depleted stocks afterwards and never calls this on a loaded village. */
export function initializeDifficultyOpening(g: Game) {
  const p = difficulty(g);
  for (const t of g.state.tribes) if (isRivalTeam(t.id)) t.thinkT *= p.decisionInterval;
  for (const nodes of [
    g.state.trees,
    g.state.stones,
    g.state.forage,
    g.state.fish,
    g.state.copper,
    g.state.iron,
  ])
    for (const n of nodes) {
      n.amount *= p.abundance;
      n.maxAmt *= p.abundance;
    }
  for (const t of g.state.tribes)
    if (isRivalTeam(t.id)) {
      t.food *= p.rivalStock;
      t.wood *= p.rivalStock;
      t.stone *= p.rivalStock;
    }
  // Every rival band starts with one handful of seed grain (4 samples): food-poor sites cannot rely on wild forage and
  // the crop trial otherwise never starts. A finite opening endowment, not a production bonus.
  for (const t of g.state.tribes)
    if (isRivalTeam(t.id)) {
      if (!t.cultivated?.length && !Object.keys(t.cropSamples || {}).length) t.cropSamples = { grain: 4 };
      t.seeds = Math.max(t.seeds || 0, 12); // a field costs 4 seeds; food-poor sites have no wild seed source to start the first fields
    }
  const own = g.tribe(0);
  own.food *= p.provisions;
  if (own.foodLots)
    for (const k of Object.keys(own.foodLots) as (keyof typeof own.foodLots)[])
      own.foodLots[k]! *= p.provisions;
  if (own.survival) own.survival.waterLiters *= p.provisions;
}
export function difficultyEffects(id: Difficulty) {
  const p = DIFFICULTIES[id];
  return `Shared world: new-world natural node capacities ×${p.abundance}; temperature departures from 12°C ×${p.climate}. Player: new-world starting food/water ×${p.provisions}; food use ×${p.food}; rival food use ×${(1 / p.rivalGrowth).toFixed(2)}; edible spoilage ×${p.spoil}; incoming enemy damage ×${p.damage}; raid timing/arrival pressure ×${p.raid}, party-size factor ×${p.band}. Rivals: strategic review interval ×${p.decisionInterval}; witnessed player-border grievance gain ×${p.conflictPressure}. Rival handicaps/bonuses (open): gathering time ×${p.rivalWork}, birth rate ×${p.rivalGrowth}, army size and raid drive ×${p.rivalAggression}, new-world stock ×${p.rivalStock}. Rival aggression 1.3 or more (Hard and up): rivals also learn of neighbouring structures within 400 m × aggression, may strike a visibly weaker neighbour without a grievance (halls included), reach farther, scout toward neighbours, and attract migrants. Command reliability is unchanged.`;
}
