import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';import{standDownMilitia,demobilizationAI}from'../src/game/demobilization.ts';import{deliverProductionCargo,itemCapacity,storedItemUnits}from'../src/game/production.ts';
function fixture(){const g=new Game();g.reset(42,10);g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=false;g.state.conflict='quiet';const hall=g.makeBld('townhall',0,30,0);hall.y=4;g.state.buildings=[hall];g.rebuildWalk();const u=g.spawnUnit('worker',0,36,0);u.y=4;u.selected=true;Object.assign(g.tribe(0),{spears:1,bows:0,blades:0,items:{cloth:100,cleanHide:60}});assert.equal(g.callToArms(),1);return{g,u,hall};}
test('a reached safe cache returns the same weapon once even when manufactured cargo has no storage room',()=>{const{g,u}=fixture();g.tribe(0).seeds=0;u.itemCargo={cloth:1};const capacity=itemCapacity(g,0),position=[u.x,u.z];assert.equal(storedItemUnits(g,0),capacity);assert.equal(deliverProductionCargo(g,u),false);standDownMilitia(g);assert.equal(u.type,'worker');assert.equal(u.militia,false);assert.equal(g.tribe(0).spears,1);assert.deepEqual(u.itemCargo,{cloth:1});assert.equal(g.tribe(0).items.cloth,100);assert.equal(u.order,'return');assert.equal(u.demobilizing,undefined);assert.deepEqual([u.x,u.z],position);assert.equal(itemCapacity(g,0),capacity);g.workerAI(u,.1);assert.match(u.workReason,/cache full/);assert.deepEqual(u.itemCargo,{cloth:1});standDownMilitia(g);demobilizationAI(g,u,.1);assert.equal(g.tribe(0).spears,1);assert.equal(g.tribe(0).items.cloth+u.itemCargo.cloth,101);});
test('the former20metre neighborhood cannot remotely return a weapon; the same body must reach cache frontage',()=>{const{g,u}=fixture();u.x=16;u.z=30;const start=[u.x,u.z];standDownMilitia(g);assert.equal(u.militia,true);assert.equal(g.tribe(0).spears,0);assert.deepEqual([u.x,u.z],start);for(let i=0;i<100&&u.militia;i++){g.navBudget=4;demobilizationAI(g,u,.1);}assert.equal(u.militia,false);assert.equal(g.tribe(0).spears,1);assert.ok(Math.hypot(u.x-start[0],u.z-start[1])>3);assert.ok(g.buildingWorkReached(u,g.state.buildings[0]));});
test('nearby active danger and prisoner-escort duty keep weapons and finite cargo with the actual militia',()=>{const{g,u}=fixture();u.itemCargo={cloth:1};const foe=g.spawnUnit('spearman',8,36,3);foe.order='attack';foe.target=u;standDownMilitia(g);assert.equal(u.militia,true);assert.equal(g.tribe(0).spears,0);assert.deepEqual(u.itemCargo,{cloth:1});foe.hp=0;demobilizationAI(g,u,0);assert.equal(u.militia,false);assert.equal(g.tribe(0).spears,1);const guard=g.spawnUnit('spearman',0,36,0);guard.militia=true;guard.escortId=u.id;standDownMilitia(g);assert.equal(guard.militia,true);assert.equal(guard.escortId,u.id);assert.equal(g.tribe(0).spears,1);});

test('an unarmed attacker still blocks the handoff until its attack ends',()=>{
 const {g,u}=fixture();
 const foe=g.spawnUnit('worker',8,36,1);
 g.tribe(1).hostile=true;
 foe.order='attack';
 foe.target=u;
 standDownMilitia(g);
 assert.equal(u.demobilizing,true);
 assert.equal(u.militia,true);
 assert.equal(g.tribe(0).spears,0);
 foe.target=null;
 foe.order='hold';
 demobilizationAI(g,u,0);
 assert.equal(u.militia,false);
 assert.equal(g.tribe(0).spears,1);
});

function awayFromHome() {
  const {g,u,hall:local}=fixture();
  const home=g.makeBld('townhall',120,30,0);
  home.y=4;
  g.state.buildings.push(home);
  g.rebuildWalk();
  u.homeHall=home.id;
  u.x=18;
  u.z=30;
  return {g,u,local,home};
}

test('a visiting defender walks to the local store, returns one spear and keeps the distant home assignment',()=>{
  const {g,u,local,home}=awayFromHome();
  const handoffs=[];
  g.observeDefenseKit=(action,actor,store)=>()=>handoffs.push([action,actor.id,store.id]);
  standDownMilitia(g);
  assert.equal(u.militia,true);
  assert.equal(g.tribe(0).spears,0);
  for(let i=0;i<120&&u.militia;i++){
    g.navBudget=4;
    demobilizationAI(g,u,.1);
  }
  assert.deepEqual(handoffs,[['return',u.id,local.id]]);
  assert.equal(u.type,'worker');
  assert.ok(g.buildingWorkReached(u,local));
  assert.equal(u.homeHall,home.id);
  assert.equal(g.tribe(0).spears,1);
  demobilizationAI(g,u,.1);
  assert.equal(g.tribe(0).spears,1);
});

test('ordinary recall and a return with a food load both keep the assigned destination',()=>{
  const {g,u,home}=awayFromHome();
  u.recalled=true;
  g.workerAI(u,.1);
  assert.ok(Math.abs(u.tx-home.x)<home.w);
  u.carry=5;
  u.carryType='food';
  standDownMilitia(g);
  demobilizationAI(g,u,.1);
  assert.ok(Math.abs(u.tx-home.x)<home.w);
  assert.equal(u.carry,5);
  assert.equal(u.militia,true);
  assert.equal(g.tribe(0).spears,0);
});

test('a captured local hall cannot accept the returning weapon',()=>{
  const {g,u,local,home}=awayFromHome();
  local.team=1;
  g.rebuildWalk();
  standDownMilitia(g);
  demobilizationAI(g,u,.1);
  assert.ok(Math.abs(u.tx-home.x)<home.w);
  assert.equal(u.militia,true);
  assert.equal(g.tribe(0).spears,0);
});

test('a separately packed weapon shipment stays on its home route during stand-down',()=>{
  const {g,u,home}=awayFromHome();
  u.weaponCargo={bows:2};
  standDownMilitia(g);
  demobilizationAI(g,u,.1);
  assert.ok(Math.abs(u.tx-home.x)<home.w);
  assert.deepEqual(u.weaponCargo,{bows:2});
  assert.equal(u.militia,true);
  assert.equal(g.tribe(0).spears,0);
});

test('a workshop batch stays at work while its maker returns a weapon locally, but a carried batch still goes home',()=>{
  for(const phase of ['carrying','returning','working']){
    const {g,u,home,local}=awayFromHome();
    const project={id:g.id(),team:u.team,actorId:u.id,phase,progress:8,workplace:local.id,recipe:'sewHideClothes'};
    g.state.production={projects:[project]};
    u.productionProjectId=project.id;
    u.jobLock=true;
    u.demobilizing=true;
    u.recalled=true;
    demobilizationAI(g,u,.1);
    const destination=phase==='working'?local:home;
    assert.ok(Math.abs(u.tx-destination.x)<destination.w,phase);
    assert.equal(u.productionProjectId,project.id);
    assert.equal(project.progress,8);
    assert.equal(project.actorId,u.id);
    assert.equal(u.jobLock,true);
    assert.equal(g.tribe(0).spears,0);
  }
});
