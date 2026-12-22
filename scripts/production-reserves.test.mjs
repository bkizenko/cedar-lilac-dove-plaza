import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {serveBatchOrders,stockForOrder} from '../src/game/batchOrders.ts';
test('a 100 charcoal reserve counts finished and staged goods and survives a review',()=>{
 const {g}=realmFixture(),h=g.makeBld('hearth',0,24,0);g.state.buildings.push(h);
 g.tribe(0).items={charcoal:96};
 g.state.buildingStores={version:1,stores:[{id:h.id,inputs:{charcoal:1},outputs:{charcoal:3}}]};
 const plan={mode:'reserve',amount:100,priority:2};
 const send=plan=>applyEngineCommand(g,{kind:'begin-production',workplaceId:h.id,recipe:'makeCharcoal',plan},{selectedUnitIds:[]});
 assert.ok(send(plan).accepted);
 assert.equal(stockForOrder(g,'makeCharcoal'),100);
 const wood=g.tribe(0).wood;serveBatchOrders(g);
 assert.equal(g.tribe(0).wood,wood);assert.deepEqual(g.state.batchOrders[0].plan,plan);
 g.state.buildingStores.stores[0].outputs.charcoal=1;
 assert.equal(stockForOrder(g,'makeCharcoal'),98);
 assert.ok(send(null).accepted);assert.equal(g.state.batchOrders.length,0);
});
