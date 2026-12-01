/**
 * Languages save schema (claude/DESIGN-languages-civs-settlements.md section 3.2).
 * state.languages is optional: absent means the feature is off and today's behaviour applies.
 * The sanitizer repairs or drops; it never rejects a save. A bare L0 record {version:1} is repaired to an empty state.
 */
import type {GameState} from '../types';

export type LangId=number;
export const LANG_SLOTS=16;
export const LANG_CAP=24;
export const SPEAKER_CAP=64;
export const LOG_CAP=32;
export const MAP_STOCKS=7; // stocks 0..6 are the seven inventories of cultureNaming.ts
export const STOCK_COUNT=10; // 7..9 are outland stocks, used only by peoples from beyond the map
export type LangGenome={v:1;id:LangId;stock:number;feats:number[];home:{x:number;z:number};parent?:LangId;splitAt?:number;name:string};
export type LanguagesState={version:1;
 byTeam:Record<string,LangId>;
 langs:LangGenome[];
 known:Record<string,number>;
 speakers:{unitId:number;lang:LangId;skill:number}[];
 log:{at:number;lang:LangId;cause:string;gain:number}[];
 nextId:number};
export function emptyLanguagesState():LanguagesState{return{version:1,byTeam:{},langs:[],known:{},speakers:[],log:[],nextId:0};}

const num=(v:unknown,d=0)=>typeof v==='number'&&Number.isFinite(v)?v:d;
const int=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:undefined;
const obj=(v:unknown):Record<string,unknown>|undefined=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:undefined;
const unit=(v:unknown)=>Math.min(1,Math.max(0,num(v)));

function cleanGenome(raw:unknown):LangGenome|undefined{
 const r=obj(raw);if(!r)return undefined;
 const id=int(r.id);if(id===undefined)return undefined;
 const stockN=int(r.stock);if(stockN===undefined||stockN>=STOCK_COUNT)return undefined;
 const feats:number[]=[];const rf=Array.isArray(r.feats)?r.feats:[];
 for(let i=0;i<LANG_SLOTS;i++){const f=Math.floor(num(rf[i]));feats.push(Math.min(3,Math.max(0,f)));}
 const h=obj(r.home);
 const g:LangGenome={v:1,id,stock:stockN,feats,home:{x:num(h?.x),z:num(h?.z)},name:typeof r.name==='string'?r.name.slice(0,80):''};
 const parent=int(r.parent);if(parent!==undefined&&parent!==id){g.parent=parent;g.splitAt=num(r.splitAt);}
 return g;
}

/** Repairs state.languages in a decoded save. A record that is not a version-1 object is dropped (feature off). */
export function sanitizeLanguagesState(s:GameState){
 const raw=(s as {languages?:unknown}).languages;if(raw===undefined)return;
 const r=obj(raw);
 if(!r||r.version!==1){delete (s as {languages?:unknown}).languages;return;}
 const seen=new Set<number>(),langs:LangGenome[]=[];
 for(const x of Array.isArray(r.langs)?r.langs:[]){if(langs.length>=LANG_CAP)break;const g=cleanGenome(x);if(g&&!seen.has(g.id)){seen.add(g.id);langs.push(g);}}
 for(const g of langs)if(g.parent!==undefined&&!seen.has(g.parent)){delete g.parent;delete g.splitAt;}
 const byTeam:Record<string,LangId>={};
 for(const [k,v] of Object.entries(obj(r.byTeam)??{})){const id=int(v);if(id!==undefined&&seen.has(id)&&/^\d+$/.test(k))byTeam[k]=id;}
 const known:Record<string,number>={};
 for(const [k,v] of Object.entries(obj(r.known)??{})){const id=Number(k);if(Number.isSafeInteger(id)&&seen.has(id)&&typeof v==='number'&&Number.isFinite(v))known[k]=unit(v);}
 const speakers:LanguagesState['speakers']=[];
 for(const x of Array.isArray(r.speakers)?r.speakers:[]){if(speakers.length>=SPEAKER_CAP)break;const o=obj(x);const u=int(o?.unitId),l=int(o?.lang);if(o&&u!==undefined&&l!==undefined&&seen.has(l))speakers.push({unitId:u,lang:l,skill:unit(o.skill)});}
 const log:LanguagesState['log']=[];
 for(const x of Array.isArray(r.log)?r.log:[]){const o=obj(x);const l=int(o?.lang);if(o&&l!==undefined&&seen.has(l)&&typeof o.cause==='string')log.push({at:num(o.at),lang:l,cause:o.cause.slice(0,80),gain:num(o.gain)});}
 const nextId=Math.max(int(r.nextId)??0,...langs.map(g=>g.id+1));
 s.languages={version:1,byTeam,langs,known,speakers,log:log.slice(-LOG_CAP),nextId};
}
