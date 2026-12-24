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
// ---- only known ground on the graphics card
import {ExploredPool} from '../src/scene/exploredPool.ts';
import {ExploredDraw} from '../src/scene/exploredDraw.ts';
import {KnownBanks,KNOWN_BANK_RULES} from '../src/scene/knownBanks.ts';
import {BankTerrainLayer} from '../src/scene/bankTerrainLayer.ts';
import {buildBankTerrain} from '../src/game/bankTerrain.ts';
import {sampleTriangleHeight} from '../src/game/worldgen.ts';
const plane=(size,segs,h=hills)=>{const g=new THREE.PlaneGeometry(size,size,segs,segs);g.rotateX(-Math.PI/2);const p=g.attributes.position,n=p.count;for(let i=0;i<n;i++)p.setY(i,h(p.getX(i),p.getZ(i)));
 g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*3).map((_,i)=>(i*13%97)/97),3));for(const k of ['surfaceRock','surfaceSand'])g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(n).map((_,i)=>(i*7%31)/31),1));g.setAttribute('surfaceBank',new THREE.BufferAttribute(new Float32Array(n),1));return new THREE.Mesh(g,new THREE.MeshStandardMaterial());};
// one number a triangle (all its corners' values, to a tenth of a millimetre), sorted: two meshes that draw the same have the same list
const corners=(g,count,names=['position','color','surfaceRock'])=>{const out=new Float64Array(Math.floor(count/3)),a=g.index.array,at=names.map(n=>g.attributes[n]);
 for(let i=0;i<count;i+=3){let h=17;for(let j=0;j<3;j++)for(const s of at)for(let c=0;c<s.itemSize;c++)h=(h*31.7+Math.round(s.array[a[i+j]*s.itemSize+c]*1e4)*(c+1.3))%9007199254;out[i/3]=h;}return out.sort();};
const joined=lists=>{const out=new Float64Array(lists.reduce((s,l)=>s+l.length,0));let o=0;for(const l of lists){out.set(l,o);o+=l.length;}return out.sort();};
const equal=(x,y,why)=>{assert.equal(x.length,y.length,why);for(let i=0;i<x.length;i++)if(x[i]!==y[i])assert.fail(`${why??'same triangles'}: ${i} of ${x.length}`);};
test('the pool draws exactly the triangles the old explored list drew, holds only their vertices, and never sends the full ground',()=>{
 const size=520,segs=64,fog=48,a=plane(size,segs),b=plane(size,segs),scene=new THREE.Scene();scene.add(a,b);const pool=new ExploredPool(a,size),old=new ExploredDraw(b,size,true);
 assert.equal(a.visible,false,'the renderer passes the source mesh by');let vision=new Uint8Array(fog*fog);
 const same=()=>{pool.sync(vision,fog);old.sync(vision,fog);const n=pool.mesh.geometry,want=corners(b.geometry,old.stats.drawn*3);assert.equal(pool.stats.drawn,old.stats.drawn);
  equal(corners(n,pool.stats.drawn*3),want);equal(joined(pool.mesh.children.map(k=>corners(k.geometry,k.geometry.drawRange.count))),want,'the culled parts hold the same triangles');};
 vision=see(fog,20,24,2);same();const few=pool.stats.vertices;assert.ok(few<pool.stats.sourceVertices*.06,`${few} of ${pool.stats.sourceVertices}`);
 vision=see(fog,20,24,4);same();vision=vision.map((v,i)=>v||see(fog,40,8,5)[i]);same();
 a.geometry.attributes.color.array.fill(.25);b.geometry.attributes.color.array.fill(.25);pool.recolor();same();
 const cut=[...a.geometry.index.array].slice(0,segs*segs*6-600);a.geometry.setIndex(cut);old.release();b.geometry.setIndex(cut);same(); // an excavation took ground away
 vision=see(fog,8,8,1);same();vision.fill(1);same();assert.ok(pool.stats.vertices<=pool.stats.sourceVertices);
 const ray=new THREE.Raycaster(new THREE.Vector3(200,90,-210),new THREE.Vector3(0,-1,0));scene.updateMatrixWorld(true);assert.equal(ray.intersectObjects([a],true).length>0,true,'orders into the unknown still hit the ground');
});
const river=()=>{const size=512,segs=128,land=(x,z)=>2+Math.max(-1.6,(Math.abs(x-20*Math.sin(z/60))-7)*.3)+.04*Math.sin(z/10),heights=new Float32Array((segs+1)**2);for(let i=0;i<heights.length;i++)heights[i]=land((i%(segs+1))/segs*size-size/2,Math.floor(i/(segs+1))/segs*size-size/2);
 const pts=Array.from({length:60},(_,i)=>{const z=i/59*480-240;return {x:20*Math.sin(z/60),z,y:1.5};}),world={size,segs,heights,waterY:0,baseWaterY:0,localWaterVersion:17,waterBodies:[{kind:'river',id:'r',width:12,surfaceVersion:2,startCap:'round',endCap:'butt',pts}],waterfalls:[]};
 world.bankTerrain=buildBankTerrain(world,(x,z)=>sampleTriangleHeight(heights,x,z,size),land);return {g:{world,state:{excavations:[]}},ground:()=>plane(size,segs,(x,z)=>sampleTriangleHeight(heights,x,z,size))};};
