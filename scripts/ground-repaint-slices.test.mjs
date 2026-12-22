import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {sampleTriangleHeight} from '../src/game/worldgen.ts';import {buildBankTerrain} from '../src/game/bankTerrain.ts';
import {BankTerrainLayer} from '../src/scene/bankTerrainLayer.ts';
// the sampler this layer used before: barycentric over the coarse ground's two triangles per cell
const old=(attr,segs,size,x,z,ch)=>{const px=Math.max(0,Math.min(segs,(x/size+.5)*segs)),pz=Math.max(0,Math.min(segs,(z/size+.5)*segs)),ix=Math.min(segs-1,Math.floor(px)),iz=Math.min(segs-1,Math.floor(pz)),fx=px-ix,fz=pz-iz,id=iz*(segs+1)+ix,g=i=>attr.array[i*3+ch],a=g(id),b=g(id+1),c=g(id+segs+1),d=g(id+segs+2);return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz);};
function fixture(){
 const size=128,segs=32,analytic=(x,z)=>2+Math.max(-1.6,(Math.abs(x-6*Math.sin(z/22))-6)*.36),heights=new Float32Array((segs+1)**2);for(let iz=0;iz<=segs;iz++)for(let ix=0;ix<=segs;ix++)heights[iz*(segs+1)+ix]=analytic(ix/segs*size-size/2,iz/segs*size-size/2);
 const river={kind:'river',id:'test',width:10,surfaceVersion:2,startCap:'round',endCap:'butt',pts:Array.from({length:17},(_,i)=>{const z=i/16*120-60;return{x:6*Math.sin(z/22),z,y:1.5};})},world={size,segs,heights,waterY:0,baseWaterY:0,localWaterVersion:17,waterBodies:[river],waterfalls:[]};world.bankTerrain=buildBankTerrain(world,(x,z)=>sampleTriangleHeight(heights,x,z,size),analytic);
 const geometry=new THREE.PlaneGeometry(size,size,segs,segs);geometry.rotateX(-Math.PI/2);const n=geometry.attributes.position.count;
 geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*3).fill(.5),3));for(const k of ['surfaceRock','surfaceSand'])geometry.setAttribute(k,new THREE.BufferAttribute(new Float32Array(n),1));
 return {layer:new BankTerrainLayer(new THREE.Mesh(geometry,new THREE.MeshBasicMaterial()),{world,state:{excavations:[]}}),geometry,segs,size};
}
test('bank repaint matches the earlier sampler, whole or in slices, and uploads once at the end',()=>{
 const {layer,geometry,segs,size}=fixture(),coarse=geometry.getAttribute('color'),bank=layer.mesh.geometry,p=bank.getAttribute('position'),c=bank.getAttribute('color');
 for(let i=0;i<coarse.array.length;i++)coarse.array[i]=(i*37%101)/101;
 const version=c.version;let at=0,slices=0;do{at=layer.repaintSlice(at,50);slices++;if(at>=0)assert.equal(c.version,version,'nothing uploads before the last slice');}while(at>=0);
 assert.equal(slices,Math.ceil(p.count/50));assert.equal(c.version,version+1);
 for(let i=0;i<p.count;i++)for(let ch=0;ch<3;ch++)assert.ok(Math.abs(c.array[i*3+ch]-old(coarse,segs,size,p.getX(i),p.getZ(i),ch))<1e-5);
 const sliced=c.array.slice();c.array.fill(0);layer.repaint();assert.deepEqual(c.array,sliced);
});
