// Towns build upward and in better materials, for every society through one set of rules: each upgrade is worth its cost in beds, warmth, storage,
// strength or fire safety, says so in one plain line, and shows from outside.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {BUILDINGS} from '../src/game/constants.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {beginEraUpgrade} from '../src/game/housing.ts';
import {homeStoreys,buildingHousingPlaces,eraUpgradeIssue,validFabricState,fabricStrength} from '../src/game/buildingFabric.ts';
import {housingShelterBonus} from '../src/game/homeFloors.ts';
import {storeFoodRoom,buildingFoodRoom} from '../src/game/storeRoom.ts';
import {resourceCap} from '../src/game/storageCaps.ts';
import {itemCapacity} from '../src/game/production.ts';
import {storeStep,growStore,plannedFoodRoom} from '../src/game/storePlanning.ts';
import {planHomeFloor,planAutoGrowth} from '../src/game/autoGrowth.ts';
import {developRivalPlots} from '../src/game/rivalDevelopment.ts';
import {planBetterWalls,wantsFacing} from '../src/game/betterWalls.ts';
import {faceBuilding} from '../src/game/masonry.ts';
import {flammability,takesTorch} from '../src/game/forces/fire.ts';
import {floorSafe} from '../src/game/forces/buildings.ts';
import {expansionCost} from '../src/game/plots.ts';
import {upgradeWorth} from '../src/game/buildingWorth.ts';
import {carvedBuildingSpec} from '../src/scene/buildingStyleMap.ts';
// A flat, dry, empty field with one people on it; `team` may be the player's or a rival. Work is done by the real builders of the running game.
function fixture(team=0,age=2){
 const g=new Game();g.reset(345,14);g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.waterBodies=[];g.world.waterfalls=[];g.world.waterHeights=undefined;g.world.ecology=undefined;
 for(const k of ['units','buildings','trees','stones','forage','copper','iron','fish','wildlife'])g.state[k]=[];
 g.state.campSites=[];g.state.autoWorkEnabled=false;g.state.nightWork=true;g.state.conflict='quiet';g.state.weather='clear';g.state.weatherT=10000;g.state.raidT=10000;g.state.visitorTimer=1000;g.state.birthT=10000;g.calamityT=10000;
 g.state.forces={};for(const t of g.state.tribes)t.thinkT=10000;
 const t=g.tribe(team);Object.assign(t,{age,alive:true,wood:600,stone:300,food:3000,foodLots:{provisions:3000},items:{}});if(t.survival)t.survival.waterLiters=3000;if(team===0)g.state.age=age;
 const hall=g.makeBld('townhall',0,40,team);g.state.buildings.push(hall);
 for(let i=0;i<4;i++)g.spawnUnit('worker',8+i*2,46,team);
 if(team!==0){g.state.buildings.push(g.makeBld('townhall',-200,-200,0));for(let i=0;i<2;i++)g.spawnUnit('worker',-190+i*2,-190,0);Object.assign(g.tribe(0),{food:3000,foodLots:{provisions:3000}});g.tribe(0).survival.waterLiters=3000;} // the player lives far off
 g.vision.fill(2);g.territory.fill(255);g.rebuildWalk();g.state.paused=false;
 const add=(type,x,z)=>{const b=g.makeBld(type,x,z,team);g.state.buildings.push(b);g.rebuildWalk();return b;};
 return{g,t,hall,add};
}
function drive(g,seconds,done){const end=g.state.time+seconds;while(g.state.time<end&&!done()){const before=g.state.time;g.state.paused=false;g.step(.1);assert.deepEqual(g.simulationErrors,[]);assert.ok(g.state.time>before,'the game is running');}assert.ok(done(),'work was finished by real builders');}

