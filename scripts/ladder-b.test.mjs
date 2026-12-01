import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {beginProduction,productionIssue,PRODUCTION_RECIPES,ITEM_NAMES} from '../src/game/production.ts';
import {prospectQuarry,staffQuarry,quarryReport,knownOutcrops} from '../src/game/mining.ts';
import {lodeSiteCount} from '../src/game/mapgen/ladderNodes.ts';
import {LADDER_B_RULES} from '../src/game/ladder/ladderB.ts';
import {NAVAL_RULES,SHIP_ITEM_COSTS} from '../src/game/ladder/navalStores.ts';
import {NITRE_RULES} from '../src/game/ladder/nitre.ts';
import {TRADE_GOODS,tradeSurplus} from '../src/game/tradeNeeds.ts';
import {BUILDINGS} from '../src/game/constants.ts';
import {sitePreparationSurvey} from '../src/game/sitePreparation.ts';
import {commissionIssue} from '../src/game/navalFleet.ts';
import {tickLadderGoods,holdsLode} from '../src/game/ladder/ladderA.ts';
import {unitItemShortfall} from '../src/game/lateAgeRules.ts';
import {beginPortWork,navalState} from '../src/game/navalPorts.ts';
import {commissionVessel,tickNaval} from '../src/game/navalFleet.ts';
import {PORT_WORK_SPECS} from '../src/game/navalClasses.ts';
import {runKnowledgeAction,knowledgeReport} from '../src/game/knowledge.ts';

function fresh(seed){const g=new Game();g.reset(seed);g.enterIsland();return g;}
test('pitch pine, hemp and sulphur lodes exist on fresh worlds; sulphur is rare and far, ids unique, deterministic',()=>{
 for(const seed of [1,42,345,98765]){
  const g=fresh(seed),lodes=g.state.lodes;assert.equal(g.state.ladderB,1);
  const by=k=>lodes.filter(n=>n.kind===k),home=g.campOf(0);
  assert.ok(by('resinPine').length>=1,`pine ${seed}`);assert.ok(by('hemp').length>=1);assert.ok(by('sulphur').length>=1);
  assert.ok(by('sulphur').length<=by('hemp').length,'sulphur is rarer than hemp');
  for(const n of by('sulphur'))assert.ok(Math.hypot(n.x-home.x,n.z-home.z)>=60&&n.amount>=10&&n.amount<=16);
  const ids=new Set([...g.state.trees,...g.state.stones,...g.state.forage,...g.state.fish,...g.state.copper,...g.state.iron,...lodes].map(n=>n.id));
  assert.equal(ids.size,g.state.trees.length+g.state.stones.length+g.state.forage.length+g.state.fish.length+g.state.copper.length+g.state.iron.length+lodes.length);
  assert.ok(by('tin').length>=1&&by('brine').length>=2,'ladder A is still there');
  assert.deepEqual(fresh(seed).state.lodes,lodes);
 }
 assert.ok(lodeSiteCount('hemp',4160)>=lodeSiteCount('hemp',1040));
});

