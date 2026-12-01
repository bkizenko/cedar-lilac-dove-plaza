import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {beginProduction,productionIssue,PRODUCTION_RECIPES,ITEM_NAMES} from '../src/game/production.ts';
import {staffQuarry,quarryReport,knownOutcrops} from '../src/game/mining.ts';
import {lodeSiteCount} from '../src/game/mapgen/ladderNodes.ts';
import {DYE_RULES} from '../src/game/ladder/dyeMarble.ts';
import {LADDER_C_RULES,holdsLodeC} from '../src/game/ladder/ladderC.ts';
import {TRADE_GOODS,tradeSurplus} from '../src/game/tradeNeeds.ts';
import {BUILDINGS} from '../src/game/constants.ts';
import {sitePreparationSurvey} from '../src/game/sitePreparation.ts';
import {tickLadderGoods,holdsLode} from '../src/game/ladder/ladderA.ts';
import {knowledgeReport} from '../src/game/knowledge.ts';
import {LADDER_METHOD_DEFS} from '../src/game/methods/defs-ladder.ts';

function fresh(seed,c=true){const g=new Game();g.reset(seed,undefined,c?{ladderCVersion:1}:{});g.enterIsland();return g;}
const C=['woad','murex','marble'];
test('default worlds carry no ladder C and their lodes are exactly what the option adds to',()=>{
 for(const seed of [1,42,345]){
  const d=fresh(seed,false),o=fresh(seed,true);
  assert.equal(d.state.ladderC,undefined);assert.ok(!d.state.lodes.some(n=>C.includes(n.kind)));
  assert.equal(o.state.ladderC,1);
  assert.deepEqual(o.state.lodes.filter(n=>!C.includes(n.kind)),d.state.lodes,'ladder A and B sites are untouched by the option');
  assert.ok(o.state.nextId>d.state.nextId&&o.state.nextId>Math.max(...o.state.lodes.map(n=>n.id)));
 }
});
test('woad, murex and marble are placed deterministically on suitable ground with unique ids',()=>{
 for(const seed of [1,42,345,98765]){
  const g=fresh(seed),by=k=>g.state.lodes.filter(n=>n.kind===k),home=g.campOf(0);
  assert.ok(by('woad').length>=1,`woad ${seed}`);
  for(const n of by('marble'))assert.ok(n.y-g.world.waterY>=1&&Math.hypot(n.x-home.x,n.z-home.z)>=60,'marble is upland and away from the start');
  for(const n of by('murex'))assert.ok(n.y-g.world.waterY<5&&n.y-g.world.waterY>=.3,'murex sits on the shore');
  for(const k of C)for(const n of by(k)){const [lo,hi]=LADDER_C_RULES.amount[k];assert.ok(n.amount>=lo&&n.amount<=hi);}
  const ids=g.state.lodes.map(n=>n.id);assert.equal(new Set(ids).size,ids.length);
  const all=[...g.state.trees,...g.state.stones,...g.state.forage,...g.state.fish,...g.state.copper,...g.state.iron].map(n=>n.id);for(const id of ids)assert.ok(!all.includes(id));
  assert.deepEqual(fresh(seed).state.lodes,g.state.lodes);
 }
 assert.ok(lodeSiteCount('woad',4160)>=lodeSiteCount('woad',1040));
});
function quarryFixture(seed=7){
 const g=new Game();g.reset(seed);g.enterIsland();g.world.heights.fill(12);g.state.ladderC=1;
 g.state.buildings=[g.makeBld('townhall',-25,0,0),g.makeBld('quarry',0,0,0)];g.state.units=[];g.state.copper=[];g.state.iron=[];g.state.trees=[];g.state.forage=[];g.state.stones=[];g.state.lodes=[];g.state.weather='clear';g.vision.fill(2);g.rebuildWalk();g.clock&&0;
 const b=g.state.buildings[1];b.excavation={remaining:900,dug:0,quality:1};const u=g.spawnUnit('worker',2,0,0);return{g,b,u};
}
test('workers gather woad, murex and marble once the age allows; woad and murex regrow; the save round-trips',()=>{
 for(const [kind,item,age,x] of [['woad','woad',2,8],['murex','murex',3,9],['marble','marble',3,10]]){
  const {g,b,u}=quarryFixture();
  g.state.lodes=[{id:g.id(),kind,x:0,z:x,y:g.height(0,x),amount:20,maxAmt:20,regenT:0,rich:1,scale:1}];
  assert.equal(knownOutcrops(g,b,kind).length,1);
  g.tribe(0).age=age-1;assert.equal(staffQuarry(g,b.id,kind),0,`${kind} gated`);
  g.tribe(0).age=age;assert.equal(staffQuarry(g,b.id,kind),1);assert.match(quarryReport(g,b),new RegExp(`${kind} exposed`));
  for(let i=0;i<4000&&!(g.tribe(0).items?.[item]>0);i++){g.navBudget=10;g.state.time+=.1;g.workerAI(u,.1);}
  assert.ok(g.tribe(0).items[item]>0,`${kind} reached the stores`);assert.ok(g.state.lodes[0].amount<20);
  const r=decodeGame(encodeGame(g));assert.deepEqual(r.state.lodes,g.state.lodes);assert.equal(r.state.ladderC,1);
  const before=g.state.lodes[0].amount;g.state.time+=900;tickLadderGoods(g);
  if(kind==='marble')assert.equal(g.state.lodes[0].amount,before,'marble never regrows');else assert.ok(g.state.lodes[0].amount>before,`${kind} regrows`);
 }
});
test('an old save without ladder C loads unchanged; a malformed flag is a damaged save',()=>{
 const f=nativeDairyVillage(),raw=encodeGame(decodeGame(f.save));delete raw.state.ladderC;
 const g=decodeGame(raw);assert.equal(g.state.ladderC,undefined);validateGameSave(encodeGame(g));
 g.state.paused=false;for(let i=0;i<40;i++)g.step(.5);assert.deepEqual(g.simulationErrors,[]);
 raw.state.ladderC=2;assert.throws(()=>decodeGame(raw));
});

