import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
/** Shaft, head and feathers, point along +z; a little thicker than life so that it can be followed from above. */
export function arrowModel(){
 const shaft=new THREE.CylinderGeometry(.028,.028,.82,5).rotateX(Math.PI/2),head=new THREE.ConeGeometry(.07,.2,4).rotateX(Math.PI/2).translate(0,0,.5);
 const vane=(a:number)=>new THREE.BoxGeometry(.016,.15,.2).rotateZ(a).translate(0,0,-.36);
 const parts=[shaft,head,vane(0),vane(Math.PI/2)].map(g=>g.toNonIndexed()),out=mergeGeometries(parts)!;for(const g of parts)g.dispose();return out;
}
