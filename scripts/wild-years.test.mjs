import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,coreStartOptions,defaultStartOptions}=await import('../src/game/startOptions.ts');const {assessRivalPairRaid,dispatchPairRaid}=await import('../src/game/rivalActivity.ts');const {wildNow,wildPrey}=await import('../src/game/wildYears.ts');const {recordStructureSightings}=await import('../src/game/structureKnowledge.ts');const {noteNeighbourSites}=await import('../src/game/rivalConquest.ts');
const world=(age=2)=>{const g=new Game(11);g.reset(11,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:age})).request);g.started=true;g.awaitingStart=false;return g;};
test('the hungry go robbing, the player\'s people like any other, but not friends',()=>{
 const g=world();assert.equal(wildNow(g,1,0),false,'not in the first minutes');g.state.time=400;assert.equal(wildNow(g,1,0),true);assert.equal(wildNow(g,0,0),false,'the player decides for himself');
 assert.equal(wildPrey(0),true);assert.equal(wildPrey(.6),false,'friends are left alone');
});
test('a robbing party is called from the fields and goes back to them',()=>{
 const g=world();for(let i=0;i<20;i++){g.state.paused=false;g.step(.1);}g.state.time=400;
 const hall=g.state.buildings.find(b=>b.team===1&&b.type==='townhall'),eye=g.state.units.find(u=>u.team===2&&u.type==='worker'),was=[eye.x,eye.z];eye.x=hall.x+16;eye.z=hall.z;noteNeighbourSites(g,2);recordStructureSightings(g,2,hall.x,hall.z,30);[eye.x,eye.z]=was;
 for(const u of g.state.units)if(u.team===1){u.x+=200;}recordStructureSightings(g,2,hall.x,hall.z,60);const plan=assessRivalPairRaid(g,2,50,1);assert.ok(plan.plan,plan.reason);assert.ok(plan.plan.fighters.length>=3&&plan.plan.fighters.length<=10);
 const r=dispatchPairRaid(g,2,50,1);assert.ok(r.accepted);const levy=g.state.units.filter(u=>u.raidLevy);assert.ok(levy.length>0);assert.ok(levy.every(u=>u.militia&&u.pillage===1));
});
test('old in years, the land is no longer wild',()=>{const g=world(5);g.state.time=400;assert.equal(wildNow(g,1,0),false);});
