import{HOUSING_RULES}from'./housingRules';
import {AGE_BUILDING_ROWS,AGE_BUILD_TIME,AGE_TYPES} from './ages/table';
import type { BldType, Cost, ResKind, UnitType } from "./types";

export const MAP = 1040;
export const HALF = MAP / 2;
export const SEGS = 256;
export const WATER_Y = 0.42;
export const TILE = 2;
export const LUMBER_R = 18;
export const QUARRY_R = 32;
export const DOCK_R = 20;
export const CORNERSTONE_R = 28;
export const SETTLEMENT_GAP = 64;

export const PLAYER_CAMP = { x: 0, z: 38 };
export const RIVAL_CAMP = { x: 82, z: -86 };
export const ASHFEN_CAMP = { x: -82, z: -80 };

export const TRADE_OFFERS: { give: ResKind; giveAmt: number; get: ResKind; getAmt: number }[] = [
  { give: "food", giveAmt: 40, get: "wood", getAmt: 30 },
  { give: "wood", giveAmt: 35, get: "stone", getAmt: 18 },
  { give: "food", giveAmt: 50, get: "stone", getAmt: 16 },
];

export const AGES = ["Stone", "Bronze", "Iron", "Classical", "Medieval", "Renaissance"] as const;

/** Readiness reserves, retained on advancement. Population and completed
 * institutions establish scale; scarce timber is spent on actual construction. */
export const AGE_COST: (Cost | null)[] = [
  null,
  { food: 160, wood: 80, stone: 32, pop: 50 },
  { food: 240, wood: 120, stone: 60, copper: 20, pop: 75 },
  { food: 360, wood: 180, stone: 100, copper: 32, iron: 16, pop: 100 },
  { food: 520, wood: 240, stone: 150, copper: 48, iron: 32, pop: 125 },
  { food: 720, wood: 320, stone: 220, copper: 64, iron: 48, pop: 150 },
];

/** Index 6 (Industrial, ladder E worlds only) stays at the Renaissance value: decision D3 (b), materials carry the difference. */
export const AGE_STAT = [1, 1.1, 1.22, 1.35, 1.5, 1.68, 1.68, 1.68, 1.68, 1.68, 1.68];

const HUT_BUILDING = {
    name: "Hut",
    w: 5.4,
    d: 5.2,
    food: 0,
    wood: 40,
    stone: 0,
    pop: 5,
    hp: 240,
    age: 0,
    hint: "Raises population cap by 5.",
  };

export const BUILDINGS: Record<
  BldType,
  {
    name: string;
    w: number;
    d: number;
    food: number;
    wood: number;
    stone: number;
    copper?: number;
    iron?: number;
    pop: number;
    hp: number;
    age: number;
    hint: string;
  }
