// S1: Allegiance maps onto the breakaways.ts stage machine unchanged: stageStep(current, 1 - allegiance/100), one warned stage per review.
import test from 'node:test';import assert from 'node:assert/strict';
import {stageFor,pressureFromAllegiance,evaluateHall} from '../src/game/settlements/terms.ts';
import {stageStep,STAGES,BREAKAWAY_RULES} from '../src/game/breakaways.ts';
import {rng,randomView} from './settlements-fixture.mjs';

test('stageFor is exactly stageStep on pressure 1 - allegiance/100',()=>{
 for(const cur of STAGES)for(let a=0;a<=100;a+=2.5)assert.equal(stageFor(cur,a),stageStep(cur,1-a/100),`${cur} ${a}`);
 assert.equal(pressureFromAllegiance(65),.35);
});

test('no hall moves more than one stage per review, whatever Allegiance does',()=>{
 const r=rng(3);
 for(let run=0;run<200;run++){
  let st='loyal';
  for(let i=0;i<40;i++){const a=r()<.3?(r()<.5?0:100):r()*100,next=stageFor(st,a);assert.ok(Math.abs(STAGES.indexOf(next)-STAGES.indexOf(st))<=1,`${st}->${next} at ${a}`);st=next;}
 }
});

test('a collapse from 100 to 0 passes restive and autonomous before breakaway, one review at a time',()=>{
 let st='loyal';const seen=[];for(let i=0;i<6;i++){st=stageFor(st,0);seen.push(st);}
 assert.deepEqual(seen,['restive','autonomous','breakaway','breakaway','breakaway','breakaway']);
});

test('hysteresis: Allegiance must recover past the stage threshold plus the down margin to step back',()=>{

 // restive begins at pressure .35 (allegiance 65); it holds until pressure is below .25 (allegiance above 75)
 assert.equal(stageFor('loyal',65),'restive');assert.equal(stageFor('restive',66),'restive');assert.equal(stageFor('restive',74),'restive');
 assert.equal(stageFor('restive',76),'loyal');
 assert.equal(stageFor('autonomous',50),'autonomous');assert.equal(stageFor('autonomous',54),'autonomous');assert.equal(stageFor('autonomous',56),'restive');
});

test('a tracked hall in a real evaluation feeds the machine; an untracked one stays loyal',()=>{
 const r=rng(9);for(let i=0;i<60;i++){const ev=evaluateHall(randomView(r),{load:3,capacity:3});const next=stageFor('loyal',ev.allegiance);if(!ev.tracked)assert.equal(next,'loyal');}
});
