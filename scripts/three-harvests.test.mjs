import test from 'node:test';
import assert from 'node:assert/strict';
import {flatWorld} from './settlements-runtime-fixture.mjs';
import {plotCrop,vineyardIssue,tickVineyards,pickVineyard} from '../src/game/vineyards.ts';
import {pressRegional,consumeRegional,pressingOutlook,tickRegionalPressing} from '../src/game/regionalGoods.ts';
import {tradeNeed,tradeSurplus} from '../src/game/tradeNeeds.ts';
import {receiveCarriedFood} from '../src/game/tradeFood.ts';
import {playerTradeModel} from '../src/game/playerTrade.ts';
import {foodInventory} from '../src/game/pantry.ts';
import {yearSecondsOf} from '../src/game/calendarPacing.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';

// An independently replayable game fixture with controlled ecological bands, no random search for a lucky starting site.
test('three settlements, one climate calendar: wet banks import, dry slopes press oil, temperate woods export wine',()=>{
 const g=flatWorld(123457);
 const columns=[.94,.30,.72],grid=new Float32Array([...columns,...columns,...columns]);
 g.world.ecology={width:3,size:600,kinds:new Uint8Array([4,5,1,4,5,1,4,5,1]),moisture:grid,
  temperatureOffsetCelsius:new Float32Array(9),soil:new Float32Array(9),freshwaterDistanceMeters:new Float32Array(9)};
 const sites=[-200,0,200].map(x=>({x,z:0}));
 g.state.campSites=[];
 for(const [team,spot] of sites.entries()){
  const hall=g.makeBld('townhall',spot.x,0,team);g.state.buildings.push(hall);
  for(let n=0;n<5;n++)g.spawnUnit('worker',spot.x+n,10,team).homeHall=hall.id;
  Object.assign(g.tribe(team),{age:1,food:128,foodLots:{berries:24,fish:104},items:{pottery:4}});
 }
 assert.deepEqual(sites.map((p,i)=>plotCrop(g,i,p)),[null,'oil','wine']);
 assert.match(vineyardIssue(g,0,sites[0]),/damp/);
 assert.equal(vineyardIssue(g,0,sites[1]),null);
 assert.ok(playerTradeModel(g,1).presses.every(p=>p.importOnly));
 assert.equal(pressRegional(g,0,'wine').accepted,false);
 for(let i=0;i<3;i++){g.state.time=300*i;tickRegionalPressing(g);}
 for(const [team,k] of [[1,'oliveOil'],[2,'wine']]){
  assert.equal(g.tribe(team).items[k],6);
  assert.equal(g.tribe(team).items.pottery,1);
  assert.equal(foodInventory(g.tribe(team)).berries,6);
  assert.equal(foodInventory(g.tribe(team)).fish,104);
  assert.equal(tradeSurplus(g,team,k),4);
  assert.equal(tradeNeed(g,0,k),2);
 }
 const plot=g.makeBld('vineyard',200,20,0);g.state.buildings.push(plot);
 tickVineyards(g);assert.equal(plot.vine.crop,'wine');
 g.state.time=1.5*yearSecondsOf(g.state);tickVineyards(g);
 assert.ok(plot.vine.grapes>0);
 const picker=g.state.units.find(u=>u.team===0);picker.x=plot.x;picker.z=plot.z;
 Object.assign(g.tribe(0),{food:104,foodLots:{fish:104}});
 assert.equal(pressRegional(g,0,'wine').accepted,false,'fish cannot substitute for fruit');
 const picked=pickVineyard(g,picker,plot);assert.ok(picked>=6);
 assert.equal(pressRegional(g,0,'wine').accepted,false,'carried fruit is not home');
 receiveCarriedFood(g,0,picker);picker.carry=0;picker.carryType=null;delete picker.carryFood;
 assert.ok(pressRegional(g,0,'wine').accepted);
 assert.equal(foodInventory(g.tribe(0)).berries,picked-6);
 assert.equal(foodInventory(g.tribe(0)).fish,104);
 assert.equal(tradeNeed(g,0,'wine'),0);
 assert.ok(consumeRegional(g,0,'wine',1).accepted);
 assert.equal(pressingOutlook(g,0,'wine').importOnly,false);
 const copy=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 assert.equal(copy.tribe(0).items.wine,1);
 assert.equal(copy.tribe(1).items.oliveOil,6);
 assert.equal(copy.tribe(2).items.wine,6);
});
