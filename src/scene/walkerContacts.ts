import * as THREE from 'three';
import type {Game} from '../game/sim';
import {radialShadowTexture} from './painterTrees';

/** One draw for both feet and hooves. The card's local X and Z axes follow the slope
 * under its centre. A short tail points away from the sun only without shadow maps.
 * Unlike closed shadows these cards neither write depth nor intercept picking. */
const CAP=288, ANIMAL_CAP=96;
export class WalkerContacts {
 private readonly mat=new THREE.MeshBasicMaterial({
  color:0x160f19,alphaMap:radialShadowTexture(),transparent:true,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
 });
 private readonly mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),this.mat,CAP);
 private readonly matrix=new THREE.Matrix4();
 private readonly camera=new THREE.Vector3();
 private world:Pick<Game,'height'>|null=null;
 private ax=0;private az=1;private tail=0;
 private near=0;private far=0;
 private readonly scene:THREE.Scene;
 constructor(scene:THREE.Scene){
  this.scene=scene;
  const m=this.mesh;
  m.name='walker-contact-shadows';m.raycast=()=>{};
  m.frustumCulled=false;m.count=0;m.visible=false;m.renderOrder=1;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);
 }
 begin(world:Pick<Game,'height'>,camera:THREE.Vector3,dir:THREE.Vector3,light:number,realShadows:boolean,low:boolean){
  this.world=world;this.mesh.count=0;this.camera.copy(camera);
  this.far=low?68**2:95**2;this.near=this.far*.48;
  const length=Math.hypot(dir.x,dir.z);
  this.ax=length?-dir.x/length:0;this.az=length?-dir.z/length:1;
  const sun=Math.min(1,Math.max(0,light));
  // a low sun must not carry the shadow away from the feet: the body would seem to float
  this.tail=realShadows?0:Math.min(.6,Math.max(0,1-dir.y)*1.45)*sun;
  this.mat.opacity=realShadows ? .29 : .49+sun*.18;
 }
 /** Call only for admitted, visible actors. Animals are written first with reserved room for people. */
 write(x:number,y:number,z:number,radius:number,animal=false){
  const m=this.mesh,g=this.world;
  if(!g||m.count>=(animal?ANIMAL_CAP:CAP)||radius<=0)return;
  const cam=this.camera,d2=(cam.x-x)**2+(cam.y-y)**2+(cam.z-z)**2;
  if(d2>=this.far)return;
  const h=g.height(x,z);
  if(Math.abs(y-h)>.22)return; // decks, boats, platforms
  const r=radius*Math.min(1,(this.far-d2)/(this.far-this.near));
  const extent=Math.min(.75,radius*.7);
  const dx=(g.height(x+extent,z)-g.height(x-extent,z))/(2*extent);
  const dz=(g.height(x,z+extent)-g.height(x,z-extent))/(2*extent);
  const len=r*(1+this.tail),shift=.55*r*this.tail;
  const sideX=this.az*r,sideZ=-this.ax*r,longX=this.ax*len,longZ=this.az*len;
  this.matrix.set(
   sideX,0,longX,x+this.ax*shift,
   dx*sideX+dz*sideZ,1,dx*longX+dz*longZ,h+.032+(this.ax*dx+this.az*dz)*shift,
   sideZ,0,longZ,z+this.az*shift,
   0,0,0,1
  );
  m.setMatrixAt(m.count++,this.matrix);
 }
 end(){
  const m=this.mesh;m.visible=m.count>0;
  if(!m.visible)return;
  m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);
  m.instanceMatrix.needsUpdate=true;
 }
 dispose(){
  this.world=null;this.scene.remove(this.mesh);this.mesh.dispose();this.mesh.geometry.dispose();
  this.mat.alphaMap?.dispose();this.mat.dispose();
 }
}
