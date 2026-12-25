import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {receiveFood,consumeAndSpoilFood} from '../src/game/pantry.ts';
import {recordSimulationEvent,supplyAccounting,validSimulationEvents,SIMULATION_EVENT_RULES} from '../src/game/simulationEvents.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
test('actual receipt, consumption and spoilage balance food stock with independent bounded events',()=>{
 const g=new Game();g.reset(42,9);const start=g.tribe(0).food;g.state.simulationEvents=undefined;
 receiveFood(g,0,30,'berries');consumeAndSpoilFood(g,0,.5,10);const a=supplyAccounting(g);
 assert.equal(a.foodReceived,30);assert.ok(a.foodSpoiled>0);assert.equal(a.foodConsumed,5);assert.ok(Math.abs(start+a.foodReceived-a.foodConsumed-a.foodSpoiled-g.tribe(0).food)<1e-9);
 for(let i=0;i<300;i++)recordSimulationEvent(g,'cargo_delivered',0,'wood',2,1);
 assert.equal(g.state.simulationEvents.recent.length,SIMULATION_EVENT_RULES.recentLimit);assert.equal(supplyAccounting(g).cargoDelivered.wood,600);assert.equal(validSimulationEvents(g.state.simulationEvents),true);
 const restored=decodeGame(encodeGame(g));assert.deepEqual(supplyAccounting(restored),supplyAccounting(g));
 const corrupt=encodeGame(g);corrupt.state.simulationEvents.recent[0].amount=-1;assert.throws(()=>decodeGame(corrupt));
});
test('physical camp unloading records cargo once, including after recall and reload',()=>{
 const g=new Game();g.reset(42,10);g.enterIsland();const u=g.state.units.find(u=>u.team===0&&u.type==='worker'),c=g.campOf(0);Object.assign(u,{x:c.x,z:c.z,y:g.height(c.x,c.z),carry:7,carryType:'wood',order:'return'});
 g.workerAI(u,.1);g.workerAI(u,.1);assert.equal(supplyAccounting(g).cargoDelivered.wood,7);
 const r=decodeGame(encodeGame(g));const v=r.state.units.find(p=>p.id===u.id);Object.assign(v,{x:c.x,z:c.z,carry:3,carryType:'stone',recalled:true});r.workerAI(v,.1);assert.equal(supplyAccounting(r).cargoDelivered.stone,3);assert.equal(supplyAccounting(r).cargoDelivered.wood,7);
 const events=r.state.simulationEvents.recent.filter(e=>e.kind==='cargo_delivered'&&e.actorId===u.id);
 assert.equal(events.length,2);
 assert.ok(events.every(e=>e.storeId===undefined),'a camp is not a building');
});

test('ordinary return credits the warehouse and recall waits for arrival at the home hall',()=>{
 const g=new Game();g.reset(42,2);g.enterIsland();
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];
 const hall=g.makeBld('townhall',-30,40,0),store=g.makeBld('warehouse',30,40,0);
 g.state.buildings=[hall,store];g.state.units=[];g.rebuildWalk();
 const u=g.spawnUnit('worker',38,40,0);
 u.homeHall=hall.id;u.jobLock=true;
 const spot=g.interactionSpot(u,store);assert.ok(spot);
 const start=g.tribe(0).wood;
 const receipts=game=>game.state.simulationEvents.recent.filter(e=>e.kind==='cargo_delivered'&&e.actorId===u.id);
 for(const recalled of [false,true]){
  Object.assign(u,{x:spot.x,z:spot.z,y:4,order:'return',carry:7,carryType:'wood',recalled});
  g.workerAI(u,.1);
  if(recalled){
   assert.equal(u.carry,7);
   assert.equal(receipts(g).length,1);
   for(let i=0;i<400&&u.carry>0;i++){g.state.time+=.1;g.workerAI(u,.1);}
   assert.ok(g.buildingWorkReached(u,hall));
  }
  assert.equal(u.carry,0);
 }
 assert.equal(g.tribe(0).wood,start+14);
 assert.deepEqual(receipts(g).map(e=>[e.storeId,e.amount]),[[store.id,7],[hall.id,7]]);
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 const restored=decodeGame(structuredClone(raw));
 assert.deepEqual(receipts(restored),receipts(g));
 const log=raw.state.simulationEvents;
 const event=log.recent.find(e=>e.actorId===u.id&&e.kind==='cargo_delivered');
 for(const bad of [0,-2,1.1,'1',null,Number.MAX_SAFE_INTEGER+1]){
  event.storeId=bad;assert.equal(validSimulationEvents(log),false);
 }
 event.storeId=store.id;
 event.kind='food_received';assert.equal(validSimulationEvents(log),false);
 event.kind='cargo_delivered';delete event.actorId;assert.equal(validSimulationEvents(log),false);
 event.actorId=u.id;
 for(const e of log.recent)delete e.storeId;
 const legacy=decodeGame(raw);
 assert.equal(receipts(legacy).length,2);
 assert.ok(receipts(legacy).every(e=>e.storeId===undefined));
 assert.deepEqual(supplyAccounting(legacy),supplyAccounting(restored));
});

