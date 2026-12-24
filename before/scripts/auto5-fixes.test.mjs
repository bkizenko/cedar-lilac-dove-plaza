// AUTO5: BT9-4 (boxed-in workplaces) and BT9-7 (starved wood and stone) on shared-routes worlds with Auto work on; default worlds stay untouched.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';import{spacingClear,entranceOpen,reviewSealedWorkplaces,rebuildWants,ENTRANCE_RULES}from'../src/game/entrances.ts';import{labourBoosts,labourFloors,stoneShort}from'../src/game/autoLabour.ts';import{autoGrowthWants}from'../src/game/autoGrowth.ts';
function fixture(type='hut',treeAmount=2){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=false;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:120,stone:120,seeds:100,food:1000,foodLots:{provisions:1000},cultivated:['grain'],items:{}});g.vision.fill(2);const store=g.makeBld('warehouse',0,30,0);g.state.buildings.push(store);const u=g.spawnUnit('worker',-8,0,0);u.order='hold';const tree={id:g.id(),kind:'tree',x:0,z:0,y:4,amount:treeAmount,maxAmt:treeAmount,regenT:0,rich:1,scale:1};g.state.trees.push(tree);g.rebuildWalk();return{g,u,tree,store,type};}
const flow=g=>{g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.autoWorkEnabled=true;};
const put=(g,type,x,z)=>{const b=g.makeBld(type,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;return b;};
test('BT9-4: spacing keeps a clear gap round every site and a wider one between homes and workplaces (shared-routes worlds only)',()=>{
 const{g}=fixture('hut',1);g.state.trees=[];flow(g);put(g,'hut',0,0);
 assert.equal(spacingClear(g,'hearth',3.2,0),false,'a hearth against a hut');
 assert.equal(spacingClear(g,'hut',4.4,0),false,'a hut beside a hut is fine on gap alone, but 4.4 m centre is under the 2.4 m gap');
 assert.equal(spacingClear(g,'hearth',9,0),true,'a hearth with room');
 put(g,'hearth',20,0);assert.equal(spacingClear(g,'hut',24.2,0),false,'a hut within the home-to-workplace gap of a hearth');assert.equal(spacingClear(g,'hut',29,0),true);
 g.state.worldOptions={...g.state.worldOptions};delete g.state.worldOptions.flowFieldVersion;assert.equal(spacingClear(g,'hearth',3.2,0),true,'default worlds keep the old placement');
});
test('BT9-4: findOpenSpot never rings a hearth with huts and every site it picks has an open entrance',()=>{
 const{g}=fixture('hut',1);g.state.trees=[];flow(g);g.rebuildWalk();const hearth=put(g,'hearth',-30,0);g.rebuildWalk();
 for(let i=0;i<14;i++){const type=i%3===0?'hearth':i%3===1?'hut':'smokehouse';const s=g.findOpenSpot(-30,0,type,0);if(!s)continue;put(g,type,s.x,s.z);g.rebuildWalk();}
 for(const b of g.state.buildings.filter(b=>b.type!=='warehouse'||true))assert.ok(entranceOpen(g,b),b.type+' at '+b.x+','+b.z+' is boxed in');
});
test('BT9-4: a workplace sealed for a minute is pulled down and laid out again; homes and open workplaces are left alone',()=>{
 const{g}=fixture('hut',1);g.state.trees=[];flow(g);const hearth=put(g,'hearth',0,0);const ring=[];for(const dx of[-4,0,4])for(const dz of[-4,0,4])if(dx||dz)ring.push(put(g,'hut',dx,dz));g.rebuildWalk();
 assert.equal(entranceOpen(g,hearth),false,'the ring seals the hearth');assert.equal(reviewSealedWorkplaces(g,0),null,'first sight only starts the clock');
 g.state.time+=ENTRANCE_RULES.sealSeconds+1;assert.equal(reviewSealedWorkplaces(g,0),'hearth');assert.equal(hearth.hp,0);assert.deepEqual(rebuildWants(g),['hearth']);assert.ok(ring.every(h=>h.hp>0),'homes stand');
 assert.equal(autoGrowthWants(g,0)[0],'hearth','the hearth is the first want');
 g.state.worldOptions={...g.state.worldOptions};delete g.state.worldOptions.flowFieldVersion;assert.equal(reviewSealedWorkplaces(g,0),null);assert.deepEqual(rebuildWants(g),[]);
});
test('BT9-7: under-floor wood and stone earn a bounded crew bonus; full stores, job locks and default worlds earn none',()=>{
 const{g,u}=fixture('hut',1);flow(g);const t=g.tribe(0);Object.assign(t,{food:1000,foodLots:{provisions:1000}});u.order='idle';
 t.wood=10;t.stone=5;let b=labourBoosts(g,u);assert.ok(b&&b.wood>0&&b.stone>0,JSON.stringify(b));assert.equal(stoneShort(g),true);
 t.wood=labourFloors(g).wood+1;t.stone=labourFloors(g).stone+1;assert.equal(labourBoosts(g,u),null);assert.equal(stoneShort(g),false);
 t.wood=10;u.jobLock=true;assert.equal(labourBoosts(g,u),null,'a player-locked hand is not drawn');u.jobLock=false;
 const mates=[];for(let i=0;i<7;i++){const m=g.spawnUnit('worker',-8+i,1,0);m.order='gather';m.job='wood';mates.push(m);}
 b=labourBoosts(g,u);assert.equal(b.wood,0,'wood crew is at its cap');
 delete g.state.worldOptions.flowFieldVersion;assert.equal(labourBoosts(g,u),null);assert.equal(stoneShort(g),false);
});

test('lumber search preserves the random stream and skips only unreachable tree offsets',()=>{
 const {g}=fixture(),original=Math.random;
 let draws=0;
 const seen=[];
 g.state.trees=[{amount:1,x:130,z:0},{amount:0,x:0,z:0},{amount:1,x:40,z:0}];
 g.placementValid=(type,x,z)=>{seen.push([type,x,z]);return true;};
 try{
  Math.random=()=>{draws++;return .5;};
  assert.deepEqual(g.findOpenSpot(0,0,'lumber',0),{x:34,z:0});
  assert.equal(draws,7);assert.deepEqual(seen,[['lumber',34,0]]);
 }finally{Math.random=original;}
});
