import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {wardrobeTarget} from '../src/game/wardrobeTarget.ts';
import {tickAutoClothing} from '../src/game/autoClothing.ts';
import {initializeStartingClothes} from '../src/game/clothingGuide.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {atSupplyDrop} from '../src/game/campAnchor.ts';

const order=(g,enabled=true)=>applyEngineCommand(g,{kind:'outfit-village',enabled,standing:true});
function start(){
 const g=new Game();g.reset(345,2);g.enterIsland();g.setAutoWork(false);
 return g;
}
function village(){
 const g=start();g.world.heights.fill(4);g.world.ecology=undefined;g.vision.fill(2);
 g.state.units=[];g.state.buildings=[];g.state.trees=[];g.state.wildlife=[];
 const store=g.makeBld('warehouse',0,30,0),tailor=g.makeBld('tailor',0,10,0);
 g.state.buildings.push(store,tailor);g.rebuildWalk();
 const t=g.tribe(0);Object.assign(t,{food:500,wood:100,foodLots:{provisions:500},items:{}});
 function resident(){
  const u=g.spawnUnit('worker',0,24,0),p=g.interactionSpot(u,store);
  Object.assign(u,{x:p.x,z:p.z,y:4,ageT:40_000,order:'idle',selected:false,jobLock:false,garment:{item:'skinClothes',condition:.71}});
  return u;
 }
 let degrees=16;
 g.clockState=()=>({weather:degrees+'°C'});
 function review(celsius){degrees=celsius;g.state.time+=6;return tickAutoClothing(g);}
 return {g,t,resident,review};
}

test('new settlers bring exactly one tunic each. Saved stock and standing orders reload without new grants',()=>{
 const g=start(),t=g.tribe(0),before=wardrobeTarget(g);
 assert.ok(before.total>0);assert.equal(before.warm,before.total);assert.equal(before.readyLight,before.total);
 initializeStartingClothes(g);assert.deepEqual(wardrobeTarget(g),before);
 assert.equal(isEngineDispatchCommand({kind:'outfit-village',enabled:true,standing:1}),false);
 assert.equal(order(g).accepted,true);assert.equal(g.state.autoWorkEnabled,false);
 delete t.items.lightClothes;
 const save=encodeGame(g),back=decodeGame(save);
 assert.equal(back.state.keepWardrobe,true);assert.equal(back.tribe(0).items?.lightClothes??0,0);
 assert.equal(order(back,false).accepted,true);assert.equal(back.state.keepWardrobe,undefined);
 assert.throws(()=>decodeGame({...save,state:{...save.state,keepWardrobe:7}}));
});

test('standing target survives full coverage and uses four fibre for a real shortfall with Auto off',()=>{
 const {g,t,resident,review}=village(),u=resident();t.items={plantFibre:8,lightClothes:1,skinClothes:1};
 assert.ok(order(g).accepted);review(16);
 assert.equal(g.state.keepWardrobe,true);assert.equal(t.items.plantFibre,8);
 resident();review(16);
 assert.equal(t.items.plantFibre,4);assert.equal(g.state.production.projects.filter(p=>p.recipe==='sewFibreClothes').length,1);
 review(16);assert.equal(t.items.plantFibre,4);assert.equal(g.state.autoWorkEnabled,false);
 assert.ok(order(g,false).accepted);assert.equal(g.state.keepWardrobe,undefined);assert.equal(t.items.plantFibre,4);
 assert.equal(u.garment.item,'skinClothes');
});

test('return to a store before taking light stock, swap back in frost, and honour player choice through the same weather',()=>{
 const {g,t,resident,review}=village(),u=resident();u.x=-28;u.z=30;t.items.lightClothes=1;
 assert.equal(atSupplyDrop(g,u),false);review(31);assert.equal(u.order,'move');assert.equal(t.items.lightClothes,1);
 assert.equal(u.garment.item,'skinClothes');
 for(let i=0;i<600;i++){
  g.navBudget=4;g.state.time+=.1;
  if(g.steer(u,.1)){u.order='idle';break;}
 }
 assert.ok(atSupplyDrop(g,u));review(31);
 assert.equal(t.items.lightClothes,0);assert.equal(u.garment.item,'lightClothes');assert.equal(u.spareGarment.condition,.71);
 review(-8);assert.equal(u.garment.item,'skinClothes');assert.equal(u.garment.condition,.71);
 assert.ok(applyEngineCommand(g,{kind:'swap-clothing',unitId:u.id}).accepted);
 assert.equal(u.manualDressWeather,'cold');review(-8);assert.equal(u.garment.item,'lightClothes');
 review(16);review(-8);assert.equal(u.garment.item,'skinClothes');
 assert.equal(g.state.autoWorkEnabled,false);
});

test('manual moves, stationed, job-locked, selected and laden residents keep their instructions and goods',()=>{
 const {g,t,resident,review}=village();t.items.lightClothes=8;t.items.hideCoat=8;assert.ok(order(g).accepted);
 const people=[{order:'move',tx:75,tz:49},{order:'hold',stationOnArrival:true},{jobLock:true},{selected:true},{carry:2,carryType:'wood'},{order:'gather'}].map(p=>Object.assign(resident(),p));
 const before=JSON.stringify(people);review(33);review(-12);
 assert.equal(JSON.stringify(people),before);assert.equal(t.items.lightClothes,8);
});

test('standing target prefers a woven tunic from one learned cloth batch over spending four raw fibre',()=>{
 const {g,t,resident,review}=village();resident();
 t.items={plantFibre:8,cloth:1};t.productionPractice={weaveCloth:{batches:1}};
 assert.ok(order(g).accepted);review(16);
 assert.equal(t.items.plantFibre,8);assert.equal(t.items.cloth,0);
 assert.equal(g.state.production.projects.filter(p=>p.recipe==='sewLightClothes').length,1);
});
