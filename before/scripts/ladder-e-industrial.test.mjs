// LATE1 ladder E: the Industrial Age (age 6). Default games unchanged, coal seams, coke/pig iron/engine/rifle chain, the advance, rival parity,
// method rows, steam packet, knowledge topic, prestige, determinism and save round trip.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {SAVE_VERSION,BUILDINGS,UNITS,AGE_COST,AGE_STAT,AGES} from '../src/game/constants.ts';
import {beginProduction,productionIssue,PRODUCTION_RECIPES,ITEM_NAMES} from '../src/game/production.ts';
import {lodeSiteCount} from '../src/game/mapgen/ladderNodes.ts';
import {INDUSTRY_RULES,AGE_NAMES,INDUSTRIAL_AGE_CHOICE} from '../src/game/ladder/industry.ts';
import {LADDER_E_RULES,holdsLodeE,finalAge,ageCostFor,industrialAdvanceIssue,steamerShortfall,industryPrestige} from '../src/game/ladder/ladderE.ts';
import {tickLadderGoods,holdsLode} from '../src/game/ladder/ladderA.ts';
import {TRADE_GOODS,tradeKindsFor,TRADE_KINDS,tradeNeed} from '../src/game/tradeNeeds.ts';
import {knowledgeReport} from '../src/game/knowledge.ts';
import {civicPrestige} from '../src/game/civicPrestige.ts';
import {INDUSTRY_METHOD_DEFS,LADDER_E_METHOD_IDS} from '../src/game/methods/defs-industrial.ts';
import {METHOD_BY_ID,methodTableProblems,eraMethodsProgress,methodForGate,methodAdjacent} from '../src/game/methods/index.ts';
import {buildingEraIssue,unitEraIssue} from '../src/game/methodGates.ts';
import {ageChoiceFor} from '../src/game/ageBenefits.ts';
import {unitItemShortfall} from '../src/game/lateAgeRules.ts';
import {SHIP_CLASSES,seaVoyagePace,spendTradeHullItems,shipClassForAge} from '../src/game/tradeFleet.ts';
import {newWorldArgs,FULL_HEARTHWILD_FLAGS,sanitizeStartOptions,DEFAULT_START_OPTIONS} from '../src/game/startOptions.ts';

const GOODS=['coal','coke','pigIron'];
/** sha256 prefix of encodeGame(fresh default world) from the unmodified b75b776 checkout, before this update (same digest function). */
const BASE={1:'089f8e180243d1d6',42:'1996e02b24c677a1'};
/** World generation draws Math.random too: seed it so two runs (and the recorded baseline) compare. */
function fresh(seed,opts={ladderEVersion:1}){let r=seed>>>0||1;const rnd=Math.random;Math.random=()=>{r=(Math.imul(r,1103515245)+12345)>>>0;return r/4294967296;};try{const g=new Game();g.reset(seed,undefined,opts);g.enterIsland();return g;}finally{Math.random=rnd;}}
const digest=g=>{const s=encodeGame(g);delete s.savedAt;return createHash('sha256').update(JSON.stringify(s)).digest('hex');};

test('options: ladderE maps to ladderEVersion, the Full preset carries it, the form option sanitizes, SAVE_VERSION is unchanged',()=>{
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false,ladderE:true}).request.ladderEVersion,1);
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false}).request.ladderEVersion,undefined);
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:true}).request.ladderEVersion,1);
 assert.equal(FULL_HEARTHWILD_FLAGS.ladderEVersion,1);assert.equal(sanitizeStartOptions({ladderE:true}).ladderE,true);
 assert.equal(SAVE_VERSION,17);
});

