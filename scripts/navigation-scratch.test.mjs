import test from 'node:test';
import assert from 'node:assert/strict';
import {findPath} from '../src/game/navigation.ts';
import {preciseSegmentClear} from '../src/game/routeProgress.ts';

test('a fresh route never inherits visited cells, even across blocked starts and changing grid sizes',()=>{
 // Any legal diagonal requires both side cells, so a four-way flood
 // reaches exactly the same destinations as the eight-way search.
 for(const width of [3,1,9,3]){
  for(let mask=0;mask<512;mask++){
   const grid=Uint8Array.from({length:9},(_,i)=>(mask>>i)&1);
   for(let start=0;start<9;start++){
    const reached=new Set([start]);
    for(const id of reached){
     for(const next of [id-width,id+width,id-1,id+1]){
      if(!grid[next])continue;
      if(Math.floor(id/width)===Math.floor(next/width)||id%width===next%width)reached.add(next);
     }
    }
    const goal=8-start;
    const path=findPath(grid,width,start,goal);
    assert.equal(path!==null,!!grid[goal]&&reached.has(goal));
    if(!path)continue;
    let from=start;
    for(const to of path){
     assert.ok(grid[to]);
     const dx=to%width-from%width,dz=Math.floor(to/width)-Math.floor(from/width);
     assert.ok(Math.max(Math.abs(dx),Math.abs(dz))===1);
     if(dx&&dz)assert.ok(grid[from+dx]&&grid[from+dz*width]);
     from=to;
    }
    assert.equal(from,goal);
   }
  }
 }
});

test('route retries preserve slope detours, tie order and exhausted budgets',()=>{
 const grid=new Uint8Array(25).fill(1),slope=new Uint8Array(25).fill(1);
 slope[12]=4;
 const expected=findPath(grid,5,10,14,100,slope);
 assert.ok(expected&&!expected.includes(12));
 for(let i=0;i<20;i++){
  assert.equal(findPath(grid,5,10,14,3,slope),null);
  assert.deepEqual(findPath(grid,5,10,14),[11,12,13,14]);
  assert.deepEqual(findPath(grid,5,10,14,100,slope),expected);
 }
});

test('sifting an uneven frontier preserves tied routes and the last allowed expansion',()=>{
 // Two offset fences give equal-cost alternatives. These exact paths and
 // minimum budgets come from the original bounds-checked binary heap.
 const grid=new Uint8Array(49).fill(1),slope=new Uint8Array(49).fill(1);
 for(const id of [9,16,23,25,32,39])grid[id]=0;
 for(const id of [3,4,5,31,38,45])slope[id]=4;
 for(const [start,goal,grades,budget,path] of [
  [21,27,undefined,20,[29,30,31,24,17,18,19,27]],
  [0,48,slope,40,[1,2,3,11,19,26,33,40,48]],
  [0,48,undefined,16,[8,15,22,29,37,45,46,47,48]],
  [24,47,slope,8,[17,18,19,26,33,40,47]],
  [3,45,slope,44,[11,19,26,33,40,47,46,45]],
 ]){
  assert.equal(findPath(grid,7,start,goal,budget-1,grades),null);
  assert.deepEqual(findPath(grid,7,start,goal,budget,grades),path);
 }
});

test('precise travel chains heights on one private body and stops at the first obstruction',()=>{
 const actor=Object.freeze({x:0,y:2,z:0,r:.9,haulage:'cart',team:2});
 for(const blocked of [1,3,4,5]){
  const samples=[],bodies=new Set();
  const g={
   canStep(probe,x,z){
    bodies.add(probe);
    assert.equal(probe.r,.9);assert.equal(probe.haulage,'cart');assert.equal(probe.team,2);
    samples.push([probe.x,probe.y,probe.z,x,z]);
    return samples.length!==blocked;
   },
   travelHeight(x,z){return 2+x+z;}
  };
  assert.equal(preciseSegmentClear(g,actor,1,0),blocked===5);
  assert.deepEqual(samples,Array.from({length:Math.min(blocked,4)},(_,i)=>[i/4,2+i/4,0,(i+1)/4,0]));
  assert.ok(bodies.has(actor)&&bodies.size<=2);
 }
});
