import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SceneResidency} from '../src/scene/sceneResidency.ts';

test('residency omits far off-screen geometry but retains local shadows and responds to camera relocation',()=>{
 const c=new THREE.PerspectiveCamera(48,1.6,.1,3000);
 c.position.set(0,35,35);c.lookAt(0,0,0);c.updateProjectionMatrix();
 const focus=new THREE.Vector3(),r=new SceneResidency();
 const home={x:0,y:0,z:0,w:8,d:6},distant={x:600,y:0,z:600,w:8,d:6};
 r.begin(c,focus,false);
 assert.equal(r.structure(home),true);
 assert.equal(r.structure(distant),false);
 assert.equal(r.animal({x:600,y:0,z:600,scale:1}),false);
 r.rememberCamera();
 assert.equal(r.cameraChanged(),false);
 r.begin(c,focus,true);
 assert.equal(r.structure({x:0,y:0,z:140,w:8,d:6}),true);
 c.position.add(new THREE.Vector3(600,0,600));c.lookAt(600,0,600);
 r.begin(c,new THREE.Vector3(600,0,600),false);
 assert.equal(r.cameraChanged(),true);
 assert.equal(r.structure(distant),true);
});
