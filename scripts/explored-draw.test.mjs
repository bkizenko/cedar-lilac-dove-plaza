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

test('chunk mode draws exactly the explored triangles through culled child meshes; whole mode is one draw; modes switch with the number of chunks in view',()=>{
 const size=160,width=16,mesh=ground(size,32),total=mesh.geometry.index.count/3,layer=new ExploredDraw(mesh,size,true),vision=new Uint8Array(width*width).fill(1);
 const scene=new THREE.Scene();scene.add(mesh);layer.sync(vision,width);
 const kids=()=>mesh.children.filter(c=>c.isMesh);
 assert.ok(kids().length>0&&kids().every(k=>k.geometry.boundingSphere),'every chunk has its own bounds');
 const hits=new THREE.Raycaster(new THREE.Vector3(11.3,50,12.1),new THREE.Vector3(0,-1,0)).intersectObject(mesh,true);assert.equal(hits.length,1,'picking hits the ground once (chunks are never pickable)');
 const tris=()=>kids().reduce((s,k)=>s+k.geometry.drawRange.count/3,0);
 assert.equal(tris(),total,'child chunks hold every explored triangle exactly once');
 const seen=new Set();for(const k of kids()){const a=k.geometry.index.array;for(let i=0;i<k.geometry.drawRange.count;i+=3){const key=`${a[i]},${a[i+1]},${a[i+2]}`;assert.ok(!seen.has(key));seen.add(key);}}
 assert.equal(seen.size,total);
 // a camera over a corner sees few chunks: chunk mode, parent draws nothing; a wide view sees them all: whole mode
 const frustumFor=(cam)=>{cam.updateMatrixWorld();const f=new THREE.Frustum();f.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));return f;};
 const near=new THREE.PerspectiveCamera(20,1,1,60);near.position.set(-60,10,-60);near.lookAt(-70,0,-70);
 layer.updateView(frustumFor(near));assert.equal(layer.view.chunkMode,true);assert.equal(mesh.geometry.drawRange.count,0,'parent draws nothing in chunk mode');assert.ok(kids().every(k=>k.visible));
 const wide=new THREE.PerspectiveCamera(90,1,1,1000);wide.position.set(0,400,1);wide.lookAt(0,0,0);
 layer.updateView(frustumFor(wide));assert.equal(layer.view.visible,layer.view.chunks);
 if(layer.view.chunks>EXPLORED_DRAW_RULES.exitChunks){assert.equal(layer.view.chunkMode,false);assert.equal(mesh.geometry.drawRange.count/3,total,'whole mode: one draw of everything explored');assert.ok(kids().every(k=>!k.visible));}
 // explored-only still holds in chunk mode: un-explore and the children restart
 vision.fill(0);vision[0]=1;layer.sync(vision,width);layer.updateView(frustumFor(near));
 assert.ok(tris()<total/4,'only explored ground plus margin is in the chunks after a restart');
 layer.release();assert.equal(kids().length,0,'release removes the child chunks');
});
test('a plane drawn everywhere (the mist sheet) is chunked by its flat position',()=>{
 const size=160,mesh=ground(size,32);mesh.rotation.x=0;const g=new THREE.PlaneGeometry(size,size,32,32);const plane=new THREE.Mesh(g,new THREE.MeshBasicMaterial());plane.rotation.x=-Math.PI/2;
 const layer=new ExploredDraw(plane,size,false,{plane:true,all:true}),n=16;layer.sync(new Uint8Array(n*n),n);
 assert.equal(layer.stats.drawn,layer.stats.total,'everything is drawn although nothing is explored');
 const kids=plane.children.filter(c=>c.isMesh);assert.ok(kids.length>=16);assert.equal(kids.reduce((s,k)=>s+k.geometry.drawRange.count/3,0),layer.stats.total);
});

test('wide and moving cameras keep every potentially visible mist triangle without uploading new indices',()=>{
 const size=2080,g=new THREE.PlaneGeometry(size,size,64,64),pos=g.attributes.position,source=g.index;
 for(let i=0;i<pos.count;i++)pos.setZ(i,10+16*Math.cos(pos.getY(i)/80)*Math.sin(pos.getX(i)/79));
 const plane=new THREE.Mesh(g,new THREE.MeshBasicMaterial({transparent:true}));
 plane.rotation.x=-Math.PI/2;plane.position.y=.45;
 const layer=new ExploredDraw(plane,size,false,{plane:true,all:true}),vision=new Uint8Array(16*16);
 layer.sync(vision,16);
 const packed=g.index,version=packed.version,cam=new THREE.PerspectiveCamera(38,1280/720,.5,1900);
 const key=(index,i)=>[index.getX(i),index.getX(i+1),index.getX(i+2)].join(',');
 const originals=new Set();
 for(let i=0;i<source.count;i+=3)originals.add(key(source,i));
 function check(x,z,d,pitch,yaw){
  cam.position.set(x+Math.sin(yaw)*Math.cos(pitch)*d,11.2+Math.sin(pitch)*d,z+Math.cos(yaw)*Math.cos(pitch)*d);
  cam.lookAt(x,11.2,z);cam.updateMatrixWorld();
  const f=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  layer.sync(vision,16);layer.updateView(f);
  assert.equal(g.index,packed);assert.equal(packed.version,version);
  const submitted=new Set(),active=[plane,...plane.children].filter(m=>m.visible&&m.geometry.drawRange.count);
  assert.ok(active.length<=EXPLORED_DRAW_RULES.chunks);
  for(const m of active){
   assert.equal(m.geometry.index,packed);assert.equal(m.geometry.attributes.position,pos);
   const {start,count}=m.geometry.drawRange;
   for(let i=start;i<start+count;i+=3){
    const tri=key(packed,i);
    assert.ok(originals.has(tri)&&!submitted.has(tri),'submit original triangles at most once');
    submitted.add(tri);
   }
  }
  plane.updateMatrixWorld(true);
  const points=Array.from({length:pos.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(plane.matrixWorld));
  const bounds=new THREE.Box3();
  for(let i=0;i<source.count;i+=3){
   bounds.makeEmpty();
   for(let j=0;j<3;j++)bounds.expandByPoint(points[source.getX(i+j)]);
   if(f.intersectsBox(bounds))assert.ok(submitted.has(key(source,i)),'a culled mist triangle would leave a hole');
  }
  return submitted.size;
 }
 const wide=check(0,0,520,.38,1.12);
 assert.ok(wide>0&&wide<originals.size*.6,'wide zoom avoids the old full sheet fallback');
 assert.ok(check(-760,740,58,.7,3.2)>0);
 plane.position.x=5000;
 assert.equal(check(0,0,520,.38,1.12),0,'recompute bounds if the mesh moves');
 plane.position.x=0;
 assert.equal(check(0,0,520,.38,1.12),wide);
 cam.far=8000;cam.updateProjectionMatrix();
 assert.equal(check(0,0,4300,Math.PI/2,0),originals.size);
 assert.equal(g.drawRange.count,source.count,'one draw when the whole sheet is visible');
 assert.equal(check(0,0,520,.38,1.12),wide);
 layer.release();assert.equal(g.index,source);assert.equal(plane.children.length,0);
});
