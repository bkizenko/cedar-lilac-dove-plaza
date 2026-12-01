import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {expeditionAI,routineRest,expeditionAlert,recallExplorer} from '../src/game/journeys.ts';
import {decodeGame,encodeGame} from '../src/game/persistence.ts';
function fixture(){const g=new Game();g.reset(123456);g.enterIsland();g.world.heights.fill(4);g.state.buildings=[g.makeBld('townhall',0,38,0)];g.state.units=g.state.units.filter(u=>u.team===0).slice(0,1);g.state.weather='clear';g.rebuildWalk();return g;}
function drive(g,u,seconds=90){for(let i=0;i<seconds*30;i++){g.state.time+=1/30;g.navBudget=10;g.workerAI(u,1/30);if(u.carry===0)return;} }
test('log carriers unload from all sides of a solid town hall without walking inside it',()=>{for(const [dx,dz] of [[30,30],[-30,-30],[30,-30],[-30,30],[0,30]]){const g=fixture(),u=g.state.units[0];Object.assign(u,{x:dx,z:38+dz,y:4,order:'return',node:null,carry:8,carryType:'wood'});const stock=g.tribe(0).wood;drive(g,u);assert.equal(u.carry,0,`carrier from ${dx}/${dz}`);assert.equal(g.tribe(0).wood,stock+8);}});
test('crowded halls are reachable and unfinished storage never traps delivery',()=>{const g=fixture(),u=g.state.units[0];const bad=g.makeBld('warehouse',25,50,0);bad.build=.3;g.state.buildings.push(bad,g.makeBld('hut',12,38,0));g.rebuildWalk();Object.assign(u,{x:30,z:60,y:4,order:'return',node:null,carry:8,carryType:'wood'});drive(g,u);assert.equal(u.carry,0);});
test('loaded saved carriers resume the same delivery safely',()=>{let g=fixture(),u=g.state.units[0];Object.assign(u,{x:35,z:73,y:4,order:'return',node:null,carry:8,carryType:'wood'});g=decodeGame(encodeGame(g));g.world.heights.fill(4);g.rebuildWalk();u=g.state.units[0];drive(g,u);assert.equal(u.carry,0);});
test('hungry explorers are not sent home automatically; once recalled they keep moving at night and preserve cargo',()=>{const g=fixture(),u=g.state.units[0];g.state.forage=[];Object.assign(u,{x:40,z:78,y:4,order:'explore',carry:8,carryType:'wood',expedition:{food:0,returning:false,forage:0}});g.clockState=()=>({period:'Night'});g.navBudget=10;expeditionAI(g,u,1);assert.equal(u.expedition.returning,false,'low food raises an alert, never an automatic return');assert.match(expeditionAlert(g,u)||'',/would not get them home/);assert.ok(recallExplorer(g,u));const x=u.x;assert.ok(expeditionAI(g,u,1));assert.equal(u.expedition.returning,true);assert.ok(u.x!==x||u.z!==78);assert.equal(u.carry,8);assert.equal(routineRest(g,u,1),false);});
test('natural rival collapse does not end a continuing world',()=>{const g=fixture();g.state.time=500;g.state.tribes[1].alive=false;g.state.tribes[2].alive=false;g.checkVictory();assert.equal(g.state.ended,null);});
test('children can mature within a session while old saves remain playable',()=>{const g=fixture(),u=g.state.units[0];u.maturesAt=g.state.time+16*1800;g.tickPeople(.1);assert.ok(u.maturesAt<=g.state.time+360);g.state.time+=361;g.tickPeople(.1);assert.equal(u.maturesAt,undefined);});
test('exhausted forage recovers more slowly and overharvesting reduces its next crop',()=>{const g=fixture(),n=g.state.forage[0];Object.assign(n,{amount:0,maxAmt:20,regenT:0,pressure:1});g.state.time=500;g.tickRegen(.1);assert.ok(n.amount<=6);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));});
test('resources have a visible selection report',()=>{const g=fixture();g.clearSelect();g.selectedResource=g.state.trees[0];const h=g.snapshot();assert.equal(h.selection.kind,'resource');assert.equal(h.selection.name,'Tree');});
test('food and hunting assignments search unknown land when no known target exists',()=>{for(const job of ['food','hunt']){const g=fixture(),u=g.state.units[0];g.state.forage=[];g.state.fish=[];g.state.wildlife=[];g.state.buildings=g.state.buildings.filter(b=>b.type==='townhall');g.clearSelect();u.selected=true;g.assignJob(job);assert.equal(u.order,'explore');assert.equal(u.searchJob,job);assert.match(u.workReason,/Searching/);}});
test('winter timber focus outranks routine food when reserves are safe',()=>{const g=fixture(),u=g.state.units[0];g.state.time=1400;g.tribe(0).food=1000;g.tribe(0).wood=10;const source=g.state.trees[0];g.state.trees=[{...source,id:g.id(),x:u.x+12,z:u.z,amount:20}];g.vision.fill(1);g.setLaborPriority('wood');assert.equal(u.order,'gather');assert.equal(u.job,'wood');});
test('new names vary by seed and small-village citizens have given names',async()=>{const {citizenName}=await import('../src/game/people.ts');assert.notEqual(citizenName(123,1,0),citizenName(456,1,0));assert.equal(citizenName(123,1,0).includes(' '),false);});
test('productive farms can be planted on gentle upland slopes',()=>{const g=fixture();g.state.buildings=[];g.state.trees=[];g.state.stones=[];g.state.forage=[];g.vision.fill(1);g.height=(x,z)=>10+x*.15;assert.equal(g.placementIssue('farm',0,38),null);g.height=(x,z)=>10+x;assert.match(g.placementIssue('farm',0,38),/slope|steep|terrace/i);});
test('actual harvesting accumulates pressure rather than only changing a display',()=>{const g=fixture(),u=g.state.units[0],n=g.state.forage[0];Object.assign(n,{x:u.x,z:u.z,amount:10,pressure:0});Object.assign(u,{order:'gather',node:n,job:'food',gatherT:1000,carry:0});g.workerAI(u,.1);assert.ok(n.pressure>0);});
test('unknown tribe identities never leak through the HUD dots',()=>{const g=fixture();g.vision.fill(0);assert.deepEqual(g.snapshot().tribes.map(t=>t.id),[0]);});
test('a line of loaded carriers unloads through a shared crowded frontage',()=>{const g=fixture();g.state.forage=[];g.state.wildlife=[];g.state.trees=[];g.state.stones=[];const first=g.state.units[0];g.state.units=[];for(let i=0;i<10;i++){const u=i?g.spawnUnit('worker',-20+i*1.1,48,0):first;Object.assign(u,{x:-20+i*1.1,z:48,y:4,order:'return',node:null,carry:8,carryType:'wood'});if(!g.state.units.includes(u))g.state.units.push(u);}const stock=g.tribe(0).wood;for(let i=0;i<900;i++){g.state.time+=.1;g.navBudget=10;for(const u of g.state.units)g.workerAI(u,.1);g.separate(.1);}assert.equal(g.state.units.reduce((n,u)=>n+u.carry,0),0);assert.equal(g.tribe(0).wood,stock+80);});
test('hunters hit moving prey with actual projectiles and bring finite raw meat home',async()=>{
 const {HUNTING_WEAPONS,HUNTING_FLIGHT_RULES,CARCASS_MEAT}=await import('../src/game/hunting.ts');
 // Goats gallop at their authored top gait (animalTraits, 2.9 m/s) when startled; hunter flight is capped by wildlifeFleeSpeed (2.5 m/s). Either is real, so the bound is the larger.
 const {ANIMAL_TRAITS}=await import('../src/game/animalTraits.ts'),topSpeed=Math.max(...ANIMAL_TRAITS.goat.gaits,2.5);
 const g=fixture(),u=g.state.units[0];g.state.forage=[];g.state.fish=[];g.state.trees=[];g.state.stones=[];
 const prey={...g.state.wildlife.find(c=>c.species==='goat'),id:g.id(),species:'goat',x:12,z:38,y:4,hp:2,maxHp:2,vx:0,vz:0,wanderT:10};
 g.state.wildlife=[prey];Object.assign(u,{x:0,z:48,y:4});g.vision.fill(2);u.selected=true;g.tribe(0).food=10;
 assert.equal(g.tribe(0).animalProcessingVersion,1,'fresh-world raw processing stays enabled');
 const food=g.tribe(0).food,raw=g.tribe(0).items?.rawMeat||0,launched=new Set();let moving=false;
 g.assignJob('hunt');
 for(let i=0;i<1800;i++){
  g.state.time+=1/30;g.navBudget=10;g.workerAI(u,1/30);
  for(const p of g.state.projectiles){
   if(p.wildlifeTargetId!==prey.id||launched.has(p))continue;launched.add(p);
   assert.equal(p.huntingWeapon,'stone');assert.equal(p.attackerId,u.id);assert.equal(p.target,null,'fixed flight never homes on a target pointer');
   assert.ok(Math.hypot(prey.x-p.x,prey.y+.4-p.y,prey.z-p.z)<=HUNTING_WEAPONS.stone.range+1e-9);
   assert.ok(Math.abs(Math.hypot(p.huntingVelocity.x,p.huntingVelocity.y,p.huntingVelocity.z)-HUNTING_WEAPONS.stone.speed)<1e-9);
   assert.ok(p.life>0&&p.life<=HUNTING_FLIGHT_RULES.maxFlightSeconds);
  }
  // Match Game.step: move wildlife, then sweep fixed-flight projectiles against
  // those actual moving bodies and the same physical obstacle collection.
  const obstacles=g.tickWildlife(1/30);g.updateProjectiles(1/30,true,obstacles);
  assert.ok(Math.hypot(prey.vx,prey.vz)<=topSpeed+.01,'prey never exceeds its authored gallop or hunter-flight speed');if(prey.hp>0&&Math.hypot(prey.vx,prey.vz)>.01)moving=true;
  assert.ok(g.state.projectiles.length<=HUNTING_FLIGHT_RULES.maxProjectiles);
 }
 assert.ok(moving,'the hunter must catch prey that actually moved');assert.ok(launched.size>=2,'two finite stone hits are required');assert.equal(prey.hp,0);
 assert.ok((g.tribe(0).items?.rawMeat||0)>raw,'the catch must physically reach raw storage');
 assert.ok(g.tribe(0).food<=food,'uncooked raw meat never creates edible food; ordinary trip provisions may consume existing food');
 assert.equal(g.state.simulationEvents?.totals['food_received:0:food']||0,0,'no ready-food delivery is fabricated');
 const carried=u.rawHuntMeat?u.carry:0;assert.ok(Math.abs(prey.carcass.meat+carried+(g.tribe(0).items.rawMeat-raw)-CARCASS_MEAT.goat)<1e-6,'the finite carcass is only on its body, carrier or cache');
});
test('rivals do not arbitrarily kill people or halls when stores dip',()=>{const g=fixture();const hall=g.makeBld('townhall',80,38,1);g.state.buildings.push(hall);g.state.units=[];for(let i=0;i<5;i++)g.spawnUnit('worker',80+i*2,48,1);g.tribe(1).food=0;g.tribe(1).wood=0;const hp=hall.hp;const random=Math.random;try{Math.random=()=>0;for(let i=0;i<10;i++){g.tribe(1).thinkT=0;g.rivalTick(1,.1);}}finally{Math.random=random;}assert.equal(g.popNow(1),5);assert.equal(hall.hp,hp);});
test('delivery frontage never selects a sub-cell point inside a neighboring hut',()=>{const g=fixture(),u=g.state.units[0];g.state.buildings=[];const hall=g.makeBld('townhall',-179.0248,-248.4618,0),store=g.makeBld('warehouse',-186,-248,0);g.state.buildings.push(hall,store,g.makeBld('hut',-174,-244,0),g.makeBld('hut',-178,-242,0),g.makeBld('hut',-187.85,-240.24,0),g.makeBld('hut',-166.90,-250.45,0),g.makeBld('barracks',-169.02,-256.46,0));g.rebuildWalk();Object.assign(u,{x:-172,z:-240,y:4,carry:8,carryType:'wood',order:'return',node:null});const spot=g.interactionSpot(u,hall);if(spot)assert.ok(g.canStep(u,spot.x,spot.z));drive(g,u,180);assert.equal(u.carry,0);});
test('unseen societies cannot place overlapping structures through player fog',()=>{const g=fixture();g.vision.fill(0);const store=g.makeBld('warehouse',80,38,1);g.state.buildings.push(store);assert.match(g.placementIssue('warehouse',80,38,1),/building/);assert.match(g.placementIssue('hut',80,38,2),/building/);});
test('a loaded citizen walks out of a blocked start cell without teleporting cargo',()=>{const g=fixture(),u=g.state.units[0];Object.assign(u,{x:0,z:38,y:4,order:'return',node:null,carry:8,carryType:'wood'});assert.equal(g.walkable(u.x,u.z),false);const x=u.x,z=u.z;g.navBudget=10;g.workerAI(u,.1);assert.ok(Math.hypot(u.x-x,u.z-z)<=u.speed*.12);drive(g,u);assert.equal(u.carry,0);});
test('larger pillage yields are finite transfers from real enemy reserves',()=>{const g=fixture(),b=g.makeBld('warehouse',80,38,1);Object.assign(g.tribe(1),{food:400,wood:200,stone:80});const before=['food','wood','stone'].map(k=>g.tribe(0)[k]+g.tribe(1)[k]);const food=g.tribe(0).food;g.lootBuilding(0,b);assert.equal(g.tribe(0).food,food);assert.equal(b.raidLoot.food,140);assert.deepEqual(['food','wood','stone'].map(k=>g.tribe(0)[k]+g.tribe(1)[k]+(b.raidLoot[k]||0)),before);});
test('a local trader negotiates a small surplus without exporting winter necessities',async()=>{
 const {quoteShipment,localSettlementHall}=await import('../src/game/barter.ts');
 const {refreshSettlementSites}=await import('../src/game/settlementKnowledge.ts');
 const {TRADE_PRICING}=await import('../src/game/tradePricing.ts');const {predisposition}=await import('../src/game/people.ts');
 const g=fixture(),trader=g.state.units[0],hall=g.makeBld('townhall',80,38,1);g.state.buildings.push(hall);g.rebuildWalk();
 // A declared physical meeting, with the finite proposal withdrawn before the
 // query. Explored fog alone is not current settlement/stock knowledge.
 Object.assign(trader,{x:66,z:38,y:4,carry:30,carryType:'food',carryFood:'provisions',order:'hold'});g.vision.fill(0);
 Object.assign(g.tribe(0),{food:270,foodLots:{provisions:270}});Object.assign(g.tribe(1),{food:0,wood:28,hostile:false,tradeCd:0,trust:0,tension:0});g.state.agePicks[2]='army';
 assert.equal(localSettlementHall(g,trader,1),hall);refreshSettlementSites(g);const before=JSON.stringify(g.state);
 const q=quoteShipment(g,1,'food','wood',30,trader);assert.ok(q.deal,q.reason);assert.equal(q.deal.getAmt,4);assert.equal(g.tribe(1).wood-q.deal.getAmt,24);
 // Both declared stocks put scarcity at its same upper bound, so it cancels.
 const fullQuote=Math.floor(30*TRADE_PRICING.baseTerms*predisposition(trader).trading/TRADE_PRICING.worth.wood);
 assert.equal(q.deal.giveAmt,Math.ceil(30*4/fullQuote),'partial fill retains the quoted unit price with integer rounding');assert.ok(q.deal.giveAmt<=trader.carry);assert.match(q.reason,/Partial shipment/);
 assert.equal(JSON.stringify(g.state),before,'quoting neither spends cargo nor moves stock');assert.equal(g.tribe(0).food+trader.carry,300);
 g.tribe(1).wood=24;const atReserve=JSON.stringify(g.state);assert.equal(quoteShipment(g,1,'food','wood',30,trader).deal,null);assert.equal(JSON.stringify(g.state),atReserve);
});

