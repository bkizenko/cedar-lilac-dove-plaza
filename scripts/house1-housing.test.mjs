// HOUSE1 (BT12-2): a village whose 6-28 m ring is packed found no hut site 40 times in 40 and sat at its bed cap for 4000 s. Shared-routes Auto villages now look farther out (round the camp
// and round their other hearths and storehouses) for a site with a dry route home; default worlds and Auto-off villages are untouched.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{siteReachable}from'../src/game/settlements/siteReach.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:500,stone:200,seeds:100,food:1000,foodLots:{provisions:1000},cultivated:['grain'],items:{}});g.vision.fill(2);const store=g.makeBld('warehouse',0,30,0);store.build=1;store.hp=store.maxHp;g.state.buildings.push(store);g.rebuildWalk();return g;}
function pack(g){const camp=g.campOf(0);g.state.autoWorkEnabled=false;let n=0;
 // fill the near ring with finished stores until the ordinary ring has no room (Auto off: no widening)
 for(let i=0;i<400;i++){const s=g.findOpenSpot(camp.x,camp.z,'warehouse',0);if(!s)break;const b=g.makeBld('warehouse',s.x,s.z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);n++;}
 g.state.autoWorkEnabled=true;return n;}
test('HOUSE1: a packed near ring still gives Auto a reachable hut site farther out; Auto off and default worlds get none',()=>{
 const g=fixture(),camp=g.campOf(0),n=pack(g);assert.ok(n>5,'the ring was filled with '+n);
 g.state.autoWorkEnabled=false;let none=0;for(let i=0;i<20;i++)if(!g.findOpenSpot(camp.x,camp.z,'hut',0))none++;assert.equal(none,20,'Auto off: the old ring finds nothing');
 g.state.autoWorkEnabled=true;let got=0;for(let i=0;i<20;i++){const s=g.findOpenSpot(camp.x,camp.z,'hut',0);if(s){got++;assert.ok(g.placementValid('hut',s.x,s.z,0));assert.ok(siteReachable(g,camp,s));}}
 assert.ok(got>=15,'Auto widens: '+got+' of 20');
 const opts=g.state.worldOptions;g.state.worldOptions={...opts};delete g.state.worldOptions.flowFieldVersion;assert.equal(g.widenedOpenSpot(camp.x,camp.z,'hut',0),null,'default worlds: no widening');
});
