// WOOL2: the Auto sheep chain gets a small stone supply (one free hand mines when stone is under the reserve) and its shearer is never a drafted spearman. Switch: WOOL2_RULES.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{tickAutoWool,woolBuildWanted,woolStep,woolRuntime,penPlan,reachableSheep}from'../src/game/autoWool.ts';import{autoGrowthWants}from'../src/game/autoGrowth.ts';
import*as hunt from'../src/game/hunting.ts';import{newFleece}from'../src/game/sheep.ts';import{productionIssue}from'../src/game/production.ts';import{reserveSeconds}from'../src/game/settlement.ts';import{atSupplyDrop}from'../src/game/campAnchor.ts';import{initializeSurvival}from'../src/game/survivalNeeds.ts';import{HERD}from'../src/game/husbandry.ts';
import{WOOL2_RULES}from'../src/game/autoWool.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.livestock=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.survivalVersion=1;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:200,stone:120,seeds:100,food:1500,foodLots:{provisions:1500},cultivated:['grain'],items:{}});g.vision.fill(2);
 const fin=(type,x,z)=>{const b=g.makeBld(type,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 const store=fin('warehouse',0,30),hearth=fin('hearth',12,30);g.rebuildWalk();
 for(let i=0;i<8;i++)fin('hut',-60+i*8,-10);g.rebuildWalk();
 for(let i=0;i<22;i++){const u=g.spawnUnit('worker',-6+i,26,0);u.order='idle';u.ageT=40000;}
 return{g,store,hearth,fin};}
const stone=(g,x,z,amount=15)=>{const n={id:g.id(),kind:'stone',x,z,y:g.height(x,z),amount,maxAmt:amount,regenT:0,rich:1,scale:1};g.state.stones.push(n);return n;};
const miners=g=>g.state.units.filter(u=>u.order==='gather'&&u.job==='stone').length;
const run=(g)=>{g.tribe(0).stone=0;g.state.time=1000;g.state.units.forEach(u=>{u.ageT=40000;});tickAutoWool(g);};
test('WOOL2: with a pen, no stone and a safe larder, one free hand is sent to the outcrop',()=>{
 const{g,fin}=fixture();fin('pen',40,30);stone(g,70,30);g.rebuildWalk();run(g);assert.equal(miners(g),1,'one miner');
});
test('WOOL2: switch off, no stone supply',()=>{
 const{g,fin}=fixture();fin('pen',40,30);stone(g,70,30);g.rebuildWalk();WOOL2_RULES.stone=false;try{run(g);}finally{WOOL2_RULES.stone=true;}assert.equal(miners(g),0);
 woolRuntime.on=false;try{run(g);}finally{woolRuntime.on=true;}assert.equal(miners(g),0,'woolRuntime off');
});
test('WOOL2: no hands come off food when the larder is thin, no mining at stock, default worlds untouched',()=>{
 let{g,fin}=fixture();fin('pen',40,30);stone(g,70,30);g.rebuildWalk();Object.assign(g.tribe(0),{food:5,foodLots:{provisions:5}});run(g);assert.equal(miners(g),0,'thin larder');
 ({g,fin}=fixture());fin('pen',40,30);stone(g,70,30);g.rebuildWalk();g.state.time=1000;g.tribe(0).stone=20;tickAutoWool(g);assert.equal(miners(g),0,'stock above reserve');
 ({g,fin}=fixture());fin('pen',40,30);stone(g,70,30);g.rebuildWalk();g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:0};run(g);assert.equal(miners(g),0,'default world');
});
test('WOOL2: a drafted spearman is not given the shearing job',()=>{
 const{g,fin}=fixture();const pen=fin('pen',40,30);g.rebuildWalk();
 const sp=g.state.units[0];sp.type='spearman';sp.militia=true;sp.order='hold';
 const sheep={id:g.id(),species:'sheep',x:40,y:4,z:30,facing:0,vx:0,vz:0,hp:10,maxHp:10,scale:1,adultScale:1,team:0,pen:pen.id,sex:'female',born:-99999,hunger:5,milk:0,pregnancy:0,fleece:newFleece(4)};g.state.livestock.push(sheep);
 g.state.time=1000;sheep.fleece.units=4;tickAutoWool(g);
 const w=g.state.units.filter(u=>u.husbandryWork&&u.husbandryWork.action==='shear');
 assert.ok(w.length===1&&w[0].type==='worker'&&!w[0].militia,'a worker shears: '+w.map(u=>u.type));
 assert.equal(sp.husbandryWork,undefined);
});
