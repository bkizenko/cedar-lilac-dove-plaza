// CLOTH2: the Auto clothing pipeline sews in every season as soon as a pair of hides is in the stores, tries every free hand at the stores (not the six nearest the tailor),
// aims at worn-out garments as well as bare people, asks for more tailors as the bare headcount grows, walks bare hands to the stores in the cold months, and leaves default worlds alone.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{tickAutoClothing,garmentsToSew,autoClothingWanted,unclothed,AUTO_CLOTHING_RULES}from'../src/game/autoClothing.ts';import{calendar,yearSeconds}from'../src/game/settlement.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.survivalVersion=1;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:120,stone:120,seeds:100,food:1000,foodLots:{provisions:1000},cultivated:['grain'],items:{}});g.vision.fill(2);
 const store=g.makeBld('warehouse',0,30,0);store.build=1;store.hp=store.maxHp;g.state.buildings.push(store);const tailor=g.makeBld('tailor',0,-20,0);tailor.build=1;tailor.hp=tailor.maxHp;g.state.buildings.push(tailor);g.rebuildWalk();return{g,store,tailor};}
function person(g,store,n,atStore=true){const out=[];for(let i=0;i<n;i++){const u=g.spawnUnit('worker',-6+i,2,0);u.order='idle';u.ageT=40000;if(atStore){const s=g.interactionSpot(u,store);u.x=s.x;u.z=s.z;}out.push(u);}return out;}
const sewing=g=>(g.state.production?.projects||[]).filter(p=>p.recipe==='sewHideClothes'&&!['complete','lost'].includes(p.phase));
test('CLOTH2: a pair of hides is sewn at once in spring (not only in the cold months) by a hand standing at the stores, however far it is from the tailor',()=>{
 const{g,store}=fixture();const ps=person(g,store,4);g.tribe(0).items={rawHide:4};assert.equal(calendar(g).phase,0);
 assert.ok(garmentsToSew(g)>=4,'four bare people');tickAutoClothing(g);assert.equal(sewing(g).length,2,'one shelter, both work places used');assert.ok(ps.some(u=>u.productionProjectId));
});
test('CLOTH2: a bare person at the stores is dressed from stock, up to the per-review cap; worn-out garments count as bare',()=>{
 const{g,store}=fixture();const ps=person(g,store,10);g.tribe(0).items={skinClothes:20};
 for(const u of ps.slice(0,3))u.garment={item:'skinClothes',condition:.8};ps[3].garment={item:'skinClothes',condition:.05};
 assert.equal(unclothed(g),0,'stock covers everyone bare');tickAutoClothing(g);
 const worn=ps.filter(u=>u.garment&&u.garment.condition>.9).length;assert.equal(worn,7,'seven bare or worn-out people dressed (the 0.8 coats are left alone)');assert.equal(g.tribe(0).items.skinClothes,13);
});
test('CLOTH2: more tailors are asked for as the bare headcount grows, never more than the cap, and not while a site is open',()=>{
 const{g,store,tailor}=fixture();person(g,store,20);g.tribe(0).items={rawHide:6};
 assert.equal(autoClothingWanted(g),false,'hides for three sets: one shelter sews them in time');
 g.tribe(0).items={rawHide:40};assert.equal(autoClothingWanted(g),true,'twenty sets to sew are more than one shelter makes in half a year');
 for(let i=0;i<AUTO_CLOTHING_RULES.maxTailors-1;i++){const b=g.makeBld('tailor',0,-30-i*6,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}
 assert.equal(autoClothingWanted(g),false,'at the cap');g.state.buildings.pop();const open=g.makeBld('tailor',0,-60,0);open.build=.2;g.state.buildings.push(open);assert.equal(autoClothingWanted(g),false,'one site at a time');
 g.state.buildings.pop();g.tribe(0).items={rawHide:1};assert.equal(autoClothingWanted(g),false,'no hides for a set');
});
test('CLOTH2: a bare hand far from the stores is walked there in the cold months only, when garments are in stock',()=>{
 const{g,store}=fixture();const[u]=person(g,store,1,false);u.x=-60;u.z=40;g.tribe(0).items={skinClothes:3};
 tickAutoClothing(g);assert.equal(u.order,'idle','spring: left alone');
 g.state.time=yearSeconds(g)*.85;assert.equal(calendar(g).phase,3);g.tribe(0).items={skinClothes:3};
 tickAutoClothing(g);assert.equal(u.order,'move','winter: walking to the stores');assert.match(u.workReason,/stores for clothing/);
});
test('CLOTH2: default worlds (no shared routes) and Auto off are untouched',()=>{
 const{g,store}=fixture();const[u]=person(g,store,2);g.tribe(0).items={rawHide:4,skinClothes:2};
 g.state.autoWorkEnabled=false;assert.equal(tickAutoClothing(g),false);assert.equal(u.garment,undefined);
 g.state.autoWorkEnabled=true;delete g.state.worldOptions.flowFieldVersion;assert.equal(tickAutoClothing(g),false);assert.equal(autoClothingWanted(g),false);
});
