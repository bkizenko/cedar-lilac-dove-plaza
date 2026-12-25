import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
/** Small food plants at true size: grasses with ears, climbing beans, big-leaved roots. The same shapes stand in the wild, on the heap by the camp and in a sown patch.
 *  One metre high at scale 1; leaves and what is eaten are separate, so that ears show only when there are any. */
export type TuftKind='grain'|'pulses'|'tubers';
const rng=(seed:number)=>{let n=seed*2654435761>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};};
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
/** Triangles from points, lit as thin leaves. */
function sheet(points:THREE.Vector3[]):THREE.BufferGeometry{const g=new THREE.BufferGeometry(),a=new Float32Array(points.length*3);points.forEach((p,i)=>p.toArray(a,i*3));g.setAttribute('position',new THREE.BufferAttribute(a,3));g.computeVertexNormals();
 // leaves catch light from above whichever way they hang
 const n=g.getAttribute('normal');for(let i=0;i<n.count;i++){const v=V(n.getX(i),Math.abs(n.getY(i))+1.1,n.getZ(i)).normalize();n.setXYZ(i,v.x,v.y,v.z);}return g;}
const plain=(g:THREE.BufferGeometry)=>{const q=g.index?g.toNonIndexed():g;for(const k of Object.keys(q.attributes))if(k!=='position'&&k!=='normal')q.deleteAttribute(k);return q;};
type Stem={x:number;z:number;turn:number;lean:number;tall:number};
function stems(clumps:number,spread:number,each:number,seed:number,lean=.32):Stem[]{const r=rng(seed),out:Stem[]=[];for(let c=0;c<clumps;c++){const a=c*2.4+r(),d=spread*Math.sqrt((c+.3)/clumps),x=Math.cos(a)*d,z=Math.sin(a)*d;for(let i=0;i<each;i++)out.push({x:x+(r()-.5)*.12,z:z+(r()-.5)*.12,turn:r()*Math.PI*2,lean:lean*(.35+r()*.9),tall:.72+r()*.34});}return out;}
const bend=(s:Stem,t:number)=>V(s.x+Math.cos(s.turn)*s.lean*t*t*s.tall,s.tall*(t-.12*t*t*s.lean*2),s.z+Math.sin(s.turn)*s.lean*t*t*s.tall);
export function tuftLeaves(kind:TuftKind,clumps:number,spread:number,seed=7):THREE.BufferGeometry{
 const pts:THREE.Vector3[]=[],r=rng(seed+99);
 if(kind==='grain')for(const s of stems(clumps,spread,7,seed)){const w=.022,px=-Math.sin(s.turn)*w,pz=Math.cos(s.turn)*w,a=bend(s,0),b=bend(s,.55),c=bend(s,1);
  pts.push(V(a.x-px,0,a.z-pz),V(a.x+px,0,a.z+pz),V(b.x+px*.8,b.y,b.z+pz*.8),V(a.x-px,0,a.z-pz),V(b.x+px*.8,b.y,b.z+pz*.8),V(b.x-px*.8,b.y,b.z-pz*.8),V(b.x-px*.8,b.y,b.z-pz*.8),V(b.x+px*.8,b.y,b.z+pz*.8),c);
  // one long leaf half way up, falling over
  const m=bend(s,.3),t=s.turn+2.2,L=.34;pts.push(V(m.x,m.y,m.z),V(m.x+Math.cos(t)*L*.5+pz*1.2,m.y+.13,m.z+Math.sin(t)*L*.5-px*1.2),V(m.x+Math.cos(t)*L,m.y-.02,m.z+Math.sin(t)*L));}
 else if(kind==='pulses')for(const s of stems(clumps,spread,5,seed,.75)){for(let k=1;k<=4;k++){const p=bend({...s,tall:s.tall*.72},k/4),t=s.turn+k*2.1,L=.15+.05*r();for(const o of [-.75,0,.75]){const e=V(p.x+Math.cos(t+o)*L,p.y+.03,p.z+Math.sin(t+o)*L),q=V(-Math.sin(t+o)*L*.34,0,Math.cos(t+o)*L*.34),m=p.clone().lerp(e,.5);pts.push(p,m.clone().add(q).setY(m.y+.03),e,p,e,m.clone().sub(q).setY(m.y+.03));}}
   const w=.012,a=bend(s,0),b=bend({...s,tall:s.tall*.72},1);pts.push(V(a.x-w,0,a.z),V(a.x+w,0,a.z),b);}
 else for(const s of stems(clumps,spread,5,seed,.85)){const p=bend({...s,tall:s.tall*.72},1),t=s.turn,L=.3+.1*r(),w=.02,base=bend(s,0);pts.push(V(base.x-w,0,base.z),V(base.x+w,0,base.z),p);
  const f=V(Math.cos(t),0,Math.sin(t)),q=V(-Math.sin(t),0,Math.cos(t)),tip=p.clone().addScaledVector(f,L).setY(p.y-.13),back=p.clone().addScaledVector(f,-L*.32),l=p.clone().addScaledVector(q,L*.42).setY(p.y-.05),rr=p.clone().addScaledVector(q,-L*.42).setY(p.y-.05),lb=back.clone().addScaledVector(q,L*.26),rb=back.clone().addScaledVector(q,-L*.26);
  pts.push(p,l,tip,p,tip,rr,p,lb,l,p,rr,rb);}
 return sheet(pts);
}
export function tuftFood(kind:TuftKind,clumps:number,spread:number,seed=7):THREE.BufferGeometry{
 const parts:THREE.BufferGeometry[]=[];
 if(kind==='grain')stems(clumps,spread,7,seed).forEach((s,i)=>{if(i%7>4)return;const p=bend(s,1),e=plain(new THREE.ConeGeometry(.034,.2,4));e.translate(0,.08,0);e.rotateZ(-.9*s.lean*2.4);e.rotateY(-s.turn);e.translate(p.x,p.y-.03,p.z);parts.push(e);});
 else if(kind==='pulses')stems(clumps,spread,5,seed,.75).forEach((s,i)=>{for(const k of [.5,.85]){const p=bend({...s,tall:s.tall*.72},k),e=plain(new THREE.OctahedronGeometry(.05,0));e.scale(.6,2.1,.6);e.rotateZ(.3+i%3*.2);e.translate(p.x,p.y-.08,p.z);parts.push(e);}});
 else stems(clumps,spread,5,seed,.85).forEach((s,i)=>{if(i%5>1)return;const e=plain(new THREE.IcosahedronGeometry(.085,0));e.scale(1,.75,1.5);e.rotateY(s.turn);e.translate(s.x+Math.cos(s.turn)*.1,.035,s.z+Math.sin(s.turn)*.1);parts.push(e);});
 return mergeGeometries(parts)!;
}
export const tuftMaterial=(name:string)=>{const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95,side:THREE.DoubleSide});m.name=name;return m;};
