/** Ladder F (ELEC1): the Electric Age (age 7), opt-in on top of ladder E (state.ladderF, world option ladderFVersion; it implies ladder E).
 * Pure data and recipes (no runtime import of Game or production, so contentExtensions can import it). Game units, not electrical engineering:
 * a dynamo turns a steam engine or a river wheel into a measured power flow in kW (the same kW the watermill reads), wire carries it a short
 * way, and the machine shop, the telegraph office and arc lamps draw on it. Draw above supply is a brownout: every powered thing slows
 * together. Every good is a paid batch from delivered stock; nothing is minted and nothing is a research yield.
 * Sources: Encyclopaedia Britannica (dynamo, electric generator, arc lamp, telegraph, electricity supply). */
import {defineRecipe} from '../recipeDefine';

export const ELECTRIC_RULES={version:1,
 /** Age index of the Electric Age (exists only in ladder F worlds). */
 electricAge:7,
 /** Wire drawing, dynamos and the power station open in the Industrial Age so the advance can be earned by practice. */
 powerAge:6,
 /** Readiness row for the step into the Electric Age (same shape as AGE_COST rows). */
 cost:{food:1100,wood:450,stone:340,copper:120,iron:80,pop:210},
 /** Decision D3 (b): the flat age multiplier stays frozen; materials carry the difference. */
 stat:1.68,
 /** Advance reserves, held in store and kept: a working wire trade and a dynamo to show for it (plus a finished power station). */
 advanceWire:12,advanceDynamo:1,
 wireCopper:3,wireOut:6,wireSeconds:70,
 dynamoWire:6,dynamoPigIron:3,dynamoSteel:2,dynamoOut:1,dynamoSeconds:200,
 lampWire:2,lampCharcoal:2,lampSteel:1,lampOut:2,lampSeconds:90,
 telegraphWire:5,telegraphSteel:2,telegraphOut:1,telegraphSeconds:120,
 /** Power flow. A station needs one dynamo held (fitted). Steam: a held steam engine and 1 coal per steamCoalSeconds while the grid is drawing.
  * Water: a wheel on a river, the same kW a watermill there would read (capped). The better of the two drives the dynamo. */
 steamKw:4,steamCoalSeconds:30,waterKwCap:6,
 /** Wires reach this far from a station; each wired thing is one line, strung from wire held in store (kept, not spent). */
 gridMetres:90,wirePerLine:1,
 /** kW drawn by each powered thing. */
 draw:{machineShop:1.5,telegraphOffice:.3,lamp:.25},
 /** Below this share of the draw met, lamps go dim-out and the telegraph stops; machines simply slow in step with the share, and stop below machineMinShare. */
 lampShare:.5,machineMinShare:.15,
 /** An arc lamp lights this many metres around its post at night (the posts: watchtowers, gates, keep, barracks, then the rest). */
 lampRadius:16,
 /** The econ age pick (efficient dynamos): every station yields this much more. */
 dynamoEcon:1.25,
 /** A powered telegraph office (with a telegraph set held) widens the trade capacity of its society (market news). Capped at telegraphCap offices. */
 telegraphCapacity:20,telegraphCap:3,
 /** Prestige rows: a finished power station, and each arc lamp burning (capped). */
 prestigeStation:20,prestigePerLamp:2,prestigeLampCap:6} as const;
export const ELECTRIC_ITEMS=['copperWire','dynamo','arcLamp','telegraphSet'] as const;
export const ELECTRIC_ITEM_NAMES={copperWire:'copper wire',dynamo:'dynamos',arcLamp:'arc lamps',telegraphSet:'telegraph sets'} as const;
/** Buildings that exist only in ladder F worlds. */
export const LADDER_F_BUILDINGS:readonly string[]=['powerStation','machineShop','telegraphOffice'];
export const isLadderFBuilding=(type:string)=>LADDER_F_BUILDINGS.includes(type);
/** Buildings that draw on the grid (the power station feeds it). */
export const GRID_CONSUMERS=['machineShop','telegraphOffice'] as const;
const R=ELECTRIC_RULES;
export const ELECTRIC_RECIPE_SPECS={
 drawCopperWire:defineRecipe({name:'Draw copper into wire through a drawplate',workplace:'workshop',inputs:{},copper:R.wireCopper,wood:0,water:0,workSeconds:R.wireSeconds,outputs:{copperWire:R.wireOut},food:0}),
 castDynamo:defineRecipe({name:'Wind and fit a dynamo',workplace:'ironworks',inputs:{copperWire:R.dynamoWire,pigIron:R.dynamoPigIron,steel:R.dynamoSteel},wood:0,water:0,workSeconds:R.dynamoSeconds,outputs:{dynamo:R.dynamoOut},food:0}),
 makeArcLamp:defineRecipe({name:'Mount carbon rods and wire into arc lamps',workplace:'machineShop',inputs:{copperWire:R.lampWire,charcoal:R.lampCharcoal,steel:R.lampSteel},wood:0,water:0,workSeconds:R.lampSeconds,outputs:{arcLamp:R.lampOut},food:0}),
 makeTelegraphSet:defineRecipe({name:'Wind a telegraph key and sounder',workplace:'machineShop',inputs:{copperWire:R.telegraphWire,steel:R.telegraphSteel},wood:0,water:0,workSeconds:R.telegraphSeconds,outputs:{telegraphSet:R.telegraphOut},food:0}),
};
export const ELECTRIC_RECIPES=Object.keys(ELECTRIC_RECIPE_SPECS) as (keyof typeof ELECTRIC_RECIPE_SPECS)[];
/** Age each ladder F recipe needs (legacy gate; a methods game asks the recipe's method instead). */
export const ELECTRIC_RECIPE_AGE:Record<keyof typeof ELECTRIC_RECIPE_SPECS,number>={drawCopperWire:R.powerAge,castDynamo:R.powerAge,makeArcLamp:R.electricAge,makeTelegraphSet:R.electricAge};
/** Age-advance choice for the step into the Electric Age (AGE_CHOICES holds five seeded slots and must not grow). */
export const ELECTRIC_AGE_CHOICE={
 econ:{name:'Efficient dynamos',hint:'Every power station yields 25% more current'},
 army:{name:'Signal corps',hint:'Telegraph-drilled troops, with more health and damage'},
} as const;
