import test from 'node:test';import assert from 'node:assert/strict';import {saved} from './helpers/age-buildings.mjs';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,defaultStartOptions,coreStartOptions}=await import('../src/game/startOptions.ts');const {reviewSafety}=await import('../src/game/safeTown.ts');const {townMove}=await import('../src/game/townMove.ts');
const world=(seed)=>{const g=new Game(seed);g.reset(seed,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:2})).request);g.started=true;g.awaitingStart=false;return g;};
test('a town raided again and again packs up, raises a hall on safer ground and begins to carry its homes there',()=>{
 const g=world(4242),t=g.state.tribes.find(t=>t.id!==0&&t.id!==3&&t.alive&&g.popNow(t.id)>12).id,old=g.state.buildings.find(b=>b.team===t&&b.type==='townhall');g.state.raidMemory={[t]:[{by:0,at:g.state.time,n:9}]};g.revealMap=true;
 const before=g.popNow(t);assert.equal(reviewSafety(g,t),'moved');const m=townMove(g,t);assert.ok(m&&m.fled);const site=g.state.buildings.find(b=>b.id===m.to);assert.ok(Math.hypot(site.x-old.x,site.z-old.z)>=100);assert.ok(saved(g).state.townMoves[t]);
 let i=0;for(;i<12000&&!(m.settled&&m.moved>0);i++){g.state.paused=false;g.step(.1);}
 console.log('#',Math.round(i/10),'s left',townMove(g,t)?.left.length,'moved',m.moved,'pop',before,g.popNow(t),'standing',g.state.buildings.filter(b=>b.team===t&&b.hp>0).map(b=>b.type).join());
 assert.ok(m.settled,'the new hall stands');assert.ok(m.moved>0,'and the first buildings have followed');assert.equal(g.campOf(t).id,m.to,'home is there now');assert.ok(!g.placementValid('hut',old.x+14,old.z+14,t),'nothing new is begun in the old place');assert.ok(g.popNow(t)>=before*.6);
});
test('the player is asked, not moved',()=>{
 const g=world(4242);g.state.fullAutonomy=undefined;g.state.raidMemory={0:[{by:1,at:g.state.time,n:9}]};for(let x=0;x<1;x++)g.revealMap=true;g.updateVision(0);assert.equal(reviewSafety(g,0),'asked');assert.equal(townMove(g),undefined);assert.equal(reviewSafety(g,0),null,'once is enough');
});
