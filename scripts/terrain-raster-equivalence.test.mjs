import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {walkCells} from '../src/game/gridScale.ts';
import {onBridge} from '../src/game/transport.ts';
import {terrainWalkBase,terrainWalkCacheStats,warmWalkLevel,WARM_ROWS_DIVISOR} from '../src/game/terrainWalkCache.ts';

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
 g.rasterTerrainWalk(out,260,261,{lower:new Uint8Array(out.length)});
 assert.deepEqual(calls,expected);assert.deepEqual(out,ref);
});
test('warming reuses only proven ground and matches a fresh grid through both tide directions',t=>{
 const g=fixture(),n=walkCells(g.world.size),w=g.world;
 g.state.buildings=g.bridges=[{type:'bridge',hp:10,build:1,bridge:{ax:-10,az:1,bx:10,bz:1}}];
 const heights=w.heights;
 let reads=0;
 Object.defineProperty(w,'heights',{get(){reads++;return heights;}});
 const fresh=()=>{const grid=new Uint8Array(n*n);g.rasterTerrainWalk(grid,0,n);return grid;};
 w.seaTideY=.5;
 let old=terrainWalkBase(g,fresh);
 for(const [water,tide] of [[0,-.15],[0,.2],[.12,.1],[.2,-.4]]){
  const saved=[w.waterY,w.seaTideY];
  reads=0;
  for(let i=0;i<WARM_ROWS_DIVISOR;i++)warmWalkLevel(g,water,tide);
  const warmReads=reads;
  assert.deepEqual([w.waterY,w.seaTideY],saved);
  w.waterY=water;w.seaTideY=tide;
  const cached=terrainWalkBase(g,()=>assert.fail('expected warm cache hit'));
  reads=0;
  const expected=fresh();
  assert.deepEqual(cached,expected);
  t.diagnostic(`water ${water} tide ${tide}: ${warmReads} warm vs ${reads} fresh height reads`);
  if(water===0){
   assert.ok(!old.every((v,i)=>v===cached[i]),'shoreline must move');
   assert.ok(warmReads<reads/10,`warm ${warmReads} vs fresh ${reads} height reads`);
   old=cached;
  }
  if(tide===-.4)assert.ok(warmReads>=reads,'opposing sea and inland changes require fresh samples');
 }
 // A newly excavated cell in an already-warmed row must invalidate the job.
 warmWalkLevel(g,0,-.3);
 const k=5*(n+1)+5,v=heights[k];
 heights[k]=-4;
 for(let i=1;i<WARM_ROWS_DIVISOR;i++)warmWalkLevel(g,0,-.3);
 heights[k]=v;w.waterY=0;w.seaTideY=-.3;
 let rebuilt=false;
 terrainWalkBase(g,()=>{rebuilt=true;return fresh();});
 assert.ok(rebuilt,'a job rejected at publication must never become a cache hit');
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
test('synchronous weather and tide rebuilds match a fresh raster, including changed building overlays',t=>{
 const g=fixture(),w=g.world,n=walkCells(w.size),heights=w.heights;
 delete w.waterHeights;
 g.walk=new Uint8Array(0);g.navRevision=0;
 const hut={type:'hut',hp:10,build:1,x:-199,z:-199,w:2,d:2};
 g.state.buildings=[hut];
 let reads=0;
 Object.defineProperty(w,'heights',{get(){reads++;return heights;}});
 function check(water,tide,mode){
  w.waterY=water;w.seaTideY=tide;g.state.walkDirty=true;
  const revision=g.navigationRevision(),before=terrainWalkCacheStats(g);
  reads=0;g.rebuildWalk();const actualReads=reads;
  assert.equal(g.navigationRevision(),revision+1);
  assert.equal(g.state.walkDirty,false);
  assert.equal(terrainWalkCacheStats(g).builds,before.builds+(mode==='hit'?0:1));
  const expected=new Uint8Array(n*n);
  reads=0;reference(g,expected,0,n);
  if(hut.hp)expected[160*n+160]=0;
  assert.deepEqual(g.walk,expected);
  if(mode==='reuse'){
   t.diagnostic(`water ${water} tide ${tide}: ${actualReads} synchronous vs ${reads} reference height reads`);
   assert.ok(actualReads<reads/10);
  }else if(mode==='full')assert.ok(actualReads>=reads);
 }
 check(.4,0,'full');
 hut.hp=0;
 check(-.15,0,'reuse');
 assert.equal(g.walk[160*n+160],1,'the previous hut did not become permanent terrain');
 check(0,.15,'reuse');
 hut.hp=10;
 check(-.15,0,'hit');
 // Changes to existing height data and bridge placement must invalidate
 // even when the new water level would otherwise reuse dry cells.
 heights[140*(n+1)+140]=-5;
 check(-.2,0,'full');
 g.state.buildings.push({type:'bridge',hp:10,build:1,bridge:{ax:-10,az:1,bx:10,bz:1}});
 check(-.25,0,'full');
 check(-.25,-.05,'reuse');
 g.state.buildings.pop();
 check(-.25,-.1,'full');
});
test('synchronous invalidations and custom samplers never receive water-level bounds',()=>{
 const g=fixture(),w=g.world;
 g.state.buildings=[];g.state.excavations=[];
 const fresh=()=>terrainWalkBase(g,bounds=>{
  assert.equal(bounds,undefined);
  return new Uint8Array(1);
 });
 fresh();
 for(const edit of [
  ()=>w.waterHeights[10]++,
  ()=>w.baseWaterY+=.25,
  ()=>g.state.excavations.push({id:1}),
  ()=>g.state.excavations=g.state.excavations.slice(),
  ()=>w.bankTerrain={},
  ()=>g.world={...w}
 ]){
  edit();g.world.waterY-=.01;fresh();
 }
 for(const key of ['travelHeight','height','waterAt','finished','withinWorld']){
  const before=terrainWalkCacheStats(g);
  g[key]=()=>0;fresh();delete g[key];
  assert.deepEqual(terrainWalkCacheStats(g),before);
 }
});
