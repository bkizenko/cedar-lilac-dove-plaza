/** Favourite seeds: a profile-level list (localStorage, like the start options) of worlds the player liked. A favourite recreates the MAP
 * (terrain, rivers, resources, and the rivals and civs placed from the seed), not the playthrough: people act on a live clock and choices.
 * Pure: no DOM, no engine. Every stored value is re-checked on read. New games with no seed chosen are untouched (seed stays undefined). */
import {MAP_PRESETS,type MapPreset} from './mapgen/presets';
import {WORLD_SIZES} from './worldOptions';
import {DEFAULT_PEOPLE_SKIN_ID,peopleById,peopleBySkinId} from './peoples';
import {DEFAULT_START_OPTIONS,SIZE_CHOICES,sanitizeSkin,type StartOptions,type WorldSize} from './startOptions';
import type {SkinRequest} from './skinState';

export type FavouriteSeed={region?:MapPreset;id:string;name:string;/** signed 32-bit, exactly as the game shows it */seed:number;size:WorldSize;/** the map type as generated (never 'random' when read from a game) */preset:MapPreset|'random';/** the people choice */skin:SkinRequest;/** startSiteVersion 1 (gentle start) was used */gentleStart:boolean;savedAt:number};
export const FAVOURITE_SEEDS_KEY='hw-favourite-seeds-v1';
export const MAX_FAVOURITES=60;
type Store={getItem(k:string):string|null;setItem(k:string,v:string):void};
const store=():Store|null=>{try{return typeof localStorage==='undefined'?null:localStorage;}catch{return null;}};

/** The seed as the player types it: a whole number, up to 32 bits (negative or above 2^31 accepted); anything else is null. Normalised the way the game keeps it. */
export function parseSeedInput(text:string):number|null{
 const t=String(text).trim().replace(/^seed\s*/i,'').replace(/[\s,_]/g,'');
 if(!/^-?\d{1,10}$/.test(t))return null;
 const n=Number(t);
 if(!Number.isSafeInteger(n)||n<-2147483648||n>4294967295)return null;
 return n|0;
}
export const sizeName=(size:number)=>SIZE_CHOICES.find(s=>s.size===size)?.name??`${size} m`;
const skinPeopleName=(skin:SkinRequest|undefined,peopleId?:string)=>{
 if(skin?.mode==='preset')return peopleBySkinId(skin.skinId)?.name??'Custom people';
 if(peopleId){const p=peopleById(peopleId);if(p)return p.name;}
 if(skin?.mode==='random')return 'Random people';
 if(skin?.mode==='neutral')return 'Plain people';
 if(skin?.mode==='remix')return 'Remixed people';
 return peopleBySkinId(DEFAULT_PEOPLE_SKIN_ID)?.name??'People';
};
export const defaultSeedName=(seed:number,size:number,skin?:SkinRequest,peopleId?:string)=>`Seed ${seed} · ${sizeName(size)} · ${skinPeopleName(skin,peopleId)}`;

/** The slice of a live game's state a favourite is read from (also true of a game just loaded from the Continue save). */
export type SeedSource={seed?:unknown;worldOptions?:{size?:unknown;region?:unknown;preset?:unknown;startSiteVersion?:unknown};skins?:{request?:unknown;people?:{id?:unknown}}};
/** Read the seed and the world options that recreate this map from a game's state; null when the state has no usable seed. */
export function favouriteFromState(state:SeedSource|null|undefined,opts:{name?:string;id?:string;now?:number}={}):FavouriteSeed|null{
 const seed=typeof state?.seed==='number'&&Number.isInteger(state.seed)?state.seed|0:null;if(seed===null||!state)return null;
 const w=state.worldOptions,size=WORLD_SIZES.includes(w?.size as WorldSize)?w!.size as WorldSize:DEFAULT_START_OPTIONS.size;
 const preset=MAP_PRESETS.includes(w?.preset as MapPreset)?w!.preset as MapPreset:'random';
 const skin=sanitizeSkin(state.skins?.request)??{mode:'preset',skinId:DEFAULT_PEOPLE_SKIN_ID} as SkinRequest;
 const pid=typeof state.skins?.people?.id==='string'?state.skins.people.id:undefined;
 const name=(opts.name??'').trim().slice(0,60)||defaultSeedName(seed,size,skin,pid);
 return{id:opts.id??newId(),name,seed,size,preset,...(MAP_PRESETS.includes(w?.region as MapPreset)?{region:w!.region as MapPreset}:{}),skin,gentleStart:w?.startSiteVersion===1,savedAt:opts.now??Date.now()};
}
let counter=0;
const newId=()=>`fs-${Date.now().toString(36)}-${(counter++).toString(36)}${Math.floor(Math.random()*1296).toString(36)}`;

