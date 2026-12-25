import test from 'node:test';import assert from 'node:assert/strict';
const C=await import('../src/scene/cropCut.ts');
test('every crop has its own shoots, leaf, ripeness and stubble, rooted, whole and light',()=>{
 const seen=new Set();for(const kind of ['grain','pulses','tubers'])for(const stage of C.CROP_STAGES)for(const d of ['full','low']){const g=C.cropCutGeometry(kind,stage,d),b=g.boundingBox,t=g.index.count/3;for(const v of g.attributes.position.array)assert.ok(Number.isFinite(v));assert.ok(b.min.y>=0&&b.min.y<.06,`${kind} ${stage} root ${b.min.y}`);assert.ok(t<=(d==='low'?80:260),`${kind} ${stage} ${d} ${t}`);seen.add(kind+stage+d+t+b.max.y.toFixed(3));}
 assert.equal(seen.size,24);const h=(s)=>C.cropCutGeometry('grain',s).boundingBox.max.y;assert.ok(h('shoot')<h('leaf')&&h('stubble')<h('shoot')&&h('ripe')>.7);
 let last=0;for(let g=.36;g<=1;g+=.08){const y=C.cropCutScale('leaf',g,1).y;assert.ok(y>=last);last=y;}
});
test('the present crops stay the default; the cut ones are a choice',()=>{assert.equal(C.DEFAULT_CROP_SET,'rows');assert.equal(C.loadCropSet(),'rows');globalThis.location={search:'?crops=cut'};try{assert.equal(C.loadCropSet(),'cut');globalThis.location={search:'?crops=zzz'};assert.equal(C.loadCropSet(),'rows');}finally{delete globalThis.location;}});
