// FAM15: a storehouse beside a far field cluster (Auto, shared-routes worlds; switch FAM15_RULES.satelliteStore).
import {autoScope} from '../src/game/autoScope.ts';autoScope.startsNewBuildings=true; // legacy Auto growth planner under test (Boris 12-09: live default no longer starts new buildings)
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{FULL_HEARTHWILD_FLAGS}from'../src/game/startOptions.ts';
import{planSatelliteStore,FAM15_RULES,satelliteStoreAnchor}from'../src/game/autoGrowth.ts';
// This island's open ground ends about 25 m from the camp, so the only finished store stands 22 m one side of it and the fields 22 m the other (44 m apart, `gap` shrinks that).
function world(flow=true,gap=22){
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...(flow?FULL_HEARTHWILD_FLAGS:{})});g.enterIsland();g.setAutoWork(true);
 const home=g.campOf(0);
 for(let i=0;i<8;i++){const u=g.spawnUnit('worker',home.x-6+i%4,home.z+2+Math.floor(i/4),0);u.ageT=40000;}
 const t=g.tribe(0);t.food=4000;t.wood=800;t.stone=300;
 const hs=g.makeBld('hearth',home.x-gap,home.z,0);hs.build=1;g.state.buildings.push(hs);
 for(const[dx,dz]of[[gap-6,0],[gap+6,-6],[gap+6,6]]){const b=g.makeBld('farm',home.x+dx,home.z+dz,0);b.build=1;g.state.buildings.push(b);}
 g.state.walkDirty=true;g.rebuildWalk();
 return{g,home};
}
const count=g=>g.state.buildings.filter(b=>b.team===0&&b.type==='warehouse'&&b.hp>0).length;
test('FAM15: far field cluster gets a storehouse beside it',()=>{
 const{g,home}=world();const n=count(g);
 const a=satelliteStoreAnchor(g,0);assert.ok(a,'cluster is far from every store');
 if(!planSatelliteStore(g,0)){assert.fail('not placed (anchor '+JSON.stringify(a)+')');}
 assert.equal(count(g),n+1);
 const w=g.state.buildings.filter(b=>b.type==='warehouse').pop();assert.ok(Math.hypot(w.x-a.x,w.z-a.z)<=25);
 assert.ok(!planSatelliteStore(g,0),'one open at a time');
});
test('FAM15: near cluster, thin reserve, switch off and legacy world place nothing',()=>{
 {const{g}=world(true,8);assert.ok(!planSatelliteStore(g,0),'near fields');}
 {const{g}=world();g.tribe(0).food=5;assert.ok(!planSatelliteStore(g,0),'thin reserve');}
 {const{g}=world();FAM15_RULES.satelliteStore=false;try{const n=count(g);assert.ok(!planSatelliteStore(g,0));assert.equal(count(g),n);}finally{FAM15_RULES.satelliteStore=true;}}
 {const{g}=world(false);assert.ok(!planSatelliteStore(g,0),'legacy world');}
});
