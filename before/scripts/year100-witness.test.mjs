import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Game} from '../src/game/sim.ts';
import {mulberry32} from '../src/game/rng.ts';
import {seededRandom,csvRow,CSV_FIELDS,makeWitness,runSeed,checkpoint} from './year100-witness.mjs';
test('checkpoint RNG matches native sequence and can resume exactly',()=>{
 const native=mulberry32(123456),rng=seededRandom(123456);
 for(let i=0;i<100;i++)assert.equal(rng.next(),native());
 const at=rng.state,next=rng.next();rng.restore(at);assert.equal(rng.next(),next);
 assert.equal(csvRow(['a,b','a"b',1,null]),'"a,b","a""b","1",""\n');
});
test('witness counts native births, observed departures and deaths separately, with no duplicate loss rows',()=>{
 const unit=(id,team)=>({kind:'unit',id,team,type:'worker',hp:100,maxHp:100});
 const a=unit(1,0),b=unit(2,1),c=unit(3,1);
 const g={state:{time:0,nextId:4,yearLength:600,raidWave:0,tribes:[{id:0,name:'A',alive:true,food:100,age:0},{id:1,name:'B',alive:true,food:20,age:1}],units:[a,b,c],buildings:[],villageLosses:[]},isFoe:()=>false,finished:()=>true};
 g.attemptBirth=t=>{const u=unit(g.state.nextId++,t.id);u.maturesAt=360;g.state.units.push(u);return true;};
 g.applyCombatDamage=(_team,target)=>{target.hp=0;};
 let action=()=>{};g.stepSlice=()=>{g.state.time++;action();};
 const w=makeWitness(g);
 action=()=>{g.attemptBirth(g.state.tribes[0]);c.team=0;g.applyCombatDamage(0,b);g.state.units=g.state.units.filter(u=>u.hp>0);g.state.raidWave=1;};
 g.stepSlice();action=()=>{a.hp=0;g.state.units=g.state.units.filter(u=>u.hp>0);g.state.villageLosses.push({at:g.state.time,cause:'hunger',count:1});};g.stepSlice();action=()=>{};g.stepSlice();
 const [A,B]=w.sample(5,1,'year-end'),val=(r,k)=>r[CSV_FIELDS.indexOf(k)];
 assert.equal(A.length,CSV_FIELDS.length);assert.equal(B.length,CSV_FIELDS.length);
 assert.equal(val(A,'people'),2);assert.equal(val(A,'births'),1);assert.equal(val(A,'arrivals'),1);assert.equal(val(A,'deaths'),1);assert.equal(val(A,'confirmed_hunger'),1);assert.equal(val(A,'player_raid_waves'),1);
 assert.equal(val(B,'people'),0);assert.equal(val(B,'departures'),1);assert.equal(val(B,'deaths'),1);assert.equal(val(B,'confirmed_combat'),1);
 assert.equal(w.events.filter(e=>e.kind==='extinction'&&e.team===1).length,1);
 assert.equal(val(w.sample(5,2,'year-end')[0],'deaths'),0);
});
test('real Full Auto bounded witness writes reloadable checkpoint and a separate continuation without save mutation',()=>{
 const first=mkdtempSync(join(tmpdir(),'hw-witness-test-')),second=mkdtempSync(join(tmpdir(),'hw-witness-resume-'));
 try{
  const a=runSeed(5,1,first,8);
  assert.equal(a.seed,5);assert.ok(a.simSeconds>0,'actual native progression');assert.ok(['wall-limit','target'].includes(a.stop));assert.deepEqual(a.simulationErrors,[]);
  assert.ok(a.lastCheckpoint.ok,JSON.stringify(a));assert.ok(existsSync(join(first,'seed-5.checkpoint.json')));
  const before=readFileSync(join(first,'seed-5.checkpoint.json'),'utf8');
  const b=runSeed(5,1,second,8,first);
  assert.equal(b.seed,5);assert.ok(b.simSeconds>0,'actual progression after reload');assert.ok(['wall-limit','target'].includes(b.stop));assert.ok(b.lastCheckpoint.ok,JSON.stringify(b));assert.deepEqual(b.simulationErrors,[]);
  assert.equal(readFileSync(join(first,'seed-5.checkpoint.json'),'utf8'),before);
  assert.ok(readFileSync(join(second,'seed-5.csv'),'utf8').includes('"resume"'));
 }finally{rmSync(first,{recursive:true,force:true});rmSync(second,{recursive:true,force:true});}
});

