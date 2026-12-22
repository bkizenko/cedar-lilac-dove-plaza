import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CIV_IDS} from '../src/scene/civStyles.ts';
import {presetSkin} from '../src/scene/civSkin.ts';
import {BUILDINGS} from '../src/game/constants.ts';
import {carvedBuildingSpec} from '../src/scene/buildingStyleMap.ts';
import {specTriangles,partsAtLod,partBounds} from '../src/scene/buildingParts.ts';

test('Sandrill keeps a real portal, portico and terrace across distances and build eras',()=>{
 for(const type of ['house','townhall'])for(const era of [2,3,5])for(let id=1;id<=24;id++){
  const {w,d}=BUILDINGS[type],skin=presetSkin('sandrill'),footprint={w,d};
  const spec=carvedBuildingSpec({worldSeed:11,type,id,era,skin,footprint,settlementSeed:1});
  const far=partsAtLod(spec,2),door=far.find(p=>p.mat==='sandrill.accent'&&p.size[0]>.8&&p.size[1]>1.7);
  assert.ok(door&&Math.abs(door.pos[0]-spec.entry.x)<1e-5&&door.pos[2]<spec.entry.z,type+' entrance');
  assert.ok(far.filter(p=>p.mat==='sandrill.roof'&&p.shape==='box').length>=2);
  assert.ok(!far.some(p=>p.shape==='sphere'||p.shape==='cylinder'));
  const posts=far.filter(p=>p.size[0]<.4&&p.size[1]>1.6&&p.pos[2]>door.pos[2]);
  assert.ok(posts.some(p=>partBounds(p).maxX<spec.entry.x-.4)&&posts.some(p=>partBounds(p).minX>spec.entry.x+.4));
  for(const [level,cap] of [2400,1000,660].entries())assert.ok(specTriangles(spec,level)<=cap,type+' budget at '+level);
 }
});

test('every preset offers a native 480 by 320 architectural preview',()=>{
 const seen=new Set();
 for(const id of CIV_IDS){
  const b=readFileSync(new URL('../public/peoples/'+id+'.png',import.meta.url));
  assert.equal(b.readUInt32BE(0),0x89504e47);
  assert.equal(b.readUInt32BE(16),480);assert.equal(b.readUInt32BE(20),320);
  assert.ok(b.length<300*1024);
  seen.add(b.subarray(64,160).toString('base64'));
 }
 assert.equal(seen.size,CIV_IDS.length);
});
