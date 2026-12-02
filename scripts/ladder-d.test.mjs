import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {SAVE_VERSION} from '../src/game/constants.ts';
import {beginProduction,productionIssue,PRODUCTION_RECIPES,ITEM_NAMES} from '../src/game/production.ts';
import {lodeSiteCount} from '../src/game/mapgen/ladderNodes.ts';
import {MEDIEVAL_RULES} from '../src/game/ladder/medieval.ts';
import {LADDER_D_RULES,holdsLodeD} from '../src/game/ladder/ladderD.ts';
import {adorn,adornIssue,adornDPrestige,ADORN_D_RULES} from '../src/game/ladder/adorn.ts';
import {civicPrestige} from '../src/game/civicPrestige.ts';
import {TRADE_GOODS,tradeSurplus,tradeKindsFor,TRADE_KINDS} from '../src/game/tradeNeeds.ts';
import {playerTradeModel} from '../src/game/playerTrade.ts';
import {BUILDINGS} from '../src/game/constants.ts';
import {sitePreparationSurvey} from '../src/game/sitePreparation.ts';
import {tickLadderGoods,holdsLode} from '../src/game/ladder/ladderA.ts';
import {knowledgeReport} from '../src/game/knowledge.ts';
import {LADDER_METHOD_DEFS} from '../src/game/methods/defs-ladder.ts';
import {newWorldArgs,FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';

const D=['alum','sand','gall'],GOODS=['broadcloth','glassPane','ink'];
function fresh(seed,opts={ladderDVersion:1}){const g=new Game();g.reset(seed,undefined,opts);g.enterIsland();return g;}
test('options: ladderD maps to ladderDVersion, the Full preset carries it, SAVE_VERSION is unchanged',()=>{
 const base={preset:'random',size:1560,difficulty:'normal',yearLength:1800,skin:'auto',wildCraft:false,sharedRoutes:false,seaTides:false,previewRiverbanks:false,sectionalShips:false};
 assert.equal(newWorldArgs({...base,ladderD:true}).request.ladderDVersion,1);
 assert.equal(newWorldArgs(base).request.ladderDVersion,undefined);
 assert.equal(newWorldArgs({...base,fullHearthwild:true}).request.ladderDVersion,1);
 assert.equal(FULL_HEARTHWILD_FLAGS.ladderDVersion,1);assert.equal(SAVE_VERSION,17);
});
test('default worlds carry no ladder D, and the option adds nodes without moving any A, B or C site',()=>{
 for(const seed of [1,42,345]){
  const d=fresh(seed,{}),o=fresh(seed),c=fresh(seed,{ladderCVersion:1}),both=fresh(seed,{ladderCVersion:1,ladderDVersion:1});
  assert.equal(d.state.ladderD,undefined);assert.ok(!d.state.lodes.some(n=>D.includes(n.kind)));
  assert.equal(o.state.ladderD,1);assert.equal(o.state.ladderC,undefined);
  assert.deepEqual(o.state.lodes.filter(n=>!D.includes(n.kind)),d.state.lodes,'A and B untouched');
  assert.deepEqual(both.state.lodes.filter(n=>!D.includes(n.kind)),c.state.lodes,'A, B and C untouched');
  assert.ok(both.state.nextId>c.state.nextId&&both.state.nextId>Math.max(...both.state.lodes.map(n=>n.id)));
 }
});
test('alum, glass sand and oak galls are placed deterministically on suitable ground with unique ids',()=>{
 for(const seed of [1,42,345,98765]){
  const g=fresh(seed),by=k=>g.state.lodes.filter(n=>n.kind===k),home=g.campOf(0);
  assert.ok(by('sand').length>=1&&by('gall').length>=1,`sites ${seed}`);
  for(const n of by('alum'))assert.ok(n.y-g.world.waterY>=1&&Math.hypot(n.x-home.x,n.z-home.z)>=60);
  for(const n of by('sand'))assert.ok(n.y-g.world.waterY<5&&n.y-g.world.waterY>=.3);
  for(const k of D)for(const n of by(k)){const [lo,hi]=LADDER_D_RULES.amount[k];assert.ok(n.amount>=lo&&n.amount<=hi);}
  const ids=g.state.lodes.map(n=>n.id);assert.equal(new Set(ids).size,ids.length);
  const all=[...g.state.trees,...g.state.stones,...g.state.forage,...g.state.fish,...g.state.copper,...g.state.iron].map(n=>n.id);for(const id of ids)assert.ok(!all.includes(id));
  assert.deepEqual(fresh(seed).state.lodes,g.state.lodes);
  const r=decodeGame(encodeGame(g));assert.deepEqual(r.state.lodes,g.state.lodes);assert.equal(r.state.ladderD,1);
 }
 assert.ok(lodeSiteCount('gall',4160)>=lodeSiteCount('gall',1040));
});
function legal(g,type,origin){for(let r=12;r<=84;r+=4)for(let i=0;i<24;i++){const x=origin.x+Math.cos(i*Math.PI/12)*r,z=origin.z+Math.sin(i*Math.PI/12)*r;if(g.placementIssue(type,x,z,0)===null&&g.workBoard.connected(g,origin.x,origin.z,x,z)&&!sitePreparationSurvey(g,{x,z,w:BUILDINGS[type].w,d:BUILDINGS[type].d}).blockers?.length)return{x,z};}return null;}
function drive(g,seconds,done){const end=g.state.time+seconds;while(!done()&&g.state.time<end){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);}assert.ok(done(),JSON.stringify({t:g.state.time,items:g.tribe(0).items,banner:g.state.banner}));}
let setup,workerId,ids={};
test.before(()=>{
 const f=nativeDairyVillage(),g=decodeGame(f.save),home=g.campOf(0);workerId=f.worker;
 const t=g.tribe(0);t.age=5;g.state.age=5;g.state.ladderD=1;
 for(const type of ['fibreWorkshop','kiln']){const p=legal(g,type,home);assert.ok(p,type);const b=g.makeBld(type,p.x,p.z,0);g.state.buildings.push(b);ids[type]=b.id;g.rebuildWalk();}
 Object.assign(t,{food:20000,foodLots:{provisions:20000},wood:300,stone:50,copper:0,iron:0});t.survival.waterLiters=1500;
 setup=encodeGame(g);validateGameSave(setup);
});
test('broadcloth, glass and ink recipes exist, are age and world gated and spend delivered inputs',()=>{
 for(const k of ['fixBroadcloth','blowGlass','brewInk'])assert.ok(PRODUCTION_RECIPES[k],k);
 for(const k of ['alum','glassSand','oakGall','broadcloth','glassPane','ink'])assert.ok(ITEM_NAMES[k],k);
 const g=decodeGame(setup),t=g.tribe(0);t.age=3;
 assert.match(productionIssue(g,'fixBroadcloth',ids.fibreWorkshop,workerId),/Medieval/);
 t.age=4;assert.match(productionIssue(g,'brewInk',ids.fibreWorkshop,workerId),/Renaissance/);
 t.age=5;assert.match(productionIssue(g,'blowGlass',ids.kiln,workerId),/glass sand|glassSand|charcoal/);
 const old=decodeGame(setup);delete old.state.ladderD;assert.match(productionIssue(old,'blowGlass',ids.kiln,workerId),/no alum, glass sand or oak gall/);
});
test('alum fixes wool cloth, sand fires to panes, galls and iron make ink; nothing is minted',()=>{
 const g=decodeGame(setup),t=g.tribe(0),M=MEDIEVAL_RULES;
 Object.assign(t.items,{alum:M.broadAlum,woolCloth:M.broadWool,glassSand:M.glassSand,charcoal:M.glassCharcoal,oakGall:M.inkGall,ironMetal:M.inkIron,broadcloth:0,glassPane:0,ink:0});
 assert.equal(beginProduction(g,'fixBroadcloth',ids.fibreWorkshop,workerId),true,g.state.banner);assert.equal(t.items.alum,0);assert.equal(t.items.woolCloth,0);
 drive(g,700,()=>(t.items.broadcloth||0)===M.broadOut);
 assert.equal(beginProduction(g,'blowGlass',ids.kiln,workerId),true,g.state.banner);assert.equal(t.items.glassSand,0);
 drive(g,700,()=>(t.items.glassPane||0)===M.glassOut);
 assert.equal(beginProduction(g,'brewInk',ids.fibreWorkshop,workerId),true,g.state.banner);assert.equal(t.items.oakGall,0);assert.equal(t.items.ironMetal,0);
 drive(g,700,()=>(t.items.ink||0)===M.inkOut);
 assert.equal(decodeGame(encodeGame(g)).tribe(0).items.ink,M.inkOut);
});
test('the new goods are invisible in default and ladder-C-only games, trade in ladder D worlds, rivals cut them only there',()=>{
 const d=decodeGame(setup);delete d.state.ladderD;
 for(const k of GOODS)assert.ok(!tradeKindsFor(d).includes(k));
 assert.deepEqual(tradeKindsFor(d),TRADE_KINDS.filter(k=>!GOODS.includes(k)&&!['blueCloth','purpleCloth','marbleSlab','coal','coke','pigIron'].includes(k)));
 assert.ok(!playerTradeModel(d,1).goods.some(x=>GOODS.includes(x.kind)));
 const g=decodeGame(setup);for(const k of GOODS){assert.ok(tradeKindsFor(g).includes(k));assert.ok(TRADE_GOODS[k].worth>0);}
 assert.ok(playerTradeModel(g,1).goods.some(x=>x.kind==='glassPane'));
 const rivals=g.state.tribes.filter(r=>r.id!==0&&r.id!==3&&r.alive);for(const r of rivals){r.age=5;r.food=9000;r.items={};}
 for(let i=0;i<14;i++){g.state.time+=301;tickLadderGoods(g);}
 let any=0;for(const r of rivals){
  if(holdsLode(g,r.id,'alum')){assert.ok(r.items.broadcloth>0);any++;}else assert.ok(!r.items.broadcloth);
  if(holdsLode(g,r.id,'sand')){assert.ok(r.items.glassPane>0);assert.ok(tradeSurplus(g,r.id,'glassPane')>0);any++;}
  if(holdsLode(g,r.id,'gall'))assert.ok(r.items.ink>0);
 }
 assert.ok(any>0);assert.equal(holdsLodeD(g,0,'alum'),false);
 for(const r of d.state.tribes){r.age=5;r.food=9000;r.items={};}
 for(let i=0;i<14;i++){d.state.time+=301;tickLadderGoods(d);}
 assert.ok(d.state.tribes.every(r=>GOODS.every(k=>!r.items?.[k])),'default worlds produce none');
});
test('method rows make the new crafts practice-learned; parents exist',()=>{
 for(const [id,hint,recipe] of [['fibre.alumFixing',4,'fixBroadcloth'],['kiln.windowGlass',4,'blowGlass'],['fibre.gallInk',5,'brewInk']]){const m=LADDER_METHOD_DEFS.find(m=>m.id===id);assert.ok(m,id);assert.equal(m.eraHint,hint);assert.ok(JSON.stringify(m).includes(recipe),recipe);assert.ok(m.parents.length>0);}
});
test('knowledge topic appears only in ladder D worlds',()=>{
 const g=decodeGame(setup);const topic=knowledgeReport(g).topics.find(t=>t.id==='late-glass-ink');assert.ok(topic);assert.match(topic.experiment,/alum/);
 const d=decodeGame(setup);delete d.state.ladderD;assert.ok(!knowledgeReport(d).topics.some(t=>t.id==='late-glass-ink'));
});
const hall=g=>g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&g.finished(b));
function village(on=true){const g=decodeGame(setup);if(!on)delete g.state.ladderD;if(!hall(g)){const home=g.campOf(0);g.state.buildings.push(g.makeBld('townhall',home.x,home.z,0));g.rebuildWalk();}return g;}
test('glazing, tapestry and charter are refused in default worlds, then spend real stock and add prestige rows; the save round-trips',()=>{
 assert.match(adornIssue(village(false),{target:'charter'}),/no window glass/);
 const g=village(),h=hall(g),t=g.tribe(0),R=ADORN_D_RULES;
 assert.match(adornIssue(g,{target:'glazing',id:h.id}),/Needs 6/);assert.match(adornIssue(g,{target:'tapestry',id:h.id}),/Needs 4/);assert.match(adornIssue(g,{target:'charter'}),/Needs 3 ink/);
 Object.assign(t.items,{glassPane:R.glazing.townhall.panes+1,broadcloth:5,ink:4,paper:3});
 const before=civicPrestige(g).total;
 assert.equal(adorn(g,{target:'glazing',id:h.id}).accepted,true);assert.equal(t.items.glassPane,1);
 assert.equal(adorn(g,{target:'glazing',id:h.id}).accepted,false,'once per building');
 assert.equal(adorn(g,{target:'tapestry',id:h.id}).accepted,true);assert.equal(t.items.broadcloth,1);
 assert.equal(adorn(g,{target:'charter'}).accepted,true);assert.equal(t.items.ink,1);assert.equal(t.items.paper,1);
 assert.equal(adorn(g,{target:'charter'}).accepted,false);
 const expect=R.glazing.townhall.points+R.tapestry.points+R.charter.points;
 assert.equal(adornDPrestige(g).total,expect);assert.equal(civicPrestige(g).total,before+expect);
 const raw=encodeGame(g);validateGameSave(raw);const r=decodeGame(JSON.parse(JSON.stringify(raw)));assert.equal(civicPrestige(r).total,before+expect);
 raw.state.ladderDWorks.glazings.push({id:-3});assert.throws(()=>decodeGame(JSON.parse(JSON.stringify(raw))));
});
test('an old save without ladder D loads unchanged; a malformed flag is a damaged save',()=>{
 const f=nativeDairyVillage(),raw=encodeGame(decodeGame(f.save));delete raw.state.ladderD;
 const g=decodeGame(raw);assert.equal(g.state.ladderD,undefined);validateGameSave(encodeGame(g));
 g.state.paused=false;for(let i=0;i<40;i++)g.step(.5);assert.deepEqual(g.simulationErrors,[]);
 raw.state.ladderD=2;assert.throws(()=>decodeGame(raw));
});
