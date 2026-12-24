import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MistSheet,MIST_RULES} from '../src/scene/mistSheet.ts';
import {ExploredGround,SpanWalk,joinSpans,seasonMoved,GROUND_PAINT_RULES} from '../src/scene/exploredGround.ts';
import {PainterGround} from '../src/scene/painterGround.ts';
const hills=(x,z)=>10+6*Math.sin(x/70)*Math.cos(z/53);
const lay=(size,segs)=>{const m=new MistSheet(new THREE.MeshBasicMaterial());m.mesh.rotation.x=-Math.PI/2;for(const _ of m.lay(size,segs,hills));return m;};
const see=(fog,cx,cz,r)=>{const v=new Uint8Array(fog*fog);for(let z=0;z<fog;z++)for(let x=0;x<fog;x++)if(Math.hypot(x-cx,z-cz)<=r)v[z*fog+x]=1;return v;};
const count=v=>v.reduce((s,x)=>s+(x?1:0),0);
const triangles=m=>{const out=[];for(const k of m.mesh.children){const a=k.geometry.index.array,n=k.geometry.drawRange.count;for(let i=0;i<n;i+=3)out.push([a[i],a[i+1],a[i+2]]);}return out;};
const check=(m,size)=>{ // closed: every inner edge is used once each way; and the sheet covers the map exactly once, all facing up
 const p=m.mesh.children[0].geometry.getAttribute('position'),edges=new Map();let area=0;
 for(const t of triangles(m)){const [a,b,c]=t,A=((p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-(p.getX(c)-p.getX(a))*(p.getY(b)-p.getY(a)))/2;assert.ok(A>1e-6,'no folded or empty triangle');area+=A;
  for(const [i,j] of [[a,b],[b,c],[c,a]]){const k=i+'>'+j;assert.ok(!edges.has(k),'edge used twice the same way');edges.set(k,1);}}
 assert.ok(Math.abs(area-size*size)<size*size*1e-6,'covers the map once');
 const border=i=>Math.abs(Math.abs(p.getX(i))-size/2)<1e-3||Math.abs(Math.abs(p.getY(i))-size/2)<1e-3;
 for(const k of edges.keys()){const [i,j]=k.split('>').map(Number);if(!edges.has(j+'>'+i))assert.ok(border(i)&&border(j),'an open edge inside the sheet');}
};
test('the mist is one closed sheet with fine parts near explored land and coarse ones elsewhere, also after exploring more',()=>{
 for(const [size,segs,fog] of [[1040,256,192],[1560,384,192],[2940,724,271]]){
  const m=lay(size,segs);let v=see(fog,fog*.3,fog*.6,5);m.sync(v,fog,count(v));if(size<2000)check(m,size);
  const before=m.stats.triangles;assert.ok(before<m.stats.fullTriangles*.25,`${size}: ${before} of ${m.stats.fullTriangles}`);
  v=see(fog,fog*.35,fog*.55,22);m.sync(v,fog,count(v));if(size<2000)check(m,size);assert.ok(m.stats.triangles>before);
  const P=MIST_RULES.parts,p=m.mesh.children[0].geometry.getAttribute('position');
  for(const [r,k] of m.mesh.children.entries())assert.equal(k.geometry.drawRange.count%3,0,'row '+r);
  // everything within the margin of explored land is as fine as the ground
  const longest=new Map();for(const t of triangles(m)){const x=(p.getX(t[0])+p.getX(t[1])+p.getX(t[2]))/3,z=-(p.getY(t[0])+p.getY(t[1])+p.getY(t[2]))/3,cx=Math.floor((x/size+.5)*fog),cz=Math.floor((z/size+.5)*fog);if(Math.hypot(cx-fog*.35,cz-fog*.55)<=24)longest.set(1,Math.max(longest.get(1)??0,Math.abs(p.getX(t[0])-p.getX(t[1])),Math.abs(p.getX(t[1])-p.getX(t[2]))));}
  assert.ok(longest.get(1)<=size/segs+1e-3);
  v.fill(1);m.sync(v,fog,count(v));assert.equal(m.stats.triangles,m.stats.fullTriangles,'a wholly explored world keeps the full sheet');assert.ok(P);
 }
});
test('a camera draws every part of the mist it can see and leaves out rows it cannot',()=>{
 const size=2080,m=lay(size,512),fog=192,v=see(fog,96,96,8);m.sync(v,fog,count(v));const scene=new THREE.Scene();scene.add(m.mesh);scene.updateMatrixWorld(true);
 const cam=new THREE.PerspectiveCamera(38,16/9,.5,1900),f=new THREE.Frustum(),q=new THREE.Vector3(),p=m.mesh.children[0].geometry.getAttribute('position');
 for(const [x,z,d,pitch,yaw] of [[0,0,45,.8,0],[300,-200,120,.4,1],[-600,500,220,.25,2.3],[0,0,900,1.2,0]]){
  cam.position.set(x+Math.sin(yaw)*Math.cos(pitch)*d,12+Math.sin(pitch)*d,z+Math.cos(yaw)*Math.cos(pitch)*d);cam.lookAt(x,12,z);cam.updateMatrixWorld();
  f.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));m.updateView(f);
  for(const k of m.mesh.children){const a=k.geometry.index.array,{start,count:n}=k.geometry.drawRange,end=[...Array(0)];const all=k.geometry.index.count;
   for(let i=0;i<all;i+=3){if(k.visible&&i>=start&&i<start+n)continue;for(let j=0;j<3;j++){q.fromBufferAttribute(p,a[i+j]).applyMatrix4(m.mesh.matrixWorld);assert.ok(!f.containsPoint(q),'a visible corner was left out');}}assert.equal(end.length,0);}
 }
});
test('the cost of the mist over unexplored land hardly grows with the map',()=>{
 const tri=(size,segs,fog)=>{const m=lay(size,segs),r=Math.round(60/(size/fog)),v=see(fog,fog>>1,fog>>1,r);m.sync(v,fog,count(v));return m.stats;};
 const s=tri(1040,256,192),h=tri(2080,512,192),v=tri(2940,724,271);
 assert.ok(h.triangles<h.fullTriangles*.2&&v.triangles<v.fullTriangles*.2,JSON.stringify({s,h,v}));
});
test('only explored ground is painted, new ground at once, and a season is spread over frames with the same colours as one whole paint',()=>{
 const size=1040,segs=128,w=segs+1,n=w*w,fog=192,pos=new Float32Array(n*3);for(let i=0;i<n;i++){const x=(i%w)/segs*size-size/2,z=Math.floor(i/w)/segs*size-size/2;pos.set([x,hills(x,z),z],i*3);}
 const land=new Float32Array(n*5).map((_,i)=>(i*7%11)/11),painter=new PainterGround({world:{waterY:4},state:{seed:5}},new THREE.BufferAttribute(pos,3),land,new Uint8Array(n).map((_,i)=>i%9),null);
 const a={spring:.2,summer:.8,autumn:0,winter:0,snow:0},b={spring:0,summer:.6,autumn:.4,winter:0,snow:0},whole=new Float32Array(n*3),out=new Float32Array(n*3).fill(-1);
 const g=new ExploredGround(w,size),v=see(fog,60,90,9),paint=s=>(f,t)=>painter.paint(out,s,f,t);
 new SpanWalk(joinSpans(g.extend(v,fog))).step(Infinity,paint(a));painter.paint(whole,a);
 let known=0;for(let i=0;i<n;i++)if(g.known[i]){known++;assert.equal(out[i*3],whole[i*3]);assert.equal(out[i*3+2],whole[i*3+2]);}
 assert.equal(known,g.count);assert.ok(known>0&&known<n*.05,'only the explored part');assert.deepEqual(g.extend(v,fog),[]);
 // every ground triangle whose middle lies in a drawn cell has three painted corners
 const m=GROUND_PAINT_RULES.marginCells;for(let z=0;z<segs;z++)for(let x=0;x<segs;x++){const cx=Math.floor((x+.5)/segs*fog),cz=Math.floor((z+.5)/segs*fog);let near=false;for(let dz=-m;dz<=m;dz++)for(let dx=-m;dx<=m;dx++)if(v[(cz+dz)*fog+cx+dx])near=true;if(near)for(const i of [z*w+x,z*w+x+1,(z+1)*w+x,(z+1)*w+x+1])assert.ok(g.known[i]);}
 assert.ok(seasonMoved(a,b)&&!seasonMoved(a,{...a,summer:.805}));
 const walk=new SpanWalk(joinSpans(g.spans));let frames=0,most=0;painter.paint(whole,b);
 for(let done=false;!done;frames++){let did=0;done=walk.step(200,(f,t)=>{did+=t-f;paint(b)(f,t);});most=Math.max(most,did);}
 assert.ok(frames>1&&most<=200);for(let i=0;i<n;i++)if(g.known[i])assert.equal(out[i*3+1],whole[i*3+1]);
 const more=see(fog,60,90,12);const added=g.extend(more,fog);assert.ok(added.length>0);for(let k=0;k<added.length;k+=2)for(let i=added[k];i<added[k+1];i++)assert.ok(g.known[i]);
});
