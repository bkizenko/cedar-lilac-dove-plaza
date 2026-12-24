import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');
const {tickAutoClothing}=await import('../src/game/autoClothing.ts');
const {arriveClothed}=await import('../src/game/clothingGuide.ts');
const {exposureHarm}=await import('../src/game/difficulty.ts');
const {societyRelation,introduceEveryone}=await import('../src/game/societyRelations.ts');
const {encodeGame,decodeGame}=await import('../src/game/persistence.ts');
const {coreStartOptions,defaultStartOptions,newWorldArgs}=await import('../src/game/startOptions.ts');
const world=()=>{const g=new Game();g.reset(2005,21,newWorldArgs(coreStartOptions(defaultStartOptions())).request);g.enterIsland();return g;};
test('Auto keeps everyone clothed unless the player stops it',()=>{
 const g=world();assert.equal(g.state.keepWardrobe,undefined);g.setAutoWork(true);assert.equal(g.state.keepWardrobe,true);
 delete g.state.keepWardrobe;tickAutoClothing(g);assert.equal(g.state.keepWardrobe,undefined,'stopped by hand stays stopped');
 const old=world();delete old.state.wardrobeByDefault;delete old.state.keepWardrobe;old.state.autoWorkEnabled=true;tickAutoClothing(old);assert.equal(old.state.keepWardrobe,true,'a village already on Auto gets it once');
 assert.doesNotThrow(()=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))));
});
test('people who walk in are dressed, and keep what they already wear',()=>{
 const g=world(),u=g.spawnUnit('worker',0,0,0);arriveClothed(g,u);assert.ok(u.garment&&u.garment.condition>=.55);
 const mine=u.garment;arriveClothed(g,u);assert.equal(u.garment,mine);
});
test('the cold hurts more the harder the game',()=>{
 const g=world(),at=['super-easy','easy','normal','hard','survival','apocalypse'].map(d=>{g.state.difficulty=d;return exposureHarm(g,0);});
 assert.deepEqual(at,[...at].sort((a,b)=>a-b));assert.equal(new Set(at).size,6);
});
test('laying the map open introduces every living people, both ways, and changes no trust',()=>{
 const g=world(),others=g.state.tribes.filter(t=>t.alive&&t.id&&t.id!==3);assert.ok(others.length);
 const trust=others.map(t=>societyRelation(g,0,t.id).trust);introduceEveryone(g);
 others.forEach((t,i)=>{assert.ok(societyRelation(g,0,t.id).known&&societyRelation(g,t.id,0).known);assert.equal(societyRelation(g,0,t.id).trust,trust[i]);});
});
