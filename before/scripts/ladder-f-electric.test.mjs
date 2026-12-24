// ELEC1 ladder F: the Electric Age (age 7), opt-in on top of ladder E. Default digests, age ceiling, items and recipes, power flow with brownout,
// lamps, telegraph, advance rule, saves and determinism. Rival parity and methods are in elec1-parity.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {SAVE_VERSION,BUILDINGS,BUILD_ORDER,AGE_COST,AGE_STAT,AGE_CHOICES,AGES} from '../src/game/constants.ts';
import {beginProduction,productionIssue,PRODUCTION_RECIPES,ITEM_NAMES} from '../src/game/production.ts';
import {ELECTRIC_RULES as R,ELECTRIC_ITEMS,ELECTRIC_AGE_CHOICE,isLadderFBuilding} from '../src/game/ladder/electric.ts';
import {AGE_NAMES} from '../src/game/ladder/industry.ts';
import {finalAge,ageCostFor} from '../src/game/ladder/ladderE.ts';
import {electricAdvanceIssue,electricPrestige,ladderFBuildingIssue} from '../src/game/ladder/ladderF.ts';
import {gridOf,gridWorkRate,gridIssue,tickPower,electricLit,telegraphCapacityBonus,gridSummary} from '../src/game/ladder/power.ts';
import {tradeCapacityMax} from '../src/game/tradeFleet.ts';
import {ageChoiceFor} from '../src/game/ageBenefits.ts';
import {buildingEraIssue} from '../src/game/methodGates.ts';
import {newWorldArgs,FULL_HEARTHWILD_FLAGS,sanitizeStartOptions,DEFAULT_START_OPTIONS} from '../src/game/startOptions.ts';

/** sha256 prefix of encodeGame(fresh default world) on origin/main 6dfec05 (same digest function as late2-industry). */
const BASE={1:'52c22768b64a9302',42:'cff4533208206caa'};
function fresh(seed,opts={}){let r=seed>>>0||1;const rnd=Math.random;Math.random=()=>{r=(Math.imul(r,1103515245)+12345)>>>0;return r/4294967296;};try{const g=new Game();g.reset(seed,undefined,opts);g.enterIsland();return g;}finally{Math.random=rnd;}}
const digest=g=>{const s=encodeGame(g);delete s.savedAt;return createHash('sha256').update(JSON.stringify(s)).digest('hex');};
function legal(g,type,origin,from=12){for(let r=from;r<=120;r+=4)for(let i=0;i<24;i++){const x=origin.x+Math.cos(i*Math.PI/12)*r,z=origin.z+Math.sin(i*Math.PI/12)*r;if(g.placementIssue(type,x,z,0)===null&&g.workBoard.connected(g,origin.x,origin.z,x,z))return{x,z};}return null;}
function drive(g,seconds,done){const end=g.state.time+seconds;while(!done()&&g.state.time<end){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);}assert.ok(done(),JSON.stringify({t:g.state.time,items:g.tribe(0).items,banner:g.state.banner}));}
const add=(g,type,p)=>{const b=g.makeBld(type,p.x,p.z,0);g.state.buildings.push(b);g.rebuildWalk();return b;};

test('options: ladderF maps to ladderFVersion and implies ladder E, the Full preset carries it, SAVE_VERSION and AGE_CHOICES are unchanged',()=>{
 const a=newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false,ladderF:true}).request;assert.equal(a.ladderFVersion,1);assert.equal(a.ladderEVersion,1);
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false}).request.ladderFVersion,undefined);
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:true}).request.ladderFVersion,1);assert.equal(FULL_HEARTHWILD_FLAGS.ladderFVersion,1);
 assert.equal(sanitizeStartOptions({ladderF:true}).ladderF,true);
 assert.equal(SAVE_VERSION,17);assert.equal(AGE_CHOICES.length,5);assert.equal(AGES.length,6);assert.equal(AGE_COST.length,6);assert.deepEqual(AGE_STAT.slice(0,6),[1,1.1,1.22,1.35,1.5,1.68]);
});

