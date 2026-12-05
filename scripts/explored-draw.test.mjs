import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ExploredDraw,EXPLORED_DRAW_RULES} from '../src/scene/exploredDraw.ts';

const ground=(size,segs)=>{const g=new THREE.PlaneGeometry(size,size,segs,segs);g.rotateX(-Math.PI/2);return new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));};
const hit=(mesh,x,z)=>{const r=new THREE.Raycaster(new THREE.Vector3(x,50,z),new THREE.Vector3(0,-1,0));mesh.updateMatrixWorld(true);return r.intersectObject(mesh,false).length>0;};

test('unexplored ground is not drawn, explored ground plus a margin is, and picking still reaches the whole map',()=>{
 const size=160,width=16,mesh=ground(size,32),total=mesh.geometry.index.count/3,layer=new ExploredDraw(mesh,size,true),vision=new Uint8Array(width*width);
 layer.sync(vision,width);
 assert.equal(mesh.geometry.drawRange.count,0,'nothing explored: nothing drawn');
 assert.ok(hit(mesh,70,70)&&hit(mesh,-70,-70),'orders into the unknown still hit the ground');
 vision[8*width+8]=2;layer.sync(vision,width);
 const m=EXPLORED_DRAW_RULES.marginCells,cellsDrawn=(2*m+1)**2,perCell=total/(width*width);
 assert.equal(mesh.geometry.drawRange.count/3,cellsDrawn*perCell,'the explored cell and its margin');
 assert.equal(layer.stats.total,total);
 const before=mesh.geometry.drawRange.count;layer.sync(vision,width);
 assert.equal(mesh.geometry.drawRange.count,before,'no new exploration: unchanged');
 vision.fill(1);layer.sync(vision,width);
 assert.equal(mesh.geometry.drawRange.count/3,total,'whole map explored: every triangle exactly once');
 const drawn=new Set();const idx=mesh.geometry.index.array;for(let i=0;i<total*3;i+=3)drawn.add(`${idx[i]},${idx[i+1]},${idx[i+2]}`);
 assert.equal(drawn.size,total,'no duplicates');
});

test('a replaced index (excavation, bank cuts) is adopted and un-exploring restarts the draw list',()=>{
 const size=160,width=16,mesh=ground(size,32),layer=new ExploredDraw(mesh,size,true),vision=new Uint8Array(width*width).fill(1);
 layer.sync(vision,width);
 const full=mesh.geometry.drawRange.count;
 layer.release();
 const src=Array.from(mesh.geometry.index.array).slice(0,full-300);
 assert.equal(mesh.geometry.index.count,full,'release puts the full index back');
 mesh.geometry.setIndex(src);layer.sync(vision,width);
 assert.equal(mesh.geometry.drawRange.count,full-300,'cut triangles stay cut');
 vision.fill(0);vision[0]=1;layer.sync(vision,width);
 assert.ok(mesh.geometry.drawRange.count<full/4,'restart after the fog grid was reset');
});
