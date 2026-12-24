import test from 'node:test';
import assert from 'node:assert/strict';
import {localDeliveryHall,productiveTowns} from './defense-grow.mjs';

const halls=[{id:1,x:0,z:0},{id:2,x:145,z:0}];
const resident=(id,homeHall,x,extra={})=>({id,homeHall,x,z:0,hp:10,team:0,...extra});

test('a native delivery counts only near the actor’s own hall',()=>{
 assert.equal(localDeliveryHall(halls,resident(7,1,15)),1);
 assert.equal(localDeliveryHall(halls,resident(7,1,140)),undefined,'an assigned daughter resident can still be delivering elsewhere');
 assert.equal(localDeliveryHall(halls,resident(7,2,130)),2);
 assert.equal(localDeliveryHall(halls,resident(7,2,300)),undefined,'an isolated route is outside town work range');
 assert.equal(localDeliveryHall(halls,resident(7,2,130,{hp:0})),undefined);
 assert.equal(localDeliveryHall(halls,resident(7,2,130,{prisoner:true})),undefined);
 assert.equal(localDeliveryHall(halls,resident(7,2,130,{team:1})),undefined);
});

test('an empty hall, old receipts and repeated loads do not inflate active town work',()=>{
 const adults=[resident(7,1,5),resident(8,1,12),resident(9,2,8),resident(10,2,144)];
 const receipts=[
  {hall:1,at:10,actor:8,resource:'wood',amount:4},
  {hall:1,at:81,actor:7,resource:'food',amount:3},
  {hall:1,at:200,actor:7,resource:'food',amount:3},
  {hall:2,at:50,actor:10,resource:'wood',amount:4},
 ];
 const towns=productiveTowns(halls,adults,receipts,260);
 assert.deepEqual(towns.map(h=>[h.id,h.assigned,h.present,h.deliveringResidents]),[[1,2,2,1],[2,2,1,0]]);
 assert.equal(towns[0].lastDelivery,receipts[2]);
 assert.equal(towns[1].lastDelivery,null);
});
