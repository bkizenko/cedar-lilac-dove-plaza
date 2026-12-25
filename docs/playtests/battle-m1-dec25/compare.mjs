// Check the two people renderers actually remained active throughout the comparison.
// node compare.mjs <measurements directory>
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const path=process.argv[2]??'.';
const rows=[];
let baseline;
for(const n of [50,200])for(const mode of ['rig','human']){
 const data=JSON.parse(readFileSync(join(path,mode+'-'+n+'.json'),'utf8'));
 assert.deepEqual(data.setup,{teams:[n,n],speed:1,mode});
 assert.deepEqual(data.errors,[]);
 assert.ok(data.warnings.every(w=>w==='Failed to load resource: net::ERR_FAILED'),data.warnings.join(', '));
 for(const phase of ['ready','fight']){
  const x=data[phase];
  assert.equal(x.people,mode);
  assert.equal(x.stats.fallbacks,0);
  assert.equal(x.simErrors,0);
  assert.ok(x.elapsed>=(phase==='fight'?9.95:5.95)&&x.simSeconds>0);
  assert.ok(x.mainMs.n>0&&x.submitMs.n===x.mainMs.n);
  assert.ok(x.timer&&x.gpuMs?.n===x.mainMs.n&&x.disjoint===0,'incomplete GPU timings');
  assert.deepEqual(x.initial,x.final);
  const view=[data.version,x.renderer,x.initial,x.graphics,x.report.pixelRatio,x.report.renderScale];
  baseline??=view;
  assert.deepEqual(view,baseline);
  if(phase==='ready'){
   assert.deepEqual(x.alive,[n,n]);
   assert.equal(x.stats.people,2*n);
  }
  const f=v=>v.toFixed(2);
  rows.push([n,mode,phase,f(x.drawnFps),f(x.mainMs.mean),f(x.mainMs.p95),f(x.gpuMs.mean),f(x.gapsMs.p95),x.stats.draws,x.stats.triangles,x.report.calls,x.mainMs.n]);
 }
}
console.log('| Per side | People | Phase | FPS | Main ms | Main p95 | GPU ms | Gap p95 | People draws | People triangles | All draws | Samples |');
console.log('|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for(const row of rows)console.log('| '+row.join(' | ')+' |');
