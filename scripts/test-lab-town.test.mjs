import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {testSetAge,testAction} from '../src/game/testing.ts';import {lastWorldAge} from '../src/game/ladder/industry.ts';import {BUILDINGS} from '../src/game/constants.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
test('the World tools raise a working town in every age, and it goes on by itself',{timeout:400000},()=>{
 for(const age of [1,3,5,7,8,9]){const g=new Game();g.reset(11,3,{...FULL_HEARTHWILD_FLAGS});if(g.awaitingStart)g.enterIsland();g.banner=()=>{};if(age>lastWorldAge(g.state)){console.log('age',age,'not in this world, last is',lastWorldAge(g.state));continue;}
  testSetAge(g,age,true);assert.ok(testAction(g,'town',true));const own=g.state.buildings.filter(b=>b.team===0),kinds=new Set(own.map(b=>b.type)),of=Object.keys(BUILDINGS).filter(k=>BUILDINGS[k].age===age);
  const got=of.filter(k=>kinds.has(k));console.log('age',age,'buildings',own.length,'people',g.popNow(0),'of this age',got.length+'/'+of.length,'missing',of.filter(k=>!kinds.has(k)).join());assert.ok(got.length>=of.length*.6,`age ${age}: ${got.length} of ${of.length}`);assert.ok(g.popNow(0)>=30);
  for(let i=0;i<120;i++){g.state.paused=false;g.step(.05);}assert.deepEqual(g.simulationErrors,[]);validateGameSave(gameSnapshot(g));}
});