test('default worlds: no ladder E state, no coal, Renaissance is final, tables index 0-5 unchanged, nothing new offered',()=>{
 assert.equal(AGES.length,6);assert.equal(AGE_COST.length,6);assert.deepEqual(AGE_STAT.slice(0,6),[1,1.1,1.22,1.35,1.5,1.68]);
 for(const seed of [1,42]){
  const d=fresh(seed,{}),e=fresh(seed);
  assert.equal(d.state.ladderE,undefined);assert.ok(!('ladderE' in JSON.parse(JSON.stringify(d.state))));
  assert.ok(!(d.state.lodes||[]).some(n=>n.kind==='coal'));
  assert.equal(finalAge(d),5);assert.equal(ageCostFor(d,6),null);assert.deepEqual(ageCostFor(d,5),AGE_COST[5]);
  const t=d.tribe(0);t.age=5;d.state.age=5;assert.equal(d.ageUpIssue(0),'This society has reached the final age');
  d.tribe(1).age=5;assert.equal(d.ageUpIssue(1),'This society has reached the final age');
  assert.match(buildingEraIssue(d,'ironworks',0),/no coal/);assert.match(unitEraIssue(d,'rifleman',0),/no coal/);
  {const h=d.snapshot();assert.ok(!h.buildOptions.some(o=>o.type==='ironworks'));assert.equal(h.ages.length,6);assert.equal(h.nextAge,null);}
  for(const k of GOODS)assert.ok(!tradeKindsFor(d).includes(k));assert.equal(tradeNeed(d,1,'coke'),0);
  assert.equal(industryPrestige(d),null);assert.equal(steamerShortfall(d,0,'steamer'),'This world has no steam');
  // A, B lodes and every id are exactly as in the ladder E world minus the coal (the option only appends)
  assert.deepEqual(e.state.lodes.filter(n=>n.kind!=='coal'),d.state.lodes);
  assert.equal(digest(fresh(seed,{})).slice(0,16),BASE[seed],'fresh default world bit-identical to b75b776');
 }
});

test('coal seams: deterministic, on dry ground away from the start, unique ids, A to D sites unmoved, save round trip',()=>{
 for(const seed of [1,42,345]){
  const cd=fresh(seed,{ladderCVersion:1,ladderDVersion:1}),all=fresh(seed,{ladderCVersion:1,ladderDVersion:1,ladderEVersion:1});
  assert.deepEqual(all.state.lodes.filter(n=>n.kind!=='coal'),cd.state.lodes,'A to D untouched');
  const coal=all.state.lodes.filter(n=>n.kind==='coal'),home=all.campOf(0);
  assert.ok(coal.length>=1,`coal on seed ${seed}`);
  for(const n of coal){assert.ok(n.y-all.world.waterY>=.8);assert.ok(Math.hypot(n.x-home.x,n.z-home.z)>=40);const [lo,hi]=LADDER_E_RULES.amount.coal;assert.ok(n.amount>=lo&&n.amount<=hi);}
  const ids=all.state.lodes.map(n=>n.id);assert.equal(new Set(ids).size,ids.length);assert.ok(all.state.nextId>Math.max(...ids));
  assert.deepEqual(fresh(seed,{ladderCVersion:1,ladderDVersion:1,ladderEVersion:1}).state.lodes,all.state.lodes);
  const r=decodeGame(encodeGame(all));assert.deepEqual(r.state.lodes,all.state.lodes);assert.equal(r.state.ladderE,1);
 }
 assert.ok(lodeSiteCount('coal',4160)>=lodeSiteCount('coal',1040));
});

function legal(g,type,origin){for(let r=12;r<=96;r+=4)for(let i=0;i<24;i++){const x=origin.x+Math.cos(i*Math.PI/12)*r,z=origin.z+Math.sin(i*Math.PI/12)*r;if(g.placementIssue(type,x,z,0)===null&&g.workBoard.connected(g,origin.x,origin.z,x,z))return{x,z};}return null;}
function drive(g,seconds,done){const end=g.state.time+seconds;while(!done()&&g.state.time<end){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);}assert.ok(done(),JSON.stringify({t:g.state.time,items:g.tribe(0).items,banner:g.state.banner}));}
let setup,workerId,ids={};
test.before(()=>{
 const f=nativeDairyVillage(),g=decodeGame(f.save),home=g.campOf(0);workerId=f.worker;
 const t=g.tribe(0);t.age=5;g.state.age=5;g.state.ladderE=1;
 for(const type of ['kiln','ironworks']){const p=legal(g,type,home);assert.ok(p,type);const b=g.makeBld(type,p.x,p.z,0);g.state.buildings.push(b);ids[type]=b.id;g.rebuildWalk();}
 Object.assign(t,{food:20000,foodLots:{provisions:20000},wood:300,stone:50,copper:0,iron:0});t.survival.waterLiters=1500;
 setup=encodeGame(g);validateGameSave(setup);
});

