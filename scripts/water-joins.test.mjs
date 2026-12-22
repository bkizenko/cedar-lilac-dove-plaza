import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {addLocalWaters,makeDepthWater} from '../src/scene/depthWater.ts';

test('a tributary softens into its trunk without erasing round source caps or free ends',()=>{
 const river=(id,pts)=>({id,kind:'river',surfaceVersion:2,startCap:'round',endCap:'butt',pts,width:8});
 const trunk=river('main',[{x:-12,y:2,z:0},{x:12,y:2,z:0}]);
 const branch=river('branch',[{x:0,y:4,z:-28},{x:0,y:2,z:0}]);
 const high=river('high',[{x:6,y:7,z:-28},{x:6,y:4,z:0}]);
 const input=[trunk,branch,high],initial=JSON.stringify(input);
 const group=new THREE.Group(),mat=new THREE.MeshBasicMaterial();
 addLocalWaters(group,input,[],mat,mat);
 assert.equal(JSON.stringify(input),initial);
 for(const mesh of group.children){
  const fade=mesh.geometry.attributes.tributaryFade,pos=mesh.geometry.attributes.position;
  assert.equal(fade.array.byteLength,pos.count);
  for(let i=0;i<pos.count;i++){
   if(mesh.name!=='water-river-branch'||pos.getZ(i)<-4)assert.equal(fade.getX(i),0);
   else if(pos.getZ(i)===0)assert.equal(fade.getX(i),1);
   else if(pos.getZ(i)===-2)assert.ok(fade.getX(i)>.2&&fade.getX(i)<.8);
  }
  mesh.geometry.dispose();
 }
 mat.dispose();
});

test('both water looks clip submerged surfaces and share the same soft wet edge',()=>{
 const heights=new THREE.DataTexture();
 for(const style of ['painterly','classic'])for(const kind of ['sea','river','fall']){
  const m=makeDepthWater({size:1040,segments:1,heights},{value:0},kind==='fall',style,kind);
  assert.ok(m.forceSinglePass);
  assert.ok(m.uniforms.uSeaLine.value<0);
  assert.match(m.fragmentShader,/vWPos.y-uSeaLine/);
  assert.match(m.fragmentShader,/coverage\*clamp\(alpha/);
  assert.doesNotMatch(m.fragmentShader,/sin\(depth\*|edgeLine/);
  if(kind==='river'){
   assert.match(m.vertexShader,/vJoin=tributaryFade/);
   assert.match(m.fragmentShader,/smoothstep\(.0,1.,vJoin\)/);
  }else assert.doesNotMatch(m.fragmentShader,/vJoin/);
  m.dispose();
 }
 heights.dispose();
});
