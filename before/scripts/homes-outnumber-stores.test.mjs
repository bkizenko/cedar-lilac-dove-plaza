// Owner: most buildings are storehouses; historically most are homes. Homes keep a family's own food, a store holds far more, a standing store grows before another
// is built, there is one shared store to five homes, and the aim is a year's food and a reserve, the same rule for the player's Auto, rivals and rulers' orders.
import {autoScope} from '../src/game/autoScope.ts';autoScope.startsNewBuildings=true;
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {BUILDINGS} from '../src/game/constants.ts';
import {FOOD_ROOM} from '../src/game/storeRoom.ts';import {storageTarget,storeRoomWanted,storeStep,storesAllowed,enlargeStore,plannedFoodRoom} from '../src/game/storePlanning.ts';
import {benchesNeeded,batchesPerBench} from '../src/game/benchNeed.ts';import {foodSpoilage} from '../src/game/pantry.ts';import {itemCapacity} from '../src/game/production.ts';import {decodeGame,encodeGame} from '../src/game/persistence.ts';
function town(team,people,homes,flags={}){
 const g=new Game();g.reset(345,2,flags);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;
 for(const k of['units','buildings','trees','stones','forage','fish','copper','iron','wildlife'])g.state[k]=[];g.vision.fill(2);
 const put=(type,x,z)=>{const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 put('townhall',0,0);for(let i=0;i<homes;i++)put('hut',-40+(i%8)*9,30+Math.floor(i/8)*9);
 for(let i=0;i<people;i++){const u=g.spawnUnit('worker',-10+(i%10)*2,12+Math.floor(i/10)*2,team);u.ageT=40000;}
 const t=g.tribe(team);t.alive=true;t.wood=2000;t.stone=500;t.food=100;t.foodLots={provisions:100};g.rebuildWalk();
 return{g,put,t,stores:()=>g.state.buildings.filter(b=>b.team===team&&b.type==='warehouse'&&b.hp>0)};
}
const larder=(t,n)=>{t.food=n;t.foodLots={provisions:n};};
for(const team of[0,1])test(`society ${team}: fifty people reach a year's room and a reserve with few, bigger stores`,()=>{
 const{g,put,t,stores}=town(team,50,10);
 let built=0;for(let step=0;step<40&&plannedFoodRoom(g,team)<storageTarget(g,team);step++){
  t.wood=2000;const s=storeStep(g,team);assert.ok(s,'there is always a way to make room');
  if(s.kind==='enlarge'){assert.ok(enlargeStore(g,team));s.b.w=s.b.expansion.w;s.b.d=s.b.expansion.d;delete s.b.expansion;}
  else{assert.equal(s.kind,'new');put('warehouse',60+built*30,-40);built++;}
 }
 assert.ok(plannedFoodRoom(g,team)>=storageTarget(g,team),'room for the whole year');
 assert.ok(stores().length<=2&&stores().length*5<=10,`${stores().length} stores beside 10 homes`);
 larder(t,storageTarget(g,team));assert.ok(foodSpoilage(g,team)>0);assert.equal(storeRoomWanted(g,team),false,'enough is enough: no tenth store for a surplus');
 larder(t,storageTarget(g,team)*3);assert.equal(storeRoomWanted(g,team,true),false);
});
test('one store at a time, no store when short of logs for an enlargement, and one for each town',()=>{
 const{g,put,t}=town(0,30,4);assert.equal(storesAllowed(g,0),1);const s=put('warehouse',60,-40);larder(t,g.stockCap(0));
 assert.equal(storeRoomWanted(g,0),true);t.wood=10;assert.equal(storeStep(g,0).kind,'save','saves up rather than starting a second store');
 t.wood=500;assert.ok(enlargeStore(g,0));assert.equal(storeRoomWanted(g,0),false,'not while one is growing');delete s.expansion;
 put('townhall',200,0);assert.equal(storesAllowed(g,0),2);
});
test('homes keep food dry, and enlarging a store makes room for goods as well as food',()=>{
 const a=town(0,10,0),b=town(0,10,8);larder(a.t,700);larder(b.t,700);assert.ok(foodSpoilage(b.g,0)<foodSpoilage(a.g,0),'jars and pits at home');
 assert.equal(b.g.stockCap(0)-a.g.stockCap(0),8*FOOD_ROOM.home);
 const s=a.put('warehouse',60,-40),room=itemCapacity(a.g,0);s.w*=2;assert.ok(itemCapacity(a.g,0)>room);
 assert.equal(decodeGame(encodeGame(b.g)).stockCap(0),b.g.stockCap(0));
});
test('one sewing shelter serves a village; a second only for a queue it cannot finish in time',()=>{
 assert.ok(batchesPerBench(70,2,900)>=8);assert.equal(benchesNeeded(0,70,2,900),0);assert.equal(benchesNeeded(6,70,2,900),1);assert.equal(benchesNeeded(20,70,2,900),3);assert.equal(benchesNeeded(20,70,2,1800),2);
 assert.ok(BUILDINGS.tailor);
});
