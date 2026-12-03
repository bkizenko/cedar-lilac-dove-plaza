// POP1: the pop 50-90 Auto village: supply-entrance checks, water bank order, and the growth plateau at 43-55 people (seed 178642132). Shared-routes worlds only; default worlds untouched.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{supplyDrops,supplyApproach,supplyReached,atSupplyDrop}from'../src/game/campAnchor.ts';
import{birthReserveOpen,growthFoodNeed}from'../src/game/pantry.ts';
import{planPlayerFoodField,FOOD_PLAN_RULES}from'../src/game/foodPlan.ts';
import{spareBedsFor}from'../src/game/autoGrowth.ts';
import{growthLimit}from'../src/game/growthTip.ts';
import{reserveSeconds}from'../src/game/settlement.ts';import{validSurvivalState,tickSurvival}from'../src/game/survivalNeeds.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:120,stone:120,seeds:100,food:1000,foodLots:{provisions:1000},cultivated:['grain'],items:{}});g.vision.fill(2);const store=g.makeBld('warehouse',0,30,0);store.build=1;store.hp=store.maxHp;g.state.buildings.push(store);g.rebuildWalk();return g;}

const flow=g=>{g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};};
const noFlow=g=>{g.state.worldOptions={...g.state.worldOptions};delete g.state.worldOptions.flowFieldVersion;};
const put=(g,type,x,z)=>{const b=g.makeBld(type,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;return b;};
const original=(g,u)=>supplyDrops(g,u.team).some(d=>{const p=supplyApproach(g,u,d);return !!p&&supplyReached(g,u,d,p);});
test('POP1: atSupplyDrop answers exactly what the every-drop loop answered, at and away from storehouses, in both world kinds',()=>{
 const g=fixture();put(g,'warehouse',30,30);put(g,'townhall',-30,30);g.rebuildWalk();
 const u=g.spawnUnit('worker',0,0,0);let yes=0,no=0;
 for(const kind of['flow','default'])for(let x=-45;x<=45;x+=1.5)for(let z=15;z<=45;z+=1.5){
  kind==='flow'?flow(g):noFlow(g);u.x=x;u.z=z;g.approachCache?.delete?.(u);
  const want=original(g,u),got=atSupplyDrop(g,u);assert.equal(got,want,kind+' at '+x+','+z);want?yes++:no++;
 }
 assert.ok(yes>20&&no>100,'both answers occur: '+yes+'/'+no);
});
test('POP1: the 300 s birth reserve opens only in shared-routes worlds holding twice the family food floor',()=>{
 const g=fixture();flow(g);const need=()=>500;
 assert.equal(birthReserveOpen(g,0,480,0,need),true,'480 s always opens');
 assert.equal(birthReserveOpen(g,0,320,1000,need),true,'rich larder: 300 s');
 assert.equal(birthReserveOpen(g,0,320,999,need),false,'under twice the floor');
 assert.equal(birthReserveOpen(g,0,299,5000,need),false,'never under 300 s');
 noFlow(g);assert.equal(birthReserveOpen(g,0,320,5000,need),false,'default worlds keep 480 s');
});
test('POP1: growthLimit names the reserve gate by the same rule as attemptBirth',()=>{
 const g=fixture();flow(g);put(g,'hut',10,30);put(g,'hearth',0,36);for(let i=0;i<8;i++){const u=g.spawnUnit('worker',i,32,0);u.ageT=40000;}
 const t=g.tribe(0);t.food=1500;t.foodLots={provisions:1500};
 const res=reserveSeconds(g,0),need=growthFoodNeed(g,0);
 const open=res>=480||(res>=300&&t.food>=2*need);
 assert.equal(growthLimit(g,0).kind==='reserve',!open,'res '+res+' need '+need+' kind '+growthLimit(g,0).kind);
 noFlow(g);assert.equal(growthLimit(g,0).kind==='reserve',res<480);
});
test('POP1: a grown Auto village keeps laying fields past 14 while its fields cover less than a year of eating; default worlds keep their cap',()=>{
 const g=fixture();flow(g);g.state.time=60;
 for(let i=0;i<60;i++){const u=g.spawnUnit('worker',-20+i%20,2+Math.floor(i/20),0);u.ageT=40000;}
 for(let i=0;i<14;i++)put(g,'farm',-60+i*9,60).fertility=.2; // tired fields: the year's yield is short of 60 mouths
 assert.ok(FOOD_PLAN_RULES.grownPeoplePerField>0&&FOOD_PLAN_RULES.hardFieldCap>FOOD_PLAN_RULES.grownMaximumFields);
 const before=g.state.buildings.filter(b=>b.type==='farm').length;
 const placed=planPlayerFoodField(g);
 const after=g.state.buildings.filter(b=>b.type==='farm').length;
 assert.equal(placed,after>before);
 assert.ok(placed,'60 people on 14 fields: a fifteenth is laid');
 const g2=fixture();noFlow(g2);g2.state.time=60;
 for(let i=0;i<60;i++){const u=g2.spawnUnit('worker',-20+i%20,2+Math.floor(i/20),0);u.ageT=40000;}
 for(let i=0;i<6;i++)put(g2,'farm',-60+i*9,60).fertility=.2;
 assert.equal(planPlayerFoodField(g2),false,'default worlds: capped at six');
});
test('POP1: spare beds scale with the village in shared-routes worlds only',()=>{
 const g=fixture();flow(g);for(let i=0;i<64;i++){const u=g.spawnUnit('worker',-20+i%20,2+Math.floor(i/20),0);u.ageT=40000;}
 assert.equal(spareBedsFor(g,0),Math.ceil(g.popNow(0)/10));assert.ok(spareBedsFor(g,0)>=6);
 noFlow(g);assert.equal(spareBedsFor(g,0),3);
});
test('POP1: a stocked shared-routes village gets extra birth rounds per clock tick; default worlds get one',()=>{
 const run=(isFlow)=>{const g=fixture();isFlow?flow(g):noFlow(g);
  for(let i=0;i<16;i++)put(g,'hut',-90+i*12,50);put(g,'hearth',0,36);put(g,'hearth',8,36);put(g,'hearth',-8,36);put(g,'hearth',16,36);
  for(let i=0;i<40;i++){const u=g.spawnUnit('worker',-20+i%20,2+Math.floor(i/20),0);u.ageT=40000;}
  const t=g.tribe(0);t.food=20000;t.foodLots={provisions:20000};t.alive=true;g.state.birthT=0;
  const before=g.popNow(0);const lim=growthLimit(g,0).kind+' cap'+g.popCap(0)+' res'+Math.round(reserveSeconds(g,0));g.tickPeople(.1);last=lim;return g.popNow(0)-before;};let last='';
 const f=run(true),d=run(false);
 assert.ok(f>d,'flow '+f+' vs default '+d+' '+last);assert.ok(f<=4);assert.ok(d<=1);
});
test('POP1: a society founded after the world was made gets a survival stock in shared-routes worlds, so the save validates; default worlds are untouched',()=>{
 const g=fixture();flow(g);const t=g.tribe(1);delete t.survival;g.state.survivalVersion=1;
 assert.equal(validSurvivalState(g.state),false,'a tribe without a stock makes the state invalid');
 tickSurvival(g,.1);
 assert.ok(t.survival&&t.survival.waterLiters>=0);assert.equal(validSurvivalState(g.state),true);
 const g2=fixture();noFlow(g2);delete g2.tribe(1).survival;g2.state.survivalVersion=1;tickSurvival(g2,.1);assert.equal(g2.tribe(1).survival,undefined,'default worlds keep their old behaviour');
});
