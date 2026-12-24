import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';import{BUILDINGS}from'../src/game/constants.ts';import{planExpansion}from'../src/game/plotExpansion.ts';import{staffField}from'../src/game/fieldWork.ts';import{plotDragIntent}from'../src/game/plots.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.state.units=[];g.state.buildings=[g.makeBld('townhall',0,40,0)];for(const k of['trees','stones','forage','copper','iron','fish','wildlife'])g.state[k]=[];g.state.time=0;g.state.weather='clear';g.vision.fill(2);Object.assign(g.tribe(0),{wood:100,seeds:40,food:1200,cultivated:['grain']});g.rebuildWalk();return g;}
test('marking a paid field skips building labor without granting sown crops or food; expansion also stays unsown',()=>{const g=fixture(),t=g.tribe(0),before={food:t.food,wood:t.wood,seeds:t.seeds};assert.equal(g.placeBuilding('farm',30,40),true);const b=g.state.buildings.at(-1);assert.equal(b.build,1);assert.equal(b.plannedCost,undefined);assert.equal(b.crop.planted,0);assert.equal(b.crop.remaining,0);assert.equal(t.seeds,before.seeds-4);assert.equal(t.food,before.food);assert.equal(t.wood,before.wood);assert.ok(!g.state.units.some(u=>u.buildOrder===b.id));b.crop.planted=1;b.crop.tended=1;b.crop.remaining=30;assert.equal(planExpansion(g,b,'w'),true);assert.equal(b.expansion,undefined);assert.equal(b.w,BUILDINGS.farm.w*2);assert.equal(b.crop.planted,.5);assert.equal(b.crop.tended,.5);assert.equal(b.crop.remaining,30);assert.equal(t.seeds,before.seeds-8);});
test('missing seed stock does not create a construction plan or free field area',()=>{const g=fixture();g.tribe(0).seeds=0;const before=g.state.buildings.length;assert.equal(g.placeBuilding('farm',30,40),false);assert.equal(g.state.buildings.length,before);assert.match(g.state.banner,/seeds/);});
test('default-size fields and pens validate full footprints instead of only centres',()=>{const g=fixture();for(const type of['farm','pen']){const d=BUILDINGS[type];g.state.stones=[{id:999,kind:'stone',x:30+d.w/2-.2,z:40+d.d/2-.2,amount:400,maxAmt:400}];assert.match(g.placementIssue(type,30,40),/stone outcrop|Clear resources/);g.state.stones=[];g.state.trees=[{id:998,kind:'tree',x:30+d.w/2-.2,z:40+d.d/2-.2,amount:8,maxAmt:8}];assert.equal(g.placementIssue(type,30,40),null,type+' a tree inside the full footprint is paid-clearable, not a refusal');g.state.trees=[];} });
test('pointer jitter at a wide camera distance does not accidentally drag or shift plots',()=>{assert.equal(plotDragIntent({x:100,y:100},{x:103,y:101},{x:0,z:0},{x:12,z:4}),false);assert.equal(plotDragIntent({x:100,y:100},{x:110,y:100},{x:0,z:0},{x:12,z:4}),true);assert.equal(plotDragIntent(null,{x:110,y:100},{x:0,z:0},{x:12,z:4}),false);});
test('an actual generated nonflat field receives physical sowing and expands unsown without flattening',()=>{
 const g=new Game();g.reset(1,14,{size:1040,layout:'pangaea'});g.enterIsland();g.vision.fill(2);Object.assign(g.tribe(0),{seeds:40,cultivated:['grain'],food:1200});g.state.weather='clear';g.state.time=0;
 const bytes=Buffer.from(g.world.heights.buffer).toString('base64'),u=g.state.units.find(u=>u.team===0&&u.type==='worker'),camp=g.campOf(0);g.rebuildWalk();let site;
 for(let r=8;r<=180&&!site;r+=4)for(let n=0;n<32&&!site;n++){const a=n*Math.PI/16,x=camp.x+Math.cos(a)*r,z=camp.z+Math.sin(a)*r,w=BUILDINGS.farm.w,d=BUILDINGS.farm.d;
  const h=[g.height(x-w/2,z),g.height(x+w/2,z),g.height(x,z-d/2),g.height(x,z+d/2)],range=Math.max(...h)-Math.min(...h);
  if(range<.5||range>3||g.placementIssue('farm',x,z,0,{w:w*2,d})||!g.walkable(x,z)||!g.workBoard.connected(g,u.x,u.z,x,z))continue;site={x,z};
 }
 assert.ok(site,'generated natural slope with clear expandable footprint exists');assert.equal(g.placeBuilding('farm',site.x,site.z),true);const b=g.state.buildings.at(-1);u.selected=true;assert.ok(staffField(g,b)>0);assert.equal(u.node,b);let walked=0,last={x:u.x,z:u.z};
 for(let i=0;i<650&&b.crop.planted<.15;i++){g.step(.2);walked+=Math.hypot(u.x-last.x,u.z-last.z);last={x:u.x,z:u.z};}
 assert.ok(b.crop.planted>=.15,'real resident must walk and sow');assert.ok(walked>1);assert.equal(b.crop.remaining,0);const plantedArea=b.crop.planted*b.w*b.d,seeds=g.tribe(0).seeds;assert.equal(planExpansion(g,b,'w'),true);assert.equal(b.expansion,undefined);assert.ok(Math.abs(b.crop.planted*b.w*b.d-plantedArea)<1e-8);assert.equal(g.tribe(0).seeds,seeds-4);assert.equal(Buffer.from(g.world.heights.buffer).toString('base64'),bytes,'natural heightfield unchanged');console.log(JSON.stringify({seed:1,version:14,site,walkedMeters:walked,sownFractionBeforeExpansion:b.crop.planted*2,terrainUnchanged:true}));
});

test('rolling fields fit close beside other plots without flattening or overlap',()=>{
 const g=fixture(),d=BUILDINGS.farm;
 g.height=(x,z)=>15+2*Math.sin((x-30)/3)+.08*(z-40);
 assert.equal(g.placeBuilding('farm',30,40),true);
 assert.equal(g.placementIssue('farm',30+d.w-1e-9,40),null,'exact adjoining edges tolerate floating point noise');
 assert.match(g.placementIssue('farm',30+d.w-.25,40),/another building/);
 assert.equal(g.placeBuilding('farm',30+d.w+.5,40),true);
});

test('a compact storehouse fits between dry plots without clipping them or planned expansions',()=>{
 const g=fixture(),store=BUILDINGS.warehouse,field=BUILDINGS.farm;
 const left=g.makeBld('farm',30-(field.w+store.w)/2-.5,40,0);
 const right=g.makeBld('farm',30+(field.w+store.w)/2+.5,40,0);
 g.state.buildings.push(left,right);
 assert.equal(g.placementIssue('warehouse',30,40),null);
 assert.match(g.placementIssue('warehouse',30.6,40),/another building/);
 right.expansion={w:right.w+2,d:right.d};
 assert.match(g.placementIssue('warehouse',30,40),/another building/);
 delete right.expansion;
 assert.equal(g.placeBuilding('warehouse',30,40),true);
 assert.equal(g.state.buildings.at(-1).type,'warehouse');
});
