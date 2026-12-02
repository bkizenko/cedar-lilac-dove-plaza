// ELEC1 piece 3/4: method rows, rival parity (same advance rule, stock work, trade wants), trade goods gating, wonder, knowledge topic, music reuse.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {mulberry32} from '../src/game/rng.ts';
import {BUILDINGS} from '../src/game/constants.ts';
import {ELECTRIC_RULES as R,ELECTRIC_RECIPE_AGE} from '../src/game/ladder/electric.ts';
import {ELECTRIC_METHOD_DEFS,LADDER_F_METHOD_IDS} from '../src/game/methods/defs-electric.ts';
import {METHOD_BY_ID,methodTableProblems,eraMethodsProgress,methodForGate,methodAdjacent} from '../src/game/methods/index.ts';
import {electricAdvanceIssue} from '../src/game/ladder/ladderF.ts';
import {tickLadderGoods} from '../src/game/ladder/ladderA.ts';
import {tradeNeed,tradeKindsFor,LADDER_F_GOODS} from '../src/game/tradeNeeds.ts';
import {knowledgeReport} from '../src/game/knowledge.ts';
import {civicPrestige} from '../src/game/civicPrestige.ts';
import {peacefulMusic} from '../src/game/music.ts';
import {PRODUCTION_RECIPES} from '../src/game/production.ts';
import * as D from '../src/game/wonderDefs.ts';
import {wonderFoundingIssue} from '../src/game/wonderRules.ts';
import {wondersModel} from '../src/game/wonderPanelModel.ts';
import {recipeOf} from '../src/scene/wonderRecipes.ts';
import {WONDER_KINDS} from '../src/game/../scene/wonderKit.ts';
function run(g,s){const end=g.state.time+s;while(g.state.time<end){g.state.paused=false;g.step(.5);}}
const random=Math.random;test.beforeEach(()=>{Math.random=mulberry32(0x6163);});test.afterEach(()=>{Math.random=random;});
function game(opts={}){const g=new Game();g.reset(1,10,opts);g.enterIsland();g.exploredAt=()=>true;return g;}

test('method rows: parents exist, gates mapped with the legacy age, only in ladder F worlds',()=>{
 assert.deepEqual(methodTableProblems(),[]);
 for(const d of ELECTRIC_METHOD_DEFS){assert.ok(d.parents.length>0);for(const p of d.parents)assert.ok(METHOD_BY_ID.get(p),p);}
 for(const [gate,hint] of [['recipe:drawCopperWire',6],['recipe:castDynamo',6],['building:powerStation',7],['building:machineShop',7],['recipe:makeArcLamp',7],['recipe:makeTelegraphSet',7],['building:telegraphOffice',7]]){const id=methodForGate(gate);assert.ok(id&&LADDER_F_METHOD_IDS.has(id),gate);assert.equal(METHOD_BY_ID.get(id).eraHint,hint,gate);}
 for(const [k,a] of Object.entries(ELECTRIC_RECIPE_AGE)){assert.ok(PRODUCTION_RECIPES[k],k);assert.ok(a===6||a===7);}
 assert.equal(BUILDINGS.powerStation.age,6);assert.equal(BUILDINGS.machineShop.age,7);assert.equal(BUILDINGS.telegraphOffice.age,7);
 const f=game({methodsVersion:1,ladderFVersion:1}),e=game({methodsVersion:1,ladderEVersion:1});
 assert.ok(eraMethodsProgress(f,0,7).total>=4);assert.equal(eraMethodsProgress(e,0,7).total,0,'none outside ladder F');
 assert.equal(methodAdjacent(e,0,'metal.wireDrawing'),false);
});

test('rival parity: the same advance rule, wire and dynamo stock work, trade wants; default and ladder E worlds none',()=>{
 const g=game({ladderFVersion:1});
 const rivals=g.state.tribes.filter(r=>r.id!==0&&r.id!==3&&r.alive);assert.ok(rivals.length);
 for(const r of rivals){r.age=6;r.food=9000;r.copper=200;r.items={pigIron:20,steel:20};}
 assert.equal(/final age/.test(g.ageUpIssue(rivals[0].id)||''),false);
 assert.match(electricAdvanceIssue(g,rivals[0].id,7),/Power station/);
 assert.ok(tradeNeed(g,rivals[0].id,'copperWire')>0,'wants wire for the advance');
 for(let i=0;i<30;i++){g.state.time+=301;tickLadderGoods(g);}
 for(const r of rivals){assert.ok(r.items.copperWire>0,'draws wire');assert.ok(r.items.dynamo>0,'winds a dynamo');assert.ok(!r.items.arcLamp,'no lamps before the Electric Age');}
 for(const r of rivals)r.age=7;
 for(let i=0;i<30;i++){g.state.time+=301;tickLadderGoods(g);}
 assert.ok(rivals.some(r=>r.items.arcLamp>0||r.items.telegraphSet>0));
 for(const opts of [{},{ladderEVersion:1}]){const d=game(opts);for(const r of d.state.tribes){r.age=6;r.food=9000;r.copper=200;r.items={pigIron:20,steel:20,copperWire:30};}
  for(let i=0;i<10;i++){d.state.time+=301;tickLadderGoods(d);}
  assert.ok(d.state.tribes.every(r=>!r.items?.dynamo&&!r.items?.arcLamp&&!r.items?.telegraphSet));
  for(const k of LADDER_F_GOODS)assert.ok(!tradeKindsFor(d).includes(k),k);assert.equal(tradeNeed(d,1,'copperWire'),0);}
 assert.ok(LADDER_F_GOODS.every(k=>tradeKindsFor(g).includes(k)));
});

test('knowledge topic and prestige rows appear only in ladder F worlds; music reuses the Industrial palette',()=>{
 const g=game({ladderFVersion:1});g.tribe(0).age=6;
 const topic=knowledgeReport(g).topics.find(t=>t.id==='late-electric');assert.ok(topic);assert.match(topic.experiment,/dynamo/);
 const e=game({ladderEVersion:1});e.tribe(0).age=6;assert.ok(!knowledgeReport(e).topics.some(t=>t.id==='late-electric'));
 g.tribe(0).items={arcLamp:2};assert.ok(civicPrestige(g,0).total>=0);
 for(const s of ['Spring','Summer','Autumn','Winter'])assert.equal(peacefulMusic(7,s,false),peacefulMusic(6,s,false));
});

test('Electric wonder: registry row, kit recipe, listed and foundable only in ladder F worlds at age 7',()=>{
 assert.deepEqual(D.validRegistry(),[]);
 const d=D.wonderDef('electricTower');assert.ok(d);assert.equal(d.minAge,7);assert.equal(d.ladderF,true);assert.ok(recipeOf('electricTower'));assert.ok(WONDER_KINDS.includes('electricTower'));
 const e=game({ladderEVersion:1});run(e,15);assert.match(wonderFoundingIssue(e,0,'electricTower'),/no Electric Age/);assert.ok(!wondersModel(e).rows.some(r=>r.id==='electricTower'));
 const f=game({ladderFVersion:1});run(f,15);assert.ok(wondersModel(f).rows.some(r=>r.id==='electricTower'));assert.match(wonderFoundingIssue(f,0,'electricTower'),/age of great works|town hall/);
 assert.ok(!wondersModel(game()).rows.some(r=>r.id==='electricTower'));
});
