import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{productionIssue}from'../src/game/production.ts';import{initializeSurvival}from'../src/game/survivalNeeds.ts';import{WORK_TOOLS,workToolSpeed}from'../src/game/workTools.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.livestock=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.survivalVersion=1;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:200,stone:120,seeds:100,food:1500,foodLots:{provisions:1500},cultivated:['grain'],items:{}});g.vision.fill(2);
 const fin=(type,x,z)=>{const b=g.makeBld(type,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 const store=fin('warehouse',0,30),hearth=fin('hearth',12,30);g.rebuildWalk();
 for(let i=0;i<8;i++)fin('hut',-60+i*8,-10);g.rebuildWalk();
 for(let i=0;i<22;i++){const u=g.spawnUnit('worker',-6+i,26,0);u.order='idle';u.ageT=40000;}
 return{g,store,hearth,fin};}
const drive=(g,seconds,until=()=>false)=>{const end=g.state.time+seconds;while(g.state.time<end&&!until()){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);}};
const atStore=(g)=>{for(const u of g.state.units){const s=g.interactionSpot(u,g.state.buildings[0]);u.x=s.x;u.z=s.z;}};
const ready=g=>{initializeSurvival(g);g.tribe(0).survival.waterLiters=100;g.tribe(0).food=3000;g.tribe(0).wood=200;g.tribe(0).stone=60;};
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {personSkillCard} from '../src/game/skillRuntime.ts';
test('one flint axe order pays raw stone, knaps and finishes with Auto off',()=>{
 const {g,fin}=fixture(),w=fin('workshop',-20,30);g.rebuildWalk();ready(g);atStore(g);
 g.state.autoWorkEnabled=false;
 const issue=(cmd)=>applyEngineCommand(g,{...cmd,workplaceId:w.id},{selectedBuildingId:w.id,selectedUnitIds:[]});
 const order=issue({kind:'begin-production',recipe:'makeFlintAxe',cancelQueued:false});
 assert.equal(order.accepted,true,order.reason);
 const start=g.tribe(0).stone;
 drive(g,300,()=>g.tribe(0).items.flintAxe>=1);
 const p=g.state.production?.projects;
 assert.equal(g.tribe(0).items.flintAxe,1,JSON.stringify([p,g.state.batchOrders,g.tribe(0).items,g.state.time]));
 assert.equal(g.tribe(0).stone,start-3,JSON.stringify([p,g.state.production.metrics,g.tribe(0).items,g.state.buildingStores]));assert.equal(g.state.batchOrders.length,0);
 assert.ok(personSkillCard(g,g.state.units[0]).natural.strong);
 for(const item of ['stoneHoe','sled','spear']){
  const o=issue({kind:'equipment-order',item,cancel:false});assert.equal(o.accepted,true,o.reason);
  drive(g,160,()=>!g.state.equipmentOrders.length);assert.equal(g.state.equipmentOrders.length,0,JSON.stringify(g.state.equipmentOrders));
  drive(g,70);
 }
 assert.ok(g.state.units.some(u=>u.farmTool==='stoneHoe'));
 assert.ok(g.state.units.some(u=>u.haulage==='sled'));
});

test('a single wheeled cart order makes a sled and earns its own deliveries',()=>{
 const {g,fin}=fixture(),w=fin('workshop',-20,30);ready(g);atStore(g);
 g.state.autoWorkEnabled=false;
 g.state.trees.push({kind:'tree',id:g.id(),x:-30,z:20,y:4,amount:200,maxAmt:200,regenT:0,r:1});
 g.rebuildWalk();
 const result=applyEngineCommand(g,{kind:'equipment-order',item:'cart',cancel:false,workplaceId:w.id},{selectedBuildingId:w.id,selectedUnitIds:[]});
 assert.equal(result.accepted,true,result.reason);
 const carts=()=>g.state.units.filter(u=>u.haulage==='cart');
 drive(g,350,()=>carts().length>0);
 assert.equal(carts().length,1,JSON.stringify([g.state.equipmentOrders,g.state.cartUpgradeRequests,g.tribe(0).haulagePractice,g.state.units.filter(u=>u.haulage).map(u=>[u.order,u.carry,u.workReason,u.jobLock])]));
 assert.equal(g.tribe(0).haulagePractice,5);
 assert.equal(g.state.equipmentOrders.length,0);
});
for(const full of [true,false])test(full?'charcoal queues behind a busy hearth without paying twice':'copper smelting automatically makes its charcoal',()=>{
 const {g,fin,hearth}=fixture(),kiln=fin('kiln',-20,30);g.rebuildWalk();ready(g);atStore(g);
 g.state.autoWorkEnabled=false;
 const t=g.tribe(0);t.copperMetallurgyVersion=1;t.items.copperOre=8;t.copper=0;
 const issue=(recipe,b)=>applyEngineCommand(g,{kind:'begin-production',recipe,workplaceId:b.id,cancelQueued:false},{selectedBuildingId:b.id,selectedUnitIds:[]});
 if(full){
  const a=issue('makeCharcoal',hearth);assert.ok(a.accepted,a.reason);
  assert.match(productionIssue(g,'makeCharcoal',hearth.id),/All workplace slots/);
 }
 const logs=t.wood;
 const r=full?issue('makeCharcoal',hearth):issue('smeltCopper',kiln);
 assert.ok(r.accepted,r.reason);assert.equal(r.reason,'Queued');assert.equal(t.wood,logs);
 const done=()=>full?t.items.charcoal>=4:t.copper>=4;
 drive(g,650,done);
 assert.ok(done(),JSON.stringify([g.state.batchOrders,g.state.production?.projects.map(p=>[p.recipe,p.phase,p.blockedReason]),t.items,t.copper,productionIssue(g,'makeCharcoal',hearth.id),productionIssue(g,'smeltCopper',kiln.id)]));
 assert.equal(t.wood,logs-8);assert.equal(g.state.batchOrders.length,0);
});
test('stock plans refill after consumption and Stop cancels future work',()=>{
 const {g,hearth}=fixture();ready(g);atStore(g);g.state.autoWorkEnabled=false;
 const t=g.tribe(0);
 const set=plan=>applyEngineCommand(g,{kind:'begin-production',recipe:'makeCharcoal',workplaceId:hearth.id,plan},{selectedBuildingId:hearth.id,selectedUnitIds:[]});
 const keep={mode:'reserve',amount:2,priority:2};
 assert.ok(set(keep).accepted);drive(g,450,()=>t.items.charcoal>=2);assert.equal(t.items.charcoal,2);
 const wood=t.wood;drive(g,10);assert.equal(t.wood,wood);
 t.items.charcoal=0;drive(g,45,()=>t.wood<wood);assert.equal(t.wood,wood-8);
 assert.ok(set(null).accepted);assert.equal(g.state.batchOrders.length,0);
});
test('two cart clicks equip two different workers',()=>{
 const {g,fin}=fixture(),w=fin('workshop',-20,30);ready(g);atStore(g);g.rebuildWalk();
 g.state.autoWorkEnabled=false;g.tribe(0).haulagePractice=5;
 for(let i=0;i<2;i++)assert.ok(applyEngineCommand(g,{kind:'equipment-order',item:'cart',cancel:false,workplaceId:w.id},{selectedBuildingId:w.id,selectedUnitIds:[]}).accepted);
 const carts=()=>g.state.units.filter(u=>u.haulage==='cart');
 drive(g,550,()=>carts().length>=2);
 assert.equal(carts().length,2,JSON.stringify([g.state.equipmentOrders,g.state.cartUpgradeRequests]));
});