test('default and ladder E worlds: no ladder F, ceilings stay 5 and 6, digests bit-identical, nothing electric offered',()=>{
 for(const seed of [1,42]){
  const d=fresh(seed),e=fresh(seed,{ladderEVersion:1}),f=fresh(seed,{ladderFVersion:1});
  assert.equal(d.state.ladderF,undefined);assert.ok(!('ladderF' in JSON.parse(JSON.stringify(d.state))));assert.equal(e.state.ladderF,undefined);
  assert.equal(finalAge(d),5);assert.equal(finalAge(e),6);assert.equal(finalAge(f),7);
  assert.equal(ageCostFor(d,7),null);assert.equal(ageCostFor(e,7),null);assert.deepEqual(ageCostFor(f,7),R.cost);assert.equal(ageCostFor(f,8),null);
  assert.equal(d.snapshot().ages.length,6);assert.equal(e.snapshot().ages.length,7);assert.deepEqual(f.snapshot().ages.slice(1),AGE_NAMES.slice(1,8));assert.equal(f.snapshot().ages[7],'Electric');
  for(const t of ['powerStation','machineShop','telegraphOffice']){assert.match(buildingEraIssue(d,t,0),/no electric/);assert.match(buildingEraIssue(e,t,0),/no electric/);assert.match(ladderFBuildingIssue(e,t),/no electric/);assert.equal(ladderFBuildingIssue(f,t),null);}
  for(const w of [d,e])assert.ok(!w.snapshot().buildOptions.some(o=>isLadderFBuilding(o.type)));
  assert.equal(digest(d).slice(0,16),BASE[seed],'default world bit-identical to origin/main');
  assert.deepEqual(f.state.lodes,e.state.lodes,'ladder F adds no map nodes');assert.equal(f.state.nextId,e.state.nextId);
  const t=e.tribe(0);t.age=5;e.state.age=5;assert.match(e.ageUpIssue(0),/^(?!.*final age)/);const ft=f.tribe(0);ft.age=6;f.state.age=6;assert.match(f.ageUpIssue(0),/^(?!.*final age)/);
  for(const k of ELECTRIC_ITEMS)assert.ok(ITEM_NAMES[k],k);
  for(const k of ['drawCopperWire','castDynamo','makeArcLamp','makeTelegraphSet'])assert.ok(PRODUCTION_RECIPES[k],k);
 }
});

test('age 7 data: own choice pair, frozen stat, names, ageIssue final in an F world at 7, persistence ceilings',()=>{
 assert.equal(AGE_STAT[7],1.68);assert.equal(ageChoiceFor({},6),ELECTRIC_AGE_CHOICE);assert.notEqual(ageChoiceFor({},5),ELECTRIC_AGE_CHOICE);
 const f=fresh(1,{ladderFVersion:1}),t=f.tribe(0);t.age=7;f.state.age=7;assert.equal(f.ageUpIssue(0),'This society has reached the final age');
 const s=encodeGame(f);validateGameSave(s);const r=decodeGame(JSON.parse(JSON.stringify(s)));assert.equal(r.tribe(0).age,7);assert.equal(r.state.ladderF,1);
 const bad=JSON.parse(JSON.stringify(s));delete bad.state.ladderF;assert.throws(()=>validateGameSave(bad),'age 7 needs ladderF');
 const bad2=JSON.parse(JSON.stringify(s));delete bad2.state.ladderE;assert.throws(()=>validateGameSave(bad2),'ladderF needs ladderE');
 const e=fresh(1,{ladderEVersion:1});e.tribe(0).age=7;e.state.age=7;assert.throws(()=>validateGameSave(encodeGame(e)),'E-only world stops at 6');
});

