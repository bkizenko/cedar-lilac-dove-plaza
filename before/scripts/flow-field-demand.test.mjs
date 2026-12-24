import test from 'node:test';
import assert from 'node:assert/strict';
import {FLOW_FIELD_RULES,flowFieldStats,flowPath,resetFlowFields,setFlowFieldsEnabled} from '../src/game/flowFields.ts';

const hot=FLOW_FIELD_RULES.hotRequests;
function fixture(){
 const owner={},width=32,grid=new Uint8Array(width*width).fill(1);
 setFlowFieldsEnabled(owner,true);
 const request=(id,start=33,goal=440,revision=1,map=grid)=>flowPath(owner,map,width,start,goal,revision,undefined,id);
 return {owner,grid,request};
}

test('one traveller retrying from changing positions cannot trigger a shared search',()=>{
 const {owner,request}=fixture();
 for(let i=0;i<hot*4;i++)assert.equal(request(0,33+i),null);
 for(let id=1;id<hot-1;id++){
  assert.equal(request(id),null);
  assert.equal(request(0),null);
 }
 assert.equal(flowFieldStats(owner).built,0);
 const first=request(hot-1);
 assert.equal(first.at(-1),440);
 assert.deepEqual(request(0),first);
 assert.equal(flowFieldStats(owner).built,1);
 assert.equal(flowFieldStats(owner).hits,2);
});

test('shared destinations count distinct actors per owner, grid, cell and revision',()=>{
 const {owner,grid,request}=fixture(),copy=grid.slice(),other=fixture();
 for(let id=1;id<hot;id++)assert.equal(request(id),null);
 assert.equal(other.request(hot),null);
 assert.equal(request(hot,33,440,1,copy),null);
 assert.equal(request(hot,33,441),null);
 assert.equal(request(hot).at(-1),440);
 assert.equal(request(hot,33,440,2),null);
 for(let id=1;id<hot-1;id++)assert.equal(request(id,33,440,2),null);
 assert.equal(request(hot-1,33,440,2).at(-1),440);
 resetFlowFields(owner);
 assert.equal(request(hot-1,33,440,2),null);
 assert.equal(flowFieldStats(owner).built,0);
});

test('an evicted busy goal stays eligible without retaining a growing list of travellers',()=>{
 const {owner,request}=fixture();
 for(let goal=440;goal<=440+FLOW_FIELD_RULES.maxFields;goal++){
  for(let id=1;id<=hot;id++)request(id,33,goal);
 }
 assert.equal(flowFieldStats(owner).evicted,1);
 assert.equal(request(1).at(-1),440);
 assert.equal(flowFieldStats(owner).reused,1);
});
