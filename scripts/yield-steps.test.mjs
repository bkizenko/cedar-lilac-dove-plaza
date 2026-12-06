// Restart / New game must never block the page: world creation and the scene rebuild run as interruptible steps.
// Run to the end they are the same code as the plain functions (same output, same Math.random draws); sliced they yield often.
import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {Game} from '../src/game/sim.ts';
import {generateMapWorld,generateMapWorldSteps} from '../src/game/mapgen/index.ts';
import {runSliced} from '../src/game/runSliced.ts';
import {drainSteps,scaleSteps} from '../src/game/steps.ts';
import {loadProgress} from '../src/game/loadProgress.ts';
const hash=v=>createHash('sha256').update(JSON.stringify(v,(k,x)=>x instanceof Float32Array||x instanceof Uint8Array||x instanceof Int32Array||x instanceof Uint16Array?Array.from(x):typeof x==='function'?undefined:x)).digest('hex');
const REQUEST={preset:'river-valley',size:1040,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,startSiteVersion:1};
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function withSeededRandom(seed,fn){const real=Math.random;Math.random=mulberry(seed);try{return fn();}finally{Math.random=real;}}

test('world generation steps: many yields, progress in 0..1, and the world is identical to the one-shot function',()=>{
  const a=generateMapWorld(4242,REQUEST);
  const it=generateMapWorldSteps(4242,REQUEST);let yields=0,min=1,max=0;let r;
  while(!(r=it.next()).done){yields++;min=Math.min(min,r.value);max=Math.max(max,r.value);}
  assert.ok(yields>=100,`expected at least 100 yield points, got ${yields}`);
  assert.ok(min>=0&&max<=1,`progress out of range ${min}..${max}`);
  assert.equal(hash(r.value),hash(a),'stepped world differs from the one-shot world');
});

test('Game.resetSteps equals Game.reset (same state, same Math.random draws) and yields between stages',()=>{
  const args=[4242,21,{...REQUEST,difficulty:'normal'}];
  let yields=0;
  // stepped first, so it generates the world itself (the one-shot run after it is served by the per-session world memo, which must equal a fresh build)
  const two=withSeededRandom(7,()=>{const g=new Game();const it=g.resetSteps(...args);let r;while(!(r=it.next()).done)yields++;return g;});
  const one=withSeededRandom(7,()=>{const g=new Game();g.reset(...args);return g;});
  assert.ok(yields>=100,`expected at least 100 yield points, got ${yields}`);
  assert.equal(hash(two.state),hash(one.state),'state differs');
  assert.equal(hash(two.world),hash(one.world),'world differs');
});

test('runSliced: no slice runs past the budget by more than one step; progress only goes forward; it can be cancelled',async()=>{
  let clock=0;const now=()=>clock;
  function*job(){for(let i=0;i<100;i++){clock+=3;yield i/100;}return 'done';}
  const slices=[];const seen=[];
  const out=await runSliced(job(),{budgetMs:8,now,yieldTurn:async()=>{},paint:async()=>{},onProgress:f=>seen.push(f),onSlice:ms=>slices.push(ms)});
  assert.equal(out,'done');
  assert.ok(Math.max(...slices)<=8+3,`slice ${Math.max(...slices)} ms is over budget plus one step`);
  assert.ok(slices.length>=30,'work was split into many slices');
  assert.deepEqual(seen,[...seen].sort((x,y)=>x-y));
  let n=0;const stopped=await runSliced(job(),{budgetMs:8,now,yieldTurn:async()=>{},paint:async()=>{},cancelled:()=>++n>10});
  assert.equal(stopped,undefined);
});

test('scaleSteps maps a sub-job into its range and returns its value',()=>{
  function*sub(){yield 0;yield 0.5;yield 1;return 7;}
  const seen=[];const it=scaleSteps(sub(),0.2,0.6);let r;while(!(r=it.next()).done)seen.push(r.value);
  assert.deepEqual(seen.map(v=>+v.toFixed(3)),[0.2,0.4,0.6]);assert.equal(r.value,7);
  assert.equal(drainSteps(sub()),7);
});

test('loadProgress.advance moves the bar inside the running stage and never backwards',()=>{
  loadProgress.start('new');loadProgress.reach('terrain');const a=loadProgress.get().progress;
  loadProgress.advance(.9);const b=loadProgress.get().progress;assert.ok(b>a);
  loadProgress.advance(.1);assert.equal(loadProgress.get().progress,b);
  loadProgress.reach('populate');assert.ok(loadProgress.get().progress>=b);
  loadProgress.finish();assert.equal(loadProgress.get().progress,1);loadProgress.reset();
});
