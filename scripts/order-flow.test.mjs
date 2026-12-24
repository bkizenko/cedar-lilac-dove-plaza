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
import {reviewEquipment} from '../src/game/equipmentOrders.ts';
import {availableInput,buildingStore} from '../src/game/buildingStores.ts';
function ironForge(){
 const {g,fin}=fixture(),forge=fin('forge',-20,30);
 g.state.units=g.state.units.slice(0,4);g.state.autoWorkEnabled=false;g.state.age=2;
 g.rebuildWalk();ready(g);atStore(g);
 const t=g.tribe(0);Object.assign(t,{age:2,iron:0,ironMetallurgyVersion:1,items:{ironOre:16,charcoal:10}});
 return {g,t,forge,issue:(cancel=false)=>applyEngineCommand(g,{kind:'equipment-order',item:'ironTools',workplaceId:forge.id,cancel})};
}
test('one iron tools order smelts ore, consolidates the bloom, then equips one worker with Auto off',async()=>{
 const {g,t,forge}=ironForge();
 const {siteChoices}=await import('../src/ui/hearth/settlementProductionModel.ts');
 const order=siteChoices(g,forge).find(row=>row.key==='ironTools');
 assert.match(order.cost,/8 iron ore.*5 charcoal/);
 assert.equal(applyEngineCommand(g,order.command).accepted,true);
 assert.equal(t.items.ironOre,16,'an unpaid request cannot spend stock');
 const runs=()=>g.state.production?.projects.filter(p=>p.workplace===forge.id)??[];
 drive(g,10,()=>runs().length>0);
 assert.deepEqual(runs().map(p=>p.recipe),['smeltIron'],JSON.stringify(g.state.equipmentOrders));
 assert.equal(t.iron,0);assert.equal(g.state.units.some(u=>u.farmToolWork),false);
 drive(g,300,()=>runs().some(p=>p.recipe==='consolidateIron'));
 assert.deepEqual(runs().map(p=>p.recipe),['smeltIron','consolidateIron'],JSON.stringify([runs(),g.state.equipmentOrders,t.items]));
 assert.equal(runs()[0].phase,'complete');assert.equal(t.iron,0);assert.equal(g.state.units.some(u=>u.farmToolWork),false);
 drive(g,350,()=>g.state.units.some(u=>u.farmTool==='ironTools'));
 assert.equal(g.state.units.filter(u=>u.farmTool==='ironTools').length,1,JSON.stringify([runs(),g.state.equipmentOrders]));
 assert.equal(g.state.equipmentOrders.length,0);assert.equal(runs().length,2);assert.ok(runs().every(p=>p.phase==='complete'));
 assert.equal(availableInput(g,forge,'ironOre'),8);assert.equal(availableInput(g,forge,'charcoal'),5);
 assert.equal(availableInput(g,forge,'ironBloom'),0);assert.equal(t.iron,0);
});
test('iron tools wait for knowledge and both heats of fuel, use bloom first and respect cancellation',()=>{
 const {g,t,forge,issue}=ironForge();
 delete t.ironMetallurgyVersion;assert.equal(issue().accepted,true);reviewEquipment(g);
 assert.match(g.state.equipmentOrders[0].reason,/Knowledge/);
 t.ironMetallurgyVersion=1;t.items.charcoal=4;reviewEquipment(g);
 assert.match(g.state.equipmentOrders[0].reason,/5 charcoal/);
 assert.equal(t.items.ironOre,16);assert.equal(t.items.charcoal,4);
 t.items.ironBloom=4;reviewEquipment(g);reviewEquipment(g);
 const runs=g.state.production.projects.filter(p=>p.workplace===forge.id);
 assert.deepEqual(runs.map(p=>p.recipe),['consolidateIron']);assert.equal(t.items.ironOre,16);assert.equal(t.items.charcoal,3);
 assert.equal(issue(true).accepted,true);assert.equal(g.state.equipmentOrders.length,0);
 drive(g,160,()=>runs[0].phase==='complete');
 assert.equal(t.iron,4,'paid work is delivered even after cancelling the tool');assert.equal(g.state.units.some(u=>u.farmToolWork||u.farmTool),false);
});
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

test('iron tools can start smelting while an old bloom remains trapped at a wreck', () => {
  const {g,t,forge,issue} = ironForge();
  const oldForge = g.makeBld('forge', -36, 30, 0);
  oldForge.hp = 0;
  g.state.buildings.push(oldForge);
  buildingStore(g, oldForge.id, true).outputs.ironBloom = 4;
  assert.equal(issue().accepted, true);
  reviewEquipment(g);
  assert.deepEqual(g.state.production?.projects.map(p => [p.recipe, p.workplace]),
    [['smeltIron', forge.id]]);
  assert.equal(t.items.ironOre, 8);
  assert.equal(buildingStore(g, oldForge.id).outputs.ironBloom, 4);
});
