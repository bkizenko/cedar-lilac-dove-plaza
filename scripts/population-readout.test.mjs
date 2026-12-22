import test from 'node:test';
import assert from 'node:assert/strict';
import {populationReadout} from '../src/ui/hearth/populationReadout.ts';
test('132 villagers have 201 beds but all ten halls have reached their local limits',()=>{
 const rows=[48,10,8,8,13,8,11,8,8,10].map((residents,i)=>({residents,capacity:i===0?48:i===4?13:8,housing:i===0?124:i===4?13:8}));
 const r=populationReadout(132,201,rows);
 assert.equal(r.value,'132/125');assert.equal(r.fill,1);assert.equal(r.full,true);
 assert.match(r.tip,/201 beds/);assert.match(r.tip,/Every hall is full/);assert.match(r.tip,/Village → Work → Expansion/);
});
test('a crowded capital cannot hide available room in a second town',()=>{
 const r=populationReadout(17,22,[{residents:10,housing:14,capacity:8},{residents:7,housing:8,capacity:8}]);
 assert.equal(r.full,false);assert.match(r.tip,/1 place open/);
});
test('no hall keeps the original bed count',()=>{
 const r=populationReadout(6,12);assert.equal(r.value,'6/12');assert.equal(r.fill,.5);assert.equal(r.full,false);
 assert.doesNotMatch(r.tip,/Expansion/);
});
