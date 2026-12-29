/** Start-screen option plumbing. Pure: no DOM, no engine. The start screen and the in-game New world form both edit one
 * StartOptions record; `newWorldArgs` turns it into the exact arguments Engine.configureNewWorld already takes, so the
 * start screen adds no new world mechanics. Options are remembered between visits (localStorage) and every stored value
 * is re-checked on read, so a stale or hand-edited record can never produce an invalid world request. */
import {OTHERS,type Others} from './settledStart';
import {DIFFICULTIES,type Difficulty} from './difficulty';
import {MAP_PRESETS,type MapPreset} from './mapgen/presets';
import {YEAR_LENGTH_PRESETS,DEFAULT_YEAR_SECONDS} from './calendarPacing';
import {WORLD_SIZES,type WorldRequest} from './worldOptions';
import {validOwnPeople,type SkinRequest} from './skinState';
import {DEFAULT_PEOPLE_SKIN_ID} from './peoples';

export type StartMode='continue'|'new'|'tutorial';
export type WorldSize=typeof WORLD_SIZES[number];
export type StartOptions={
 region?:MapPreset;preset:MapPreset|'random';size:WorldSize;difficulty:Difficulty;yearLength:number;skin:SkinRequest;
 /** begin at this age with towns standing; how far the others are; where the world ends */startAge?:number;others?:Others;lastAge?:number;raiders?:boolean;
 wildCraft:boolean;sharedRoutes:boolean;seaTides:boolean;previewRiverbanks:boolean;/** quest offers and the ambition ledger (src/game/quests); absent = off */quests?:boolean;/** SIEGE1 riding and siege (src/game/siege); absent = off */siege?:boolean;/** INT1 preset: every opt-in system together (FULL_HEARTHWILD_FLAGS); absent = off */fullHearthwild?:boolean;/** V1 victory paths that never end the run (src/game/victory.ts); absent = off */victory?:boolean;/** FARM1 farming depth (src/game/farmDepth.ts); absent = off */farmDepth?:boolean;/** NB1 neighbour requests, woodland residents, ruin exploration (src/game/neighbours); absent = off */neighbours?:boolean;/** ERA3 ladder C: woad, murex, marble, dyed cloth and slabs (WorldRequest ladderCVersion); absent = off */ladderC?:boolean;/** ERA5 ladder D: alum, glass sand, oak galls, broadcloth, glass panes and ink (WorldRequest ladderDVersion); absent = off */ladderD?:boolean;/** LATE1 ladder E: coal seams, coke, pig iron, the ironworks and the Industrial Age (WorldRequest ladderEVersion); absent = off */ladderE?:boolean;/** ELEC1 ladder F: the Electric Age on top of the Industrial Age (WorldRequest ladderFVersion); absent = off */ladderF?:boolean;
 /** startSiteVersion 1 (src/game/mapgen/placement.ts): the start prefers gentle ground near water and farmland; set only by coreStartOptions, never stored or shown; absent = the earlier start choice */gentleStart?:boolean;
 /** peopleVersion 1 (src/game/peoples.ts): the chosen people's naming and language; set only by coreStartOptions, never stored or shown; absent = look only */people?:boolean;
 /** A chosen world seed (favourite seeds, src/game/favouriteSeeds.ts): the New game uses exactly this seed; never stored with the options; absent = a fresh seed as before */seed?:number;
 /** SHP2: new game with sectional ships (WorldRequest shipsVersion 1). Default off. */sectionalShips:boolean;
};
export const SIZE_CHOICES:{size:WorldSize;name:string;hint:string}[]=[
 {size:1040,name:'Standard',hint:'Quickest to create'},
 {size:1560,name:'Large',hint:'2.25× area'},
 {size:2080,name:'Huge',hint:'4× area'},
 {size:2940,name:'Vast',hint:'8× area · slower'},
 {size:4160,name:'Immense',hint:'16× area · slowest'},
];
export const DEFAULT_START_OPTIONS:StartOptions={preset:'island',size:1040,difficulty:'normal',yearLength:DEFAULT_YEAR_SECONDS,skin:{mode:'preset',skinId:DEFAULT_PEOPLE_SKIN_ID},wildCraft:true,sharedRoutes:true,seaTides:true,previewRiverbanks:false,/** sectionalShips stays false: fullHearthwild already carries shipsVersion 1, and the box is shown ticked and locked while it is on. */sectionalShips:false,/** Full Hearthwild is the core game and always on for New game (no visible switch; see coreStartOptions). Old saves never gain these systems. */fullHearthwild:true};
/** The tutorial teaches on a small, forgiving world with long seasons, so the first winter does not arrive mid-lesson.
 * Only applied when the player picks Tutorial; every field stays editable. */
export const TUTORIAL_START_OPTIONS:Partial<StartOptions>={size:1040,difficulty:'easy',yearLength:3600,preset:'river-valley'};

