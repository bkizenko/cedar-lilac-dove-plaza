import test from 'node:test';
import assert from 'node:assert/strict';
import {seeded,world} from './civs-fixture.mjs';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
test('peoples can be landed by hand well past the natural number, live and save',()=>seeded(21,()=>{
 const g=world(2,{warm:0}),before=g.state.tribes.length;let last;
 for(let i=0;i<6;i++)last=applyEngineCommand(g,{kind:'world-civs',strength:'Weak',count:4});
 const n=g.state.tribes.length;assert.ok(n>Math.max(16,before),`${n} peoples: ${last.reason}`);
 applyEngineCommand(g,{kind:'world-reveal',enabled:true});
 for(let i=0;i<40;i++)g.step(.25);
 assert.equal(decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))).state.tribes.length,n);
}));
