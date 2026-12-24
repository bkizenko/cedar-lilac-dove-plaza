import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {decodeGame,encodeGame,validateGameSave} from '../src/game/persistence.ts';
import {shrinkLabCheckpoint,expandCheckpoint,nextLabMapSize} from '../src/game/frontier.ts';
import {seeded,world} from './civs-fixture.mjs';
test('expanded central map can shrink without moving residents or terrain',()=>seeded(31,()=>{
 const original=world(3,{warm:0});
 const big=decodeGame(expandCheckpoint(encodeGame(original)));
 const small=decodeGame(shrinkLabCheckpoint(encodeGame(big)));
 assert.equal(small.world.size,original.world.size);
 assert.equal(small.state.units.length,big.state.units.length);
 assert.equal(small.state.buildings.length,big.state.buildings.length);
 assert.equal(small.state.trees.length,original.state.trees.length);
 for(const b of small.state.buildings)assert.ok(Math.abs(small.height(b.x,b.z)-big.height(b.x,b.z))<.000001);
 validateGameSave(encodeGame(small));
}));
test('shrink refuses occupied outer map',()=>seeded(32,()=>{
 const big=decodeGame(expandCheckpoint(encodeGame(world(4,{warm:0}))));
 big.state.units.find(u=>u.hp>0).x=big.world.size/2-15;
 assert.throws(()=>shrinkLabCheckpoint(encodeGame(big)),/occupy the outer map/);
}));
const fixture='.play/recovery/hearthwild-live-recovery-841714496-61883.json';
test('copied mature village retains people, buildings and terrain through crop and reload',{skip:!existsSync(fixture)},()=>{
 const original=decodeGame(JSON.parse(readFileSync(fixture,'utf8')));
 const copy=decodeGame(shrinkLabCheckpoint(encodeGame(original)));
 assert.equal(copy.world.size,nextLabMapSize(original.state));
 assert.equal(copy.state.units.length,original.state.units.length);
 assert.equal(copy.state.buildings.length,original.state.buildings.length);
 for(const b of copy.state.buildings)assert.ok(Math.abs(copy.height(b.x,b.z)-original.height(b.x,b.z))<.001);
 const restored=decodeGame(encodeGame(copy));assert.equal(restored.world.size,copy.world.size);
});
