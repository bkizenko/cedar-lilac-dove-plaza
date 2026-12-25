/** EVERY BLOCK IS ONE INSTANCE. A block is a box, a cylinder with so many sides, a cone, a ball...: a dozen shapes make every person of every people. What a
 *  block is (place, size, turn, colour, joint) stands once in a table on the graphics card; where a person's joints are stands in their own row. An instance is
 *  two numbers: whose row, which block. So a thousand people in any clothes cost a dozen draws, and nobody falls back to a simpler body. */
import * as THREE from 'three';
import {shapeTriangles} from '../carvedMesh';
import type {Part} from '../buildingParts';
import type {RigPart} from '../characterRig';
import {BLOCK_JOINTS,CLOAK,K,SKIRT} from './frame';

const WIDE=256,TEX=4,ROW=BLOCK_JOINTS*3+2;
type Prim={mesh:THREE.Mesh;geo:THREE.InstancedBufferGeometry;data:Float32Array;attr:THREE.InstancedBufferAttribute;n:number;tris:number};
/** The blocks of one bone set at one detail, ready to be pushed: for each shape the numbers of its blocks. */
export type BlockSet={byPrim:[number,Float32Array][];count:number;epoch:number};
const HEAD=/* glsl */`
uniform highp sampler2D uJoints;uniform highp sampler2D uParts;attribute vec2 aWho;varying vec3 vCol;
vec4 bJ(int i){return texelFetch(uJoints,ivec2(i,int(aWho.x+.5)),0);}
vec3 bM(int j,vec4 q){return vec3(dot(bJ(j*3),q),dot(bJ(j*3+1),q),dot(bJ(j*3+2),q));}
vec3 bPlace(){
 int id=int(aWho.y+.5);ivec2 at=ivec2((id%${WIDE})*${TEX},id/${WIDE});vec4 a=texelFetch(uParts,at,0),b=texelFetch(uParts,at+ivec2(1,0),0),c=texelFetch(uParts,at+ivec2(2,0),0),d=texelFetch(uParts,at+ivec2(3,0),0);
 vec3 p=position*b.xyz;p.xz*=mix(vec2(1.),vec2(b.w,d.w),position.y);
 float s=sin(c.z),k=cos(c.z);p.xy=vec2(p.x*k-p.y*s,p.x*s+p.y*k);s=sin(c.x);k=cos(c.x);p.yz=vec2(p.y*k-p.z*s,p.y*s+p.z*k);s=sin(c.y);k=cos(c.y);p.xz=vec2(p.x*k+p.z*s,-p.x*s+p.z*k);
 p+=a.xyz;vec4 q=vec4(p,1.),pl=bJ(${BLOCK_JOINTS*3}),sz=bJ(${BLOCK_JOINTS*3+1});int j=int(a.w+.5);vec3 l;
 if(j<${BLOCK_JOINTS})l=bM(j,q);
 else{ // cloth over the hips: the belt with the hips, the hem with thighs and shins
  float t=smoothstep(.47,.3,p.y),m=mix(.3,.7,smoothstep(-.12,.12,p.x)),n=smoothstep(.3,.12,p.y)*.8,back=j==${CLOAK}?smoothstep(.02,-.14,p.z):0.;t*=1.-.75*back;
  vec3 h=bM(${K.hips},q);if(j==${CLOAK})h=mix(h,bM(${K.chest},q),smoothstep(.47,.56,p.y));
  l=h;if(t>0.){vec3 L=mix(bM(${K.thighL},q),bM(${K.shinL},q),n),R=mix(bM(${K.thighR},q),bM(${K.shinR},q),n);l=mix(h,mix(R,L,m),t);}
  l.y=max(l.y,.015+.02*p.y);}
 l*=sz.xyz;float y=sin(pl.w),x=cos(pl.w);
 vec3 g=c.w>.5?d.rgb:d.rgb;g*=.86+.14*clamp(p.y/1.1,0.,1.);vCol=mix(g/12.92,pow((g+.055)/1.055,vec3(2.4)),step(.04045,g))*sz.w;
 return vec3(x*l.x+y*l.z,l.y,-y*l.x+x*l.z)+pl.xyz;
}
`;
export class BlockCrowd{
 readonly root=new THREE.Group();private uniforms={uJoints:{value:null as unknown as THREE.DataTexture},uParts:{value:null as unknown as THREE.DataTexture}};
 private P=new Float32Array(0);private cap=0;private T=new Float32Array(0);private partCap=0;private ids=new Map<string,number>();private meta:number[]=[];private prims:Prim[]=[];private primId=new Map<string,number>();
 private rowOf=new Map<number,number>();private seen=new Map<number,number>();private free:number[]=[];private top=0;private frame=0;private dirtyRows=false;private dirtyParts=false;
 /** counts up when the table is emptied: sets made before are void */epoch=1;stats={draws:0,triangles:0,rows:0,parts:0,blocks:0};
 readonly material=new THREE.MeshStandardMaterial({roughness:.9,metalness:0,flatShading:true});private depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
 constructor(){
  this.root.name='block-people';const u=this.uniforms;
  this.material.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+HEAD).replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <begin_vertex>','vec3 transformed=bPlace();');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCol;').replace('#include <color_fragment>','diffuseColor.rgb=vCol;');};
  this.material.customProgramCacheKey=()=>'hw-block-1';
  this.depth.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+HEAD).replace('#include <begin_vertex>','vec3 transformed=bPlace();');};this.depth.customProgramCacheKey=()=>'hw-block-depth-1';
  this.growRows(64);this.growParts(2048);
 }
 private tex(d:Float32Array,w:number,h:number){const t=new THREE.DataTexture(d as Float32Array<ArrayBuffer>,w,h,THREE.RGBAFormat,THREE.FloatType);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t;}
 private growRows(n:number){let c=Math.max(64,this.cap);while(c<n)c*=2;if(c===this.cap)return;const P=new Float32Array(c*ROW*4);P.set(this.P);this.P=P;this.cap=c;this.uniforms.uJoints.value?.dispose();this.uniforms.uJoints.value=this.tex(P,ROW,c);}
 private growParts(n:number){let c=Math.max(2048,this.partCap);while(c<n)c*=2;if(c===this.partCap)return;const T=new Float32Array(c*TEX*4);T.set(this.T);this.T=T;this.partCap=c;this.uniforms.uParts.value?.dispose();this.uniforms.uParts.value=this.tex(T,WIDE*TEX,c/WIDE);}
 begin(){this.frame++;for(const p of this.prims)p.n=0;if(this.ids.size>60000){this.ids.clear();this.meta.length=0;this.epoch++;}}
 row(id:number){this.seen.set(id,this.frame);const r=this.rowOf.get(id);if(r!==undefined)return {row:r,fresh:false};const n=this.free.pop()??this.top++;if(n>=this.cap)this.growRows(n+1);this.rowOf.set(id,n);return {row:n,fresh:true};}
 skinAt(row:number){this.dirtyRows=true;return row*ROW*4;}
 get rows(){return this.P;}
 place(row:number,x:number,y:number,z:number,yaw:number,sx:number,sy:number,sz:number,light:number){const o=(row*ROW+BLOCK_JOINTS*3)*4,P=this.P;P[o]=x;P[o+1]=y;P[o+2]=z;P[o+3]=yaw;P[o+4]=sx;P[o+5]=sy;P[o+6]=sz;P[o+7]=light;this.dirtyRows=true;}
 private prim(p:Part,sole:boolean):number{
  const round=p.shape==='cylinder'||p.shape==='cone',key=p.shape+(round?p.sides??8:'')+(sole?'':'-');let i=this.primId.get(key);if(i!==undefined)return i;
  // one shape a metre wide, its corners shared: the light finds the faces by itself
  const tris=shapeTriangles({shape:p.shape,size:[1,1,1],sides:p.sides,pos:[0,0,0],lod:2} as unknown as Part),pos:number[]=[],idx:number[]=[],at=new Map<string,number>(),mid=p.shape==='wedge'?[0,1/3,-1/6]:[0,p.shape==='cone'||p.shape==='pyramid'?.25:p.shape==='prism'?1/3:.5,0];
  for(const t of tris){const [a,b,c]=t;if(!sole&&a[1]<1e-6&&b[1]<1e-6&&c[1]<1e-6)continue;const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];if(Math.hypot(...n)<1e-9)continue;const out=n[0]*((a[0]+b[0]+c[0])/3-mid[0])+n[1]*((a[1]+b[1]+c[1])/3-mid[1])+n[2]*((a[2]+b[2]+c[2])/3-mid[2]);
   for(const v of out<0?[a,c,b]:[a,b,c]){const k=v.map(x=>Math.round(x*1e4)).join();let j=at.get(k);if(j===undefined){j=pos.length/3;pos.push(...v);at.set(k,j);}idx.push(j);}}
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));g.setIndex(idx);const data=new Float32Array(512),attr=new THREE.InstancedBufferAttribute(data,2);attr.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aWho',attr);g.instanceCount=0;
  const mesh=new THREE.Mesh(g,this.material);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.visible=false;mesh.customDepthMaterial=this.depth;mesh.name='block:'+key;mesh.raycast=()=>{};this.root.add(mesh);
  i=this.prims.length;this.prims.push({mesh,geo:g,data,attr,n:0,tris:idx.length/3});this.primId.set(key,i);return i;
 }
 /** Number of a block in the table; equal blocks of different people are one. */
 part(p:RigPart,joint:number,colour:string,/** false: without its underside, for people seen from above and afar */sole=true):number{
  const r=p.rot??[0,0,0],cyl=p.shape==='cylinder',ov=p.oval??1,size=cyl?[p.size[0],p.size[1],p.size[0]*ov]:p.size,taper=cyl?[p.size[2]/(p.size[0]||1e-6),p.size[2]/(p.size[0]||1e-6)]:p.shape==='box'?p.taper??[1,1]:[1,1];
  const prim=this.prim(p,sole||p.shape!=='box'&&p.shape!=='cylinder'||cyl&&(p.sides??8)>6||!!p.rot&&(Math.abs(p.rot[0])>.6||Math.abs(p.rot[2])>.6)),f=(x:number)=>Math.round(x*2e3)/2e3,v=[f(p.pos[0]),f(p.pos[1]),f(p.pos[2]),joint,f(size[0]),f(size[1]),f(size[2]),f(taper[0]),f(r[0]),f(r[1]),f(r[2]),0],key=prim+'|'+v.join()+'|'+f(taper[1])+colour;
  let i=this.ids.get(key);if(i===undefined){i=this.ids.size;if(i>=this.partCap)this.growParts(i+1);this.ids.set(key,i);this.meta[i]=prim;const n=parseInt(colour.slice(1),16);this.T.set([...v,(n>>16&255)/255,(n>>8&255)/255,(n&255)/255,f(taper[1])],i*TEX*4);this.dirtyParts=true;}
  return i;
 }
 primOf(i:number){return this.meta[i];}
 set(list:readonly number[]):BlockSet{const m=new Map<number,number[]>();for(const i of list){const k=this.meta[i];let a=m.get(k);if(!a)m.set(k,a=[]);a.push(i);}return {byPrim:[...m].map(([k,a])=>[k,Float32Array.from(a)]),count:list.length,epoch:this.epoch};}
 wear(row:number,s:BlockSet){
  for(const [k,a] of s.byPrim){const p=this.prims[k],need=(p.n+a.length)*2;if(need>p.data.length){const d=new Float32Array(Math.max(need,p.data.length*2));d.set(p.data);p.data=d;p.attr=new THREE.InstancedBufferAttribute(d,2);p.attr.setUsage(THREE.DynamicDrawUsage);p.geo.setAttribute('aWho',p.attr);p.geo.dispose();}
   const d=p.data;let o=p.n*2;for(let i=0;i<a.length;i++){d[o++]=row;d[o++]=a[i];}p.n+=a.length;}
 }
 end(shadows:boolean){
  let draws=0,tris=0,blocks=0;for(const p of this.prims){p.geo.instanceCount=p.n;p.mesh.visible=p.n>0;p.mesh.castShadow=shadows;if(!p.n)continue;p.attr.clearUpdateRanges();p.attr.addUpdateRange(0,p.n*2);p.attr.needsUpdate=true;draws++;blocks+=p.n;tris+=p.n*p.tris;}
  if(this.dirtyRows){this.uniforms.uJoints.value.needsUpdate=true;this.dirtyRows=false;}if(this.dirtyParts){this.uniforms.uParts.value.needsUpdate=true;this.dirtyParts=false;}
  if(this.frame%120===0)for(const [id,f] of this.seen)if(this.frame-f>240){this.seen.delete(id);const r=this.rowOf.get(id);if(r!==undefined){this.rowOf.delete(id);this.free.push(r);}}
  this.stats={draws,triangles:tris,rows:this.rowOf.size,parts:this.ids.size,blocks};
 }
 dispose(){for(const p of this.prims)p.geo.dispose();this.prims.length=0;this.uniforms.uJoints.value.dispose();this.uniforms.uParts.value.dispose();this.material.dispose();this.depth.dispose();this.root.removeFromParent();}
}
void SKIRT;