function quarryFixture(seed=345){
 const g=new Game();g.reset(seed);g.enterIsland();g.world.heights.fill(12);
 g.state.buildings=[g.makeBld('townhall',-25,0,0),g.makeBld('quarry',0,0,0)];g.state.units=[];g.state.copper=[];g.state.iron=[];g.state.trees=[];g.state.forage=[];g.state.stones=[];g.state.lodes=[];g.state.weather='clear';g.vision.fill(2);g.rebuildWalk();g.clockState=()=>({period:'Afternoon'});
 const b=g.state.buildings[1];b.excavation={remaining:900,dug:0,quality:1};const u=g.spawnUnit('worker',2,0,0);return{g,b,u};
}
test('a very deep seam can expose a sulphur vein, only in ladder B worlds and never twice',()=>{
 let found=0;
 for(let seed=1;seed<=150;seed++){
  const {g,b}=quarryFixture(seed);b.excavation.dug=300;prospectQuarry(g,b);assert.equal(g.state.lodes.filter(n=>n.kind==='sulphur').length,0,'nothing above the sulphur depth');
  b.excavation.dug=400;prospectQuarry(g,b);found+=g.state.lodes.some(n=>n.kind==='sulphur')?1:0;
  const count=g.state.lodes.length;for(let i=0;i<5;i++)prospectQuarry(g,b);assert.equal(g.state.lodes.length,count);
  for(const n of g.state.lodes)assert.ok(g.walkable(n.x,n.z));
  const old=quarryFixture(seed);delete old.g.state.ladderB;old.b.excavation.dug=400;prospectQuarry(old.g,old.b);assert.ok(!old.g.state.lodes.some(n=>n.kind==='sulphur'),'old worlds keep no sulphur');
 }
 assert.ok(found>0&&found<60,`sulphur is rare: ${found}/150`);
});
test('workers gather pine knots, hemp and sulphur when the age allows; hemp regrows; save round-trips',()=>{
 for(const [kind,item,age,x] of [['resinPine','pineKnots',4,8],['hemp','hemp',4,9],['sulphur','sulphur',5,10]]){
  const {g,b,u}=quarryFixture(7);
  g.state.lodes=[{id:g.id(),kind,x:0,z:x,y:g.height(0,x),amount:20,maxAmt:20,regenT:0,rich:1,scale:1}];
  assert.equal(knownOutcrops(g,b,kind).length,1);
  g.tribe(0).age=age-1;assert.equal(staffQuarry(g,b.id,kind),0,`${kind} gated`);
  g.tribe(0).age=age;assert.equal(staffQuarry(g,b.id,kind),1);assert.match(quarryReport(g,b),new RegExp(kind==='sulphur'?'sulphur exposed':kind==='hemp'?'hemp exposed':'pitch pine exposed'));
  for(let i=0;i<4000&&!(g.tribe(0).items?.[item]>0);i++){g.navBudget=10;g.state.time+=.1;g.workerAI(u,.1);}
  assert.ok(g.tribe(0).items[item]>0,`${kind} reached the stores as ${item}`);assert.ok(g.state.lodes[0].amount<20);
  const r=decodeGame(encodeGame(g));assert.deepEqual(r.state.lodes,g.state.lodes);assert.equal(r.state.ladderB,1);
  if(kind==='hemp'){const before=g.state.lodes[0].amount;g.state.time+=600;tickLadderGoods(g);assert.ok(g.state.lodes[0].amount>before,'hemp regrows');}
 }
});
test('an old save without ladder B loads unchanged, plays, and keeps the stand-in powder',()=>{
 const f=nativeDairyVillage(),raw=encodeGame(decodeGame(f.save));delete raw.state.ladderB;
 const g=decodeGame(raw);assert.equal(g.state.ladderB,undefined);validateGameSave(encodeGame(g));
 g.state.paused=false;for(let i=0;i<40;i++)g.step(.5);assert.deepEqual(g.simulationErrors,[]);
 raw.state.ladderB=2;assert.throws(()=>decodeGame(raw));
});

