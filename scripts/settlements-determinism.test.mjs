// S2: the runtime is deterministic: same seed and inputs give the same records; reviews read no clock and no Math.random.
import test from 'node:test';import assert from 'node:assert/strict';
import {mulberry32} from '../src/game/rng.ts';
import {reviewHall,tickSettlements} from '../src/game/settlements/runtime.ts';
import {realmFixture,strain} from './settlements-runtime-fixture.mjs';

const strained=()=>strain(realmFixture({capResidents:2,farResidents:12,levy:3,request:{realmVersion:1}}));
function run(){
 const random=Math.random;Math.random=mulberry32(0x5eed);
 try{const{g}=strained();for(let i=0;i<5;i++){g.state.time+=120;tickSettlements(g);}g.state.time+=400;tickSettlements(g);
  return JSON.stringify({s:g.state.settlements,tribes:g.state.tribes.length,teams:g.state.buildings.map(b=>[b.id,b.team])});}
 finally{Math.random=random;}
}
test('same seed, same records (through stages, decision, expiry and secession)',()=>{const a=run(),b=run();assert.equal(a,b);assert.match(a,/"departed"/);});
test('a review uses neither Math.random nor the wall clock',()=>{
 const{g,rec}=strained(),random=Math.random,now=Date.now,perf=performance.now;
 Math.random=()=>{throw new Error('Math.random in review');};Date.now=()=>{throw new Error('Date.now in review');};
 try{for(let i=0;i<5;i++){g.state.time+=120;reviewHall(g,rec());}assert.equal(rec().stage,'breakaway');}
 finally{Math.random=random;Date.now=now;performance.now=perf;}
});
