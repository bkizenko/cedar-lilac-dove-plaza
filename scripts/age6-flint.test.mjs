// AGE6: flint for the Stone Age (item kind, knapping recipe, flint axe/pick, Auto behaviour, trade, rival stock). Every effect is behind AGE6_RULES and a shared-routes world.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{AGE6_RULES,age6On}from'../src/game/ladder/age6.ts';import{tickAutoFlint,flintBuildWanted,flintStep,flintToolWant,toolsLacking}from'../src/game/autoFlint.ts';import{autoGrowthWants}from'../src/game/autoGrowth.ts';
import{productionIssue}from'../src/game/production.ts';import{initializeSurvival}from'../src/game/survivalNeeds.ts';import{WORK_TOOLS,workToolSpeed}from'../src/game/workTools.ts';
import{tradeKindsFor,tradeNeed,tradeSurplus,TRADE_GOODS}from'../src/game/tradeNeeds.ts';import{tickAge6Goods}from'../src/game/age6Rivals.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.livestock=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.survivalVersion=1;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:200,stone:120,seeds:100,food:1500,foodLots:{provisions:1500},cultivated:['grain'],items:{}});g.vision.fill(2);
 const fin=(type,x,z)=>{const b=g.makeBld(type,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 const store=fin('warehouse',0,30),hearth=fin('hearth',12,30);g.rebuildWalk();
 for(let i=0;i<8;i++)fin('hut',-60+i*8,-10);g.rebuildWalk();
 for(let i=0;i<22;i++){const u=g.spawnUnit('worker',-6+i,26,0);u.order='idle';u.ageT=40000;}
 return{g,store,hearth,fin};}

/** n of the first workers are woodcutters ('tree') or miners ('stone') on a real node, holding no tool. */
function gatherers(g,n,kind='tree',from=0){const node={kind,id:g.id(),x:-30,z:20,y:4,amount:200,maxAmt:200,regenT:0,r:1};(kind==='tree'?g.state.trees:g.state.stones).push(node);
 for(let i=from;i<from+n;i++){const u=g.state.units[i];u.order='gather';u.node=node;delete u.workTools;}return node;}
const DEFAULTS={...AGE6_RULES};
test('AGE6: shipped defaults: flint chain on and Auto on (measured no worse than AGE6_OFF on two seeds, see age6.ts), rival stock off',()=>{assert.equal(DEFAULTS.flint,true);assert.equal(DEFAULTS.auto,true);assert.equal(DEFAULTS.rivals,false);});
AGE6_RULES.auto=true;AGE6_RULES.rivals=true; // the behaviour tests below exercise the switched-on paths
const drive=(g,seconds,until=()=>false)=>{const end=g.state.time+seconds;while(g.state.time<end&&!until()){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);}};
const off=fn=>{const was={...AGE6_RULES};for(const k of['flint','auto','rivals'])AGE6_RULES[k]=false;try{return fn();}finally{Object.assign(AGE6_RULES,was);}};
const atStore=(g)=>{for(const u of g.state.units){const s=g.interactionSpot(u,g.state.buildings[0]);u.x=s.x;u.z=s.z;}};
const ready=g=>{initializeSurvival(g);g.tribe(0).survival.waterLiters=100;g.tribe(0).food=3000;g.tribe(0).wood=200;g.tribe(0).stone=60;};

