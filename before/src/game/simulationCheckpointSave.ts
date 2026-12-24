import {macrotask} from './runSliced';
import {SAVE_KEY} from './constants';
import {saveStorage} from './saveStore';
import {parseStoredSave,serializeStoredSave,SAVE_CODEC_RULES} from './storageCodec';
import {decodeGame,validateGameSave,validateGameSnapshotForWrite,validateGameSnapshotForWriteRepairing} from './persistence';
import {labSaveKey,commitPreparedAutosave,currentSaveGeneration,invalidateAutosaveWrites,matchingSaveSlots,readSaveSlots,type SaveStorage} from './save';
import type {AuthoritativeCheckpoint,CheckpointAuthority} from './simulationCheckpoint';

export type CheckpointSaveResult={status:'committed'|'superseded'|'failed';reason:string;checkpoint?:AuthoritativeCheckpoint};
export type CheckpointSaveDestination='village'|'protected'|'test-lab'|'export';
/** Save only a completed owner barrier, never serialize the renderer projection.
 * Each operation captures session, write generation and original durable slots
 * before awaiting the owner. Later sessions/manual saves/other tabs win. */
export class SimulationCheckpointSaver{
 private authority:CheckpointAuthority;private storage:SaveStorage;
 constructor(authority:CheckpointAuthority,storage:SaveStorage=saveStorage){this.authority=authority;this.storage=storage;}
 async save(destination:CheckpointSaveDestination='village',deliberate=true,verifyRestore=false):Promise<CheckpointSaveResult>{
  const no=(status:'superseded'|'failed',reason:string):CheckpointSaveResult=>({status,reason});
  if(!this.authority.allowed())return no('superseded','No active authoritative village');
  // Exports are read-only: retain session/staleness checks without cancelling
  // an already pending durable checkpoint or another independent export.
  const labSlot=labSaveKey(!deliberate);
  const epoch=this.authority.currentEpoch(),generation=destination==='export'?currentSaveGeneration():invalidateAutosaveWrites();
  let expected:ReturnType<typeof readSaveSlots>={primary:null,backup:null,protected:null},labBefore:string|null=null;
  try{if(destination!=='export'){expected=readSaveSlots(this.storage);labBefore=this.storage.getItem(labSlot);}}catch{return no('failed','Village storage is unavailable');}
  const current=()=>this.authority.allowed()&&this.authority.currentEpoch()===epoch&&currentSaveGeneration()===generation;
  try{
   let checkpoint=await this.authority.checkpoint();
   if(!current()||checkpoint.sessionEpoch!==epoch)return no('superseded','Village changed before checkpoint completed');
   if(typeof checkpoint.serialized!=='string'||checkpoint.serialized.length>SAVE_CODEC_RULES.maximumDecodedBytes*2)return no('failed','Invalid checkpoint size');
   // A paused owner's checkpoint is pure data now: give the page a turn between the long parse and the long validation.
   const parsed=parseStoredSave(checkpoint.serialized);if(checkpoint.clock.paused)await macrotask();if(!current())return no('superseded','Village changed before checkpoint completed');
   // Same bounded last-resort repair as autosave (SAVE3): optional records a subsystem validator refuses are dropped from this parsed copy only; core corruption still throws.
   // A repaired snapshot must be re-serialized so the bytes written are the validated ones.
   const repairs=verifyRestore?(validateGameSnapshotForWrite(parsed),[]):validateGameSnapshotForWriteRepairing(parsed);
   if(repairs.length)checkpoint={...checkpoint,serialized:serializeStoredSave(parsed)};
   const raw=parsed as {savedAt?:number;state:{time:number;seed:number}};
   const context=checkpoint.context;
   if(!context.started||context.awaitingStart)return no('failed','The village has not started');
   if(context.testMode&&destination!=='test-lab'&&destination!=='export')return no('failed','Test Lab checkpoints cannot replace village saves');
   if(!context.testMode&&destination==='test-lab')return no('failed','Only Test Lab checkpoints use the lab slot');
   if(typeof raw.savedAt!=='number'||!Number.isFinite(raw.savedAt)||raw.savedAt<0)return no('failed','Owner checkpoint must include its save timestamp');
   if(raw.state.time!==checkpoint.clock.time)return no('failed','Checkpoint clock does not match authoritative state');
   if(verifyRestore){
    // Regenerate a separate game from the exact bytes that will be written.
    // An update is not a recovery opportunity: refuse if an identity, clock,
    // or named actor/site would be lost. The current owner stays untouched.
    const copy=decodeGame(parseStoredSave(checkpoint.serialized));
    const state=parsed as {state:{units:{id:number;team:number}[];buildings:{id:number;team:number}[]}};
    const matches=(a:readonly {id:number;team:number}[],b:readonly {id:number;team:number}[])=>a.length===b.length&&a.every((u,i)=>u.id===b[i].id&&u.team===b[i].team);
    if(copy.state.seed!==raw.state.seed||copy.state.time!==raw.state.time||
      !matches(state.state.units,copy.state.units)||!matches(state.state.buildings,copy.state.buildings))return no('failed','Independent village restore did not match the checkpoint');
    await macrotask();
   }
   // Validation can be expensive; recheck after it before every durable write.
   if(!current()||destination!=='export'&&(!matchingSaveSlots(expected,readSaveSlots(this.storage))||this.storage.getItem(labSlot)!==labBefore))return no('superseded','A newer durable checkpoint exists');
   if(destination==='export')return{status:'committed',reason:'Authoritative export prepared',checkpoint};
   if(destination==='test-lab'){
    this.storage.setItem(labSlot,checkpoint.serialized);
    return{status:'committed',reason:'Test Lab checkpoint saved',checkpoint};
   }
   if(destination==='protected'){
    this.storage.setItem(SAVE_KEY+':protected',checkpoint.serialized);
    return{status:'committed',reason:'Protected checkpoint saved',checkpoint};
   }
   let previousPrimaryValid=false;
   if(expected.primary)try{const parsedOld=parseStoredSave(expected.primary);validateGameSave(parsedOld);const old=parsedOld as {state:{seed:number;time:number}};previousPrimaryValid=true;
    if(!deliberate&&old.state.seed===raw.state.seed&&old.state.time>raw.state.time)return no('superseded','A later village state is already saved');
   }catch{/* Preserve opaque/corrupt held copies; never rotate them as valid. */}
   if(!current())return no('superseded','Checkpoint superseded during validation');
   const status=commitPreparedAutosave(expected,generation,checkpoint.serialized,previousPrimaryValid,this.storage);
   return{status,reason:status==='committed'?'Authoritative village saved':status==='superseded'?'A newer checkpoint won':'Storage could not accept the village',...(status==='committed'?{checkpoint}:{})};
  }catch(error){return no(current()?'failed':'superseded',error instanceof Error?error.message:'Checkpoint failed');}
 }
}
