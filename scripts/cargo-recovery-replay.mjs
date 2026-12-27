/** Replay existing, disposable campaign scalar parcels through automatic owner recovery.
 * node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/cargo-recovery-replay.mjs checkpoint.json 3037 3038
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GATHER} from '../src/game/constants.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {mulberry32} from '../src/game/rng.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {parseStoredSave,serializeStoredSave} from '../src/game/storageCodec.ts';
import {digest,jsonCopy} from './save-roundtrip-helpers.mjs';

const [path,...requested]=process.argv.slice(2);
const ids=requested.map(Number);
const recoverySeconds=Number(process.env.HW_RECOVERY_SECONDS??240);
assert.ok(Number.isFinite(recoverySeconds)&&recoverySeconds>0,'positive recovery observation window');
assert.ok(path&&ids.length&&new Set(ids).size===ids.length&&ids.every(id=>Number.isSafeInteger(id)&&id>0),
 'pass a disposable checkpoint and distinct parcel IDs');
const original=parseStoredSave(readFileSync(path,'utf8'));
validateGameSnapshotForWrite(jsonCopy(original));
Math.random=mulberry32(original.state.seed);
let game=decodeGame(original);
const started=game.state.time;
const savedSpeed=game.state.speed;
const witnesses=ids.map(id=>{
 const parcel=game.state.droppedCargo?.parcels.find(p=>p.id===id);
 assert.ok(parcel&&Object.hasOwn(GATHER,parcel.kind)&&(parcel.kind!=='food'||parcel.food)&&
  parcel.amount>=1e-7&&parcel.amount<=GATHER[parcel.kind].carry&&parcel.claimedBy===undefined,
  'start with an unclaimed, single-load resource parcel '+id);
 return {parcel:jsonCopy(parcel)};
});
const initialLedger={...game.state.droppedCargo.ledger};
const carryingPhase=witnesses.every(w=>w.parcel.kind==='food')?'carrying-recovered-food':'carrying-recovered-cargo';
const checkpoints=[];
const byActor=(id)=>game.state.units.find(u=>u.id===id);
const resume=()=>assert.ok(applyEngineCommand(game,{kind:'pause',paused:false}).accepted);
function attachObserver(){
 game.observeUnloading=(actor,store)=>{
  const trip=game.state.droppedCargo.trips.find(t=>t.unitId===actor.id&&t.phase==='return');
  if(!trip)return;
  const target=witnesses.find(w=>w.pickup?.actor===actor.id&&w.pickup.startedAt===trip.startedAt);
  if(!target)return;
  const {parcel}=target;
  assert.equal(target.unloaded,undefined,'each actual load unloads once');
  assert.equal(actor.team,parcel.originalOwnerTeam);
  assert.equal(trip.owner,parcel.originalOwnerTeam);
  assert.equal(trip.finder,false);
  assert.equal(actor.carry,parcel.amount);
  assert.equal(actor.carryType,parcel.kind);
  if(parcel.kind==='food')assert.equal(actor.carryFood,parcel.food);
  assert.ok(store.kind==='building'&&store.hp>0&&store.team===actor.team&&game.finished(store),
   'the load reaches a real owned cache');
  target.unloaded={time:game.state.time,actor:actor.id,store:store.id,type:store.type};
 };
}
const custody=s=>jsonCopy({
 cargo:s.droppedCargo,events:s.simulationEvents,
 loads:s.units.map(u=>[u.id,u.team,u.carry,u.carryType,u.carryFood,u.carryFoodLots,u.cargoRecoveryId]),
});
function checkpoint(phase){
 const state=game.state;
 const raw=jsonCopy(encodeGame(game));
 validateGameSnapshotForWrite(raw);
 const packed=serializeStoredSave(raw),parsed=parseStoredSave(packed);
 assert.deepEqual(parsed,raw,'lossless storage codec');
 const restored=decodeGame(parsed);
 assert.deepEqual(digest(restored),digest(game));
 assert.deepEqual(custody(restored.state),custody(state),'same lots, recovery claims, and receipt sequences after Continue');
 assert.equal(restored.state.paused,true);
 validateGameSnapshotForWrite(jsonCopy(encodeGame(restored)));
 checkpoints.push({phase,time:state.time});
 game=restored;
 attachObserver();
 resume();
}
function observe(){
 const s=game.state;
 for(const witness of witnesses){
  const {parcel}=witness;
  const onGround=s.droppedCargo.parcels.find(p=>p.id===parcel.id);
  if(!witness.pickup&&onGround?.claimedBy!==undefined){
   const trip=s.droppedCargo.trips.find(t=>t.unitId===onGround.claimedBy&&t.parcelId===parcel.id&&t.phase==='walk');
   assert.ok(trip&&trip.team===parcel.originalOwnerTeam&&trip.owner===parcel.originalOwnerTeam&&!trip.finder,
    'the original owner reserves this specific parcel');
   witness.claim={actor:trip.unitId,startedAt:trip.startedAt};
  }
  if(!witness.pickup&&!onGround){
   assert.ok(witness.claim,'observe the physical claim before pickup');
   const actor=byActor(witness.claim.actor);
   const trip=s.droppedCargo.trips.find(t=>t.unitId===actor?.id&&t.phase==='return');
   assert.ok(trip&&actor.cargoRecoveryId===actor.id&&trip.startedAt===witness.claim.startedAt);
   assert.equal(trip.owner,parcel.originalOwnerTeam);
   assert.equal(actor.carryType,parcel.kind);
   if(parcel.kind==='food')assert.equal(actor.carryFood,parcel.food);
   assert.equal(actor.carry,parcel.amount);
   witness.pickup={...witness.claim,time:s.time};
  }
  if(witness.unloaded&&!witness.receipt){
   const {time,actor,store}=witness.unloaded;
   const matching=s.simulationEvents.recent.filter(e=>e.kind==='cargo_delivered'&&e.resource===parcel.kind&&
    e.timeSeconds===time&&e.actorId===actor&&e.storeId===store&&e.team===parcel.originalOwnerTeam&&e.amount===parcel.amount);
   assert.equal(matching.length,1,'one actual cache receipt for the recovered load');
   witness.receipt=jsonCopy(matching[0]);
  }
 }
}
// Observe each ordinary simulation slice. A 512× host frame can include the whole pickup.
if(savedSpeed>16)assert.ok(applyEngineCommand(game,{kind:'speed',speed:16}).accepted);
attachObserver();
resume();
while(game.state.time<started+recoverySeconds&&!game.state.ended&&!witnesses.every(w=>w.receipt)){
 const before=game.state.time;
 game.step(1/30);
 assert.deepEqual(game.simulationErrors,[]);
 assert.ok(game.state.time>before,'the disposable campaign must advance');
 observe();
 if(witnesses.every(w=>w.pickup&&!w.receipt)&&!checkpoints.length)checkpoint(carryingPhase);
}
assert.ok(checkpoints.some(c=>c.phase===carryingPhase),'reload while every traced load is still carried');
assert.ok(witnesses.every(w=>w.receipt),'every traced parcel must reach a real owned cache');
checkpoint('after-cache-delivery');
// Advance one ordinary simulation tick. A 512× host frame can legitimately
// cycle the entire bounded event journal before the duplicate check reads it.
const continuedAt=game.state.time;
game.step(1/(30*game.state.speed));
assert.ok(game.state.time>continuedAt);
assert.deepEqual(game.simulationErrors,[]);
const terminal=game.state;
const conserved=witnesses.reduce((sum,w)=>sum+w.parcel.amount,0);
assert.ok(terminal.droppedCargo.ledger.depositedByOwner-initialLedger.depositedByOwner>=conserved);
for(const {parcel,receipt} of witnesses){
 assert.ok(!terminal.droppedCargo.parcels.some(p=>p.id===parcel.id));
 const retained=terminal.simulationEvents.recent.filter(e=>e.sequence===receipt.sequence||
  (e.kind==='cargo_delivered'&&e.timeSeconds>=receipt.timeSeconds&&e.actorId===receipt.actorId&&
   e.storeId===receipt.storeId&&e.resource===receipt.resource&&e.amount===receipt.amount));
 assert.deepEqual(retained,[receipt],'Continue retains the receipt without duplicating the recovered delivery');
}
console.log(JSON.stringify({seed:terminal.seed,started,savedSpeed,replaySpeed:terminal.speed,time:terminal.time,ownerRecovered:conserved,checkpoints,witnesses}));
