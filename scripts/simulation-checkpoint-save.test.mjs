import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {SimulationCheckpointSaver} from '../src/game/simulationCheckpointSave.ts';
import {serializeStoredSave,parseStoredSave} from '../src/game/storageCodec.ts';
import {SAVE_KEY} from '../src/game/constants.ts';
import {invalidateAutosaveWrites} from '../src/game/save.ts';
let fixture;const data=()=>fixture??=nativeDairyVillage().save;
function storage(initial={}){const map=new Map(Object.entries(initial));return{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),map};}
function response({epoch=1,time,lab=false,stamp=1000}={}){const raw=structuredClone(data());raw.savedAt=stamp;if(time!==undefined)raw.state.time=time;if(lab)raw.testLabRevealMap=true;return{source:'worker',sessionEpoch:epoch,serialized:serializeStoredSave(raw),context:{started:true,awaitingStart:false,testMode:lab,revealMap:lab},clock:{tick:0,time:raw.state.time,paused:true,speed:1,stateRevision:0,appliedSequence:0},rng:{mode:'legacy-worker-random',replayable:false,persisted:false}};}
const authority=(checkpoint,currentEpoch=()=>1,allowed=()=>true)=>({checkpoint,currentEpoch,allowed});
test('owner checkpoint is saved losslessly and rotates real prior primary, never protected copy',async()=>{const prior=response({stamp:1}).serialized,s=storage({[SAVE_KEY]:prior,[SAVE_KEY+':protected']:'held protected'}),r=response({stamp:2});const result=await new SimulationCheckpointSaver(authority(async()=>r),s).save();assert.equal(result.status,'committed');assert.equal(s.getItem(SAVE_KEY),r.serialized);assert.equal(s.getItem(SAVE_KEY+':bak'),prior);assert.equal(s.getItem(SAVE_KEY+':protected'),'held protected');assert.equal(parseStoredSave(s.getItem(SAVE_KEY)).savedAt,2);});
test('changed session discards a late owner reply without touching any slot',async()=>{let epoch=1,release;const s=storage({[SAVE_KEY]:'original'}),before=[...s.map],save=new SimulationCheckpointSaver(authority(()=>new Promise(r=>release=r),()=>epoch),s).save();epoch++;release(response());assert.equal((await save).status,'superseded');assert.deepEqual([...s.map],before);});
test('later explicit save generation wins over a pending checkpoint',async()=>{let release;const s=storage({[SAVE_KEY]:'original'}),save=new SimulationCheckpointSaver(authority(()=>new Promise(r=>release=r)),s).save();invalidateAutosaveWrites();release(response());assert.equal((await save).status,'superseded');assert.equal(s.getItem(SAVE_KEY),'original');});
test('another tab changing any durable slot prevents stale checkpoint commit',async()=>{let release;const s=storage(),save=new SimulationCheckpointSaver(authority(()=>new Promise(r=>release=r)),s).save();s.setItem(SAVE_KEY+':protected','other tab');release(response());assert.equal((await save).status,'superseded');assert.equal(s.getItem(SAVE_KEY),null);});
test('Test Lab writes only its own slot and may not replace the campaign',async()=>{const s=storage({[SAVE_KEY]:'campaign'}),r=response({lab:true}),saver=new SimulationCheckpointSaver(authority(async()=>r),s);assert.equal((await saver.save()).status,'failed');assert.equal((await saver.save('test-lab')).status,'committed');assert.equal(s.getItem(SAVE_KEY),'campaign');assert.equal(s.getItem(SAVE_KEY+':test-lab'),r.serialized);});
test('ordinary autosave cannot roll back later same-world state',async()=>{const old=response({time:data().state.time+10}).serialized,s=storage({[SAVE_KEY]:old});assert.equal((await new SimulationCheckpointSaver(authority(async()=>response()),s).save('village',false)).status,'superseded');assert.equal(s.getItem(SAVE_KEY),old);});
test('malformed, mismatched-clock and unstamped checkpoints are refused',async()=>{for(const variant of ['malformed','clock','timestamp']){const s=storage({[SAVE_KEY]:'held'}),r=response();if(variant==='malformed')r.serialized='{}';if(variant==='clock')r.clock.time++;if(variant==='timestamp'){const raw=parseStoredSave(r.serialized);delete raw.savedAt;r.serialized=serializeStoredSave(raw);}assert.equal((await new SimulationCheckpointSaver(authority(async()=>r),s).save()).status,'failed');assert.equal(s.getItem(SAVE_KEY),'held');}});
test('quota failure preserves primary and protected slot',async()=>{const s=storage({[SAVE_KEY]:'held',[SAVE_KEY+':protected']:'protected'});s.setItem=()=>{const e=new Error('full');e.name='QuotaExceededError';throw e;};assert.equal((await new SimulationCheckpointSaver(authority(async()=>response()),s).save()).status,'failed');assert.equal(s.getItem(SAVE_KEY),'held');assert.equal(s.getItem(SAVE_KEY+':protected'),'protected');});
test('export prepares real checkpoint without mutating durable slots',async()=>{const s=storage({[SAVE_KEY]:'held'}),r=response(),result=await new SimulationCheckpointSaver(authority(async()=>r),s).save('export');assert.equal(result.status,'committed');assert.equal(result.checkpoint.serialized,r.serialized);assert.deepEqual([...s.map],[[SAVE_KEY,'held']]);});

