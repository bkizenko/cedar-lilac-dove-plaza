import {BEND_GLSL,bendUniform} from './worldBend';
import * as THREE from 'three';
import type {Unit} from '../game/types';
const struck=new WeakMap<Unit,{hp:number;until:number}>();
/** In a fight: ordered at somebody, running in fear, or hurt in the last seconds. */
export function inFight(u:Unit){
 const now=performance.now(),k=struck.get(u);if(!k)struck.set(u,{hp:u.hp,until:0});else{if(u.hp<k.hp-.01)k.until=now+5000;k.hp=u.hp;}
 return !!u.assault||!!u.rout||u.order==='attack'||(struck.get(u)!.until>now);
}
/** One small bar over each head, turned to the eye. All in one draw. */
export class HealthBars{
 readonly mesh:THREE.InstancedMesh;private data:THREE.InstancedBufferAttribute;private n=0;private q=new THREE.Quaternion();private m=new THREE.Matrix4();private p=new THREE.Vector3();private s=new THREE.Vector3();private eye=new THREE.Vector3();
 private scene:THREE.Scene;private room:number;
 constructor(scene:THREE.Scene,room=1024){this.scene=scene;this.room=room;
  const geo=new THREE.PlaneGeometry(1,1);this.data=new THREE.InstancedBufferAttribute(new Float32Array(room*3),3);this.data.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('iBar',this.data);
  const mat=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{...bendUniform},
   vertexShader:'attribute vec3 iBar;varying vec3 vBar;varying vec2 vAt;'+BEND_GLSL+'void main(){vBar=iBar;vAt=uv;gl_Position=projectionMatrix*bend(modelViewMatrix*instanceMatrix*vec4(position,1.));}',
   // iBar: share of health, side (0 ours, 1 not ours), chosen
   fragmentShader:'varying vec3 vBar;varying vec2 vAt;void main(){float ed=step(vAt.x,.03)+step(.97,vAt.x)+step(vAt.y,.17)+step(.83,vAt.y);vec3 good=mix(mix(vec3(.85,.33,.16),vec3(.36,.78,.32),smoothstep(.25,.7,vBar.x)),vec3(.86,.24,.18),vBar.y);vec3 c=vAt.x<vBar.x?good:vec3(.09,.08,.07);if(ed>.5)c=mix(vec3(.05),vec3(1.,.96,.82),vBar.z);gl_FragColor=vec4(c,.92);\n#include <colorspace_fragment>\n}'});
  this.mesh=new THREE.InstancedMesh(geo,mat,room);this.mesh.count=0;this.mesh.frustumCulled=false;this.mesh.renderOrder=20;this.mesh.raycast=()=>{};this.mesh.name='health-bars';scene.add(this.mesh);
 }
 begin(camera:THREE.Camera){this.n=0;this.q.copy(camera.quaternion);this.eye.copy(camera.position);}
 put(u:Unit,chosen:boolean,hovered:boolean){
  if(this.n>=this.room)return;const d=Math.hypot(u.x-this.eye.x,u.y-this.eye.y,u.z-this.eye.z);if(d>170)return;
  const size=Math.min(1.05,Math.max(.8,d*.0125),d*.13)*(hovered?1.2:1);
  this.p.set(u.x,u.y+2.35*(u.stature||1),u.z);this.s.set(size,size*.24,1);this.m.compose(this.p,this.q,this.s);this.mesh.setMatrixAt(this.n,this.m);
  this.data.setXYZ(this.n++,Math.max(0,Math.min(1,u.hp/Math.max(1,u.maxHp))),u.team===0?0:1,chosen?1:0);
 }
 end(){this.mesh.count=this.n;this.mesh.visible=this.n>0;if(this.n){this.mesh.instanceMatrix.needsUpdate=true;this.data.needsUpdate=true;}}
 dispose(){this.scene.remove(this.mesh);this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();}
}
