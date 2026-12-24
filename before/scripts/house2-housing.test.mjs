// HOUSE2 (BT13-2 / BT13-5): manual play in a shared-routes world gets the same wide hut search as Auto (findOpenSpot gave null 30/30 from t4306 at a flat 50/50 population), the "build a hut" tip names real open ground,
// a village with 50 people no longer plans a dozen cooking hearths, and the Ages card no longer offers "Place hearth" while a hall or hearth is already going up.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{siteReachable}from'../src/game/settlements/siteReach.ts';
import{suggestSite}from'../src/game/siteSuggest.ts';
import{housingFullTip}from'../src/game/manualTips.ts';
import{planPlayerCookingHearth}from'../src/game/cerealProcessing.ts';
import{knowledgeReport}from'../src/game/knowledge.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=false;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:500,stone:200,seeds:100,food:1000,foodLots:{provisions:1000},cultivated:['grain'],items:{}});g.vision.fill(2);const store=g.makeBld('warehouse',0,30,0);store.build=1;store.hp=store.maxHp;g.state.buildings.push(store);g.rebuildWalk();return g;}
function pack(g){const camp=g.campOf(0);const keep=g.state.worldOptions;g.state.worldOptions={...keep};delete g.state.worldOptions.flowFieldVersion;let n=0;
 for(let i=0;i<400;i++){const s=g.findOpenSpot(camp.x,camp.z,'warehouse',0);if(!s)break;const b=g.makeBld('warehouse',s.x,s.z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);n++;}
 g.state.worldOptions=keep;return n;}
test('HOUSE2: with Auto OFF a packed near ring still gives a reachable hut site; the tip says where; default worlds stay as they were',()=>{
 const g=fixture(),camp=g.campOf(0),n=pack(g);assert.ok(n>5,'ring filled with '+n);
 assert.equal(g.state.autoWorkEnabled,false);
 let got=0;for(let i=0;i<20;i++){const s=g.findOpenSpot(camp.x,camp.z,'hut',0);if(s){got++;assert.ok(g.placementValid('hut',s.x,s.z,0));assert.ok(siteReachable(g,camp,s));}}
 assert.ok(got>=15,'manual widens: '+got+' of 20');
 const before=Math.random,calls=[0];Math.random=()=>{calls[0]++;return before();};let at;try{at=suggestSite(g,'hut');}finally{Math.random=before;}
 assert.ok(at&&g.placementValid('hut',at.x,at.z,0),'a suggested site');assert.equal(calls[0],0,'the suggestion draws no random numbers');
 g.state.units=[];for(let i=0;i<g.popCap(0)+2;i++)g.spawnUnit('worker',camp.x+(i%5),camp.z+Math.floor(i/5),0);
 const tip=housingFullTip(g,0);assert.match(tip,/Open ground for .* m .* of the camp/);
 const opts=g.state.worldOptions;g.state.worldOptions={...opts};delete g.state.worldOptions.flowFieldVersion;assert.equal(g.widenedOpenSpot(camp.x,camp.z,'hut',0),null,'default worlds: no widening');assert.equal(suggestSite(g,'hut'),null);
});
test('HOUSE2: fifty people get at most six cooking hearths however much raw food waits',()=>{
 const g=fixture();g.state.units=[];for(let i=0;i<50;i++)g.spawnUnit('worker',(i%8)*2,30+Math.floor(i/8)*2,0);
 Object.assign(g.tribe(0),{wood:900,stone:900,foodLots:{provisions:100,fish:3000},food:3100});
 let planned=0;for(let i=0;i<20;i++){g.state.time+=30;const before=g.state.buildings.filter(b=>b.type==='hearth').length;if(planPlayerCookingHearth(g)){planned++;for(const b of g.state.buildings)if(b.type==='hearth'){b.build=1;b.hp=b.maxHp;b.plannedCost=undefined;}}else if(g.state.buildings.filter(b=>b.type==='hearth').length!==before)assert.fail('count changed without a plan');}
 const hearths=g.state.buildings.filter(b=>b.type==='hearth'&&b.team===0).length;assert.ok(hearths>=2&&hearths<=6,'hearths '+hearths);
});
test('HOUSE2 (BT13-5): the Ages card says "going up" for a hall already planned, and offers a town hall site otherwise (not "hearth")',()=>{
 const g=fixture();const topics=knowledgeReport(g).topics,acts=topics.flatMap(t=>t.actions||[]).filter(a=>a.id==='place:townhall');
 assert.ok(acts.length>=1);for(const a of acts){assert.doesNotMatch(a.label,/hearth/i);assert.equal(a.blockedReason,null);}
 const h=g.makeBld('townhall',20,60,0);h.build=.2;g.state.buildings.push(h);
 for(const a of knowledgeReport(g).topics.flatMap(t=>t.actions||[]).filter(a=>a.id==='place:townhall')){assert.match(a.label,/going up/);assert.ok(a.blockedReason);}
});
import{autoDefenceBuildWants}from'../src/game/autoDefence.ts';
import{planAutoGrowth}from'../src/game/autoGrowth.ts';
test('HOUSE2 (BT13-3): a shared-routes Auto village of seven adults (age 1, wood and 72 stone in hand, guard due) gets its watchtower laid out; default worlds are unchanged',()=>{
 const g=fixture();g.state.autoWorkEnabled=true;g.state.units=[];for(let i=0;i<7;i++)g.spawnUnit('worker',(i%4)*2,30+Math.floor(i/4)*2,0);
 Object.assign(g.tribe(0),{wood:400,stone:72,food:3000,foodLots:{provisions:3000},age:1});g.state.time=5000;
 const house=g.makeBld('house',-30,50,0);house.build=1;house.hp=house.maxHp;g.state.buildings.push(house);g.rebuildWalk();
 assert.ok(autoDefenceBuildWants(g,0).includes('watchtower'),'tower wanted: '+JSON.stringify(autoDefenceBuildWants(g,0)));
 for(let i=0;i<10&&!g.state.buildings.some(b=>b.type==='watchtower');i++){g.state.time+=30;planAutoGrowth(g,0);for(const b of g.state.buildings){b.build=1;b.hp=b.maxHp;}}
 assert.ok(g.state.buildings.some(b=>b.type==='watchtower'&&b.team===0),'a watchtower stands in the plan');
 const d=fixture();d.state.autoWorkEnabled=true;delete d.state.worldOptions.flowFieldVersion;d.state.units=[];for(let i=0;i<7;i++)d.spawnUnit('worker',i,30,0);Object.assign(d.tribe(0),{wood:400,stone:72,age:1});d.state.time=5000;
 assert.deepEqual(autoDefenceBuildWants(d,0),[],'default worlds: nothing at seven adults');
});