test('export remains available when browser storage cannot be read or written',async()=>{const unavailable={getItem(){throw Error('storage unavailable');},setItem(){throw Error('storage unavailable');}},r=response();const result=await new SimulationCheckpointSaver(authority(async()=>r),unavailable).save('export');assert.equal(result.status,'committed');assert.equal(result.checkpoint.serialized,r.serialized);});
test('overlapping manual requests only commit the latest generation',async()=>{const replies=[],s=storage(),saver=new SimulationCheckpointSaver(authority(()=>new Promise(r=>replies.push(r))),s),a=saver.save(),b=saver.save();const latest=response({stamp:2000});replies[1](latest);assert.equal((await b).status,'committed');replies[0](response({stamp:1000}));assert.equal((await a).status,'superseded');assert.equal(s.getItem(SAVE_KEY),latest.serialized);});

test('checkpoint save repairs a stale optional record like autosave and writes the repaired bytes; core corruption still fails',async()=>{
 const mk=()=>{const raw=structuredClone(data());raw.savedAt=1000;return raw;};
 const raw=mk();const u=raw.state.units.find(x=>x.team===0);u.seaExplorationId=99999;
 const r=response();r.serialized=serializeStoredSave(raw);
 const s=storage();const w=console.warn;console.warn=()=>{};let result;try{result=await new SimulationCheckpointSaver(authority(async()=>r),s).save();}finally{console.warn=w;}
 assert.equal(result.status,'committed');
 const written=parseStoredSave(s.getItem(SAVE_KEY));assert.equal(written.state.units.find(x=>x.id===u.id).seaExplorationId,undefined);assert.equal(result.checkpoint.serialized,s.getItem(SAVE_KEY));
 const bad=mk();bad.state.units='nonsense';const rb=response();rb.serialized=serializeStoredSave(bad);const s2=storage({[SAVE_KEY]:'held'});
 console.warn=()=>{};try{assert.equal((await new SimulationCheckpointSaver(authority(async()=>rb),s2).save()).status,'failed');}finally{console.warn=w;}
 assert.equal(s2.getItem(SAVE_KEY),'held');
});
test('exiting a test run preserves both the manual run and campaign',async()=>{
 const s=storage({[SAVE_KEY]:'campaign',[SAVE_KEY+':test-lab']:'manual'});
 const r=response({lab:true}),saver=new SimulationCheckpointSaver(authority(async()=>r),s);
 assert.equal((await saver.save('test-lab',false)).status,'committed');
 assert.equal(s.getItem(SAVE_KEY+':test-lab:auto'),r.serialized);
 assert.equal(s.getItem(SAVE_KEY+':test-lab'),'manual');
 assert.equal(s.getItem(SAVE_KEY),'campaign');
});
