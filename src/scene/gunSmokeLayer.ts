import {BEND_GLSL,bendUniform} from './worldBend';
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {cloudsOf} from '../game/arms/gunfire';
import {beamsOf} from '../game/arms/heavy';
import {windNow} from '../game/wind';

/** What powder leaves in the air: a flash at the muzzle for a blink, then several soft low puffs that roll out of the barrel, sink, spread, drift with the wind and thin away.
 *  Every puff is a flat round turned to the eye, all in one draw. */
const PUFFS=6,MOST=720,FLASHES=48;
const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),p=new THREE.Vector3(),s=new THREE.Vector3();
const part=(n:number)=>{const v=Math.sin(n*127.1)*43758.5453;return v-Math.floor(v);};
export class GunSmokeLayer{
 private smoke:THREE.Mesh;private flash:THREE.InstancedMesh;private beam:THREE.InstancedMesh;private scene:THREE.Scene;private geo:THREE.InstancedBufferGeometry;private at:THREE.InstancedBufferAttribute;private look:THREE.InstancedBufferAttribute;private light={value:1};
 constructor(scene:THREE.Scene){
  this.scene=scene;const plane=new THREE.PlaneGeometry(2,2),g=this.geo=new THREE.InstancedBufferGeometry();g.index=plane.index;g.setAttribute('position',plane.attributes.position);
  this.at=new THREE.InstancedBufferAttribute(new Float32Array(MOST*4),4);this.look=new THREE.InstancedBufferAttribute(new Float32Array(MOST*2),2);
  for(const a of [this.at,this.look])a.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iAt',this.at);g.setAttribute('iLook',this.look);g.instanceCount=0;
  this.smoke=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uLight:this.light,...bendUniform},
   vertexShader:'attribute vec4 iAt;attribute vec2 iLook;varying vec2 vAt;varying vec2 vLook;'+BEND_GLSL+'void main(){vAt=position.xy;vLook=iLook;vec4 c=bend(viewMatrix*vec4(iAt.xyz,1.));c.xy+=position.xy*iAt.w*vec2(1.15,.8);gl_Position=projectionMatrix*c;}',
   // iLook: how thick, and a number of its own that makes the edge ragged
   fragmentShader:'uniform float uLight;varying vec2 vAt;varying vec2 vLook;void main(){float a=atan(vAt.y+.0001,vAt.x),r=length(vAt)*(1.+.09*sin(a*3.+vLook.y*6.)+.06*sin(a*5.-vLook.y*11.));float k=(1.-smoothstep(.15,1.,r))*vLook.x;if(k<.01)discard;gl_FragColor=vec4(mix(vec3(.62,.61,.58),vec3(.9,.89,.85),.5+.5*vAt.y)*uLight,k);}'}));
  this.smoke.frustumCulled=false;this.smoke.renderOrder=3;this.smoke.raycast=()=>{};this.smoke.visible=false;this.smoke.name='gun-smoke';scene.add(this.smoke);
  this.flash=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0),new THREE.MeshBasicMaterial({color:'#ffd27a'}),FLASHES);
  this.flash.count=0;this.flash.frustumCulled=false;this.flash.raycast=()=>{};this.flash.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(this.flash);
  this.beam=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:'#c8f7ff',transparent:true,opacity:.85,depthWrite:false}),120);this.beam.count=0;this.beam.frustumCulled=false;this.beam.raycast=()=>{};scene.add(this.beam);
 }
 private light2(g:Game){let n=0;const now=g.state.time;for(const b of beamsOf(g)){const age=now-b.at;if(age<0||age>.12||n>=120)continue;const dx=b.tx-b.x,dy=b.ty-b.y,dz=b.tz-b.z,l=Math.hypot(dx,dy,dz)||1,w=.05*(1-age/.12)+.012;m.compose(p.set(b.x+dx/2,b.y+dy/2,b.z+dz/2),q.setFromEuler(e.set(-Math.asin(dy/l),Math.atan2(dx,dz),0,'YXZ')),s.set(w,w,l));e.order='XYZ';this.beam.setMatrixAt(n++,m);}this.beam.count=n;this.beam.visible=n>0;if(n)this.beam.instanceMatrix.needsUpdate=true;}
 /** Kept when the world is built anew. */
 get meshes():THREE.Object3D[]{return[this.smoke,this.flash,this.beam];}
 /** Puffs drawn just now. */
 get drawn(){return this.geo.instanceCount;}
 sync(g:Game,look:{x:number;z:number}){
  this.light2(g);const list=cloudsOf(g),now=g.state.time;let n=0,f=0;if(!list.length){this.geo.instanceCount=0;this.smoke.visible=false;this.flash.count=0;return;}
  const wind=windNow(g.state),wx=Math.sin(wind.toward)*wind.strength,wz=Math.cos(wind.toward)*wind.strength;this.light.value=g.isNight()?.35:1;
  for(let i=list.length-1;i>=0;i--){
   const c=list[i],age=now-c.at;if(age<0||age>c.lasts||Math.hypot(c.x-look.x,c.z-look.z)>130||!g.visibleAt(c.x,c.z))continue;
   if(c.flash&&age<.14&&f<FLASHES){const k=.2+.18*Math.min(1.5,c.size);m.compose(p.set(c.x,c.y,c.z),q.setFromEuler(e.set(0,Math.atan2(c.dx,c.dz),0)),s.set(k*.6,k*.6,k*1.7));this.flash.setMatrixAt(f++,m);}
   const t=age/c.lasts,size=Math.min(1.5,c.size),own=part(c.at+c.x),out=1-Math.exp(-age*2.2),count=size<.3?2:PUFFS;
   for(let k=0;k<count&&n<MOST;k++,n++){
    // Each rolls its own way out of the barrel and slows; the air takes them on, each a little differently.
    const r=part(own*97+k),r2=part(own*53+k*7),side=(r-.5)*(.5+1.3*out),run=out*(.35+k*.42)*Math.min(1.2,size+.3),drift=age*(.3+.22*r2);
    this.at.setXYZW(n,c.x+c.dx*run-c.dz*side+wx*drift,c.y-.45*out+(r2-.5)*.4*out+age*.05,c.z+c.dz*run+c.dx*side+wz*drift,(.16+.42*out+age*.07)*(.7+.6*r)*(.55+.45*size));
    this.look.setXY(n,.5*Math.min(1,size+.25)*Math.min(1,age/.06)*(1-t)*(1-t*.4),r*3);
   }
  }
  this.geo.instanceCount=n;this.smoke.visible=n>0;this.at.needsUpdate=this.look.needsUpdate=n>0;this.flash.count=f;this.flash.instanceMatrix.needsUpdate=f>0;
 }
 dispose(){this.scene.remove(this.smoke,this.flash,this.beam);this.beam.geometry.dispose();(this.beam.material as THREE.Material).dispose();this.beam.dispose();this.geo.dispose();(this.smoke.material as THREE.Material).dispose();this.flash.geometry.dispose();(this.flash.material as THREE.Material).dispose();this.flash.dispose();}
}
