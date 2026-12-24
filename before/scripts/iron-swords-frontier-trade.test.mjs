import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
import {PRODUCTION_RECIPES,productionIssue,beginProduction} from '../src/game/production.ts';
import {armFromStock,returnArmedWeapon,weaponStockTotal} from '../src/game/armingCall.ts';
import {materialBladeDamage} from '../src/game/weaponGrades.ts';
import {frontierArrivalAI,RAIDER_CLANS} from '../src/game/frontierRaids.ts';
import {peacefulTraderFor} from '../src/game/traderInteraction.ts';

function fixture(){
 const g=new Game();g.reset(42,10,{size:1040,layout:'continents'});g.enterIsland();
 g.world.heights.fill(4);g.world.rivers=[];g.world.waterBodies=[];g.world.waterHeights=undefined;
 g.state.units=[];g.state.buildings=[];g.state.time=1000;
 const hall=g.makeBld('townhall',20,20,0),forge=g.makeBld('forge',40,20,0);
 for(const b of [hall,forge]){b.build=1;g.state.buildings.push(b);}
 const worker=g.spawnUnit('worker',46,22,0);g.rebuildWalk();
 return {g,hall,forge,worker};
}
test('iron swords use actual usable iron once and are stronger, physical stock',()=>{
 const {g,forge,worker}=fixture(), t=g.tribe(0);
 Object.assign(t,{age:1,iron:20,wood:20,items:{charcoal:5}});
 const recipe=PRODUCTION_RECIPES.forgeIronSwords;
 assert.equal(recipe.inputs.ironMetal,6);assert.equal(recipe.outputs.ironBlade,2);
 assert.equal(productionIssue(g,'forgeIronSwords',forge.id),'Requires Iron Age'); t.age=2;
 assert.equal(productionIssue(g,'forgeIronSwords',forge.id,worker.id),null);
 assert.ok(beginProduction(g,'forgeIronSwords',forge.id,worker.id));assert.equal(t.iron,14);
 t.items.ironBlade=2;t.blades=0;t.bows=0;t.spears=0;
 const adult=g.spawnUnit('worker',20,28,0);
 assert.equal(weaponStockTotal(g,0),2);
 assert.ok(armFromStock(g,adult));assert.equal(adult.type,'swordsman');assert.equal(adult.bladeMaterial,'ironBlade');assert.equal(t.items.ironBlade,1);
 assert.equal(adult.dmg,materialBladeDamage(2,'ironBlade'));
 assert.ok(adult.dmg>materialBladeDamage(2,'bronzeBlade'));
 validateGameSave(gameSnapshot(g));
 returnArmedWeapon(g,adult);assert.equal(t.items.ironBlade,2);assert.equal(t.blades,0);assert.equal(adult.bladeMaterial,undefined);
});
test('trade visitors exchange at the hall without an attack and leave when food is scarce',()=>{
 const {g,hall}=fixture(), t=g.tribe(0);
 const clan=RAIDER_CLANS.findIndex(p=>p.style==='trade');
 const u=g.spawnUnit('worker',20,27,3);u.frontierArrival={origin:{x:-100,z:20},landing:{x:-80,z:20},sea:false,phase:'raid',clan};u.seaRaid={x:-80,z:20,goalX:hall.x,goalZ:hall.z,phase:'raid',thinkAt:0,departAt:4000};u.carry=4;u.carryType='wood';
 const p=g.interactionSpot(u,hall);assert.ok(p);u.x=p.x;u.z=p.z;assert.equal(g.buildingWorkReached(u,hall),true);
 assert.equal(peacefulTraderFor(g,u,0),true);
 t.food=600;t.foodLots=undefined;const old=t.wood;
 assert.ok(frontierArrivalAI(g,u,0));assert.equal(u.seaRaid.phase,'retreat');assert.equal(t.food,596);assert.equal(t.wood,old+4);assert.equal(u.carryType,'food');assert.equal(u.carry,4);assert.equal(u.target,null);
 validateGameSave(gameSnapshot(g));
 u.seaRaid.phase='raid';u.carryType='wood';u.carry=4;delete u.carryFoodLots;delete u.carryFood;t.food=2;t.foodLots=undefined;
 assert.ok(frontierArrivalAI(g,u,0));assert.equal(u.seaRaid.phase,'retreat');assert.equal(t.food,2);assert.equal(t.wood,old+4);
});
