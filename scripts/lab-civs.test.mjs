import test from 'node:test';
import assert from 'node:assert/strict';
import {seeded,world} from './civs-fixture.mjs';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
test('lab lands multiple real societies and refuses live game',()=>seeded(21,()=>{
 const g=world(2,{warm:0}),send=()=>applyEngineCommand(g,{kind:'lab-civs',strength:'Strong',count:2},{selectedUnitIds:[]});
 assert.equal(send().accepted,false);g.testMode=true;
 const n=g.state.tribes.length,r=send();assert.ok(r.accepted,r.reason);
 assert.equal(g.state.tribes.length,n+2,r.reason);
 for(const t of g.state.tribes.slice(n)){assert.equal(g.state.units.filter(u=>u.team===t.id).length,13);assert.ok(g.state.buildings.some(b=>b.team===t.id&&b.type==='townhall'));}
}));
test('world tools change the ordinary village without starting a copy',()=>seeded(21,()=>{
 const g=world(2,{warm:0}),send=cmd=>applyEngineCommand(g,cmd);
 const state=g.state;
 for(const cmd of [{kind:'world-weather',weather:'rain'},{kind:'world-conflict',conflict:'quiet'},{kind:'world-action',action:'supplies'},{kind:'world-reveal',enabled:true},{kind:'world-reveal',enabled:false},{kind:'world-civs',strength:'Strong',count:1}]){
  const result=send(cmd);assert.ok(result.accepted,result.reason);
 }
 assert.equal(g.state.weather,'rain');assert.equal(g.state.conflict,'quiet');
 assert.equal(g.state,state);assert.equal(g.testMode,false);assert.equal(g.revealMap,false);
 assert.equal(send({kind:'world-action',action:'unknown'}).accepted,false);
}));
