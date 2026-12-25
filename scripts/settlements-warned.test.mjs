// S2: a player hall moves at most one warned stage per review; it cannot leave without passing restive, autonomous and an expired
// decision; stage effects (building refusal, levy) follow the stage; nothing happens when state.settlements is absent.
import test from 'node:test';import assert from 'node:assert/strict';
import {reviewHall,tickSettlements,softTargetModifier} from '../src/game/settlements/runtime.ts';
import {settlementsBuildRefusal,levyStep} from '../src/game/settlements/effects.ts';
import {STAGES,BREAKAWAY_RULES} from '../src/game/breakaways.ts';
import {realmFixture,strain} from './settlements-runtime-fixture.mjs';

const strained=()=>strain(realmFixture({capResidents:2,farResidents:12,levy:3,request:{realmVersion:1}}));
test('one warned stage per review, a decision at breakaway, and the hall leaves only when the decision expires',()=>{
 const{g,far,rec}=strained(),seen=[rec().stage];
 for(let i=0;i<5;i++){g.state.time+=BREAKAWAY_RULES.reviewSeconds;const out=reviewHall(g,rec());if(seen.at(-1)!==rec().stage)seen.push(rec().stage);
  assert.equal(out.evaluation.allegiance,0);
  const sum=out.evaluation.terms.reduce((n,t)=>n+t.value,0);assert.ok(Math.abs(out.evaluation.sum-Math.round(sum*10)/10)<1e-6);}
 assert.deepEqual(seen,['loyal','restive','autonomous','breakaway']);
 for(let i=1;i<seen.length;i++)assert.equal(STAGES.indexOf(seen[i])-STAGES.indexOf(seen[i-1]),1);
 const d=rec().decision;assert.ok(d,'decision filed');assert.ok(g.state.realm.reports.some(r=>r.id===d.reportId&&r.severity==='decision'));
 g.state.time=d.expiresAt-1;reviewHall(g,rec());assert.equal(g.state.buildings.find(b=>b.id===far.id).team,0,'still attached before expiry');
 const n=g.state.tribes.length;g.state.time=d.expiresAt;const out=reviewHall(g,rec());assert.equal(out.left,true);
 assert.equal(g.state.buildings.find(b=>b.id===far.id).team,n);assert.equal(g.state.settlements.departed.at(-1).how,'expired');
});
test('autonomous: building orders remain available until breakaway; the levy stops; rivals see a softer target',()=>{
 const{g,far,rec}=strained();
 assert.equal(settlementsBuildRefusal(g,far.x+20,far.z),null);assert.equal(levyStep(rec()),3);assert.equal(softTargetModifier(g,1,0),0);
 rec().stage='restive';assert.equal(levyStep(rec()),2,'restive: one step lighter');
 rec().stage='autonomous';assert.equal(settlementsBuildRefusal(g,far.x+20,far.z),null);
 rec().stage='breakaway';
 assert.match(g.placementIssue('hut',far.x+20,far.z+20,0)??'',/broken away/);
 rec().stage='autonomous';
 assert.equal(settlementsBuildRefusal(g,far.x+200,far.z),null,'outside its reach');assert.equal(levyStep(rec()),0);
 assert.ok(softTargetModifier(g,1,0)>0);assert.equal(softTargetModifier(g,1,2),0,'only the player as target');
 rec().resolution='tributary';assert.equal(levyStep(rec()),1,'a tributary pays a light levy');
});
test('the tick reviews one hall per step at most once per review window and is inert without state.settlements',()=>{
 const{g,rec}=strained();const t0=g.state.time;
 tickSettlements(g);assert.equal(rec().reviewedAt,t0);const first=rec().stage;
 g.state.time+=1;tickSettlements(g);assert.equal(rec().reviewedAt,t0,'not again inside the window');assert.equal(rec().stage,first);
 g.state.time+=BREAKAWAY_RULES.reviewSeconds;tickSettlements(g);assert.equal(rec().reviewedAt,g.state.time);
 delete g.state.settlements;const before=JSON.stringify(g.state);tickSettlements(g);assert.equal(JSON.stringify(g.state),before);
 assert.equal(settlementsBuildRefusal(g,0,0),null);assert.equal(softTargetModifier(g,1,0),0);
});
