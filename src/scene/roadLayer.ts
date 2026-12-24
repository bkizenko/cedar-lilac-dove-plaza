import * as THREE from 'three';
import type {Game} from '../game/sim';
import {routeCorridors,corridorLine,type Corridor} from '../game/routeWear';
import {roadFromFarEnd} from '../game/forces/roadCrews';
/** Roads as they look on the land: flat stones on a bed, laid as far as the people have come; two pale lines mark the part still to do.
 *  Also the preview of a road being drawn. Render only. */
export const ROAD_LOOK={half:1.5,row:1.25,bedLift:.07,stoneLift:.1,previewLift:.2} as const;
const L=ROAD_LOOK,STONES=['#a59d8c','#948d7f','#b1a996','#8b8578','#9f9684'].map(c=>new THREE.Color(c)),BED=new THREE.Color('#6d6048'),STRING=new THREE.Color('#e9dfbd'),OK=new THREE.Color('#e8d9a0'),NO=new THREE.Color('#d9705c');
const noise=(a:number,b:number)=>{const v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v);};
type Row={x:number;z:number;nx:number;nz:number};
/** Evenly spaced places along a line, each with the direction across it. */
export function roadRows(line:readonly number[],spacing:number=L.row):Row[]{
 const raw:{x:number;z:number}[]=[];let left=0;
 for(let i=0;i+3<line.length;i+=2){const dx=line[i+2]-line[i],dz=line[i+3]-line[i+1],d=Math.hypot(dx,dz);if(d<1e-6)continue;let s=left;for(;s<d;s+=spacing)raw.push({x:line[i]+dx*s/d,z:line[i+1]+dz*s/d});left=s-d;}
 if(line.length>=2)raw.push({x:line[line.length-2],z:line[line.length-1]});
 return raw.map((p,i)=>{const a=raw[Math.max(0,i-1)],b=raw[Math.min(raw.length-1,i+1)],d=Math.hypot(b.x-a.x,b.z-a.z)||1;return{...p,nx:-(b.z-a.z)/d,nz:(b.x-a.x)/d};});
}
type Height=(x:number,z:number)=>number;
export class RoadLayer{
 private readonly roads=new Map<number,{mesh:THREE.Mesh;key:string}>();private readonly preview:THREE.Mesh;private readonly stone=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});private previewKey='';
 private readonly scene:THREE.Scene;
 constructor(scene:THREE.Scene){
  this.scene=scene;this.preview=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.72,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
  this.preview.renderOrder=19;this.preview.frustumCulled=false;this.preview.visible=false;this.preview.raycast=()=>{};scene.add(this.preview);
 }
 private build(mesh:THREE.Mesh,draw:(quad:(a:Row,b:Row,from:number,to:number,lift:number,c:THREE.Color)=>void)=>void,height:Height){
  const P:number[]=[],C:number[]=[],N:number[]=[];
  draw((a,b,from,to,lift,c)=>{const v=(r:Row,s:number)=>{const x=r.x+r.nx*s,z=r.z+r.nz*s;return[x,height(x,z)+lift,z];},p=[v(a,from),v(a,to),v(b,to),v(a,from),v(b,to),v(b,from)];for(const q of p){P.push(...q);C.push(c.r,c.g,c.b);N.push(0,1,0);}});
  mesh.geometry.dispose();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.computeBoundingSphere();mesh.geometry=g;mesh.visible=P.length>0;
 }
 setPreview(line:readonly number[]|null,ok:boolean,height:Height){
  const key=line?`${ok}|${line.map(v=>v.toFixed(1)).join()}`:'';if(key===this.previewKey)return;this.previewKey=key;
  if(!line||line.length<4){this.preview.visible=false;return;}
  const rows=roadRows(line),c=ok?OK:NO;this.build(this.preview,quad=>{for(let i=1;i<rows.length;i++)quad(rows[i-1],rows[i],-L.half,L.half,L.previewLift,c);},height);
 }
 sync(g:Game){
  const seen=new Set<number>();
  for(const c of routeCorridors(g)){if(!c.surface)continue;const s=c.surface;seen.add(c.id);
   const part=Math.min(1,s.progress/s.need),mid=c.pts.length>>2,known=[0,mid,c.pts.length/2-1].map(k=>g.exploredAt(c.pts[k*2],c.pts[k*2+1])?1:0).join('');
   const key=`${Math.floor(part*c.len/2.5)}|${known}|${c.pts.length}|${c.ax},${c.az}`;let r=this.roads.get(c.id);if(r?.key===key)continue;
   if(!r){const mesh=new THREE.Mesh(new THREE.BufferGeometry(),this.stone);mesh.receiveShadow=true;mesh.renderOrder=5;mesh.raycast=()=>{};this.scene.add(mesh);this.roads.set(c.id,r={mesh,key});}
   r.key=key;this.draw(g,c,r.mesh,part);}
  for(const [id,r] of this.roads)if(!seen.has(id)){this.scene.remove(r.mesh);r.mesh.geometry.dispose();this.roads.delete(id);}
 }
 private draw(g:Game,c:Corridor,mesh:THREE.Mesh,part:number){
  const rows=roadRows(corridorLine(c,g.state.seed,1.5,false));if(roadFromFarEnd(g,c))rows.reverse();
  const done=Math.round((rows.length-1)*part),mine=c.surface!.team===0,H=L.half,height:Height=(x,z)=>g.height(x,z);
  this.build(mesh,quad=>{for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i];if(!g.exploredAt(b.x,b.z)||g.height(b.x,b.z)<g.waterAt(b.x,b.z)+.15)continue;
   if(i>done){if(mine)for(const e of [-H,H-.16])quad(a,b,e,e+.16,L.bedLift,STRING);continue;}
   quad(a,b,-H-.15,H+.15,L.bedLift,BED);
   // three or four stones across, no two rows alike
   const n=3+Math.floor(noise(c.id,i)*2);let from=-H;for(let k=0;k<n;k++){const to=k===n-1?H:-H+2*H*(k+1)/n+(noise(i,k)-.5)*.35,near={...a,x:a.x+(b.x-a.x)*.07,z:a.z+(b.z-a.z)*.07},far={...b,x:b.x-(b.x-a.x)*.07,z:b.z-(b.z-a.z)*.07};quad(near,far,from+.05,to-.05,L.stoneLift,STONES[Math.floor(noise(i*3+k,c.id)*STONES.length)]);from=to;}
  }},height);
 }
 dispose(){for(const r of this.roads.values()){this.scene.remove(r.mesh);r.mesh.geometry.dispose();}this.roads.clear();this.scene.remove(this.preview);this.preview.geometry.dispose();(this.preview.material as THREE.Material).dispose();this.stone.dispose();}
}
