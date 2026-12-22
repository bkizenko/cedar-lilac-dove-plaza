import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {armFromStock,readyWeapon,returnArmedWeapon} from '../src/game/armingCall.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {reconcileWeaponCargo} from '../src/game/weaponCargo.ts';
function fixture(){
 const g=new Game();g.reset(42,10);g.enterIsland();const home=g.campOf(0);
 const u=g.spawnUnit('worker',home.x,home.z,0);
 Object.assign(g.tribe(0),{spears:30,bows:30,blades:30,items:{}});
 assert.ok(armFromStock(g,u));assert.ok(u.fullWeaponKit);return {g,u};
}
test('three weapons cost one of each, survive reload, change by range and return once',()=>{
 const {g,u}=fixture(),stock=g=>[g.tribe(0).spears,g.tribe(0).bows,g.tribe(0).blades];
 assert.deepEqual(stock(g),[29,29,29]);const loaded=decodeGame(encodeGame(g));
 const v=loaded.state.units.find(v=>v.id===u.id);assert.ok(v.fullWeaponKit);
 for(const [d,type] of [[10,'archer'],[2.5,'spearman'],[1,'swordsman'],[9,'archer']]){
  readyWeapon(loaded,v,d);assert.equal(v.type,type);
 }
 returnArmedWeapon(loaded,v);assert.deepEqual(stock(loaded),[30,30,30]);
});
test('a fallen defender drops the actual kit without a refund',()=>{
 const {g,u}=fixture();u.hp=0;reconcileWeaponCargo(g);
 assert.deepEqual(g.state.droppedWeaponCargo.at(-1).stock,{spears:1,bows:1,blades:1});
 assert.equal(g.tribe(0).spears,29);
});