test('prosperity milestones keep the evolving settlement playable',()=>{const g=fixture();g.tribe(0).age=5;g.state.raidWave=4;for(let i=0;i<30;i++){const u=g.spawnUnit('worker',15+i,48,0);u.militia=true;}g.checkVictory();assert.equal(g.state.ended,null);});
test('rival growth reserves include children maturing before the next harvest',async()=>{const {growthFoodNeed}=await import('../src/game/pantry.ts');const g=fixture();g.state.units=[];for(let i=0;i<6;i++){const u=g.spawnUnit('worker',0,48,1);u.maturesAt=g.state.time+1;}const maturing=growthFoodNeed(g,1);for(const u of g.state.units)u.maturesAt=g.state.time+360;assert.ok(growthFoodNeed(g,1)<maturing);assert.ok(maturing>200);});

test('severe storms are bounded interruptions, including loaded old storms',()=>{const g=fixture();g.state.weather='storm';g.state.weatherT=290;g.tickWeather(1);assert.ok(g.state.weatherT<=49);g.state.weatherT=0;const random=Math.random;try{Math.random=()=>.44;g.tickWeather(1);}finally{Math.random=random;}if(g.state.weather==='storm')assert.ok(g.state.weatherT<=50);});

test('preservation work proceeds from a reachable warehouse corner',()=>{const g=fixture(),u=g.state.units[0],b=g.makeBld('warehouse',30,38,0);g.state.buildings.push(b);g.tribe(0).food=150;g.tribe(0).wood=100;g.rebuildWalk();Object.assign(u,{x:40,z:50,y:4,order:'gather',node:b,job:'food',gatherT:0});for(let i=0;i<900&&!b.storeCare;i++){g.state.time+=.1;g.navBudget=10;g.workerAI(u,.1);}assert.ok(b.storeCare>0);assert.equal(g.tribe(0).wood,99);});

