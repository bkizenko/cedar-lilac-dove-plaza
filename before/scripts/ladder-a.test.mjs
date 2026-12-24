import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {beginProduction,productionIssue,PRODUCTION_RECIPES} from '../src/game/production.ts';
import {prospectQuarry,staffQuarry,digStone,quarryReport,knownOutcrops} from '../src/game/mining.ts';
import {lodeSiteCount} from '../src/game/mapgen/ladderNodes.ts';
import {LADDER_A_RULES,SALT_RULES,SILVER_RULES,TIN_RULES} from '../src/game/ladder/ladderA.ts';
import {strikeSilver} from '../src/game/coinage.ts';
import {TRADE_GOODS,tradeNeed} from '../src/game/tradeNeeds.ts';
import {BUILDINGS} from '../src/game/constants.ts';
import {sitePreparationSurvey} from '../src/game/sitePreparation.ts';
import {ITEM_NAMES} from '../src/game/production.ts';

function fresh(seed){const g=new Game();g.reset(seed);g.enterIsland();return g;}
test('tin, brine and silver-lead lodes exist on fresh worlds, tin is rare and kept away from the start',()=>{
 for(const seed of [1,42,345,98765]){
  const g=fresh(seed),lodes=g.state.lodes;assert.ok(Array.isArray(lodes),'lodes array on new worlds');
  const by=k=>lodes.filter(n=>n.kind===k),home=g.campOf(0);
  assert.ok(by('tin').length>=1,`tin on seed ${seed}`);assert.ok(by('brine').length>=2);assert.ok(by('silverLead').length>=1);
  assert.ok(by('tin').length<g.state.copper.length,'tin is rarer than copper');
  const ids=new Set([...g.state.trees,...g.state.stones,...g.state.forage,...g.state.fish,...g.state.copper,...g.state.iron,...lodes].map(n=>n.id));
  assert.equal(ids.size,g.state.trees.length+g.state.stones.length+g.state.forage.length+g.state.fish.length+g.state.copper.length+g.state.iron.length+lodes.length,'unique ids');
  for(const n of by('tin')){assert.ok(Math.hypot(n.x-home.x,n.z-home.z)>=LADDER_A_RULES.startAvoidMin,'tin is not on the start');assert.ok(n.amount>=9&&n.amount<=13);assert.ok(n.y>g.world.waterY-1);}
  const again=fresh(seed);assert.deepEqual(again.state.lodes,lodes,'deterministic per seed');
 }
 assert.ok(lodeSiteCount('tin',4160)>lodeSiteCount('tin',1040));assert.ok(lodeSiteCount('tin',4160)<=LADDER_A_RULES.maxPerKind);
});

