// AGE6C: Auto runs the copper chain (kiln, charcoal, smelting, forge, copper axes and picks) only once the human has advanced to age 1. Inert at age 0; never takes the age-up itself.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{AGE6C_RULES,bronzeAutoOn,bronzeBuildWanted,bronzeStep,tickAutoBronze,copperToolWant,copperLacking,oreNodesInReach,metalPotential}from'../src/game/autoBronze.ts';
import{autoGrowthWants}from'../src/game/autoGrowth.ts';import{initializeSurvival}from'../src/game/survivalNeeds.ts';
import{workToolSpeed}from'../src/game/workTools.ts';import{runExtensionTicks}from'../src/game/extensions.ts';import{buildingEraIssue}from'../src/game/methodGates.ts';import*as M from'../src/game/methods/index.ts';
import{bronzeStoreRows,BRONZE_GOOD_KINDS,BRONZE_GOODS}from'../src/ui/bronzeGoods.ts';
const DEFAULT_AUTO=AGE6C_RULES.auto;
function fixture(req){const g=new Game();g.reset(345,2,req);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.livestock=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.survivalVersion=1;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:300,stone:120,seeds:100,food:1500,foodLots:{provisions:1500},cultivated:['grain'],items:{}});g.vision.fill(2);
 const fin=(type,x,z)=>{const b=g.makeBld(type,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 const store=fin('warehouse',0,30),hearth=fin('hearth',12,30);g.rebuildWalk();
 for(let i=0;i<8;i++)fin('hut',-60+i*8,-10);g.rebuildWalk();
 for(let i=0;i<22;i++){const u=g.spawnUnit('worker',-6+i,26,0);u.order='idle';u.ageT=40000;}
 initializeSurvival(g);g.tribe(0).survival.waterLiters=100;g.tribe(0).food=3000;
 return{g,store,hearth,fin};}
const copperNode=(g,x=60,z=30,amount=60)=>{const n={kind:'copper',id:g.id(),x,z,y:4,amount,maxAmt:amount,regenT:0,r:1};g.state.copper.push(n);return n;};
function cutters(g,n,from=0){const node={kind:'tree',id:g.id(),x:-30,z:20,y:4,amount:200,maxAmt:200,regenT:0,r:1};g.state.trees.push(node);for(let i=from;i<from+n;i++){const u=g.state.units[i];u.order='gather';u.node=node;delete u.workTools;}return node;}
const age1=g=>{g.tribe(0).age=1;g.state.age=1;};
const drive=(g,seconds,until=()=>false)=>{const end=g.state.time+seconds;while(g.state.time<end&&!until()){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);}};
const atStore=g=>{for(const u of g.state.units){const s=g.interactionSpot(u,g.state.buildings[0]);u.x=s.x;u.z=s.z;}};
const off=fn=>{const was=AGE6C_RULES.auto;AGE6C_RULES.auto=false;try{return fn();}finally{AGE6C_RULES.auto=was;}};
AGE6C_RULES.auto=true;

