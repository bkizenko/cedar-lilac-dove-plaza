import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {BldGeo} from './meshes';

const at=(g:THREE.BufferGeometry,x:number,y:number,z:number)=>g.translate(x,y,z);
const post=(x:number,z:number,h:number,r=.07)=>at(new THREE.CylinderGeometry(r*.8,r,h,6),x,h/2,z);
const bar=(w:number,h:number,d:number,x:number,y:number,z:number)=>at(new THREE.BoxGeometry(w,h,d),x,y,z);
function merge(list:THREE.BufferGeometry[]){const flat=list.map(g=>{const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();return n;}),out=mergeGeometries(flat)!;flat.forEach(g=>g.dispose());out.computeBoundingBox();return out;}
/** Beaten earth, a row of straw men, three butts to shoot at and a rack of practice arms. It lies on the ground as it is. */
export function trainingGroundGeo():BldGeo{
 const wood:THREE.BufferGeometry[]=[],straw:THREE.BufferGeometry[]=[];
 for(const [x,z] of [[-6.6,-6.6],[6.6,-6.6],[-6.6,6.6],[6.6,6.6],[0,-6.6],[-6.6,0],[6.6,0]])wood.push(post(x,z,1));
 for(const s of [-1,1])wood.push(bar(.05,.05,13.2,s*6.6,.82,0));wood.push(bar(13.2,.05,.05,0,.82,-6.6));
 for(const x of [-4.5,-2.2,0]){ // straw men along one side
  wood.push(post(x,4.9,1.75,.08),bar(1.25,.09,.09,x,1.32,4.9));
  straw.push(at(new THREE.CylinderGeometry(.24,.2,.78,9),x,1.12,4.9),at(new THREE.SphereGeometry(.17,9,7),x,1.72,4.9));
 }
 for(const x of [-3.2,0,3.2]){ // butts at the far end, leaning back a little
  straw.push(at(new THREE.CylinderGeometry(.62,.62,.3,16).rotateX(Math.PI/2-.16),x,1.05,-5.7));
  wood.push(post(x-.42,-5.95,1.5,.05),post(x+.42,-5.95,1.5,.05));
 }
 wood.push(post(3.1,5,1.2),post(5.5,5,1.2),bar(2.5,.08,.08,4.3,1.05,5),bar(2.5,.08,.08,4.3,.45,5));
 for(let i=0;i<6;i++)wood.push(at(new THREE.CylinderGeometry(.025,.025,2,5).rotateX(.14),3.4+i*.36,1,4.9));
 const earth=new THREE.PlaneGeometry(12.6,12.6,24,24),p=earth.attributes.position; // trodden bare, with a ragged edge
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),edge=Math.max(Math.abs(x),Math.abs(y));if(edge<6.2)continue;const a=Math.atan2(y,x),pull=1-.1*(.5+.5*Math.sin(a*9+1))-.06*(.5+.5*Math.sin(a*23))-.09*Math.pow(Math.min(Math.abs(x),Math.abs(y))/6.3,6);p.setXY(i,x*pull,y*pull);}
 earth.rotateX(-Math.PI/2);earth.translate(0,.04,0);
 return{timber:merge(wood),roof:merge(straw),extra:merge([earth]),extraMat:'dirt'};
}
