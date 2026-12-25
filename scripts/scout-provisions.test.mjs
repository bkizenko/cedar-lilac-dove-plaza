import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {SCOUT_PROVISION_RULES,loadScoutProvisions,tickScoutProvisions,scoutReturnBudgetLow} from '../src/game/scoutProvisions.ts';
import {foodDemand} from '../src/game/settlement.ts';
import {initializeSurvival,SURVIVAL_RULES} from '../src/game/survivalNeeds.ts';
import {atSupplyDrop,supplyApproach} from '../src/game/campAnchor.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {dispatchTeamScout} from '../src/game/scouting.ts';

function fixture(){const g=new Game();g.reset(123456,3);g.enterIsland();g.world.heights.fill(4);g.state.units=[];g.state.buildings=[];const h=g.makeBld('townhall',0,0,1);g.state.buildings=[h];const u=g.spawnUnit('worker',30,30,1);g.spawnUnit('worker',-80,-80,0).order='hold';g.rebuildWalk();Object.assign(g.tribe(1),{food:500,foodLots:undefined});initializeSurvival(g);g.tribe(1).survival.waterLiters=100;u.scout={legs:0,returning:false};return{g,u,h};}
function walkHome(g,u,h){const p=supplyApproach(g,u,h);assert.ok(p);u.tx=p.x;u.tz=p.z;for(let i=0;i<1000&&Math.hypot(u.x-p.x,u.z-p.z)>.5;i++){g.navBudget=10;g.steer(u,.1);}assert.ok(Math.hypot(u.x-p.x,u.z-p.z)<1);}
test('a scout physically loads finite food and water; packed consumption excludes duplicate communal demand and survives save',()=>{const{g,u,h}=fixture();const stock=g.tribe(1);assert.equal(loadScoutProvisions(g,u),false);assert.equal(stock.food,500);assert.equal(stock.survival.waterLiters,100);walkHome(g,u,h);assert.equal(loadScoutProvisions(g,u),true);const p=u.scoutProvisions,food=p.food,water=p.water;assert.equal(stock.food,500-food);assert.equal(stock.survival.waterLiters,100-water);assert.equal(foodDemand(g,1),0);tickScoutProvisions(g,10);assert.ok(p.food<food&&p.water<water);assert.equal(stock.food,500-food);assert.equal(stock.survival.waterLiters,100-water);assert.equal(stock.survival.waterConsumedLiters,p.waterUsed);g.state.time=10;const loaded=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.deepEqual(loaded.state.units.find(a=>a.id===u.id).scoutProvisions,p);const invalid=JSON.parse(JSON.stringify(encodeGame(g)));invalid.state.units.find(a=>a.id===u.id).scoutProvisions.water=-1;assert.throws(()=>decodeGame(invalid));});
test('interruption retains the actual pack until physical return, then refunds only unused provisions once',()=>{const{g,u,h}=fixture();walkHome(g,u,h);assert.equal(loadScoutProvisions(g,u),true);const startFood=500,startWater=100;u.tx=35;u.tz=35;for(let i=0;i<150;i++){g.navBudget=10;g.steer(u,.1);}g.interruptMission(u);const p=u.scoutProvisions;assert.ok(p);tickScoutProvisions(g,20);assert.ok(u.scoutProvisions);assert.equal(g.tribe(1).food,startFood-p.food-p.foodUsed);walkHome(g,u,h);const usedFood=p.foodUsed,usedWater=p.waterUsed;tickScoutProvisions(g,0);assert.equal(u.scoutProvisions,undefined);assert.ok(Math.abs(g.tribe(1).food-(startFood-usedFood))<1e-8);assert.ok(Math.abs(g.tribe(1).survival.waterLiters-(startWater-usedWater))<1e-8);const stock=g.tribe(1).food;tickScoutProvisions(g,0);assert.equal(g.tribe(1).food,stock);});
test('low actual return budget triggers retreat and death loses remaining water instead of refunding remote stock',()=>{const{g,u,h}=fixture();walkHome(g,u,h);assert.equal(loadScoutProvisions(g,u),true);u.scoutProvisions.water=.01;assert.equal(scoutReturnBudgetLow(g,u),true);const water=g.tribe(1).survival.waterLiters,food=g.tribe(1).food;u.hp=0;tickScoutProvisions(g,1);assert.equal(u.scoutProvisions,undefined);assert.equal(g.tribe(1).survival.waterLiters,water);assert.equal(g.tribe(1).survival.waterLostLiters,.01);assert.equal(g.tribe(1).food,food);});

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, `Expected ${a} to equal ${b}`);
function advance(g,steps){
 for(let i=0;i<steps;i++){
  const before=g.state.time;g.state.paused=false;g.step(.1);
  assert.deepEqual(g.simulationErrors,[]);assert.ok(g.state.time>before);
 }
}