test('AGE6: flint tools are faster than the stone ones and wear slower; flint sits between stone and copper',()=>{
 assert.ok(WORK_TOOLS.flintAxe.speed>WORK_TOOLS.stoneAxe.speed&&WORK_TOOLS.flintAxe.speed<WORK_TOOLS.copperAxe.speed);
 assert.ok(WORK_TOOLS.flintPick.speed>WORK_TOOLS.stonePick.speed&&WORK_TOOLS.flintPick.speed<WORK_TOOLS.copperPick.speed);
 assert.ok(WORK_TOOLS.flintAxe.lifeSeconds>WORK_TOOLS.stoneAxe.lifeSeconds);
});
test('AGE6: knapping needs a finished crafting shelter and quarried stone, and only exists in shared-routes worlds',()=>{
 const{g,fin}=fixture();const w=fin('workshop',-20,30);g.rebuildWalk();ready(g);atStore(g);const u=g.state.units[0];
 assert.equal(age6On(g),true);assert.equal(productionIssue(g,'knapFlint',w.id,u.id),null,String(productionIssue(g,'knapFlint',w.id,u.id)));
 assert.equal(productionIssue(g,'makeFlintAxe',w.id,u.id)==null,false,'no flint held: the axe waits for flint');
 g.tribe(0).items={flint:2};assert.equal(productionIssue(g,'makeFlintAxe',w.id,u.id),null);
 g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:0};assert.match(productionIssue(g,'knapFlint',w.id,u.id),/no flint/);assert.match(productionIssue(g,'makeFlintPick',w.id,u.id),/no flint/);
});
test('AGE6 (disabled case): with the AGE6_RULES switches off nothing about flint exists',()=>{
 const{g,fin}=fixture();const w=fin('workshop',-20,30);g.rebuildWalk();ready(g);const u=g.state.units[0];g.tribe(0).items={flint:5};gatherers(g,2);
 off(()=>{assert.equal(age6On(g),false);assert.match(productionIssue(g,'knapFlint',w.id,u.id),/no flint/);assert.match(productionIssue(g,'makeFlintAxe',w.id,u.id),/no flint/);
  assert.equal(flintBuildWanted(g),null);assert.equal(flintStep(g),'makeFlintAxe');// the pure step reader ignores the switch, the tick does not
  g.tribe(0).items={};g.state.buildings=g.state.buildings.filter(b=>b.type!=='workshop');assert.equal(tradeKindsFor(g).includes('flint'),false);
  g.tribe(0).stone=60;tickAutoFlint(g);drive(g,30);assert.equal((g.state.production?.projects||[]).length,0,'no batch starts');
  g.state.time=1000;tickAge6Goods(g);assert.equal(g.state.tribes.some(t=>t.id!==0&&(t.items?.flint||0)>0),false,'rivals knap nothing');});
});
test('AGE6: default worlds (flowFieldVersion 0) see no flint trade good and Auto wants no shelter',()=>{
 const{g}=fixture();g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:0};ready(g);
 assert.equal(tradeKindsFor(g).includes('flint'),false);assert.equal(flintBuildWanted(g),null);assert.equal(autoGrowthWants(g,0).includes('workshop'),false);
});
test('AGE6: Auto lays out a crafting shelter once the larder is rich, and knaps flint then makes flint tools; stone is paid',()=>{
 const{g,fin}=fixture();ready(g);g.rebuildWalk();
 assert.equal(flintBuildWanted(g),null,'no woodcutter or miner lacks a tool: no shelter yet');const tree=gatherers(g,4);
 assert.equal(flintBuildWanted(g),'workshop');assert.ok(autoGrowthWants(g,0).includes('workshop'));
 g.tribe(0).survival.waterLiters=100;fin('workshop',-20,30);g.rebuildWalk();assert.equal(flintBuildWanted(g),null,'one shelter is enough');
 assert.equal(flintStep(g),'knapFlint');assert.equal(flintToolWant(g,'axe'),3);assert.equal(flintToolWant(g,'pickaxe'),0,'no miner lacks a pick');const stone0=g.tribe(0).stone;atStore(g);g.state.time+=10;
 tickAutoFlint(g);assert.equal((g.state.production.projects||[]).filter(p=>p.recipe==='knapFlint').length,1,'knapping batch started');
 const keep=()=>{for(let i=0;i<4;i++){const u=g.state.units[i];u.order='gather';u.node=tree;}};
 drive(g,400,()=>{keep();return(g.tribe(0).items.flintAxe||0)>=1;});const it=g.tribe(0).items;
 assert.ok((it.flintAxe||0)>=1,'a flint axe was made: '+JSON.stringify(it));assert.ok(g.tribe(0).stone<stone0,'stone was paid, not minted');
});
test('AGE6: the flint axe is consumed (drawn and worn) by a woodcutter: a worker takes it in preference to the stone axe',()=>{
 const{g}=fixture();const u=g.state.units[0];g.tribe(0).items={stoneAxe:1,flintAxe:1};
 const sp=workToolSpeed(g,u,'axe');assert.equal(sp,WORK_TOOLS.flintAxe.speed);assert.equal(u.workTools.axe.id,'flintAxe');assert.equal(g.tribe(0).items.flintAxe,0);assert.equal(g.tribe(0).items.stoneAxe,1);
});
test('AGE6: flint is a trade good: rivals hold stock, the player can sell the surplus, nobody needs it in a default world',()=>{
 const{g}=fixture();assert.equal(tradeKindsFor(g).includes('flint'),true);assert.ok(TRADE_GOODS.flint.worth>0);
 g.state.time=300;const rival=g.state.tribes.find(t=>t.id!==0&&t.alive);
 if(rival){for(let i=0;i<8;i++)g.spawnUnit('worker',rival.x??0,rival.z??0,rival.id);for(let i=0;i<20;i++){g.state.time=300*(i+1);rival.food=Math.max(rival.food||0,500);tickAge6Goods(g);}assert.ok((rival.items?.flint||0)>0,'rival knapped flint');assert.ok(tradeSurplus(g,rival.id,'flint')>=0);}
 g.tribe(0).items={flint:6};assert.equal(tradeNeed(g,0,'flint'),0);assert.equal(tradeSurplus(g,0,'flint'),6);
});

