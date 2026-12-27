import test from 'node:test';
import assert from 'node:assert/strict';
import {newBand} from '../src/game/bands/state.ts';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {serializeStoredSave,parseStoredSave} from '../src/game/storageCodec.ts';

for(const removal of ['frontier departure','noncombat death','return to an on-map camp']){
 test(`strict Continue matches active targets after ${removal}`,()=>{
  const game=new Game();
  game.reset(123456,3);
  game.enterIsland();
  const leader=game.state.units.find(unit=>unit.team===2&&unit.type==='leader');
  const otherLeader=game.state.units.find(unit=>unit.team===1&&unit.type==='leader');
  assert.ok(leader&&otherLeader,'the two rival leaders exist in the campaign');
  const liveTarget=game.state.units.find(unit=>unit.team===0&&unit.hp>0);
  assert.ok(liveTarget);
  const edge=game.world.size/2-10;
  const departed=game.spawnUnit('spearman',edge,edge,3);
  leader.target=departed;
  leader.order='idle';
  otherLeader.target=liveTarget;
  otherLeader.order='idle';

  game.fireArrow(leader,departed);
  const arrow=game.state.projectiles.at(-1);
  assert.ok(arrow&&arrow.target===departed);
  const stays=removal==='return to an on-map camp';
  if(removal==='noncombat death')departed.hp=0;
  else departed.frontierArrival={origin:{x:edge,z:edge},landing:{x:edge,z:edge},sea:false,phase:'gone'};
  if(stays){
   const camp=game.makeBld('hut',edge-4,edge-4,3);
   camp.raiderCamp=true;
   camp.build=1;
   game.state.buildings.push(camp);
   const band=newBand(game,{cause:'outlaws',camp:camp.id,people:0,food:0});
   assert.ok(band);
   departed.raiderBand=band.id;
  }
  game.state.paused=false;
  game.step(1/30);
  assert.deepEqual(game.simulationErrors,[]);
  assert.equal(game.state.units.includes(departed),stays,'only the camper stays in the simulation');
  assert.equal(leader.target,stays?departed:null,'only absent references are cleared before saving');
  assert.equal(otherLeader.target,liveTarget,'the exact surviving target remains assigned');
  assert.ok(game.state.projectiles.includes(arrow),'departure does not delete an arrow in flight');
  assert.equal(arrow.target,stays?departed:null,'the arrow recognizes the same on-map target');

  const raw=parseStoredSave(serializeStoredSave(encodeGame(game)));
  validateGameSnapshotForWrite(raw);
  const restored=decodeGame(raw);
  assert.equal(restored.state.units.find(unit=>unit.id===leader.id)?.target?.id??null,stays?departed.id:null);
  assert.equal(restored.state.units.find(unit=>unit.id===otherLeader.id)?.target?.id,liveTarget.id);
  assert.equal(restored.state.projectiles.at(-1)?.target?.id??null,stays?departed.id:null);
  assert.equal(restored.state.projectiles.at(-1)?.tx,arrow.tx);
  assert.equal(restored.state.projectiles.at(-1)?.tz,arrow.tz);
 });
}
