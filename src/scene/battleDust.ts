import {BEND_GLSL,bendUniform} from './worldBend';
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {windNow} from '../game/wind';
import {unitCombatRole} from '../game/combatDoctrine';

/** What a fight throws up round the player's own eyes: dust from running feet and hooves and from the scuffle, and the specks of every blow. All of it one draw. */
export const DUST={most:420,meters:46,lasts:3.6,/** puffs a second: one who runs, one who rides, one who fights */run:2.4,ride:8,fight:1.5} as const;
const specks=170,col=new THREE.Color();
export class BattleDust{
 private mesh:THREE.Mesh;private geo:THREE.InstancedBufferGeometry;private at:THREE.InstancedBufferAttribute;private tone:THREE.InstancedBufferAttribute;private scene:THREE.Scene;
 private born=new Float32Array(DUST.most).fill(-99);private from=new Float32Array(DUST.most*4);private next=0;private clock=0;
 constructor(scene:THREE.Scene){
  this.scene=scene;const plane=new THREE.PlaneGeometry(2,2),g=this.geo=new THREE.InstancedBufferGeometry(),n=DUST.most+specks;g.index=plane.index;g.setAttribute('position',plane.attributes.position);
  this.at=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);this.tone=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);for(const a of [this.at,this.tone])a.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iAt',this.at);g.setAttribute('iTone',this.tone);g.instanceCount=0;
  this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...bendUniform},
   vertexShader:'attribute vec4 iAt;attribute vec4 iTone;varying vec2 vAt;varying vec4 vTone;varying float vHard;'+BEND_GLSL+'void main(){vAt=position.xy;vec4 c=bend(viewMatrix*vec4(iAt.xyz,1.));float near=clamp((-c.z-.5)/1.6,0.,1.);vHard=step(iAt.w,.17);vTone=vec4(iTone.rgb,iTone.a*mix(near,1.,vHard));c.xy+=position.xy*iAt.w;gl_Position=projectionMatrix*c;}',
   fragmentShader:'varying vec2 vAt;varying vec4 vTone;varying float vHard;void main(){float r=length(vAt),k=mix((1.-smoothstep(.1,1.,r)),step(r,.8),vHard)*vTone.a;if(k<.012)discard;gl_FragColor=vec4(vTone.rgb*(.9+.14*vAt.y),k);}'}));
  this.mesh.name='battle-dust';this.mesh.frustumCulled=false;this.mesh.renderOrder=3;this.mesh.raycast=()=>{};this.mesh.visible=false;scene.add(this.mesh);
 }
 get meshes():THREE.Object3D[]{return[this.mesh];}
 get drawn(){return this.geo.instanceCount;}
 private puff(x:number,y:number,z:number,size:number){const i=this.next;this.next=(i+1)%DUST.most;this.born[i]=this.clock;this.from.set([x,y,z,size],i*4);}
 /** on: the player stands in it. Otherwise nothing is drawn. */
 sync(g:Game,eye:{x:number;y:number;z:number},dt:number,on:boolean){
  if(!on){this.mesh.visible=false;this.geo.instanceCount=0;if(this.clock)this.born.fill(-99);return;}
  const s=g.state,wet=s.weather==='rain'||s.weather==='storm'||s.weather==='flood';if(!s.paused)this.clock+=dt;
  if(!s.paused&&!wet)for(const u of s.units){
   if(u.hp<=0||Math.abs(u.x-eye.x)>DUST.meters||Math.abs(u.z-eye.z)>DUST.meters)continue;const v=Math.hypot(u.vx,u.vz),rides=unitCombatRole(u)==='mounted',rate=v>5?(rides?DUST.ride:DUST.run)*Math.min(1.4,v/7):u.order==='attack'&&u.target&&u.range<8&&v<2&&u.cd>0?DUST.fight:0;
   if(rate&&Math.random()<rate*dt)this.puff(u.x+(Math.random()-.5)*.7,u.y+.12,u.z+(Math.random()-.5)*.7,rides?1.35:.85+Math.random()*.4);
  }
  const w=windNow(s),wx=Math.sin(w.toward)*w.strength,wz=Math.cos(w.toward)*w.strength,light=g.isNight()?.3:1;let n=0;
  for(let i=0;i<DUST.most;i++){
   const age=this.clock-this.born[i];if(age<0||age>DUST.lasts)continue;const o=i*4,t=age/DUST.lasts,k=this.from[o+3],out=1-Math.exp(-age*1.7);
   this.at.setXYZW(n,this.from[o]+wx*age*.35,this.from[o+1]+(.25+out*.75)*k,this.from[o+2]+wz*age*.35,(.24+out*1.05)*k);this.tone.setXYZW(n++,.6*light,.52*light,.4*light,.27*Math.min(1,age/.18)*(1-t)*(1-t));
  }
  for(const p of s.particles){if(n>=DUST.most+specks)break;if(Math.abs(p.x-eye.x)>40||Math.abs(p.z-eye.z)>40||Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z)<.8)continue;col.set(p.color);this.at.setXYZW(n,p.x,p.y,p.z,Math.min(.05,p.r*.24,Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z)*.011));this.tone.setXYZW(n++,col.r*light*.75,col.g*light*.75,col.b*light*.75,Math.min(1,p.life*4));}
  this.geo.instanceCount=n;this.mesh.visible=n>0;this.at.needsUpdate=this.tone.needsUpdate=n>0;
 }
 dispose(){this.scene.remove(this.mesh);this.geo.dispose();(this.mesh.material as THREE.Material).dispose();}
}