> = {
  palisade: {name:"Palisade",w:4,d:4,food:0,wood:6,stone:0,pop:0,hp:420,age:0,hint:"Place adjacent 4m sections to block raiders. Leave a gate for workers."},
  gate: {name:"Timber gate",w:4,d:4,food:0,wood:12,stone:0,pop:0,hp:350,age:0,hint:"Shuts itself when an enemy comes."},
  stonewall: {name:"Stone wall",w:4,d:4,food:0,wood:0,stone:12,pop:0,hp:1000,age:2,hint:"Strong 4m defensive section. Raiders must break through or find a gap."},
  trench: {name:"Defensive trench",w:4,d:4,food:0,wood:0,stone:0,pop:0,hp:300,age:0,hint:"Slows everyone who crosses. Leave a way in."},
  moat: {name:"Flooded moat",w:4,d:4,food:0,wood:4,stone:4,pop:0,hp:500,age:1,hint:"By a river or shore. Very slow to cross. Leave a way in."},
  fibreWorkshop:{name:"Clothing shelter",w:4,d:4,food:0,wood:8,stone:2,pop:0,hp:200,age:0,hint:"Spin, weave, twist cord and sew tunics."},
  potter:{name:"Pottery shelter",w:4,d:4,food:0,wood:8,stone:2,pop:0,hp:200,age:0,hint:"Shapes and dries clay pots, faster than at a hearth."},
  kiln:{name:"Pottery kiln",w:4,d:4,food:0,wood:8,stone:8,pop:0,hp:260,age:0,hint:"Fires dried pots with half the logs."},
  smokehouse: {name:"Smokehouse",w:4,d:4,food:0,wood:12,stone:6,pop:0,hp:240,age:0,hint:"Smokes meat and fish so they keep. Half the logs of a hearth."},
  trainingGround:{name:"Training ground",w:14,d:14,food:0,wood:16,stone:0,pop:0,hp:220,age:0,hint:"Soldiers told to drill come here and learn twice as fast."},
  threshingFloor:{name:"Threshing floor",w:6,d:6,food:0,wood:6,stone:2,pop:0,hp:160,age:0,hint:"Threshes and winnows grain in dry weather."},
  grindingStone: {name:"Grinding stone",w:3,d:3,food:0,wood:2,stone:6,pop:0,hp:180,age:0,hint:"Grinds grain into flour, much faster than at a hearth."},
  oven: {name:"Stone bread oven",w:4,d:4,food:0,wood:8,stone:8,pop:0,hp:240,age:0,hint:"Bakes two batches of bread at a time."},
  hearth: {name:"Cooking hearth",w:3,d:3,food:0,wood:4,stone:4,pop:0,hp:180,age:0,hint:"Cook raw meat and fish with firewood. When lit, nearby villagers can warm up."},
  butcher: {name:"Butcher and skin yard",w:4,d:4,food:0,wood:6,stone:2,pop:0,hp:180,age:0,hint:"Clean actual animal hides and extract tannin from delivered bark-bearing logs and collected water."},
  vineyard: {name:"Vineyard and olive grove",w:8,d:8,food:0,wood:24,stone:2,pop:0,hp:120,age:1,hint:"Vines or olives, where the climate suits. First fruit after a year or two."},
  press: {name:"Wine and oil press",w:5,d:4,food:0,wood:30,stone:8,pop:0,hp:220,age:1,hint:"Presses fruit into wine or oil."},
  henhouse: {name:"Hen house",w:3,d:3,food:0,wood:12,stone:0,pop:0,hp:120,age:0,hint:"Eggs from scraps. The fence keeps the fox out."},
  stakePit: {name:"Stake pit",w:2,d:2,food:0,wood:3,stone:0,pop:0,hp:60,age:0,hint:"A covered pit of stakes. The first enemies across are hurt and held."},
  graves: {name:"Burial ground",w:7,d:6,food:0,wood:2,stone:4,pop:0,hp:200,age:0,hint:"Where your dead lie. Defenders hold their ground longer near them."},
  snare: {name:"Snare",w:3,d:3,food:0,wood:3,stone:0,pop:0,hp:40,age:0,hint:"Catches birds and small game. Send someone to check it."},
  dryrack: {name:"Food and skin drying rack",w:4,d:3,food:0,wood:4,stone:0,pop:0,hp:180,age:0,hint:"Dries skins, meat and fish in good weather."},
  tanner: {name:"Tanning yard",w:4,d:4,food:0,wood:8,stone:2,pop:0,hp:180,age:0,hint:"Tan cleaned hides using actual bark tannin, collected water and worker time."},
  tailor: {name:"Clothing shelter",w:4,d:4,food:0,wood:8,stone:0,pop:0,hp:180,age:0,hint:"Sews clothes and weaves cloth."},
  townhall: {
    name: "Town Hall",
    w: 10,
    d: 10,
    food: 0,
    wood: 20,
    stone: 0,
    pop: 8,
    hp: 1100,
    age: 0,
    hint: "The heart of a town. The first is free; later ones cost more logs each.",
  },
  cornerstone: {
    name: "Frontier outpost",
    w: 3, d: 3, food: 0, wood: 70, stone: 0, pop: 0, hp: 320, age: 0,
    hint: "Claims land and takes in goods. Guard it. Can become a town.",
  },
  hut:HUT_BUILDING,
  house: {name:"Timber home",w:HUT_BUILDING.w,d:HUT_BUILDING.d,food:0,wood:HOUSING_RULES.wood,stone:HOUSING_RULES.stone,pop:HUT_BUILDING.pop+HOUSING_RULES.additionalPlaces,hp:HOUSING_RULES.maximumHp,age:0,hint:`Sleeps ${HOUSING_RULES.additionalPlaces} more than a hut, warmer on its stone footing, and can be raised floor by floor. ${HOUSING_RULES.wood} logs, ${HOUSING_RULES.stone} stone; ${HOUSING_RULES.workSeconds}s work plus hauling. Try a paid prototype first.`},
  farm: {
    name: "Farm",
    w: 8.2,
    d: 8.2,
    food: 0,
    wood: 0,
    stone: 0,
    pop: 0,
    hp: 200,
    age: 0,
    hint: "Sow in spring, tend in summer, harvest in autumn.",
  },
  lumber: {
    name: "Lumber Camp",
    w: 6.2,
    d: 5.8,
    food: 0,
    wood: 16,
    stone: 0,
    pop: 0,
    hp: 220,
    age: 0,
    hint: "Trees near it are cut much faster.",
  },
  workshop: {name:"Crafting shelter",w:5.4,d:4.8,food:0,wood:18,stone:2,pop:0,hp:220,age:0,hint:"Three benches: faster tools and weapons."},
  quarry: {
    name: "Quarry",
    w: 6.4,
    d: 6,
    food: 0,
    wood: 18,
    stone: 0,
    pop: 0,
    hp: 240,
    age: 0,
    hint: "Miners dig the stone and ore beside it.",
  },
  dock: {
    name: "Fishing Dock",
    w: 6.4,
    d: 5.2,
    food: 0,
    wood: 40,
    stone: 0,
    pop: 0,
    hp: 200,
    age: 0,
    hint: "Two people fish the water near it.",
  },
  bridge: {name:"Timber bridge",w:5.2,d:12,food:0,wood:32,stone:4,pop:0,hp:260,age:0,hint:"Joins two gentle banks of a narrow river."},
  warehouse: {
    name: "Storehouse",
    w: 6.6,
    d: 6,
    food: 0,
    wood: 60,
    stone: 0,
    pop: 0,
    hp: 300,
    age: 0,
    hint: "Keeps food dry and carrying trips short.",
  },
  barracks: {
    name: "Barracks",
    w: 8.8,
    d: 8.2,
    food: 0,
    wood: 40,
    stone: 0,
    pop: 0,
    hp: 640,
    age: 0,
    hint: "Arms people. Shelters the weak in danger.",
  },
  forge: {
    name: "Forge",
    w: 6.4,
    d: 6,
    food: 0,
    wood: 70,
    stone: 60,
    copper: 10,
    pop: 0,
    hp: 360,
    age: 1,
    hint: "Makes metal tools and arms.",
  },
  watchtower: {
    name: "Watchtower",
    w: 4.6,
    d: 4.6,
    food: 0,
    wood: 60,
    stone: 50,
    pop: 0,
    hp: 420,
    age: 0,
    hint: "Fires on enemies in range.",
  },
  temple: {
    name: "Temple",
    w: 8.4,
    d: 8,
    food: 40,
    wood: 60,
    stone: 120,
    pop: 8,
    hp: 520,
    age: 3,
    hint: "Faith and order. +8 population.",
  },
  market: {
    name: "Market",
    w: 7.4,
    d: 7,
    food: 0,
    wood: 90,
    stone: 40,
    pop: 0,
    hp: 340,
    age: 3,
    hint: "Traders. Gatherers work 12% faster.",
  },
  keep: {
    name: "Keep",
    w: 9.2,
    d: 9.2,
    food: 0,
    wood: 80,
    stone: 160,
    iron: 12,
    pop: 6,
    hp: 900,
    age: 4,
    hint: "Stone stronghold. +6 population.",
  },
  pen: {name:"Animal pen",w:10,d:10,food:0,wood:18,stone:0,pop:0,hp:260,age:0,hint:"Drag to size, then pick an animal. Keep a pair."},
  stables: {
    name: "Stables",
    w: 8.4,
    d: 8,
    food: 0,
    wood: 40,
    stone: 12,
    pop: 0,
    hp: 400,
    age: 1,
    hint: "Trains horses and cattle to carry, plough and ride.",
  },
  university: {
    name: "Academy",
    w: 10,
    d: 8.6,
    food: 80,
    wood: 140,
    stone: 160,
    pop: 10,
    hp: 640,
    age: 5,
    hint: "Learning house. +10 population.",
  },
  inkhouse: {name:"Inkhouse",w:4,d:4,food:0,wood:26,stone:14,pop:0,hp:300,age:5,hint:"Makes ink from oak galls and iron."},
  ironworks: {
    name: "Ironworks",
    w: 9,
    d: 7.6,
    food: 60,
    wood: 160,
    stone: 180,
    pop: 0,
    hp: 760,
    age: 5,
    hint: "Turns ore and coke into pig iron, engines and rifles.",
  },
  brickworks: {
    name: "Brickworks",
    w: 7.4,
    d: 6.2,
    food: 40,
    wood: 120,
    stone: 120,
    pop: 0,
    hp: 620,
    age: 5,
    hint: "Fires clay and coal into bricks.",
  },
  colliery: {
    name: "Colliery",
    w: 8,
    d: 6.6,
    food: 50,
    wood: 150,
    stone: 140,
    pop: 0,
    hp: 700,
    age: 6,
    hint: "Digs coal deep under a seam.",
  },
  powerStation: {
    name: "Power Station",
    w: 8.4,
    d: 6.6,
    food: 60,
    wood: 140,
    stone: 170,
    pop: 0,
    hp: 700,
    age: 6,
    hint: "Makes current. Needs a dynamo in store.",
  },
  machineShop: {
    name: "Machine Shop",
    w: 7.6,
    d: 6.2,
    food: 50,
    wood: 130,
    stone: 140,
    pop: 0,
    hp: 640,
    age: 7,
    hint: "Makes lamps and telegraph sets. Needs current.",
  },
  telegraphOffice: {
    name: "Telegraph Office",
    w: 4.6,
    d: 4.2,
    food: 40,
    wood: 90,
    stone: 70,
    pop: 0,
    hp: 420,
    age: 7,
    hint: "News by wire: more trade. Needs a telegraph set and current.",
  },
  cairn: {
    name: "Stone Cairn",
    w: 4.2,
    d: 4.2,
    food: 0,
    wood: 20,
    stone: 40,
    pop: 0,
    hp: 280,
    age: 0,
    hint: "A stone landmark that strengthens local influence.",
  },
  grove: {
    name: "Sacred grove",
    w: 5.2,
    d: 5.2,
    food: 0,
    wood: 36,
    stone: 0,
    pop: 0,
    hp: 240,
    age: 0,
    hint: "A sacred gathering place that strengthens local influence.",
  },
  well: {name:"Well",w:3,d:3,food:0,wood:8,stone:6,pop:0,hp:180,age:0,hint:"Fresh water by hand, not too near the sea."},
  cistern: {name:"Cistern",w:5,d:5,food:0,wood:6,stone:24,pop:0,hp:220,age:0,hint:"Gathers rain: 8,000 litres."},
  greatCistern: {name:"Great cistern",w:7,d:7,food:0,wood:10,stone:72,pop:0,hp:420,age:1,hint:"Gathers rain: 24,000 litres for dry seasons."},
  watermill: {name:"Watermill",w:6.2,d:5.8,food:0,wood:40,stone:16,pop:0,hp:280,age:2,hint:"Grinds with a river. Faster water, faster mill."},
  windmill: {name:"Windmill",w:5.2,d:5.2,food:0,wood:36,stone:8,pop:0,hp:260,age:4,hint:"Grinds with the wind. Best on a bare hill."},
  aqueduct: {name:"Aqueduct",w:4,d:4,food:0,wood:12,stone:48,pop:0,hp:360,age:3,hint:"Brings water down to a lower place."},
  ...AGE_BUILDING_ROWS,
  canal: {name:"Canal",w:4,d:4,food:0,wood:8,stone:4,pop:0,hp:240,age:3,hint:"Joins two waters. Draw a line."},
};

