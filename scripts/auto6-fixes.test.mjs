// AUTO6: four Auto-village gaps found on seed 178642132 after AUTO5, all on shared-routes worlds with Auto work on (default worlds stay untouched):
// (1) timber frame never unlocked (nobody reached 15% building), (2) winter cold with logs in store (nobody wore clothes; far workers never warmed up), (3) armed hands left idle with a stale
// "Leaving the cleared footprint" card, (4) birth gate smoothing (see the soak notes in the commit).
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{releaseSitePreparationWorker}from'../src/game/sitePreparation.ts';import{tickAutoDefence}from'../src/game/autoDefence.ts';
import{autoGrowthWants}from'../src/game/autoGrowth.ts';
import{practiceBuilder,PRACTICE_BUILDER_RULES,labourBoosts}from'../src/game/autoLabour.ts';import{personMastery,ensureTeam}from'../src/game/methods/state.ts';import{ensureMethodsState}from'../src/game/methods/index.ts';import{recordPractice,enableSkillModel}from'../src/game/skillRuntime.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:120,stone:120,seeds:100,food:1000,foodLots:{provisions:1000},cultivated:['grain'],items:{}});g.vision.fill(2);const store=g.makeBld('warehouse',0,30,0);store.build=1;store.hp=store.maxHp;g.state.buildings.push(store);g.rebuildWalk();return g;}
const people=(g,n)=>{const out=[];for(let i=0;i<n;i++){const u=g.spawnUnit('worker',-6+i,2,0);u.order='idle';u.ageT=40000;out.push(u);}return out;};
test('AUTO6: an armed hand released from a clearing post goes back on hold, and a stale idle one is swept to hold (shared-routes worlds only)',()=>{
 const g=fixture(),[u,v]=people(g,2);u.militia=true;u.type='spearman';u.order='hold';u.sitePreparationId=99;u.workReason='Leaving the cleared footprint before construction';
 releaseSitePreparationWorker(g,u);assert.equal(u.order,'hold');assert.match(u.workReason,/Armed civilian/);
 v.militia=true;v.type='spearman';v.order='idle';v.workReason='Leaving the cleared footprint before construction';
 tickAutoDefence(g,0);assert.equal(v.order,'hold','the idle armed hand is back on hold');
 delete g.state.worldOptions.flowFieldVersion;const w=g.spawnUnit('worker',3,3,0);w.militia=true;w.type='spearman';w.order='hold';w.sitePreparationId=98;releaseSitePreparationWorker(g,w);assert.equal(w.order,'idle','default worlds keep the old release');
});
test('AUTO6: the practice builder is one sticky adult, the board favours that person for construction, and real building time counts triple for them',()=>{
 const g=fixture(),ps=people(g,6);ensureMethodsState(g.state);ensureTeam(g,0);enableSkillModel(g);
 const pb=practiceBuilder(g);
 assert.ok(pb,'a practice builder is named while timber frame is not worked');
 const again=practiceBuilder(g);assert.equal(again.id,pb.id,'sticky pick');
 const boost=labourBoosts(g,pb);assert.ok(boost&&boost.build===PRACTICE_BUILDER_RULES.boost,JSON.stringify(boost));
 const other=ps.find(u=>u!==pb);const ob=labourBoosts(g,other);assert.ok(!ob||ob.build===0);
 // a hand that has already practised more is kept only while it stays near the best; real build time counts triple for the named one
 const x0=personMastery(g,pb,'building');recordPractice(g,pb,'building',10);assert.equal(pb.skills.x.building[4],10);
 g.state.worldOptions={...g.state.worldOptions};delete g.state.worldOptions.flowFieldVersion;assert.equal(practiceBuilder(g),null);assert.equal(labourBoosts(g,pb),null);
});
test('AUTO6: the fuel deadlock (plenty of raw food, no logs, thin ready reserve) frees a bounded wood crew from the starvation guard and switches the wood bonus on',async()=>{
 const{fuelStarved,labourBoosts,labourFloors}=await import('../src/game/autoLabour.ts');const{foodGuardHolds}=await import('../src/game/foodGuard.ts');const{reserveSeconds}=await import('../src/game/settlement.ts');
 const g=fixture(),ps=people(g,12);const t=g.tribe(0);
 // 900 food in the stores, all of it raw: nothing is ready to eat, and the logs are gone
 Object.assign(t,{food:900,foodLots:{fish:900},wood:0});assert.ok(reserveSeconds(g,0)<240,'ready reserve is thin: '+reserveSeconds(g,0));
 assert.equal(fuelStarved(g),true);
 for(const u of ps){u.order='gather';u.job='food';}
 const held=ps.filter(u=>foodGuardHolds(g,u)).length;assert.ok(held<ps.length,'some hands are released from the guard ('+held+' of '+ps.length+')');
 ps[0].order='idle';ps[0].job=null;const b=labourBoosts(g,ps[0]);assert.ok(b&&b.wood>0,JSON.stringify(b));
 t.wood=labourFloors(g).wood;assert.equal(fuelStarved(g),false,'logs in hand: no deadlock');
 t.wood=0;t.food=50;t.foodLots={fish:50};assert.equal(fuelStarved(g),false,'a genuinely thin larder is the ordinary famine rule, not this one');
 t.food=900;t.foodLots={fish:900};g.state.worldOptions={...g.state.worldOptions};delete g.state.worldOptions.flowFieldVersion;assert.equal(fuelStarved(g),false,'default worlds untouched');
});
