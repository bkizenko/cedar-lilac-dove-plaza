import * as THREE from 'three';
/** Conservative camera residency. No simulation state is filtered or discarded.
 * Leave ample guard band for rapid pans and retain nearby off-screen shadow casters.
 * Far entities outside the frustum never reach procedural geometry/animation. */
export class SceneResidency {
 private readonly frustum=new THREE.Frustum();
 private readonly matrix=new THREE.Matrix4();
 private readonly sphere=new THREE.Sphere();
 private readonly eye=new THREE.Vector3();
 private readonly focus=new THREE.Vector3();
 private readonly orientation=new THREE.Quaternion();
 private readonly lastEye=new THREE.Vector3(Infinity,0,0);
 private readonly lastOrientation=new THREE.Quaternion();
 private zoom=1;private lastZoom=0;
 private shadows=false;private ready=false;
 private readonly projection=new THREE.Matrix4();
 private readonly lastProjection=new THREE.Matrix4();
 private lastShadows=false;
 begin(camera:THREE.PerspectiveCamera,focus:THREE.Vector3,shadows:boolean){
  camera.updateMatrixWorld(true);
  this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  this.projection.copy(camera.projectionMatrix);this.eye.copy(camera.position);this.focus.copy(focus);this.orientation.copy(camera.quaternion);this.zoom=camera.zoom;this.shadows=shadows;this.ready=true;
 }
 cameraChanged(){return this.ready&&(this.shadows!==this.lastShadows||!this.projection.equals(this.lastProjection)||this.eye.distanceToSquared(this.lastEye)>64||Math.abs(this.orientation.dot(this.lastOrientation))<.999||Math.abs(this.zoom-this.lastZoom)>.1);}
 rememberCamera(){this.lastProjection.copy(this.projection);this.lastShadows=this.shadows;this.lastEye.copy(this.eye);this.lastOrientation.copy(this.orientation);this.lastZoom=this.zoom;}
 private visible(x:number,y:number,z:number,r:number){
  if(!this.ready||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||!Number.isFinite(r))return true;
  // Directional light shadows cover a roughly 110-metre half extent. Keep a generous nearby apron.
  if(this.shadows&&((x-this.focus.x)**2+(z-this.focus.z)**2)<(180+r)**2)return true;
  this.sphere.center.set(x,y,z);this.sphere.radius=r;
  return this.frustum.intersectsSphere(this.sphere);
 }
 structure(b:{x:number;y:number;z:number;w:number;d:number;storeys?:number;bridge?:{ax:number;az:number;bx:number;bz:number}|null}){
  const height=Math.max(24,8*(b.storeys??1)),span=b.bridge?Math.hypot(b.bridge.bx-b.bridge.ax,b.bridge.bz-b.bridge.az):0;
  return this.visible(b.x,b.y+height/2,b.z,32+Math.max(span,Math.hypot(b.w,b.d),height));
 }
 /** Static lists refresh after 8 m or ~5 degrees of rotation. Cover that sweep
  * even at strategic zoom. Only real nearby objects need the shadow apron. */
 resource(x:number,y:number,z:number,radius:number){
  const r=radius+9;
  if(!this.ready||!Number.isFinite(x+y+z+r))return true;
  if(this.shadows&&(x-this.focus.x)**2+(z-this.focus.z)**2<(180+r)**2)return true;
  this.sphere.center.set(x,y,z);
  this.sphere.radius=r+.1*this.eye.distanceTo(this.sphere.center);
  return this.frustum.intersectsSphere(this.sphere);
 }
 effect(x:number,y:number,z:number){return this.visible(x,y,z,24);}
 animal(c:{x:number;y:number;z:number;scale:number}){return this.visible(c.x,c.y+1,c.z,8+Math.max(1,c.scale)*3);}
}
