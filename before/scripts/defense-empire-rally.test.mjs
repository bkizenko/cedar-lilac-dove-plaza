import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {armTownDefense,emergencyResponse,soundDefenseHorn} from '../src/game/defense.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';

function fixture(){
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.units=[];
 const home=g.makeBld('townhall',0,30,0),outlying=g.makeBld('townhall',180,30,0);
 g.state.buildings=[home,outlying];for(const b of g.state.buildings){b.build=1;b.hp=b.maxHp;}
 for(const k of ['trees','stones','copper','iron','forage','fish','wildlife'])g.state[k]=[];
 g.state.conflict='quiet';g.state.autoWorkEnabled=false;g.vision.fill(2);g.rebuildWalk();
 Object.assign(g.tribe(0),{spears:0,bows:0,blades:0});return {g,home,outlying};
}
test('arm empire sends an already armed resident from another village to reachable raiders and preserves rally through save',()=>{
 const {g,home,outlying}=fixture();const u=g.spawnUnit('spearman',8,30,0);u.militia=true;u.homeHall=home.id;u.order='hold';const enemy=g.spawnUnit('spearman',195,30,3);enemy.order='hold';
 const sounds=[];g.onSfx=s=>sounds.push(s);const result=armTownDefense(g,home,true);assert.equal(result.ready,1);assert.equal(u.target,enemy);assert.equal(u.emergency.rallyHall,outlying.id);assert.deepEqual(sounds,['horn']);
 g.navBudget=30;const x=u.x;assert.ok(emergencyResponse(g,u,.15));assert.equal(u.target,enemy);assert.equal(u.order,'attack');assert.ok(u.x>x);
 const save=decodeGame(encodeGame(g));const loaded=save.state.units.find(a=>a.id===u.id);assert.equal(loaded.emergency.rallyHall,outlying.id);
});
test('local horn answers only its own village and a passing worker reacts to raiders outside the halls',()=>{
 const {g,home,outlying}=fixture(),local=g.spawnUnit('worker',8,30,0),distant=g.spawnUnit('worker',188,30,0);local.homeHall=home.id;distant.homeHall=outlying.id;
 const sounds=[];g.onSfx=s=>sounds.push(s);soundDefenseHorn(g,outlying.id);assert.equal(local.emergency,undefined);assert.ok(distant.emergency);assert.deepEqual(sounds,['horn']);
 const scout=g.spawnUnit('worker',300,30,0);scout.order='move';const enemy=g.spawnUnit('spearman',324,30,3);enemy.order='hold';g.navBudget=30;assert.ok(emergencyResponse(g,scout,.1));assert.equal(scout.target,enemy);
});
