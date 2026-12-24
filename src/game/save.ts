import {parseStoredSave,serializeStoredSave,isStoredSaveEnvelope,encodeStoredJson} from './storageCodec';
import { SAVE_KEY } from "./constants";
import { saveStorage } from "./saveStore";
import type { Game } from "./sim";
import type {SaveSlots} from "./autosaveProtocol";
import { encodeGame, openGame, validateGameSave, validateGameSnapshotForWriteRepairing } from "./persistence";
let autosaveGeneration=0;
export const currentSaveGeneration=()=>autosaveGeneration;
/** Explicit synchronous checkpoints supersede every older in-flight job. */
export function invalidateAutosaveWrites(){return ++autosaveGeneration;}
export type SaveStorage=Pick<Storage,'getItem'|'setItem'>;
export function readSaveSlots(storage:SaveStorage=saveStorage):SaveSlots{return{primary:storage.getItem(SAVE_KEY),backup:storage.getItem(SAVE_KEY+':bak'),protected:storage.getItem(SAVE_KEY+':protected')};}
export function matchingSaveSlots(a:SaveSlots,b:SaveSlots){return a.primary===b.primary&&a.backup===b.backup&&a.protected===b.protected;}
function quotaExceeded(error:unknown){return !!error&&typeof error==='object'&&'name'in error&&error.name==='QuotaExceededError';}
export type SaveCompaction={status:'unchanged'|'compacted'|'superseded'|'failed';changed:boolean};
/** Encoding-only quota recovery. Exact original text (including savedAt and
 * whitespace) is retained; unsupported/corrupt/opaque slots are never touched.
 * Web Storage has no cross-tab atomic CAS; every write rechecks all raw slots. */
export function compactLegacySaveSlots(storage:SaveStorage,expected:SaveSlots,generation:number):SaveCompaction{
 const candidates:{slot:keyof SaveSlots;key:string;encoded:string}[]=[];
 for(const [slot,key] of [['primary',SAVE_KEY],['backup',SAVE_KEY+':bak'],['protected',SAVE_KEY+':protected']] as const){const raw=expected[slot];if(!raw)continue;try{const parsed:unknown=JSON.parse(raw);if(isStoredSaveEnvelope(parsed))continue;validateGameSave(parsed);const encoded=encodeStoredJson(raw);if(encoded!==raw)candidates.push({slot,key,encoded});}catch{/* unknown data remains a held checkpoint */}}
 if(!candidates.length){try{if(currentSaveGeneration()!==generation||!matchingSaveSlots(expected,readSaveSlots(storage)))return{status:'superseded',changed:false};}catch{return{status:'failed',changed:false};}return{status:'unchanged',changed:false};}
 const ownExpected={...expected};let ownGeneration=generation,changed=false,invalidated=false;
 for(const candidate of candidates){
  try{if(currentSaveGeneration()!==ownGeneration||!matchingSaveSlots(ownExpected,readSaveSlots(storage)))return{status:'superseded',changed};
   if(!invalidated){ownGeneration=invalidateAutosaveWrites();invalidated=true;}
   if(currentSaveGeneration()!==ownGeneration||!matchingSaveSlots(ownExpected,readSaveSlots(storage)))return{status:'superseded',changed};
   storage.setItem(candidate.key,candidate.encoded);ownExpected[candidate.slot]=candidate.encoded;changed=true;
  }catch{return{status:'failed',changed};}
 }
 return{status:'compacted',changed};
}
/** A primary setItem is atomic. Optional copies remain best effort; browser
 * saveStorage does not provide a multi-key transaction or cross-tab CAS. */