for(const team of [0,1])test(`a hemmed-in storehouse is raised a floor by its own people (team ${team}) and then holds more of everything`,()=>{
 const {g,t,add}=fixture(team),store=add('warehouse',22,40);
 assert.equal(storeStep(g,team).kind,'enlarge','open ground beside it: wider first');
 const place=g.placementIssue.bind(g);g.placementIssue=(type,x,z,tm,size,id)=>id===store.id?'Too close to another building':place(type,x,z,tm,size,id); // built up on every side
 const step=storeStep(g,team);assert.equal(step.kind,'raise');
 const cap=g.stockCap(team),logs=resourceCap(g,team,'wood'),goods=itemCapacity(g,team),wood=t.wood;
 assert.match(upgradeWorth(store,'raise'),/^room for 450 more food, more room for goods$/);
 assert.equal(growStore(g,team,step),true);assert.ok(t.wood<wood,'logs are paid');assert.equal(g.stockCap(team),cap,'no room before the work is done');
 assert.ok(plannedFoodRoom(g,team)>cap,'the planner counts the loft on its way');
 drive(g,400,()=>store.storeys===2);
 assert.ok(g.stockCap(team)>cap&&resourceCap(g,team,'wood')>logs&&itemCapacity(g,team)>goods);
 assert.equal(storeFoodRoom(store),Math.floor(600*1.75));
 assert.equal(expansionCost(store,{w:store.w*2,d:store.d}).wood,105,'a wider store of two floors costs both floors');
 if(team===0){const raw=encodeGame(g);validateGameSave(raw);assert.equal(decodeGame(raw).state.buildings.find(b=>b.id===store.id).storeys,2);}
});

test('a store that could go up but lacks the logs is saved for, and timber never goes past three floors, nor to a height a storm would shake',()=>{
 const {g,t,add}=fixture(),store=add('warehouse',22,40);const place=g.placementIssue.bind(g);g.placementIssue=(type,x,z,tm,size,id)=>id===store.id?'Too close':place(type,x,z,tm,size,id);
 t.wood=10;assert.equal(storeStep(g,0).kind,'save');
 store.storeys=3;assert.notEqual(storeStep(g,0)?.kind,'raise','timber stands three floors at most');
 t.wood=600;store.storeys=2;assert.equal(floorSafe(g,store),true,'on sheltered flat ground');
 const hill=fixture();hill.g.height=(x,z)=>4+Math.max(0,40-Math.hypot(x-22,z-40)*.3); // set before the site's exposure is first read
 const bare=hill.add('warehouse',22,40);bare.storeys=2;assert.equal(floorSafe(hill.g,bare),false,'a third floor on a bare hilltop');assert.equal(floorSafe(hill.g,{...bare,faced:true}),true,'stone stands there');
});

for(const team of [0,1])test(`homes grow upward by one shared planner (team ${team}): more beds, warmer, slower to burn`,()=>{
 const {g,add}=fixture(team),home=add('house',22,40),beds=buildingHousingPlaces(home),warm=housingShelterBonus(home),burn=flammability(home);
 assert.ok(warm>housingShelterBonus(add('hut',34,40)),'a timber home is warmer than a hut');
 assert.match(upgradeWorth(home,'rebuild'),new RegExp(`^\\+${beds} beds, warmer, slower to burn, 15% stronger$`));
 assert.equal(planHomeFloor(g,team),true);
 drive(g,400,()=>!home.renovation);
 assert.equal(homeStoreys(home),2);assert.equal(buildingHousingPlaces(home),beds*2);assert.ok(housingShelterBonus(home)>warm);assert.ok(flammability(home)<burn);
});

test('an old hut rebuilt by a people that knows better gains a sleeping loft and close walls',()=>{
 const {g,add}=fixture(0,1);g.tribe(0).age=0;const hut=add('hut',22,40);g.tribe(0).age=1;
 const beds=buildingHousingPlaces(hut);assert.equal(housingShelterBonus(hut),0);
 assert.equal(planHomeFloor(g,0),true);drive(g,400,()=>!hut.renovation);
 assert.equal(buildingHousingPlaces(hut),beds+Math.floor(beds/2));assert.equal(housingShelterBonus(hut),1.5);assert.equal(validFabricState(g.state),true);
});

