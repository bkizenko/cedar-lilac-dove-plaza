// SAVE5: one forage node whose plant ledger is off (a pen / site clearing zeroed standing food without booking it) used to refuse every save (validWildPlantState),
// because forage is protected state in the SAVE3 repair. The ledger is now booked at the source (flow-1 worlds) and rebooked on write for any snapshot.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {gameSnapshot,validateGameSnapshotForWrite,validateGameSnapshotForWriteRepairing,decodeGame} from '../src/game/persistence.ts';
import {saveRepairs} from '../src/game/saveRepair.ts';
import {validWildPlantState,clearWildPlantStanding,tickWildPlant} from '../src/game/ecology.ts';
import {clearPenGround} from '../src/game/penWelfare.ts';
import {prepareAutosave} from '../src/game/autosavePayload.ts';
import {SimulationCheckpointSaver} from '../src/game/simulationCheckpointSave.ts';
import {serializeStoredSave,parseStoredSave} from '../src/game/storageCodec.ts';
import {SAVE_KEY} from '../src/game/constants.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
function world(flow=true){const g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});g.reset(178642132,21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();if(flow)g.state.worldOptions.flowFieldVersion=1;else delete g.state.worldOptions.flowFieldVersion;return g;}
/** A forage node that really holds food, with its ledger balanced the way the sim keeps it. */
function stocked(g,amount=.126){const n=g.state.forage[0],w=n.wildPlant;w.grownTotal+=amount;w.producedThisYear+=amount;n.amount=amount;assert.equal(validWildPlantState(g.state),true);return n;}
const snap=g=>JSON.parse(JSON.stringify(gameSnapshot(g)));
const quiet=f=>{const w=console.warn;const lines=[];console.warn=(...a)=>lines.push(a.join(' '));try{return {r:f(),lines};}finally{console.warn=w;}};
const nodeOf=(raw,id)=>raw.state.forage.find(n=>n.id===id);
test('the live failure shape: standing food zeroed without a ledger entry is rejected by the plain validator and repaired on write, saving every node',()=>{
 const g=world(false),n=stocked(g);n.amount=0;                       // what pen/site clearing did before SAVE5
 const raw=snap(g);assert.throws(()=>validateGameSnapshotForWrite(raw),/validWildPlantState/);
 const before=saveRepairs.length,{r,lines}=quiet(()=>validateGameSnapshotForWriteRepairing(raw));
 assert.equal(r.length,1);assert.equal(r[0].validator,'validWildPlantState');assert.equal(r[0].targets[0].firstId,n.id);assert.equal(saveRepairs.length,before+1);
 assert.ok(lines.some(l=>/save repair\].*validWildPlantState/.test(l)),'console.warn');validateGameSnapshotForWrite(raw);
 assert.equal(raw.state.forage.length,g.state.forage.length,'no node dropped');assert.equal(nodeOf(raw,n.id).amount,0);assert.ok(Math.abs(nodeOf(raw,n.id).wildPlant.lostTotal-.126)<1e-9);
 assert.equal(validWildPlantState(g.state),false,'live game untouched');
 assert.equal(decodeGame(JSON.parse(JSON.stringify(raw))).state.forage.length,g.state.forage.length);
});
test('over-draw shape (more harvested than ever grew): rebalanced by cancelling harvest; malformed record rebuilt; healthy nodes shared untouched',()=>{
 const g=world(false),n=stocked(g);n.amount=0;n.wildPlant.harvestedTotal+=.5;     // imbalance negative
 const m=g.state.forage[1];m.wildPlant.grownTotal=NaN;                              // malformed record
 const raw=snap(g);raw.state.forage[1].wildPlant.grownTotal=null;
 quiet(()=>validateGameSnapshotForWriteRepairing(raw));validateGameSnapshotForWrite(raw);
 const w=nodeOf(raw,n.id).wildPlant;assert.ok(w.harvestedTotal>=0&&Math.abs(w.initialFood+w.grownTotal-w.harvestedTotal-w.lostTotal)<1e-9);
 assert.equal(nodeOf(raw,m.id).wildPlant.version,1);
});
test('source fix (flow-1): clearing ground books the food as lost; legacy worlds keep the bare zeroing',()=>{
 const g=world(true),n=stocked(g);clearWildPlantStanding(g,n);assert.equal(n.amount,0);assert.equal(validWildPlantState(g.state),true);assert.ok(Math.abs(n.wildPlant.lostTotal-.126)<1e-9);
 const raw=snap(g);quiet(()=>assert.equal(validateGameSnapshotForWriteRepairing(raw).length,0));
 const o=world(false),m=stocked(o);clearWildPlantStanding(o,m);assert.equal(m.wildPlant.lostTotal,0,'non-flow world: ledger untouched (bit-identical)');
});
test('source fix through the real pen clearing path',()=>{
 const g=world(true),n=stocked(g);const pen=g.makeBld('pen',n.x,n.z,0);pen.build=1;pen.hp=pen.maxHp;g.state.buildings.push(pen);
 assert.equal(clearPenGround(g),1);assert.equal(n.amount,0);assert.equal(validWildPlantState(g.state),true);
 assert.doesNotThrow(()=>validateGameSnapshotForWrite(snap(g)));
});
test('self-heal: a ticked node with residual drift is rebooked in flow-1 worlds',()=>{
 const g=world(true),n=stocked(g);n.wildPlant.harvestedTotal+=.3;g.state.time+=5;tickWildPlant(g,n,5);assert.equal(validWildPlantState(g.state),true);
});
test('autosave, checkpoint and manual save paths all save a snapshot with the bad node',async()=>{
 const g=world(false),n=stocked(g);n.amount=0;const raw=snap(g);raw.savedAt=1000;
 // autosave worker payload
 const job={id:1,snapshot:structuredClone(raw),expected:{primary:null,backup:null,protected:null}};const res=quiet(()=>prepareAutosave(job)).r;
 assert.equal(res.status,'ready');assert.equal(res.repairs?.length,1);const saved=parseStoredSave(res.serialized);assert.doesNotThrow(()=>validateGameSnapshotForWrite(saved));
 // checkpoint (deliberate = manual saveNow, and background checkpoint) through the owner-barrier saver
 const response=()=>({source:'worker',sessionEpoch:1,serialized:serializeStoredSave(structuredClone(raw)),context:{started:true,awaitingStart:false,testMode:false,revealMap:false},clock:{tick:0,time:raw.state.time,paused:true,speed:1,stateRevision:0,appliedSequence:0},rng:{mode:'legacy-worker-random',replayable:false,persisted:false}});
 const authority=()=>({checkpoint:async()=>response(),currentEpoch:()=>1,allowed:()=>true});
 for(const deliberate of [true,false]){
  const map=new Map(),s={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const out=await quiet(()=>new SimulationCheckpointSaver(authority(),s).save('village',deliberate)).r;
  assert.equal(out.status,'committed',out.reason);assert.doesNotThrow(()=>validateGameSnapshotForWrite(parseStoredSave(map.get(SAVE_KEY))));
 }
 // main-thread authoritativeCheckpoint shape: encode, then validate-repairing the snapshot in place
 const direct=snap(g);quiet(()=>validateGameSnapshotForWriteRepairing(direct));assert.doesNotThrow(()=>validateGameSnapshotForWrite(direct));
});
test('pen pasture ledger that drift are rebooked on write instead of dropping the pen record or refusing the save',()=>{
 const g=world(true),pen=g.makeBld('pen',0,0,0);pen.build=1;pen.hp=pen.maxHp;g.state.buildings.push(pen);
 pen.pasture={condition:1,feed:2,care:.5,initialFeed:1,feedDelivered:3,feedConsumed:2};
 {const raw=snap(g);validateGameSnapshotForWrite(raw);}
 pen.pasture.feedConsumed=1.5;                       // drift
 const raw=snap(g);assert.throws(()=>validateGameSnapshotForWrite(raw),/validPastureState/);
 const {r}=quiet(()=>validateGameSnapshotForWriteRepairing(raw));assert.ok(r.length>=1);validateGameSnapshotForWrite(raw);
 const b=raw.state.buildings.find(x=>x.id===pen.id);assert.ok(b.pasture,'record kept, not dropped');assert.equal(b.pasture.feed,2);
});
