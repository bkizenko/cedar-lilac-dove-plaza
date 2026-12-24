import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {knownDiplomaticRelation} from '../src/game/diplomaticKnowledge.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {societyRelation} from '../src/game/societyRelations.ts';
function world(){
 const g=new Game();g.reset(123456,10);g.enterIsland();
 Object.assign(g.tribe(1),{alive:true,hostile:false,ally:true,trust:.75,compactUntil:g.state.time+180});
 return g;
}
const declare=(g,team)=>applyEngineCommand(g,{kind:'declare-war',team});

test('war ends only the selected pact and is remembered on both sides after a strict save',()=>{
 const g=world(),other={...societyRelation(g,0,2)};
 assert.equal(isEngineDispatchCommand({kind:'declare-war',team:1}),true);
 const result=declare(g,1);
 assert.equal(result.accepted,true,result.reason);
 assert.equal(g.tribe(1).compactUntil,0);
 assert.equal(g.tribe(1).trust,0);
 assert.equal(g.tribe(1).ally,false);
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(structuredClone(raw));
 for(const game of [g,decodeGame(raw)]){
  assert.equal(game.isFoe(0,1),true);
  assert.equal(game.isFoe(1,0),true);
  assert.equal(knownDiplomaticRelation(game,1).hostile,true);
  assert.deepEqual(societyRelation(game,0,2),other);
  assert.equal(declare(game,1).accepted,false);
 }
});
test('self, raiders, absent and fallen rivals and malformed targets are refused without breaking a pact',()=>{
 const g=world(),t=g.tribe(1);
 t.alive=false;
 for(const team of [0,3,999,1,1.5,-1,null,'1',undefined]){
  assert.equal(declare(g,team).accepted,false,String(team));
 }
 assert.equal(t.ally,true);
 assert.equal(t.hostile,false);
 assert.equal(t.compactUntil,g.state.time+180);
});