test('stone facing lets a three-floor home go higher, does not burn, and loads from a save with its upgrades',()=>{
 const {g,t,add}=fixture(0,3),home=add('house',22,40);
 for(const n of [2,3]){assert.equal(beginEraUpgrade(g,home.id,'rebuild').accepted,true);drive(g,400,()=>!home.renovation);assert.equal(homeStoreys(home),n);}
 assert.match(eraUpgradeIssue(g,home.id,'rebuild'),/stone/);assert.equal(wantsFacing(g,0),home,'the home that cannot go up comes first');
 t.items={dressedStone:6,lime:2};assert.equal(planBetterWalls(g,0),true);
 assert.equal(home.faced,true);assert.equal(t.items.dressedStone,0);assert.equal(flammability(home),0);assert.equal(takesTorch(home),false);
 assert.equal(home.maxHp,fabricStrength(home,home.fabric));
 let raw=encodeGame(g);validateGameSave(raw);
 assert.equal(eraUpgradeIssue(g,home.id,'rebuild'),null);assert.equal(planHomeFloor(g,0),true);drive(g,400,()=>!home.renovation);
 assert.equal(homeStoreys(home),4);assert.equal(home.maxHp,fabricStrength(home,home.fabric),'a later floor keeps the facing strength');
 raw=encodeGame(g);validateGameSave(raw);
 const kiln=add('kiln',40,40);assert.equal(faceBuilding(g,0,kiln.id).accepted,false);
});

for(const team of [0,1])test(`an old hall is rebuilt when food and goods are plentiful (team ${team}), and never while food is short`,()=>{
 const {g,t,hall}=fixture(team);hall.fabric.built.era=0;
 const room=buildingFoodRoom(hall),food=t.foodLots;
 t.food=0;t.foodLots={};assert.equal(planBetterWalls(g,team),false);
 t.food=3000;t.foodLots=food;assert.equal(planBetterWalls(g,team),true);assert.equal(hall.renovation.mode,'rebuild');
 drive(g,400,()=>!hall.renovation);
 assert.equal(buildingFoodRoom(hall),room*1.5);assert.ok(hall.maxHp>BUILDINGS.townhall.hp);
 assert.equal(planBetterWalls(g,team),false,'one rebuild for each new way of building');
});

test('floors and facing show from outside for homes and storehouses',()=>{
 const top=s=>Math.max(...s.parts.map(p=>p.ends?Math.max(p.ends[0][1],p.ends[1][1]):p.pos[1]+p.size[1]));
 for(const [type,fp] of [['house',{w:6,d:6}],['warehouse',{w:BUILDINGS.warehouse.w,d:BUILDINGS.warehouse.d}],['warehouse',{w:BUILDINGS.warehouse.w*2,d:BUILDINGS.warehouse.d}]])for(const era of [0,1,3,5]){
  const base={worldSeed:7,type,id:11,era,footprint:fp},one=carvedBuildingSpec(base),two=carvedBuildingSpec({...base,storeys:2}),stone=carvedBuildingSpec({...base,storeys:2,faced:true});
  assert.ok(top(two)>top(one)+1.5,`${type} ${fp.w} era ${era} is taller`);
  assert.ok(stone.parts.length>two.parts.length,`${type} era ${era} shows its stone`);
 }
});

test('Auto, left to itself with its beds full, raises a home instead of laying out another',()=>{
 const {g,add,t}=fixture(0,2);g.state.autoWorkEnabled=true;for(const [type,x,z] of [['hearth',20,56],['warehouse',-20,40],['barracks',-20,60],['smokehouse',-34,40]])add(type,x,z);const home=add('house',22,40);
 while(g.popNow(0)<g.popCap(0))g.spawnUnit('worker',4+(g.popNow(0)%8)*1.5,50,0);
 t.food=6000;t.foodLots={provisions:6000};
 const homes=()=>g.state.buildings.filter(b=>b.type==='hut'||b.type==='house').length,before=homes();
 for(let i=0;i<6&&!home.renovation;i++){planAutoGrowth(g,0);g.state.time+=60;}
 assert.equal(home.renovation?.mode,'rebuild');assert.equal(homes(),before,'no new plot was taken');
});

test('a rival whose store is hemmed in and too small raises it in its own plot review',()=>{
 const {g,t,add}=fixture(1,2),store=add('warehouse',22,40);while(g.popNow(1)<14)g.spawnUnit('worker',4+(g.popNow(1)%8)*1.5,50,1);
 t.food=6000;t.foodLots={provisions:6000};
 const place=g.placementIssue.bind(g);g.placementIssue=(type,x,z,tm,size,id)=>id===store.id?'Too close to another building':place(type,x,z,tm,size,id);
 assert.equal(developRivalPlots(g,1),true);assert.equal(store.frameJob,'raise');
});
