import test from 'node:test';
import assert from 'node:assert/strict';
const {foodStoredBreakdown}=await import('../src/ui/hearth/storageFill.ts');
const {storageFillers}=await import('../src/ui/storageFillers.ts');
test('20 ready food with a full meter is explained by raw grain and fish',()=>{
 const b=foodStoredBreakdown({provisions:20,grain:150,fish:30},140);
 assert.equal(b.ready,20);assert.equal(b.raw,180);assert.equal(b.stored,200);assert.equal(b.over,true);
 assert.match(b.text,/20 ready to eat plus 180 raw grain and fish/);
});
test('no raw stock gives a plain ready-only line',()=>{
 const b=foodStoredBreakdown({provisions:20},140);assert.equal(b.over,false);assert.match(b.text,/Pantry 20 of 140: 20 ready to eat\./);
});
test('fillers rank bins by share of capacity and skip straw and chaff',()=>{
 const t=storageFillers({materialCapacityLiters:1000,materialParkedLiters:0,materialReservedLiters:100,seedReserve:{packedLiters:0},materials:[
  {kind:'grainSheaves',name:'Cereal sheaves',packedLiters:400},{kind:'straw',name:'Straw',packedLiters:900},{kind:'rawHide',name:'Raw hides',packedLiters:120}]});
 assert.equal(t,'Cereal sheaves 40% · Raw hides 12% · Reserved outputs 10%');
});
