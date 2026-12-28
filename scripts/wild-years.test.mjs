import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,coreStartOptions,defaultStartOptions}=await import('../src/game/startOptions.ts');const {assessRivalPairRaid,dispatchPairRaid}=await import('../src/game/rivalActivity.ts');const {wildNow,wildPrey}=await import('../src/game/wildYears.ts');const {knownSettlementSite}=await import('../src/game/barter.ts');const {invasionTuning}=await import('../src/game/rivalInvasion.ts');
const world=(age=2)=>{const g=new Game(11);g.reset(11,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:age})).request);g.started=true;g.awaitingStart=false;return g;};
test('settled neighbours know each other; the hungry go robbing, but not to the player before his war years',()=>{
 const g=world();assert.ok(knownSettlementSite(g,2,1)&&knownSettlementSite(g,1,2),'they know the next valley');
 assert.equal(wildNow(g,1,0),false,'not in the first minutes');g.state.time=400;assert.equal(wildNow(g,1,0),true);assert.equal(wildNow(g,0,0),false,'the player decides for himself');
 assert.equal(wildPrey(g,2,0),true);assert.equal(wildPrey(g,2,.6),false,'friends are left alone');assert.equal(wildPrey(g,0,0),false);g.state.time=invasionTuning(g).first;assert.equal(wildPrey(g,0,0),true);
});
test('a robbing party is called from the fields and goes back to them',()=>{
 const g=world();for(let i=0;i<20;i++){g.state.paused=false;g.step(.1);}g.state.time=400;const plan=assessRivalPairRaid(g,2,50,1);assert.ok(plan.plan,plan.reason);assert.ok(plan.plan.fighters.length>=3&&plan.plan.fighters.length<=10);
 const r=dispatchPairRaid(g,2,50,1);assert.ok(r.accepted);const levy=g.state.units.filter(u=>u.raidLevy);assert.ok(levy.length>0);assert.ok(levy.every(u=>u.militia&&u.pillage===1));
});
test('old in years, the land is no longer wild',()=>{const g=world(5);g.state.time=400;assert.equal(wildNow(g,1,0),false);});
