import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,coreStartOptions,defaultStartOptions}=await import('../src/game/startOptions.ts');const {encodeGame,decodeGame}=await import('../src/game/persistence.ts');
test('a lamb without a fleece record, as nomads once bred them, does not make a save unreadable',()=>{
 const g=new Game(77);g.reset(77,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:2})).request);const pen=g.state.buildings.find(b=>b.type==='pen'),hp=2;
 const lamb={id:g.id(),species:'sheep',x:pen.x,y:g.height(pen.x,pen.z),z:pen.z,facing:0,vx:0,vz:0,wanderT:0,fly:0,hp,maxHp:hp,scale:1,adultScale:1,team:pen.team,pen:pen.id,sex:'female',born:g.state.time,tamedAt:g.state.time,hunger:5,milk:0,pregnancy:0};
 g.state.livestock=(g.state.livestock??[]).filter(a=>a.pen!==pen.id);g.state.livestock.push({...lamb,fleece:{version:1,units:0,grownUnits:0,shearedUnits:0}});const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 delete raw.state.livestock.find(a=>a.id===lamb.id).fleece;const h=decodeGame(raw);assert.ok(h.state.livestock.find(a=>a.id===lamb.id).fleece);
});
