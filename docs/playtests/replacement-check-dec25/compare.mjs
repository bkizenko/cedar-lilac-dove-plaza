// Run with the public, aggregate measurements only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const rows=JSON.parse(readFileSync(new URL('./timings.json',import.meta.url),'utf8'));
const seen=new Set();
const f=v=>v.toFixed(3);
for(const r of rows){
 assert.ok(!seen.has(r.id));seen.add(r.id);
 assert.equal(r.gpu,rows[0].gpu);
 assert.equal(r.setting,r.speed);
 assert.equal(r.errors,0);
 assert.ok(r.steady&&!r.paused&&!r.worker&&r.drawn>0&&r.actualSpeed>0);
 assert.ok(r.elapsed>=9.9&&r.elapsed<11);
 assert.ok(r.scheduling.frames>=r.scheduling.limitedFrames);
 assert.ok(r.p95>=r.median&&r.median>0);
 if(r.choice==='Low')assert.equal(r.quality,'low');
}
const paired=['old-1','new-1','new-2','old-2'].map(id=>rows.find(r=>r.id===id));
for(const r of paired)assert.equal(r.speed,1);
assert.deepEqual(paired.map(r=>r.which),['old','new','new','old']);
assert.ok(paired.every(r=>r.choice==='Auto'));
for(const r of paired){
 const loss=r.scheduling.discardedWallSeconds;
 // Daytime 1× should advance in steps of 1/30, up to one pending step
 // at either edge of the measurement plus a callback at each boundary.
 assert.ok(Math.abs(r.elapsed*(1-r.actualSpeed)-loss)<.15);
}
for(const which of ['old','new']){
 const pair=paired.filter(r=>r.which===which);
 const mean=k=>pair.reduce((a,r)=>a+r[k],0)/pair.length;
 console.log(which,'mean FPS',f(mean('drawn')),'clock',f(mean('actualSpeed')),'mean discarded wall seconds',f(pair.reduce((a,r)=>a+r.scheduling.discardedWallSeconds,0)/2));
}
console.log('| Run | Graphics | Speed | FPS | Sim seconds / second | Median gap ms | p95 gap ms | Render scale | Dropped wall seconds |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|');
for(const r of rows)console.log('| '+[r.id,r.choice,r.speed,r.drawn.toFixed(2),f(r.actualSpeed),r.median.toFixed(1),r.p95.toFixed(1),r.scale,f(r.scheduling.discardedWallSeconds)].join(' | ')+' |');