test('projectile destruction transfers finite loot exactly once',()=>{const g=fixture(),u=g.state.units[0],b=g.makeBld('warehouse',15,38,1);g.state.buildings.push(b);b.hp=.1;g.tribe(1).food=100;const food=g.tribe(0).food;g.fireArrow(u,b);for(let i=0;i<100;i++)g.updateProjectiles(.1);assert.equal(b.hp,0);assert.equal(g.tribe(0).food,food);assert.equal(b.raidLoot.food,35);assert.equal(g.tribe(1).food,65);g.lootBuilding(0,b);assert.equal(b.raidLoot.food,35);});

test('loaded villagers obey direct movement and raid orders without losing supplies',()=>{
  const g=fixture(),u=g.state.units[0];Object.assign(u,{x:0,z:60,y:4,selected:true,carry:8,carryType:'wood',order:'return',drill:1,weaponWork:{kind:'spear',progress:3,duration:24,workplace:g.state.buildings[0].id},expedition:{food:4,returning:true,forage:0}});
  g.issueMove(25,70);assert.equal(u.drill,undefined);assert.equal(u.expedition.returning,false);
  for(let i=0;i<300;i++){g.navBudget=10;g.workerAI(u,.1);}
  assert.equal(u.order,'hold');assert.ok(Math.hypot(u.x-25,u.z-70)<1);assert.equal(u.carry,8);assert.equal(u.weaponWork.progress,3);
  const rival=g.makeBld('townhall',80,38,1);g.state.buildings.push(rival);g.vision.fill(2);g.issuePillage(rival);assert.equal(u.order,'attackmove');assert.equal(u.pillage,1);assert.equal(u.carry,8);
});
test('summer never rolls a hard frost and legacy summer frosts clear immediately',()=>{
  const g=fixture();g.state.time=600;g.state.weather='frost';g.state.weatherT=200;g.tickWeather(.1);assert.equal(g.state.weather,'clear');
  const random=Math.random;try{for(let i=0;i<100;i++){Math.random=()=>i/100;g.state.weatherT=0;g.tickWeather(.1);assert.notEqual(g.state.weather,'frost');}}finally{Math.random=random;}
});
test('carriers walk off a conservative blocked uphill cell before retrying delivery',()=>{
  const g=fixture(),u=g.state.units[0];g.state.buildings=[g.makeBld('townhall',38,38,0)];
  for(const z of [31,45]){const wall=g.makeBld('barracks',0,z,0);wall.w=70;wall.d=5;g.state.buildings.push(wall);}
  g.height=(x,z)=>4+Math.min(8,Math.abs(x)*.5);g.rebuildWalk();
  const width=Math.sqrt(g.walk.length),cell=1040/width;
  for(let iz=0;iz<width;iz++)for(let ix=0;ix<width;ix++){const x=-520+(ix+.5)*cell,z=-520+(iz+.5)*cell;if(Math.abs(x)<7&&Math.abs(z-38)<8)g.walk[iz*width+ix]=0;}
  g.workBoard.reset();Object.assign(u,{x:0,z:38,y:4,order:'return',node:null,carry:8,carryType:'wood'});
  drive(g,u,180);assert.equal(u.carry,0);assert.ok(u.x>20,'carrier physically reaches the store');
});
test('store reports expose separate food lots and lumber camps cost sixteen logs',async()=>{
  const {BUILDINGS}=await import('../src/game/constants.ts');const {receiveFood}=await import('../src/game/pantry.ts');
  const g=fixture();g.tribe(0).food=0;g.tribe(0).foodLots={};receiveFood(g,0,12,'fish');receiveFood(g,0,7,'berries');
  assert.equal(g.snapshot().foodLots.fish,12);assert.equal(g.snapshot().foodLots.berries,7);assert.equal(BUILDINGS.lumber.wood,16);
});
test('trail positions follow actual footsteps and survive new and legacy saves',async()=>{
  const {wearTrail}=await import('../src/game/trails.ts');const g=fixture();wearTrail(g,1.1,38.2,.2,.1);
  const trail=g.state.trails[0];assert.equal(trail.x,1.1);assert.equal(trail.z,38.2);
  assert.equal(decodeGame(encodeGame(g)).state.trails[0].x,1.1);delete trail.x;delete trail.z;assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});
