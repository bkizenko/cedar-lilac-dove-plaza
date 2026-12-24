import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {birthsWithoutCarcass} from '../src/game/populationBirths.ts';
import {tickFauna} from '../src/game/population.ts';
import {WildlifeObstacles} from '../src/game/wildlifeMovement.ts';
import {herdMaturity} from '../src/game/animalSpecies.ts';
import {newFleece} from '../src/game/sheep.ts';
import {encodeGame,decodeGame,validateGameSave,validateGameSnapshotForWrite,validateGameSnapshotForWriteRepairing} from '../src/game/persistence.ts';
import {jsonCopy} from './save-roundtrip-helpers.mjs';
import {prepareAutosave} from '../src/game/autosavePayload.ts';
import {parseStoredSave,serializeStoredSave} from '../src/game/storageCodec.ts';

// A controlled population budget on actual generated terrain. No edible or
// wool stock is granted: the existing wild birth executor creates the lamb.
function birth(){
 const g=new Game();g.reset(42,21,{size:1040,layout:'pangaea',populationVersion:1});
 g.enterIsland();g.state.time=100;g.vision.fill(0);
 tickFauna(g,1);
 const herd=g.state.wildlife.filter(a=>a.species==='sheep');
 assert.ok(herd.length>=4);
 const removed=herd[0];g.state.wildlife=g.state.wildlife.filter(a=>a.id!==removed.id);
 const old=new Map(g.state.wildlife.filter(a=>a.species==='sheep').map(a=>[a.id,jsonCopy(a.fleece)]));
 g.state.fauna.growth.sheep=1.2;
 birthsWithoutCarcass(g,new WildlifeObstacles([]));
 const lamb=g.state.wildlife.find(a=>a.species==='sheep'&&!old.has(a.id));
 assert.ok(lamb,'owed birth beside a real living sheep');
 assert.ok(Math.abs(g.state.fauna.growth.sheep-.2)<1e-9);
 for(const a of g.state.wildlife.filter(a=>a.species==='sheep'&&old.has(a.id)))assert.deepEqual(a.fleece,old.get(a.id));
 return {g,lamb};
}
let fixture;
function savedBirth(){
 if(!fixture){const {g,lamb}=birth();fixture={raw:jsonCopy(encodeGame(g)),id:lamb.id};}
 return {raw:jsonCopy(fixture.raw),id:fixture.id};
}
const wild=(raw,id)=>raw.state.wildlife.find(a=>a.id===id);
function savedCapture({nativeBirth=false}={}){
 // Exact shape of old taming completion: it copied the wild animal (and
 // its absent fleece) into livestock. Domestic births instead have
 // born===tamedAt and always initialize their own fleece ledger.
 const {g,lamb}=birth();
 g.vision.fill(2);const camp=g.campOf(0),p=g.findOpenSpot(camp.x,camp.z,'pen',0);
 assert.ok(p);
 const pen=g.makeBld('pen',p.x,p.z,0);g.state.buildings.push(pen);g.rebuildWalk();
 const a={...lamb,x:pen.x,y:pen.y,z:pen.z,team:0,pen:pen.id,sex:'female',
  adultScale:lamb.scale,born:nativeBirth?g.state.time:g.state.time-herdMaturity('sheep',g.state),
  tamedAt:g.state.time,hunger:5,milk:0,pregnancy:0};
 g.state.wildlife=g.state.wildlife.filter(w=>w.id!==a.id);(g.state.livestock??=[]).push(a);
 const raw=jsonCopy(encodeGame(g));
 validateGameSnapshotForWrite(raw);
 return {raw,id:a.id,pen:pen.id};
}
const cleanSnapshot=g=>{const raw=jsonCopy(encodeGame(g));validateGameSnapshotForWrite(raw);return raw;};

test('native population birth has a zero-wool ledger and round-trips without changing the herd or goods',()=>{
 const {raw,id}=savedBirth();
 assert.deepEqual(wild(raw,id).fleece,newFleece());
 validateGameSnapshotForWrite(raw);
 const loaded=decodeGame(raw);
 const again=cleanSnapshot(loaded);
 assert.deepEqual(wild(again,id),wild(raw,id));
 assert.deepEqual(again.state.fauna,raw.state.fauna);
 assert.deepEqual(again.state.tribes.map(t=>t.items),raw.state.tribes.map(t=>t.items));
});