/** Set a favourite on the New game options: the same map (seed, size, map type, start site, people). Difficulty, year length and the rest stay as chosen. */
export function applyFavourite(o:StartOptions,f:FavouriteSeed):StartOptions{
 return{...o,region:f.region,seed:f.seed,size:f.size,preset:f.preset,skin:f.skin,gentleStart:f.gentleStart};
}
/** Use a typed seed with the options as they stand. */
export function withSeed(o:StartOptions,seed:number|null):StartOptions{
 if(seed===null){const {seed:_s,...rest}=o;return rest;}
 return{...o,seed};
}
const same=(a:FavouriteSeed,b:FavouriteSeed)=>a.region===b.region&&a.seed===b.seed&&a.size===b.size&&a.preset===b.preset&&a.gentleStart===b.gentleStart&&JSON.stringify(a.skin)===JSON.stringify(b.skin);
export const findFavourite=(list:readonly FavouriteSeed[],f:FavouriteSeed)=>list.find(x=>same(x,f));
/** Add a favourite (newest first). The same map saved twice keeps one entry and takes the new name. */
export function addFavourite(list:readonly FavouriteSeed[],f:FavouriteSeed):FavouriteSeed[]{
 const prior=findFavourite(list,f);
 if(prior)return list.map(x=>x===prior?{...x,name:f.name}:x);
 return [f,...list].slice(0,MAX_FAVOURITES);
}
export const renameFavourite=(list:readonly FavouriteSeed[],id:string,name:string):FavouriteSeed[]=>{const n=name.trim().slice(0,60);return n?list.map(x=>x.id===id?{...x,name:n}:x):[...list];};
export const removeFavourite=(list:readonly FavouriteSeed[],id:string):FavouriteSeed[]=>list.filter(x=>x.id!==id);

/** Keep only valid entries from an untrusted value; never throws. */
export function sanitizeFavourites(v:unknown):FavouriteSeed[]{
 if(!Array.isArray(v))return [];
 const out:FavouriteSeed[]=[];
 for(const r of v){
  if(!r||typeof r!=='object')continue;const o=r as Record<string,unknown>;
  if(typeof o.seed!=='number'||!Number.isInteger(o.seed)||o.seed<-2147483648||o.seed>2147483647)continue;
  if(!WORLD_SIZES.includes(o.size as WorldSize))continue;
  const preset=o.preset==='random'||MAP_PRESETS.includes(o.preset as MapPreset)?o.preset as MapPreset|'random':'random';
  const skin=sanitizeSkin(o.skin)??{mode:'preset',skinId:DEFAULT_PEOPLE_SKIN_ID} as SkinRequest;
  const name=typeof o.name==='string'&&o.name.trim()?o.name.trim().slice(0,60):defaultSeedName(o.seed,o.size as number,skin);
  const f:FavouriteSeed={id:typeof o.id==='string'&&o.id&&o.id.length<=64?o.id:newId(),name,seed:o.seed,size:o.size as WorldSize,preset,...(MAP_PRESETS.includes(o.region as MapPreset)?{region:o.region as MapPreset}:{}),skin,gentleStart:o.gentleStart===true,savedAt:typeof o.savedAt==='number'&&Number.isFinite(o.savedAt)?o.savedAt:0};
  if(out.some(x=>x.id===f.id))continue;
  out.push(f);if(out.length>=MAX_FAVOURITES)break;
 }
 return out;
}
export function loadFavourites(s:Store|null=store()):FavouriteSeed[]{
 try{const raw=s?.getItem(FAVOURITE_SEEDS_KEY);const rec=raw?JSON.parse(raw):null;return sanitizeFavourites(rec&&typeof rec==='object'&&!Array.isArray(rec)?(rec as {items?:unknown}).items:rec);}catch{return [];}
}
export function saveFavourites(list:readonly FavouriteSeed[],s:Store|null=store()):boolean{
 try{if(!s)return false;s.setItem(FAVOURITE_SEEDS_KEY,JSON.stringify({version:1,items:sanitizeFavourites(list)}));return true;}catch{return false;}
}