test('AGE6: flint tools are made only for hands that lack a flint-or-better tool',()=>{
 const{g,fin}=fixture();ready(g);fin('workshop',-20,30);g.rebuildWalk();g.tribe(0).items={flint:12};
 assert.equal(flintStep(g),null,'nobody cuts or mines: nothing to make');
 gatherers(g,3,'tree',0);gatherers(g,2,'stone',3);assert.equal(toolsLacking(g,'axe'),3);assert.equal(toolsLacking(g,'pickaxe'),2);
 assert.equal(flintStep(g),'makeFlintAxe');
 for(let i=0;i<3;i++)g.state.units[i].workTools={axe:{id:'copperAxe',left:300}};assert.equal(toolsLacking(g,'axe'),0,'a copper axe is better than flint');assert.equal(flintStep(g),'makeFlintPick');
 g.state.units[3].workTools={pickaxe:{id:'stonePick',left:300}};assert.equal(toolsLacking(g,'pickaxe'),2,'a stone pick is worse than flint');
 g.tribe(0).items={flint:12,copperPick:2};assert.equal(flintToolWant(g,'pickaxe'),0,'better picks already wait in the stores');assert.equal(flintStep(g),null);
});
test('AGE6: knapping holds off while an unpaid plan needs the stone, and needs a ready reserve of 450 s to start',()=>{
 const{g,fin}=fixture();ready(g);fin('workshop',-20,30);g.rebuildWalk();gatherers(g,3);g.tribe(0).items={};
 assert.equal(flintStep(g),'knapFlint');
 const site=g.makeBld('warehouse',-40,30,0);site.build=0;site.plannedCost={wood:60,stone:50};g.state.buildings.push(site);g.tribe(0).stone=14;
 assert.equal(flintStep(g),null,'stone is wanted by a plan that cannot be paid yet');
 g.tribe(0).stone=60;g.state.buildings.pop();assert.equal(flintStep(g),'knapFlint');
 g.tribe(0).food=100;g.tribe(0).foodLots={provisions:100};g.state.time+=10;atStore(g);tickAutoFlint(g);assert.equal((g.state.production?.projects||[]).length,0,'thin larder: no hand is pulled');
});
