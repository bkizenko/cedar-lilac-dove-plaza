import test from'node:test';import assert from'node:assert/strict';import{AutosaveController}from'../src/game/autosave.ts';import{SAVE_KEY}from'../src/game/constants.ts';import{Game}from'../src/game/sim.ts';import{saveGame,invalidateAutosaveWrites}from'../src/game/save.ts';import{preflightAutosave,prepareAutosave}from'../src/game/autosavePayload.ts';import{parseStoredSave}from'../src/game/storageCodec.ts';import{unpackSnapshot}from'../src/game/snapshotPacking.ts';import{validateGameSave,decodeGame}from'../src/game/persistence.ts';import{createHash}from'node:crypto';
class Port{onmessage=null;onerror=null;onmessageerror=null;terminated=false;preflights=[];jobs=[];postMessage(v){const c=structuredClone(v);if(c.phase==='preflight')this.preflights.push(c);else this.jobs.push(c);}terminate(){this.terminated=true;}preflight(real=false){const p=this.preflights.at(-1);this.onmessage?.({data:real?preflightAutosave(p).result:{id:p.id,status:'preflight',previousPrimaryValid:!!p.expected.primary,workerCpuMs:1}});}ready(real=false,job=this.jobs.at(-1)){const p=this.preflights.find(p=>p.id===job.id);this.onmessage?.({data:real?prepareAutosave({id:job.id,snapshot:unpackSnapshot(job.snapshot,job.packed),expected:p.expected}):{id:job.id,status:'ready',serialized:JSON.stringify(job.snapshot),previousPrimaryValid:!!p.expected.primary,workerCpuMs:1}});}}
function mock(factory){let time=0,saves=0,current={started:true,awaitingStart:false,testMode:false,state:{seed:1,time:10}},map=new Map();const ports=[],storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};let factories=0;const c=new AutosaveController({getGame:()=>current,storage,now:()=>time,wallNow:()=>1000,listenToStorage:false,createWorker:()=>{factories++;const p=factory?.(factories)??new Port();ports.push(p);return p;},encode:g=>({state:{...g.state}}),syncSave:g=>{saves++;invalidateAutosaveWrites();map.set(SAVE_KEY,JSON.stringify({state:{...g.state}}));return true;}});return{c,map,ports,get g(){return current;},replace:g=>current=g,clock:n=>time=n,factories:()=>factories,saves:()=>saves};}
test('persistent blocking is rate-bounded, progresses to300s probes, and later recovers without reload',()=>{let blocked=true;const f=mock(()=>{if(blocked)throw Error('blocked');return new Port();});try{f.c.request();assert.equal(f.factories(),1);for(let i=0;i<1000;i++){f.g.state.time++;f.c.request();}assert.equal(f.factories(),1,'frequent requests cannot retry immediately');assert.equal(f.saves(),1001,'every request retains its ordinary synchronous durability fallback');for(const[before,at,expected]of[[29999,30000,2],[89999,90000,3],[209999,210000,4],[509999,510000,5],[809999,810000,6]]){f.clock(before);f.c.resetMeasurements();f.c.request();assert.equal(f.factories(),expected-1);f.clock(at);f.c.request();assert.equal(f.factories(),expected);for(let i=0;i<40;i++)f.c.request();assert.equal(f.factories(),expected,'no spin after failed replacement');}assert.equal(f.c.report().recovery.slowProbe,true);assert.equal(f.c.report().recovery.nextAttemptInMilliseconds,300000);blocked=false;f.clock(1110000);f.c.request();assert.equal(f.factories(),7);const p=f.ports.at(-1);p.preflight();assert.ok(f.c.report().recovery.failureStreak>0,'preflight alone never resets backoff');p.ready();assert.equal(f.c.report().recovery.failureStreak,0);assert.equal(f.c.report().recovery.attemptsUsed,0);assert.equal(f.c.report().mode,'worker confirmed');}finally{f.c.dispose();}});
test('a recovered but superseded worker result does not reset the failure streak',()=>{const f=mock();try{f.c.request();const p1=f.ports[0];p1.onerror({preventDefault(){}});assert.equal(f.c.report().recovery.failureStreak,1);f.clock(30000);f.c.request();const p2=f.ports[1];p2.preflight();const bytes='a newer independent checkpoint';f.map.set(SAVE_KEY,bytes);p2.ready();assert.equal(f.map.get(SAVE_KEY),bytes);assert.equal(f.c.report().recovery.failureStreak,1);assert.equal(f.c.report().counts.superseded,1);p1.onerror({preventDefault(){}});assert.equal(f.c.report().recovery.failureStreak,1,'retired port cannot create a new failure');}finally{f.c.dispose();}});
test('dispose during cooldown prevents replacement creation and all later writes',()=>{const f=mock(()=>{throw Error('blocked');});f.c.request();f.c.dispose();const before=f.map.get(SAVE_KEY),calls=f.factories();f.clock(999999);assert.equal(f.c.request(),false);assert.equal(f.factories(),calls);assert.equal(f.map.get(SAVE_KEY),before);});
test('native strict codec: timeout→current fallback→later worker replacement preserves newest village and rejects old replies',async()=>{const previous=globalThis.localStorage,map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};globalThis.localStorage=storage;const g=new Game();g.reset(0,16,{size:1040,layout:'continents'});g.enterIsland();let monotonic=0;const ports=[],c=new AutosaveController({getGame:()=>g,storage,now:()=>monotonic,listenToStorage:false,timeoutMilliseconds:5,createWorker:()=>{const p=new Port();ports.push(p);return p;}});const terrain=createHash('sha256').update(Buffer.from(g.world.heights.buffer)).digest('hex');try{c.request();const old=ports[0];g.state.time=5;await new Promise(r=>setTimeout(r,20));assert.equal(old.terminated,true);assert.equal(parseStoredSave(map.get(SAVE_KEY)).state.time,5);const protectedBytes=map.get(SAVE_KEY+':protected'),fallbackBytes=map.get(SAVE_KEY);g.state.time=8;monotonic=30000;c.request();const replacement=ports[1];assert.ok(replacement);old.onmessage({data:{id:old.preflights[0].id,status:'ready',serialized:'old unaudited bytes',previousPrimaryValid:false,workerCpuMs:1}});assert.equal(map.get(SAVE_KEY),fallbackBytes);replacement.preflight(true);assert.equal(c.report().recovery.failureStreak,1);g.state.time=9;assert.equal(saveGame(g),true,'a real newer manual checkpoint invalidates in-flight work');const newest=map.get(SAVE_KEY);replacement.ready(true);assert.equal(map.get(SAVE_KEY),newest,'recovered stale result cannot overwrite newer checkpoint');assert.equal(c.report().recovery.failureStreak,1);c.request();replacement.preflight(true);replacement.ready(true);assert.equal(c.report().recovery.failureStreak,0);assert.equal(c.report().mode,'worker confirmed');assert.equal(map.get(SAVE_KEY+':protected'),protectedBytes,'original protected checkpoint is exact');for(const key of[SAVE_KEY,SAVE_KEY+':bak',SAVE_KEY+':protected']){const raw=map.get(key);assert.ok(raw);validateGameSave(parseStoredSave(raw));}const restored=decodeGame(parseStoredSave(map.get(SAVE_KEY)));assert.equal(restored.state.time,9);assert.equal(createHash('sha256').update(Buffer.from(restored.world.heights.buffer)).digest('hex'),terrain);const committed=map.get(SAVE_KEY);old.onmessage({data:{id:old.preflights[0].id,status:'ready',serialized:'late old port bytes',previousPrimaryValid:false,workerCpuMs:1}});assert.equal(map.get(SAVE_KEY),committed);assert.deepEqual(g.simulationErrors,[]);}finally{c.dispose();globalThis.localStorage=previous;}});

