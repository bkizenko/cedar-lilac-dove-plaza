// S1: administrative capacity = 2 + governors + law code; each hall beyond it costs EVERY hall 6 points, to -24; a governor restores it.
import test from 'node:test';import assert from 'node:assert/strict';
import {adminCapacity,hallLoad,hallsBeyond,overstretchPull,hearthCeiling,hearthCapacity,isCrowded,OVERSTRETCH_RULES} from '../src/game/settlements/capacity.ts';
import {computeTerms} from '../src/game/settlements/terms.ts';
import {baseView} from './settlements-fixture.mjs';
const halls=(n,charter='colony',residents=10)=>Array.from({length:n},()=>({charter,residents}));
const over=(load,cap,charter='colony')=>computeTerms(baseView({charter}),{load,capacity:cap}).find(t=>t.id==='overstretch').value;

test('capacity is 2 plus seated governors plus one for the law code',()=>{
 assert.equal(adminCapacity(0,false),2);assert.equal(adminCapacity(3,false),5);assert.equal(adminCapacity(1,true),4);assert.equal(adminCapacity(-2,false),2);
});

test('adding a hall beyond capacity lowers every other hall by exactly 6; seating a governor restores it',()=>{
 const cap=adminCapacity(0,false);
 const at=hallLoad(halls(2)),past=hallLoad(halls(3));
 assert.equal(over(at,cap),0);assert.equal(over(past,cap),-OVERSTRETCH_RULES.perHall);
 assert.equal(over(hallLoad(halls(4)),cap),-12);
 // every existing hall feels the same drop, whatever its own place in the list
 for(const k of [1,2,3])assert.equal(over(past,cap),-6,`hall ${k}`);
 // seat a governor: capacity 3, the third hall is back inside
 assert.equal(over(past,adminCapacity(1,false)),0);
 assert.equal(over(past,adminCapacity(0,true)),0);
});

test('the pull stops at -24 however many halls',()=>{
 const cap=2;for(const n of [6,7,12,40])assert.equal(over(hallLoad(halls(n)),cap),-24,String(n));
 assert.equal(hallsBeyond(7,2),5);
});

test('a chartered town counts half in the load and feels half; outposts under 6 residents and daughter cities do not count',()=>{
 assert.equal(hallLoad(halls(2,'town')),1);assert.equal(hallLoad(halls(4,'town')),2);
 assert.equal(over(hallLoad(halls(3,'colony')),2,'town'),-3);
 assert.equal(hallLoad(halls(5,'outpost',5)),0);assert.equal(hallLoad(halls(2,'outpost',6)),2);assert.equal(hallLoad(halls(9,'daughter',30)),0);
 // 2 colonies + 1 town = 2.5 load on capacity 2: half a hall past the line still costs a step
 assert.equal(hallsBeyond(2.5,2),1);
});

test('releasing a hall (daughter) lifts the pull from the rest',()=>{
 const cap=2,before=hallLoad(halls(3)),after=hallLoad(halls(2));
 assert.ok(over(after,cap)>over(before,cap));assert.equal(overstretchPull(after,cap,'colony'),0);
});

test('hearth capacity: housing up to a ceiling that starts at 24 and rises with improvements and government',()=>{
 assert.equal(hearthCeiling(0,0),24);assert.equal(hearthCeiling(2,1),30);assert.equal(hearthCeiling(99,99),48);
 assert.equal(hearthCapacity(40,24),24);assert.equal(hearthCapacity(10,24),10);assert.equal(hearthCapacity(-3,24),0);
 assert.ok(isCrowded(24,24));assert.ok(!isCrowded(23,24));assert.ok(!isCrowded(0,0));
});
