// S1: each charter's bonus and limits apply; a daughter city is never tracked.
import test from 'node:test';import assert from 'node:assert/strict';
import {CHARTER_DEFS,isTracked,effectiveLevy,OUTPOST_POLITICS_RESIDENTS} from '../src/game/settlements/charters.ts';
import {evaluateHall,computeTerms} from '../src/game/settlements/terms.ts';
import {sanitizeHallRecord,CHARTERS} from '../src/game/settlements/schema.ts';
import {baseView} from './settlements-fixture.mjs';
const ctx={load:2,capacity:2};
const term=(v,id,c=ctx)=>computeTerms(v,c).find(t=>t.id===id).value;

test('four charters; a chartered town is +10 and the others carry no bonus',()=>{
 assert.deepEqual([...CHARTERS],['colony','town','outpost','daughter']);
 assert.equal(term(baseView({charter:'town'}),'charter'),10);for(const c of ['colony','outpost'])assert.equal(term(baseView({charter:c,residents:10}),'charter'),0);
});

test('levy limits: colony up to heavy, town up to light, outpost none',()=>{
 assert.equal(effectiveLevy('colony',3),3);assert.equal(effectiveLevy('town',3),1);assert.equal(effectiveLevy('town',0),0);assert.equal(effectiveLevy('outpost',2),0);assert.equal(effectiveLevy('daughter',3),0);
 assert.equal(term(baseView({charter:'town',levy:3}),'levy'),-4);assert.equal(term(baseView({charter:'outpost',residents:8,levy:3}),'levy'),0);assert.equal(term(baseView({charter:'colony',levy:3}),'levy'),-18);
 assert.match(computeTerms(baseView({charter:'outpost',residents:8,levy:3}),ctx).find(t=>t.id==='levy').cause,/charter/);
});

test('overstretch counts in full for a colony and half for a town',()=>{
 const c={load:4,capacity:2};assert.equal(term(baseView({charter:'colony'}),'overstretch',c),-12);assert.equal(term(baseView({charter:'town'}),'overstretch',c),-6);
});

test('an outpost under 6 residents has no politics; at 6 it is tracked',()=>{
 assert.equal(OUTPOST_POLITICS_RESIDENTS,6);
 const small=evaluateHall(baseView({charter:'outpost',residents:5}),ctx);assert.equal(small.tracked,false);assert.deepEqual(small.terms,[]);assert.equal(small.allegiance,100);assert.equal(small.pressure,0);
 assert.equal(evaluateHall(baseView({charter:'outpost',residents:6}),ctx).tracked,true);
});

test('a daughter city is never tracked: no terms, full Allegiance, not saved as a hall record',()=>{
 for(const residents of [0,5,6,80]){assert.equal(isTracked('daughter',residents),false);const ev=evaluateHall(baseView({charter:'daughter',residents,routeMetres:2000,levy:3}),{load:50,capacity:2});
  assert.equal(ev.tracked,false);assert.equal(ev.terms.length,0);assert.equal(ev.allegiance,100);}
 assert.equal(sanitizeHallRecord({hall:4,charter:'daughter'}),null);
 assert.equal(CHARTER_DEFS.daughter.tracked,false);assert.equal(CHARTER_DEFS.daughter.maxLevy,0);
});

test('a chartered town far from home still holds better than a colony in the same place',()=>{
 const far={routeMetres:700,residents:12};
 const a=evaluateHall(baseView({...far,charter:'colony'}),{load:3,capacity:2}),b=evaluateHall(baseView({...far,charter:'town'}),{load:3,capacity:2});
 assert.ok(b.allegiance>a.allegiance+10);
});