let setup,workerId,ids={},home;
test.before(()=>{
 const f=nativeDairyVillage(),g=decodeGame(f.save);home=g.campOf(0);workerId=f.worker;
 const t=g.tribe(0);t.age=7;g.state.age=7;g.state.ladderE=1;g.state.ladderF=1;
 for(const type of ['ironworks','workshop']){if(g.state.buildings.some(b=>b.team===0&&b.type===type&&g.finished(b))){ids[type]=g.state.buildings.find(b=>b.team===0&&b.type===type&&g.finished(b)).id;continue;}const p=legal(g,type,home);assert.ok(p,type);ids[type]=add(g,type,p).id;}
 const ps=legal(g,'powerStation',home);assert.ok(ps,'power station site');ids.powerStation=add(g,'powerStation',ps).id;
 const ms=legal(g,'machineShop',ps,10);assert.ok(ms,'machine shop site');ids.machineShop=add(g,'machineShop',ms).id;
 Object.assign(t,{food:20000,foodLots:{provisions:20000},wood:300,stone:50,copper:60,iron:0});t.survival.waterLiters=1500;
 setup=encodeGame(g);validateGameSave(setup);
});

test('recipes: wire from copper, dynamo from wire pig iron and steel; batches pay inputs and nothing is minted; world gate',()=>{
 const g=decodeGame(setup),t=g.tribe(0);
 t.copper=R.wireCopper;
 assert.equal(beginProduction(g,'drawCopperWire',ids.workshop,workerId),true,g.state.banner);assert.equal(Math.floor(t.copper),0);
 drive(g,900,()=>(t.items.copperWire||0)===R.wireOut);
 Object.assign(t.items,{copperWire:R.dynamoWire,pigIron:R.dynamoPigIron,steel:R.dynamoSteel});
 assert.equal(beginProduction(g,'castDynamo',ids.ironworks,workerId),true,g.state.banner);assert.equal(t.items.copperWire,0);assert.equal(t.items.pigIron,0);
 drive(g,900,()=>(t.items.dynamo||0)===R.dynamoOut);
 t.items.copperWire=0;t.items.steel=0;assert.match(productionIssue(g,'castDynamo',ids.ironworks,workerId),/wire|steel|iron/i,'no stock, no batch');
 const old=decodeGame(setup);delete old.state.ladderF;assert.match(productionIssue(old,'drawCopperWire',ids.workshop,workerId),/no electric power/);
 const r=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.equal(r.tribe(0).items.dynamo,R.dynamoOut);
});

test('power flow: a station needs a dynamo, steam needs an engine and burning coal; wire strings lines; a machine shop runs at the supplied share',()=>{
 const g=decodeGame(setup),t=g.tribe(0);t.items={};
 assert.equal(gridOf(g,0).supply,0);assert.match(gridIssue(g,g.state.buildings.find(b=>b.id===ids.machineShop)),/wire|current/);
 assert.match(gridSummary(g,g.state.buildings.find(b=>b.id===ids.powerStation)),/dynamo/);
 t.items={dynamo:1,copperWire:1};assert.equal(gridOf(g,0).supply,0,'no engine and no river wheel here: no current');
 t.items={dynamo:1,steamEngine:1,coal:5,copperWire:1};let grid=gridOf(g,0);assert.equal(grid.supply,R.steamKw);assert.equal(grid.stations[0].mode,'steam');
 assert.equal(grid.demand,R.draw.machineShop);assert.equal(grid.share,1);assert.equal(gridWorkRate(g,g.state.buildings.find(b=>b.id===ids.machineShop)),1);
 t.items.copperWire=0;assert.equal(gridOf(g,0).wired.size,0,'no wire, no line');assert.equal(gridWorkRate(g,g.state.buildings.find(b=>b.id===ids.machineShop)),0);
 assert.match(gridIssue(g,g.state.buildings.find(b=>b.id===ids.machineShop)),/No wire in store/);
 t.items.copperWire=0.5;assert.equal(gridOf(g,0).wired.size,0,'a part-spool is no line');
 // a second dynamo and station cannot appear from nothing: stations beyond the dynamos held yield nothing
 const ps=g.state.buildings.find(b=>b.id===ids.powerStation),p2=legal(g,'powerStation',ps,14);add(g,'powerStation',p2);
 t.items={dynamo:1,steamEngine:1,coal:5,copperWire:1};grid=gridOf(g,0);assert.equal(grid.stations.filter(s=>s.fitted).length,1);assert.equal(grid.supply,R.steamKw);
 t.items.dynamo=2;assert.equal(gridOf(g,0).supply,2*R.steamKw);
 const ms=g.state.buildings.find(b=>b.id===ids.machineShop);
 // brownout: three more machine shops (4 x 1.5 = 6 kW asked of 4 kW): everyone slows to the same share
 for(let i=0;i<3;i++){const p=legal(g,'machineShop',ps,16+i*6);assert.ok(p);add(g,'machineShop',p);}
 t.items={dynamo:1,steamEngine:1,coal:50,copperWire:9};grid=gridOf(g,0);assert.equal(grid.demand,4*R.draw.machineShop);
 assert.ok(Math.abs(grid.share-R.steamKw/(4*R.draw.machineShop))<1e-9);assert.ok(Math.abs(gridWorkRate(g,ms)-grid.share)<1e-9);assert.ok(grid.share<1&&grid.share>R.machineMinShare);
 assert.match(gridSummary(g,ms),/grid at 67%/);
 // econ pick: efficient dynamos +25%, player only
 g.state.agePicks=['econ','econ','econ','econ','econ','econ','econ'];const econ=gridOf(g,0).supply;assert.ok(econ>=R.steamKw);
});

