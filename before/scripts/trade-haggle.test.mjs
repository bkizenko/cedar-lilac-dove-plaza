import test from 'node:test';import assert from 'node:assert/strict';
test('an unwanted swap is haggled into one both sides want, and never for the player',async()=>{
 const {Game}=await import('../src/game/sim.ts');const {counterOffer,tradeNeed,tradeSurplus,TRADE_GOODS}=await import('../src/game/tradeNeeds.ts');
 const g=new Game();g.reset(4,21,{size:520,preset:'island'});g.enterIsland();
 const a=g.tribe(1),b=g.tribe(2);Object.assign(a,{wood:900,stone:0,food:4000});Object.assign(b,{wood:0,stone:900,food:4000});
 const o={id:1,from:1,to:2,give:{kind:'food',amount:4},get:{kind:'wood',amount:4},spread:.3,phase:'proposed',reason:''};
 assert.ok(tradeNeed(g,1,'stone',2)>0&&tradeSurplus(g,2,'stone')>0,'the fixture has a bargain to find');
 assert.equal(counterOffer(g,o),true);assert.ok(tradeNeed(g,2,o.give.kind,1)>0,'they get what they lack');assert.ok(tradeNeed(g,1,o.get.kind,2)>0,'we get what we lack');
 assert.ok(o.give.amount<=tradeSurplus(g,1,o.give.kind)&&o.get.amount<=tradeSurplus(g,2,o.get.kind)&&o.get.amount<=TRADE_GOODS[o.get.kind].maxLot);
 assert.equal(counterOffer(g,{...o,from:0,phase:'proposed'}),false);
});
