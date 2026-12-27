import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';const {rivalSiteClearance}=await import('../src/game/rivalConstruction.ts');const {intoLakes}=await import('../src/scene/depthWater.ts');
test('a tree in the middle of a great plot, left alone by the axe, is burnt out from the edge',()=>{
 const {g}=town(1,0),h=g.state.buildings.find(b=>b.team===1&&b.type==='townhall'),u=g.state.units.find(u=>u.team===1&&u.type==='worker'&&u.hp>0);h.build=.1;const tree={id:g.id(),kind:'tree',x:h.x+.5,z:h.z,y:4,amount:6,maxAmt:40,regenT:0,scale:1,rich:1};g.state.trees.push(tree);
 g.interruptMission(u);u.carry=0;u.carryType=null;u.itemCargo={};u.x=h.x;u.z=h.z+h.d/2+2;u.blockedTask=tree.id;u.retryWorkAt=g.state.time+1e6;const wood=g.tribe(1).wood;
 for(let i=0;i<600&&tree.amount>0;i++){assert.equal(rivalSiteClearance(g,u,h),true);g.state.time+=.1;}assert.equal(tree.amount,0);assert.equal(g.tribe(1).wood,wood);
});
test('a river that ends at a lake runs on into it, and one that ends on land does not',()=>{const lake={kind:'lake',id:'l',x:0,z:0,rx:10,rz:10,surfaceY:2};const p=[{x:40,z:0,y:2},{x:11,z:0,y:2}];assert.equal(intoLakes(p,6,[lake]).length,3);assert.equal(intoLakes([{x:80,z:0,y:2},{x:40,z:0,y:2}],6,[lake]).length,2);});
