import test from 'node:test';import assert from 'node:assert/strict';
import {findPath,findSharedPath,beginSharedRoutes,endSharedRoutes,sharedRouteStats} from '../src/game/navigation.ts';
import {lakeContains} from '../src/game/localWater.ts';

test('shared actor routes retain exact path/budget/slope and invalidate on navigation revision',()=>{
 const owner={},w=64,grid=new Uint8Array(w*w).fill(1),slope=new Uint8Array(grid.length).fill(1),start=65,goal=3900;
 for(let z=0;z<60;z++)grid[z*w+32]=0;
 beginSharedRoutes(owner);
 for(const budget of [50,24000])for(const costs of [undefined,slope]){
  const expected=findPath(grid,w,start,goal,budget,costs),p=findSharedPath(owner,12,grid,w,start,goal,budget,costs);
  assert.deepEqual(p,expected);if(p)p.length=0;
  assert.deepEqual(findSharedPath(owner,12,grid,w,start,goal,budget,costs),expected);
 }
 assert.equal(sharedRouteStats(owner).hits,4);assert.equal(sharedRouteStats(owner).searches,4);
 grid.fill(1);assert.deepEqual(findSharedPath(owner,13,grid,w,start,goal),findPath(grid,w,start,goal));
 endSharedRoutes(owner);grid[goal]=0;assert.equal(findSharedPath(owner,13,grid,w,start,goal),null);
});
test('immutable irregular shoreline strip index matches the original exact raycast including edge queries',()=>{
 const shoreline=Array.from({length:256},(_,i)=>{const a=i/256*Math.PI*2,r=30+8*Math.cos(a*7);return {x:10+r*Math.cos(a),z:-5+r*Math.sin(a)}});
 const mutable={kind:'lake',id:'test',x:10,z:-5,rx:38,rz:38,surfaceY:8,shoreline};
 const indexed=Object.freeze({...mutable,shoreline:Object.freeze(shoreline.map(p=>Object.freeze({...p})))});
 for(let z=-45;z<=45;z+=.4)for(let x=-35;x<=55;x+=.6)assert.equal(lakeContains(indexed,x,z),lakeContains(mutable,x,z));
 for(const p of shoreline)assert.equal(lakeContains(indexed,p.x,p.z),lakeContains(mutable,p.x,p.z));
});
