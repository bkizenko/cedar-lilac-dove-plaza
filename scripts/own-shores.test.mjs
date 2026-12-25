// In a world of islands every people starts on its own, so that the sea lies between them; other worlds and older ones are unchanged.
import test from 'node:test';import assert from 'node:assert/strict';
import {generateWorld} from '../src/game/worldgen.ts';
const flags={geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,startSiteVersion:1,outerIslesVersion:1};
const lands=w=>w.mapgen.starts.map(s=>s.landmass),make=(seed,preset,more={})=>generateWorld(seed,21,{preset,size:1040,...flags,...more});
test('own-shores: peoples of an archipelago start on different islands while there are islands fit for a village',()=>{
 let shared=0,all=0;for(const seed of [3,11,29,57]){const was=lands(make(seed,'archipelago')),now=lands(make(seed,'archipelago',{ownShoresVersion:1}));all+=now.length;shared+=now.length-new Set(now).size;console.log(seed,was.join(),'->',now.join());assert.ok(new Set(now).size>=new Set(was).size);assert.ok(now.length>=was.length,'nobody is lost by it');}
 assert.ok(shared<=all*.34,`${shared} of ${all} share`);
});
test('own-shores: a world without the flag, and any other kind of world, comes out as before',()=>{
 const a=make(4,'pangaea'),b=make(4,'pangaea',{ownShoresVersion:1});assert.deepEqual(a.camps,b.camps);assert.equal(b.options.ownShoresVersion,1);assert.equal(a.options.ownShoresVersion,undefined);
});
