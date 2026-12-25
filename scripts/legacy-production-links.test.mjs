import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {beginProduction,productionAI} from '../src/game/production.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';

function advance(g,worker,until){
  for(let i=0;i<1500&&!until();i++){
    g.state.time+=.2;
    g.navBudget=10;
    productionAI(g,worker,.2);
  }
  assert.ok(until(),'the reserved worker must progress the original batch');
}

function paidBatch(){
  const setup=nativeDairyVillage();
  const g=decodeGame(setup.save);
  const worker=g.state.units.find(u=>u.id===setup.worker);
  g.tribe(0).items.plantFibre=4;
  assert.ok(beginProduction(g,'twistCordageHand',setup.hearth,worker.id),g.state.banner);
  const batch=g.state.production.projects.at(-1);
  advance(g,worker,()=>batch.phase==='working'&&batch.progress>=4);
  const snapshot=encodeGame(g);
  validateGameSnapshotForWrite(snapshot);
  return {snapshot,workerId:worker.id,batchId:batch.id};
}

test('Continue restores an omitted job link and finishes the same paid batch once',()=>{
  const {snapshot,workerId,batchId}=paidBatch();
  const raw=structuredClone(snapshot);
  const unit=raw.state.units.find(u=>u.id===workerId);
  delete unit.productionProjectId;
  assert.throws(()=>validateGameSnapshotForWrite(raw),/validProductionState/);
  const village=decodeGame(raw);
  const worker=village.state.units.find(u=>u.id===workerId);
  const batch=village.state.production.projects.find(p=>p.id===batchId);
  assert.equal(worker.productionProjectId,batchId);
  assert.deepEqual(batch,snapshot.state.production.projects.find(p=>p.id===batchId));
  assert.equal(unit.productionProjectId,undefined,'the source snapshot stays intact');
  advance(village,worker,()=>batch.phase==='complete');
  assert.equal(village.tribe(0).items.cordage,4);
  assert.equal(village.state.production.metrics.consumed.plantFibre,4);
  assert.equal(village.state.production.metrics.completed,1);
  validateGameSnapshotForWrite(encodeGame(village));
});

test('a missing ledger releases the orphan job without refunding paid supplies or deleting carried goods',()=>{
  const {snapshot,workerId,batchId}=paidBatch();
  const raw=structuredClone(snapshot);
  const unit=raw.state.units.find(u=>u.id===workerId);
  unit.itemCargo={pottery:2};
  const learner=raw.state.units.find(u=>u.team===0&&u.type==='worker'&&u.id!==workerId);
  assert.ok(learner);
  const batch=raw.state.production.projects.find(p=>p.id===batchId);
  learner.productionApprentice={version:1,projectId:batchId,teacherId:workerId,workplace:batch.workplace,
    recipe:batch.recipe,phase:'waiting',observedSeconds:2,lastProgress:batch.progress,started:batch.started};
  learner.productionSkills={[batch.recipe]:{successfulBatches:1,taughtBatches:0,observedSeconds:2}};
  validateGameSnapshotForWrite(raw);
  delete raw.state.production;
  assert.throws(()=>validateGameSnapshotForWrite(raw),/validProductionState/);
  const village=decodeGame(raw);
  const worker=village.state.units.find(u=>u.id===workerId);
  assert.equal(worker.productionProjectId,undefined);
  assert.deepEqual(worker.itemCargo,{pottery:2});
  assert.equal(unit.productionProjectId,batchId);
  const restoredLearner=village.state.units.find(u=>u.id===learner.id);
  assert.equal(restoredLearner.productionApprentice,undefined);
  assert.deepEqual(restoredLearner.productionSkills,learner.productionSkills);
  assert.equal(learner.productionApprentice.projectId,batchId);
  assert.deepEqual(village.tribe(0).items,raw.state.tribes[0].items);
  validateGameSnapshotForWrite(encodeGame(village));
});

test('Continue rejects conflicting ownership rather than guessing which paid job to assign',()=>{
  const {snapshot,workerId}=paidBatch();
  const raw=structuredClone(snapshot);
  raw.state.units.find(u=>u.id===workerId).productionProjectId=raw.state.production.projects[0].workplace;
  assert.throws(()=>decodeGame(raw),/validProductionState/);
});
