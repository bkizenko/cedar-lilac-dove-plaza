// COLD2: deep-winter exposure. Work stays within reach of a hearth in the coldest weeks, a far wood/stone crew gets a satellite hearth in autumn, cold callers reach farther hearths,
// and a bounded crew hunts for hides while many are bare even with a full larder. Shared-routes Auto worlds only; default worlds are untouched.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{deepCold,coldTaskTooFar,satelliteAnchor,COLD_ROUTINE_RULES,hearthsOf}from'../src/game/coldRoutine.ts';import{planSatelliteHearth}from'../src/game/autoGrowth.ts';
import{initializeSurvival,tickSurvival,COLD_SEEK_RULES}from'../src/game/survivalNeeds.ts';
function fixture(temp=12,{auto=true,flow=1}={}){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=auto;if(flow)g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:flow};else if(g.state.worldOptions)delete g.state.worldOptions.flowFieldVersion;g.state.survivalVersion=1;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:120,stone:120,seeds:100,food:1000,foodLots:{provisions:1000},cultivated:['grain'],items:{}});g.vision.fill(2);
 g.clockState=(c=>()=>({...c(),weather:`Clear · ${temp}°C`}))(g.clockState.bind(g));
 const store=g.makeBld('warehouse',30,0,0);store.build=1;store.hp=store.maxHp;g.state.buildings.push(store);g.rebuildWalk();initializeSurvival(g);return{g,store};}
const build=(g,t,x,z=0)=>{const b=g.makeBld(t,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.rebuildWalk();return b;};
const tree=(g,x,z)=>{const t={id:g.id(),kind:'tree',x,z,y:4,amount:40,maxAmt:40,regenT:0,rich:1,scale:1};g.state.trees.push(t);return t;};
const worker=(g,x,z)=>{const u=g.spawnUnit('worker',x,z,0);u.order='idle';u.ageT=40000;u.carry=0;u.garment={item:'skinClothes',condition:1};return u;};
const work=(g,u)=>{g.workBoard.reset();u.workCheckAt=0;g.workBoard.assign(g,u);};
test('COLD2: deepCold needs Auto, shared routes, survival and a displayed air temperature at or below the line',()=>{
 assert.equal(deepCold(fixture(-3).g),true);assert.equal(deepCold(fixture(COLD_ROUTINE_RULES.deepCelsius).g),true);assert.equal(deepCold(fixture(COLD_ROUTINE_RULES.deepCelsius+1).g),false);
 assert.equal(deepCold(fixture(-3,{auto:false}).g),false);assert.equal(deepCold(fixture(-3,{flow:0}).g),false);
});
test('COLD2: coldTaskTooFar: beyond reach waits, except thin-larder food and short-fuel wood',()=>{
 const{g}=fixture(-3);const h=build(g,'hearth',0,0),far=COLD_ROUTINE_RULES.reachMetres+5;
 assert.equal(coldTaskTooFar([h],far,0,'wood',900,false),true);assert.equal(coldTaskTooFar([h],far-10,0,'wood',900,false),false);assert.equal(coldTaskTooFar([h],far,0,'stone',900,false),true);
 assert.equal(coldTaskTooFar([h],far,0,'food',100,false),false);assert.equal(coldTaskTooFar([h],far,0,'food',900,false),true);assert.equal(coldTaskTooFar([h],far,0,'wood',900,true),false);assert.equal(coldTaskTooFar([],far,0,'wood',900,false),false,'no hearth: no rule');
});
test('COLD2: in deep cold an Auto hand does not take a far tree; in mild weather, with a satellite hearth, with thin fuel, locked, or Auto off it does',()=>{
 const run=(temp,setup=()=>{},opt)=>{const{g}=fixture(temp,opt);build(g,'hearth',60,0);const t=tree(g,170,0),u=worker(g,150,0);setup(g,u,t);work(g,u);return{u,t};};
 const cuts=r=>r.u.order==='gather'&&r.u.node===r.t;
 assert.equal(cuts(run(-3)),false,'deep cold: the far tree waits');
 assert.equal(cuts(run(12)),true,'mild: it is cut');
 assert.equal(cuts(run(-3,g=>build(g,'hearth',165,0))),true,'a satellite hearth by the tree brings it into reach');
 assert.equal(cuts(run(-3,g=>{g.tribe(0).wood=10;})),true,'short of firewood the far logs are still cut');
 assert.equal(cuts(run(-3,(g,u)=>{u.jobLock=true;u.job='wood';})),true,'a player-locked job is never held back');
 const{g}=fixture(-3);build(g,'hearth',60,0);const near=tree(g,75,0),u=worker(g,80,0);work(g,u);assert.equal(u.order,'gather');assert.equal(u.node,near,'a tree beside the hearth is fine in deep cold');
});
test('COLD2: a hand with nothing in reach stays put in deep cold instead of searching unknown ground, and searches in mild weather',()=>{
 for(const[temp,expect]of[[-3,false],[12,true]]){const{g}=fixture(temp);build(g,'hearth',60,0);const u=worker(g,50,0);g.workBoard.reset();g.tribe(0).wood=10;g.tribe(0).food=100;work(g,u);assert.equal(u.order==='explore',expect&&u.order==='explore',`temp ${temp}`);if(!expect)assert.notEqual(u.order,'explore');}
});
test('COLD2: autumn satellite hearth beside the busiest far wood crew; none in summer, near a hearth, below the crew minimum, or beyond two',()=>{
 const set=(temp=6,crew=2,at=190)=>{const{g}=fixture(temp);build(g,'hearth',20,0);const t=tree(g,at,10);for(let i=0;i<crew;i++){const u=worker(g,at-3,10+i);u.order='gather';u.node=t;u.job='wood';}return{g,t};};
 {const{g,t}=set();const a=satelliteAnchor(g);assert.ok(a);assert.ok(Math.hypot(a.x-t.x,a.z-t.z)<2);const n=g.state.buildings.length;assert.equal(planSatelliteHearth(g),true);assert.equal(g.state.buildings.length,n+1);const h=g.state.buildings.at(-1);assert.equal(h.type,'hearth');assert.ok(Math.hypot(h.x-t.x,h.z-t.z)<=30);
  assert.equal(satelliteAnchor(g),null,'one unfinished hearth: wait for it');h.build=1;h.hp=h.maxHp;assert.equal(satelliteAnchor(g),null,'the crew is now inside the new hearth reach');}
 assert.equal(satelliteAnchor(set(20).g),null,'summer');assert.equal(satelliteAnchor(set(6,1).g),null,'one hand is not a crew');assert.equal(satelliteAnchor(set(6,2,60).g),null,'within reach of the camp hearth');
 {const{g}=set();g.state.autoWorkEnabled=false;assert.equal(satelliteAnchor(g),null);}
 {const{g}=set();g.tribe(0).wood=5;assert.equal(planSatelliteHearth(g),false,'cannot pay');}
});
test('COLD2: a cold gatherer 300 m from a lit hearth is called in (was 240 m); a brief chill and Auto off are left alone',()=>{
 for(const[auto,expect]of[[true,'hold'],[false,'gather']]){const{g}=fixture(-3,{auto});const h=build(g,'hearth',0,60);const u=worker(g,0,360);u.order='gather';u.coldSeconds=COLD_SEEK_RULES.gathererSeconds+5;tickSurvival(g,.1);assert.equal(u.order,expect,`auto ${auto}`);}
});
