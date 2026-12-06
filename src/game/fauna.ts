/**
 * FAUNA1: the fauna table by age and zone (docs/DESIGN-PRINCIPLES.md rules 1, 5 and 9: real animals only, era-true, every society subject to it).
 *
 * Pure data and pure functions, no runtime imports, so any module (the extinction tracker, spawning, threat, scene) can read it without a load-order cycle.
 * World option `megafaunaVersion: 1` (in FULL_HEARTHWILD_FLAGS) turns the extra species, the spawn and the threat behaviour on. Absent = the earlier world, bit-identical.
 *
 * Ages are the game's age index (0 Stone, 1 Bronze, 2 Iron, 3 Classical, 4 Medieval, 5 Renaissance ...). `lastAge` is the last age in which the species
 * can still be found or recruit a new herd; `null` = never dies out. A species with a `lastAge` is "vulnerable": the extinction tracker (population per species)
 * may drive it to zero by hunting and by the game's own rules, and recruitment stops once any living society is past `lastAge`.
 * The numbers are gameplay coefficients (hit points on the game's 48 hp person scale), not measurements.
 */

/** Species ids this file adds to CritterKind. */
export const FAUNA_IDS=['mammoth','woollyRhino','aurochs','giantDeer','bear','lion','hyena','dodo'] as const;
export type FaunaId=typeof FAUNA_IDS[number];
/** Existing wild kinds that gain a temper under megafaunaVersion 1 (their stats stay where they were). */
export const TEMPERED_LEGACY_IDS=['boar','wolf'] as const;
/** How an animal answers people. aggressive: charges anyone who comes within `aggro` metres, defensive: charges only when hit (and its herd with it), skittish: runs, harmless: ignores. */
export type Temper='aggressive'|'defensive'|'skittish'|'harmless';
/** Habitat zones read from the world's static ecology (temperature offset with altitude, moisture, habitat kind) and from the land's connections. */
export type FaunaZone='cold'|'steppe'|'savanna'|'forest'|'temperate'|'island';
export const FAUNA_ZONES:readonly FaunaZone[]=['cold','steppe','savanna','forest','temperate','island'];

export type FaunaSpec={
 id:FaunaId|typeof TEMPERED_LEGACY_IDS[number];label:string;
 /** the existing mesh this species reuses (scene/animalLife speciesFor) and how it is recoloured; see scene/animalSpecs QUADS */
 look:{rig:string;tint:string;size:number};
 temper:Temper;
 /** body: hit points (person = 48), scale on the critter scale, herd size [min,max] */
 hp:number;scale:number;group:readonly [number,number];
 /** attack: aggro metres (aggressive), charge speed m/s, damage per blow (person hp 48), seconds between blows, reach metres, how far it follows before giving up */
 aggro:number;charge:number;damage:number;cooldown:number;reach:number;pursuit:number;
 /** yield of one kill: meat, hides, bones, ivory (raw units); hunting it is worth the risk */
 meat:number;hides:number;bones:number;ivory:number;
 /** zones it lives in, and how many of the world to place (per 1000 land cells of that zone, rounded); empty zones = placed nowhere */
 zones:readonly FaunaZone[];perHerdSpawn:number;herds:number;
 /** first and last age in which the species is found; lastAge null = never dies out */
 firstAge:number;lastAge:number|null;
 /** hunting needs courage: 0 anyone, 1 armed, 2 armed with practice or in a party of three */
 danger:0|1|2;
 /** diet words for the wildlife panel */
 note:string;
};