function quarryFixture(seed=345){
 const g=new Game();g.reset(seed);g.enterIsland();g.world.heights.fill(12);
 g.state.buildings=[g.makeBld('townhall',-25,0,0),g.makeBld('quarry',0,0,0)];g.state.units=[];g.state.copper=[];g.state.iron=[];g.state.trees=[];g.state.forage=[];g.state.stones=[];g.state.lodes=[];g.state.weather='clear';g.vision.fill(2);g.rebuildWalk();g.clockState=()=>({period:'Afternoon'});
 const b=g.state.buildings[1];b.excavation={remaining:900,dug:0,quality:1};const u=g.spawnUnit('worker',2,0,0);return{g,b,u};
}
test('deep excavation can expose a hidden tin or silver-lead vein, only past its depth and never twice',()=>{
 let tin=0,silver=0;
 for(let seed=1;seed<=120;seed++){
  const {g,b}=quarryFixture(seed);b.excavation.dug=100;prospectQuarry(g,b);assert.equal(g.state.lodes.length,0,'nothing below the tin depth');
  b.excavation.dug=150;prospectQuarry(g,b);const t=g.state.lodes.filter(n=>n.kind==='tin').length;tin+=t?1:0;assert.equal(g.state.lodes.filter(n=>n.kind==='silverLead').length,0);
  b.excavation.dug=300;prospectQuarry(g,b);silver+=g.state.lodes.some(n=>n.kind==='silverLead')?1:0;
  const count=g.state.lodes.length;for(let i=0;i<5;i++)prospectQuarry(g,b);assert.equal(g.state.lodes.length,count);
  for(const n of g.state.lodes)assert.ok(g.walkable(n.x,n.z));
 }
 assert.ok(tin>0&&tin<40,`tin is rare: ${tin}/120`);assert.ok(silver>0,`silver found ${silver}`);
});
test('a known tin lode is mined by workers and delivered as tin ore, gated by the Bronze Age; save round-trips',()=>{
 const {g,b,u}=quarryFixture(7);
 g.state.lodes=[{id:g.id(),kind:'tin',x:0,z:8,y:g.height(0,8),amount:10,maxAmt:10,regenT:0,rich:1,scale:1}];
 assert.equal(knownOutcrops(g,b,'tin').length,1);
 g.tribe(0).age=0;assert.equal(staffQuarry(g,b.id,'tin'),0,'Stone Age cannot work tin');
 g.tribe(0).age=1;const copperBefore=g.tribe(0).copper,supply=g.state.lodes[0].amount;
 assert.equal(staffQuarry(g,b.id,'tin'),1);assert.match(quarryReport(g,b),/tin exposed/);
 for(let i=0;i<4000&&!(g.tribe(0).items?.tinOre>0);i++){g.navBudget=10;g.state.time+=.1;g.workerAI(u,.1);}
 assert.ok(g.tribe(0).items.tinOre>0,'tin ore reached the stores');assert.equal(g.tribe(0).copper,copperBefore,'tin never becomes usable copper');
 assert.ok(g.state.lodes[0].amount<supply);
 const raw=encodeGame(g),r=decodeGame(raw);assert.deepEqual(r.state.lodes,g.state.lodes);
 raw.state.lodes[0].kind='bogus';assert.throws(()=>decodeGame(raw));
});
test('an old save without lodes loads and plays; no lodes appear and nothing breaks',()=>{
 const f=nativeDairyVillage(),raw=encodeGame(decodeGame(f.save));delete raw.state.lodes; // a save written before ladder A
 const g=decodeGame(raw);assert.equal(g.state.lodes,undefined);
 const back=decodeGame(encodeGame(g));assert.equal(back.state.lodes,undefined);validateGameSave(encodeGame(g));
 g.state.paused=false;for(let i=0;i<40;i++)g.step(.5);assert.deepEqual(g.simulationErrors,[]);
});