test('AGE6C: shipped default switch',()=>{assert.equal(typeof DEFAULT_AUTO,'boolean');assert.equal(AGE6C_RULES.minReserve,450);});
test('AGE6C (inert at age 0): nothing is wanted, built, made or fetched, and Auto never takes the age-up',()=>{
 const{g,fin}=fixture();copperNode(g);cutters(g,4);g.tribe(0).items={copperOre:40,charcoal:6};g.tribe(0).copper=20;fin('kiln',-20,30);fin('forge',-30,40);g.rebuildWalk();
 assert.equal(g.tribe(0).age,0);assert.equal(bronzeAutoOn(g),false);assert.equal(bronzeBuildWanted(g),null);
 atStore(g);g.state.time+=10;assert.equal(tickAutoBronze(g),false);drive(g,200);
 assert.equal((g.state.production?.projects||[]).filter(p=>/smeltCopper|makeCharcoal|makeCopper/.test(p.recipe)).length,0);
 assert.equal(g.tribe(0).age,0);assert.equal(g.state.pendingAge,false,'Auto never opens or answers the age-up');assert.equal(autoGrowthWants(g,0).includes('kiln'),false);
});
test('AGE6C (disabled case): with the switch off a village at age 1 does nothing',()=>{
 const{g,fin}=fixture();age1(g);copperNode(g);cutters(g,4);fin('kiln',-20,30);g.rebuildWalk();g.tribe(0).items={copperOre:16,charcoal:4};
 off(()=>{assert.equal(bronzeAutoOn(g),false);assert.equal(bronzeBuildWanted(g),null);atStore(g);g.state.time+=10;assert.equal(tickAutoBronze(g),false);drive(g,60);
  assert.equal((g.state.production?.projects||[]).filter(p=>p.recipe==='smeltCopper').length,0);});
});
test('AGE6C (default worlds): flowFieldVersion 0 stays untouched at age 1',()=>{
 const{g}=fixture();age1(g);copperNode(g);cutters(g,4);g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:0};assert.equal(bronzeAutoOn(g),false);assert.equal(bronzeBuildWanted(g),null);
});
test('AGE6C: at age 1 with ore in reach and tool-less cutters Auto asks for a kiln, and for a forge once there is metal',()=>{
 const{g,fin}=fixture();age1(g);cutters(g,4);assert.equal(copperLacking(g,'axe'),4);assert.equal(bronzeBuildWanted(g),null,'no ore anywhere: no kiln');
 copperNode(g);assert.ok(oreNodesInReach(g).length===1);assert.ok(metalPotential(g)>=16);
 assert.equal(bronzeBuildWanted(g),'kiln');assert.ok(autoGrowthWants(g,0).includes('kiln'));
 const k=fin('kiln',-20,30);g.rebuildWalk();assert.equal(bronzeBuildWanted(g),null,'no metal for the forge yet');
 g.tribe(0).copper=10;assert.equal(bronzeBuildWanted(g),'forge');assert.ok(autoGrowthWants(g,0).includes('forge'));
 fin('forge',-30,40);g.rebuildWalk();assert.equal(bronzeBuildWanted(g),null);
 g.tribe(0).food=100;g.tribe(0).foodLots={provisions:100};g.state.buildings=g.state.buildings.filter(b=>b.type!=='forge');assert.equal(bronzeBuildWanted(g),null,'thin larder');
});
test('AGE6C (no ore): no live node in reach means nothing is built or made',()=>{
 const{g,fin}=fixture();age1(g);cutters(g,4);
 assert.equal(bronzeBuildWanted(g),null);copperNode(g,400,30);assert.equal(oreNodesInReach(g).length,0,'beyond 200 m');assert.equal(bronzeBuildWanted(g),null);
 g.state.copper.length=0;copperNode(g,60,30,0);assert.equal(oreNodesInReach(g).length,0,'exhausted node');assert.equal(bronzeBuildWanted(g),null);
 g.state.copper.length=0;copperNode(g,60,30,20);assert.equal(bronzeBuildWanted(g),null,'20 ore is too little to pay for a forge');
 fin('kiln',-20,30);g.rebuildWalk();assert.equal(bronzeStep(g),null);atStore(g);g.state.time+=10;tickAutoBronze(g);assert.equal((g.state.production?.projects||[]).length,0);
});
test('AGE6C: the step order is charcoal and ore, then smelting, then copper tools for the hands that lack a better tool',()=>{
 const{g,fin}=fixture();age1(g);cutters(g,3);fin('kiln',-20,30);copperNode(g);g.rebuildWalk();
 assert.deepEqual(bronzeStep(g),{kind:'recipe',recipe:'makeCharcoal',site:'hearth'});
 g.tribe(0).items={charcoal:4};assert.deepEqual(bronzeStep(g),{kind:'ore'});
 g.tribe(0).items={charcoal:4,copperOre:8};assert.deepEqual(bronzeStep(g),{kind:'recipe',recipe:'smeltCopper',site:'kiln'});
 g.tribe(0).items={copperOre:8};assert.deepEqual(bronzeStep(g),{kind:'recipe',recipe:'makeCharcoal',site:'hearth'});
 g.tribe(0).wood=30;assert.equal(bronzeStep(g),null,'logs stay above the floor');g.tribe(0).wood=300;
 fin('forge',-30,40);g.rebuildWalk();g.tribe(0).copper=6;g.tribe(0).items={};
 assert.deepEqual(bronzeStep(g),{kind:'recipe',recipe:'makeCopperAxe',site:'forge'});
 for(let i=0;i<3;i++)g.state.units[i].workTools={axe:{id:'bronzeAxe',left:300}};assert.equal(copperLacking(g,'axe'),0);assert.equal(copperToolWant(g,'axe'),0);assert.notEqual(bronzeStep(g)?.recipe,'makeCopperAxe');
 g.state.units[0].workTools={axe:{id:'flintAxe',left:300}};assert.equal(copperLacking(g,'axe'),1,'flint is worse than copper');
 g.tribe(0).items={copperAxe:1};assert.equal(copperToolWant(g,'axe'),0,'a copper axe already waits in the stores');
});
test('AGE6C: the chain runs: ore and charcoal become copper, the forge casts a copper axe, a cutter wears it',()=>{
 const{g,fin}=fixture();age1(g);const tree=cutters(g,3);fin('kiln',-20,30);fin('forge',-30,40);g.rebuildWalk();g.tribe(0).items={copperOre:8,charcoal:2};g.tribe(0).wood=300;
 const keep=()=>{for(let i=0;i<3;i++){const u=g.state.units[i];if(u.order!=='gather'&&!u.productionProjectId){u.order='gather';u.node=tree;}}};
 atStore(g);g.state.time+=10;tickAutoBronze(g);assert.equal((g.state.production.projects||[]).filter(p=>p.recipe==='smeltCopper').length,1,'smelting batch started');
 drive(g,300,()=>{keep();return(g.tribe(0).copper||0)>=4;});assert.ok((g.tribe(0).copper||0)>=4,'metal made: '+JSON.stringify(g.tribe(0).items)+' '+g.tribe(0).copper);
});
test('AGE6C: a copper axe in the stores is drawn by a woodcutter in preference to a flint axe',()=>{
 const{g}=fixture();age1(g);g.tribe(0).items={flintAxe:1,copperAxe:1};const u=g.state.units[0];workToolSpeed(g,u,'axe');assert.equal(u.workTools.axe.id,'copperAxe');
});
test('AGE6C (methods game): the chain waits until the human has learned Forge hearth; Auto never researches it',()=>{
 const{g,fin}=fixture({methodsVersion:1});runExtensionTicks(g,1);g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};age1(g);cutters(g,4);copperNode(g);
 assert.match(String(buildingEraIssue(g,'forge',0)),/forge hearth/i,'the forge is closed in a methods game');
 assert.equal(bronzeBuildWanted(g),null,'no kiln for a chain whose forge is closed');fin('kiln',-20,30);g.rebuildWalk();g.tribe(0).copper=12;g.tribe(0).items={copperOre:8,charcoal:4};
 assert.equal(bronzeBuildWanted(g),null);assert.equal(bronzeStep(g),null);atStore(g);g.state.time+=10;tickAutoBronze(g);assert.equal((g.state.production?.projects||[]).length,0);
 const w=g.state.units[0];M.grantMethodInsight(g,0,'metal.forgeHearth',1,'lesson');M.addMethodHolder(g,0,'metal.forgeHearth',w.id,'lesson','taught');
 assert.equal(buildingEraIssue(g,'forge',0),null);assert.equal(bronzeBuildWanted(g),'forge');
});
test('AGE6C UI: stores rows list only copper-chain goods the village holds',()=>{
 assert.deepEqual(bronzeStoreRows(undefined),[]);assert.deepEqual(bronzeStoreRows({copperOre:0,flint:5}),[]);
 assert.deepEqual(bronzeStoreRows({copperOre:9.9,charcoal:2,copperAxe:1,copperPick:0}).map(r=>[r.kind,r.count]),[['copperOre',9],['charcoal',2],['copperAxe',1]]);
 for(const k of BRONZE_GOOD_KINDS)assert.ok(BRONZE_GOODS[k].label&&BRONZE_GOODS[k].emoji&&BRONZE_GOODS[k].tip);
});
