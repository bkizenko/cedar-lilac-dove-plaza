// STAB2: BT8-1 clearing stall + builder rescue, BT8-2 water never starved by job locks, BT8-5 hearth spacing / tuber diagnosis, BT8-6 rescue respects stock cap.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';import{FULL_HEARTHWILD_FLAGS}from'../src/game/startOptions.ts';import{foodLimit}from'../src/game/foodLimit.ts';import{rescueNeeds}from'../src/game/idleRescue.ts';import{releaseSitePreparationWorker}from'../src/game/sitePreparation.ts';
function fixture(type='hut',treeAmount=2){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=false;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:120,stone:120,seeds:100,food:1000,foodLots:{provisions:1000},cultivated:['grain'],items:{}});g.vision.fill(2);const store=g.makeBld('warehouse',0,30,0);g.state.buildings.push(store);const u=g.spawnUnit('worker',-8,0,0);u.order='hold';const tree={id:g.id(),kind:'tree',x:0,z:0,y:4,amount:treeAmount,maxAmt:treeAmount,regenT:0,rich:1,scale:1};g.state.trees.push(tree);g.rebuildWalk();return{g,u,tree,store,type};}
function drive(g,seconds,done=()=>false){for(let i=0;i<seconds*5&&!done();i++){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);}return done();}
test('BT8-1: a clearing source nobody can reach is treated as cleared and the site is built',()=>{
 const{g,u,tree}=fixture('hut',2);g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};assert.equal(g.placeBuilding('hut',0,0),true,g.state.banner);const b=g.state.buildings.at(-1);
 const bush={...tree,id:g.id(),kind:'forage',x:1,z:0,amount:3,maxAmt:3};g.state.forage.push(bush);b.sitePreparation.resources.push({id:bush.id,kind:'forage',x:bush.x,z:bush.z,maxAmt:bush.maxAmt});
 const real=g.nearestWalk.bind(g);g.nearestWalk=(unit,x,z)=>Math.hypot(x-bush.x,z-bush.z)<.01?null:real(unit,x,z);
 assert.ok(drive(g,400,()=>b.sitePreparation.completedAt!==undefined),'clearing completed despite the unreachable bush: '+JSON.stringify(b.sitePreparation));
 assert.equal(bush.amount,0);
});
test('BT8-1b: a paid site nobody works on gets one builder even when every adult is Food-locked (Auto off)',()=>{
 const{g,u}=fixture('hut',1);const spare=g.spawnUnit('worker',-9,2,0);assert.equal(g.placeBuilding('hut',0,0),true,g.state.banner);const b=g.state.buildings.at(-1);
 for(const w of [u,spare]){releaseSitePreparationWorker(g,w);w.buildOrder=undefined;w.constructionQueue=undefined;Object.assign(w,{jobLock:true,job:'food',order:'hold',node:null});}
 assert.ok(drive(g,420,()=>g.state.units.some(w=>w.buildOrder===b.id||w.sitePreparationId===b.id)||g.finished(b)),'a builder was sent');
});
test('BT8-2: with every adult job-locked to Food and water at zero, one lends a trip to carry water (real new-game path, Auto off)',{timeout:600000},()=>{
 const g=new Game();g.reset(-1640543864,21,{difficulty:'normal',flowFieldVersion:1,...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.checkVictory=()=>{};g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};
 const people=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.maturesAt);assert.ok(people.length>=3);
 g.clearSelect();for(const u of people)u.selected=true;g.assignJob('food');assert.ok(people.every(u=>u.jobLock),'all locked');
 g.tribe(0).survival.waterLiters=0;let carried=false;
 for(let i=0;i<400&&!carried;i++){g.state.paused=false;g.state.encounter=undefined;g.step(.34);if(people.some(u=>u.waterWork))carried=true;}
 assert.ok(carried,'a locked person was sent for water');
});
test('BT8-5: hearths chosen by findOpenSpot keep their distance; tubers count as raw food in the Food tip diagnosis',()=>{
 const{g}=fixture('hut',1);g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.trees=[];g.rebuildWalk();const pos=[];
 for(let i=0;i<5;i++){const s=g.findOpenSpot(0,30,'hearth',0);assert.ok(s,'a spot exists');pos.push(s);const b=g.makeBld('hearth',s.x,s.z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}
 for(let i=0;i<pos.length;i++)for(let j=i+1;j<pos.length;j++)assert.ok(Math.hypot(pos[i].x-pos[j].x,pos[i].z-pos[j].z)>=8,'hearths '+i+','+j+' too close');
 const t=g.tribe(0);t.foodLots={tubers:393};t.food=393;const lim=foodLimit(g,0);assert.notEqual(lim.kind,'wild',lim.text);assert.ok(lim.raw>=393);
});
test('BT8-6: cold alone does not send cutters when the stores already hold plenty of logs',()=>{
 const{g}=fixture('hut',1);g.tribe(0).wood=900;g.state.time=g.state.time+1;for(const w of g.state.units)w.coldSeconds=30;
 const n=rescueNeeds(g);assert.equal(n.wood,0,JSON.stringify(n));
});
