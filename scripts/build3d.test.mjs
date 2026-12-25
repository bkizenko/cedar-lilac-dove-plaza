// The rebuilt buildings of ages 0 to 3: right size and place on the plot, the same house at every distance, variety, building stages, wear, floors, and the cost of drawing a town.
import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {BUILDINGS} from '../src/game/constants.ts';
import {carvedBuildingSpec,carvedVariantFor} from '../src/scene/buildingStyleMap.ts';
import {specTriangles} from '../src/scene/buildingParts.ts';
import {buildCarvedMesh,impostorCard} from '../src/scene/carvedMesh.ts';
import {groundPlanOf} from '../src/scene/groundPlan.ts';
import {presetSkin} from '../src/scene/civSkin.ts';
import {CIV_IDS} from '../src/scene/civStyles.ts';
import {villageHeraldry} from '../src/scene/villageIdentity.ts';
import {CarvedBuildingLayer,BUILDING_DETAIL_BUDGET} from '../src/scene/carvedBuildingLayer.ts';
import {WORKS} from '../src/scene/build3d/early/works.ts';
const TYPES=['hut','house',...Object.keys(WORKS)],fp=t=>({w:BUILDINGS[t].w,d:BUILDINGS[t].d});
const spec=(type,civ,era,id=1,o={})=>carvedBuildingSpec({worldSeed:7,type,id,era,footprint:fp(type),settlementSeed:1,skin:presetSkin(civ),...o});
const CAPS=[2700,1100,340];
test('every people, age and type: inside the plot, on the ground, a door on the street, sound triangles, inside the caps',()=>{
 let n=0;const sum=[0,0,0];
 for(const type of TYPES)for(const civ of CIV_IDS)for(const era of [0,1,2,3]){
  const s=spec(type,civ,era,1+n%7),L=`${type} ${civ} ${era}`,{w,d}=s.footprint;assert.equal(s.family,'early:'+type);n++;
  assert.ok(s.entry&&Math.abs(s.entry.x)<=w/2&&s.entry.z<=d/2+1e-6&&s.entry.width>=.8,L+' entry');
  const plan=groundPlanOf(s);assert.ok(plan.polys.length||plan.piers.length,L+' stands on something');for(const poly of plan.polys)for(const q of poly)assert.ok(Math.abs(q.x)<=w/2+.02&&Math.abs(q.z)<=d/2+.02,L+' footing');
  for(const q of [0,1,2]){const m=buildCarvedMesh(s,q),b=m.bounds;sum[q]+=m.triangles;assert.ok(m.triangles>12&&m.triangles<=CAPS[q],`${L} level ${q}: ${m.triangles}`);
   assert.ok(b.minX>=-w/2-1e-3&&b.maxX<=w/2+1e-3&&b.minZ>=-d/2-1e-3&&b.maxZ<=d/2+1e-3&&b.minY>=-1e-4,`${L} level ${q} leaves the plot`);
   for(const i of m.index)assert.ok(i<m.positions.length/3,L);for(const a of [m.positions,m.uvs,m.colors])for(const v of a)assert.ok(Number.isFinite(v),L);
   for(let i=0;i<m.normals.length;i+=3)assert.ok(Math.abs(Math.hypot(m.normals[i],m.normals[i+1],m.normals[i+2])-1)<1e-3,L+' normal');
   for(const p of s.tier(q))assert.ok(s.materials[p.mat]||['recess','fire','water'].includes(p.mat),L+' '+p.mat);}
  const near=buildCarvedMesh(s,0).bounds,far=buildCarvedMesh(s,2).bounds;assert.ok(Math.abs(near.maxY-far.maxY)<1.6,`${L} height jumps ${near.maxY.toFixed(1)} to ${far.maxY.toFixed(1)}`);
  const card=impostorCard(s);assert.ok(card.width<=w+1e-6&&card.depth<=d+1e-6&&card.eave<=card.height&&card.wall&&card.roof,L+' card');
 }
 console.log('# average triangles',sum.map(v=>Math.round(v/n)).join(' '));assert.ok(sum[0]/n<1600&&sum[1]/n<650&&sum[2]/n<180);
});
test('the same house every time, another house for another id, another people another shape',()=>{
 const pts=s=>Array.from(buildCarvedMesh(s,1).positions).map(v=>v.toFixed(3)).join();
 for(const civ of CIV_IDS){assert.equal(pts(spec('house',civ,2,4)),pts(spec('house',civ,2,4)));for(const type of ['hut','house']){const seen=new Set();for(let id=1;id<=24;id++)seen.add(pts(spec(type,civ,1,id)));assert.ok(seen.size>=23,`${civ} ${type} ${seen.size}/24`);}}
 for(const type of ['house','townhall','temple','warehouse'])assert.ok(new Set(CIV_IDS.map(c=>pts(spec(type,c,3)))).size===CIV_IDS.length,type);
});
test('building work: pegs, then posts, walls, rafters and cover; the finished house is the same as one never seen in work',()=>{
 for(const civ of CIV_IDS){const at=p=>buildCarvedMesh(spec('house',civ,1,3,p===1?{}:{progress:p}),0),mats=p=>new Set(spec('house',civ,1,3,p===1?{}:{progress:p}).tier(0).map(q=>q.mat));
  const a=at(.08),b=at(.5),c=at(1);assert.ok(a.bounds.maxY<c.bounds.maxY&&a.triangles<c.triangles,civ);assert.ok(b.triangles>30&&b.bounds.maxY>1,civ+' stands half built at its own size');
  assert.deepEqual(Array.from(at(1).positions),Array.from(buildCarvedMesh(spec('house',civ,1,3,{progress:1}),0).positions));assert.ok(mats(1).size>mats(.08).size,civ);}
});
test('floors, wear, wealth and the ruler\'s mourning change the same house, not into another',()=>{
 for(const civ of CIV_IDS){const h=o=>{const s=spec('house',civ,3,5,o);return {b:buildCarvedMesh(s,1).bounds,e:s.entry,t:specTriangles(s,0)};},one=h({}),two=h({storeys:2}),three=h({storeys:3});assert.ok(two.b.maxY>one.b.maxY+.3&&three.b.maxY>two.b.maxY+.3,`${civ} ${one.b.maxY} ${two.b.maxY} ${three.b.maxY}`);assert.ok(Math.abs(two.e.x-one.e.x)<.35,civ+' door stays');
  const worn=spec('hut',civ,1,2,{condition:.2}),whole=spec('hut',civ,1,2);assert.deepEqual(worn.ground,whole.ground);assert.ok(worn.tex.wear>whole.tex.wear);}
});
test('storage yards of one to nine bays keep their lanes, doors and one drawing',()=>{
 const f=BUILDINGS.warehouse;for(const civ of CIV_IDS)for(const [nx,nz] of [[1,1],[2,1],[3,3]]){const s=spec('warehouse',civ,1,2,{footprint:{w:f.w*nx,d:f.d*nz}}),b=buildCarvedMesh(s,0).bounds;assert.ok(b.maxX<=f.w*nx/2+1e-3&&b.maxZ<=f.d*nz/2+1e-3);assert.ok(b.maxX-b.minX>f.w*(nx-.5),civ);if(nx*nz>1)assert.ok(specTriangles(s,0)>specTriangles(spec('warehouse',civ,1,2),0)*nx*nz*.4);}
});
test('a town of 340 buildings: at most four draws, one shadow draw, fewer triangles and less memory than before the rebuilding',()=>{
 const works=Object.keys(WORKS),cam=new THREE.Vector3(0,18,19);
 for(const civ of ['skoldar','tigrane']){const list=[];for(let i=0;i<340;i++){const type=i%9===8?works[(i/9|0)%works.length]:i%3?'house':'hut',a=i*2.39996,r=4.6*Math.sqrt(i);list.push({worldSeed:7,type,id:i+1,era:1,footprint:fp(type),settlementSeed:1,skin:presetSkin(civ),heraldry:villageHeraldry(7,1),x:Math.cos(a)*r,y:0,z:Math.sin(a)*r,yaw:0});}
  const s=new THREE.Scene(),l=new CarvedBuildingLayer(s);l.sync(list,cam,undefined,{...BUILDING_DETAIL_BUDGET.med,focus:{x:0,z:0}});const st=l.stats();assert.ok(st.drawCalls<=4,'draws '+st.drawCalls);assert.ok(st.triangles<77000,'triangles '+st.triangles);
  const drawn=s.children.filter(m=>m.visible);assert.ok(drawn.filter(m=>m.castShadow).length<=1);let bytes=0;for(const m of drawn){for(const k in m.geometry.attributes)bytes+=m.geometry.attributes[k].array.byteLength;if(m.geometry.index)bytes+=m.geometry.index.array.byteLength;}assert.ok(bytes<11e6,'bytes '+bytes);
  // clicks still find their building, and a second look at the same town adds nothing
  const owners=[...l.pickSources().values()].reduce((n,o)=>n+o.length,0);assert.equal(owners,list.length+list.filter(b=>false).length);l.sync(list,cam,undefined,{...BUILDING_DETAIL_BUDGET.med,focus:{x:0,z:0}});assert.deepEqual(l.stats(),st);
  l.sync(list.slice(0,20),cam);assert.ok(l.stats().triangles<st.triangles);l.dispose();assert.equal(s.children.filter(m=>m.isBatchedMesh).length,0);}
});
test('variant keys follow what the player can change',()=>{const k=o=>carvedVariantFor({worldSeed:7,type:'house',id:4,era:2,footprint:fp('house'),settlementSeed:1,skin:presetSkin('hanrei'),...o}).key,base=k({});for(const o of [{storeys:2},{condition:.2},{era:3},{progress:.4},{mourning:true},{prosperity:.9},{heraldry:villageHeraldry(7,2)}])assert.notEqual(k(o),base,JSON.stringify(o));});
