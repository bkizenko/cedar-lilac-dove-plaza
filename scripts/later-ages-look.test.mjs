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
test('a save from a later start that knew nothing is mended once; a people that walked the way is left alone',async()=>{
 const {mendLateStart}=await import('../src/game/methods/handDown.ts'),{METHOD_DEFS}=await import('../src/game/methods/defs.ts'),{methodInWorld,methodWorking}=await import('../src/game/methods/state.ts');
 const known=(g,t)=>METHOD_DEFS.filter(d=>d.parents.length&&methodInWorld(g,d.id)&&methodWorking(g,t,d.id)).length;
 const g=town(7),full=known(g,1);g.state.methods.teams['1']={};assert.equal(mendLateStart(g),1);assert.equal(known(g,1),full);g.state.methods.teams['1']={};assert.equal(mendLateStart(g),0,'once a loading');
 const h=town(7);for(let a=1;a<=7;a++){let n=0;for(const d of METHOD_DEFS)if(d.eraHint===a&&!d.anyAge&&d.parents.length&&h.state.methods.teams['2'][d.id]&&++n>3)delete h.state.methods.teams['2'][d.id];}
 const few=known(h,2);assert.ok(few<full/2);assert.equal(mendLateStart(h),0);assert.equal(known(h,2),few);});
test('whoever is called up in the age of rifles is handed one, and the rack gets it back',async()=>{
 const {issueGun,returnGun,gunsReady}=await import('../src/game/arms/issueGun.ts');const g=town(8),u=g.state.units.find(u=>u.team===0&&u.type==='worker'),n=g.tribe(0).items.rifle;assert.ok(n>0&&gunsReady(g,0)>0);
 assert.ok(issueGun(g,u));assert.equal(u.type,'rifleman');assert.ok(u.firearm&&u.range>20);assert.equal(g.tribe(0).items.rifle,n-1);assert.ok(returnGun(g,u));assert.equal(g.tribe(0).items.rifle,n);
 const b=town(4),v=b.state.units.find(u=>u.team===0&&u.type==='worker');b.tribe(0).items.rifle=5;assert.equal(issueGun(b,v),false);});
test('a later start has not won before it begins',async()=>{for(const age of [5,8]){const g=town(age);for(let i=0;i<700;i++){g.state.paused=false;delete g.state.encounter;g.step(.1);}assert.ok(!g.state.ended,`age ${age}`);assert.deepEqual(g.state.victory.won,[],`age ${age}`);}});
test('no mammoths and nothing that attacks people at the edge of a late town',async()=>{const {faunaSpec,faunaAvailableAt}=await import('../src/game/fauna.ts');const g=town(8),h=g.campOf(0);assert.ok(g.state.wildlife.length>10);for(const c of g.state.wildlife){assert.ok(faunaAvailableAt(c.species,8),c.species);if(faunaSpec(c.species)?.temper==='aggressive')assert.ok(Math.hypot(c.x-h.x,c.z-h.z)>=190);}});
