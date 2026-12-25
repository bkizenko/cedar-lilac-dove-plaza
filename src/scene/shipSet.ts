/** Which ships are drawn: 'new' (default: planks, decks and sails in their own colours, trade ships from the lofted hulls) or 'old', as they were before.
 *  `?ships=old`, or localStorage `hearthwild:ship-set`. Render-only. The first trade ships, stacks of slabs, are kept here as they were. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export type ShipSet='new'|'old';
export const DEFAULT_SHIP_SET:ShipSet='new';
export function loadShipSet():ShipSet{
 const ok=(v:unknown):v is ShipSet=>v==='new'||v==='old';
 try{const q=typeof location==='undefined'?null:new URLSearchParams(location.search).get('ships');if(ok(q))return q;}catch{/* fall through */}
 try{const v=typeof localStorage==='undefined'?null:localStorage.getItem('hearthwild:ship-set');if(ok(v))return v;}catch{/* fall through */}
 return DEFAULT_SHIP_SET;
}
function part(g:THREE.BufferGeometry,color:number,x=0,y=0,z=0){
 const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();n.translate(x,y,z);const c=new THREE.Color(color),a=new Float32Array(n.attributes.position.count*3);
 for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(a,3));n.deleteAttribute('uv');return n;
}
function merge(parts:THREE.BufferGeometry[]){const r=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());r.computeBoundingSphere();return r;}
const WOOD=0x6b4a2b,DARK=0x4a3524,CLOTH=0xe8e0cc,RED=0xb4583a,ROPE=0xa88f62;
const box=(w:number,h:number,d:number,x:number,y:number,z:number,color:number,rx=0,rz=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);return part(g,color,x,y,z);};
/** Hull of tapered slabs (wide amidships, narrow at bow and stern) with a raised bow and stern post. */
const hull=(len:number,beam:number,h:number,color=WOOD)=>[box(beam,h,len*.5,0,h/2,0,color),box(beam*.78,h,len*.25,0,h/2+.04,len*.37,color),box(beam*.78,h,len*.25,0,h/2+.04,-len*.37,color),box(beam*.5,h*1.5,len*.1,0,h*.9,len*.5,DARK),box(beam*.5,h*1.4,len*.1,0,h*.85,-len*.5,DARK)];
export const FIRST_TRADE_SHIPS:Record<string,()=>THREE.BufferGeometry>={
 raft:()=>merge([...[-.9,-.3,.3,.9].map(x=>box(.5,.28,4.2,x,.14,0,0x7a5a3a)),box(2.6,.1,.3,0,.3,-1,ROPE),box(2.6,.1,.3,0,.3,1,ROPE),box(.12,1.4,.12,0,1,.4,DARK)]),
 dugout:()=>merge([...hull(4.6,1.1,.55,0x7b5530),box(.8,.12,2.2,0,.5,0,0x3a2a1c)]),
 sailboat:()=>merge([...hull(6,2,.7),box(1.6,.1,4,0,.72,0,0x8a6a40),box(.16,4.6,.16,0,3,.4,DARK)]),
 trader:()=>merge([...hull(8,2.8,.95),box(2.4,.1,5.4,0,.97,0,0x8a6a40),box(1.9,1,1.8,0,1.5,-2.3,0x7a5a3a),box(2,.1,2,0,2.05,-2.3,RED),box(.2,6,.2,0,4,.8,DARK)]),
 merchantman:()=>merge([...hull(11,3.6,1.2),box(3.2,.1,7.6,0,1.25,0,0x8a6a40),box(2.6,1.3,2.4,0,1.9,-3.4,0x7a5a3a),box(2.7,.1,2.5,0,2.6,-3.4,RED),box(.22,7.6,.22,0,5,2.2,DARK),box(.22,6.4,.22,0,4.4,-.6,DARK)]),
 cog:()=>merge([...hull(12.5,4.2,1.5),box(3.6,.1,8.4,0,1.55,0,0x8a6a40),box(3,1.6,2.6,0,2.4,-3.9,0x7a5a3a),box(3.1,.1,2.8,0,3.25,-3.9,RED),box(2.2,1.2,1.8,0,2.2,4.3,0x7a5a3a),box(.26,9,.26,0,6,.4,DARK)]),
 galleon:()=>merge([...hull(15,4.8,1.7),box(4.2,.1,10,0,1.75,0,0x8a6a40),box(3.8,2.2,3.4,0,2.9,-5,0x7a5a3a),box(3.9,.1,3.5,0,4.05,-5,RED),box(2.6,1.5,2.2,0,2.5,5.6,0x7a5a3a),box(.28,10,.28,0,6.7,2.4,DARK),box(.28,10.5,.28,0,7,-.8,DARK),box(.24,6.5,.24,0,4.9,-3.6,DARK)]),
 /** LATE1 steam packet: dark iron-strapped hull, deckhouse, tall funnel and one light mast (no sail pieces: it steams in any wind). */
 steamer:()=>merge([...hull(16,4.6,1.8,0x2e2a28),box(4,.1,11,0,1.85,0,0x6a5a48),box(3.2,1.8,5,0,2.8,-1.5,0x7a5a3a),box(3.3,.1,5.1,0,3.75,-1.5,RED),part(new THREE.CylinderGeometry(.55,.65,4.4,10),0x1c1a18,0,5.9,.6),box(1.2,.25,1.2,0,8.1,.6,RED),box(.2,8,.2,0,5.4,5.2,DARK)]),
};
