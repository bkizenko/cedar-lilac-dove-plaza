import {ACHIEVEMENT_FACTS,achievementFact,type AchievementKey} from '../game/achievementFacts';
/** Persisted set of already-announced achievements. Lives in localStorage, never in the save (SAVE_VERSION is untouched). */
export const ACHIEVEMENT_STORAGE_KEY='hearthwild:achievements:v1';
type Store=Pick<Storage,'getItem'|'setItem'>;
const known=new Set<string>(ACHIEVEMENT_FACTS.map(a=>a.key));
export function loadUnlocked(store?:Store|null):Set<AchievementKey>{
 try{const raw=store?.getItem(ACHIEVEMENT_STORAGE_KEY);const v=raw?JSON.parse(raw):[];return new Set((Array.isArray(v)?v:[]).filter((k):k is AchievementKey=>typeof k==='string'&&known.has(k)));}catch{return new Set();}
}
export function saveUnlocked(set:ReadonlySet<AchievementKey>,store?:Store|null){try{store?.setItem(ACHIEVEMENT_STORAGE_KEY,JSON.stringify([...set].sort()));}catch{/* private mode or full: worst case a toast repeats next session */}}
/** Returns the keys in `derived` not yet recorded, and records them. Idempotent: a second call with the same input returns []. */
export function takeNewUnlocks(derived:readonly AchievementKey[],store?:Store|null):AchievementKey[]{
 const have=loadUnlocked(store),fresh=derived.filter((k,i)=>known.has(k)&&!have.has(k)&&derived.indexOf(k)===i);
 if(!fresh.length)return[];
 for(const k of fresh)have.add(k);saveUnlocked(have,store);return fresh;
}
export function apiNameOf(key:AchievementKey):string|undefined{return ACHIEVEMENT_FACTS.find(a=>a.key===key)?.apiName;}
export function titleOf(key:AchievementKey):string|undefined{return ACHIEVEMENT_FACTS.find(a=>a.key===key)?.title;}
export function isShame(key:AchievementKey):boolean{return achievementFact(key)?.kind==='shame';}