// Match dispatchTeamScout's order. Idle at the cache is a cancellation,
// even with a distant destination and a full pack.
function departing(){
 const {g,u,h}=fixture();
 Object.assign(g.state,{scoutTimer:1000,coastalTradeReviewAt:1e8,weatherT:10000,raidT:10000,conflict:'quiet'});
 walkHome(g,u,h);assert.equal(loadScoutProvisions(g,u),true);
 Object.assign(u,{order:'move',tx:50,tz:50});
 const stock=g.tribe(1).survival,pack=u.scoutProvisions;
 close(stock.waterLiters+pack.water,100);
 return {g,u,stock,pack};
}

test('actual Game.step consumes the scout’s carried water without charging the home water again',()=>{
 const {g,u,stock,pack}=departing(),water=stock.waterLiters,food=pack.food;
 advance(g,10);
 assert.equal(atSupplyDrop(g,u),false);
 assert.equal(u.scoutProvisions,pack);assert.equal(u.scout.returning,false);
 assert.ok(pack.foodUsed>0&&pack.waterUsed>0);
 close(pack.food+pack.foodUsed,food);
 close(stock.waterLiters,water);
 close(stock.waterConsumedLiters,pack.waterUsed);
 close(pack.waterUsed,SCOUT_PROVISION_RULES.waterLitersPerSecond*g.state.time);
 close(stock.waterLiters+pack.water+pack.waterUsed,100);
});

test('Game.step reconciles a packed body lost during the late people phase before removing it',()=>{
 const {g,u,stock,pack}=departing();
 advance(g,10);assert.equal(atSupplyDrop(g,u),false);
 const water=stock.waterLiters,people=g.tickPeople.bind(g);
 g.tickPeople=dt=>{people(dt);u.hp=0;};
 try{advance(g,1);}finally{g.tickPeople=people;}
 assert.equal(g.state.units.some(p=>p.id===u.id),false);
 assert.equal(u.scoutProvisions,undefined);
 assert.ok(stock.waterLostLiters>0);
 close(stock.waterLiters,water);close(stock.waterLostLiters,pack.water);
 close(stock.waterLostLiters+stock.waterConsumedLiters,4.8);
 advance(g,1);
 close(stock.waterLiters+stock.waterLostLiters+stock.waterConsumedLiters,100);
});

test('idle at the cache cancels the trip, refunds once and resumes communal consumption',()=>{
 const {g,u,stock,pack}=departing();u.order='idle';
 advance(g,1);
 assert.equal(u.scout,undefined);assert.equal(u.scoutProvisions,undefined);
 assert.equal(pack.waterUsed,0);assert.equal(pack.foodUsed,0);
 close(stock.waterLiters+stock.waterConsumedLiters,100);
 advance(g,9);
 close(stock.waterConsumedLiters,g.state.time*SURVIVAL_RULES.waterLitersPerPersonSecond);
 close(stock.waterLiters+stock.waterConsumedLiters,100);close(stock.waterLostLiters,0);
});

test('a dispatched scout walks to load, leaves the cache and drinks separately from four residents',()=>{
 const {g,u}=fixture();delete u.scout;
 for(let i=0;i<4;i++)g.spawnUnit('worker',-20-i*2,25,1).order='hold';
 Object.assign(g.state,{scoutTimer:1000,coastalTradeReviewAt:1e8,weatherT:10000,raidT:10000,conflict:'quiet'});
 assert.equal(dispatchTeamScout(g,1),true);
 assert.ok(u.scout?.preparing);assert.equal(u.order,'move');assert.equal(u.scoutProvisions,undefined);
 for(let i=0;i<250&&!u.scoutProvisions;i++)advance(g,1);
 assert.ok(u.scoutProvisions,u.workReason);assert.equal(atSupplyDrop(g,u),true);
 const stock=g.tribe(1).survival,pack=u.scoutProvisions;
 const water=stock.waterLiters,consumed=stock.waterConsumedLiters,used=pack.waterUsed,start=g.state.time;
 advance(g,20);
 assert.equal(g.popNow(1),5);assert.equal(atSupplyDrop(g,u),false);
 assert.equal(u.scoutProvisions,pack);assert.equal(u.scout.returning,false);
 const elapsed=g.state.time-start,home=4*SURVIVAL_RULES.waterLitersPerPersonSecond*elapsed;
 close(water-stock.waterLiters,home);
 close(pack.waterUsed-used,elapsed*SCOUT_PROVISION_RULES.waterLitersPerSecond);
 close(stock.waterConsumedLiters-consumed,home+pack.waterUsed-used);
 close(stock.waterLiters+stock.waterConsumedLiters+pack.water,100);
 console.log('outbound',JSON.stringify({elapsed,home:water-stock.waterLiters,scout:pack.waterUsed-used}));
 u.scout.returning=true;
 for(let i=0;i<150&&u.scout;i++)advance(g,1);
 assert.equal(u.scout,undefined);assert.equal(u.scoutProvisions,undefined);
 assert.ok(atSupplyDrop(g,u));
 close(stock.waterLiters+stock.waterConsumedLiters,100);
 close(stock.waterLostLiters,0);
 console.log('home',JSON.stringify({water:stock.waterLiters,consumed:stock.waterConsumedLiters}));
});
