import test from 'node:test';
import assert from 'node:assert/strict';
import {settlementEconomy,localFoodBalance,reconcileResidence,recordLocalFood,cleanHallFoodFlow} from '../src/game/settlements/economy.ts';
import {foodDemandForResidents} from '../src/game/settlement.ts';
import {receiveFood} from '../src/game/pantry.ts';
import {receiveCarriedFood} from '../src/game/tradeFood.ts';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';

test('home identity and local food flow preserve physical pooled resources and survive reload',()=>{
 const g=new Game();g.reset(11,14,{size:1040,layout:'pangaea'});g.enterIsland();
 g.world.heights.fill(4);g.vision.fill(2);
 Object.assign(g.state,{units:[],buildings:[],time:60,weather:'clear'});
 const a=g.makeBld('townhall',0,0,0),b=g.makeBld('townhall',120,0,0);
 g.state.buildings.push(a,b);
 const first=g.spawnUnit('worker',5,0,0),second=g.spawnUnit('worker',125,0,0),other=g.spawnUnit('worker',10,0,0);
 first.homeHall=undefined;second.homeHall=999999;other.homeHall=b.id;
 reconcileResidence(g);assert.equal(first.homeHall,a.id);assert.equal(second.homeHall,b.id);assert.equal(other.homeHall,b.id,'existing valid home stays fixed while away');
 const start=g.tribe(0).food;
 first.carryType='food';first.carry=10;first.carryFood='berries';receiveCarriedFood(g,0,first);first.carry=0;first.carryType=null;first.carryFood=undefined;
 receiveFood(g,0,40,'grain','receipt',b);receiveFood(g,0,10,'bread','production',b);
 assert.equal(g.tribe(0).food,start+60);
 g.state.time=240;
 const left=settlementEconomy(g,a.id),right=settlementEconomy(g,b.id);
 assert.equal(left.residents,1);assert.equal(right.residents,2);
 assert.ok(left.hasFoodHistory);assert.ok(right.hasFoodHistory);
 assert.ok(Math.abs(left.localFood*3-10)<1e-8);
 assert.ok(Math.abs(right.localFood*3-13)<1e-8,'raw grain is not ready nourishment');
 assert.equal(left.localStock,false);assert.equal(left.communal.food,right.communal.food);
 assert.ok(Math.abs(left.demandPerMinute+right.demandPerMinute-foodDemandForResidents(g,g.state.units,0,0)*60)<1e-8);
 const restored=decodeGame(encodeGame(g));const again=settlementEconomy(restored,b.id);
 assert.equal(again.residents,2);assert.equal(again.localFood,right.localFood);
 a.hp=0;reconcileResidence(g);assert.equal(first.homeHall,b.id,'lost home moves to a standing hall');
});

test('history is bounded and validates independently of main inventory',()=>{
 const row={team:0,observedAt:0,buckets:[...Array.from({length:20},(_,minute)=>({minute,nourishment:8})),{minute:19,nourishment:4},{minute:20,nourishment:NaN}]};
 const cleaned=cleanHallFoodFlow(row,0,1200);assert.equal(cleaned.buckets.length,5);
 assert.equal(cleanHallFoodFlow(row,1,1200),undefined);
});
