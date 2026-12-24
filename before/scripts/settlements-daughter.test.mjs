// S2: founding a daughter city: an independent society with the same (daughter) language, a truce and a standing trade link;
// until it can stand it is not tracked and adds no overstretch.
import test from 'node:test';import assert from 'node:assert/strict';
import {setHallCharter,foundDaughterCity} from '../src/game/settlements/daughter.ts';
import {reviewHall,realmContext,residentCounts} from '../src/game/settlements/runtime.ts';
import {levyStep} from '../src/game/settlements/effects.ts';
import {teamGenome} from '../src/game/languages/drift.ts';
import {realmFixture,totals} from './settlements-runtime-fixture.mjs';

test('a hall chartered as a daughter city leaves at its review as a friendly society that speaks the same tongue and trades',()=>{
 const{g,far,rec}=realmFixture({request:{languagesVersion:1}});
 const load=realmContext(g,g.state.settlements,residentCounts(g)).load;assert.equal(load,1);
 assert.equal(setHallCharter(g,far.id,'daughter').ok,true);assert.equal(rec().intent,'daughter');assert.equal(levyStep(rec()),0);
 assert.equal(realmContext(g,g.state.settlements,residentCounts(g)).load,0,'a daughter-to-be adds no overstretch');
 const n=g.state.tribes.length,before=totals(g,[0]);g.state.time+=10;
 const out=reviewHall(g,rec());assert.equal(out.left,true);
 const t=g.tribe(n);assert.equal(g.state.buildings.find(b=>b.id===far.id).team,n);
 assert.equal(t.hostile,false);assert.ok(t.compactUntil>g.state.time,'truce');assert.ok(t.trust>=.6,'high trust');
 const route=g.state.routes.find(r=>r.team===n);assert.ok(route,'standing trade link');assert.equal(route.rival,t.name);
 const L=g.state.languages,now=g.state.time;assert.deepEqual(teamGenome(L,n,g.state.seed,now).feats,teamGenome(L,0,g.state.seed,now).feats,'same language at founding');
 assert.equal(g.state.settlements.departed.at(-1).how,'daughter');assert.ok(!g.state.settlements.halls.some(h=>h.hall===far.id),'never tracked afterwards');
 const after=totals(g,[0,n]);for(const k of['food','wood','stone'])assert.ok(Math.abs(after[k]-before[k])<1e-6,'first stores come from the player, nothing created');
});
test('a daughter city needs enough free residents; until then it waits and nothing changes',()=>{
 const{g,far,farPeople,rec}=realmFixture({farResidents:3});setHallCharter(g,far.id,'daughter');
 const r=foundDaughterCity(g,far.id);assert.equal(r.ok,false);assert.match(r.reason,/free residents/);
 assert.equal(reviewHall(g,rec()).skipped,'daughter pending');assert.equal(farPeople.every(u=>u.team===0),true);
});
test('charters: regrant and limits',()=>{
 const{g,far,cap,rec}=realmFixture({levy:3});
 assert.equal(setHallCharter(g,cap.id,'town').ok,false,'the capital has no charter');
 assert.equal(setHallCharter(g,far.id,'town').ok,true);assert.equal(rec().charter,'town');assert.equal(rec().levy,1,'town levy at most light');
});