test('recipes exist, are world and age gated, and spend delivered inputs; nothing is minted',()=>{
 for(const k of ['cokeCoal','smeltPigIron','castSteamEngine','boreRifles'])assert.ok(PRODUCTION_RECIPES[k],k);
 for(const k of ['coal','coke','pigIron','steamEngine','rifle'])assert.ok(ITEM_NAMES[k],k);
 const old=decodeGame(setup);delete old.state.ladderE;assert.match(productionIssue(old,'cokeCoal',ids.kiln,workerId),/no coal seams/);
 const g=decodeGame(setup),t=g.tribe(0),I=INDUSTRY_RULES;
 t.age=4;assert.match(productionIssue(g,'cokeCoal',ids.kiln,workerId),/Renaissance/);
 t.age=5;assert.match(productionIssue(g,'castSteamEngine',ids.ironworks,workerId),/Industrial/);
 Object.assign(t.items,{coal:I.cokeCoal,ironOre:I.pigOre,coke:0,pigIron:0});
 assert.equal(beginProduction(g,'cokeCoal',ids.kiln,workerId),true,g.state.banner);assert.equal(t.items.coal,0);
 drive(g,900,()=>(t.items.coke||0)===I.cokeOut);
 t.items.coke=I.pigCoke;
 assert.equal(beginProduction(g,'smeltPigIron',ids.ironworks,workerId),true,g.state.banner);assert.equal(t.items.ironOre,0);assert.equal(t.items.coke,0);
 drive(g,900,()=>(t.items.pigIron||0)===I.pigOut);
 t.age=6;g.state.age=6;
 Object.assign(t.items,{pigIron:I.engineIron,steel:I.engineSteel+I.rifleSteel,bronze:I.engineBronze,coke:I.engineCoke+I.rifleCoke,steamEngine:0,rifle:0});
 assert.equal(beginProduction(g,'castSteamEngine',ids.ironworks,workerId),true,g.state.banner);assert.equal(t.items.pigIron,0);assert.equal(t.items.bronze,0);
 drive(g,1200,()=>(t.items.steamEngine||0)===1);
 assert.equal(beginProduction(g,'boreRifles',ids.ironworks,workerId),true,g.state.banner);assert.equal(t.items.steel,0);
 drive(g,900,()=>(t.items.rifle||0)===I.rifleOut);
 const r=decodeGame(encodeGame(g));assert.equal(r.tribe(0).items.steamEngine,1);assert.equal(r.tribe(0).age,6);
});

function readyVillage(){
 const g=decodeGame(setup),t=g.tribe(0),home=g.campOf(0);
 for(const type of ['warehouse','workshop','forge','market','temple','university','hearth','potter','fibreWorkshop','barracks']){
  if(g.state.buildings.some(b=>b.team===0&&b.type===type))continue;const p=legal(g,type,home)||{x:home.x+30+g.state.buildings.length*9,z:home.z-30};g.state.buildings.push(g.makeBld(type,p.x,p.z,0));
 }
 Object.assign(t,{food:30000,foodLots:{provisions:30000},wood:2000,stone:2000,copper:500,iron:500});
 g.popNow=()=>400;g.stockCap=()=>1e6;return g;
}
test('the advance: Renaissance is no longer final, it needs an ironworks and a held coke and pig iron trade (kept), then age 6 with frozen stats',()=>{
 const g=readyVillage(),t=g.tribe(0);
 assert.equal(finalAge(g),6);assert.deepEqual(ageCostFor(g,6),INDUSTRY_RULES.cost);
 t.items.coke=0;t.items.pigIron=0;
 assert.match(g.ageUpIssue(0),/coke and iron trade/);
 const iw=g.state.buildings.find(b=>b.id===ids.ironworks);iw.build=.5;assert.match(industrialAdvanceIssue(g,0,6),/Ironworks/);iw.build=1;
 t.items.coke=INDUSTRY_RULES.advanceCoke;t.items.pigIron=INDUSTRY_RULES.advancePigIron;
 assert.equal(g.ageUpIssue(0),null,String(g.ageUpIssue(0)));
 const hud=g.snapshot();assert.equal(hud.nextAge,'Industrial');assert.equal(hud.ages.length,7);assert.ok(hud.buildOptions.some(o=>o.type==='ironworks'));
 assert.deepEqual(ageChoiceFor(g.state,5),INDUSTRIAL_AGE_CHOICE);
 const soldier=g.state.units.find(u=>u.team===0);const hp=soldier.maxHp;
 g.commitAge(0,'econ');assert.equal(t.age,6);assert.equal(g.state.age,6);assert.equal(soldier.maxHp,hp,'D3 b: no flat stat growth');
 assert.equal(t.items.coke,INDUSTRY_RULES.advanceCoke,'reserves are kept');assert.equal(AGE_NAMES[6],'Industrial');
 assert.equal(g.ageUpIssue(0),'This society has reached the final age');
 assert.equal(unitEraIssue(g,'rifleman',0),null);assert.match(unitItemShortfall(g,0,'rifleman')||'',/rifle/);
 const raw=encodeGame(g);validateGameSave(raw);const r=decodeGame(JSON.parse(JSON.stringify(raw)));assert.equal(r.tribe(0).age,6);
 delete raw.state.ladderE;assert.throws(()=>decodeGame(JSON.parse(JSON.stringify(raw))),'age 6 outside a ladder E world is a damaged save');
});