export const UNITS: Record<
  UnitType,
  {
    name: string;
    hp: number;
    speed: number;
    range: number;
    dmg: number;
    rof: number;
    food: number;
    wood: number;
    stone: number;
    copper?: number;
    iron?: number;
    train: number;
    r: number;
    age: number;
    from: BldType;
  }
> = {
  worker: {
    name: "Gatherer",
    hp: 48,
    speed: 5.4,
    range: 1.6,
    dmg: 4,
    rof: 1.2,
    food: 36,
    wood: 0,
    stone: 0,
    train: 6,
    r: 0.55,
    age: 0,
    from: "townhall",
  },
  spearman: {
    name: "Spearman",
    hp: 92,
    speed: 4.8,
    range: 2.6,
    dmg: 12,
    rof: 1.05,
    food: 28,
    wood: 6,
    stone: 0,
    train: 5,
    r: 0.6,
    age: 1,
    from: "barracks",
  },
  archer: {
    name: "Archer",
    hp: 58,
    speed: 5.0,
    range: 22,
    dmg: 20,
    rof: 1.6,
    food: 26,
    wood: 10,
    stone: 0,
    train: 6,
    r: 0.55,
    age: 1,
    from: "barracks",
  },
  swordsman: {
    name: "Swordsman",
    hp: 130,
    speed: 4.5,
    range: 2.0,
    dmg: 16,
    rof: 1.0,
    food: 36,
    wood: 8,
    stone: 0,
    copper: 4,
    train: 8,
    r: 0.65,
    age: 1,
    from: "barracks",
  },
  cavalry: {
    name: "Rider",
    hp: 150,
    speed: 10.5,
    range: 2.3,
    dmg: 18,
    rof: 1.1,
    food: 45,
    wood: 16,
    stone: 0,
    iron: 4,
    train: 10,
    r: 0.9,
    age: 4,
    from: "stables",
  },
  hoplite: {
    name: "Hoplite",
    hp: 150,
    speed: 4.3,
    range: 2.8,
    dmg: 15,
    rof: 1.05,
    food: 40,
    wood: 10,
    stone: 0,
    iron: 3,
    train: 9,
    r: 0.66,
    age: 2,
    from: "barracks",
  },
  pikeman: {
    name: "Pikeman",
    hp: 145,
    speed: 4.0,
    range: 3.6,
    dmg: 14,
    rof: 0.95,
    food: 38,
    wood: 16,
    stone: 0,
    iron: 2,
    train: 9,
    r: 0.66,
    age: 3,
    from: "barracks",
  },
  arquebusier: {
    name: "Arquebusier",
    hp: 120,
    speed: 4.2,
    range: 22,
    dmg: 22,
    rof: 2.4,
    food: 40,
    wood: 8,
    stone: 0,
    iron: 3,
    train: 11,
    r: 0.6,
    age: 5,
    from: "barracks",
  },
  rifleman: {
    name: "Rifleman",
    hp: 140,
    speed: 4.4,
    range: 36,
    dmg: 30,
    rof: 2.2,
    food: 44,
    wood: 6,
    stone: 0,
    iron: 2,
    train: 12,
    r: 0.6,
    age: 6,
    from: "barracks",
  },
  fieldGun: {
    name: "Field Gun",
    hp: 170,
    speed: 2.8,
    range: 48,
    dmg: 84,
    rof: 5.4,
    food: 60,
    wood: 40,
    stone: 0,
    iron: 6,
    train: 20,
    r: 0.9,
    age: 6,
    from: "barracks",
  },
  gunner: {
    name: "Gunner",
    hp: 84,
    speed: 4.8,
    range: 1.5,
    dmg: 5,
    rof: 1.5,
    food: 30,
    wood: 0,
    stone: 0,
    train: 14,
    r: 0.55,
    age: 3,
    from: "barracks",
  },
  tank: {
    name: "Tank",
    hp: 760,
    speed: 5.6,
    range: 60,
    dmg: 66,
    rof: 3.4,
    food: 60,
    wood: 0,
    stone: 0,
    iron: 4,
    train: 16,
    r: 1.3,
    age: 7,
    from: "barracks",
  },
  leader: {
    name: "Chieftain",
    hp: 210,
    speed: 3.6,
    range: 2.1,
    dmg: 8,
    rof: 1.3,
    food: 0,
    wood: 0,
    stone: 0,
    train: 0,
    r: 0.8,
    age: 0,
    from: "townhall",
  },
  warden: {
    name: "Warden",
    hp: 155,
    speed: 4.1,
    range: 2.2,
    dmg: 15,
    rof: 1.15,
    food: 0,
    wood: 0,
    stone: 0,
    train: 0,
    r: 0.72,
    age: 9,
    from: "barracks",
  },
  ranger: {
    name: "Ranger",
    hp: 64,
    speed: 5.2,
    range: 25,
    dmg: 10,
    rof: 1.15,
    food: 0,
    wood: 0,
    stone: 0,
    train: 0,
    r: 0.55,
    age: 9,
    from: "barracks",
  },
};

