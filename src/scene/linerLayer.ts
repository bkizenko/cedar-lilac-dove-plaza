/** Airports' runways and the planes that use them, from what game/liners.ts says. A plane's place is reckoned from the moment it left, on the clock of the eye, so that it glides at any frame rate.
 *  Nothing is made until the first airport stands. */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {inPlane,placeInPlane,planeAt,planesOf,airwaysOf,LINERS,type Plane} from '../game/liners';
import {STRIP,onStrip,stripY,type Strip} from '../game/airways';
import {TEAM_STYLE} from '../game/constants';
import {LINER_PROPS,linerKind,linerShapes,type LinerShape} from './linerModels';
import {smoothTime} from './seaClock';
const M=new THREE.Matrix4(),L=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),P=new THREE.Vector3(),S=new THREE.Vector3(),C=new THREE.Color(),FAR=620;
export const airportsAbout=(g:Game)=>!!airwaysOf(g)?.strips.length;
/** Whoever flies is drawn in his seat, not where the last step left him. */
export function seatFliers(g:Game){const all=planesOf(g);if(!all.length)return;const now=smoothTime(g);for(const p of all){let l;for(const u of g.state.units)if(u.ride?.train===p.id&&(l??=planeAt(g,p,now))){const q=placeInPlane(u)!,o=inPlane(l,q.x,LINERS.floor,q.z);u.x=o.x;u.y=o.y;u.z=o.z;u.facing=l.yaw;}}}
/** What is laid on the level: runway, stands, the lines on them. */
function ground(s:Strip,age:number):THREE.BufferGeometry{
 const pos:number[]=[],col:number[]=[],H=STRIP.half,w=STRIP.wide,edge=-STRIP.edge,top=STRIP.front,tar=age>=8?'#4c4e50':'#6b665c',slab=age>=8?'#a7a59c':'#9a917f',line='#ece9dc',yellow='#d6b04a';
 const quad=(a0:number,a1:number,n0:number,n1:number,c:string,up:number)=>{C.set(c);const na=Math.max(1,Math.round((a1-a0)/6)),v=(a:number,n:number,k:number)=>{const p=onStrip(s,a,n);pos.push(p.x-s.x,stripY(s,a,n)-s.y+up,p.z-s.z);col.push(C.r*k,C.g*k,C.b*k);};
  for(let i=0;i<na;i++){const a=a0+(a1-a0)*i/na,b=a0+(a1-a0)*(i+1)/na,k=.96+((i*7+Math.round(n0*3))%5)*.02,put=(l:[number,number][])=>{for(const [x,y] of s.side>0?l:[...l].reverse())v(x,y,k);};put([[a,n0],[b,n1],[a,n1]]);put([[a,n0],[b,n0],[b,n1]]);}};
 quad(-H,H,-w,w,tar,.05);quad(-H,H,edge,-w,slab,.04);quad(-H,H,w,top,slab,.04);
 for(let a=-H+6;a<=H;a+=6)quad(a-.05,a+.05,w,top,'#85837b',.06);for(const n of [w+4.4,w+8.8,w+13.2])quad(-H,H,n-.05,n+.05,'#85837b',.06);
 for(const n of [-w+.25,w-.25])quad(-H,H,n-.12,n+.12,line,.08);for(let a=-H+9;a<H-8;a+=5.2)quad(a,a+2.7,-.14,.14,line,.08);for(const e of [-1,1])for(let i=0;i<8;i++){const n=-w+.85+i*(2*w-1.7)/7;quad(e>0?H-5:-H+1.2,e>0?H-1.2:-H+5,n-.22,n+.22,line,.08);}
 for(const a of STRIP.slots){quad(a-7,a+7.6,STRIP.stand-.09,STRIP.stand+.09,yellow,.08);quad(a+7.4,a+7.6,STRIP.stand-1.1,STRIP.stand+1.1,yellow,.08);}
 const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));o.setAttribute('color',new THREE.Float32BufferAttribute(col,3));o.computeVertexNormals();
 // laid ground is lit from above, whichever way its corners were told
 const nm=o.getAttribute('normal');for(let i=0;i<nm.count;i++)if(nm.getY(i)<0)nm.setXYZ(i,-nm.getX(i),-nm.getY(i),-nm.getZ(i));return o;
}
export class LinerLayer{
 private scene:THREE.Scene;private meshes=new Map<LinerShape,THREE.InstancedMesh>();private n=new Map<LinerShape,number>();private strips=new Map<number,{key:string;mesh:THREE.Mesh}>();
 private mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.28,flatShading:true});private soil=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,side:THREE.DoubleSide});
 constructor(scene:THREE.Scene){this.scene=scene;}
 private put(k:LinerShape,m:THREE.Matrix4,color?:string){
  const i=this.n.get(k)??0;let q=this.meshes.get(k);if(!q||q.instanceMatrix.count<=i){const cap=q?q.instanceMatrix.count*2:k==='lamp'?48:6,f=new THREE.InstancedMesh(q?.geometry??linerShapes[k](),this.mat,cap);if(q){for(let j=0;j<i;j++){q.getMatrixAt(j,L);f.setMatrixAt(j,L);if(q.instanceColor){q.getColorAt(j,C);f.setColorAt(j,C);}}this.scene.remove(q);q.dispose();}f.frustumCulled=false;f.castShadow=k!=='lamp';f.receiveShadow=true;f.raycast=()=>{};f.name='liner-'+k;this.scene.add(f);this.meshes.set(k,f);q=f;}
  q.setMatrixAt(i,m);q.setColorAt(i,C.set(color??'#ffffff'));this.n.set(k,i+1);
 }
 private at(x:number,y:number,z:number,yaw=0,sy=1,s=1,roll=0){E.set(0,yaw,roll,'YXZ');return new THREE.Matrix4().compose(P.set(x,y,z),Q.setFromEuler(E),S.set(s,sy*s,s));}
 private lay(g:Game){
  const seen=new Set<number>();for(const s of airwaysOf(g)?.strips??[]){if(!s.made)continue;const b=g.state.buildings.find(b=>b.id===s.id);if(!g.exploredAt(s.x,s.z))continue;seen.add(s.id);const age=g.tribe(b?.team??0)?.age??8,key=[s.x,s.z,s.yaw,age>=8].join();let had=this.strips.get(s.id);
   if(had?.key!==key){if(had){this.scene.remove(had.mesh);had.mesh.geometry.dispose();}const mesh=new THREE.Mesh(ground(s,age),this.soil);mesh.position.set(s.x,s.y,s.z);mesh.receiveShadow=true;mesh.name='runway';mesh.raycast=()=>{};this.scene.add(mesh);this.strips.set(s.id,had={key,mesh});}
   if(s.gone)continue;
   for(let a=-STRIP.half+3;a<=STRIP.half;a+=6)for(const n of [-STRIP.wide-.5,STRIP.wide+.5]){const p=onStrip(s,a,n);this.put('lamp',this.at(p.x,stripY(s,a,n),p.z));}
   const w=onStrip(s,-STRIP.half+4,-STRIP.edge+.5);this.put('sock',this.at(w.x,stripY(s,-STRIP.half+4,-STRIP.edge),w.z,.7+Math.sin(g.state.time*.4)*.2));for(const [a,n,y] of [[-27,20,.3],[28,19.5,2]] as const){const p=onStrip(s,a,n);this.put('cart',this.at(p.x,stripY(s,a,n),p.z,s.yaw+y));}}
  for(const [id,h] of this.strips)if(!seen.has(id)){this.scene.remove(h.mesh);h.mesh.geometry.dispose();this.strips.delete(id);}
 }
 private paint=(g:Game,team:number)=>(g.tribe(team) as {color?:string}|undefined)?.color??TEAM_STYLE[team]?.unit??'#7a4a3a';
 private plane(g:Game,p:Plane,now:number,eye:THREE.Vector3,seen:(x:number,z:number)=>boolean){
  const l=planeAt(g,p,now);if(!l||Math.hypot(l.x-eye.x,l.z-eye.z)>FAR||p.team!==0&&!seen(l.x,l.z)&&!g.state.units.some(u=>u.team===0&&u.ride?.train===p.id)/* one of ours is aboard: he sees what he sits in */)return;const kind=linerKind(p.age,!!p.goods),color=this.paint(g,p.team),up=l.y-g.travelHeight(l.x,l.z);
  M.compose(P.set(l.x,l.y,l.z),Q.setFromEuler(E.set(-l.pitch,l.yaw,l.bank,'YXZ')),S.set(1,1,1));const body=M.clone();this.put(kind==='twin'&&p.goods?'twinGoods':kind,body);this.put(`${kind}Paint`,body,color);if(up<7)this.put(kind==='sky'?'jetGear':`${kind}Gear`,body);
  const run=p.fly?1:0,spin=LINER_PROPS[kind];for(const [x,y,z,s] of spin.at){const w=new THREE.Matrix4().compose(P.set(x,y,z),Q.setFromEuler(E.set(0,0,run*now*(23+x)+x)),S.set(s,s,s)).premultiply(body);this.put(spin.shape,w);}
  if(kind==='hauler'){this.put(p.fly?'rampShut':'ramp',body);const n=Math.min(10,Math.ceil((p.hold?.reduce((n,f)=>n+f.amount,0)??0)/6));for(let i=0;i<n;i++)this.put('crate',new THREE.Matrix4().compose(P.set(i%2?.56:-.56,1.22,2.6-Math.floor(i/2)*1.15),Q.setFromEuler(E.set(0,(i*37%7-3)*.03,0)),S.set(1,1,1)).premultiply(body));}
  else if(p.fly)this.put('door',body);
  else{this.put('steps',this.at(l.x,l.y,l.z,l.yaw,kind==='twin'?1.12:1.5));if(p.goods&&p.hold)for(let i=0;i<3;i++){const c=Math.cos(l.yaw),s=Math.sin(l.yaw),x=3.4+i*.2,z=-1.2+i*1.1;this.put('crate',this.at(l.x+c*x+s*z,l.y,l.z-s*x+c*z,l.yaw+i*.2));}}
 }
 sync(g:Game,eye:THREE.Vector3,seen:(x:number,z:number)=>boolean){
  this.n.clear();this.lay(g);const now=smoothTime(g);for(const p of planesOf(g))this.plane(g,p,now,eye,seen);
  for(const [k,m] of this.meshes){m.count=this.n.get(k)??0;m.visible=m.count>0;if(m.count){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}}
 }
 dispose(){for(const m of this.meshes.values()){this.scene.remove(m);m.geometry.dispose();m.dispose();}this.meshes.clear();for(const h of this.strips.values()){this.scene.remove(h.mesh);h.mesh.geometry.dispose();}this.strips.clear();this.mat.dispose();this.soil.dispose();}
}
