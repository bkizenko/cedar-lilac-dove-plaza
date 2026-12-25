// How many towns a ruler can look after: 2 + governors + law code. Beyond that every town is heard less; a governor or letting one go restores it.
import test from 'node:test';import assert from 'node:assert/strict';
import {adminCapacity,hallLoad,hallsBeyond,hearthCeiling,hearthCapacity,isCrowded} from '../src/game/settlements/capacity.ts';
import {evaluateHall} from '../src/game/settlements/terms.ts';
import {baseView} from './settlements-fixture.mjs';
const halls=(n,charter='colony',residents=10)=>Array.from({length:n},()=>({charter,residents}));
const feel=(load,capacity,charter='colony')=>evaluateHall(baseView({charter,walk:300,years:12}),{load,capacity}).allegiance;

test('capacity is 2 plus seated governors plus one for the law code',()=>{
 assert.equal(adminCapacity(0,false),2);assert.equal(adminCapacity(3,false),5);assert.equal(adminCapacity(1,true),4);assert.equal(adminCapacity(-2,false),2);
});

test('one town too many loosens every town; a governor or the law code restores it',()=>{
 const cap=adminCapacity(0,false),at=hallLoad(halls(2)),past=hallLoad(halls(3));
 assert.equal(feel(at,cap),feel(0,cap));assert.ok(feel(past,cap)<feel(at,cap));assert.ok(feel(hallLoad(halls(6)),cap)<feel(past,cap));
 assert.equal(feel(past,adminCapacity(1,false)),feel(at,cap));assert.equal(feel(past,adminCapacity(0,true)),feel(at,cap));
});

test('a self-governing town asks for half the attention; small outposts and daughter cities for none',()=>{
 assert.equal(hallLoad(halls(2,'town')),1);assert.equal(hallLoad(halls(4,'town')),2);assert.equal(hallLoad(halls(5,'outpost',5)),0);assert.equal(hallLoad(halls(2,'outpost',6)),2);assert.equal(hallLoad(halls(9,'daughter',30)),0);
 assert.equal(hallsBeyond(7,2),5);assert.equal(hallsBeyond(2.5,2),1);
});

test('letting one town go helps the rest',()=>{assert.ok(feel(hallLoad(halls(2)),2)>feel(hallLoad(halls(3)),2));});

test('hearth capacity: housing up to a ceiling that starts at 24 and rises with improvements and government',()=>{
 assert.equal(hearthCeiling(0,0),24);assert.equal(hearthCeiling(2,1),30);assert.equal(hearthCeiling(99,99),48);
 assert.equal(hearthCapacity(40,24),24);assert.equal(hearthCapacity(10,24),10);assert.equal(hearthCapacity(-3,24),0);
 assert.ok(isCrowded(24,24));assert.ok(!isCrowded(23,24));assert.ok(!isCrowded(0,0));
});
