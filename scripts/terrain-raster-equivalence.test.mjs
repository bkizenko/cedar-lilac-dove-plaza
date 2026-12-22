import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {walkCells} from '../src/game/gridScale.ts';
import {onBridge} from '../src/game/transport.ts';

// Frozen pre-optimization rule. Keep this independent of both the optimized
// rasterizer and its cache: two rebuilds could otherwise agree by being wrong.
function reference(g,out,start,end){
 const n=walkCells(g.world.size),cell=g.world.size/n;
 for(let iz=start;iz<end;iz++)for(let ix=0;ix<n;ix++){
  const x=-g.world.size/2+(ix+.5)*cell,z=-g.world.size/2+(iz+.5)*cell;
  const h=g.travelHeight(x,z);
  let ok=h>=g.waterAt(x,z)+.12&&g.withinWorld(x,z,1.5);
  if(ok&&!g.bridges.some(b=>onBridge(b.bridge,x,z))){
   const east=g.travelHeight(x+cell,z),north=g.travelHeight(x,z+cell);
   if(Math.abs(h-east)>2.45||Math.abs(h-north)>2.45)ok=false;
   if(ok&&g.world.waterHeights)for(const dz of [-.48,0,.48])for(const dx of [-.48,0,.48]){
    const px=x+dx*cell,pz=z+dz*cell;
    if(g.travelHeight(px,pz)<g.waterAt(px,pz)+.12){ok=false;break;}
   }
  }
  out[iz*n+ix]=ok?1:0;
 }
}
function fixture(size=1040){
 const g=Object.create(Game.prototype);
 const n=walkCells(size),cell=size/n,stride=n+1;
 const heights=new Float32Array(stride*stride).fill(2),waterHeights=new Float32Array(stride*stride).fill(-1);
 // Real samplers over a low channel, steep cut, elevated pond and sloping bank.
 for(let j=n/2-18;j<=n/2+18;j++)for(let i=n/2-60;i<=n/2+60;i++){
  const x=(i-n/2)*cell,k=j*stride+i;
  heights[k]=Math.abs(x)<5?-1:x<-35?Math.sin(i*.8)+.3:x>45?5:2;
  if(x>12&&x<26)waterHeights[k]=2.1;
 }
 g.world={size,heights,waterHeights,baseWaterY:0,waterY:0,seaTideY:0};
 g.state={};g.bridges=[];
 return g;
}
function compare(g,a,b){
 const n=walkCells(g.world.size),ref=new Uint8Array((b+1)*n).fill(7),all=ref.slice(),sliced=ref.slice();
 reference(g,ref,a,b);
 g.rasterTerrainWalk(all,a,b);
 for(let i=a;i<b;i+=3)g.rasterTerrainWalk(sliced,i,Math.min(i+3,b));
 assert.ok(all.includes(0)&&all.includes(1),'exercise both traversable and impassable cells');
 assert.deepEqual(all,ref);assert.deepEqual(sliced,ref);
}
test('walk-grid bytes and slice boundaries agree across crossings, tides, elevated water and permanent cuts',()=>{
 for(const size of [1040,4160]){
  const g=fixture(size),row=walkCells(size)/2;
  g.bridges=[{hp:10,build:1,bridge:{ax:-10,az:1,bx:10,bz:1}},
    {hp:10,build:1,bridge:{ax:11,az:14,bx:-8,bz:6}},
    {hp:10,build:1,bridge:{ax:20,az:-17,bx:20,bz:-5}}];
  compare(g,row-12,row+12);
  g.world.seaTideY=.55;g.bridges.shift();
  g.state.excavations=[{version:1,id:1,buildingId:1,team:0,x:35,z:1,w:8,d:8,depth:3,volumeCubicMeters:10,workSeconds:30}];
  compare(g,row-4,row+4);
  g.bridges=[];delete g.world.waterHeights;
  compare(g,row-2,row+2);
 }
});
test('custom travelHeight keeps all calls in order, including repeated centre and wet edges',()=>{
 const g=fixture(),calls=[];
 g.travelHeight=(x,z)=>{calls.push(x,z);return calls.length%14===0?-1:2;};
 const n=walkCells(g.world.size),out=new Uint8Array(261*n),ref=out.slice();
 reference(g,ref,260,261);const expected=calls.splice(0);
 g.rasterTerrainWalk(out,260,261);
 assert.deepEqual(calls,expected);assert.deepEqual(out,ref);
});
test('a row outside four decks reads each span once, even with an elevated water grid',()=>{
 const g=fixture(),n=walkCells(g.world.size),out=new Uint8Array(261*n),ref=out.slice();
 let reads=0;
 g.bridges=[80,120,160,200].map(z=>{
  const span={ax:-9,az:z,bx:9,bz:z};
  return {hp:10,build:1,get bridge(){reads++;return span;}};
 });
 reference(g,ref,260,261);const before=reads;reads=0;
 g.rasterTerrainWalk(out,260,261);
 assert.deepEqual(out,ref);assert.equal(reads,4);assert.ok(before>4*n);
});
