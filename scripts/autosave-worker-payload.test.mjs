import {workerResponse} from './helpers/worker-response.mjs';
import {SAVE_KEY} from '../src/game/constants.ts';
import {commitPreparedAutosave,currentSaveGeneration,readSaveSlots} from '../src/game/save.ts';
import {parseStoredSave,unpackStoredJson} from '../src/game/storageCodec.ts';
import test from 'node:test';import assert from 'node:assert/strict';import {Worker} from 'node:worker_threads';import {Game} from '../src/game/sim.ts';import {encodeGame,validateGameSave} from '../src/game/persistence.ts';import {prepareAutosave,preflightAutosave} from '../src/game/autosavePayload.ts';
const g=new Game();g.reset(42,10);g.enterIsland();const raw=encodeGame(g),blank={primary:null,backup:null,protected:null};
function at(time){const copy=structuredClone(raw);copy.state.time=time;return copy;}
test('strict Worker preparation preserves snapshot bytes, primary/backup classification and zero validation randomness',()=>{const snapshot={...at(10),savedAt:1000},before=JSON.stringify(snapshot),original=Math.random;let draws=0;Math.random=()=>{draws++;throw Error('validation randomness');};try{const r=prepareAutosave({id:1,snapshot,expected:{primary:'corrupt',backup:JSON.stringify(at(5)),protected:JSON.stringify(at(20))}});assert.equal(r.status,'ready');assert.equal(unpackStoredJson(r.serialized),before);assert.equal(r.previousPrimaryValid,false);assert.equal(r.validCandidates,2);assert.equal(draws,0);assert.equal(JSON.stringify(snapshot),before);validateGameSave(parseStoredSave(r.serialized));}finally{Math.random=original;}});
test('newer primary skips stale autosave while deliberately older restores are not blocked by their protected checkpoint',()=>{const snapshot=at(10),newer=JSON.stringify(at(20));assert.equal(prepareAutosave({id:2,snapshot,expected:{...blank,primary:newer}}).status,'stale');assert.equal(prepareAutosave({id:3,snapshot,expected:{...blank,primary:JSON.stringify(at(10)),protected:newer}}).status,'ready');});
test('strict invalid current snapshots never produce bytes to commit',()=>{for(const mutate of[s=>s.state.speed=NaN,s=>delete s.state.raidT,s=>s.state.units.push(structuredClone(s.state.units[0]))]){const snapshot=at(10);mutate(snapshot);const r=prepareAutosave({id:4,snapshot,expected:blank});assert.equal(r.status,'invalid');assert.equal(r.serialized,undefined);}});
test('actual off-main-thread module processes its immutable clone without DOM, terrain reconstruction or random draws',{timeout:65000},async()=>{const worker=new Worker(new URL('./fixtures/autosave-worker-adapter.mjs',import.meta.url),{execArgv:['--import',new URL('./game-loader.mjs',import.meta.url).pathname]});try{assert.notEqual(worker.threadId,0);const snapshot=at(10),food=snapshot.state.tribes[0].food;assert.equal((await workerResponse(worker,{id:8,phase:'preflight',seed:snapshot.state.seed,time:snapshot.state.time,expected:blank},{label:'Autosave preflight'})).status,'preflight');const pending=workerResponse(worker,{id:8,phase:'serialize',snapshot},{label:'Autosave immutable-clone serialization'});snapshot.state.tribes[0].food+=100;const r=await pending;assert.equal(r.status,'ready');assert.equal(r.id,8);assert.equal(parseStoredSave(r.serialized).state.tribes[0].food,food);validateGameSave(parseStoredSave(r.serialized));}finally{await worker.terminate();}});
test('all invalid previous candidates remain unusable while the current valid snapshot is independently validated',()=>{const r=prepareAutosave({id:10,snapshot:at(10),expected:{primary:'bad',backup:'null',protected:'{}'}});assert.equal(r.status,'ready');assert.equal(r.previousPrimaryValid,false);assert.equal(r.validCandidates,0);validateGameSave(parseStoredSave(r.serialized));});

test('preflight preserves the strict newer-primary guard without a current snapshot or gameplay random draws',()=>{const original=Math.random;Math.random=()=>{throw Error('randomness');};try{const r=preflightAutosave({id:11,phase:'preflight',seed:raw.state.seed,time:10,expected:{...blank,primary:JSON.stringify(at(20))}});assert.equal(r.result.status,'stale');assert.equal(r.primary.time,20);}finally{Math.random=original;}});


test('a corrupt resident cannot replace any durable slot, and optional-field repair can still commit',{timeout:65000},async()=>{
 const worker=new Worker(new URL('./fixtures/autosave-worker-adapter.mjs',import.meta.url),{execArgv:['--import',new URL('./game-loader.mjs',import.meta.url).pathname]});
 const slots=new Map([[SAVE_KEY,JSON.stringify(at(6))],[SAVE_KEY+':bak',JSON.stringify(at(5))],[SAVE_KEY+':protected',JSON.stringify(at(2))]]);
 const storage={getItem:key=>slots.get(key)??null,setItem:(key,value)=>slots.set(key,value)};
 const expected=readSaveSlots(storage);
 const dispatch=async(id,snapshot)=>{
  const {seed,time}=snapshot.state;
  const preflight=await workerResponse(worker,{id,phase:'preflight',seed,time,expected},{label:'checkpoint preflight'});
  assert.equal(preflight.status,'preflight');
  const result=await workerResponse(worker,{id,phase:'serialize',snapshot},{label:'checkpoint serialization'});
  if(result.status==='ready')assert.equal(commitPreparedAutosave(expected,currentSaveGeneration(),result.serialized,result.previousPrimaryValid,storage),'committed');
  return result;
 };
 try{
  const corrupt=at(10);
  corrupt.state.units[0].hp='damaged';
  const rejected=await dispatch(14,corrupt);
  assert.equal(rejected.status,'invalid');
  assert.equal(rejected.serialized,undefined);
  assert.deepEqual(readSaveSlots(storage),expected);

  const recoverable=at(11);
  recoverable.state.units[0].homeHall='stale';
  assert.equal((await dispatch(15,recoverable)).status,'ready');
  const saved=readSaveSlots(storage),payload=parseStoredSave(saved.primary);
  validateGameSave(payload);
  assert.equal(payload.state.time,11);
  assert.deepEqual(payload.state.units.map(unit=>unit.id),raw.state.units.map(unit=>unit.id));
  assert.equal(payload.state.units[0].homeHall,undefined);
  assert.equal(saved.backup,expected.primary);
  assert.equal(saved.protected,expected.protected);
 }finally{await worker.terminate();}
});
