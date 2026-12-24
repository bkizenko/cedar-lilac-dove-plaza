import test from 'node:test';
import assert from 'node:assert/strict';
import {beginSharedRoutes,findPath,findSharedPath} from '../src/game/navigation.ts';

test('open ground uses the same steps and budget as an equivalent grid with mixed walk flags',()=>{
 const width=11,n=width*width,owner={};
 beginSharedRoutes(owner);
 const slope=Uint8Array.from({length:n},(_,i)=>1+((i*31+i%5)%4));
 const starts=[0,5,10,50,60,110,115,120];
 for(const blocked of [-1,60,48,49,50,59,61,70,71,72]){
  const plain=new Uint8Array(n).fill(1);
  if(blocked>=0)plain[blocked]=0;
  // Every interior cell has neighbours in both columns. Adjacent columns
  // share no walk bit, so this always exercises the individual gates.
  const mixed=plain.map((v,i)=>v?(i%width%2?2:4):0);
  for(const costs of [undefined,slope])for(const start of starts)for(const goal of starts){
   for(const budget of [1,4,13,30,200]){
    const expected=findPath(mixed,width,start,goal,budget,costs);
    assert.deepEqual(findPath(plain,width,start,goal,budget,costs),expected);
    assert.deepEqual(findSharedPath(owner,blocked+1,plain,width,start,goal,budget,costs),expected);
   }
  }
 }
});

test('blocked sides prevent cutting either corner and rows never wrap',()=>{
 for(const [width,n] of [[1,7],[7,7],[3,9],[7,21]]){
  const grid=new Uint8Array(n).fill(255);
  assert.deepEqual(findPath(grid,width,width-1,0),Array.from({length:width-1},(_,i)=>width-2-i));
 }
 const grid=new Uint8Array(25).fill(1);
 assert.deepEqual(findPath(grid,5,12,6,2),[6]);
 for(const side of [7,11]){
  grid[side]=0;
  assert.equal(findPath(grid,5,12,6,2),null);
  assert.deepEqual(findPath(grid,5,12,6),[side===7?11:7,6]);
  grid[side]=1;
 }
});