test('worker startup failure keeps every durable slot when live resident health is corrupt',()=>{
 const previous=globalThis.localStorage,map=new Map(),writes=[];
 const storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>{writes.push(key);map.set(key,value);}};
 globalThis.localStorage=storage;
 const g=new Game();
 g.reset(42,10);
 g.enterIsland();
 const notices=[];
 const controller=new AutosaveController({
  getGame:()=>g,storage,listenToStorage:false,now:()=>0,
  createWorker:()=>{throw new Error('worker unavailable');},
  onFailed:reason=>notices.push(reason),
 });
 try{
  g.state.time=2;
  assert.equal(saveGame(g),true);
  g.state.time=5;
  assert.equal(saveGame(g),true);
  const original=new Map(map);
  const resident=g.state.units[0],health=resident.hp;
  g.state.time=10;
  resident.hp=NaN;
  writes.length=0;
  assert.equal(controller.request(),true);
  assert.deepEqual(writes,[]);
  assert.deepEqual(map,original);
  assert.equal(controller.report().counts.failed,1);
  assert.equal(controller.report().lastFailure.reason,'invalid-snapshot');
  assert.match(notices.at(-1),/non-finite number field hp/);
  assert.ok(Number.isNaN(resident.hp),'rejected save does not alter live resident health');

  g.state.time=11;
  resident.hp=health;
  resident.homeHall='stale assignment';
  assert.equal(controller.request(),true);
  const saved=parseStoredSave(map.get(SAVE_KEY));
  const reopened=decodeGame(saved);
  assert.equal(reopened.state.time,11);
  assert.deepEqual(reopened.state.units.map(unit=>unit.id),g.state.units.map(unit=>unit.id));
  assert.equal(saved.state.units[0].homeHall,undefined);
  assert.equal(resident.homeHall,'stale assignment','optional repair changes only the snapshot');
  assert.equal(map.get(SAVE_KEY+':bak'),original.get(SAVE_KEY));
  assert.equal(map.get(SAVE_KEY+':protected'),original.get(SAVE_KEY+':protected'));
  assert.equal(controller.report().counts.committed,1);
 }finally{
  controller.dispose();
  globalThis.localStorage=previous;
 }
});