export function commitPreparedAutosave(expected:SaveSlots,generation:number,serialized:string,previousPrimaryValid:boolean,storage:SaveStorage=saveStorage):'committed'|'superseded'|'failed'{
 try{const current=readSaveSlots(storage);if(!matchingSaveSlots(expected,current)||generation!==currentSaveGeneration())return'superseded';storage.setItem(SAVE_KEY,serialized);
  try{if(previousPrimaryValid&&expected.primary)storage.setItem(SAVE_KEY+':bak',expected.primary);}catch{/* primary is durable */}
  try{if(!expected.protected)storage.setItem(SAVE_KEY+':protected',previousPrimaryValid?expected.primary!:serialized);}catch{/* primary is durable */}
  return'committed';
 }catch(error){if(quotaExceeded(error)){const recovery=compactLegacySaveSlots(storage,expected,generation);if(recovery.changed||recovery.status==='superseded')return'superseded';}return'failed';}
}
function valid(raw: string | null,reconstruct=true,why?:string[],slot='') {
  if (!raw) return null;
  try {
    const d = parseStoredSave(raw);
    if(reconstruct)openGame(d);else validateGameSave(d);
    return d as ReturnType<typeof encodeGame>&{savedAt?:number};
  } catch (e) {
    if(why)why.push(`${slot}: ${(e instanceof Error?e.message:String(e)).slice(0,160)}`);
    return null;
  }
}
export const labSaveKey=(automatic=false)=>SAVE_KEY+(automatic?":test-lab:auto":":test-lab");
const TEST_SAVE_KEY=labSaveKey();

export function hasTestLabSave(storage: SaveStorage = saveStorage,automatic=false) {
  try { return storage.getItem(labSaveKey(automatic)) !== null; }
  catch { return false; }
}

export function saveTestLabGame(g: Game, storage: SaveStorage = saveStorage) {
  if (!g.testMode || !g.started || g.awaitingStart) return false;
  try {
    const data = serializeStoredSave({...encodeGame(g), testLabRevealMap: g.revealMap});
    storage.setItem(TEST_SAVE_KEY, data);
    return true;
  } catch { return false; }
}

export function loadTestLabGame(storage: SaveStorage = saveStorage) {
  const raw = storage.getItem(TEST_SAVE_KEY);
  if (!raw) throw new Error("There is no saved Test Lab run");
  const data = parseStoredSave(raw);
  const game = openGame(data);
  game.testMode = true;
  game.revealMap = (data as {testLabRevealMap?: boolean}).testLabRevealMap === true;
  // A paused restored lab displays the overlay immediately; saved fog stays real.
  game.updateVision(0);
  game.state.paused = true;
  return game;
}

