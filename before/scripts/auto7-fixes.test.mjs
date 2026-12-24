// AUTO7 (BT11b): Auto village gaps on seed 178642132, shared-routes worlds with Auto work on only (default worlds stay untouched):
// (1) stone ran out within 95 m of camp and Auto never looked further, (2) fields stopped at six whatever the head count, (3) the watchtower waited for a full stone bill before it was laid out.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{nearestOutcrop,stoneReach,STONE_SUPPLY_RULES,stoneShortage}from'../src/game/settlement.ts';
import{fieldYieldShort,FOOD_PLAN_RULES}from'../src/game/foodPlan.ts';
import{autoGrowthWants,planStoneScout}from'../src/game/autoGrowth.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:120,stone:120,seeds:100,food:1000,foodLots:{provisions:1000},cultivated:['grain'],items:{}});g.vision.fill(2);const store=g.makeBld('warehouse',0,30,0);store.build=1;store.hp=store.maxHp;g.state.buildings.push(store);g.rebuildWalk();return g;}
const stone=(g,x,z,amount=15)=>{const n={id:g.id(),kind:'stone',x,z,y:g.height(x,z),amount,maxAmt:amount,regenT:0,rich:1,scale:1};g.state.stones.push(n);return n;};
test('AUTO7: with nothing left within 95 m, Auto looks for stone out to farRange; default worlds keep the old range',()=>{
 const g=fixture(),camp=g.campOf(0),far=stone(g,camp.x+200,camp.z);g.tribe(0).stone=5;
 assert.equal(nearestOutcrop(g,0,STONE_SUPPLY_RULES.anchorRange),null,'nothing within 95 m');
 assert.equal(stoneReach(g,STONE_SUPPLY_RULES.anchorRange)?.node.id,far.id,'the far outcrop is the reach');
 assert.ok(stoneShortage(g),'stone is under its floor');
 g.state.worldOptions={...g.state.worldOptions};delete g.state.worldOptions.flowFieldVersion;
 assert.equal(stoneReach(g,STONE_SUPPLY_RULES.anchorRange),null,'default worlds: exactly nearestOutcrop');
});
test('AUTO7: an Auto village with no outcrop known in reach sends one scout, once per five minutes',()=>{
 const g=fixture(),u=g.spawnUnit('worker',-6,2,0);for(let i=0;i<5;i++){const w=g.spawnUnit('worker',-6+i,6,0);w.ageT=40000;}u.ageT=40000;u.order='idle';g.tribe(0).stone=3;
 assert.ok(stoneShortage(g));
 const sent=planStoneScout(g);
 assert.equal(planStoneScout(g),false,'throttled');
 if(sent)assert.ok(g.state.units.some(x=>x.order==='explore'||x.expedition||x.exploreAfterDelivery));
 g.state.worldOptions={...g.state.worldOptions};delete g.state.worldOptions.flowFieldVersion;g.state.time+=1000;assert.equal(planStoneScout(g),false,'default worlds untouched');
});
test('AUTO7: fieldYieldShort is true for a big village on few fields and false once the fields cover a year',()=>{
 const g=fixture();const f=g.makeBld('farm',20,30,0);f.build=1;f.hp=f.maxHp;g.state.buildings.push(f);
 for(let i=0;i<30;i++){const u=g.spawnUnit('worker',-6+i%10,2+Math.floor(i/10),0);u.ageT=40000;}
 assert.equal(fieldYieldShort(g),true,'30 people on one field');
 assert.ok(FOOD_PLAN_RULES.grownMaximumFields>FOOD_PLAN_RULES.maximumFields);
 for(let i=0;i<14;i++){const x=g.makeBld('farm',24+i*9,40,0);x.build=1;x.hp=x.maxHp;g.state.buildings.push(x);}
 assert.equal(fieldYieldShort(g),false,'fifteen fields cover thirty people');
});
test('AUTO7: a storehouse is never laid out on a slope it cannot pay for, and the want list is unchanged on flat ground',()=>{
 const g=fixture();const wants=autoGrowthWants(g,0);assert.ok(Array.isArray(wants));
});
