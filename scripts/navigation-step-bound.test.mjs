import assert from 'node:assert/strict';
import test from 'node:test';
import {WALK_SLOPE_COST} from '../src/game/slopeTiers.ts';
import {beginSharedRoutes,findSharedPath} from '../src/game/navigation.ts';

test('the flat step bounds every walking tier, including unknown and missing grades',()=>{
  for(const cost of WALK_SLOPE_COST)assert.ok((cost||1)>=1);
  const grid=new Uint8Array(9).fill(1),owner={};
  beginSharedRoutes(owner);
  for(const slope of [undefined,new Uint8Array(0),new Uint8Array(9).fill(255)]){
    assert.deepEqual(findSharedPath(owner,1,grid,3,0,8,3,slope),[4,8]);
    assert.equal(findSharedPath(owner,1,grid,3,0,8,2,slope),null);
  }
});

test('revisiting an open cell still takes a cheaper way around steep ground',()=>{
  const owner={},width=5;
  beginSharedRoutes(owner);
  const grid=new Uint8Array(25).fill(1);
  // Compare every start and destination to independent all-pairs costs.
  // Both ways into a cell pay its grade, even on a diagonal.
  const slope=Uint8Array.from({length:25},(_,i)=>[1,4,2,3,1,1,4][i%7]);
  const step=(i,j)=>{
    const dx=Math.abs(i%width-j%width),dz=Math.abs(Math.floor(i/width)-Math.floor(j/width));
    return Math.max(dx,dz)>1?Infinity:Math.hypot(dx,dz)*WALK_SLOPE_COST[slope[j]];
  };
  const ids=Array.from(grid,(_,i)=>i);
  const cost=ids.map(i=>ids.map(j=>step(i,j)));
  for(const k of ids)for(const i of ids)for(const j of ids){
    cost[i][j]=Math.min(cost[i][j],cost[i][k]+cost[k][j]);
  }
  for(const i of ids)for(const j of ids){
    const path=findSharedPath(owner,1,grid,width,i,j,100,slope);
    assert.ok(path);
    let from=i,total=0;
    for(const n of path){total+=step(from,n);from=n;}
    assert.equal(from,j);
    assert.ok(Math.abs(total-cost[i][j])<1e-10);
  }
});