export function defaultStartOptions(mode:StartMode='new',difficulty?:Difficulty):StartOptions{
 const base={...DEFAULT_START_OPTIONS,...(difficulty&&difficulty in DIFFICULTIES?{difficulty}:{})};
 return mode==='tutorial'?{...base,...TUTORIAL_START_OPTIONS}:base;
}
export const sanitizeSkin=(v:unknown):SkinRequest|null=>validSkin(v)?v:null;
const validSkin=(v:unknown):v is SkinRequest=>{
 const s=v as SkinRequest;if(!s||typeof s!=='object')return false;
 if(s.mode==='random')return s.roll===undefined||Number.isSafeInteger(s.roll);
 if(s.mode==='neutral')return true;
 if(s.mode==='own')return validOwnPeople(s);
 if(s.mode==='preset')return typeof s.skinId==='string'&&s.skinId.length>0&&s.skinId.length<=64;
 if(s.mode==='remix')return s.preset===undefined||typeof s.preset==='string'&&s.preset.length<=64;
 return false;
};
/** Keep only valid fields from an untrusted record. Migration note: records stored before Full Hearthwild became the default never
 * contain a fullHearthwild key unless the player ticked it (JSON drops undefined, and the old default had no key), so an absent key
 * falls back to the new default (on); an explicit stored true/false is the player's choice and is respected.
 *  anything else falls back to the defaults. */
export function sanitizeStartOptions(v:unknown,fallback:StartOptions=DEFAULT_START_OPTIONS):StartOptions{
 const o=(v&&typeof v==='object'?v:{}) as Record<string,unknown>,out={...fallback};
 if(o.preset==='random'||MAP_PRESETS.includes(o.preset as MapPreset))out.preset=o.preset as StartOptions['preset'];
 if(WORLD_SIZES.includes(o.size as WorldSize))out.size=o.size as WorldSize;
 if(typeof o.difficulty==='string'&&o.difficulty in DIFFICULTIES)out.difficulty=o.difficulty as Difficulty;
 if(YEAR_LENGTH_PRESETS.some(p=>p.seconds===o.yearLength))out.yearLength=o.yearLength as number;
 if(validSkin(o.skin))out.skin=o.skin;
 const age=(n:unknown)=>Number.isInteger(n)&&(n as number)>=0&&(n as number)<=10?n as number:undefined,from=age(o.startAge),to=age(o.lastAge);if(from)out.startAge=from;if(to&&to>=(from??0))out.lastAge=to;if((OTHERS as readonly unknown[]).includes(o.others)&&o.others!=='same')out.others=o.others as Others;
 for(const k of ['wildCraft','sharedRoutes','seaTides','previewRiverbanks','quests','siege','victory','farmDepth','neighbours','ladderC','ladderD','ladderE','ladderF','sectionalShips','fullHearthwild','raiders'] as const)if(typeof o[k]==='boolean')out[k]=o[k] as boolean;
 return out;
}
/** Every compatible opt-in system, for the 'Full Hearthwild' preset. Dependencies: fireVersion implies the forces layer (ensureFireState),
 * civs arrivals read the languages records, settlements and quests file realm reports; none conflict, so all switch on together. Also
 * carries the sharedRoutes/seaTides flags that the individual checkboxes control. */
export const FULL_HEARTHWILD_FLAGS={stoneCampVersion:1,foragersVersion:1,flintVersion:1,methodsVersion:1,realmVersion:1,forcesVersion:1,aisledVersion:1,fireVersion:1,fireStrategyVersion:1,raidWarVersion:1,languagesVersion:1,civsVersion:1,settlementsVersion:1,questsVersion:1,victoryVersion:1,farmDepthVersion:1,mindVersion:1,achievementsVersion:1,neighboursVersion:1,injuriesVersion:1,siegeVersion:1,shipsVersion:1,flowFieldVersion:1,tideVersion:2,ladderCVersion:1,ladderDVersion:1,ladderEVersion:1,ladderFVersion:1,ladderGVersion:1,coloursVersion:1,wealthVersion:1,megafaunaVersion:1,populationVersion:1,musicVersion:1} as const satisfies WorldRequest;
/** Full Hearthwild is the core game: outside the test lab every visible New game gets the whole set, whatever an old stored record says
 * (a stale unticked box must not keep a player on the classic world). Only the test lab (engine.game.testMode) may still choose the classic flags.
 * Engine-level WorldRequest defaults are untouched, so seeded test worlds stay bit-identical. */
