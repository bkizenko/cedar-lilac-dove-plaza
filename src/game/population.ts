/** Wild populations (populationVersion 1, every New game). One ledger per world, shared by every society's hunting.
 *
 * Before: a dead wild animal was revived near any living herd mate within 120 m every minute (a free respawn), so a species could be
 * hunted all day and never run out. Now each species has a founding stock (counted once, at the first step) and regrows only from what
 * is left:
 * - births follow logistic growth, n x rate x (1 - n / founding stock), in spring and summer only;
 * - below a viable number (a small fraction of the founding stock, never under two) there are no births at all: a remnant cannot recover;
 * - when the last wild animal of a species dies the species is extinct: it is recorded in `state.fauna.extinct`, written to the
 *   village chronicle (News) and never returns. Pens keep the domestic descendants (a wild boar line survives as pigs).
 * Nobody is special: the player's hunters, rival and civ workers, raiders, expedition foragers, snares and wolves all take animals from
 * the same list, so the same rule bites everyone. Absent `state.fauna` = the earlier free respawn (old saves, seeded classic tests).
 * Deterministic: no Math.random. Leaf module (types and the extension registry only). */
import {registerTickHook,registerStateSanitizer} from './extensions';
import {yearSecondsOf} from './calendarPacing';
import {FAUNA_IDS} from './fauna';
import type {Game} from './sim';
import type {GameState} from './types';

export const FAUNA_RULES={
 /** every huntable wild species; birds are scenery and not counted */
 tracked:['deer','boar','goat','sheep','horse','cattle','donkey','camel','ox','wolf',...FAUNA_IDS] as const, // FAUNA1 megafauna share the ledger
 viableShare:.08,minViable:2,
 /** intrinsic growth per game year while below the founding stock */
 growthPerYear:2,
 /** unspent births never pile up past this */
 maxPendingBirths:2,
 maxLog:64,
} as const;
export type FaunaState={version:1;/** founding stock per species, counted at the first step */founders:Record<string,number>;/** fractional births owed (spring and summer only) */growth:Record<string,number>;
 /** species with no wild animal left: when, and which society took the last one (absent for wolves, starvation or an unknown cause) */extinct:Record<string,{at:number;by?:number}>;
 /** the society that most recently took an animal of each species */lastLoss:Record<string,{team:number;at:number}>;/** species already warned about */dwindling:Record<string,true>;last:number};
