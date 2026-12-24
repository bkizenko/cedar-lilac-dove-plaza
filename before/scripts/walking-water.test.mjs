import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {waterSurfaceAt} from '../src/game/localWater.ts';
import {replaceLocalWaterBody} from '../src/game/indexedLocalWater.ts';
import {exactWaterMemoReport} from '../src/game/exactWaterMemo.ts';

function fixture(){
 const g=Object.create(Game.prototype);
 g.world={localWaterVersion:17,size:128,waterY:1,baseWaterY:1,waterBodies:[
  {kind:'lake',id:'lake',x:-18,z:0,rx:8,rz:6,surfaceY:3,shoreline:[{x:-26,z:-6},{x:-10,z:-6},{x:-10,z:6},{x:-26,z:6}]},
  {kind:'river',id:'river',width:6,surfaceVersion:2,startCap:'butt',endCap:'round',pts:[{x:-40,z:0,y:5},{x:0,z:0,y:4},{x:40,z:10,y:2}]},
  {kind:'river',id:'branch',width:4,pts:[{x:0,z:-40,y:7},{x:0,z:0,y:4}]},
 ],waterfalls:[{x:15,z:4,upperY:8,lowerY:2,width:4,dx:1,dz:0}]};
 return g;
}

function compare(g){
 for(const x of [-65,-64,-40,-26,-26+1e-9,-18,-10,0,1.5,15,40,64,65,NaN,Infinity]){
  for(const z of [-64,-6,-6+1e-9,-2,0,2,4,6,10,64,NaN,-Infinity]){
   assert.equal(g.waterAt(x,z),waterSurfaceAt(g.world,x,z));
  }
 }
}

test('walking probes match exact water through live weather, tide, shore and waterfall changes',()=>{
 const g=fixture(),w=g.world;
 assert.equal(g.waterAt(0,0),4);
 assert.equal(g.waterAt(52,52),1);
 compare(g);
 w.seaTideY=.75;
 assert.equal(g.waterAt(52,52),1.75);
 assert.equal(g.waterAt(0,0),4);
 w.waterY=2;
 assert.equal(g.waterAt(0,0),5);
 compare(g);
 w.waterfalls=[{...w.waterfalls[0],upperY:12,lowerY:9}];
 compare(g);
 replaceLocalWaterBody(w,'lake',{...w.waterBodies[0],surfaceY:13});
 assert.equal(g.waterAt(-18,0),14);
 compare(g);
 replaceLocalWaterBody(w,'lake',null);
 assert.ok(g.waterAt(-18,0)<14);
 w.size=96;
 compare(g);
 g.world=structuredClone(w);
 g.world.waterBodies=[];
 g.world.waterfalls=[];
 assert.equal(g.waterAt(0,0),2.75);
 compare(g);
});

test('fractional footsteps leave the shared exact-coordinate cache available for repeated terrain reads',()=>{
 const g=fixture(),w=g.world;
 const level=waterSurfaceAt(w,0,0),before=exactWaterMemoReport(w);
 for(let i=0;i<20000;i++)g.waterAt(i/2000,Math.sin(i));
 assert.deepEqual(exactWaterMemoReport(w),before);
 assert.equal(waterSurfaceAt(w,0,0),level);
 assert.equal(exactWaterMemoReport(w).hits,before.hits+1);
});

test('walking still sees live legacy raster edits',()=>{
 const g=fixture();
 g.world={localWaterVersion:16,size:128,waterY:0,waterHeights:new Float32Array(4).fill(2)};
 assert.equal(g.waterAt(0,0),2);
 g.world.waterHeights.fill(7);
 assert.equal(g.waterAt(0,0),7);
});
