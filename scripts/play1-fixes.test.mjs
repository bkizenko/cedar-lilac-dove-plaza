// PLAY1: BT10-1 (sites waiting for stone/wood drive labour), BT10-5 (growth and second-field tips), BT10-7 (guard hysteresis). Shared-routes worlds only; default worlds untouched.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';import{labourBoosts,labourFloors,siteNeeds}from'../src/game/autoLabour.ts';import{growthLimit,growthTips,GROWTH_TIP_RULES}from'../src/game/growthTip.ts';import{foodAlerts}from'../src/game/foodGuard.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=false;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;
 const u=g.spawnUnit('worker',0,30,0);return{g,u};}
const flow=g=>{g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.autoWorkEnabled=true;};
const put=(g,type,x,z)=>{const b=g.makeBld(type,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;return b;};
test('BT10-1: a site waiting for stone lifts the stone target to the plans\' cost, widens the crew and draws hands on a thinner larder',()=>{
 const{g,u}=fixture();flow(g);const t=g.tribe(0);Object.assign(t,{food:300,foodLots:{provisions:300}});u.order='idle';t.stone=20;t.wood=500;
 const site=put(g,'barracks',20,0);site.build=0;site.plannedCost={wood:10,stone:60,food:0,copper:0,iron:0};
 assert.equal(siteNeeds(g,0).stone,60);assert.ok(labourFloors(g).stone>=60,'target covers the plan');
 for(let i=0;i<9;i++){const m=g.spawnUnit('worker',-8+i,1,0);m.order=i<3?'gather':'idle';if(i<3)m.job='stone';}
 // 3 miners of 10 adults: over the 15% upkeep cap, under the 40% site cap
 let b=labourBoosts(g,u);assert.ok(b&&b.stone>0,'site crew cap is wider: '+JSON.stringify(b));
 site.plannedCost={wood:0,stone:0,food:0,copper:0,iron:0};t.stone=5;b=labourBoosts(g,u);assert.equal(b.stone,0,'with no site waiting the upkeep cap (15%) applies: 3 miners of 10 is over it');
 delete g.state.worldOptions.flowFieldVersion;assert.equal(labourBoosts(g,u),null,'default worlds are untouched');
});
test('BT10-5: growthLimit names the failing birth gate',()=>{
 const{g}=fixture();flow(g);const t=g.tribe(0);put(g,'hut',10,0);
 const cap=g.popCap(0);for(let i=g.popNow(0);i<cap;i++)g.spawnUnit('worker',i,2,0);
 assert.equal(growthLimit(g,0).kind,'housing');
});
test('BT10-5: with seed in store, a short field and falling food, manual play is told to plant another field; Auto is not',()=>{
 const{g}=fixture();flow(g);g.state.autoWorkEnabled=false;const t=g.tribe(0);t.cultivated=['grain'];t.seeds=34;t.food=300;
 put(g,'farm',12,0);
 for(let i=0;i<12;i++)g.spawnUnit('worker',i,3,0);
 g.state.time=1000;growthTips(g);
 g.state.time=1000+GROWTH_TIP_RULES.trendSeconds*.8;t.food=200;const tips=growthTips(g);
 assert.ok(tips.some(x=>/another field/.test(x)),JSON.stringify(tips));
 assert.ok(foodAlerts(g).some(x=>/another field/.test(x)),'it reaches the alert strip');
 g.state.autoWorkEnabled=true;assert.ok(!growthTips(g).some(x=>/another field/.test(x)),'Auto lays its own fields');
 delete g.state.worldOptions.flowFieldVersion;assert.ok(!foodAlerts(g).some(x=>/another field/.test(x)),'default worlds are untouched');
});
test('BT10-5: a stalled head count with a free bed and thin stores names the food gate',()=>{
 const{g}=fixture();flow(g);const t=g.tribe(0);put(g,'hut',10,0);put(g,'hut',14,0);put(g,'hearth',0,6);for(let i=0;i<4;i++)g.spawnUnit('worker',i,2,0);
 t.food=60;g.state.time=500;growthTips(g);g.state.time=500+GROWTH_TIP_RULES.stallSeconds+5;
 const l=growthLimit(g,0);const tips=growthTips(g);assert.ok(l.kind==='reserve'||l.kind==='food',JSON.stringify(l));assert.ok(tips.some(x=>/has not grown/.test(x)),JSON.stringify(tips));
});
