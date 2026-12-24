// The ages after Electric exist wherever ages are counted: names, ceilings, gates, crafts, saves, lists, and an old world that comes this far.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {AGE_STAT,BUILDINGS,BUILD_ORDER,BUILD_TIME} from '../src/game/constants.ts';
import {AGE_NAMES,lastWorldAge,ageName} from '../src/game/ladder/industry.ts';
import {finalAge,ageCostFor,collieryPlacementIssue} from '../src/game/ladder/ladderE.ts';
import {buildingEraIssue,unitEraIssue} from '../src/game/methodGates.ts';
import {ageChoiceFor} from '../src/game/ageBenefits.ts';
import {newWorldArgs,DEFAULT_START_OPTIONS} from '../src/game/startOptions.ts';
import {FUTURE,FUTURE_BUILDINGS,FUTURE_RECIPES,FUTURE_KW} from '../src/game/eras/ages.ts';
import {FUTURE_NEEDS,FUTURE_WORK} from '../src/game/eras/work.ts';
import {PRODUCTION_RECIPES,ITEM_NAMES} from '../src/game/production.ts';
import {ITEM_PACKED_LITERS} from '../src/game/inventoryVolume.ts';
import {FUTURE_METHOD_DEFS} from '../src/game/methods/defs-future.ts';
import {METHOD_BY_ID,methodTableProblems,eraMethodsProgress} from '../src/game/methods/index.ts';
import {effectGates} from '../src/game/methods/legacy.ts';
import {ageProgress} from '../src/game/methods/ages.ts';
import {evidenceMissing} from '../src/game/methods/insight.ts';
import {testSetAge} from '../src/game/testing.ts';
import {runExtensionTicks} from '../src/game/extensions.ts';
import {openFuture,emptyFuture} from '../src/game/eras/future.ts';
import {buildingHelp} from '../src/ui/buildingHelp.ts';
import {carvedBuildingSpec} from '../src/scene/buildingStyleMap.ts';
import {tradeKindsFor} from '../src/game/tradeNeeds.ts';
import {FUTURE_GOOD_KINDS} from '../src/game/eras/goods.ts';
const world=(opts={})=>{const g=new Game();g.reset(345,14,opts);g.enterIsland();return g;};
const wide={methodsVersion:1,ladderFVersion:1,ladderGVersion:1};