test('rival parity: the same advance rule applies to rivals; holders of coal seams cut and coke coal, rivals smelt pig iron, then cast engines and rifles; default worlds none',()=>{
 const g=decodeGame(setup);
 const rivals=g.state.tribes.filter(r=>r.id!==0&&r.id!==3&&r.alive);assert.ok(rivals.length);
 for(const r of rivals){r.age=5;r.food=9000;r.iron=200;r.items={steel:10};}
 assert.equal(/final age/.test(g.ageUpIssue(rivals[0].id)||''),false,'Renaissance is not final for rivals either');
 const issue=industrialAdvanceIssue(g,rivals[0].id,6);assert.match(issue,/Ironworks|coke/);
 for(let i=0;i<16;i++){g.state.time+=301;tickLadderGoods(g);}
 let holders=0;
 for(const r of rivals){
  if(holdsLode(g,r.id,'coal')){holders++;assert.ok((r.items.coal||0)+(r.items.coke||0)>0);assert.ok(r.items.pigIron>0,'a holder smelts its own pig iron');}
  else{assert.ok(!r.items.coal&&!r.items.coke&&!r.items.pigIron,'non-holders get coal only by trade');assert.ok(tradeNeed(g,r.id,'coke')>0,'and want it');}
 }
 assert.equal(holdsLodeE(g,0,'coal'),false);
 for(const r of rivals)r.age=6;
 for(const r of rivals)if(holdsLode(g,r.id,'coal')){r.items.pigIron=30;r.items.coke=30;}
 for(let i=0;i<4;i++){g.state.time+=301;tickLadderGoods(g);}
 for(const r of rivals)if(holdsLode(g,r.id,'coal')){assert.ok(r.items.steamEngine>0);assert.ok(r.items.rifle>0);}
 const d=decodeGame(setup);delete d.state.ladderE;
 for(const r of d.state.tribes){r.age=5;r.food=9000;r.iron=200;r.items={steel:10};}
 for(let i=0;i<10;i++){d.state.time+=301;tickLadderGoods(d);}
 assert.ok(d.state.tribes.every(r=>['coal','coke','pigIron','steamEngine','rifle'].every(k=>!r.items?.[k])),'default worlds produce none');
 if(!holders)console.log('note: no rival holds a coal seam on this seed');
});

