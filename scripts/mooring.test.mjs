import {test} from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';import {MooringLayer,mooringPost} from '../src/scene/mooringLayer.ts';
const g={height:x=>x>5?1:-2,waterAt:()=>0,visibleAt:()=>true,state:{time:0,boats:[],weather:'clear'}};
test('an empty boat by the bank is tied to a post on dry land; one far out or with a captain is not',()=>{
 const p=mooringPost(g,0,0);assert.ok(p&&p.x>5&&p.y===1);assert.equal(mooringPost(g,-40,0),null);
 const layer=new MooringLayer(new THREE.Scene(),new THREE.MeshBasicMaterial()),boat=(id,x,captain)=>({id,x,z:0,facing:0,hp:10,team:0,captain});
 const all=[boat(1,0),boat(2,-40),boat(3,0,7)];g.state.boats=all;layer.sync(g,all,false);const mesh=n=>layer[n];assert.equal(mesh('posts').count,1);assert.equal(mesh('rope').count,7);
});
