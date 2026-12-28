import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts'),{newWorldArgs,coreStartOptions,defaultStartOptions}=await import('../src/game/startOptions.ts'),{laterDress}=await import('../src/scene/laterDress.ts'),{buildUpward}=await import('../src/game/autoGrowth.ts');
const town=age=>{const g=new Game(5);g.reset(5,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:age})).request);g.started=true;g.awaitingStart=false;return g;};
test('every people that starts in a later age is clothed',()=>{const g=town(7);for(const t of g.state.tribes.filter(t=>t.alive&&t.id!==3)){const l=g.state.units.filter(u=>u.team===t.id&&u.hp>0);assert.ok(l.length>10&&l.every(u=>u.garment?.condition>0),t.name);}});
test('dress changes with the age and never before the Renaissance',()=>{const i={woman:false,child:false,role:'worker',type:'worker',cold:false,n:0,team:'#a04030'};assert.equal(laterDress({...i,era:4}),null);const f=[5,7,9,10].map(era=>JSON.stringify(laterDress({...i,era})));assert.equal(new Set(f).size,4);});
test('a rich town with steel frames raises one building at a time; a poor one or an earlier age none',()=>{
 const run=(age,stock)=>{const g=town(age);for(const b of g.state.buildings)if((b.storeys??1)>1&&!['keep','watchtower'].includes(b.type))b.storeys=1;const t=g.tribe(1);t.wood=t.stone=stock;const h=g.state.buildings.find(b=>b.team===1&&b.type==='townhall');return[buildUpward(g,1,h),buildUpward(g,1,h)];};
 assert.deepEqual(run(8,3000),[true,false]);assert.deepEqual(run(8,0),[false,false]);assert.deepEqual(run(6,3000),[false,false]);});
test('who starts in a later age knows what that age knows, and can build its ships',async()=>{
 const {METHOD_DEFS}=await import('../src/game/methods/defs.ts'),{methodInWorld,methodWorking}=await import('../src/game/methods/state.ts'),{warPlans,buildWarship}=await import('../src/game/sea/navy.ts');
 const g=town(8);for(let i=0;i<20;i++){g.state.paused=false;g.step(.1);}
 for(const team of [0,1,2])assert.deepEqual(METHOD_DEFS.filter(d=>d.parents.length&&d.eraHint<=8&&methodInWorld(g,d.id)&&!methodWorking(g,team,d.id)).map(d=>d.id),[],`team ${team}`);
 assert.ok(warPlans(g,2).some(p=>p.id==='carrier')&&warPlans(g,2).every(p=>p.fuel),'steel ships, no war canoes');
 const port=g.state.buildings.find(b=>b.type==='dock');assert.ok(port,'a town by the sea has a harbour');assert.match(buildWarship(g,port.team,undefined,1600).reason,/begun/);});
