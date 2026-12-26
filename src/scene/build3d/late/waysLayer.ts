import * as THREE from 'three';
import type {Game} from '../../../game/sim';
import {buildingNight} from '../../buildingTextures';
import {buildWays,waysKey,WAY_LAMP} from './ways';
/** Rails, lamps, wires and bridge works of the whole map: at most three draws, built again only when something changes. */
export class WaysLayer{
 private solid:THREE.Mesh;private glow:THREE.Mesh;private wire:THREE.LineSegments;private key='';private next=0;private scene:THREE.Scene;
 stats={triangles:0,wires:0,built:0};
 constructor(scene:THREE.Scene){this.scene=scene;
  this.solid=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));this.glow=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:'#fff'}));this.wire=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#2c2e31',transparent:true,opacity:.75}));
  this.solid.name='ways';this.glow.name='ways-lamps';this.wire.name='ways-wires';this.solid.castShadow=this.solid.receiveShadow=true;for(const m of [this.solid,this.glow,this.wire]){m.visible=false;m.raycast=()=>{};scene.add(m);}}
 sync(g:Game,now=performance.now()){
  const n=buildingNight.value,c=(this.glow.material as THREE.MeshBasicMaterial).color;c.setRGB(...WAY_LAMP).multiplyScalar(.55+1.1*n);
  if(now<this.next)return;this.next=now+900;const key=waysKey(g);if(key===this.key)return;this.key=key;
  const o=buildWays(g),put=(m:THREE.Mesh|THREE.LineSegments,a:Record<string,number[]>)=>{m.geometry.dispose();const q=new THREE.BufferGeometry();for(const [k,v] of Object.entries(a))q.setAttribute(k,new THREE.Float32BufferAttribute(v,3));if(a.position.length)q.computeBoundingSphere();m.geometry=q;m.visible=a.position.length>0;};
  put(this.solid,{position:o.p,normal:o.n,color:o.c});put(this.glow,{position:o.glow});put(this.wire,{position:o.wires});this.stats={triangles:o.triangles,wires:o.wires.length/6,built:this.stats.built+1};
 }
 dispose(){for(const m of [this.solid,this.glow,this.wire]){this.scene.remove(m);m.geometry.dispose();(m.material as THREE.Material).dispose();}}
}
