import test from 'node:test';
import assert from 'node:assert/strict';
import {RuntimeProfile} from '../src/game/runtimeProfile.ts';
test('draws and callbacks remain distinct, with input and real throughput at selected speed',()=>{
 const p=new RuntimeProfile(()=>0),m=p.presentation;
 for(let i=0;i<=100;i++){
  p.frame(i*10);
  if(i===1){m.input(7);m.input(13);}
  if(!(i%4))m.submitted(i*10,i*.035,8);
 }
 const r=p.report();assert.equal(r.frames.fps,100);assert.equal(r.drawn.fps,25);
 assert.equal(r.drawn.input.medianMs,33);assert.equal(r.drawn.input.samples,1);
 assert.equal(r.drawn.speed,8);assert.ok(Math.abs(r.drawn.simRate-3.5)<.001);
 m.interrupt();m.submitted(10000,59,4);assert.equal(m.report().stalls,0);assert.equal(m.report().simRate,0);
 m.submitted(11000,63,4);assert.equal(m.report().simRate,4);assert.equal(m.report().stalls,1);
 p.reset();assert.equal(m.report().samples,0);assert.equal(m.report().input.samples,0);
});
test('bounded nearest-rank percentiles retain spikes, reject bad clocks, exclude paused throughput',()=>{
 const p=new RuntimeProfile(),m=p.presentation;let t=0;
 for(let i=0;i<=1000;i++)m.submitted(t+=i%100<2?120:16,i,1);
 m.submitted(NaN,0,0);m.submitted(t-1,0,0);
 assert.equal(m.report().samples,600);assert.equal(m.report().p95Ms,16);assert.equal(m.report().p99Ms,120);
 assert.equal(m.report().stalls,12);m.submitted(t+16,0,0);assert.equal(m.report().simRate,0);
});
