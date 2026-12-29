import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';import {newWorldArgs,coreStartOptions,defaultStartOptions} from '../src/game/startOptions.ts';
import v8 from 'node:v8';import vm from 'node:vm';v8.setFlagsFromString('--allow-natives-syntax');const same=vm.runInThisContext('(a,b)=>%HaveSameMap(a,b)');
const layouts=l=>{const kinds=[];for(const u of l)if(!kinds.some(k=>same(k,u)))kinds.push(u);return kinds.length;};
test('people and buildings share one layout, or every read of a field is a search (a third of the time of a step)',()=>{
 const g=new Game(4);g.reset(4,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:0})).request);const h=g.campOf(0);
 for(let i=0;i<20;i++){const u=g.spawnUnit(i%3?'worker':'spearman',h.x+i,h.z,0);if(i%2)u.escortId=1;delete u.escortId;}g.state.buildings.push(g.makeBld('hut',h.x+20,h.z,0),g.makeBld('farm',h.x+40,h.z,0),g.makeBld('hearth',h.x,h.z+20,0));
 assert.ok(layouts(g.state.units)<=3,'units '+layouts(g.state.units));assert.ok(layouts(g.state.buildings)<=2,'buildings');
 const save=encodeGame(g);assert.ok(save.state.units.every(u=>Object.values(u).every(v=>v!==undefined)),'a save has no empty fields');
 const back=decodeGame(JSON.parse(JSON.stringify(save)));assert.ok(layouts(back.state.units)<=3,'opened '+layouts(back.state.units));assert.ok(layouts(back.state.buildings)<=2);
 assert.deepEqual(JSON.parse(JSON.stringify(encodeGame(back).state.units)),JSON.parse(JSON.stringify(save.state.units)));
});