test('method rows: practice-learned, parents exist, gates mapped, eraHint matches the legacy age, only in ladder E worlds',()=>{
 assert.deepEqual(methodTableProblems(),[]);
 for(const d of INDUSTRY_METHOD_DEFS){assert.ok(METHOD_BY_ID.get(d.id));assert.ok(d.parents.length>0);for(const p of d.parents)assert.ok(METHOD_BY_ID.get(p),p);}
 for(const [gate,hint] of [['recipe:cokeCoal',5],['recipe:smeltPigIron',5],['building:ironworks',5],['recipe:castSteamEngine',6],['recipe:boreRifles',6],['unit:rifleman',6],['shipClass:steamer',6]]){const id=methodForGate(gate);assert.ok(id&&LADDER_E_METHOD_IDS.has(id),gate);assert.equal(METHOD_BY_ID.get(id).eraHint,hint,gate);}
 assert.equal(BUILDINGS.ironworks.age,5);assert.equal(UNITS.rifleman.age,6);
 const on=fresh(7,{methodsVersion:1,ladderEVersion:1}),off=fresh(7,{methodsVersion:1});
 assert.equal(eraMethodsProgress(off,0,6).total,0,'no Industrial methods outside ladder E');
 assert.ok(eraMethodsProgress(on,0,6).total>=4);
 assert.equal(methodAdjacent(off,0,'kiln.coking'),false);assert.equal(methodAdjacent(on,0,'kiln.coking'),true,'the coking parent (charcoal clamps) is ancestral');
});

test('steam packet: needs a held engine and coal, burns coal each voyage, keeps its pace in any wind; foreign industrial traders sail it',()=>{
 const g=decodeGame(setup),t=g.tribe(0),I=INDUSTRY_RULES;
 const steamer=SHIP_CLASSES.find(c=>c.id==='steamer');assert.ok(steamer);assert.equal(steamer.minAge,6);
 assert.match(steamerShortfall(g,0,'steamer'),/steam engine/);t.items.steamEngine=1;assert.match(steamerShortfall(g,0,'steamer'),/coal/);t.items.coal=I.steamerCoal+2;
 assert.equal(steamerShortfall(g,0,'steamer'),null);spendTradeHullItems(g,0,'steamer');assert.equal(t.items.coal,2);assert.equal(t.items.steamEngine,1,'the engine is fitted, not burned');
 const pts=[{x:0,z:0},{x:100,z:0},{x:100,z:100}];
 for(const time of [10,4000,9000]){g.state.time=time;assert.equal(seaVoyagePace(g,pts,steamer).factor,1);}
 assert.equal(shipClassForAge(6).id,'steamer');assert.equal(shipClassForAge(5).id,'galleon');
});

test('knowledge topic and prestige rows appear only in ladder E worlds',()=>{
 const g=decodeGame(setup);const topic=knowledgeReport(g).topics.find(t=>t.id==='late-industry');assert.ok(topic);assert.match(topic.experiment,/coke/);
 const d=decodeGame(setup);delete d.state.ladderE;assert.ok(!knowledgeReport(d).topics.some(t=>t.id==='late-industry'));
 const before=civicPrestige(d).total,withWorks=civicPrestige(g).total;
 assert.equal(withWorks-before,INDUSTRY_RULES.prestigeIronworks,'a finished ironworks adds its row');
 g.tribe(0).items.steamEngine=9;assert.equal(industryPrestige(g).total,INDUSTRY_RULES.prestigeIronworks+INDUSTRY_RULES.prestigeEngineCap*INDUSTRY_RULES.prestigePerEngine);
 for(const k of GOODS){assert.ok(tradeKindsFor(g).includes(k));assert.ok(TRADE_GOODS[k].worth>0);}
 assert.deepEqual(tradeKindsFor(d).filter(k=>GOODS.includes(k)),[]);assert.ok(TRADE_KINDS.includes('coal'));
});

test('determinism: two ladder E worlds from one seed stay identical after a short run',()=>{
 const run=()=>{let r=12345;const rnd=Math.random;Math.random=()=>{r=(r*1103515245+12345)>>>0;return r/4294967296;};try{const g=fresh(99);for(let i=0;i<40;i++){g.state.paused=false;g.step(.2);}return digest(g);}finally{Math.random=rnd;}};
 assert.equal(run(),run());
});

test('an old save without ladder E loads unchanged; a malformed flag is a damaged save',()=>{
 const f=nativeDairyVillage(),raw=encodeGame(decodeGame(f.save));delete raw.state.ladderE;
 const g=decodeGame(raw);assert.equal(g.state.ladderE,undefined);validateGameSave(encodeGame(g));
 g.state.paused=false;for(let i=0;i<40;i++)g.step(.5);assert.deepEqual(g.simulationErrors,[]);
 raw.state.ladderE=2;assert.throws(()=>decodeGame(raw));
});
