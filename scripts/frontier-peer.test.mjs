import test from 'node:test';
import assert from 'node:assert/strict';
import {seeded,world} from './civs-fixture.mjs';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {expandCheckpoint} from '../src/game/frontier.ts';
import {ensurePeer} from '../src/game/civs/runtime.ts';
test('frontier preserves the original and adds persistent playable land',()=>seeded(21,()=>{
 const g=world(2,{warm:0}),before=g.world.size;
 const h=decodeGame(expandCheckpoint(JSON.parse(JSON.stringify(encodeGame(g)))));
 assert.equal(h.world.size,2*before);
 for(const b of g.state.buildings)assert.ok(Math.abs(g.height(b.x,b.z)-h.height(b.x,b.z))<.0001);
 assert.ok(h.state.trees.some(t=>Math.abs(t.x)>before/2&&h.walkable(t.x,t.z)));
 const restored=decodeGame(encodeGame(h));
 assert.equal(restored.state.trees.length,h.state.trees.length);
 assert.equal(restored.popNow(0),g.popNow(0));
 const wider=decodeGame(expandCheckpoint(encodeGame(restored)));
 assert.equal(wider.world.size,2.5*before);
 assert.equal(wider.popNow(0),g.popNow(0));
}));
test('a fallen peer yields a new living rival',()=>seeded(21,()=>{
 const g=world(2,{warm:0});
 for(const t of g.state.tribes)if(t.id!==0&&t.id!==3)t.alive=false;
 g.state.units=g.state.units.filter(u=>u.team===0||u.team===3);
 delete g.checkVictory;g.state.time=200;g.state.conquestAt=200;g.checkVictory();
 assert.equal(g.state.ended,null);assert.equal(g.state.conquestAt,undefined);
 const n=g.state.tribes.length;
 for(const id of [n,n+1]){
  ensurePeer(g);
  assert.ok(g.tribe(id).age>=g.tribe(0).age&&g.popNow(id)>=g.popNow(0));
  ensurePeer(g);assert.equal(g.state.tribes.length,id+1);
  g.tribe(id).alive=false;g.state.units=g.state.units.filter(u=>u.team!==id);
 }
}));
