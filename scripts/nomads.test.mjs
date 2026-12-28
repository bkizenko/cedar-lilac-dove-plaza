import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {newWorldArgs,coreStartOptions,defaultStartOptions} from '../src/game/startOptions.ts';
import {landClan,startWalk,clansOf,isNomad} from '../src/game/nomads.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {herdRules,PACK_SPECIES} from '../src/game/animalSpecies.ts';
import {CARCASS_MEAT} from '../src/game/hunting.ts';
function world(seed){const g=new Game(seed);g.reset(seed,21,newWorldArgs(coreStartOptions(defaultStartOptions())).request);g.started=true;g.awaitingStart=false;for(let i=0;i<10;i++){g.state.paused=false;g.step(.1);}return g;}
const alive=(g,c)=>g.state.units.filter(u=>u.team===c.team&&u.hp>0),herd=(g,c)=>g.state.livestock.filter(a=>a.team===c.team&&a.hp>0),built=(g,c)=>g.state.buildings.filter(b=>b.team===c.team&&b.hp>0);
test('a clan pitches tents, strikes them, walks with the whole herd and pitches again; it never builds a hall',()=>{
 const g=world(12),c=landClan(g,'desert',1);assert.ok(c);assert.ok(isNomad(g,c.team));
 assert.ok(alive(g,c).length>=12);assert.ok(herd(g,c).some(a=>a.species==='camel'));assert.ok(built(g,c).some(b=>b.type==='hut'&&b.fabric?.built.camp));assert.ok(built(g,c).some(b=>b.type==='pen'));
 const from={...c.round[c.at]},ids=herd(g,c).map(a=>a.id);decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 assert.ok(startWalk(g,c));assert.equal(built(g,c).length,0);assert.ok(herd(g,c).every(a=>a.ledBy));decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 for(let i=0;i<9000&&c.phase==='walk';i++){g.state.paused=false;delete g.state.encounter;g.step(.1);}
 assert.equal(c.phase,'camp');const to=c.round[c.at];assert.ok(Math.hypot(to.x-from.x,to.z-from.z)>80);
 assert.ok(ids.filter(id=>herd(g,c).some(a=>a.id===id)).length>=ids.length-2,'the herd came along');
 assert.ok(!built(g,c).some(b=>b.type==='townhall'));assert.equal(clansOf(g).length,1);decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
});
test('a camel is a herd animal like the others: it gives milk and meat and carries the most',()=>{
 for(const k of PACK_SPECIES)assert.ok(herdRules('camel').packMultiplier>=herdRules(k).packMultiplier);assert.ok(herdRules('camel').milkPerSecond>0);assert.ok(CARCASS_MEAT.camel>0);
});
