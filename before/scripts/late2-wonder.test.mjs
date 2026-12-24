// LATE2 piece 4: the Industrial wonder (great exhibition hall). Exists only in ladder E worlds; default games see the same registry rows as before.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {mulberry32} from '../src/game/rng.ts';
import * as W from '../src/game/wonderFounding.ts';
import * as D from '../src/game/wonderDefs.ts';
import {wonderFoundingIssue} from '../src/game/wonderRules.ts';
import {suggestWonders} from '../src/game/wonderSuggest.ts';
import {wondersModel} from '../src/game/wonderPanelModel.ts';
import {recipeOf} from '../src/scene/wonderRecipes.ts';
import {WONDER_KINDS,CORE_OF} from '../src/scene/wonderKit.ts';
import {wonderEffect,wonderPrestige} from '../src/game/wonderEffects.ts';
const random=Math.random;test.beforeEach(()=>{Math.random=mulberry32(0x6162);});test.afterEach(()=>{Math.random=random;});
function game(opts={}){const g=new Game();g.reset(1,10,opts);g.enterIsland();g.exploredAt=()=>true;return g;}
function run(g,s){const end=g.state.time+s;while(g.state.time<end){g.state.paused=false;g.step(.5);}}
const home=(g,team)=>g.state.campSites?.find(c=>c.team===team)??g.world.camps.find(c=>c.team===team);
function prepare(g,age){const h=home(g,0);if(!g.state.buildings.some(b=>b.team===0&&b.type==='townhall'))g.addStartingBuilding('townhall',h.x,h.z,0);const t=g.tribe(0);t.age=age;Object.assign(t,{wood:900,stone:900,food:1500,iron:200});
 while(g.state.units.filter(u=>u.team===0&&u.type==='worker').length<34)g.spawnUnit('worker',h.x+((g.state.units.length%7)-3)*2,h.z+4,0);for(const u of g.state.units)if(u.team===0&&u.type==='worker'){u.order='idle';u.carry=0;}}

test('registry: the exhibition hall is a valid row with a kit recipe and a core; the registry still validates',()=>{
 assert.deepEqual(D.validRegistry(),[]);
 const d=D.wonderDef('exhibitionHall');assert.ok(d);assert.equal(d.minAge,6);assert.equal(d.ladderE,true);assert.ok(d.cost.iron>0);
 assert.ok(recipeOf('exhibitionHall'));assert.ok(WONDER_KINDS.includes('exhibitionHall'));assert.ok(CORE_OF.exhibitionHall);
 assert.ok(d.effects.some(e=>e.id==='prestige')&&d.effects.some(e=>e.id==='knowledge'));
 assert.equal(D.WONDER_DEFS.filter(x=>x.ladderE).length,1);
});

test('default worlds: not listed, not suggested, not foundable; ladder E worlds: listed, gated by the Industrial Age',()=>{
 const g=game();run(g,15);prepare(g,5);
 assert.match(wonderFoundingIssue(g,0,'exhibitionHall'),/no Industrial Age/);
 assert.ok(!suggestWonders(g,0,{siteChecks:40}).some(s=>s.id==='exhibitionHall'));
 assert.ok(!wondersModel(g).rows.some(r=>r.id==='exhibitionHall'));
 const e=game({ladderEVersion:1});run(e,15);prepare(e,5);
 assert.match(wonderFoundingIssue(e,0,'exhibitionHall'),/age of great works/);
 assert.ok(wondersModel(e).rows.some(r=>r.id==='exhibitionHall'),'listed in a coal world');
 prepare(e,6);const issue=wonderFoundingIssue(e,0,'exhibitionHall');assert.equal(issue,null,String(issue));
 const s=suggestWonders(e,0,{siteChecks:40}).find(x=>x.id==='exhibitionHall');assert.ok(s);
});

test('founding in a ladder E world spends the real goods incl. iron, standing it adds its prestige and knowledge; save round trip; determinism',()=>{
 const e=game({ladderEVersion:1});run(e,15);prepare(e,6);
 const t=e.tribe(0),c=W.wonderCost('exhibitionHall'),before={wood:t.wood,stone:t.stone,food:t.food,iron:t.iron};
 const site=W.findWonderSite(e,0,'exhibitionHall');assert.ok(site,'ground for it near the hall');
 const r=W.foundWonder(e,0,'exhibitionHall',{site});assert.equal(r.ok,true,JSON.stringify(r));
 const first=Math.round(c.iron*.3);assert.ok(before.iron-t.iron>=first&&before.iron-t.iron<=c.iron,'iron leaves the stores');
 const raw=JSON.parse(JSON.stringify(encodeGame(e)));const back=decodeGame(raw);assert.ok((back.state.wonders??[]).some(w=>w.family==='exhibitionHall'));
 const a=JSON.stringify(encodeGame(decodeGame(JSON.parse(JSON.stringify(encodeGame(e))))).state.wonders),b=JSON.stringify(encodeGame(decodeGame(JSON.parse(JSON.stringify(encodeGame(e))))).state.wonders);assert.equal(a,b);
 const rec=e.state.wonders.find(w=>w.family==='exhibitionHall');rec.project=undefined;rec.progress=1;rec.team=0;rec.done=e.state.time;
 assert.ok(wonderPrestige(e.state,0).total>=46,'prestige row');assert.ok(wonderEffect(e.state,0,'knowledge')>=.12-1e-9,'knowledge effect');
});