test('food handed over across a town boundary counts at the receiving store only',()=>{
 const g=new Game();g.reset(42,2);g.enterIsland();
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];
 const left=g.makeBld('townhall',-70,40,0),right=g.makeBld('townhall',70,40,0);
 const store=g.makeBld('warehouse',1,40,0);
 g.state.buildings=[left,right,store];g.state.units=[];g.rebuildWalk();
 const u=g.spawnUnit('worker',-8,40,0),p=g.interactionSpot(u,store);
 assert.ok(p&&p.x<0,'the door is nearer the left hall');
 Object.assign(u,{x:p.x,z:p.z,y:4,homeHall:left.id,order:'return',carry:10,carryType:'food',carryFood:'berries'});
 const start=g.tribe(0).food;
 g.workerAI(u,.1);
 assert.equal(u.carry,0);assert.equal(g.tribe(0).food,start+10);
 const event=g.state.simulationEvents.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===u.id);
 assert.equal(event.storeId,store.id);
 const totals=[left,right].map(b=>b.localFoodFlow?.buckets.reduce((n,x)=>n+x.nourishment,0)??0);
 console.log(JSON.stringify({carrierX:p.x,storeX:store.x,receipt:event,nourishmentByHall:totals}));
 assert.deepEqual(totals,[0,10]);
});

test('raw hunted meat records one physical depot receipt and no edible food receipt for either society',()=>{
 for(const team of [0,1]){
  const g=new Game();
  g.reset(42,2);
  g.enterIsland();
  g.tribe(team).alive=true;
  g.state.units=[];
  const store=g.makeBld('warehouse',30,40,team);
  g.state.buildings=[store];
  g.world.heights.fill(4);
  g.world.rivers=[];
  g.world.features=[];
  g.rebuildWalk();
  const u=g.spawnUnit('worker',60,40,team);
  Object.assign(u,{order:'return',job:'food',jobLock:true,carry:7,carryType:'food',carryFood:'meat',rawHuntMeat:true});
  const receipts=world=>world.state.simulationEvents?.recent.filter(e=>e.kind==='cargo_delivered'&&e.actorId===u.id)??[];
  g.workerAI(u,.1);
  assert.equal(u.carry,7);
  assert.deepEqual(receipts(g),[]);
  const spot=g.interactionSpot(u,store);
  assert.ok(spot);
  Object.assign(u,{x:spot.x,z:spot.z,y:4});
  const stock=g.tribe(team);
  const initialReady=stock.food;
  const initialRaw=stock.items?.rawMeat??0;
  const fullStock=stock.items??={};
  // Mixed cargo with a manufactured item cannot use the outdoor harvest pile.
  fullStock.pottery=100000;
  u.itemCargo={pottery:1};
  g.workerAI(u,.1);
  assert.equal(u.carry,7);
  assert.deepEqual(u.itemCargo,{pottery:1});
  assert.deepEqual(receipts(g),[]);
  delete fullStock.pottery;

  g.workerAI(u,.1);
  assert.equal(u.carry,0);
  assert.equal(stock.items.rawMeat,initialRaw+7);
  assert.equal(stock.items.pottery,1);
  assert.equal(stock.food,initialReady);
  assert.equal(supplyAccounting(g,team).foodReceived,0);
  assert.deepEqual(receipts(g).map(e=>[e.team,e.resource,e.storeId,e.amount]),[[team,'food',store.id,7]]);
  const continued=decodeGame(encodeGame(g));
  continued.workerAI(continued.state.units.find(a=>a.id===u.id),.1);
  assert.deepEqual(receipts(continued),receipts(g));
  assert.equal(continued.tribe(team).items.rawMeat,initialRaw+7);
 }
});
