import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,coreStartOptions,defaultStartOptions}=await import('../src/game/startOptions.ts');const {knownSettlementSite}=await import('../src/game/barter.ts');const {noteNeighbourSites,TOWN_SEEN_FROM}=await import('../src/game/rivalConquest.ts');const {firstWarAt,notePlayerSite,assessInvasion}=await import('../src/game/rivalInvasion.ts');const {assessRivalPairRaid}=await import('../src/game/rivalActivity.ts');
const world=(age=2)=>{const g=new Game(11);g.reset(11,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:age})).request);g.started=true;g.awaitingStart=false;return g;};
test('nobody knows, robs or fights a town that none of his people has seen',()=>{
 const g=world();for(const t of [1,2]){noteNeighbourSites(g,t);notePlayerSite(g,t);for(const o of [0,1,2])if(o!==t)assert.equal(knownSettlementSite(g,o,t),undefined,`${t} does not know ${o}`);}
 g.state.time=2000;assert.ok(!assessRivalPairRaid(g,1,50).plan);assert.ok(!assessInvasion(g,1).choice);
});
test('one of them comes within sight of the hall: now they know it, the player\'s too',()=>{
 const g=world(),hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'),u=g.state.units.find(u=>u.team===1&&u.type==='worker');
 u.x=hall.x+TOWN_SEEN_FROM+15;u.z=hall.z;assert.equal(notePlayerSite(g,1),false,'still too far');u.x=hall.x+TOWN_SEEN_FROM-6;assert.equal(notePlayerSite(g,1),true);assert.equal(knownSettlementSite(g,0,1)?.id,hall.id);
});
test('the first war years are the same for the player as for the others',()=>{const g=world();assert.ok(firstWarAt(g)<700);});
