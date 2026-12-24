import test from 'node:test';
import assert from 'node:assert/strict';
import {catchFish} from '../src/game/wildForage.ts';
import {frontierTarget} from '../src/game/explorationParties.ts';
const sea={state:{fish:[]},height:()=>-2,waterAt:()=>0,withinWorld:()=>true};
test('ocean crews catch food outside surveyed fishing grounds, but never from exhausted surveyed grounds',()=>{
 assert.ok(catchFish(sea,{x:0,z:0},10,3,0.1)>0);
 const fish={...sea,state:{fish:[{x:0,z:0,amount:0,maxAmt:10}]}};
 assert.equal(catchFish(fish,{x:0,z:0},10,3,0.1),0);
 fish.state.fish[0].amount=2;assert.equal(catchFish(fish,{x:0,z:0},10,3,0.1),2);assert.equal(fish.state.fish[0].amount,0);
});
test('local frontier search cost is bounded by radius, independent of map size',()=>{
 let checks=0;const m={n:2000,size:20000,seen:()=>{checks++;return false;},terrain:()=> 'land'};
 assert.ok(frontierTarget(m,{x:0,z:0},'land',0,[],180));assert.ok(checks<10000);
});
