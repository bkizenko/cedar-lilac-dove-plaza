// Builders of a site far from every house camp there, and a tired person keeps to the roof he set out for.
import test from 'node:test';import assert from 'node:assert/strict';import {Game} from '../src/game/sim.ts';import {routineRest} from '../src/game/journeys.ts';
function world(){const g=new Game();g.reset(345,2);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.wildlife=[];g.vision.fill(2);g.waterAt=()=>-10;g.height=()=>4;g.state.weather='clear';g.state.nightWork=true;g.state.walkDirty=true;return g;}
const put=(g,type,x,z,build=1)=>{const b=g.makeBld(type,x,z,0);b.build=build;g.state.buildings.push(b);return b;};
test('a tired builder far from any house rests where he is; near the houses he goes in',()=>{
 const g=world();put(g,'house',0,0);const far=put(g,'warehouse',170,0,.1),near=put(g,'warehouse',30,0,.1);g.rebuildWalk();
 for(const [site,camps] of [[far,true],[near,false]]){const u=g.spawnUnit('worker',site.x-22,6,0);u.order='build';u.node=site;u.fatigue=.9;u.resting=true;const x=u.x;assert.equal(routineRest(g,u,.1),true);assert.equal(/^Night camp/.test(u.workReason),camps,u.workReason);if(camps){assert.equal(u.x,x);assert.ok(u.fatigue<.9);}u.hp=0;}
});
test('he keeps to the roof he set out for, while there is room',()=>{
 const g=world(),a=put(g,'house',-30,0),b=put(g,'house',24,0);g.rebuildWalk();const u=g.spawnUnit('worker',0,8,0);u.order='idle';u.fatigue=.9;u.resting=true;delete g.state.settlements;
 a.hp=0;g.step(.1);u.resting=true;u.fatigue=.9;routineRest(g,u,.1);const to=u.tx;assert.ok(to>5);u.x=-6;u.z=8;a.hp=a.maxHp;g.state.time+=1;g.step(.1);u.resting=true;u.fatigue=.9;u.order='idle';routineRest(g,u,.1);assert.ok(u.tx>5,'still to the first one: '+u.tx);void b;
});