export function coreStartOptions(o:StartOptions,testMode=false):StartOptions{return testMode?o:{...o,fullHearthwild:true,sharedRoutes:true,seaTides:true,wildCraft:true,gentleStart:o.seed!==undefined&&o.gentleStart===false?false:true,people:true};}
/** Arguments for Engine.configureNewWorld(request, previewRiverbanks, wildCraft), built the same way the New world form always has. */
export function newWorldArgs(o:StartOptions,testMode=false):{request:WorldRequest;previewRiverbanks:boolean;wildCraft:boolean;seed?:number}{
 const request:WorldRequest={...(o.region?{region:o.region}:{}),preset:o.preset,size:o.size,difficulty:o.difficulty,skin:o.skin,
  ...(o.yearLength!==DEFAULT_YEAR_SECONDS?{yearLength:o.yearLength}:{}),
  ...(o.startAge?{startAge:o.startAge}:{}),...(o.raiders?{raiders:true}:{}),...(o.others&&o.others!=='same'?{others:o.others}:{}),...(o.lastAge!==undefined&&o.lastAge<10?{lastAge:o.lastAge}:{}),
  ...(o.sharedRoutes?{flowFieldVersion:1 as const}:{}),
  ...(o.seaTides?{tideVersion:2 as const}:{}),
  ...(o.quests?{questsVersion:1 as const}:{}),
  ...(o.victory?{victoryVersion:1 as const}:{}),
  ...(o.siege?{siegeVersion:1 as const}:{}),
  ...(o.ladderC?{ladderCVersion:1 as const}:{}),
  ...(o.farmDepth?{farmDepthVersion:1 as const}:{}),
  ...(o.neighbours?{neighboursVersion:1 as const}:{}),
  ...(o.ladderD?{ladderDVersion:1 as const}:{}),
  ...(o.ladderE||o.ladderF?{ladderEVersion:1 as const}:{}),
  ...(o.ladderF?{ladderFVersion:1 as const}:{}),
  ...(o.sectionalShips?{shipsVersion:1 as const}:{}),
  ...(o.gentleStart?{startSiteVersion:1 as const}:{}),
  ...(o.people?{peopleVersion:1 as const}:{}),
  ...(o.fullHearthwild?FULL_HEARTHWILD_FLAGS:{})};
 return {request,previewRiverbanks:testMode&&o.previewRiverbanks,wildCraft:o.wildCraft,...(typeof o.seed==='number'&&Number.isInteger(o.seed)?{seed:o.seed|0}:{})};
}
/** One short line for the loading screen: what is being made. */
export function startSummary(mode:StartMode,o:StartOptions,mapName?:(p:MapPreset)=>string):string{
 const size=SIZE_CHOICES.find(s=>s.size===o.size)?.name??'Custom',map=o.preset==='random'?'Surprise map':mapName?.(o.preset)??o.preset,
  diff=DIFFICULTIES[o.difficulty]?.name??o.difficulty,year=YEAR_LENGTH_PRESETS.find(p=>p.seconds===o.yearLength)?.name??'Classic';
 return [mode==='tutorial'?'Tutorial':'New game',`${size} world`,map,diff,`${year} year`].join(' · ');
}
/** Which top-level choices the start screen offers. Continue needs a village that is actually loaded. */
export function startChoices(hasSave:boolean):StartMode[]{/* who has never played learns first */return hasSave?['continue','new','tutorial']:['tutorial','new'];}

export const START_OPTIONS_KEY='hw-start-options-v1';
/** Records written before the people choice existed stored the old default look (Random) without choosing it; they carry no `peopleV` marker, so their skin is ignored and the European default people applies. A record with the marker is the player's own choice and is kept. */
export const PEOPLE_MARKER=1;
/** Records saved by the start screen with Random / Preset / Make your own carry this too: only then was the people really picked. */
export const PICKED_MARKER=1;
type Store={getItem(k:string):string|null;setItem(k:string,v:string):void};
const store=():Store|null=>{try{return typeof localStorage==='undefined'?null:localStorage;}catch{return null;}};
export function loadStartOptions(s:Store|null=store(),fallback?:StartOptions):StartOptions{
 try{const raw=s?.getItem(START_OPTIONS_KEY),rec=raw?JSON.parse(raw):null;if(rec&&typeof rec==='object'&&rec.peopleV!==PEOPLE_MARKER)delete rec.skin;return sanitizeStartOptions(rec,fallback);}catch{return {...(fallback??DEFAULT_START_OPTIONS)};}
}
export function saveStartOptions(o:StartOptions,s:Store|null=store()){try{s?.setItem(START_OPTIONS_KEY,JSON.stringify({...sanitizeStartOptions(o),peopleV:PEOPLE_MARKER,pickedV:PICKED_MARKER}));}catch{/* storage full or blocked: options are a convenience */}}

/** The people a New game opens with on the start screen: the one picked last time, otherwise Random, drawn anew. */
export function openingPeople(draw:()=>number,s:Store|null=store()):SkinRequest{
 try{const rec=JSON.parse(s?.getItem(START_OPTIONS_KEY)??'null');if(rec?.pickedV===PICKED_MARKER&&validSkin(rec.skin)&&rec.skin.mode!=='random')return rec.skin;}catch{/* no usable record */}
 return {mode:'random',roll:draw()};
}
