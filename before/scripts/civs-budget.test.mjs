// C2 civs-budget: cost of the civs tick hook per sim step, measured on a settled worldgen-21 world.
// Prints BUDGET lines. Ceilings are loose (CI machines vary); targets are in the design's section 9.
import test from 'node:test';import assert from 'node:assert/strict';
import {seeded,world} from './civs-fixture.mjs';
import {tickCivs,CIVS_RUNTIME} from '../src/game/civs/runtime.ts';
import {ARRIVAL_RULES} from '../src/game/civs/arrivals.ts';

test('the civs hook: mean per step, worst review step, worst season step',{timeout:300000},()=>{seeded(81,()=>{
 const g=world(12,{warm:60}),s=g.state,dt=1/3,steps=Math.ceil(4*ARRIVAL_RULES.seasonSeconds/dt);
 const t0=s.time;let total=0,worstReview=0,worstSeason=0,worstPlain=0,worstLanding=0;
 for(let i=0;i<steps;i++){
  const prev=s.time,landed=s.civs.arrivals;s.time+=dt;const a=performance.now();tickCivs(g,dt);const ms=performance.now()-a;total+=ms;
  const season=Math.floor(s.time/ARRIVAL_RULES.seasonSeconds)!==Math.floor(prev/ARRIVAL_RULES.seasonSeconds);
  const review=Math.floor(s.time/CIVS_RUNTIME.reviewWindowSeconds)!==Math.floor(prev/CIVS_RUNTIME.reviewWindowSeconds);
  if(s.civs.arrivals!==landed)worstLanding=Math.max(worstLanding,ms);else if(season)worstSeason=Math.max(worstSeason,ms);else if(review)worstReview=Math.max(worstReview,ms);else worstPlain=Math.max(worstPlain,ms);
 }
 s.time=t0;
 const mean=total/steps;
 console.log(`BUDGET civs mean ${mean.toFixed(4)} ms/step, plain step worst ${worstPlain.toFixed(4)} ms, review step worst ${worstReview.toFixed(3)} ms, season step worst ${worstSeason.toFixed(2)} ms, landing step worst ${worstLanding.toFixed(2)} ms over ${steps} steps`);
 assert.ok(worstPlain<2,`a step with no window crossing does next to nothing (${worstPlain} ms, garbage collection included)`);assert.ok(worstLanding<80,`landing ${worstLanding}`);
 assert.ok(mean<.1,`mean ${mean}`);assert.ok(worstReview<10,`review ${worstReview}`);assert.ok(worstSeason<80,`season ${worstSeason}`);
 assert.ok(s.civs.records.length>0);
});});