export function saveGame(g: Game, deliberate=false, onInvalid?:(reason:string)=>void) {
  return saveGameAttempt(g,deliberate,true,onInvalid);
}
function saveGameAttempt(g:Game,deliberate:boolean,allowCompaction:boolean,onInvalid?:(reason:string)=>void):boolean {
  invalidateAutosaveWrites();
  if (g.testMode || !g.started || g.awaitingStart) return false;
  let expected:SaveSlots|undefined;const generation=currentSaveGeneration();
  try {
    expected=readSaveSlots();
    const old=expected.primary,previous=valid(old,false);
    // A stale tab/engine must not roll the active village backwards on autosave.
    if(!deliberate&&previous?.state.seed===g.state.seed&&previous.state.time>g.state.time)return true;
    const snapshot={...encodeGame(g),savedAt:Date.now()};
    try {validateGameSnapshotForWriteRepairing(snapshot);}
    catch(error) {
      onInvalid?.(error instanceof Error ? error.message : String(error));
      return false;
    }
    const data=serializeStoredSave(snapshot);
    // Primary is the essential write. Optional copies cannot block it at quota.
    saveStorage.setItem(SAVE_KEY,data);
    try {if(previous)saveStorage.setItem(SAVE_KEY+":bak",old!);} catch {/* primary is durable */}
    try {if(!saveStorage.getItem(SAVE_KEY+":protected"))saveStorage.setItem(SAVE_KEY+":protected",previous?old!:data);} catch {/* primary is durable */}
    return true;
  } catch(error) {if(allowCompaction&&expected&&quotaExceeded(error)){const result=compactLegacySaveSlots(saveStorage,expected,generation);if(result.changed&&result.status!=='superseded')return saveGameAttempt(g,deliberate,false,onInvalid);}return false;}
}
type VillageSnapshot=ReturnType<typeof encodeGame>&{savedAt?:number};
function chooseVillage(why?:string[]){
 let best:{raw:VillageSnapshot;game:Game}|null=null;
 const seen=new Set<string>();
 const stamp=(v:VillageSnapshot)=>typeof v.savedAt==='number'&&Number.isFinite(v.savedAt)?v.savedAt:0;
 for(const [key,slot] of [[SAVE_KEY,'primary'],[SAVE_KEY+':bak','backup'],[SAVE_KEY+':protected','protected']]){
  try{
   const text=saveStorage.getItem(key);
   if(!text||seen.has(text))continue;
   seen.add(text);
   const raw=parseStoredSave(text) as VillageSnapshot;
   // Only a fully reconstructed village can anchor the seed. Metadata may
   // rule out an older copy but can never authorize loading a candidate.
   if(best){
    const current:VillageSnapshot=best.raw;
    if(raw?.state?.seed!==current.state.seed)continue;
    const newer=stamp(raw)||stamp(current)?stamp(raw)>stamp(current):raw.state.time>current.state.time;
    if(!newer)continue;
   }
   const game=openGame(raw);
   best={raw,game};
  }catch(e){why?.push(slot+': '+(e instanceof Error?e.message:String(e)).slice(0,160));}
 }
 return best;
}
export function loadBootVillage(why?:string[]){return chooseVillage(why)?.game??null;}
export function loadRaw(protectedOnly=false,why?:string[]) {
 if(!protectedOnly)return chooseVillage(why)?.raw??null;
 try{return valid(saveStorage.getItem(SAVE_KEY+':protected'),true,why,'protected');}
 catch{return null;}
}
/** Total characters held in the three active slots (boot size guard). */
export function saveSlotChars(){let n=0;for(const k of [SAVE_KEY,SAVE_KEY+":bak",SAVE_KEY+":protected"]){try{n+=saveStorage.getItem(k)?.length??0;}catch{/* unreadable slot counts as 0 */}}return n;}
export function hasSave() {
  // Presence is deliberately separate from compatibility. Engine.begin uses
  // this guard to refuse a fresh world when an existing village cannot load.
  // Damaged JSON and older/newer schemas must remain held for recovery too.
  return [SAVE_KEY, SAVE_KEY + ":bak", SAVE_KEY + ":protected"].some((k) => {
    try {
      return saveStorage.getItem(k) !== null;
    } catch {
      return false;
    }
  });
}

/** Explicit durable checkpoint; autosaves never replace this slot. */
export function protectGame(g: Game) {return protectGameAttempt(g,true);}
function protectGameAttempt(g:Game,allowCompaction:boolean):boolean {
  invalidateAutosaveWrites();
  if (g.testMode || !g.started || g.awaitingStart) return false;
  let expected:SaveSlots|undefined;const generation=currentSaveGeneration();
  try {expected=readSaveSlots();saveStorage.setItem(SAVE_KEY+":protected",serializeStoredSave({...encodeGame(g),savedAt:Date.now()}));return true;}
  catch(error){if(allowCompaction&&expected&&quotaExceeded(error)){const result=compactLegacySaveSlots(saveStorage,expected,generation);if(result.changed&&result.status!=='superseded')return protectGameAttempt(g,false);}return false;}
}
export function exportGame(g: Game) {
  const blob=new Blob([JSON.stringify(encodeGame(g))],{type:"application/json"});
  const url=URL.createObjectURL(blob), a=document.createElement("a");
  a.href=url;a.download=`hearthwild-village-${g.state.seed}-${Math.floor(g.state.time)}.json`;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
