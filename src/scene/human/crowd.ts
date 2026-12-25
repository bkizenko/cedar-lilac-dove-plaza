/** THE CROWD (people v3): draws any number of people from shared pieces. The three.js half; who a person is and what they do is decided elsewhere. */
import * as THREE from 'three';
import {Surface,type MeshData,type Q} from './mesh';
import {humanMaterials,rowOf as layout,ROW,TINTS,type HumanUniforms} from './material';
import {pieceOf} from './pieces';

type Piece={mesh:THREE.Mesh;geo:THREE.InstancedBufferGeometry;rows:Float32Array;attr:THREE.InstancedBufferAttribute;n:number;tris:number;used:number};
/** What lies over what. The shader lifts each layer a little towards the eye, so that cloth never shows what is under it. */
const layerOf=(id:string)=>id.startsWith('mantle:')||id==='on:hood'||id==='quiver'?4:id.startsWith('belt:')||id.startsWith('apron')||id.startsWith('jewel:')?3:/^(armour:|bodice|vest|coat:open|drape|hide:drape|on:|helm:)/.test(id)?2:/^(trunk|neck|arms|forearms|wrists|legs|shins|calves|hands|feet|head|hair|beard|prop|load)/.test(id)?0:1;
const GEO=new Map<string,MeshData>();
/** A piece at one detail, built once for the page. */
export function pieceMesh(id:string,q:Q):MeshData{const k=id+q;let m=GEO.get(k);if(!m){const s=new Surface(q),f=pieceOf(id);if(!f)throw new Error('no piece '+id);s.layer=layerOf(id);f(s);m=s.build();GEO.set(k,m);}return m;}
/** What a crowd is made of: people by default; animals bring their own joints, shapes and coat (../beast). */
export type CrowdKind={joints:number;mesh(id:string,q:Q):MeshData&{color?:Uint8Array};materials(u:HumanUniforms):{main:THREE.Material;lite:THREE.Material;depth:THREE.Material};tints:number;name:string};
export class HumanCrowd{
 readonly root=new THREE.Group();private cap=0;private pose:THREE.DataTexture;private tint:THREE.DataTexture;private P=new Float32Array(0);private C=new Uint8Array(0);
 private pieces=new Map<string,Piece>();private byDetail:Map<string,Piece>[]=[new Map(),new Map(),new Map(),new Map()];private rowOf=new Map<number,number>();private seen=new Map<number,number>();private free:number[]=[];private top=0;private frame=0;private uniforms:HumanUniforms;private mats:ReturnType<typeof humanMaterials>;
 private building=0;private dirtyPose=false;private dirtyTint=false;stats={draws:0,triangles:0,pieces:0,rows:0};
 private kind:CrowdKind;private lay:typeof ROW|ReturnType<typeof layout>;
 constructor(cap=64,kind?:CrowdKind,cut=false){
  this.kind=kind??{joints:17,mesh:pieceMesh,materials:humanMaterials,tints:TINTS,name:'people'};this.lay=layout(this.kind.joints);
  this.pose=this.tint=null as never;this.uniforms={uPose:{value:null as never},uTint:{value:null as never},uFine:{value:1}};this.grow(cap);this.mats=this.kind.materials(this.uniforms) as ReturnType<typeof humanMaterials>;if(cut){this.mats.main.flatShading=true;(this.mats.lite as THREE.MeshLambertMaterial).flatShading=true;}this.root.name=this.kind.name+'-v3';
 }
 set fine(v:boolean){this.uniforms.uFine.value=v?1:0;}
 private grow(n:number){
  const cap=Math.max(64,this.cap);let c=cap;while(c<n)c*=2;if(c===this.cap)return;const W=this.lay.width,N=this.kind.tints,P=new Float32Array(c*W*4),C=new Uint8Array(c*N*4);P.set(this.P);C.set(this.C);this.P=P;this.C=C;this.cap=c;this.pose?.dispose();this.tint?.dispose();
  const t=new THREE.DataTexture(P,W,c,THREE.RGBAFormat,THREE.FloatType);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;this.pose=t;
  const u=new THREE.DataTexture(C,N,c,THREE.RGBAFormat,THREE.UnsignedByteType);u.minFilter=u.magFilter=THREE.NearestFilter;u.colorSpace=THREE.SRGBColorSpace;u.needsUpdate=true;this.tint=u;
  this.uniforms.uPose.value=t;this.uniforms.uTint.value=u;
 }
 begin(){this.frame++;this.building=0;for(const p of this.pieces.values())p.n=0;}
 /** The row of a person; `fresh` when it is new and has no pose yet. */
 row(id:number):{row:number;fresh:boolean}{
  this.seen.set(id,this.frame);const r=this.rowOf.get(id);if(r!==undefined)return {row:r,fresh:false};const n=this.free.pop()??this.top++;if(n>=this.cap)this.grow(n+1);this.rowOf.set(id,n);return {row:n,fresh:true};
 }
 /** Where joints go: a skin solve writes straight into the texture's array. */
 skinAt(row:number){this.dirtyPose=true;return row*this.lay.width*4;}
 get poseArray(){return this.P;}
 place(row:number,x:number,y:number,z:number,yaw:number,sx:number,sy:number,sz:number,female:number){const o=(row*this.lay.width+this.lay.place)*4,P=this.P;P[o]=x;P[o+1]=y;P[o+2]=z;P[o+3]=yaw;P[o+4]=sx;P[o+5]=sy;P[o+6]=sz;P[o+7]=female;this.dirtyPose=true;}
 /** The same joints for a second row (a load in its own colours). */
 copyRow(from:number,to:number){const w=this.lay.width*4;this.P.copyWithin(to*w,from*w,from*w+w);this.dirtyPose=true;}
 /** Where the eyes look (parts of an eye, left and up) and how far they are shut. */
 gaze(row:number,x:number,y:number,shut:number){const o=(row*this.lay.width+this.lay.size+1)*4,P=this.P;P[o]=x;P[o+1]=y;P[o+2]=shut;}
 tints(row:number,c:Uint8Array){this.C.set(c,row*this.kind.tints*4);this.dirtyTint=true;}
 wear(row:number,id:string,q:Q){
  let p=this.byDetail[q].get(id);if(!p){
   // new shapes a few at a time once the picture stands: until then the next detail of the same piece
   if(this.frame>20&&this.building>6&&!GEO.has(this.kind.name+id+q)){for(const o of [3,2,1,0]){const e=this.byDetail[o].get(id);if(e){this.push(e,row);return;}}if(this.building>30)return;}
   const t=performance.now();p=this.make(id,q);this.building+=performance.now()-t;this.byDetail[q].set(id,p);this.pieces.set(id+'|'+q,p);}
  this.push(p,row);
 }
 private push(p:Piece,row:number){
  if(p.n>=p.rows.length){const r=new Float32Array(p.rows.length*2);r.set(p.rows);p.rows=r;p.attr=new THREE.InstancedBufferAttribute(r,1);p.attr.setUsage(THREE.DynamicDrawUsage);p.geo.setAttribute('aRow',p.attr);p.geo.dispose();}
  p.rows[p.n++]=row;p.used=this.frame;
 }
 private make(id:string,q:Q):Piece{
  const m=this.kind.mesh(id,q),g=new THREE.InstancedBufferGeometry(),rows=new Float32Array(16),attr=new THREE.InstancedBufferAttribute(rows,1);attr.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',new THREE.BufferAttribute(m.pos,3));g.setAttribute('normal',new THREE.BufferAttribute(m.nor,3));g.setAttribute('aFem',new THREE.BufferAttribute(m.fem,3));g.setAttribute('aBone',new THREE.BufferAttribute(m.bones,4));g.setAttribute('aWeight',new THREE.BufferAttribute(m.weights,4,true));g.setAttribute('aSurf',new THREE.BufferAttribute(m.surf,4));g.setAttribute('aUv',new THREE.BufferAttribute(m.uv,2));g.setAttribute('aRow',attr);if((m as {color?:Uint8Array}).color)g.setAttribute('aColor',new THREE.BufferAttribute((m as {color:Uint8Array}).color,3,true));GEO.set(this.kind.name+id+q,m);
  g.setIndex(new THREE.BufferAttribute(m.index,1));g.instanceCount=0;const mesh=new THREE.Mesh(g,q>=2?this.mats.lite:this.mats.main);mesh.customDepthMaterial=this.mats.depth;mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.name=this.kind.name+':'+id+q;mesh.visible=false;mesh.matrixAutoUpdate=false;this.root.add(mesh);
  return {mesh,geo:g,rows,attr,n:0,tris:m.triangles,used:this.frame};
 }
 end(shadows:boolean){
  let draws=0,tris=0;
  for(const [k,p] of this.pieces){
   p.geo.instanceCount=p.n;p.mesh.visible=p.n>0;p.mesh.castShadow=shadows&&!k.endsWith('|3');if(!p.n){if(this.frame-p.used>900){this.root.remove(p.mesh);p.geo.dispose();this.pieces.delete(k);this.byDetail[+k.slice(-1)].delete(k.slice(0,-2));}continue;}
   p.attr.clearUpdateRanges();p.attr.addUpdateRange(0,p.n);p.attr.needsUpdate=true;draws++;tris+=p.n*p.tris;
  }
  if(this.dirtyPose){this.pose.needsUpdate=true;this.dirtyPose=false;}if(this.dirtyTint){this.tint.needsUpdate=true;this.dirtyTint=false;}
  if(this.frame%120===0)for(const [id,f] of this.seen)if(this.frame-f>240){this.seen.delete(id);const r=this.rowOf.get(id);if(r!==undefined){this.rowOf.delete(id);this.free.push(r);}}
  this.stats={draws,triangles:tris,pieces:this.pieces.size,rows:this.rowOf.size};
 }
 dispose(){for(const p of this.pieces.values())p.geo.dispose();this.pieces.clear();this.pose.dispose();this.tint.dispose();this.mats.main.dispose();this.mats.lite.dispose();this.mats.depth.dispose();this.root.removeFromParent();}
}