// Productive work is faster than the seasonal clock; calendar and combat retain their pace.
export const GATHER_WORK_RATE = 4;
export const GATHER = {
  food: { period: 2, carry: 40, campBonus: 0.62 },
  wood: { period: 2.5, carry: 28, campBonus: 0.58 },
  stone: { period: 3.3, carry: 24, campBonus: 0.6 },
  copper: { period: 3.6, carry: 20, campBonus: 0.62 },
  iron: { period: 3.9, carry: 16, campBonus: 0.6 },
};

export const BUILD_ORDER: BldType[] = [
  "hut", "house",
  "cornerstone",
  "townhall",
  "farm",
  "pen",
  "dock",
  "lumber",
  "workshop",
  "quarry",
  "warehouse",
  "barracks",
  "palisade", "gate", "trench", "stakePit", "stonewall", "moat",
  "bridge",
  "forge",
  "watchtower", "trainingGround",
  "temple",
  "market",
  "keep",
  "stables",
  "university",
  "inkhouse",
  "ironworks",
  "brickworks",
  "colliery",
  "powerStation",
  "machineShop",
  "telegraphOffice",
  ...AGE_TYPES,
  "hearth", "threshingFloor", "grindingStone", "oven", "smokehouse","butcher","dryrack","tanner","tailor","potter","kiln","snare","graves","henhouse","vineyard","press",
  "cairn","grove",
  "well","cistern","greatCistern","watermill","windmill","aqueduct","canal",
];

