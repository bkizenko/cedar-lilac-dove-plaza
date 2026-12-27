import {test} from 'node:test';import assert from 'node:assert/strict';import {town} from './helpers/future.mjs';import {orderEquipment} from '../src/game/equipmentOrders.ts';
test('spears set to keep going are made one after another until they are stopped',()=>{
 const {g,hall}=town(0,0,16);g.started=true;const t=g.tribe(0);t.wood=400;t.stone=400;const at=t.spears;
 assert.equal(orderEquipment(g,hall.id,'spear',false,true).accepted,true);
 let made=0;for(let i=0;i<6000&&made<3;i++){t.wood=Math.max(t.wood,200);t.stone=Math.max(t.stone,200);g.state.paused=false;g.step(.05);made=Math.max(made,t.spears-at+g.state.units.filter(u=>u.team===0&&u.type==='spearman').length);}
 assert.ok(made>=3,`made ${made}: ${JSON.stringify(g.state.equipmentOrders)}`);assert.ok(g.state.equipmentOrders.some(o=>o.repeat));
 assert.equal(orderEquipment(g,hall.id,'spear',false,false).accepted,true);assert.equal(g.state.equipmentOrders.length,0);
});
