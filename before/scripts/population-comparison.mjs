// Both versions run from separate source trees with the same workload and RNG.
// Supply a clean archival copy of the baseline in .play/population-dec24/base.
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame} from '../src/game/persistence.ts';
import {populate} from './population-fixture.mjs';
import {performance} from 'node:perf_hooks';
import {isDeepStrictEqual} from 'node:util';
const base=new URL('../.play/population-dec24/base/src/game/',import.meta.url);
const {Game:Old}=await import(new URL('sim.ts',base));
const {encodeGame:previous}=await import(new URL('persistence.ts',base));
const count=800;
function run(GameType,encode){
 const g=new GameType();
 populate(g,count);
 g.state.paused=false;
 for(let i=0;i<60;i++)g.step(1/30);
 const b=g.workBoard,assign=b.assign;
 let calls=0,assignMs=0;
 b.assign=function(...args){
   const t=performance.now();
   try{return assign.apply(this,args);}
   finally{assignMs+=performance.now()-t;calls++;}
 };
 const start=performance.now();
 for(let i=0;i<210;i++)g.step(1/30);
 const totalMs=performance.now()-start;
 assert.deepEqual(g.simulationErrors,[]);
 const state=JSON.stringify(encode(g));
 return {state,result:{calls,assignMs,totalMs,clock:g.state.time,random:Math.random()}};
}
for(let trial=1;trial<=6;trial++){
 const a=trial%2===1;
 const first=a?run(Old,previous):run(Game,encodeGame);
 const second=a?run(Game,encodeGame):run(Old,previous);
 const [before,after]=a?[first,second]:[second,first];
 assert.ok(isDeepStrictEqual(before.state,after.state),'serialized state differs');
 assert.equal(before.result.random,after.result.random);
 assert.equal(before.result.calls,after.result.calls);
 console.log(JSON.stringify({trial,baselineFirst:a,bytes:Buffer.byteLength(before.state),before:before.result,after:after.result}));
}
