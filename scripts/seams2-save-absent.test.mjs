// L0 seams (claude/DESIGN-languages-civs-settlements.md): with languages/civs/settlements absent a save loads and
// re-saves identically; the five-hall cap and same-tribe sea re-landing still apply. The options switch empty records on.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';

const fresh=(request)=>{const g=new Game();g.reset(4242,10,request);g.enterIsland();return g;};
const enc=g=>JSON.parse(JSON.stringify(encodeGame(g)));
const KEYS=['languages','civs','settlements'];
// S1 filled in the settlements record and C1 the civs record; languages is still a bare version record.
const EMPTY=k=>k==='settlements'?{version:1,capital:-1,halls:[],nextReviewIndex:0}:k==='civs'?{version:1,records:[],rumours:[],arrivals:0,nextId:1}:{version:1};

test('a save without the three fields loads and re-saves identically',()=>{
 const g=fresh();for(const k of KEYS)assert.equal(g.state[k],undefined,k);
 const raw=enc(g);for(const k of KEYS)assert.ok(!(k in raw.state),k);
 const back=decodeGame(JSON.parse(JSON.stringify(raw)));for(const k of KEYS)assert.equal(back.state[k],undefined,k);
 const again=enc(back);
 assert.deepEqual(Object.keys(again.state).sort(),Object.keys(raw.state).sort(),'no state keys added or lost');
 // decodeGame opens a loaded game paused (existing behaviour); every other state field re-saves byte for byte
 assert.deepEqual({...again.state,paused:raw.state.paused},raw.state,'state re-saves identically');
});

test('sanitizers registered; options create empty records; default and 0 stay off',()=>{
 const r=registeredExtensions();for(const k of KEYS)assert.ok(r.sanitizers.includes(`${k}:schema`),k);
 const on=fresh({languagesVersion:1,civsVersion:1,settlementsVersion:1});for(const k of KEYS.filter(k=>k!=='languages'))assert.deepEqual(on.state[k],EMPTY(k),k);assert.equal(on.state.languages.version,1);
 const off=fresh({languagesVersion:0,civsVersion:0,settlementsVersion:0});for(const k of KEYS)assert.equal(off.state[k],undefined,k);
 const only=fresh({civsVersion:1});assert.equal(only.state.languages,undefined);assert.deepEqual(only.state.civs,EMPTY('civs'));assert.equal(only.state.settlements,undefined);
});

test('records round-trip; malformed ones are dropped, never a load failure',()=>{
 const g=fresh({languagesVersion:1,civsVersion:1,settlementsVersion:1});const back=decodeGame(enc(g));for(const k of KEYS)assert.deepEqual(back.state[k],g.state[k],k);
 const raw=enc(fresh());raw.state.languages={version:9};raw.state.civs=[1,2];raw.state.settlements='x';
 const fixed=decodeGame(raw);for(const k of KEYS)assert.equal(fixed.state[k],undefined,k);
});

function fiveHalls(){const g=fresh();g.world.heights.fill(4);g.nearClump=()=>true;g.state.buildings=[];for(let i=0;i<5;i++){const b=g.makeBld('townhall',-200+i*100,0,0);g.state.buildings.push(b);}return g;}
test('the five-hall cap applies without state.settlements and is lifted only with it',()=>{
 const g=fiveHalls();assert.match(g.settlementIssue('townhall',0,150),/Five settlements/);
 g.state.settlements={version:1};const issue=g.settlementIssue('townhall',0,150);assert.ok(!/Five settlements/.test(issue||''),String(issue));
 assert.match(g.settlementIssue('townhall',-200,20),/needs room/,'spacing rule still applies');
 const four=fiveHalls();four.state.buildings.pop();assert.ok(!/Five settlements/.test(four.settlementIssue('townhall',0,150)||''));
});

function deadSlot(civs){
 const g=fresh();const dead=g.state.tribes.find(t=>t.id!==0&&t.id!==3&&g.tribe(t.id));for(const u of g.state.units)if(u.team===dead.id)u.hp=0;
 dead.alive=false;dead.fallenT=0;dead.peaceTerm=undefined;g.state.time=4000;g.seaT=0;if(civs)g.state.civs={version:1};
 const calls=[];g.landSeaTribe=slot=>{calls.push(['tribe',slot]);return true;};g.landSeaFolk=()=>{calls.push(['folk']);};g.tickSea(1);return {calls,dead};
}
test('a dead slot re-lands the same tribe without state.civs; with it the branch is left to civs',()=>{
 const off=deadSlot(false);assert.deepEqual(off.calls,[['tribe',off.dead.id]]);
 const on=deadSlot(true);assert.ok(!on.calls.some(c=>c[0]==='tribe'),JSON.stringify(on.calls));
});