test('a new game goes on to the Solar Age; a world without the flag stops where it did',()=>{
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:true}).request.ladderGVersion,1);
 assert.deepEqual(AGE_NAMES.slice(7),['Electric','Atomic','Information','Solar']);assert.ok(!AGE_NAMES.includes('Space'));
 const g=world(wide),f=world({ladderFVersion:1});assert.equal(finalAge(g),10);assert.equal(lastWorldAge(g.state),10);assert.equal(finalAge(f),7);assert.equal(f.state.ladderG,undefined);
 assert.equal(g.snapshot().ages.at(-1),'Solar');assert.equal(g.snapshot().ages.length,11);assert.equal(f.snapshot().ages.length,8);
 for(let a=8;a<=10;a++){assert.ok(ageCostFor(g,a).pop>ageCostFor(g,a-1).pop);assert.equal(ageCostFor(f,a),null);assert.equal(AGE_STAT[a],AGE_STAT[7]);assert.ok(ageChoiceFor(g.state,a-1).econ.name);}
 assert.equal(ageCostFor(g,11),null);assert.equal(ageName(10),'Solar');
 assert.match(buildingEraIssue(f,'reactor',0),/stops at the Electric/);assert.match(unitEraIssue(f,'tank',0),/stops at the Electric/);
 assert.ok(!f.state.lodes.some(n=>n.kind==='oil'));for(const k of ['oil','uranium'])assert.ok(g.state.lodes.some(n=>n.kind===k),k);
 // sites of every older kind stay where they were
 const old=l=>l.filter(n=>n.kind!=='oil'&&n.kind!=='uranium');assert.deepEqual(old(g.state.lodes),old(f.state.lodes));
 assert.ok(FUTURE_GOOD_KINDS.every(k=>tradeKindsFor(g).includes(k)&&!tradeKindsFor(f).includes(k)));
});
test('every new building is complete: menu, time, picture, short card, a reason to build it and work or current to do',()=>{
 for(const [type,d] of Object.entries(FUTURE_BUILDINGS)){
  assert.ok(BUILDINGS[type]&&BUILD_ORDER.includes(type)&&BUILD_TIME[type]>0,type);const help=buildingHelp(type,d.hint);assert.ok(help.length<=125&&help.split(/(?<=[.!?])\s+/).length<=2,`${type}: ${help.length}`);
  assert.equal(typeof FUTURE_NEEDS[type],'function',type);assert.ok(FUTURE_WORK[type].every(w=>PRODUCTION_RECIPES[w.recipe].workplace===type),type);
  assert.ok(FUTURE_WORK[type].length||FUTURE_KW[type]||d.pop>0||['substation','windFarm','solarField','batteryHouse'].includes(type),type+' does something');
  assert.ok(carvedBuildingSpec({worldSeed:7,type,id:3,era:d.age,footprint:{w:d.w,d:d.d}}).parts.length>3,type+' is drawn');
 }
 for(const [k,r] of Object.entries(FUTURE_RECIPES)){assert.ok(PRODUCTION_RECIPES[k],k);for(const i of [...Object.keys(r.inputs),...Object.keys(r.outputs)]){assert.ok(ITEM_NAMES[i],i);assert.ok(ITEM_PACKED_LITERS[i]>0,i);}}
});
test('crafts: every row grows from one before it, opens something real, and each age has enough of them',()=>{
 assert.deepEqual(methodTableProblems(),[]);const g=world(wide),f=world({methodsVersion:1,ladderFVersion:1});
 for(const d of FUTURE_METHOD_DEFS){assert.ok(d.parents.every(p=>METHOD_BY_ID.get(p)),d.id);assert.ok(d.parents.some(p=>METHOD_BY_ID.get(p).eraHint<=d.eraHint),d.id);
  for(const gate of effectGates(d.effect)){const[kind,id]=gate.split(':');assert.ok(kind==='building'?BUILDINGS[id]:kind==='recipe'?PRODUCTION_RECIPES[id]:kind==='unit',gate);}
  for(const m of evidenceMissing(g,0,d))assert.match(m,/^[a-z]+:\w+ \d+\/\d+$/);}
 for(const w of [g,f])w.state.methods.teams['0']??={};for(const s of [g.state,f.state])delete s.stoneCamp;
 for(let a=8;a<=10;a++){assert.ok(eraMethodsProgress(g,0,a).total>=4,`age ${a}`);assert.equal(eraMethodsProgress(f,0,a).total,0);g.tribe(0).age=a-1;const p=ageProgress(g,0,a);assert.ok(p&&p.craftsNeeded>=3&&!p.ready);assert.equal(ageProgress(f,0,a),null);}
});
test('wells and mines stand at their seam, and nowhere else',()=>{
 const g=world(wide);for(const [type,kind,word] of [['oilWell','oil','oil seep'],['uraniumMine','uranium','uranium vein']]){const n=g.state.lodes.find(n=>n.kind===kind);
  assert.equal(collieryPlacementIssue(g,type,n.x+5,n.z),null);assert.match(collieryPlacementIssue(g,type,n.x+400,n.z+400),new RegExp(word));}
});
test('the test lab opens every age with its crafts, and a save of the last age loads',()=>{
 const g=world(wide);g.testMode=true;testSetAge(g,99);assert.equal(g.state.age,FUTURE.last);assert.equal(buildingEraIssue(g,'spaceport',0),null);assert.equal(buildingEraIssue(g,'reactor',0),null);
 assert.equal(g.ageUpIssue(0),'This society has reached the final age');const raw=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(raw);const back=decodeGame(raw);assert.equal(back.tribe(0).age,10);assert.equal(back.state.ladderG,1);
 const bad=structuredClone(raw);delete bad.state.ladderG;assert.throws(()=>validateGameSave(bad),'the last ages need their flag');const bad2=structuredClone(raw);delete bad2.state.ladderF;assert.throws(()=>validateGameSave(bad2));
});
test('an old world that has come to the Electric Age finds the road open, and a broken record is mended, not refused',()=>{
 const g=world({methodsVersion:1,ladderFVersion:1}),n=g.state.lodes.length;runExtensionTicks(g,.1);assert.equal(g.state.ladderG,undefined,'nobody has come that far');g.tribe(1).age=7;g.state.time+=61;runExtensionTicks(g,.1);assert.equal(g.state.ladderG,1);assert.equal(finalAge(g),10);assert.ok(g.state.lodes.length>n);const ids=g.state.lodes.map(n=>n.id);assert.equal(new Set(ids).size,ids.length);assert.ok(Math.max(...ids)<g.state.nextId);assert.equal(openFuture(g),false);
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(raw);
 raw.state.future={...emptyFuture(),burnt:'x',shut:[{from:0,to:99,since:1},{from:0,to:1,since:2}],flights:[{id:1}],colonies:'no',worn:{7:3}};const back=decodeGame(raw);assert.deepEqual(back.state.future.shut,[{from:0,to:1,since:2}]);assert.equal(back.state.future.burnt,0);assert.deepEqual(back.state.future.flights,[]);assert.deepEqual(back.state.future.colonies,[]);assert.deepEqual(back.state.future.worn,{});
});
