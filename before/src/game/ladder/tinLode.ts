/** Ladder A (P3): located resources for the Bronze, Iron and Classical ages. Pure rules and data, no runtime import of Game or
 * production (type-only), so contentExtensions.ts can import it without a load-order cycle.
 *
 * Tin, salt brine and silver-lead ore are real map nodes in `state.lodes` (optional: saves without it simply have none).
 * Workers mine them from a quarry within reach, like copper and iron, and carry the ore as `itemCargo` to the stores.
 * Nothing is minted: every output below is paid for by delivered ore, fuel and a paid batch at a real workplace.
 * Game units, not assays. */
import type {ResourceNode} from '../types';
import {defineRecipe} from '../recipeDefine';

export type LodeKindA='tin'|'brine'|'silverLead';
/** Ladder B (P4): pitch pine stands, hemp stands, sulphur vents. */
export type LodeKindB='resinPine'|'hemp'|'sulphur';
/** Ladder C (ERA3): woad stands (Iron), purple-dye murex beds and marble outcrops (Classical). Only in worlds with state.ladderC. */
export type LodeKindC='woad'|'murex'|'marble';
/** Ladder D (ERA5): alum shale and glass sand (Medieval), oak gall groves (Renaissance). Only in worlds with state.ladderD. */
export type LodeKindD='alum'|'sand'|'gall';
/** Ladder E (LATE1): coal seams (worked from the Renaissance; the Industrial Age). Only in worlds with state.ladderE. */
export type LodeKindE='coal';
/** The ages after Electric (eras/ages.ts): oil seeps and uranium ore. Only in worlds with state.ladderG. */
export type LodeKindG='oil'|'uranium';
export type LodeKind=LodeKindA|LodeKindB|LodeKindC|LodeKindD|LodeKindE|LodeKindG|'gold'|'flint';
/** Native gold nuggets are rare, finite and require no smelting to barter. */
export const GOLD_RULES={minSites:1,maxSites:6,sitesPerKm2:.65,nodesPerSite:3,minAmount:10,maxAmount:24,prospect:{depth:450,bit:32,chance:12},worth:36} as const;
export const LODE_KINDS:readonly LodeKind[]=['tin','brine','silverLead','resinPine','hemp','sulphur','woad','murex','marble','alum','sand','gall','coal','gold','oil','uranium','flint'];
export const LODE_KINDS_E:readonly LodeKindE[]=['coal'];
export const LODE_KINDS_D:readonly LodeKindD[]=['alum','sand','gall'];
export const LODE_KINDS_C:readonly LodeKindC[]=['woad','murex','marble'];
export const LODE_KINDS_B:readonly LodeKindB[]=['resinPine','hemp','sulphur'];
/** Item an ore carrier brings home for each lode kind. */
export const LODE_ITEM:Record<LodeKind,'tinOre'|'brine'|'silverLeadOre'|'pineKnots'|'hemp'|'sulphur'|'woad'|'murex'|'marble'|'alum'|'glassSand'|'oakGall'|'coal'|'gold'|'crudeOil'|'uraniumOre'|'flint'>={tin:'tinOre',brine:'brine',silverLead:'silverLeadOre',resinPine:'pineKnots',hemp:'hemp',sulphur:'sulphur',woad:'woad',murex:'murex',marble:'marble',alum:'alum',sand:'glassSand',gall:'oakGall',coal:'coal',gold:'gold',oil:'crudeOil',uranium:'uraniumOre',flint:'flint'};
export const LODE_NAME:Record<LodeKind,string>={tin:'tin lode',brine:'brine spring',silverLead:'silver-lead lode',resinPine:'pitch pine stand',hemp:'hemp stand',sulphur:'sulphur vent',woad:'woad field',murex:'murex shell bed',marble:'marble outcrop',alum:'alum shale outcrop',sand:'glass sand flat',gall:'oak gall grove',coal:'coal seam',gold:'native gold deposit',oil:'oil seep',uranium:'uranium vein',flint:'flint'};
/** Age at which a society can work the lode (the exposed deposit stays on the map and visible before then). */
/** Short labels for the quarry report ("12 tin exposed"). */
export const LODE_SHORT:Record<LodeKind,string>={tin:'tin',brine:'brine',silverLead:'silver-lead',resinPine:'pitch pine',hemp:'hemp',sulphur:'sulphur',woad:'woad',murex:'murex',marble:'marble',alum:'alum',sand:'glass sand',gall:'oak galls',coal:'coal',gold:'gold',oil:'oil',uranium:'uranium',flint:'flint'};
export const LODE_MIN_AGE:Record<LodeKind,number>={tin:1,brine:2,silverLead:3,resinPine:4,hemp:4,sulphur:5,woad:2,murex:3,marble:3,alum:4,sand:4,gall:5,coal:5,gold:0,oil:7,uranium:8,flint:0};

