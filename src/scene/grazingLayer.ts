import * as THREE from 'three';
import type {Game} from '../game/sim';
import type {Building} from '../game/types';
import {RANGE_RADIUS} from '../game/grazing';
import {painterDressing,rngFrom} from './painterTrees';

// One lazily allocated draw for nearby edible grass. Stable roots shorten as
// animals feed and recover in the same place when the keeper rests a meadow.
export class GrazingLayer {
 private grass?:THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>;
 private signature='';
 private world?:Game['world'];
 sync(g:Game,scene:THREE.Scene,pens:Building[],camera:THREE.Vector3){
  const visible=pens.filter(b=>b.grazing&&Math.hypot(b.grazing.x-camera.x,b.grazing.z-camera.z)<108&&
    (b.team===0||g.visibleAt(b.grazing.x,b.grazing.z)));
  if(!visible.length){if(this.grass)this.grass.visible=false;this.signature='';return;}
  const key=g.terrainRevision()+':'+g.state.weather+':'+g.world.waterY+':'+visible.map(({grazing:r,id})=>[id,r!.x,r!.z,r!.radius??0,Math.floor(20*r!.condition)].join(',')).join(';');
  if(this.signature===key&&this.world===g.world)return;
  this.world=g.world;this.signature=key;
  if(!this.grass){
   this.grass=new THREE.InstancedMesh(painterDressing('grass'),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),1024);
   this.grass.name='Grazing pasture';this.grass.frustumCulled=false;this.grass.receiveShadow=true;
   scene.add(this.grass);
  }
  const mesh=this.grass,plant=new THREE.Object3D(),tint=new THREE.Color();
  const dry=g.state.weather==='drought'||(g.state.worldOptions?.region??g.state.worldOptions?.preset)==='desert';
  mesh.count=0;mesh.visible=true;
  for(const b of visible){
   const r=b.grazing!,random=rngFrom(b.id+g.state.seed),radius=r.radius??RANGE_RADIUS,tufts=Math.min(180,Math.round(64*(radius/RANGE_RADIUS)**1.4));
   for(let i=0;i<tufts&&mesh.count<1024;i++){
    const angle=random()*Math.PI*2,spread=Math.sqrt(random())*radius;
    const x=r.x+Math.sin(angle)*spread,z=r.z+Math.cos(angle)*spread,y=g.height(x,z);
    const width=.65+random()*.4,height=(.38+random()*.25)*(.12+.88*r.condition);
    if(y<g.waterAt(x,z)+.25)continue;
    plant.position.set(x,y-.025,z);plant.rotation.y=angle;plant.scale.set(width,height,width);
    plant.updateMatrix();mesh.setMatrixAt(mesh.count,plant.matrix);
    tint.setRGB(1,dry?.74:1,dry?.55:.86).multiplyScalar(.73+random()*.32);
    mesh.setColorAt(mesh.count++,tint);
   }
  }
  mesh.instanceMatrix.needsUpdate=true;
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 }
 dispose(){
  if(!this.grass)return;
  this.grass.removeFromParent();this.grass.dispose();this.grass.geometry.dispose();this.grass.material.dispose();this.grass=undefined;
 }
}
