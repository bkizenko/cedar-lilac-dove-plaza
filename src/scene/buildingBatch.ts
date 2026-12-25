/** Hundreds of different buildings in one draw call. Every resident building shape sits in one big buffer; an instance is a shape number and a matrix.
 *  three culls each building against the camera (and against the sun's view for shadows), so what is out of sight costs no triangles either. */
import * as THREE from 'three';
export const BATCH_RULES=Object.freeze({instances:128,vertices:40000,indices:72000,grow:1.6,/** repack when this share of the used buffer is dead */dead:.35});
type Slot={id:number;geo:number;shown:boolean};
export class BuildingBatch{
 mesh:THREE.BatchedMesh;private slots:Slot[]=[];private used=0;private live=0;private liveIndex=0;private sizes=new Map<number,[number,number]>();private m=new THREE.Matrix4();private capV:number=BATCH_RULES.vertices;private capI:number=BATCH_RULES.indices;
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene,material:THREE.Material,name:string,castShadow:boolean){
  this.scene=scene;const m=this.mesh=new THREE.BatchedMesh(BATCH_RULES.instances,BATCH_RULES.vertices,BATCH_RULES.indices,material);
  m.name=name;m.castShadow=castShadow;m.receiveShadow=true;m.sortObjects=false;m.frustumCulled=false;m.visible=false;scene.add(m);
 }
 /** Put a shape into the buffer. */
 add(g:THREE.BufferGeometry):number{
  const v=g.getAttribute('position').count,n=g.index!.count,m=this.mesh;
  if(m.unusedVertexCount<v||m.unusedIndexCount<n){
   const usedV=this.capV,usedI=this.capI;
   if(this.live<(usedV-m.unusedVertexCount)*(1-BATCH_RULES.dead)&&usedV-this.live>=v&&usedI-this.liveIndex>=n)m.optimize();
   if(m.unusedVertexCount<v||m.unusedIndexCount<n){m.optimize();this.capV=Math.ceil(Math.max(usedV,this.live+v)*(m.unusedVertexCount<v?BATCH_RULES.grow:1));this.capI=Math.ceil(Math.max(usedI,this.liveIndex+n)*(m.unusedIndexCount<n?BATCH_RULES.grow:1));m.setGeometrySize(this.capV,this.capI);}
  }
  const id=m.addGeometry(g);this.sizes.set(id,[v,n]);this.live+=v;this.liveIndex+=n;this.mark();return id;
 }
 /** three rebuilds the attribute as plain shorts; the UVs are half floats. */
 private mark(){const uv=this.mesh.geometry.getAttribute('uv') as THREE.BufferAttribute&{isFloat16BufferAttribute?:boolean};if(uv&&!uv.isFloat16BufferAttribute)(uv as {isFloat16BufferAttribute:boolean}).isFloat16BufferAttribute=true;}
 remove(geo:number){const s=this.sizes.get(geo);if(!s)return;this.live-=s[0];this.liveIndex-=s[1];this.sizes.delete(geo);this.mesh.deleteGeometry(geo);this.slots=this.slots.filter(q=>q.geo!==geo);}
 begin(){this.used=0;}
 put(geo:number,matrix:THREE.Matrix4){
  const m=this.mesh;let s=this.slots[this.used];
  if(!s){if(this.slots.length>=m.maxInstanceCount)m.setInstanceCount(m.maxInstanceCount*2);s={id:m.addInstance(geo),geo,shown:true};this.slots.push(s);m.setMatrixAt(s.id,matrix);this.used++;return;}
  if(s.geo!==geo){m.setGeometryIdAt(s.id,geo);s.geo=geo;}
  if(!s.shown){m.setVisibleAt(s.id,true);s.shown=true;}
  m.getMatrixAt(s.id,this.m);if(!this.m.equals(matrix))m.setMatrixAt(s.id,matrix);this.used++;
 }
 end(){for(let i=this.used;i<this.slots.length;i++){const s=this.slots[i];if(s.shown){this.mesh.setVisibleAt(s.id,false);s.shown=false;}}this.mesh.visible=this.used>0;}
 dispose(){this.scene.remove(this.mesh);this.mesh.dispose();this.slots.length=0;}
}