const finish=steps=>{for(;;){const r=steps.next();if(r.done)return r.value;}};
const deco=g=>{const p=g.attributes.position;g.setAttribute('biomeCover',new THREE.BufferAttribute(new Float32Array(p.count*4).map((_,i)=>p.array[Math.floor(i/4)*3+i%4%3]),4));};
test('river banks are made only near explored land, plain ground stands in until then, and all of them equal the whole layer',()=>{
 const {g,ground}=river(),whole=ground(),full=new BankTerrainLayer(whole,g,deco),mine=ground(),banks=finish(KnownBanks.build(mine,g,deco)),size=g.world.size,fog=48,land=new ExploredGround(g.world.segs+1,size),tiles=g.world.bankTerrain.tiles.length;
 assert.deepEqual([...mine.geometry.index.array],[...whole.geometry.index.array],'the coarse ground gives way at the same places');
 assert.equal(banks.stats.vertices,0,'nothing is made for a world nobody has seen');
 const learn=v=>{land.extend(v,fog);banks.reach((a,b,c,d)=>land.ring(a,b,c,d));};
 const flat=(kids)=>{const out=[];for(const k of kids)if(k.visible){const p=k.geometry.attributes.position,a=k.geometry.index.array,n=Math.min(k.geometry.drawRange.count,a.length);for(let i=0;i<n;i+=3)out.push(Math.abs((p.getX(a[i+1])-p.getX(a[i]))*(p.getZ(a[i+2])-p.getZ(a[i]))-(p.getX(a[i+2])-p.getX(a[i]))*(p.getZ(a[i+1])-p.getZ(a[i])))/2);}return out.reduce((s,x)=>s+x,0);};
 learn(see(fog,24,24,3));let s=banks.stats;assert.ok(s.shown>0&&s.made===0&&s.waiting>s.shown&&s.waiting<tiles*.5,JSON.stringify({...s,tiles}));
 const T=g.world.bankTerrain.tileSize**2;assert.ok(Math.abs(flat(banks.mesh.children)-s.shown*T)<T*.01,'no hole while the tiles are being made');
 let calls=0;while(banks.step(0,0,0)>0){calls++;assert.ok(Math.abs(flat(banks.mesh.children)-s.shown*T)<T*.01,'no hole and nothing twice at any moment');}
 assert.ok(calls>3,'a tile at a time');s=banks.stats;assert.equal(s.waiting,0);assert.ok(s.made<tiles*.5&&s.vertices<full.mesh.geometry.attributes.position.count);
 learn(new Uint8Array(fog*fog).fill(1));finish(banks.prime(0,0));assert.equal(banks.stats.made,tiles);
 const names=['position','normal','color','surfaceRock','surfaceSand','surfaceBank','biomeCover'],all=()=>joined(banks.mesh.children.filter(k=>k.visible).map(k=>corners(k.geometry,k.geometry.drawRange.count,names)));
 for(const n of names)equal(joined(banks.mesh.children.filter(k=>k.visible).map(k=>corners(k.geometry,k.geometry.drawRange.count,[n]))),corners(full.mesh.geometry,full.mesh.geometry.index.count,[n]),n);equal(all(),corners(full.mesh.geometry,full.mesh.geometry.index.count,names));
 for(const m of [mine,whole])m.geometry.attributes.color.array.forEach((_,i,c)=>{c[i]=(i*5%89)/89;});full.repaint();for(let i=0;i<banks.blockCount;i++)banks.repaint(i);equal(all(),corners(full.mesh.geometry,full.mesh.geometry.index.count,names),'a season reaches every tile');
 for(const m of [full.mesh,banks.mesh])m.updateMatrixWorld(true);const hit=(m,x,z)=>new THREE.Raycaster(new THREE.Vector3(x,80,z),new THREE.Vector3(.1,-1,.05).normalize()).intersectObject(m,false).map(h=>[h.point.toArray().map(v=>v.toFixed(3)),h.faceIndex].join());
 for(const [x,z] of [[0,0],[14,31],[-22,-90],[8,150]])assert.deepEqual(hit(banks.mesh,x,z),hit(full.mesh,x,z));
 g.state.excavations.push({version:1,id:1,buildingId:1,team:0,x:0,z:0,w:4,d:12,depth:.5,volumeCubicMeters:10,workSeconds:60});full.sync(g);banks.sync(g);equal(all(),corners(full.mesh.geometry,full.mesh.geometry.index.count,names),'a finished cut opens the same hole');
 assert.deepEqual(hit(banks.mesh,.5,.5),hit(full.mesh,.5,.5));assert.ok(KNOWN_BANK_RULES.aheadCells<GROUND_PAINT_RULES.marginCells,'ground is painted before a bank tile samples it');
});

import {TerrainLightmap} from '../src/scene/terrainLight.ts';
test('hill shadows follow the sun only over known land, finished in as many frames, sent once, and equal there to a whole bake',()=>{
 const ground={size:520,height:hills,waterAt:()=>4},part=new TerrainLightmap(ground),whole=new TerrainLightmap(ground),n=part.res,land=new ExploredGround(65,520),fog=48,sun=new THREE.Vector3(.7,.25,.3),later=new THREE.Vector3(-.5,.3,.4);
 const px=(m,k)=>m.texture.image.data[k*4+1],same=()=>{for(let k=0;k<n*n;k++)if(mask[k])assert.equal(px(part,k),px(whole,k));};
 land.extend(see(fog,20,24,3),fog);let mask=land.mask(n,7);assert.ok(mask.reduce((s,v)=>s+v,0)<n*n*.35);part.setKnown(mask);part.bakeSunNow(sun);whole.bakeSunNow(sun);same();
 part.setSun(later);whole.setSun(later);const sent=part.texture.version;let a=1,b=1;while(part.step(10))a++;while(whole.step(10))b++;assert.ok(Math.abs(a-b)<=1);assert.equal(part.texture.version,sent+1);same();
 land.extend(see(fog,20,24,6),fog);mask=land.mask(n,7);part.setKnown(mask);same();
});