const S=<T extends FaunaSpec>(s:T)=>s;
export const FAUNA:Readonly<Record<FaunaSpec['id'],FaunaSpec>>={
 mammoth:S({id:'mammoth',label:'Woolly mammoth',look:{rig:'aurochs',tint:'#5b4332',size:2.6},temper:'defensive',hp:44,scale:2.8,group:[4,9],aggro:0,charge:4.6,damage:14,cooldown:2.6,reach:3.4,pursuit:30,
  meat:220,hides:8,bones:8,ivory:2,zones:['cold','steppe'],perHerdSpawn:6,herds:3,firstAge:0,lastAge:2,danger:2,note:'A herd of huge shaggy grazers. Peaceful until one is hit; then the whole herd charges the attacker.'}),
 woollyRhino:S({id:'woollyRhino',label:'Woolly rhinoceros',look:{rig:'aurochs',tint:'#6a5440',size:1.45},temper:'aggressive',hp:26,scale:1.6,group:[1,3],aggro:15,charge:5.2,damage:11,cooldown:2.2,reach:2.4,pursuit:34,
  meat:120,hides:6,bones:5,ivory:0,zones:['cold','steppe'],perHerdSpawn:2,herds:3,firstAge:0,lastAge:2,danger:2,note:'Short-sighted and quick to charge anything that comes close.'}),
 aurochs:S({id:'aurochs',label:'Aurochs',look:{rig:'aurochs',tint:'#ffffff',size:1.25},temper:'defensive',hp:12,scale:1.5,group:[5,12],aggro:0,charge:4.6,damage:8,cooldown:2.2,reach:2.2,pursuit:26,
  meat:90,hides:5,bones:4,ivory:0,zones:['steppe','temperate','forest','cold'],perHerdSpawn:7,herds:3,firstAge:0,lastAge:5,danger:1,note:'Wild cattle. Bulls turn on a hunter who wounds the herd.'}),
 giantDeer:S({id:'giantDeer',label:'Giant deer',look:{rig:'redDeer',tint:'#9a7a58',size:1.4},temper:'skittish',hp:9,scale:1.6,group:[3,7],aggro:0,charge:0,damage:0,cooldown:0,reach:0,pursuit:0,
  meat:70,hides:3,bones:3,ivory:0,zones:['cold','steppe','temperate'],perHerdSpawn:5,herds:3,firstAge:0,lastAge:2,danger:0,note:'Huge antlers, swift and wary. Runs rather than fights.'}),
 bear:S({id:'bear',label:'Brown bear',look:{rig:'bear',tint:'#ffffff',size:1.1},temper:'aggressive',hp:16,scale:1.15,group:[1,2],aggro:13,charge:5.4,damage:12,cooldown:2,reach:1.9,pursuit:36,
  meat:60,hides:4,bones:3,ivory:0,zones:['forest','cold'],perHerdSpawn:1,herds:4,firstAge:0,lastAge:null,danger:2,note:'Solitary forest bear. Charges anyone who walks too close.'}),
 lion:S({id:'lion',label:'Lion',look:{rig:'wolf',tint:'#d9a85c',size:1.95},temper:'aggressive',hp:13,scale:1.5,group:[2,4],aggro:17,charge:6.2,damage:10,cooldown:1.8,reach:1.9,pursuit:40,
  meat:40,hides:2,bones:2,ivory:0,zones:['savanna'],perHerdSpawn:3,herds:3,firstAge:0,lastAge:null,danger:2,note:'Hunts in prides on warm open ground. Fast over short ground.'}),
 hyena:S({id:'hyena',label:'Spotted hyena',look:{rig:'wolf',tint:'#a98f6a',size:1.15},temper:'aggressive',hp:7,scale:1.1,group:[3,6],aggro:11,charge:5.6,damage:6,cooldown:1.8,reach:1.5,pursuit:38,
  meat:16,hides:1,bones:2,ivory:0,zones:['savanna'],perHerdSpawn:4,herds:3,firstAge:0,lastAge:null,danger:1,note:'Clan scavenger; presses a lone or hurt person.'}),
 dodo:S({id:'dodo',label:'Dodo',look:{rig:'goose',tint:'#8c8f98',size:1.5},temper:'harmless',hp:2,scale:1.1,group:[4,9],aggro:0,charge:0,damage:0,cooldown:0,reach:0,pursuit:0,
  meat:14,hides:0,bones:1,ivory:0,zones:['island'],perHerdSpawn:6,herds:2,firstAge:0,lastAge:5,danger:0,note:'Flightless and unafraid; found only on isolated islands. Easy to hunt out.'}),
 boar:S({id:'boar',label:'Wild boar',look:{rig:'boar',tint:'#ffffff',size:1},temper:'aggressive',hp:4,scale:1.05,group:[4,8],aggro:9,charge:4.2,damage:6,cooldown:2.2,reach:1.65,pursuit:20,
  meat:32,hides:2,bones:3,ivory:0,zones:[],perHerdSpawn:0,herds:0,firstAge:0,lastAge:null,danger:1,note:'Tusked and short-tempered; a sow with young will not back down.'}),
 wolf:S({id:'wolf',label:'Grey wolf',look:{rig:'wolf',tint:'#ffffff',size:1},temper:'skittish',hp:5,scale:1,group:[3,6],aggro:0,charge:0,damage:0,cooldown:0,reach:0,pursuit:0,
  meat:12,hides:1,bones:2,ivory:0,zones:[],perHerdSpawn:0,herds:0,firstAge:0,lastAge:null,danger:0,note:'Packs hunt deer, goats and sheep, not people.'}),
};
/** Every species id the extinction tracker may see (new and tempered legacy). */
export const FAUNA_SPECIES_IDS:readonly string[]=Object.keys(FAUNA);
export const isFaunaId=(s:string):s is FaunaId=>(FAUNA_IDS as readonly string[]).includes(s);
export const faunaSpec=(species:string):FaunaSpec|undefined=>Object.hasOwn(FAUNA,species)?FAUNA[species as FaunaSpec['id']]:undefined;
/** Species that can go extinct (they have a last age). Hand this to the extinction tracker. */
export const VULNERABLE_FAUNA_IDS:readonly string[]=Object.values(FAUNA).filter(s=>s.lastAge!==null).map(s=>s.id);
/** True while the species can be found at this age (a world age is the highest age any living society has reached). */
export function faunaAvailableAt(species:string,age:number):boolean{const s=faunaSpec(species);if(!s)return true;return age>=s.firstAge&&(s.lastAge===null||age<=s.lastAge);}
/** Species placed at the start of a world (age 0) in a zone. */
export function faunaForZone(zone:FaunaZone,age=0):FaunaSpec[]{return Object.values(FAUNA).filter(s=>s.zones.includes(zone)&&faunaAvailableAt(s.id,age));}

