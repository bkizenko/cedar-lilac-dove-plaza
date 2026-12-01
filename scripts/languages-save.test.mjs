// L1: the languages record round-trips and malformed records are repaired or dropped, never a load failure.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {LANG_CAP,SPEAKER_CAP,LOG_CAP} from '../src/game/languages/index.ts';

const enc=g=>JSON.parse(JSON.stringify(encodeGame(g)));
const mk=()=>{const g=new Game();g.reset(21,21,{languagesVersion:1});g.enterIsland();return g;};
test('a new game record round-trips byte for byte and stays small',()=>{
 const g=mk(),raw=enc(g),back=decodeGame(JSON.parse(JSON.stringify(raw)));
 assert.deepEqual(back.state.languages,g.state.languages);
 assert.ok(JSON.stringify(g.state.languages).length<8192);
});
test('a bare L0 record is repaired to an empty state',()=>{
 const raw=enc(mk());raw.state.languages={version:1};
 assert.deepEqual(decodeGame(raw).state.languages,{version:1,byTeam:{},langs:[],known:{},speakers:[],log:[],nextId:0});
});
test('malformed records are dropped or repaired',()=>{
 const raw=enc(mk());raw.state.languages={version:9};assert.equal(decodeGame(raw).state.languages,undefined);
 const r2=enc(mk());const L=r2.state.languages;
 L.langs.push({id:L.langs[0].id,stock:1,feats:[]},{id:50,stock:99,feats:[]},{id:51,stock:2,feats:[9,-4,'x',1.7],home:{x:'a'},name:5,parent:404,splitAt:3},null,7);
 L.byTeam['9']=404;L.byTeam.x=0;L.known['0']=5;L.known['404']=0.5;L.speakers=[{unitId:1,lang:0,skill:3},{unitId:2,lang:404,skill:.5}];
 for(let i=0;i<100;i++)L.speakers.push({unitId:i,lang:0,skill:.5});
 L.log=[{at:1,lang:0,cause:'x',gain:.1},{at:2,lang:404,cause:'y',gain:.1}];for(let i=0;i<50;i++)L.log.push({at:i,lang:0,cause:'z',gain:.01});L.nextId=0;
 const f=decodeGame(r2).state.languages;
 assert.equal(f.langs.length,L.langs.length-4);assert.ok(f.langs.length<=LANG_CAP);
 const g=f.langs.find(l=>l.id===51);assert.deepEqual(g.feats,[3,0,0,1,...Array(12).fill(0)]);assert.equal(g.parent,undefined);assert.equal(g.name,'');assert.deepEqual(g.home,{x:0,z:0});
 assert.equal(f.byTeam['9'],undefined);assert.equal(f.byTeam.x,undefined);assert.equal(f.known['0'],1);assert.equal(f.known['404'],undefined);
 assert.ok(f.speakers.length<=SPEAKER_CAP&&f.speakers.every(s=>s.skill<=1&&s.lang===0));assert.ok(f.log.length<=LOG_CAP&&f.log.every(l=>l.lang===0));
 assert.ok(f.nextId>=52);
});
