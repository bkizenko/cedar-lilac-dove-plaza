import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {waterQuality,WATER_QUALITY_RULES} from '../src/game/waterQuality.ts';
import {healthRisk} from '../src/game/healthRisk.ts';
function fixture(){const g=new Game();g.reset(123456);g.enterIsland();g.world.heights.fill(4);g.state.buildings=[g.makeBld('townhall',0,38,0)];g.state.units=[];g.state.weather='clear';g.rebuildWalk();return g;}
const beast=(g,x,z)=>({id:g.id(),species:'goat',x,z,y:4,hp:2,maxHp:2,facing:0,vx:0,vz:0,wanderT:1,fly:0,scale:1,team:0,pen:-1,sex:'female'});
const herd=(g,x,z,n)=>{for(let k=0;k<n;k++)(g.state.livestock??=[]).push(beast(g,x+k*.3,z));};
test('clean dry village has no contamination',()=>{const g=fixture();for(let i=0;i<3;i++)g.spawnUnit('worker',38+i,38,0);const q=waterQuality(g,0);assert.equal(q.contamination,0);assert.equal(q.source,'open');});
test('livestock at open water foul it and raise illness risk; dry ground is not a bank',()=>{
 const g=fixture();for(let i=0;i<3;i++)g.spawnUnit('worker',38+i,38,0);const base=healthRisk(g,0);
 herd(g,60,60,12);
 assert.equal(waterQuality(g,0).animalsAtWater,0);
 g.world.heights.fill(g.waterAt(60,60)-1);
 const wet=waterQuality(g,0);
 assert.ok(wet.animalsAtWater>0);assert.ok(wet.contamination>0);
 const r=healthRisk(g,0);assert.ok(r.contamination>=wet.contamination-1e-9);assert.ok(r.multiplier>=base.multiplier);
});
test('a well or a cistern with water cuts the effect, cistern more',()=>{
 const g=fixture();g.world.heights.fill(g.waterAt(60,60)-1);herd(g,60,60,12);
 const open=waterQuality(g,0).contamination;assert.ok(open>0);
 const well=g.makeBld('well',10,10,0);well.build=1;g.state.buildings.push(well);
 const withWell=waterQuality(g,0);assert.equal(withWell.source,'well');assert.ok(withWell.contamination<open);
 const c=g.makeBld('cistern',-10,10,0);c.build=1;c.cisternLiters=1000;g.state.buildings.push(c);
 const withCis=waterQuality(g,0);assert.equal(withCis.source,'cistern');assert.ok(withCis.contamination<withWell.contamination);
 c.cisternLiters=0;assert.equal(waterQuality(g,0).source,'well');
});
test('overcrowded people alone foul open water a little; pure and deterministic',()=>{
 const g=fixture();const cap=g.popCap(0);for(let i=0;i<cap+8;i++)g.spawnUnit('worker',38+i%5,38+(i>>2),0);
 const a=waterQuality(g,0),b=waterQuality(g,0);assert.deepEqual(a,b);assert.ok(a.peopleCrowding>0);assert.ok(a.contamination>0&&a.contamination<=WATER_QUALITY_RULES.weights.people+1e-9);
});
