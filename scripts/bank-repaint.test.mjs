import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {BankTerrainLayer} from '../src/scene/bankTerrainLayer.ts';
import {sampleTriangleHeight} from '../src/game/worldgen.ts';

for(const format of ['rgb','interleaved','normalized'])test('season repaint matches terrain triangle colors at both edges and diagonals, '+format,()=>{
 const size=130,segs=8,count=(segs+1)**2,n=16;
 const geometry=new T.PlaneGeometry(size,size,segs,segs);
 geometry.rotateX(-Math.PI/2);
 const source=format==='rgb'?new T.BufferAttribute(new Float32Array(count*3),3):
  format==='normalized'?new T.BufferAttribute(new Uint8Array(count*3),3,true):
  new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Float32Array(count*4),4),3,1);
 geometry.setAttribute('color',source);
 for(const name of ['surfaceRock','surfaceSand'])geometry.setAttribute(name,new T.BufferAttribute(new Float32Array(count),1));
 const tiles=Array.from({length:4},(_,i)=>({x:i%2,z:i>>1,heights:new Float32Array((n+1)**2)}));
 const world={size,segs,heights:new Float32Array(count),localWaterVersion:17,
  bankTerrain:{width:2,tileSize:size/2,tiles,tileMap:[1,2,3,4],subdivisions:n}};
 const mesh=new T.Mesh(geometry),layer=new BankTerrainLayer(mesh,{world,state:{excavations:[]}});
 const pos=layer.mesh.geometry.getAttribute('position'),color=layer.mesh.geometry.getAttribute('color');
 const original=pos.array.slice();
 for(let pass=0;pass<3;pass++){
  const channels=Array.from({length:3},()=>new Float64Array(count));
  for(let i=0;i<count;i++)for(let ch=0;ch<3;ch++){
   source.setComponent(i,ch,(Math.sin(17*i+3*pass+ch)+1)*.5);
   channels[ch][i]=source.getComponent(i,ch);
  }
  const version=color.version;
  layer.repaint();
  assert.equal(color.version,version+1);
  assert.deepEqual(pos.array,original);
  const expected=Float32Array.from(color.array,(_,k)=>{
   const i=Math.floor(k/3);
   return sampleTriangleHeight(channels[k%3],pos.getX(i),pos.getZ(i),size);
  });
  assert.deepEqual(color.array,expected);
 }
 layer.dispose();mesh.material.dispose();geometry.dispose();
});
