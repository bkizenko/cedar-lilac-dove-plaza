import test from 'node:test';import assert from 'node:assert/strict';
import {generateWorld,sampleHeight} from '../src/game/worldgen.ts';
const flags={geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,startSiteVersion:1};
const make=(seed,preset,more={})=>generateWorld(seed,21,{preset,size:1040,...flags,...more});
/** Separate pieces of dry land over 300 square metres. */
function lands(w){const n=w.segs+1,step=w.size/w.segs,seen=new Uint8Array(n*n),out=[];const dry=i=>w.heights[i]>w.waterY+.15;
 for(let s=0;s<n*n;s++){if(seen[s]||!dry(s))continue;const q=[s];seen[s]=1;for(let k=0;k<q.length;k++){const c=q[k],x=c%n;for(const j of [x?c-1:-1,x<n-1?c+1:-1,c-n,c+n])if(j>=0&&j<n*n&&!seen[j]&&dry(j)){seen[j]=1;q.push(j);}}if(q.length*step*step>300)out.push(q.length*step*step);}
 return out.sort((a,b)=>b-a);}
test('no new world is one island: smaller ones lie round it, one or two fit for a village, each with something worth the crossing',()=>{
 for(const [preset,seed] of [['island',1],['pangaea',2],['steppe',3],['lakeland',6]]){
  const w=make(seed,preset,{outerIslesVersion:1}),isles=w.mapgen.isles;assert.ok(isles.length>=4,preset+' '+isles.length);assert.ok(lands(w).length>=4,preset+': '+lands(w).length+' lands');
  assert.ok(isles.some(i=>i.settle&&Math.PI*i.radius**2>3500),preset+' has one to settle');
  assert.ok(isles.some(i=>i.settle&&w.waterBodies.some(b=>b.kind==='lake'&&Math.hypot(b.x-i.x,b.z-i.z)<i.radius)),preset+' has sweet water on an isle for a village');assert.equal(w.options.outerIslesVersion,1);
  const things=[...w.copper,...w.iron,...w.stones,...w.forage,...w.fish];
  for(const i of isles){const near=things.filter(r=>Math.hypot(r.x-i.x,r.z-i.z)<i.radius*1.9);assert.ok(near.length>=3,`${preset}: ${i.prize} isle of ${Math.round(i.radius)} m has ${near.length}`);}
  const ids=[...w.trees,...things].map(r=>r.id);assert.equal(new Set(ids).size,ids.length,'every thing has its own number');
  for(const r of [...w.copper,...w.iron])assert.ok(sampleHeight(w.heights,r.x,r.z,w.size)>w.waterY,'ore lies on land');
 }
});
test('worlds without the flag come out exactly as before, and with it the same seed gives the same isles',()=>{
 const a=make(2,'pangaea'),b=make(2,'pangaea',{outerIslesVersion:1}),c=make(2,'pangaea',{outerIslesVersion:1});assert.equal(a.mapgen.isles,undefined);assert.equal(a.options.outerIslesVersion,undefined);
 assert.deepEqual(b.heights,c.heights);assert.deepEqual(b.mapgen.isles,c.mapgen.isles);assert.notDeepEqual(a.heights,b.heights);
});