export const TEAM_COLORS = ["#c4a060", "#c4452a", "#3d7a62", "#4a2428", "#4f6f8c", "#7a5a68"];
export const TEAM_STYLE = [
  { roof: "#c9a36a", timber: "#c4a060", unit: "#e0c078", yaw: 0, sx: 1, sy: 1, sz: 1 },
  { roof: "#4a1c18", timber: "#8a2820", unit: "#e05038", yaw: 0.42, sx: 1.08, sy: 1.2, sz: 1.02 },
  { roof: "#1e3a28", timber: "#2d5a40", unit: "#5a9a78", yaw: -0.32, sx: 1.18, sy: 0.86, sz: 1.16 },
  { roof: "#2a1818", timber: "#4a2428", unit: "#6a3030", yaw: 0.1, sx: 1, sy: 1, sz: 1 },
  { roof: "#354c64", timber: "#90734c", unit: "#729cba", yaw: .2, sx: 1.1, sy: 1.03, sz: .96 },
  { roof: "#66566a", timber: "#957f67", unit: "#a08f96", yaw: -.18, sx: .96, sy: 1.13, sz: 1.1 },
] as const;
export const TEAM_NAMES = ["Dawnfolk", "Redcliff", "Ashfen", "Sea Raiders", "Uruhan", "Teshaka"];
export const TEAM_SHORT = ["You", "Redcliff", "Ashfen", "Raiders", "Uruhan", "Teshaka"];
export const REGION_CLUSTERS: { id: number; name: string; bonus: ResKind; hint: string }[] = [
  { id: 0, name: "Highlands", bonus: "stone", hint: "Stone gather runs faster island-wide" },
  { id: 1, name: "Riverlands", bonus: "food", hint: "Berries and farms run faster island-wide" },
  { id: 2, name: "Wildwood", bonus: "wood", hint: "Logging runs faster island-wide" },
];

