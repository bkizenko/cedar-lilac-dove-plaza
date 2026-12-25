// S1: the settlements record round-trips through a real save; bad records are repaired or dropped, never a load failure.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {sanitizeSettlementsState,sanitizeHallRecord,emptySettlementsState,TERM_RANGE,MAX_HALL_RECORDS} from '../src/game/settlements/schema.ts';
import {MOTIVE_IDS} from '../src/game/motives/index.ts';

const fresh=(request)=>{const g=new Game();g.reset(21,10,request);g.enterIsland();return g;};
const enc=g=>JSON.parse(JSON.stringify(encodeGame(g)));
const good=(o={})=>({hall:7,charter:'colony',foundedAt:12,motive:'metal',levy:2,allegiance:48.5,stage:'restive',terms:[{id:'dues',value:-9},{id:'governor',value:6}],routeMetres:310,routeRev:3,
 aidAt:100,visitAt:200,coercedAt:50,kinSeat:5,speciality:'smithing',decision:{reportId:9,expiresAt:900},...o});

test('empty record shape and the new-game option',()=>{
 assert.deepEqual(emptySettlementsState(),{version:1,capital:-1,halls:[],nextReviewIndex:0});
 assert.deepEqual(fresh({settlementsVersion:1}).state.settlements,emptySettlementsState());assert.equal(fresh().state.settlements,undefined);
});

test('a full record survives encode and decode unchanged',()=>{
 const g=fresh({settlementsVersion:1});g.state.settlements={version:1,capital:2,halls:[good(),good({hall:8,charter:'town',motive:'port',levy:1,stage:'loyal',decision:undefined})],nextReviewIndex:1};
 const back=decodeGame(enc(g));assert.deepEqual(JSON.parse(JSON.stringify(back.state.settlements)),JSON.parse(JSON.stringify(g.state.settlements)));
});

test('malformed settlements records are repaired or dropped on load',()=>{
 const raw=enc(fresh({settlementsVersion:1}));
 raw.state.settlements={version:1,capital:'x',nextReviewIndex:99,halls:[good(),good(),{hall:'a'},null,'x',good({hall:9,charter:'daughter'}),good({hall:10,charter:'bogus'}),
  good({hall:11,motive:'bogus',stage:'bogus',levy:9,allegiance:500,terms:[{id:'dues',value:-999},{id:'nope',value:1},{id:'distance',value:-14},{id:'dues',value:-1},{id:'governor',value:'x'}],speciality:'x'.repeat(99),decision:{reportId:'q'},kinSeat:-3})]};
 const s=decodeGame(raw).state.settlements;
 assert.equal(s.version,1);assert.equal(s.capital,-1);assert.equal(s.nextReviewIndex,0);
 assert.deepEqual(s.halls.map(h=>h.hall),[7,11],'duplicates, daughters, junk dropped; unknown charter dropped');
 const h=s.halls[1];assert.equal(h.charter,'colony');assert.equal(h.motive,'land');assert.equal(h.stage,'loyal');assert.equal(h.levy,3);assert.equal(h.allegiance,100);
 assert.deepEqual(h.terms,[{id:'dues',value:TERM_RANGE[0]}],'causes of older saves are dropped');assert.equal(h.speciality,undefined);assert.equal(h.decision,undefined);assert.equal(h.kinSeat,undefined);
 const raw2=enc(fresh());raw2.state.settlements=[1];assert.equal(decodeGame(raw2).state.settlements,undefined);
 const raw3=enc(fresh());raw3.state.settlements={version:2,halls:[]};assert.equal(decodeGame(raw3).state.settlements,undefined);
});

test('sanitizer is idempotent, caps the list, and keeps every motive id',()=>{
 for(const m of MOTIVE_IDS)assert.equal(sanitizeHallRecord(good({motive:m})).motive,m);
 const s={settlements:{version:1,capital:1,halls:Array.from({length:MAX_HALL_RECORDS+20},(_,i)=>good({hall:i})),nextReviewIndex:3}};
 sanitizeSettlementsState(s);assert.equal(s.settlements.halls.length,MAX_HALL_RECORDS);const once=JSON.stringify(s);sanitizeSettlementsState(s);assert.equal(JSON.stringify(s),once);
 const none={};sanitizeSettlementsState(none);assert.equal('settlements' in none,false);
});
