import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Game} from '../game/sim';
/** A few plain birds pecking about each hen house by day. The flock itself is only a number; nothing here is saved. */
const MAX=160,PER_HOUSE=8,DISTANCE=140,COLOURS=['#a8623a','#e6dcc6','#5b4334','#c98f4e'].map(c=>new THREE.Color(c));
export class HenLayer{
 private mesh:THREE.InstancedMesh;private scene:THREE.Scene;private m=new THREE.Matrix4();private q=new THREE.Quaternion();private e=new THREE.Euler();private p=new THREE.Vector3();private one=new THREE.Vector3(1,1,1);
 constructor(scene:THREE.Scene){this.scene=scene;
  const part=(g:THREE.BufferGeometry)=>{const n=g.toNonIndexed();g.dispose();return n;};
  const geo=mergeGeometries([part(new THREE.SphereGeometry(.17,7,5).scale(.8,.85,1.25).translate(0,.24,0)),part(new THREE.SphereGeometry(.075,6,4).translate(0,.44,.2)),part(new THREE.ConeGeometry(.03,.08,4).rotateX(Math.PI/2).translate(0,.43,.3)),part(new THREE.ConeGeometry(.1,.24,5).rotateX(-.9).translate(0,.36,-.2)),part(new THREE.BoxGeometry(.03,.14,.03).translate(.05,.07,0)),part(new THREE.BoxGeometry(.03,.14,.03).translate(-.05,.07,0))])!;
  this.mesh=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({roughness:.95}),MAX);this.mesh.count=0;this.mesh.frustumCulled=false;this.mesh.raycast=()=>{};scene.add(this.mesh);}
 sync(g:Game,camera:THREE.Vector3){let n=0;const t=g.state.time;
  if(!g.isNight())for(const b of g.state.buildings){
   if(b.type!=='henhouse'||b.hp<=0||!b.hen||b.hen.hens<=0||b.team!==0&&!g.visibleAt(b.x,b.z)||Math.hypot(b.x-camera.x,b.z-camera.z)>DISTANCE)continue;
   for(let i=0;i<Math.min(PER_HOUSE,b.hen.hens)&&n<MAX;i++){
    // A slow walk round its own patch, stopping now and then to peck.
    const k=b.id*7+i*13,w=t*(.05+i%3*.015)+k,step=Math.floor(w),f=Math.min(1,(w-step)*2.2),at=(s:number)=>{const a=Math.sin(s*12.9898+k)*43758.5453,r=Math.sin(s*78.233+k)*12543.123;return [b.x+Math.cos((a-Math.floor(a))*Math.PI*2)*(2.6+(r-Math.floor(r))*2.4),b.z+Math.sin((a-Math.floor(a))*Math.PI*2)*(2.6+(r-Math.floor(r))*2.4)];};
    const [ax,az]=at(step),[bx,bz]=at(step+1),x=ax+(bx-ax)*f,z=az+(bz-az)*f,still=f>=1;
    this.p.set(x,g.height(x,z),z);this.e.set(still&&Math.sin(t*5+k)>.2?.55:0,Math.atan2(bx-ax,bz-az),0,'YXZ');this.q.setFromEuler(this.e);this.m.compose(this.p,this.q,this.one);this.mesh.setMatrixAt(n,this.m);this.mesh.setColorAt(n++,COLOURS[(k>>>0)%COLOURS.length]);
   }}
  this.mesh.count=n;this.mesh.visible=n>0;if(n){this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;}}
 dispose(){this.scene.remove(this.mesh);this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.mesh.dispose();}
}