function legal(g,type,origin){for(let r=12;r<=84;r+=4)for(let i=0;i<24;i++){const x=origin.x+Math.cos(i*Math.PI/12)*r,z=origin.z+Math.sin(i*Math.PI/12)*r;if(g.placementIssue(type,x,z,0)===null&&g.workBoard.connected(g,origin.x,origin.z,x,z)&&!sitePreparationSurvey(g,{x,z,w:BUILDINGS[type].w,d:BUILDINGS[type].d}).clearable.length)return{x,z};}}
function drive(g,seconds,done){const end=g.state.time+seconds;while(!done()&&g.state.time<end){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);assert.ok(!g.state.ended);}assert.ok(done(),JSON.stringify({t:g.state.time,items:g.tribe(0).items,projects:g.state.production?.projects}));}
let setup,workerId,ids={};
test.before(()=>{
 const f=nativeDairyVillage(),g=decodeGame(f.save),home=g.campOf(0);workerId=f.worker;
 const t=g.tribe(0);t.age=3;g.state.age=3;
 for(const type of ['forge','kiln','market']){const p=legal(g,type,home);assert.ok(p,type);const b=g.makeBld(type,p.x,p.z,0);g.state.buildings.push(b);ids[type]=b.id;g.rebuildWalk();}
 ids.hearth=g.state.buildings.find(b=>b.team===0&&b.type==='hearth'&&g.finished(b))?.id;
 Object.assign(t,{food:20000,foodLots:{provisions:20000},wood:300,stone:50,copper:0,iron:0,items:{...t.items,charcoal:0}});t.survival.waterLiters=1500;
 setup=encodeGame(g);validateGameSave(setup);
});
const R=PRODUCTION_RECIPES;
test('ladder recipes exist, are age gated and need their delivered inputs',()=>{
 for(const k of ['boilBrine','saltCureMeat','smeltLead','cupelSilver','castLeadedBronze'])assert.ok(R[k],k);
 for(const k of ['brine','saltLoaf','silverLeadOre','lead','silver'])assert.ok(ITEM_NAMES[k],k);
 const g=decodeGame(setup),t=g.tribe(0);t.age=1;
 assert.match(productionIssue(g,'boilBrine',ids.kiln,workerId),/Iron Age/);assert.match(productionIssue(g,'smeltLead',ids.forge,workerId),/Classical/);
 t.age=3;assert.match(productionIssue(g,'boilBrine',ids.kiln,workerId),/brine/);assert.match(productionIssue(g,'smeltLead',ids.forge,workerId),/silver-bearing/);
});
test('brine boils to salt loaves; salt cures meat; nothing is minted',()=>{
 const g=decodeGame(setup),t=g.tribe(0);t.items.brine=SALT_RULES.brineLitres;t.items.charcoal=2;
 assert.equal(beginProduction(g,'boilBrine',ids.kiln,workerId),true,g.state.banner);assert.equal(t.items.brine,0);assert.equal(t.items.charcoal,1);
 drive(g,600,()=>(t.items.saltLoaf||0)===SALT_RULES.loafOut);assert.equal(t.items.brine,0);
 if(ids.hearth){t.items.rawMeat=SALT_RULES.cureMeat;const before=t.items.saltLoaf;
  assert.equal(beginProduction(g,'saltCureMeat',ids.hearth,workerId),true,g.state.banner);assert.equal(t.items.saltLoaf,before-SALT_RULES.cureSalt);assert.equal(t.items.rawMeat,0);}
});
test('ore smelts to lead, cupels to silver (lead lost), silver strikes to coins, lead stretches tin into more bronze',()=>{
 const g=decodeGame(setup),t=g.tribe(0);t.items.silverLeadOre=SILVER_RULES.smeltOre;t.items.charcoal=10;
 assert.equal(beginProduction(g,'smeltLead',ids.forge,workerId),true,g.state.banner);
 drive(g,800,()=>(t.items.lead||0)===SILVER_RULES.leadOut);
 t.items.lead=SILVER_RULES.cupelLead;
 assert.equal(beginProduction(g,'cupelSilver',ids.forge,workerId),true,g.state.banner);assert.equal(t.items.lead,0);
 drive(g,800,()=>(t.items.silver||0)===SILVER_RULES.silverOut);assert.equal(t.items.lead,SILVER_RULES.leadBack,'cupelling loses lead');
 const coins=t.items.coins||0,res=strikeSilver(g,0,1);assert.equal(res.accepted,true,res.reason);assert.equal(t.items.silver,0);assert.equal(t.items.coins,coins+SILVER_RULES.coinsPerSilver);
 assert.equal(strikeSilver(g,0,1).accepted,false,'no silver left');
 t.items.tin=TIN_RULES.leadedTin;t.items.lead=TIN_RULES.leadedLead;t.copper=TIN_RULES.leadedCopper;t.items.charcoal=5;
 assert.equal(beginProduction(g,'castLeadedBronze',ids.forge,workerId),true,g.state.banner);assert.equal(t.items.tin,0);assert.equal(t.copper,0);
 drive(g,800,()=>(t.items.bronze||0)===TIN_RULES.leadedBronze);
 assert.ok(TIN_RULES.leadedBronze/TIN_RULES.leadedTin>PRODUCTION_RECIPES.castBronze.outputs.bronze/PRODUCTION_RECIPES.castBronze.inputs.tin,'more bronze per tin');
 const g2=decodeGame(encodeGame(g));assert.equal(g2.tribe(0).items.bronze,TIN_RULES.leadedBronze);
});
test('salt, lead and silver are trade goods rivals want and valued above their raw ore',()=>{
 for(const k of ['saltLoaf','lead','silver'])assert.ok(TRADE_GOODS[k]&&TRADE_GOODS[k].worth>0,k);
 assert.ok(TRADE_GOODS.silver.worth>TRADE_GOODS.iron.worth);
 const g=decodeGame(setup);const rival=g.state.tribes.find(r=>r.id!==0&&r.alive);rival.age=3;
 assert.ok(['saltLoaf','lead','silver'].some(k=>tradeNeed(g,rival.id,k)>0),'a rival with no stock of these goods wants some');
});