export const emptyFaunaState=():FaunaState=>({version:1,founders:{},growth:{},extinct:{},lastLoss:{},dwindling:{},last:0});
export function ensureFaunaState(s:{fauna?:FaunaState}):FaunaState{s.fauna??=emptyFaunaState();return s.fauna;}
export const faunaOn=(g:{state:{fauna?:FaunaState}})=>!!g.state.fauna;
const tracked=(sp:string)=>(FAUNA_RULES.tracked as readonly string[]).includes(sp);
/** Living wild animals of a species (not pen stock, not carcasses). */
export function wildStock(g:Game,species:string):number{let n=0;for(const c of g.state.wildlife)if(c.hp>0&&c.species===species)n++;return n;}
/** The number below which a species cannot recover. */
export function viableStock(f:FaunaState,species:string):number{const k=f.founders[species]??0;return Math.min(k,Math.max(FAUNA_RULES.minViable,Math.ceil(k*FAUNA_RULES.viableShare)));}
export type FaunaStatus='thriving'|'scarce'|'dwindling'|'extinct'|'unknown';
export function faunaStatus(g:Game,species:string):FaunaStatus{
 const f=g.state.fauna;if(!f||!tracked(species))return 'unknown';
 if(f.extinct[species])return 'extinct';const k=f.founders[species];if(!k)return 'unknown';
 const n=wildStock(g,species);return n<viableStock(f,species)?'dwindling':n<k/2?'scarce':'thriving';
}
const phaseOf=(g:Game)=>{const Y=yearSecondsOf(g.state);return Math.floor((g.state.time%Y)/(Y/4));};
/** Record that a society took (or lost) a wild animal. Cause only; the count is read from the list itself. */
export function noteWildlifeLoss(g:Game,species:string,team?:number){
 const f=g.state.fauna;if(!f||team===undefined||!tracked(species))return;f.lastLoss[species]={team,at:g.state.time};
}
function chronicle(g:Game,text:string){
 const h=(g.state.lifeHistory??=[]);h.push({team:0,text,time:g.state.time});if(h.length>256)h.shift();g.banner(text,6);
}
const plural=(sp:string)=>sp==='wolf'?'wolves':sp==='ox'?'oxen':sp==='sheep'||sp==='deer'?sp:`${sp}s`;
const nameOf=(sp:string)=>`wild ${plural(sp)}`;
const livestockOf=(g:Game,sp:string)=>(g.state.livestock??[]).some(a=>a.hp>0&&(a.species===sp||sp==='boar'&&a.species==='pig'));
/** Birth budget per species, extinction and the early warning. One pass per step; cheap (counts only). */
export function tickFauna(g:Game,dt:number){
 const f=g.state.fauna;if(!f||!(dt>0))return;
 const counts=new Map<string,number>();for(const c of g.state.wildlife)if(c.hp>0&&tracked(c.species))counts.set(c.species,(counts.get(c.species)||0)+1);
 if(!f.last&&!Object.keys(f.founders).length){for(const [sp,n] of counts)f.founders[sp]=n;f.last=g.state.time||1e-6;return;}
 f.last=g.state.time;
 const warm=phaseOf(g)<=1,rate=FAUNA_RULES.growthPerYear/yearSecondsOf(g.state);
 for(const sp of FAUNA_RULES.tracked){
  const k=f.founders[sp];if(!k||f.extinct[sp])continue;
  const n=counts.get(sp)||0,viable=viableStock(f,sp);
  if(n===0){
   const by=f.lastLoss[sp]&&g.state.time-f.lastLoss[sp].at<120?f.lastLoss[sp].team:undefined;
   f.extinct[sp]=by===undefined?{at:g.state.time}:{at:g.state.time,by};delete f.growth[sp];delete f.dwindling[sp];
   const who=by===undefined?'':by===0?' Your people took the last.':` ${g.tribe(by)?.name??'A neighbour'} took the last.`;
   chronicle(g,`The ${nameOf(sp)} are extinct in this land.${who}${livestockOf(g,sp)?' Only penned herds remain.':' None will be found again.'}`);
   continue;
  }
  if(n<viable){
   if(!f.dwindling[sp]&&n<k){f.dwindling[sp]=true;chronicle(g,`The ${nameOf(sp)} are dwindling: too few remain to recover.`);}
   continue;
  }
  if(f.dwindling[sp])delete f.dwindling[sp];
  if(warm&&n<k)f.growth[sp]=Math.min(FAUNA_RULES.maxPendingBirths,(f.growth[sp]||0)+rate*dt*n*(1-n/k));
 }
}
/** May a dead wild animal of this species be revived as a birth now? (Does not spend the birth.) Without a ledger the old free respawn applies. */
export function faunaAllowsBirth(g:Game,species:string):boolean{
 const f=g.state.fauna;if(!f||!tracked(species))return true;
 if(f.extinct[species]||!f.founders[species])return false;
 return (f.growth[species]||0)>=1&&wildStock(g,species)>=viableStock(f,species);
}
/** Spend one birth after a revival succeeded. */
export function faunaBirthSpent(g:Game,species:string){const f=g.state.fauna;if(f&&tracked(species))f.growth[species]=Math.max(0,(f.growth[species]||0)-1);}
/** Own-world read for the UI and tests. */
export function faunaReport(g:Game){
 const f=g.state.fauna;if(!f)return null;
 return {species:FAUNA_RULES.tracked.filter(sp=>f.founders[sp]).map(sp=>({species:sp,founders:f.founders[sp],wild:wildStock(g,sp),viable:viableStock(f,sp),status:faunaStatus(g,sp),extinctAt:f.extinct[sp]?.at,by:f.extinct[sp]?.by})),extinct:Object.keys(f.extinct)};
}
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e9;
const isTracked=(k:string)=>tracked(k);
/** Repairs or drops a decoded record in place; never rejects a save. */
export function sanitizeFaunaState(s:{fauna?:unknown}){
 const raw=s.fauna;if(raw===undefined)return;
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||(raw as {version?:unknown}).version!==1){delete s.fauna;return;}
 const r=raw as Record<string,unknown>,out=emptyFaunaState();
 const rec=(v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.entries(v as Record<string,unknown>).filter(([k])=>isTracked(k)):[];
 for(const [k,v] of rec(r.founders))if(fin(v)&&Number.isInteger(v)&&v>=1&&v<=100000)out.founders[k]=v;
 for(const [k,v] of rec(r.growth))if(fin(v)&&v<=FAUNA_RULES.maxPendingBirths)out.growth[k]=v;
 for(const [k,v] of rec(r.extinct)){const e=v as {at?:unknown;by?:unknown};if(e&&fin(e.at))out.extinct[k]=e.by===undefined||(typeof e.by==='number'&&Number.isInteger(e.by)&&e.by>=0&&e.by<=64)?{at:e.at,...(e.by===undefined?{}:{by:e.by as number})}:{at:e.at};}
 for(const [k,v] of rec(r.lastLoss)){const e=v as {team?:unknown;at?:unknown};if(e&&fin(e.at)&&typeof e.team==='number'&&Number.isInteger(e.team)&&e.team>=0&&e.team<=64)out.lastLoss[k]={team:e.team,at:e.at};}
 for(const [k,v] of rec(r.dwindling))if(v===true)out.dwindling[k]=true;
 out.last=fin(r.last)?r.last:0;
 (s as {fauna?:FaunaState}).fauna=out;
}
registerTickHook('population:wild',(g,dt)=>{if(g.state.fauna)tickFauna(g,dt);});
registerStateSanitizer('population:schema',s=>sanitizeFaunaState(s as {fauna?:unknown}));
void (null as unknown as GameState);