test('witness keeps real ruler resolutions, not rejected alternatives, and links a later invasion across reloads',()=>{
 const tribes=[{id:0,name:'A',alive:true,food:100,age:0},{id:1,name:'B',alive:true,food:20,age:1}];
 const mind={steps:[{v:'rest'}],at:0,stepAt:1,deeds:[]};
 const g={state:{time:0,yearLength:600,tribes,units:[],buildings:[],strategy:{teams:{1:mind}}},isFoe:()=>false,finished:()=>true,attemptBirth:()=>false,applyCombatDamage:()=>{},stepSlice(){this.state.time++;}};
 let w=makeWitness(g);
 mind.deeds.push({t:1,text:'resolved to rest, because it is winter. The other thought was to raid A'});g.stepSlice();
 assert.equal(w.events.filter(e=>e.kind==='ruler-conflict-resolution').length,0);
 mind.steps=[{v:'raid',to:0}];mind.stepAt=2;mind.deeds.push({t:2,text:'resolved to raid A, to take supplies'});g.stepSlice();
 assert.equal(w.events.filter(e=>e.kind==='ruler-conflict-resolution').length,1);
 // A restored mind's rotating log need not still contain that earlier deed.
 mind.steps=[{v:'rest'}];mind.deeds=[];const savedEvidence=w.events;const loaded={...g,stepSlice(){this.state.time++;}};
 w=makeWitness(loaded,savedEvidence);
 loaded.state.rivalInvasion={campaigns:[{id:4,team:1,target:0,phase:'marching',createdAt:2}]};loaded.stepSlice();
 assert.equal(w.events.find(e=>e.kind==='invasion-marches').priorResolutions[0].at,2);
});
test('strict checkpoint rejects malformed optional telemetry before lenient load and retains rejected raw evidence',()=>{
 const out=mkdtempSync(join(tmpdir(),'hw-rejected-witness-'));
 try{
  const g=new Game();g.reset(5,21);g.enterIsland();
  const rng=seededRandom(5),path=join(out,'sample.json'),healthy=join(out,'healthy.json');
  g.state.settlementDemographics={version:1,observedFrom:0,observedThrough:-1,active:[],annual:[]};
  const {result}=checkpoint(g,rng,path,healthy,true);
  assert.equal(result.ok,false);assert.equal(result.stage,'strict write');assert.match(result.error,/validSettlementDemographics/);
  assert.equal(existsSync(path),false);
  const rejected=JSON.parse(readFileSync(result.rejected,'utf8'));assert.equal(rejected.save.state.settlementDemographics.observedThrough,-1);
 }finally{rmSync(out,{recursive:true,force:true});}
});
test('yearly witness really restores checkpoint and advances a new native game',()=>{
 const out=mkdtempSync(join(tmpdir(),'hw-reload-yearly-'));
 try{
  const r=runSeed(5,1,out,12,undefined,true);
  assert.equal(r.reloadCount,r.checkpointCount);assert.ok(r.reloadCount>=1);
  assert.ok(r.simSeconds>0);assert.equal(r.saveFailures.length,0);assert.deepEqual(r.simulationErrors,[]);
  assert.ok(r.simulationSecondsPerStepWallSecond>0);
 }finally{rmSync(out,{recursive:true,force:true});}
});
