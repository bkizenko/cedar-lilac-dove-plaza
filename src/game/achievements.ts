/** Achievements ledger: what each society has done, kept in the save. Optional `state.achievements` exists only in worlds made with the
 * new-game option achievementsVersion 1 (every New game, in FULL_HEARTHWILD_FLAGS); absent = the earlier world, bit-identical, and the
 * player's panel falls back to deriving from live state (achievementFacts.ts). Every living society is reviewed by the same table (rule 1).
 * The review reads only; it never touches the RNG, and it writes one number per newly earned key. Leaf of the load order: type imports only
 * from sim, so extensions can register it. */
import {registerTickHook,registerStateSanitizer} from './extensions';
import {ACHIEVEMENT_FACTS,achievementFact,achievementsFor} from './achievementFacts';
import type {Game} from './sim';
export type AchievementsState={version:1;nextReview:number;/** team id -> key -> game time earned */teams:Record<string,Record<string,number>>;/** team id -> since when nobody has gone hungry */fed?:Record<string,number>};
export const ACHIEVEMENT_RULES={reviewSeconds:5,/** hunger that counts as missed meals, as civic life has it */hungry:45} as const;
export const emptyAchievementsState=():AchievementsState=>({version:1,nextReview:0,teams:{}});
export function ensureAchievementsState(s:{achievements?:AchievementsState}):AchievementsState{s.achievements??=emptyAchievementsState();return s.achievements;}
/** Review every living society once; returns the keys newly recorded for the player (for tests and the chronicle). */
export function reviewAchievements(g:Game):string[]{
 const a=g.state.achievements;if(!a)return[];
 const fresh:string[]=[],fed=(a.fed??={}),hungry=new Set<number>();
 for(const u of g.state.units)if(u.hp>0&&!u.prisoner&&(u.hunger??0)>=ACHIEVEMENT_RULES.hungry)hungry.add(u.team);
 for(const t of g.state.tribes){
  if(!t||t.id===3||t.alive===false)continue;
  const row=(a.teams[String(t.id)]??={});if(hungry.has(t.id)||fed[t.id]===undefined)fed[t.id]=g.state.time;
  for(const key of achievementsFor(g,t.id)){
   if(row[key]!==undefined)continue;
   row[key]=g.state.time;
   if(t.id===0){fresh.push(key);const f=achievementFact(key);if(f){const h=(g.state.lifeHistory??=[]);h.push({team:0,text:`[Deed] ${f.title}: ${f.text}`,time:g.state.time});if(h.length>256)h.shift();}}
  }
 }
 return fresh;
}
registerTickHook('achievements:review',g=>{const a=g.state.achievements;if(!a||g.state.time<a.nextReview)return;a.nextReview=g.state.time+ACHIEVEMENT_RULES.reviewSeconds;reviewAchievements(g);});
const known=new Set<string>(ACHIEVEMENT_FACTS.map(f=>f.key));
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const fedIn=(raw:object)=>{const f=(raw as {fed?:unknown}).fed;if(!f||typeof f!=='object'||Array.isArray(f))return undefined;const o:Record<string,number>={};for(const [k,v] of Object.entries(f))if(/^\d{1,4}$/.test(k)&&fin(v))o[k]=v;return o;};
/** Repairs or drops a decoded record in place; never rejects a save. Unknown keys (an older or newer build) are dropped. */
export function sanitizeAchievementsState(s:{achievements?:unknown}){
 const raw=s.achievements;if(raw===undefined)return;
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||(raw as {version?:unknown}).version!==1){delete s.achievements;return;}
 const teams:Record<string,Record<string,number>>={},src=(raw as {teams?:unknown}).teams;
 if(src&&typeof src==='object'&&!Array.isArray(src))for(const [k,v] of Object.entries(src as Record<string,unknown>)){
  if(!/^\d{1,4}$/.test(k)||!v||typeof v!=='object'||Array.isArray(v))continue;
  const row:Record<string,number>={};for(const [key,at] of Object.entries(v as Record<string,unknown>))if(known.has(key)&&fin(at))row[key]=at;
  teams[k]=row;
 }
 s.achievements={version:1,nextReview:fin((raw as {nextReview?:unknown}).nextReview)?(raw as {nextReview:number}).nextReview:0,teams,...(fedIn(raw)?{fed:fedIn(raw)}:{})};
}
registerStateSanitizer('achievements:schema',s=>sanitizeAchievementsState(s as {achievements?:unknown}));
