// The steps from grumbling to leaving: one warned step a review, and a step back only when things are clearly better.
import test from 'node:test';import assert from 'node:assert/strict';
import {stageFor,pressureFromAllegiance,evaluateHall} from '../src/game/settlements/terms.ts';
import {STAGES} from '../src/game/breakaways.ts';
import {rng,randomView} from './settlements-fixture.mjs';

test('grumbling at 45, holding back at 20, leaving only at nothing; the shown share and the pressure are one number',()=>{
 assert.equal(stageFor('loyal',46),'loyal');assert.equal(stageFor('loyal',45),'restive');assert.equal(stageFor('restive',21),'restive');assert.equal(stageFor('restive',20),'autonomous');
 assert.equal(stageFor('autonomous',1),'autonomous');assert.equal(stageFor('autonomous',0),'breakaway');assert.equal(stageFor('breakaway',5),'autonomous');assert.equal(pressureFromAllegiance(65),.35);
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

test('a town that has begun to grumble needs ten more than the mark to be calm again',()=>{
 assert.equal(stageFor('restive',50),'restive');assert.equal(stageFor('restive',55),'restive');assert.equal(stageFor('restive',56),'loyal');
 assert.equal(stageFor('autonomous',30),'autonomous');assert.equal(stageFor('autonomous',31),'restive');
});

test('a tracked hall in a real evaluation feeds the machine; an untracked one stays loyal',()=>{
 const r=rng(9);for(let i=0;i<60;i++){const ev=evaluateHall(randomView(r),{load:3,capacity:3});const next=stageFor('loyal',ev.allegiance);if(!ev.tracked)assert.equal(next,'loyal');}
});
