import test from 'node:test';import assert from 'node:assert/strict';
import {requestWaterNavigation,tickWaterNavigationPreparation,WATER_NAVIGATION_RULES} from '../src/game/waterTravel.ts';
import {Game} from '../src/game/sim.ts';
import {referenceWaterNavigation} from './helpers/water-navigation-reference.mjs';
// PERF2: shared-routes worlds (flowFieldVersion 1) prepare water navigation on a simulated-time step budget, so the tick at which it is published no longer depends on how fast the machine is.
class Fixture{
 solidBuilding(b){return Game.prototype.solidBuilding.call(this,b);}
 constructor(n,options){this.width=n;this.rev=1;this.world={size:96,waterY:.4,baseWaterY:.4,heights:new Float32Array(n*n),waterfalls:[]};this.state={time:0,walkDirty:false,buildings:[],excavations:[],worldOptions:options};this.walk=new Uint8Array(n*n);for(let z=0;z<n;z++)for(let x=0;x<n;x++){const at=z*n+x,h=(x>n*.45&&x<n*.55)?-2:(z>n*.8?8:3);this.world.heights[at]=h;this.walk[at]=h>.52?1:0;}}
 index(x,z){const n=this.width,s=this.world.size;return Math.max(0,Math.min(n-1,Math.floor((z+s/2)/s*n)))*n+Math.max(0,Math.min(n-1,Math.floor((x+s/2)/s*n)));}
 height(x,z){return this.world.heights[this.index(x,z)]-(this.state.excavations.length&&Math.abs(x)<8&&Math.abs(z)<8?4:0);}
 waterAt(x,z){return Math.max(this.world.waterY,(this.world.waterHeights?.[this.index(x,z)]??this.world.baseWaterY)+this.world.waterY-this.world.baseWaterY);}
 terrainRevision(){return this.state.excavations.length;}
 navigationRevision(){return this.rev;}
 rebuildWalk(){this.rev++;this.walk=this.walk.slice();this.state.walkDirty=false;}
}
/** Ticks (each 0.05 s of simulated time) until the request is ready, under a clock that advances `msPerRead` on every read. */
function ticksToReady(t,options,msPerRead){
 let now=100;const mock=t.mock.method(performance,'now',()=>now+=msPerRead);
 try{const g=new Fixture(128,options);let result=requestWaterNavigation(g,true);let ticks=0;
  for(;ticks<5000&&result.status==='pending';ticks++){g.state.time+=.05;now+=16;tickWaterNavigationPreparation(g);result=requestWaterNavigation(g,true);}
  assert.equal(result.status,'ready');return {ticks,navigation:result.navigation,g};}
 finally{mock.mock.restore();}
}
test('flowFieldVersion 1 publishes water navigation on the same tick whatever the wall clock does, and the grid is exact',t=>{
 const fast=ticksToReady(t,{flowFieldVersion:1},.0001),slow=ticksToReady(t,{flowFieldVersion:1},.5);
 assert.equal(fast.ticks,slow.ticks,'machine speed does not change when the route is ready');
 assert.ok(fast.ticks>1,'the work is spread over several ticks');
 const expected=referenceWaterNavigation(fast.g,true);
 assert.deepEqual(fast.navigation.grid,expected.grid);assert.deepEqual(fast.navigation.labels,expected.labels);
 assert.deepEqual(slow.navigation.grid,expected.grid);
 assert.ok(WATER_NAVIGATION_RULES.maximumStepsPerCall>0);
});
test('older worlds keep the wall-clock slice',t=>{
 const fast=ticksToReady(t,undefined,.0001),slow=ticksToReady(t,undefined,.5);
 assert.ok(slow.ticks>fast.ticks,'a slower machine needs more ticks in the legacy 2 ms slice');
});
