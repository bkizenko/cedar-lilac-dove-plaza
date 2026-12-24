// C1 civ phases (test civs-phase): one step per review, hysteresis on every threshold, collapsed is terminal.
import test from 'node:test';import assert from 'node:assert/strict';
import {stepPhase,reviewCiv,ensureRecord,recoverWeight,civLine,PHASE_RULES as R,emptyCivsState} from '../src/game/civs/index.ts';

const ctx=(sinceSeconds=1e6,dead=false)=>({sinceSeconds,dead});
const healthy={foodSeconds:900,housing:.6,unrest:5,weariness:0,legitimacy:80,halls:3,peakHalls:3,pop:30};
const doomed={foodSeconds:0,housing:1.3,unrest:100,weariness:100,legitimacy:0,halls:0,peakHalls:4,pop:5};

test('settled declines below the line and comes back only above a higher one (hysteresis)',()=>{
 assert.equal(stepPhase('settled',R.declineBelow-.01,0,ctx()),'declining');
 assert.equal(stepPhase('settled',R.declineBelow+.01,0,ctx()),'settled');
 const mid=(R.declineBelow+R.recoverAt)/2;
 assert.equal(stepPhase('declining',mid,0,ctx()),'declining','between the lines a declining people stays declining');
 assert.equal(stepPhase('settled',mid,0,ctx()),'settled','and a settled one stays settled');
 assert.equal(stepPhase('declining',R.recoverAt,0,ctx()),'settled');
});
test('rising and settled swap with a gap; rising needs a non-negative trend',()=>{
 assert.equal(stepPhase('settled',R.riseAt,.1,ctx()),'rising');assert.equal(stepPhase('settled',R.riseAt,-.1,ctx()),'settled');
 const mid=(R.riseAt+R.fallBack)/2;
 assert.equal(stepPhase('rising',mid,0,ctx()),'rising');assert.equal(stepPhase('settled',mid,.5,ctx()),'settled');
 assert.equal(stepPhase('rising',R.fallBack-.01,0,ctx()),'settled');
});
test('arriving waits out its window, then rises or settles',()=>{
 assert.equal(stepPhase('arriving',1,1,ctx(R.arriveSeconds-1)),'arriving');
 assert.equal(stepPhase('arriving',1,0,ctx(R.arriveSeconds)),'rising');assert.equal(stepPhase('arriving',.6,0,ctx(R.arriveSeconds)),'settled');
});
test('never more than one step: even zero vigour goes settled -> declining -> collapsed over two reviews',()=>{
 assert.equal(stepPhase('settled',0,-1,ctx()),'declining');assert.equal(stepPhase('rising',0,-1,ctx()),'settled');
 assert.equal(stepPhase('declining',R.collapseBelow-.01,-1,ctx()),'collapsed');assert.equal(stepPhase('declining',R.collapseBelow+.05,-1,ctx()),'declining');
 assert.equal(stepPhase('settled',.9,0,ctx(0,true)),'declining');assert.equal(stepPhase('declining',.9,0,ctx(0,true)),'collapsed');
 for(const p of ['arriving','rising','settled','declining','collapsed'])for(const v of [0,.1,.3,.5,.7,.9,1]){
  const n=stepPhase(p,v,0,ctx());const order=['arriving','rising','settled','declining','collapsed'];
  assert.ok(Math.abs(order.indexOf(n)-order.indexOf(p))<=1||p==='arriving',`${p} -> ${n} at ${v}`);
 }
});
test('collapsed is terminal',()=>{for(const v of [0,.5,1])assert.equal(stepPhase('collapsed',v,1,ctx()),'collapsed');});
test('reviewCiv is pure, steps once, records causes and the phase start',()=>{
 const civs=emptyCivsState(),rec=ensureRecord(civs,1,0);assert.equal(rec.phase,'settled');assert.equal(ensureRecord(civs,1,5),rec,'one record per society');
 const frozen=JSON.stringify(rec);
 const a=reviewCiv(rec,doomed,100);assert.equal(JSON.stringify(rec),frozen,'input untouched');
 assert.equal(a.phase,'declining');assert.equal(a.phaseSince,100);assert.equal(a.causes.length,3);assert.ok(a.vigour<R.collapseBelow+.2);assert.equal(a.peakHalls,4);
 const b=reviewCiv(a,doomed,200);assert.equal(b.phase,'collapsed');
 const c=reviewCiv(b,healthy,300);assert.equal(c.phase,'collapsed','a fallen people is not revived');
 const calm=reviewCiv(rec,{...healthy,foodSeconds:300},50);assert.equal(calm.phase,'settled');assert.equal(reviewCiv(rec,healthy,50).phase,'rising','a healthy people on the up starts rising');assert.equal(calm.phaseSince,rec.phaseSince,'unchanged phase keeps its start');
});
test('a people with no living members collapses by steps, whatever its numbers say',()=>{
 const rec={team:1,phase:'settled',vigour:.9,trend:0,causes:[],since:0,origin:'native'};
 const a=reviewCiv(rec,{...healthy,pop:0},10);assert.equal(a.phase,'declining');assert.equal(reviewCiv(a,{...healthy,pop:0},20).phase,'collapsed');
});
test('decline is slower to reverse when legitimacy is low; the council line names the causes',()=>{
 assert.ok(recoverWeight(0)<recoverWeight(35)&&recoverWeight(35)<recoverWeight(70));assert.equal(recoverWeight(100),1);assert.ok(recoverWeight(-5)>=.25);
 assert.match(civLine('The Krau',{phase:'declining',causes:['food reserve of 0 s','war weariness at 90']}),/^The Krau are declining: food reserve of 0 s, war weariness at 90$/);
 assert.equal(civLine('The Krau',{phase:'settled',causes:['x']}),'The Krau are settled');
});