export const LADDER_A_RULES={version:1,
 /** Sites per square kilometre of map (rounded, at least the minimum). Tin is deliberately the rarest. */
 tinPerKm2:.9,brinePerKm2:1.8,silverPerKm2:.8,minTin:1,minBrine:2,minSilver:1,maxPerKind:8,
 nodesPerSite:{tin:4,brine:3,silverLead:4} as Record<LodeKindA,number>,
 amount:{tin:[110,160],brine:[30,40],silverLead:[90,140]} as Record<LodeKindA,[number,number]>,
 /** Tin and silver-lead are kept away from the player's start: at least this fraction of the map side. */
 startAvoidFraction:.22,startAvoidMin:160,startAvoidMax:520,rivalAvoid:55,siteSpacingFraction:.16,siteSpacingMin:110,
 /** A deep mountain seam may expose a further hidden vein: [depth in metres*40 dug units, bit, chance percent]. */
 prospect:{tin:{depth:140,bit:4,chance:12},silverLead:{depth:260,bit:8,chance:18}},
 /** Brine springs refill slowly (units per second); ore lodes never do. */
 brineRefillPerSecond:1/45,
 oreCarry:24,
 tinOreCarry:24} as const;

/** Production chain (game units). */
export const TIN_RULES={
 /** Leaded bronze stretches scarce tin: 1 tin + 2 lead + copper makes more bronze than the plain alloy per tin. */
 leadedTin:1,leadedLead:2,leadedCopper:6,leadedCharcoal:1,leadedBronze:8,leadedSeconds:95,minimumAge:3} as const;

/** Hash a seed with some salts to a 32-bit int (no Math.random: world generation must repeat). */
export function ladderHash(seed:number,...salts:number[]){let h=(seed^0x9e3779b9)>>>0;for(const s of salts){h=Math.imul(h^(s|0),0x85ebca6b)>>>0;h^=h>>>13;h=Math.imul(h,0xc2b2ae35)>>>0;h^=h>>>16;}return h>>>0;}
export const isLodeKind=(k:unknown):k is LodeKind=>typeof k==='string'&&(LODE_KINDS as readonly string[]).includes(k);
export const lodeOf=(n:ResourceNode|{kind?:string}|null|undefined):LodeKind|null=>n&&isLodeKind((n as {kind?:string}).kind)?(n as {kind:LodeKind}).kind:null;

export const TIN_RECIPE_SPECS={
 castLeadedBronze:defineRecipe({name:'Cast leaded bronze (stretches tin)',workplace:'forge',inputs:{tin:TIN_RULES.leadedTin,lead:TIN_RULES.leadedLead,charcoal:TIN_RULES.leadedCharcoal},copper:TIN_RULES.leadedCopper,wood:0,water:0,workSeconds:TIN_RULES.leadedSeconds,outputs:{bronze:TIN_RULES.leadedBronze},food:0}),
};