test('steam stations burn 1 coal per period while the grid draws, never below zero; no draw, no burn',()=>{
 const g=decodeGame(setup),t=g.tribe(0);t.items={dynamo:1,steamEngine:1,coal:3,copperWire:2};
 g.state.time=1000;tickPower(g,.2);assert.equal(t.items.coal,3,'no period crossed');
 g.state.time=Math.ceil(1000/R.steamCoalSeconds)*R.steamCoalSeconds+.1;tickPower(g,.2);assert.equal(t.items.coal,2);
 t.items.copperWire=0;g.state.time+=R.steamCoalSeconds;tickPower(g,R.steamCoalSeconds);assert.equal(t.items.coal,2,'nothing wired draws nothing');
 t.items.copperWire=2;t.items.coal=1;g.state.time+=R.steamCoalSeconds;tickPower(g,R.steamCoalSeconds);assert.equal(t.items.coal,0);
 const old=decodeGame(setup);delete old.state.ladderF;old.tribe(0).items={coal:3};old.state.time+=1000;tickPower(old,1000);assert.equal(old.tribe(0).items.coal,3);
});

test('machine shop recipes run powered and stall without current: lamps and telegraph sets are paid batches',()=>{
 const g=decodeGame(setup),t=g.tribe(0);
 Object.assign(t.items,{dynamo:1,steamEngine:1,coal:40,copperWire:R.lampWire+R.telegraphWire+2,charcoal:R.lampCharcoal,steel:R.lampSteel+R.telegraphSteel});
 assert.equal(beginProduction(g,'makeArcLamp',ids.machineShop,workerId),true,g.state.banner);assert.equal(t.items.charcoal,0);
 drive(g,1200,()=>(t.items.arcLamp||0)===R.lampOut);
 assert.equal(beginProduction(g,'makeTelegraphSet',ids.machineShop,workerId),true,g.state.banner);
 drive(g,1500,()=>(t.items.telegraphSet||0)===R.telegraphOut);
 t.items.dynamo=0;assert.match(productionIssue(g,'makeArcLamp',ids.machineShop,workerId),/current|power|wire|stock|Need/i);
});

