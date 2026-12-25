import * as THREE from 'three';
/** One arrow, 80 cm long and pointing along +z: a thin shaft, a small head, three feathers. A little thicker than life, so it can be seen from above. */
export function arrowShape():THREE.BufferGeometry{
 const position:number[]=[],normal:number[]=[],color:number[]=[];
 const add=(g:THREE.BufferGeometry,hex:string)=>{const flat=g.index?g.toNonIndexed():g,c=new THREE.Color(hex),n=flat.attributes.position.count;
  position.push(...flat.attributes.position.array);normal.push(...flat.attributes.normal.array);for(let i=0;i<n;i++)color.push(c.r,c.g,c.b);flat.dispose();if(flat!==g)g.dispose();};
 add(new THREE.CylinderGeometry(.013,.013,.72,4,1,true).rotateX(Math.PI/2),'#8a6a42');
 add(new THREE.ConeGeometry(.032,.1,4).rotateX(Math.PI/2).translate(0,0,.4),'#4b4a48');
 for(let i=0;i<3;i++)add(new THREE.PlaneGeometry(.05,.15).rotateX(Math.PI/2).translate(.03,0,-.28).rotateZ(i*Math.PI*2/3),'#d8d0bf');
 const out=new THREE.BufferGeometry();
 out.setAttribute('position',new THREE.Float32BufferAttribute(position,3));out.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));out.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
 return out;
}
