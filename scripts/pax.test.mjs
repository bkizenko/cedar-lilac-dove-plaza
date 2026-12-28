import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,coreStartOptions,defaultStartOptions}=await import('../src/game/startOptions.ts');const {paxOf,unrest}=await import('../src/game/pax.ts');const {invasionModifiers}=await import('../src/game/invasionModifiers.ts');
test('a young land is wild; one far stronger power brings quiet, and it ends with the power',()=>{
 const g=new Game(77);g.reset(77,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:0})).request);g.started=true;g.awaitingStart=false;
 assert.equal(paxOf(g).holder,null);assert.ok(paxOf(g).wild>.8);assert.ok(unrest(g)>1.4);
 const h=g.campOf(2),army=[];for(let i=0;i<90;i++){const u=g.spawnUnit('spearman',h.x,h.z,2);u.militia=true;army.push(u);}const later=n=>{for(let i=0;i<n;i++){g.state.time+=60;paxOf(g);}};later(12);
 const p=paxOf(g);assert.equal(p.holder,2);assert.ok(p.depth>.5);assert.ok(unrest(g)<.8);const sum=(a,b)=>invasionModifiers.reduce((n,m)=>{const v=m(g,a,b);return n+(Number.isFinite(v)?v:0);},0);const quiet=sum(1,4);
 for(const u of army)u.hp=0;g.state.units=g.state.units.filter(u=>u.hp>0);g.state.time+=20;assert.equal(paxOf(g).holder,2,'it does not end in a day');later(12);assert.equal(paxOf(g).holder,null);assert.ok(sum(1,4)>quiet);
});