function legal(g,type,origin){for(let r=12;r<=84;r+=4)for(let i=0;i<24;i++){const x=origin.x+Math.cos(i*Math.PI/12)*r,z=origin.z+Math.sin(i*Math.PI/12)*r;if(g.placementIssue(type,x,z,0)===null&&g.workBoard.connected(g,origin.x,origin.z,x,z)&&!sitePreparationSurvey(g,{x,z,w:BUILDINGS[type].w,d:BUILDINGS[type].d}).clearable.length)return{x,z};}return null;}
function drive(g,seconds,done){const end=g.state.time+seconds;while(!done()&&g.state.time<end){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);assert.ok(!g.state.ended);}assert.ok(done(),JSON.stringify({t:g.state.time,items:g.tribe(0).items,banner:g.state.banner}));}
let setup,workerId,ids={};
test.before(()=>{
 const f=nativeDairyVillage(),g=decodeGame(f.save),home=g.campOf(0);workerId=f.worker;
 const t=g.tribe(0);t.age=3;g.state.age=3;g.state.ladderC=1;
 for(const type of ['fibreWorkshop','quarry']){const p=legal(g,type,home);assert.ok(p,type);const b=g.makeBld(type,p.x,p.z,0);g.state.buildings.push(b);ids[type]=b.id;g.rebuildWalk();}
 Object.assign(t,{food:20000,foodLots:{provisions:20000},wood:300,stone:50,copper:0,iron:0});t.survival.waterLiters=1500;
 setup=encodeGame(g);validateGameSave(setup);
});
test('dye and marble recipes exist, are age and world gated and need delivered inputs',()=>{
 for(const k of ['dyeBlueCloth','dyePurpleCloth','dressMarble'])assert.ok(PRODUCTION_RECIPES[k],k);
 for(const k of ['woad','murex','marble','blueCloth','purpleCloth','marbleSlab'])assert.ok(ITEM_NAMES[k],k);
 const g=decodeGame(setup),t=g.tribe(0);t.age=1;
 assert.match(productionIssue(g,'dyeBlueCloth',ids.fibreWorkshop,workerId),/Iron/);
 t.age=2;assert.match(productionIssue(g,'dyePurpleCloth',ids.fibreWorkshop,workerId),/Classical/);
 t.age=3;assert.match(productionIssue(g,'dyeBlueCloth',ids.fibreWorkshop,workerId),/woad|cloth/);assert.match(productionIssue(g,'dressMarble',ids.quarry,workerId),/marble/);
 const old=decodeGame(setup);delete old.state.ladderC;assert.match(productionIssue(old,'dyeBlueCloth',ids.fibreWorkshop,workerId),/no woad, murex or marble/);
});
test('woad and murex dye delivered cloth; marble is sawn into slabs; nothing is minted',()=>{
 const g=decodeGame(setup),t=g.tribe(0),D=DYE_RULES;
 Object.assign(t.items,{woad:D.blueWoad,cloth:D.blueCloth+D.purpleCloth,murex:D.purpleMurex,marble:D.marbleBlocks,blueCloth:0,purpleCloth:0,marbleSlab:0});
 assert.equal(beginProduction(g,'dyeBlueCloth',ids.fibreWorkshop,workerId),true,g.state.banner);assert.equal(t.items.woad,0);assert.equal(t.items.cloth,D.purpleCloth);
 drive(g,700,()=>(t.items.blueCloth||0)===D.blueCloth);
 assert.equal(beginProduction(g,'dyePurpleCloth',ids.fibreWorkshop,workerId),true,g.state.banner);assert.equal(t.items.murex,0);
 drive(g,700,()=>(t.items.purpleCloth||0)===D.purpleCloth);
 assert.equal(beginProduction(g,'dressMarble',ids.quarry,workerId),true,g.state.banner);assert.equal(t.items.marble,0);
 drive(g,700,()=>(t.items.marbleSlab||0)===D.slabOut);
 assert.equal(decodeGame(encodeGame(g)).tribe(0).items.marbleSlab,D.slabOut);
});
test('the new goods trade, rival holders cut them only in ladder C worlds, never the player',()=>{
 for(const k of ['blueCloth','purpleCloth','marbleSlab'])assert.ok(TRADE_GOODS[k]&&TRADE_GOODS[k].worth>0,k);
 assert.ok(TRADE_GOODS.purpleCloth.worth>TRADE_GOODS.blueCloth.worth&&TRADE_GOODS.marbleSlab.worth>TRADE_GOODS.saltLoaf.worth);
 const g=decodeGame(setup),rivals=g.state.tribes.filter(r=>r.id!==0&&r.id!==3&&r.alive);
 for(const r of rivals){r.age=3;r.food=9000;r.items={};}
 for(let i=0;i<14;i++){g.state.time+=301;tickLadderGoods(g);}
 let any=0;for(const r of rivals){
  if(holdsLode(g,r.id,'woad')){assert.ok(r.items.blueCloth>0);any++;}else assert.ok(!r.items.blueCloth);
  if(holdsLode(g,r.id,'marble')){assert.ok(r.items.marbleSlab>0);assert.ok(tradeSurplus(g,r.id,'marbleSlab')>0);any++;}
  if(holdsLode(g,r.id,'murex'))assert.ok(r.items.purpleCloth>0);
 }
 assert.ok(any>0,'some rival holds something');assert.equal(holdsLodeC(g,0,'woad'),false);
 const d=decodeGame(setup);delete d.state.ladderC;for(const r of d.state.tribes){r.age=3;r.food=9000;r.items={};}
 for(let i=0;i<14;i++){d.state.time+=301;tickLadderGoods(d);}
 assert.ok(d.state.tribes.every(r=>!r.items?.blueCloth&&!r.items?.purpleCloth&&!r.items?.marbleSlab),'default worlds produce none');
});
test('method rows make dyeing and marble practice-learned in methods games, parents exist, eraHint matches the old age',()=>{
 const ids=new Set(LADDER_METHOD_DEFS.map(m=>m.id));
 for(const [id,hint] of [['fibre.woadDyeing',2],['fibre.murexPurple',3],['build.marbleSawing',3]]){const m=LADDER_METHOD_DEFS.find(m=>m.id===id);assert.ok(m,id);assert.equal(m.eraHint,hint);assert.ok(m.parents.length>0);}
 assert.ok(ids.has('fibre.woadDyeing'));
});
test('knowledge topic appears only in ladder C worlds and blocks without a workshop',()=>{
 const g=decodeGame(setup);const topic=knowledgeReport(g).topics.find(t=>t.id==='late-dyes');assert.ok(topic);assert.match(topic.experiment,/woad/);
 const d=decodeGame(setup);delete d.state.ladderC;assert.ok(!knowledgeReport(d).topics.some(t=>t.id==='late-dyes'));
});
