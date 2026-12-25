import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Game} from '../game/sim';
import {plotsOf,PLOT,THIRST,wetness,type Plot} from '../game/foragers/plots';
import {tuftFood,tuftLeaves,tuftMaterial,type TuftKind} from './cropTufts';
/** Seed in the ground, as it stands in the simulation (game/foragers/plots.ts): the heap where some fell and came up, and the patches people dug.
 *  Height is growth, yellow is thirst, brown is dead, gold is ripe, and a ring of thorn stands where people have learnt to keep the deer out. */
export const PLOT_LOOK={most:160,refresh:.25,tall:{grain:1.15,pulses:.75,tubers:.8}} as const;
const tint=(g:THREE.BufferGeometry,color:string)=>{const q=g.index?g.toNonIndexed():g;for(const k of Object.keys(q.attributes))if(k!=='position'&&k!=='normal')q.deleteAttribute(k);const c=new THREE.Color(color),n=q.getAttribute('position').count,a=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(a,i*3);q.setAttribute('color',new THREE.BufferAttribute(a,3));return q;};
const roll=(i:number,k:number)=>((Math.imul(i*37+k*101+7,0x45d9f3b)>>>0)%1000)/1000;
/** Turned earth in short ridges, with a ragged edge. */
function earth(){const parts:THREE.BufferGeometry[]=[],R=PLOT.radius;for(let i=0;i<9;i++){const z=(i-4)*.4,half=Math.sqrt(Math.max(.05,R*R-z*z))*(.88+.2*roll(i,1)),g=new THREE.CylinderGeometry(.2,.26,half*2,5,4,false,0,Math.PI);g.rotateZ(Math.PI/2);g.rotateX(-Math.PI/2);const p=g.getAttribute('position');for(let k=0;k<p.count;k++)p.setXYZ(k,p.getX(k),p.getY(k)*.42+roll(k,i)*.035,p.getZ(k)+(roll(k,i+20)-.5)*.07);g.translate((roll(i,3)-.5)*.2,0,z);g.computeVertexNormals();parts.push(tint(g,i%2?'#86654a':'#73553a'));}return mergeGeometries(parts)!;}
/** Ash, shells, bones and husks thrown out behind the camp. */
function heap(){const parts:THREE.BufferGeometry[]=[],lift=(x:number,z:number)=>{const r=Math.min(1,Math.hypot(x/1.7,z/1.3));return .3*(1-r*r)*(1-r*r)*(1+.22*Math.sin(x*3.1+1)*Math.cos(z*3.7));};
 // a low smooth mound that runs out into the grass: ash in the middle, trodden earth at the edge
 const R=9,S=26,pos:number[]=[],col:number[]=[],idx:number[]=[],ash=new THREE.Color('#a79c8b'),soil=new THREE.Color('#7d6a4e'),c=new THREE.Color();for(let i=0;i<=R;i++)for(let k=0;k<S;k++){const r=i/R,a=k/S*Math.PI*2,e=1+.16*Math.sin(a*3+.7)+.09*Math.sin(a*7),x=Math.cos(a)*r*1.7*e,z=Math.sin(a)*r*1.3*e;pos.push(x,i===R?-.06:lift(x/e,z/e)+.012,z);c.copy(ash).lerp(soil,Math.min(1,r*1.1+.25*roll(i*S+k,8))).multiplyScalar(.86+.28*roll(i*S+k,4));col.push(c.r,c.g,c.b);if(i<R){const n=(k+1)%S,p=i*S;idx.push(p+k,p+n,p+S+k,p+n,p+S+n,p+S+k);}}
 const m=new THREE.BufferGeometry();m.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));m.setAttribute('color',new THREE.Float32BufferAttribute(col,3));m.setIndex(idx);m.computeVertexNormals();parts.push(m.toNonIndexed());
 for(let i=0;i<34;i++){const a=roll(i,1)*Math.PI*2,d=Math.sqrt(roll(i,2)),x=Math.cos(a)*d*1.45,z=Math.sin(a)*d*1.1,kind=i%4,g=kind===0?new THREE.SphereGeometry(.065,6,4,0,Math.PI*2,0,Math.PI/2):kind===1?new THREE.CylinderGeometry(.015,.02,.26,5):kind===2?new THREE.BoxGeometry(.1,.04,.07):new THREE.TetrahedronGeometry(.055);if(kind===1)g.rotateZ(1.45);g.rotateY(roll(i,5)*6);g.translate(x,lift(x,z)+.02,z);parts.push(tint(g,kind===0?'#d9cfba':kind===1?'#d6ccb2':kind===2?'#4a4038':'#a3835c'));}
 return mergeGeometries(parts)!;}
/** Cut thorn, stuck in and leaning together. */
function thorn(){const parts:THREE.BufferGeometry[]=[],R=PLOT.radius+.55;for(let i=0;i<44;i++){const a=i/44*Math.PI*2,h=.55+.4*roll(i,1),g=new THREE.CylinderGeometry(.008,.028,h*1.25,4);g.translate(0,h*.5,0);g.rotateZ((roll(i,2)-.5)*1.5);g.rotateX((roll(i,3)-.5)*.6);g.rotateY(-a+Math.PI/2);g.translate(Math.cos(a)*R,0,Math.sin(a)*R);parts.push(tint(g,i%3?'#86705a':'#a08a66'));}
 for(let i=0;i<9;i++){const a=i/9*Math.PI*2,g=new THREE.CylinderGeometry(.035,.05,1.05,5);g.translate(Math.cos(a)*R,.45,Math.sin(a)*R);parts.push(tint(g,'#8f7352'));}return mergeGeometries(parts)!;}
