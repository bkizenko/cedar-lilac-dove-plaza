// The edge of the world and the far-zoom frame cost: source-level and pure-function checks (no GL here; measured numbers are in the commit message).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {farZoomDetail} from '../src/scene/biomeSceneLayer.ts';
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('far-zoom tree detail: unchanged up to 300 m of orbit, shrinking smoothly to about a third at the 520 m limit, never below 30%',()=>{
 assert.equal(farZoomDetail(14),1);assert.equal(farZoomDetail(300),1);
 let prev=1;for(let d=300;d<=520;d+=10){const f=farZoomDetail(d);assert.ok(f<=prev&&f>=.3);prev=f;}
 assert.ok(farZoomDetail(520)<.4&&farZoomDetail(520)>=.3);
});
test('nothing beyond the map is hills or domes: the ring has no instanced canopy blobs, no seeded far field and no mountain constants',()=>{
 const ring=rd('../src/scene/horizonRing.ts'),field=rd('../src/scene/horizonField.ts');
 assert.doesNotMatch(ring,/InstancedMesh|SphereGeometry/);assert.doesNotMatch(field,/placeCanopies|mountainMetres|snowlineMetres|hillMetres/);
});
test('the edge of the world is drawn only once ground along the border is explored (render-only; the ring and the land band are hidden until then)',()=>{
 const w=rd('../src/scene/world.ts');
 assert.match(w,/this\.edgeSeen = seen; if \(this\.horizon\) this\.horizon\.group\.visible = seen; if \(this\.landContinuation\) this\.landContinuation\.mesh\.visible = seen;/);
 assert.match(w,/this\.horizon\.group\.visible=this\.edgeSeen/);
});
test('ground, river banks and mist take the chunk-culled draw path each frame',()=>{
 const w=rd('../src/scene/world.ts');
 assert.match(w,/updateGroundViews\(\)[\s\S]*?exploredTerrain\?\.updateView[\s\S]*?mist\?\.updateView/);
 assert.match(w,/this\.updateGroundViews\(\);\s*beginRendererFrame/);
 assert.match(w,/new MistSheet\(/);assert.match(w,/new ExploredPool\(this\.terrain/);assert.match(w,/KnownBanks\.build\(this\.terrain/); // banks are blocks of their own, culled by three.js itself
});
