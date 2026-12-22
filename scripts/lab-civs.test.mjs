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