export const CITY_LEADERS: Record<ResKind, { name: string; title: string; csType: string }[]> = {
  food: [
    { name: "Oren", title: "Fisher-thane", csType: "Agrarian" },
    { name: "Syla", title: "Harvest-mother", csType: "Agrarian" },
  ],
  wood: [
    { name: "Maela", title: "Grove-speaker", csType: "Cultural" },
    { name: "Tomas", title: "Timber-warden", csType: "Cultural" },
  ],
  stone: [
    { name: "Caran", title: "Warden", csType: "Militaristic" },
    { name: "Brigg", title: "Shield-thane", csType: "Militaristic" },
  ],
  copper: [
    { name: "Rhuna", title: "Forge-speaker", csType: "Industrial" },
    { name: "Kael", title: "Vein-lord", csType: "Industrial" },
  ],
  iron: [
    { name: "Kael", title: "Vein-lord", csType: "Industrial" },
    { name: "Rhuna", title: "Forge-speaker", csType: "Industrial" },
  ],
};

export function costOfBuilding(t: BldType): Cost {
  const d = BUILDINGS[t];
  return { food: d.food, wood: d.wood, stone: d.stone, copper: d.copper, iron: d.iron };
}

export function costOfUnit(t: UnitType): Cost {
  const d = UNITS[t];
  return { food: d.food, wood: d.wood, stone: d.stone, copper: d.copper, iron: d.iron };
}