test('legacy wild missing fleece imports on a copy but cannot be written as a clean current snapshot',()=>{
 const {raw,id}=savedBirth();delete wild(raw,id).fleece;
 const before=JSON.stringify(raw);
 assert.doesNotThrow(()=>validateGameSave(raw));
 assert.throws(()=>validateGameSnapshotForWrite(raw),/sheep without fleece/);
 assert.throws(()=>validateGameSnapshotForWriteRepairing(raw),/sheep without fleece/);
 const recovered=decodeGame(raw);
 assert.equal(JSON.stringify(raw),before,'legacy source is untouched');
 assert.deepEqual(recovered.state.wildlife.find(a=>a.id===id).fleece,newFleece());
 const again=cleanSnapshot(recovered);
 assert.deepEqual(wild(again,id).fleece,newFleece());
 assert.deepEqual(again.state.tribes.map(t=>t.items),raw.state.tribes.map(t=>t.items));
 assert.deepEqual(cleanSnapshot(decodeGame(again)).state.fauna,again.state.fauna);
});

test('a legacy wild-born sheep captured before the fix reopens in its original pen with zero wool',()=>{
 const {raw,id,pen}=savedCapture();const old=raw.state.livestock.find(a=>a.id===id);delete old.fleece;
 const before=JSON.stringify(raw);
 assert.throws(()=>validateGameSnapshotForWrite(raw),/sheep without fleece/);
 const recovered=decodeGame(raw);
 assert.equal(JSON.stringify(raw),before);
 const a=recovered.state.livestock.find(a=>a.id===id);assert.ok(a);
 assert.equal(a.pen,pen);assert.equal(a.x,old.x);assert.equal(a.z,old.z);
 assert.equal(a.hp,old.hp);assert.equal(a.born,old.born);assert.equal(a.tamedAt,old.tamedAt);
 assert.deepEqual(a.fleece,newFleece());
 assert.ok(!recovered.state.wildlife.some(w=>w.id===id));
 const again=cleanSnapshot(recovered);
 assert.deepEqual(again.state.tribes.map(t=>t.items),raw.state.tribes.map(t=>t.items));
 assert.deepEqual(cleanSnapshot(decodeGame(again)).state.livestock,again.state.livestock);
});

test('missing domestic-born fleece and malformed existing ledgers remain real save rejections',()=>{
 const capture=savedCapture({nativeBirth:true});
 delete capture.raw.state.livestock.find(a=>a.id===capture.id).fleece;
 assert.throws(()=>decodeGame(capture.raw),/sheep without fleece/);
 for(const malformed of [null,{version:1,units:9,grownUnits:9,shearedUnits:0},{version:1,units:1,grownUnits:4,shearedUnits:0}]){
  const {raw,id}=savedBirth();wild(raw,id).fleece=malformed;
  assert.throws(()=>validateGameSnapshotForWrite(raw),/fleece/);
  assert.throws(()=>decodeGame(raw),/fleece/);
 }
 const {raw,id}=savedBirth();delete raw.state.sheepVersion;delete wild(raw,id).fleece;
 assert.throws(()=>decodeGame(raw),/sheep without fleece|sheepVersion/);
});

test('autosave refuses a dirty current snapshot without producing bytes, and the original legacy checkpoint remains readable',()=>{
 const {raw,id}=savedBirth(),legacy=jsonCopy(raw);delete wild(legacy,id).fleece;
 const primary=serializeStoredSave(legacy),protectedSave=serializeStoredSave(raw);
 const expected={primary,backup:null,protected:protectedSave};
 const failed=prepareAutosave({id:1,snapshot:legacy,expected});
 assert.equal(failed.status,'invalid');assert.equal(failed.previousPrimaryValid,true);
 assert.equal(failed.validCandidates,2);assert.equal(failed.serialized,undefined);
 assert.deepEqual(parseStoredSave(expected.primary),legacy);
 assert.deepEqual(parseStoredSave(expected.protected),raw);
 const restored=decodeGame(parseStoredSave(primary)),clean=cleanSnapshot(restored);
 const good=prepareAutosave({id:2,snapshot:clean,expected});
 assert.equal(good.status,'ready');assert.deepEqual(parseStoredSave(good.serialized),clean);
 assert.deepEqual(wild(clean,id).fleece,newFleece());
});
