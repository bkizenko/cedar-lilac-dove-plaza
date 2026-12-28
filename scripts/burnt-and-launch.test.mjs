import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,coreStartOptions,defaultStartOptions}=await import('../src/game/startOptions.ts');const {burntShare,igniteBuilding,isBurning,tickFire}=await import('../src/game/forces/fire.ts');const {liftOff,LIFT}=await import('../src/game/eras/strikes.ts');const {encodeGame,decodeGame}=await import('../src/game/persistence.ts');
const world=()=>{const g=new Game(11);g.reset(11,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:3})).request);g.started=true;g.awaitingStart=false;return g;};
test('a burning house turns black, stays black when the fire is out, and is clean when mended',()=>{
 const g=world(),b=g.state.buildings.find(b=>b.team===0&&b.type==='house');assert.equal(burntShare(b),0);igniteBuilding(g,b,'raid',true);assert.ok(isBurning(g,b.id));
 for(let i=0;i<60&&b.hp>b.maxHp*.6;i++){g.state.time+=6;tickFire(g,6);}assert.ok(b.charred>0&&burntShare(b)>.2,`${b.charred}`);
 const before=b.charred,copy=decodeGame(encodeGame(g));const kept=(copy.state??copy).buildings.find(x=>x.id===b.id);assert.equal(kept.charred,before);b.hp=b.maxHp;assert.equal(burntShare(b),0);
});
test('a launch harms what stands close, less farther off, and never its own pad',()=>{
 const g=world(),[pad,near,mid,off]=g.state.buildings.filter(b=>b.team===0&&b.type==='house');const place=(b,d)=>{b.x=pad.x+d;b.z=pad.z;};place(near,14);place(mid,45);place(off,LIFT.reach+30);
 for(const b of [pad,near,mid,off])b.hp=b.maxHp;liftOff(g,pad);assert.equal(pad.hp,pad.maxHp);assert.ok(near.hp<mid.hp&&mid.hp<mid.maxHp);assert.equal(off.hp,off.maxHp);
});