export const SAVE_KEY = "dawn-of-empire-v17";
export const SAVE_VERSION = 17;

export const AGE_CHOICES: {
  econ: { name: string; hint: string };
  army: { name: string; hint: string };
}[] = [
  {
    econ: { name: "Granaries", hint: "+220 food capacity; ordinary spoilage reduced by 65%" },
    army: { name: "Hardened hides", hint: "People gain 25% more health and 20% more damage" },
  },
  {
    econ: { name: "Timber rights", hint: "Woodcutting takes 35% less time. Other work is unchanged" },
    army: { name: "Long spears", hint: "People gain 25% more health and 20% more damage" },
  },
  {
    econ: { name: "Market weights", hint: "Caravans leave sooner and bring a little more home" },
    army: { name: "Watchfires", hint: "Watchtower sight grows from 22 to 30 units, plus stronger defenders" },
  },
  {
    econ: { name: "Open fields", hint: "Sowing, tending and harvests improve. Soil tires slower" },
    army: { name: "Shield wall", hint: "Soldiers hold a tighter line, with more health and damage" },
  },
  {
    econ: { name: "Ledgers", hint: "Haulers and traders walk faster on the road" },
    army: { name: "Royal guard", hint: "Existing soldiers gain 50% health; civilians gain 25%. No new people are created." },
  },
];

export const BUILD_TIME: Record<BldType, number> = {
  ...AGE_BUILD_TIME,
  fibreWorkshop:14,potter:14,kiln:20,
  trainingGround:14,threshingFloor:14,smokehouse:18,grindingStone:12,oven:18,hearth:10,butcher:12,dryrack:10,snare:3,stakePit:9,graves:12,henhouse:10,vineyard:16,press:14,tanner:14,tailor:12,
  palisade:12, gate:18, stonewall:24, trench:18, moat:30,
  townhall: 0,
  cornerstone: 12,
  hut: 8,
  house:HOUSING_RULES.workSeconds,
  farm: 10,
  pen: 16,
  lumber: 10,
  workshop: 14,
  dock: 10,
  bridge: 40,
  quarry: 12,
  warehouse: 12,
  barracks: 18,
  forge: 24,
  watchtower: 16,
  temple: 28,
  market: 22,
  keep: 36,
  stables: 28,
  university: 32,
  inkhouse: 22,
  ironworks: 34,
  brickworks: 28,
  colliery: 36,
  powerStation: 34,
  machineShop: 30,
  telegraphOffice: 20,
  cairn: 18,
  grove: 16,
  well: 8,
  cistern: 24,
  greatCistern: 48,
  watermill: 40,
  windmill: 36,
  aqueduct: 48,
  canal: 24,
};

export const FOW = 192;