function legal(g,type,origin){for(let r=12;r<=84;r+=4)for(let i=0;i<24;i++){const x=origin.x+Math.cos(i*Math.PI/12)*r,z=origin.z+Math.sin(i*Math.PI/12)*r;if(g.placementIssue(type,x,z,0)===null&&g.workBoard.connected(g,origin.x,origin.z,x,z)&&!sitePreparationSurvey(g,{x,z,w:BUILDINGS[type].w,d:BUILDINGS[type].d}).clearable.length)return{x,z};}}
function drive(g,seconds,done){const end=g.state.time+seconds;while(!done()&&g.state.time<end){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);assert.ok(!g.state.ended);}assert.ok(done(),JSON.stringify({t:g.state.time,items:g.tribe(0).items,projects:g.state.production?.projects,banner:g.state.banner}));}
let setup,workerId,ids={};
test.before(()=>{
 const f=nativeDairyVillage(),g=decodeGame(f.save),home=g.campOf(0);workerId=f.worker;
 const t=g.tribe(0);t.age=5;g.state.age=5;g.state.ladderB=1;
 for(const type of ['kiln','fibreWorkshop','pen','market']){const p=legal(g,type,home);assert.ok(p,type);const b=g.makeBld(type,p.x,p.z,0);g.state.buildings.push(b);ids[type]=b.id;g.rebuildWalk();}
 Object.assign(t,{food:20000,foodLots:{provisions:20000},wood:300,stone:50,copper:0,iron:0,items:{...t.items,charcoal:0}});t.survival.waterLiters=1500;
 setup=encodeGame(g);validateGameSave(setup);
});
const R=PRODUCTION_RECIPES;
test('ladder B recipes exist, are age gated and need their delivered inputs',()=>{
 for(const k of ['burnPitch','twistHeavyRope','weaveSailcloth','leachNitreBed','mixGunpowder'])assert.ok(R[k],k);
 for(const k of ['pineKnots','pitch','hemp','heavyRope','sailcloth','sulphur','saltpetre'])assert.ok(ITEM_NAMES[k],k);
 const g=decodeGame(setup),t=g.tribe(0);t.age=3;
 assert.match(productionIssue(g,'burnPitch',ids.kiln,workerId),/Medieval/);assert.match(productionIssue(g,'mixGunpowder',ids.kiln,workerId),/Renaissance|advanced/);
 t.age=5;assert.match(productionIssue(g,'burnPitch',ids.kiln,workerId),/pine/);assert.match(productionIssue(g,'twistHeavyRope',ids.fibreWorkshop,workerId),/hemp/);assert.match(productionIssue(g,'mixGunpowder',ids.kiln,workerId),/saltpetre/);
 assert.match(productionIssue(g,'grindGunpowder',ids.kiln,workerId),/Real gunpowder replaces/,'stand-in is closed in ladder B worlds');
 const old=decodeGame(setup);delete old.state.ladderB;old.tribe(0).items={...old.tribe(0).items,charcoal:3,straw:2,bone:2};assert.equal(productionIssue(old,'grindGunpowder',ids.kiln,workerId),null,'old worlds keep the stand-in');
});
test('pine knots burn to pitch and charcoal; hemp lays into rope and weaves into sailcloth',()=>{
 const g=decodeGame(setup),t=g.tribe(0);t.items.pineKnots=NAVAL_RULES.knotsPerBatch;
 assert.equal(beginProduction(g,'burnPitch',ids.kiln,workerId),true,g.state.banner);assert.equal(t.items.pineKnots,0);
 drive(g,700,()=>(t.items.pitch||0)===NAVAL_RULES.pitchOut);drive(g,60,()=>(t.items.charcoal||0)>0);assert.equal(t.items.charcoal,NAVAL_RULES.tarCharcoalOut,JSON.stringify(t.items));
 t.items.hemp=NAVAL_RULES.ropeHemp+NAVAL_RULES.clothHemp;
 assert.equal(beginProduction(g,'twistHeavyRope',ids.fibreWorkshop,workerId),true,g.state.banner);
 drive(g,700,()=>(t.items.heavyRope||0)===NAVAL_RULES.ropeOut);
 assert.equal(beginProduction(g,'weaveSailcloth',ids.fibreWorkshop,workerId),true,g.state.banner);assert.equal(t.items.hemp,0);
 drive(g,700,()=>(t.items.sailcloth||0)===NAVAL_RULES.clothOut);
 const g2=decodeGame(encodeGame(g));assert.equal(g2.tribe(0).items.sailcloth,NAVAL_RULES.clothOut);
});
test('a nitre bed needs penned animals, straw and bone; saltpetre mixes with sulphur into real powder that trains arquebusiers',()=>{
 const g=decodeGame(setup),t=g.tribe(0);Object.assign(t.items,{straw:NITRE_RULES.bedStraw,bone:NITRE_RULES.bedBone,charcoal:3});
 assert.match(productionIssue(g,'leachNitreBed',ids.pen,workerId)||'',/penned animals/,'no herd, no dung');
 const pen=g.state.buildings.find(b=>b.id===ids.pen);
 for(let i=0;i<NITRE_RULES.minAnimals;i++)(g.state.livestock??=[]).push({id:g.id(),species:'goat',x:pen.x+i,z:pen.z,y:pen.y||0,hp:10,maxHp:10,team:0,pen:pen.id,sex:'female'});
 assert.equal(productionIssue(g,'leachNitreBed',ids.pen,workerId),null);
 assert.equal(beginProduction(g,'leachNitreBed',ids.pen,workerId),true,g.state.banner);assert.equal(t.items.straw,0);assert.equal(t.items.bone,0);
 drive(g,900,()=>(t.items.saltpetre||0)===NITRE_RULES.saltpetreOut);
 t.items.saltpetre=NITRE_RULES.powderSaltpetre;t.items.sulphur=NITRE_RULES.powderSulphur;t.items.charcoal=3;t.items.gunpowder=0;
 assert.equal(beginProduction(g,'mixGunpowder',ids.kiln,workerId),true,g.state.banner);assert.equal(t.items.sulphur,0);
 drive(g,700,()=>(t.items.gunpowder||0)===NITRE_RULES.powderOut);assert.equal(unitItemShortfall(g,0,'arquebusier'),null);
 assert.ok(NITRE_RULES.powderOut/NITRE_RULES.powderSaltpetre>=1,'real powder is a bigger batch than the stand-in per input unit');
});
test('big hulls need pitch, cable and canvas in ladder B worlds only; the saltpetre/pitch goods trade and rivals make them',()=>{
 assert.ok(SHIP_ITEM_COSTS.sunCog.pitch>0&&SHIP_ITEM_COSTS.sunCog.heavyRope>0&&SHIP_ITEM_COSTS.sunCog.sailcloth>0);
 for(const k of ['pitch','heavyRope','sailcloth','saltpetre','sulphur'])assert.ok(TRADE_GOODS[k]&&TRADE_GOODS[k].worth>0,k);
 assert.ok(TRADE_GOODS.sulphur.worth>TRADE_GOODS.pitch.worth&&TRADE_GOODS.sailcloth.worth>TRADE_GOODS.saltLoaf.worth);
 const g=decodeGame(setup);
 const rivals=g.state.tribes.filter(r=>r.id!==0&&r.id!==3&&r.alive);assert.ok(rivals.length);
 const pitchHolder=rivals.find(r=>holdsLode(g,r.id,'resinPine')),sulphurHolder=rivals.find(r=>holdsLode(g,r.id,'sulphur'));
 for(const r of rivals){r.age=5;r.food=9000;r.items={};}
 const herd=rivals[0];for(let i=0;i<NITRE_RULES.minAnimals;i++)(g.state.livestock??=[]).push({id:g.id(),species:'goat',x:0,z:0,y:0,hp:10,maxHp:10,team:herd.id,pen:0,sex:'female'});
 for(let i=0;i<14;i++){g.state.time+=301;tickLadderGoods(g);}
 if(pitchHolder){assert.ok(pitchHolder.items.pitch>0,'a pine holder cut pitch');assert.ok(tradeSurplus(g,pitchHolder.id,'pitch')>0,'and has some to sell');}
 if(sulphurHolder)assert.ok(sulphurHolder.items.sulphur>0,'a vent holder dug sulphur');
 assert.ok(herd.items.saltpetre>0||herd.items.gunpowder>0,'a society with a penned herd leaches saltpetre');
 assert.ok(!rivals.some(r=>holdsLode(g,r.id,'hemp'))||rivals.filter(r=>holdsLode(g,r.id,'hemp')).every(r=>r.items.heavyRope>0),'hemp holders lay rope');
 assert.equal(holdsLode(g,0,'sulphur'),false,'never the player');
});
function harbour(ladderB){
 const g=new Game();g.reset(4242,3);g.enterIsland();if(!ladderB)delete g.state.ladderB;g.state.units=[];g.state.buildings=[];g.state.boats=[];g.state.trails=[];g.state.trees=[];
 g.world.waterY=0;g.world.baseWaterY=0;g.world.waterfalls=[];g.height=x=>Math.abs(x)<10?-2:1.5;g.state.conflict='quiet';g.state.weather='clear';g.vision.fill(2);g.rebuildWalk();
 const add=(type,x,z)=>{const b=g.makeBld(type,x,z,0);b.build=1;g.state.buildings.push(b);g.rebuildWalk();return b;};
 add('townhall',-40,0);const dock=add('dock',-12,0);
 Object.assign(g.tribe(0),{age:5,wood:900,stone:600,copper:100,food:500,boatPractice:{waterMeters:1e6,loadedMeters:1e6,deliveredGoods:1e6,built:{scoutCanoe:20,freightPunt:20},proven:{}}});g.tribe(0).items={cordage:200};
 const run=(sec)=>{for(let t=0;t<sec;t++){g.state.time+=1;g.steerBudget=50;tickNaval(g,1);}};
 for(const w of ['breakwater','slipway','drydock']){const r=beginPortWork(g,dock.id,w,g.spawnUnit('worker',-14,4,0).id);assert.equal(r.accepted,true,r.reason);run(PORT_WORK_SPECS[w].workSeconds+60);}
 return{g,dock};
}
test('a sea cog is laid down only with pitch, cable and canvas in ladder B worlds; old worlds keep the plain cost',()=>{
 const {g,dock}=harbour(true),yard=()=>g.spawnUnit('worker',-14,4,0).id;
 assert.match(commissionIssue(g,dock.id,'sunCog',yard())||'',/pitch/);
 g.tribe(0).items={...g.tribe(0).items,...SHIP_ITEM_COSTS.sunCog};
 assert.equal(commissionIssue(g,dock.id,'sunCog',yard()),null);
 const r=commissionVessel(g,dock.id,'sunCog',yard());assert.equal(r.accepted,true,r.reason);
 for(const k of Object.keys(SHIP_ITEM_COSTS.sunCog))assert.equal(g.tribe(0).items[k],0,`${k} spent`);
 const old=harbour(false);assert.equal(commissionIssue(old.g,old.dock.id,'sunCog',old.g.spawnUnit('worker',-14,4,0).id),null,'no naval stores needed on old worlds');
});
test('powder knowledge topic reports the real chain in ladder B worlds',()=>{
 const g=decodeGame(setup);const topic=knowledgeReport(g).topics.find(t=>t.id==='late-powder');assert.ok(topic);assert.match(topic.experiment,/saltpetre/);
 assert.ok(knowledgeReport(g).topics.some(t=>t.id==='late-naval'));
 const r=runKnowledgeAction(g,'late:powder');assert.equal(r.accepted,false);assert.match(r.reason,/saltpetre/);
});