test('electric light: lamps held light posts within reach and lift the night work and guard penalty; dim below half supply; telegraph widens trade capacity',()=>{
 const g=decodeGame(setup),t=g.tribe(0);
 const ps=g.state.buildings.find(b=>b.id===ids.powerStation);
 const post=legal(g,'watchtower',ps,20);assert.ok(post,'post site');const wt=add(g,'watchtower',post);
 const far={x:wt.x+R.lampRadius+3,z:wt.z};
 t.items={dynamo:1,steamEngine:1,coal:20,copperWire:2,arcLamp:0};
 assert.equal(gridOf(g,0).lamps.length,0,'no lamp, no lamp post');
 t.items.arcLamp=1;assert.equal(electricLit(g,wt.x+2,wt.z,0),true);assert.equal(g.nearTorch(wt.x+2,wt.z,0),true,'night work and guards read nearTorch');
 assert.equal(gridOf(g,0).lamps.length,1);
 // too little current: lamps go dim
 t.items={dynamo:1,steamEngine:0,coal:0,copperWire:2,arcLamp:1};assert.equal(electricLit(g,wt.x+2,wt.z,0),false);
 // telegraph
 const tp=legal(g,'telegraphOffice',ps,18);assert.ok(tp);add(g,'telegraphOffice',tp);
 t.items={dynamo:1,steamEngine:1,coal:20,copperWire:3,telegraphSet:0};const base=tradeCapacityMax(g,0);assert.equal(telegraphCapacityBonus(g,0),0,'no set held');
 t.items.telegraphSet=1;assert.equal(telegraphCapacityBonus(g,0),R.telegraphCapacity);assert.equal(tradeCapacityMax(g,0),base+R.telegraphCapacity);
 const d=decodeGame(setup);delete d.state.ladderF;d.tribe(0).items={dynamo:1,steamEngine:1,coal:20,copperWire:3,telegraphSet:1,arcLamp:3};
 assert.equal(telegraphCapacityBonus(d,0),0);assert.equal(electricLit(d,wt.x,wt.z,0),false);assert.equal(gridOf(d,0).stations.length,0);
});

test('advance rule and prestige: a finished power station plus wire and a dynamo held (kept), same for every society',()=>{
 const g=decodeGame(setup),t=g.tribe(0);t.age=6;g.state.age=6;t.items={};
 assert.match(electricAdvanceIssue(g,0,7),/hold 12 copper wire and 1 dynamo/);
 t.items={copperWire:R.advanceWire,dynamo:R.advanceDynamo};assert.equal(electricAdvanceIssue(g,0,7),null);assert.equal(electricAdvanceIssue(g,0,6),null,'only the step into age 7');
 const none=decodeGame(setup);none.state.buildings=none.state.buildings.filter(b=>b.type!=='powerStation');none.tribe(0).items={copperWire:20,dynamo:2};
 assert.match(electricAdvanceIssue(none,0,7),/Power station/);
 assert.match(g.ageUpIssue(0)??'',/^(?!.*(wire and 1 dynamo|Power station))/,'readiness passes the electric row once held');
 t.items={copperWire:R.advanceWire,dynamo:1,arcLamp:3};const p=electricPrestige(g,0);assert.deepEqual(p.rows.map(r=>r.id),['electric:powerStation','electric:arcLamps:3']);assert.equal(p.total,R.prestigeStation+3*R.prestigePerLamp);
 assert.equal(electricPrestige(fresh(1),0),null);
});

test('determinism and save round trip with the electric buildings and goods standing',()=>{
 const run=()=>{let r=12345;const rnd=Math.random;Math.random=()=>{r=(r*1103515245+12345)>>>0;return r/4294967296;};try{const g=decodeGame(setup);g.tribe(0).items={dynamo:1,steamEngine:1,coal:30,copperWire:4};for(let i=0;i<60;i++){g.state.paused=false;g.step(.2);}return digest(g);}finally{Math.random=rnd;}};
 assert.equal(run(),run());
 const g=decodeGame(setup);const r=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 assert.equal(r.state.buildings.filter(b=>isLadderFBuilding(b.type)).length,g.state.buildings.filter(b=>isLadderFBuilding(b.type)).length);assert.equal(r.state.ladderF,1);
});
