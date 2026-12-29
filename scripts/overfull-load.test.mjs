import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,openGame,decodeGame} from '../src/game/persistence.ts';
test('one person with more sheaves than bare arms hold does not cost the village its work in hand',()=>{
 const g=new Game();g.reset(345,2);g.enterIsland();const u=g.state.units.find(u=>u.team===0&&u.type==='worker');delete u.haulage;delete u.packFrame;delete u.basket;u.itemCargo={grainSheaves:54};const t=g.tribe(0);t.items={...(t.items??{}),grainSheaves:3};
 g.state.production??={version:1,projects:[],metrics:{consumed:{},produced:{},spoiled:{},lost:{},logsUsed:0,waterUsedLiters:0,completed:7,interrupted:0}};g.state.production.metrics.completed=7;
 const o=(openGame??decodeGame)(JSON.parse(JSON.stringify(encodeGame(g)))),h=o.game??o,v=h.state.units.find(o=>o.id===u.id);
 assert.equal(h.state.production?.metrics.completed,7,'the work is still there');assert.equal(v.itemCargo.grainSheaves,40);assert.equal(h.tribe(0).items.grainSheaves,17,'and no sheaf is lost');
});
test('empty hands with a list of food in them, or a list that does not add up, cost nobody the save',()=>{
 const g=new Game();g.reset(345,2);g.enterIsland();const [a,b]=g.state.units.filter(u=>u.hp>0);a.carry=0;a.carryType=null;a.carryFood='smokedFish';a.carryFoodLots={smokedFish:6};b.carry=4;b.carryType='food';b.carryFood='berries';b.carryFoodLots={berries:8};
 const s=JSON.parse(JSON.stringify(encodeGame(g))),h=decodeGame(JSON.parse(JSON.stringify(s)));const A=h.state.units.find(u=>u.id===a.id),B=h.state.units.find(u=>u.id===b.id);assert.equal(A.carryFoodLots,undefined);assert.equal(A.carry,0);assert.deepEqual(B.carryFoodLots,{berries:4});
 const old=JSON.parse(JSON.stringify(s)),r=old.state.units.find(u=>u.id===a.id);r.carryFoodLots={smokedFish:6};r.carryFood='smokedFish';assert.doesNotThrow(()=>decodeGame(old),'an old file that has it opens');
});
import {followBuildings} from '../src/game/movedBuilding.ts';
test('a store that is enlarged keeps the armour that lies in it, also in a save written before',()=>{
 const g=new Game();g.reset(345,2);g.enterIsland();const b=g.makeBld('warehouse',30,30,0);b.build=1;g.state.buildings.push(b);const arm=()=>({version:1,assets:[{id:g.id(),team:0,kind:'hideCuirass',condition:1,projectId:g.id(),createdAt:0,holder:{kind:'cache',x:30,z:30,buildingId:b.id}}],metrics:{crafted:1,damagePrevented:0}});
 g.state.armor=arm();const raw=JSON.parse(JSON.stringify(encodeGame(g)));raw.state.buildings.find(q=>q.id===b.id).x=27;const h=decodeGame(raw);assert.equal(h.state.armor.assets.length,1);assert.equal(h.state.armor.assets[0].holder.x,27);
 b.x=33;followBuildings(g.state,b.id);assert.equal(g.state.armor.assets[0].holder.x,33);
});
