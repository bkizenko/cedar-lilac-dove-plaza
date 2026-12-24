import assert from 'node:assert/strict';
import test from 'node:test';
import {beginSharedRoutes,endSharedRoutes,findPath,findSharedPath,resetSharedRoutes,sharedRouteStats} from '../src/game/navigation.ts';

function fixture(){
 const grid=new Uint8Array(49).fill(1),slope=new Uint8Array(49).fill(1);
 for(const id of [9,16,23,25,32,39])grid[id]=0;
 for(const id of [3,4,5,31,38,45])slope[id]=4;
 const owner={};beginSharedRoutes(owner);
 const path=(budget,grades=slope,rev=1)=>findSharedPath(owner,rev,grid,7,0,48,budget,grades);
 return {owner,grid,slope,path};
}

test('weighted retries preserve exact heap order and charge the first search against the new budget',()=>{
 const {owner,grid,path}=fixture();
 assert.equal(path(10),null);
 assert.equal(findSharedPath(owner,1,grid,7,0,48,10),null);
 assert.equal(path(39),null);
 assert.deepEqual(path(40),[1,2,3,11,19,26,33,40,48]);
 assert.equal(sharedRouteStats(owner).resumes,2);
 assert.equal(path(10),null);
 assert.deepEqual(path(40),[1,2,3,11,19,26,33,40,48]);
 assert.equal(sharedRouteStats(owner).hits,2);
});

test('a different map, slope grid, revision, game or actor pass cannot inherit a search',()=>{
 for(const change of ['grid','slope','revision','width','goal','start','owner','direct','end','reset']){
  const {owner,grid,slope,path}=fixture();
  assert.equal(path(10),null);
  let map=grid,w=7,a=0,b=48,c=slope,rev=1;
  switch(change){
   case 'grid':map=grid.slice();map[3]=0;break;
   case 'slope':c=new Uint8Array(49).fill(1);break;
   case 'revision':grid[3]=0;rev++;break;
   case 'width':w=49;break;
   case 'goal':b=44;break;
   case 'start':a=7;break;
   case 'owner':{
    const other={};beginSharedRoutes(other);findSharedPath(other,1,grid,7,0,48,3,slope);break;
   }
   case 'direct':findPath(new Uint8Array(16).fill(1),4,0,15);break;
   case 'end':endSharedRoutes(owner);beginSharedRoutes(owner);break;
   case 'reset':resetSharedRoutes(owner);beginSharedRoutes(owner);break;
  }
  const result=findSharedPath(owner,rev,map,w,a,b,48,c);
  assert.equal(sharedRouteStats(owner).resumes,0,change);
  assert.deepEqual(result,findPath(map,w,a,b,48,c),change);
 }
});

test('interleaved plain and weighted searches agree with cold searches over obstacles and changing slopes',()=>{
 let seed=221;
 const next=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296);};
 let resumed=0;
 for(let i=0;i<300;i++){
  const w=8+next(24),n=w*(6+next(20)),owner={};
  const grid=Uint8Array.from({length:n},()=>Number(next(7)!==0));
  const slope=Uint8Array.from({length:n},()=>1+next(4));
  const a=next(n),b=next(n);grid[b]=1;
  const steps=[1,5,25,90,n*2];
  const expected=steps.map(k=>findPath(grid,w,a,b,k,slope));
  beginSharedRoutes(owner);
  steps.forEach((k,j)=>{
   assert.deepEqual(findSharedPath(owner,1,grid,w,a,b,k,slope),expected[j]);
   findSharedPath(owner,1,grid,w,a,b,k);
  });
  resumed+=sharedRouteStats(owner).resumes;
 }
 assert.ok(resumed>300);
});

test('large grids keep a single full-size workspace',()=>{
 const w=521,grid=new Uint8Array(w*w).fill(1),slope=grid.slice(),owner={};
 beginSharedRoutes(owner);
 for(const k of [2,8])assert.equal(findSharedPath(owner,1,grid,w,0,grid.length-1,k,slope),null);
 assert.equal(sharedRouteStats(owner).resumes,0);
});