type Kind='earth'|'heap'|'thorn'|`${TuftKind}-leaf`|`${TuftKind}-food`;
const GREEN:Record<TuftKind,string>={grain:'#7f9f4e',pulses:'#5f8c43',tubers:'#4c7d3c'},RIPE:Record<TuftKind,string>={grain:'#c9a94f',pulses:'#a79a57',tubers:'#7f8c46'},FOOD:Record<TuftKind,string>={grain:'#e0bd62',pulses:'#c3a860',tubers:'#a0703f'};
export class PlotLayer{
 private group=new THREE.Group();private meshes=new Map<Kind,THREE.InstancedMesh>();private at=-1;private scene:THREE.Scene;
 constructor(scene:THREE.Scene){
  this.scene=scene;this.group.name='seed-plots';const rough=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
  const add=(k:Kind,geo:THREE.BufferGeometry,mat:THREE.Material,n:number)=>{const m=new THREE.InstancedMesh(geo,mat,n);m.name='plot-'+k;m.count=0;m.frustumCulled=false;m.castShadow=k!=='earth';m.receiveShadow=true;m.raycast=()=>{};this.meshes.set(k,m);this.group.add(m);};
  add('earth',earth(),rough,PLOT_LOOK.most);add('heap',heap(),rough,PLOT_LOOK.most);add('thorn',thorn(),rough,PLOT_LOOK.most);
  // a patch is nine clumps, so that rows and gaps show; the heap has three
  for(const k of ['grain','pulses','tubers'] as const){add(`${k}-leaf`,tuftLeaves(k,3,.17,5),tuftMaterial('plot-leaf'),PLOT_LOOK.most*9);add(`${k}-food`,tuftFood(k,3,.17,5),tuftMaterial('plot-food'),PLOT_LOOK.most*9);}
  scene.add(this.group);
 }
 sync(g:Game){
  const at=Math.floor(g.state.time/PLOT_LOOK.refresh);if(at===this.at)return;this.at=at;const n=new Map<Kind,number>(),m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),nrm=new THREE.Vector3(),turn=new THREE.Quaternion(),pos=new THREE.Vector3(),scale=new THREE.Vector3(),c=new THREE.Color(),c2=new THREE.Color();
  const put=(k:Kind,color?:THREE.Color)=>{const mesh=this.meshes.get(k)!,i=n.get(k)??0;if(i>=mesh.instanceMatrix.count)return;m.compose(pos,q,scale);mesh.setMatrixAt(i,m);if(color)mesh.setColorAt(i,color);n.set(k,i+1);};
  const list=plotsOf(g).filter(p=>p.team===0?g.exploredAt(p.x,p.z):g.visibleAt(p.x,p.z)).slice(0,PLOT_LOOK.most);
  for(const p of list){const spin=(p.id*.618%1)*Math.PI*2;nrm.set(g.height(p.x-1,p.z)-g.height(p.x+1,p.z),2,g.height(p.x,p.z-1)-g.height(p.x,p.z+1)).normalize();q.setFromUnitVectors(up,nrm).multiply(turn.setFromAxisAngle(up,spin));pos.set(p.x,g.height(p.x,p.z)+.02,p.z);
   if(p.spill){scale.setScalar(1);put('heap');}else{const d=Math.max(.12,p.dug);scale.set(d,.55+.45*d,d);put('earth');if(p.fence&&p.dug>=1){scale.setScalar(1);put('thorn');}}
   this.plants(g,p,spin,q,pos,scale,c,c2,put);
  }
  for(const [k,mesh] of this.meshes){mesh.count=n.get(k)??0;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
 }
 private plants(g:Game,p:Plot,spin:number,q:THREE.Quaternion,pos:THREE.Vector3,scale:THREE.Vector3,c:THREE.Color,c2:THREE.Color,put:(k:Kind,color?:THREE.Color)=>void){
  if(p.dug<1||p.grow<.04)return;const up=new THREE.Vector3(0,1,0),grown=Math.min(1,p.grow),size=(.12+.88*Math.pow(grown,.8))*PLOT_LOOK.tall[p.kind]*(p.spill?.85:1),dry=!p.dead&&wetness(g,p.x,p.z)<THIRST[p.kind],n=p.spill?4:9,left=p.dead?n*.55:n*(.45+.55*p.health);
  c.set(GREEN[p.kind]).lerp(c2.set(RIPE[p.kind]),Math.max(0,(grown-.72)/.28));if(dry||(p.loss.dry??0)>.2)c.lerp(c2.set('#b9a45c'),.55);if(p.dead)c.set('#7a6547');
  for(let i=0;i<n;i++){if(i>=left)continue;const a=roll(p.id+i,4)*6,gx=p.spill?Math.cos(i*2.1)*.6:(i%3-1)*.92+(roll(p.id+i,1)-.5)*.2,gz=p.spill?Math.sin(i*2.1)*.45:(Math.floor(i/3)-1)*.92+(roll(p.id+i,2)-.5)*.2,x=p.x+Math.cos(spin)*gx+Math.sin(spin)*gz,z=p.z-Math.sin(spin)*gx+Math.cos(spin)*gz;
   q.setFromAxisAngle(up,a);if(p.dead){q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.7+roll(i,9)*.5));}pos.set(x,g.height(x,z)+(p.spill?.17:.05),z);const s=size*(.82+.36*roll(p.id+i,3))*(p.dead?.6:1);scale.set(s*1.25,s,s*1.25);put(`${p.kind}-leaf`,c);
   if(!p.dead&&grown>=.86&&p.health>.12){put(`${p.kind}-food`,c2.set(FOOD[p.kind]));}}
 }
 dispose(){this.scene.remove(this.group);const seen=new Set<THREE.Material>();for(const m of this.meshes.values()){m.geometry.dispose();seen.add(m.material as THREE.Material);}for(const m of seen)m.dispose();this.meshes.clear();}
}
