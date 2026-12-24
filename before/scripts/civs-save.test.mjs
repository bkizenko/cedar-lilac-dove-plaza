// C1 civs save (test civs-save): the full record round-trips; every kind of damage is repaired or dropped, never a load failure.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {sanitizeCivsState,emptyCivsState,CIVS_LIMITS} from '../src/game/civs/index.ts';

const fake=civs=>({tribes:[{},{},{},{},{}],time:1000,civs});
const fix=civs=>{const s=fake(civs);sanitizeCivsState(s);return s.civs;};
const rec=(team,over={})=>({team,phase:'declining',vigour:.3,trend:-.2,causes:['food reserve of 0 s'],since:100,origin:'breakaway',motive:'land',arrivalId:2,phaseSince:400,halls:1,peakHalls:3,...over});

test('the sanitizer is registered; a valid record is left exactly as it is',()=>{
 assert.ok(registeredExtensions().sanitizers.includes('civs:schema'));
 const good={version:1,records:[rec(1),rec(2,{phase:'arriving',origin:'outland',motive:undefined})],rumours:[{id:2,at:500,side:'e',kind:'seaRaiders',lands:1000,heardFrom:1}],arrivals:1,nextId:3};
 const want=JSON.parse(JSON.stringify(good));delete want.records[1].motive;
 assert.deepEqual(fix(JSON.parse(JSON.stringify(good))),want);
});
test('not a version-1 object: the feature turns off; absent stays absent',()=>{
 for(const bad of [null,[],'x',3,{version:2},{version:'1'},{}])assert.equal(fix(bad),undefined,JSON.stringify(bad));
 const s=fake(undefined);sanitizeCivsState(s);assert.ok(!('civs' in s)||s.civs===undefined);
});
test('bad records are dropped or repaired field by field',()=>{
 const c=fix({version:1,rumours:[],arrivals:-4,nextId:'q',records:[
  rec(3),rec(9),rec(-1),rec(1.5),null,'x',rec(1),rec(1,{phase:'doomed'}), // team 3 (raiders), out of range, negative, fractional, junk, then team 1 twice
  rec(2,{phase:'doomed',origin:'alien',vigour:7,trend:-9,motive:'conquest',causes:['a','',5,'b','c','d','e'.repeat(500)],since:9e9,halls:-2,peakHalls:'x'}),
 ]});
 assert.deepEqual(c.records.map(r=>r.team),[1,2]);assert.equal(c.records[0].phase,'declining','first of a duplicate wins');
 const r=c.records[1];assert.equal(r.phase,'settled');assert.equal(r.origin,'native');assert.equal(r.vigour,1);assert.equal(r.trend,-1);assert.equal(r.motive,undefined);
 assert.deepEqual(r.causes,['a','b','c']);assert.equal(r.since,1000,'clamped to now');assert.equal(r.halls,undefined);assert.equal(r.peakHalls,undefined);
 assert.equal(c.arrivals,0);assert.equal(c.nextId,3,'ahead of the highest arrival id in a record');
 assert.ok(fix({version:1,records:[rec(1,{causes:['x'.repeat(500)]})],rumours:[]}).records[0].causes[0].length<=CIVS_LIMITS.causeChars);
});
test('bad rumours are dropped; ids stay unique; nextId stays ahead of every id in use',()=>{
 const ok={id:5,at:100,side:'n',kind:'exiles',lands:900};
 const c=fix({version:1,records:[rec(1,{arrivalId:40})],nextId:2,arrivals:3,rumours:[ok,{...ok},{...ok,id:6,side:'up'},{...ok,id:7,kind:'dragons'},{...ok,id:0},{...ok,id:8,at:'x'},{...ok,id:9,lands:50},null,7]});
 assert.deepEqual(c.rumours.map(r=>r.id),[5,9]);assert.equal(c.rumours[1].lands,100,'a landing never precedes its rumour');
 assert.ok(c.nextId>40);assert.equal(c.arrivals,3);
});
test('caps hold and a second pass changes nothing',()=>{
 const records=Array.from({length:30},(_,i)=>rec(i%5===3?0:i%5)),rumours=Array.from({length:30},(_,i)=>({id:i+1,at:0,side:'s',kind:'landSeekers',lands:10}));
 const c=fix({version:1,records,rumours,arrivals:0,nextId:1});
 assert.ok(c.records.length<=CIVS_LIMITS.records&&c.rumours.length===CIVS_LIMITS.rumours);
 const s=fake(JSON.parse(JSON.stringify(c)));sanitizeCivsState(s);assert.deepEqual(s.civs,c);
});
test('a real save round-trips the full record, and a damaged one loads with the damage repaired',()=>{
 const g=new Game();g.reset(4242,21,{civsVersion:1});g.enterIsland();
 assert.deepEqual(g.state.civs,emptyCivsState());
 g.state.civs.records.push(rec(1,{since:0,phaseSince:0}));g.state.civs.rumours.push({id:1,at:0,side:'w',kind:'veteransColony',lands:600});g.state.civs.nextId=3;
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 const back=decodeGame(JSON.parse(JSON.stringify(raw)));assert.deepEqual(back.state.civs,g.state.civs);
 raw.state.civs.records[0].phase='nope';raw.state.civs.records.push({team:77});raw.state.civs.rumours.push('junk');
 const fixed=decodeGame(raw).state.civs;assert.equal(fixed.records.length,1);assert.equal(fixed.records[0].phase,'settled');assert.equal(fixed.rumours.length,1);
});
