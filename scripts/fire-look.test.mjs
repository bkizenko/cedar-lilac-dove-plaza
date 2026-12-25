import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {FireLayer} from '../src/scene/fireLayer.ts';import {CarvedBuildingLayer} from '../src/scene/carvedBuildingLayer.ts';
const at=(id,x,n=0)=>({id,bid:id,x,z:n,type:'hut',progress:.6});
const world=(burning,cells=[])=>({height:()=>0,world:{size:1200},state:{time:50,units:[],buildings:burning.map(b=>({id:b.bid,type:'hut',x:b.x,y:0,z:b.z,w:5,d:5,hp:9,team:0})),fires:{burning,breaks:[]},forces:{fires:{version:1,fires:cells.length?[{id:1,cells,at:[],done:[],startedAt:0,cause:'field'}]:[]}}}});
const cam=()=>{const c=new THREE.PerspectiveCamera(40,1.6,.5,900);c.position.set(0,40,50);c.lookAt(0,0,0);return c;};
const mesh=(s,n)=>s.children.find(m=>m.name===n);
test('flames stand on the drawn building, char lies under them, and nothing is drawn when nothing burns',()=>{
 const s=new THREE.Scene(),F=new FireLayer(s),c=cam(),spots=new Float32Array([1,3,0, -1,2.5,.5, 0,4,0]);F.sync(world([at(7,0)]),3,c,'high',()=>spots);
 const f=mesh(s,'fire-flames'),m=new THREE.Matrix4(),p=new THREE.Vector3();assert.ok(f.count>=3);f.getMatrixAt(0,m);p.setFromMatrixPosition(m);assert.ok(Math.abs(p.x-1)<.01&&p.y<3&&p.y>2);assert.ok(mesh(s,'fire-smoke').count>0&&mesh(s,'fire-glow').count===1&&mesh(s,'fire-scorch').count===1);
 const g=world([]);g.state.time=60;F.sync(g,4,c,'high');assert.equal(f.count,0);assert.equal(mesh(s,'fire-scorch').count,1,'the ground stays black');g.state.time=900;F.sync(g,5,c,'high');F.sync(g,6,c,'high');assert.equal(mesh(s,'fire-scorch').count,0,'and grows over');F.dispose();
});
test('burning fields are drawn, and the worst day of all stays within its few draw calls',()=>{
 const s=new THREE.Scene(),F=new FireLayer(s),n=200;F.sync(world(Array.from({length:64},(_,i)=>at(i+1,i%8*6-24,Math.floor(i/8)*6-24)),Array.from({length:64},(_,i)=>(96+i%8)*n+96+Math.floor(i/8))),3,cam(),'high');
 for(const m of s.children)assert.ok(m.count<=m.instanceMatrix.count,`${m.name} ${m.count}/${m.instanceMatrix.count}`);assert.ok(mesh(s,'fire-flames').count>64*8);assert.ok(s.children.length<=8);
});
test('a building gives places on its own roof',()=>{
 const s=new THREE.Scene(),L=new CarvedBuildingLayer(s);L.sync([{id:3,type:'hut',x:10,y:2,z:-4,yaw:.5,worldSeed:7,era:0,storeys:1,footprint:{w:5,d:5}}],new THREE.Vector3(0,20,20),()=>0);
 const p=L.surfaceOf(3,12);assert.ok(p&&p.length===36);for(let i=0;i<p.length;i+=3)assert.ok(Math.hypot(p[i]-10,p[i+2]+4)<6&&p[i+1]>2.3&&p[i+1]<12,[p[i],p[i+1],p[i+2]].join());assert.equal(L.surfaceOf(99),null);
});