/** Zone of a point from the world's static ecology. temp = temperature offset minus the altitude lapse (about -2.4 median), moisture 0..1, habitat kind. Thresholds are the quartiles of the generated maps. */
export const ZONE_RULES={coldTemp:-4.5,warmTemp:-.5,dryMoisture:.5,savannaMoisture:.66} as const;
export function zonesAt(temp:number,moisture:number,habitat:'plains'|'forest'|'hills'):FaunaZone[]{
 const R=ZONE_RULES,out:FaunaZone[]=[];
 if(temp<=R.coldTemp)out.push('cold');
 if(moisture<=R.dryMoisture&&habitat!=='forest'&&temp<R.warmTemp&&temp>R.coldTemp-6)out.push('steppe');
 if(temp>=R.warmTemp&&moisture<=R.savannaMoisture&&habitat==='plains')out.push('savanna');
 if(habitat==='forest'&&temp>R.coldTemp)out.push('forest');
 if(!out.length||temp>R.coldTemp&&temp<R.warmTemp&&habitat!=='hills')out.push('temperate');
 return out;
}

/** Item kind a mammoth kill adds (raw tusk). Declared here and spread into ITEM_KINDS by contentExtensions. */
export const FAUNA_ITEMS=['ivory'] as const;
export const FAUNA_ITEM_NAMES:Record<typeof FAUNA_ITEMS[number],string>={ivory:'ivory tusks'};

/** Yield of one kill for the carcass table. */
export const faunaMeat=(species:string)=>faunaSpec(species)?.meat;
export const faunaHides=(species:string)=>faunaSpec(species)?.hides;
export const faunaBones=(species:string)=>faunaSpec(species)?.bones;
export const faunaIvory=(species:string)=>faunaSpec(species)?.ivory??0;
