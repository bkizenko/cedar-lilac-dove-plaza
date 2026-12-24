// Read-only comparison of the same native checkpoint in two independent source
// trees. No renderer, live save access, speed multiplier, or runtime probes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
const [baseline,candidate,fixture,out]=process.argv.slice(2);
if(!out)throw Error('usage: node --import ./scripts/game-loader.mjs scripts/diagnostics/mature-native-cpu.mjs BASE_SOURCE CANDIDATE_SOURCE CHECKPOINT_JSON OUTPUT_JSON');
const roots=[baseline,candidate].map(x=>resolve(x)),raw=readFileSync(fixture,'utf8'),data=JSON.parse(raw);
const hash=x=>createHash('sha256').update(x).digest('hex'),stateHash=(api,g)=>hash(JSON.stringify(api.gameSnapshot(g)));
const warmSteps=Number(process.env.HW_WARM_STEPS??60),measuredSteps=Number(process.env.HW_MEASURED_STEPS??240);
assert.ok(Number.isSafeInteger(warmSteps)&&warmSteps>=0&&Number.isSafeInteger(measuredSteps)&&measuredSteps>0);
const parity=process.env.HW_EXPECT_PARITY!=='0',order=process.env.HW_CPU_ORDER??'ABBA';
assert.match(order,/^[AB]+$/);
const oldRandom=Math.random,runs=[],report={scope:'Native Node simulation Game.step only; no actual rendering or browser FPS measurement; disposable copy of supplied checkpoint',fixture:resolve(fixture),fixtureSha256:hash(raw),parityRequired:parity,warmSteps,measuredSteps,runs};
try{
 for(const label of order){
  const root=roots[label==='A'?0:1],api=await import(pathToFileURL(resolve(root,'src/game/persistence.ts')).href);
  const flow=await import(pathToFileURL(resolve(root,'src/game/flowFields.ts')).href);
  let seed=71,draws=0;Math.random=()=>{draws++;seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const g=api.decodeGame(structuredClone(data));g.state.paused=false;g.state.speed=1;g.quality='low';
  const mark=()=>({state:stateHash(api,g),seed,draws,time:g.state.time});
  const initial=mark(),warmStarted=performance.now();
  for(let i=0;i<warmSteps;i++)g.step(1/30);
  const warmWallMs=performance.now()-warmStarted,warm=mark(),warmFlow={...flow.flowFieldStats(g)},samples=[],cpuStart=process.cpuUsage(),start=performance.now();
  for(let i=0;i<measuredSteps;i++){const t=performance.now();g.step(1/30);samples.push(performance.now()-t);}
  const wallMs=performance.now()-start,cpu=process.cpuUsage(cpuStart),final=mark(),sorted=[...samples].sort((a,b)=>a-b);
  assert.deepEqual(g.simulationErrors,[]);assert.ok(final.time-initial.time>=(warmSteps+measuredSteps)/30-.001);
  // Strict canonical save plus independent decode; no changes to source file.
  const save=api.encodeGame(g);api.validateGameSave(save);const loaded=api.decodeGame(save);
  assert.equal(loaded.state.time,g.state.time);
  const run={label,source:root,warmWallMs,wallMs,cpuMs:(cpu.user+cpu.system)/1000,meanStepMs:samples.reduce((a,b)=>a+b,0)/samples.length,p95StepMs:sorted[Math.ceil(sorted.length*.95)-1],p99StepMs:sorted[Math.ceil(sorted.length*.99)-1],maxStepMs:sorted.at(-1),checkpoints:{initial,warm,final},population:g.state.units.filter(u=>u.team===0&&u.hp>0).length,structures:g.state.buildings.filter(b=>b.team===0&&b.hp>0).length,strictSave:true,flowFieldWarm:warmFlow,flowFieldFinal:{...flow.flowFieldStats(g)}};
  runs.push(run);console.log(JSON.stringify(run));writeFileSync(out,JSON.stringify(report,null,2)+'\n');
 }
 if(parity){for(const run of runs.slice(1))assert.deepEqual(run.checkpoints,runs[0].checkpoints,'full snapshot and external RNG must match');console.log('PASS exact checkpoint and RNG parity');}
}finally{Math.random=oldRandom;writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
