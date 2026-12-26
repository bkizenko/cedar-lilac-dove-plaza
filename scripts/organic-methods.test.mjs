// Discovery is one path for every people: what they do, lack, see and have hands for. Ages follow what is done.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {runExtensionTicks,notifySocietyEvent,resolveGate} from '../src/game/extensions.ts';
import {simulationDaySeconds as DAY} from '../src/game/calendarPacing.ts';
import {advanceSkillDay,ensureRecord,recordPractice} from '../src/game/skillRuntime.ts';
import {PRODUCTION_RECIPES} from '../src/game/production.ts';
import * as M from '../src/game/methods/index.ts';
const flags={...FULL_HEARTHWILD_FLAGS};delete flags.stoneCampVersion;
const world=(seed=4242)=>{const g=new Game();g.reset(seed,10,flags);g.enterIsland();runExtensionTicks(g,1);return g;};
const people=(g,t)=>g.state.units.filter(u=>u.team===t&&u.hp>0&&u.type==='worker');
const works=(g,t)=>Object.entries(g.state.methods.teams[String(t)]).filter(([,m])=>m.stage==='working'||m.stage==='refined').map(([id])=>id);
const HANDS=['smithing','pottery','building','farming','weaving','cooking','fighting','herding'];
/** n grown people, each practised in one craft; full stores when fed. */
function settle(g,t,n,fed=true){
 const h=g.campOf(t);for(const u of g.state.units)if(u.team===t&&u.type==='worker')u.hp=0;g.state.units=g.state.units.filter(u=>u.hp>0);
 for(let i=0;i<n;i++){const u=g.spawnUnit('worker',h.x+i%8,h.z+10+Math.floor(i/8),t);u.ageT=1800*25;ensureRecord(g,u);recordPractice(g,u,HANDS[i%HANDS.length],1500);}
 g.state.copper.push({kind:'copper',y:g.height(h.x+60,h.z),maxAmt:400,id:g.state.nextId++,x:h.x+60,z:h.z,amount:400,regenT:0,scale:1,rich:1});
 g.state.skillModel.day--;advanceSkillDay(g);stock(g,t,fed);
}
const stock=(g,t,fed)=>{const r=g.tribe(t);r.food=fed?20000:0;r.pantry=undefined;for(const k of Object.keys(r.foodLots??{}))delete r.foodLots[k];Object.assign(r,{wood:2000,stone:2000,copper:200,iron:200});if(fed)r.food=20000;};
/** Days of life. The work people set themselves is done here at one batch a day instead of walking it out on the map. */
function live(g,teams,days,{fed=()=>true,work=true}={}){
 for(let d=0;d<days;d++){
  g.state.time+=DAY;advanceSkillDay(g);
  for(const t of teams){stock(g,t,fed(t));if(!work)continue;
   for(const{d:def}of M.topicsOf(g,t).slice(0,3)){
    const site=def.needs.site??M.trialCost(def)?.site;for(const b of [site,...M.evidenceOf(g,t,def).filter(e=>e.counter.startsWith('built:')).map(e=>e.counter.slice(6))])if(b&&!g.state.buildings.some(x=>x.team===t&&x.type===b))g.state.buildings.push(g.makeBld(b,g.campOf(t).x+20,g.campOf(t).z+20,t));
    const items=g.tribe(t).items??={};for(const k of [...(def.needs.items??[]),...Object.keys(M.trialCost(def)?.items??{}),...M.evidenceOf(g,t,def).filter(e=>e.counter.startsWith('stock:')).map(e=>e.counter.slice(6))])items[k]=40;
    const e=M.evidenceOf(g,t,def).find(e=>e.counter.startsWith('practice:')&&M.readCounter(g,t,e.counter)<M.evidenceNeed(g,t,def,e));if(!e)continue;const r=e.counter.slice(9),own=M.methodForRecipe(r);if(own&&own.parents.length&&!M.methodWorking(g,t,own.id))continue;
    const pp=g.tribe(t).productionPractice??={},h=pp[r]??={batches:0,failedBatches:0,usefulOutputs:0,firstAt:0,lastAt:0,makers:[]};h.batches++;const maker=M.bestHand(g,t,def).u;recordPractice(g,maker,def.skill,PRODUCTION_RECIPES[r].workSeconds);
    M.onProductionPractice(g,{team:t,recipe:r,makerId:maker.id,outputs:{},useful:1,success:true,project:{}});
   }}
  // the tries too: whoever was sent has done the work by the end of the day (scripts/discovery.test.mjs walks it step by step)
  for(const t of teams){for(const m of Object.values(g.state.methods.teams[String(t)]))if(m.pending?.need)m.pending.work=m.pending.need;for(const u of g.state.units)if(u.team===t&&u.tryWork?.left!==undefined)M.dropTry(g,u);}
  M.methodsTick(g,DAY);
 }
}
const cut=g=>{g.state.societyRelations=[];};
const meet=(g,a,b,trades=0)=>{const r=g.state.societyRelations??=[];for(const[f,t]of [[a,b],[b,a]])r.push({from:f,to:t,known:true,trust:.6,grievance:0,hostile:false,peaceUntil:0,lastContactSeconds:g.state.time});
 const o=(g.state.tradeNeeds??={version:1,offers:[],rows:{}}).offers;for(let i=0;i<trades;i++)o.push({id:9000+i,from:a,to:b,phase:'complete',createdAt:g.state.time,give:{kind:'wood',amount:1},get:{kind:'wood',amount:1}});};

test('numbers, spare food and work decide who gets ahead; the hungry and the few fall behind',()=>{
 const g=world();const[a,b]=M.rivalTeams(g);cut(g);settle(g,a,40);settle(g,b,8,false);
 live(g,[a,b],160,{fed:t=>t===a});
 if(process.env.SHOW)for(const e of g.state.lifeHistory)if(/learnt|forgotten|new age/.test(e.text))console.log(Math.round(e.time/DAY),e.text);
 const A=works(g,a).length,B=works(g,b).length;assert.ok(A>=8,`${A} crafts among the many and fed`);assert.ok(A>B*2,`${A} against ${B}`);
 assert.ok(g.tribe(a).age>g.tribe(b).age,`ages ${g.tribe(a).age} and ${g.tribe(b).age}`);
 assert.ok(M.methodWorking(g,a,'metal.forgeHearth'),'the bronze age has a forge');
});
test('the player learns by the same path at the same pace as anyone else',()=>{
 const g=world();const[a]=M.rivalTeams(g);cut(g);settle(g,a,24);settle(g,0,24);g.state.autoWorkEnabled=true;live(g,[0,a],90);
 const p=works(g,0).length,r=works(g,a).length;assert.ok(p>=3&&r>=3,`${p} and ${r}`);assert.ok(Math.abs(p-r)<=Math.max(3,.5*Math.max(p,r)),`${p} and ${r}`);
 const line=g.state.lifeHistory.find(e=>e.team===0&&/ learnt .* we can now /.test(e.text));assert.ok(line,'told in one sentence');assert.equal(line.text.match(/\./g).length,1,line.text);
});
test('a neighbour who knows and trades speeds learning; an enemy does not',()=>{
 const run=how=>{const g=world();const[a,b]=M.rivalTeams(g);cut(g);settle(g,a,12);settle(g,b,12);const id='metal.oreSmelting';M.proveMethod(g,a,M.methodDef(id),people(g,a)[0],{quiet:true});
  if(how!=='none')meet(g,a,b,how==='friend'?4:0);if(how==='enemy')for(const r of g.state.societyRelations)r.hostile=true;
  for(const u of people(g,b))u.x+=400;/* five days: after eight both may know all there is to know beforehand */for(let d=0;d<5;d++){g.state.time+=DAY;stock(g,b,true);M.tinkerDay(g,b);}return M.methodRecord(g,b,id)?.insight??0;};
 const none=run('none'),friend=run('friend'),enemy=run('enemy');assert.ok(friend>none*1.2,`${friend} against ${none}`);assert.ok(enemy<=none+.01,`${enemy} against ${none}`);
});
test('no hands to spare, no trying; and nobody practised, no trying',()=>{
 const g=world();const[a]=M.rivalTeams(g);cut(g);settle(g,a,20,false);assert.equal(M.spareHands(g,a),0);const before=JSON.stringify(g.state.methods.teams[String(a)]);M.tinkerDay(g,a);assert.equal(JSON.stringify(g.state.methods.teams[String(a)]),before);
 stock(g,a,true);assert.ok(M.spareHands(g,a)>2);for(const u of people(g,a))u.skills.x={};M.tinkerDay(g,a);assert.equal(JSON.stringify(g.state.methods.teams[String(a)]),before);
});
test('newcomers bring their crafts: a captive smith opens smelting where there is a kiln',()=>{
 const g=world();const[a]=M.rivalTeams(g),id='metal.oreSmelting';settle(g,a,8);settle(g,0,8);const smith=people(g,a)[0];M.proveMethod(g,a,M.methodDef(id),smith,{quiet:true});
 g.state.buildings.push(g.makeBld('kiln',0,60,0));smith.team=0;notifySocietyEvent(g,{kind:'joined',team:0,from:a,unitId:smith.id,via:'captive'});
 assert.ok(M.methodWorking(g,0,id));assert.equal(resolveGate(g,0,'mine:copper'),null);assert.ok(M.methodRecord(g,0,id).holders.includes(smith.id));
 assert.match(g.state.lifeHistory.at(-1).text,/learnt ore smelting from .*; we can now dig copper ore/);
});
test('know-how dies with the last who had it, in every people, unless written; many keep what few lose',()=>{
 const g=world();const[a]=M.rivalTeams(g),id='metal.oreSmelting';settle(g,a,1);const only=people(g,a)[0];M.proveMethod(g,a,M.methodDef(id),only,{quiet:true});only.hp=0;
 const farmer=g.spawnUnit('worker',0,0,a);ensureRecord(g,farmer);M.reviewMethodHolders(g,a);g.state.time+=M.lapseGraceSeconds(g,a)+1;M.reviewMethodHolders(g,a);
 assert.equal(M.methodRecord(g,a,id).stage,'lapsed');assert.match(g.state.lifeHistory.at(-1).text,/forgotten/);
 settle(g,a,30);M.proveMethod(g,a,M.methodDef(id),people(g,a)[0],{quiet:true});M.reviewMethodHolders(g,a);assert.ok(M.methodRecord(g,a,id).holders.length>=3);
 people(g,a)[0].hp=0;M.reviewMethodHolders(g,a);g.state.time+=M.lapseGraceSeconds(g,a)*3;M.reviewMethodHolders(g,a);assert.ok(M.methodWorking(g,a,id));
});
test('making a thing and bringing it home is proof enough',()=>{
 const g=world();const[a]=M.rivalTeams(g);settle(g,a,8);const u=people(g,a)[0];
 M.onProductionPractice(g,{team:a,recipe:'smeltCopper',makerId:u.id,outputs:{},useful:4,success:true,project:{}});assert.ok(M.methodWorking(g,a,'metal.oreSmelting'));
 M.onProductionPractice(g,{team:a,recipe:'smeltPigIron',makerId:u.id,outputs:{},useful:4,success:true,project:{}});assert.ok(!M.methodWorking(g,a,'metal.blastFurnace'),'not without what it stands on');
});
test('the player can steer: work on this comes first, stops when asked again, and is saved',()=>{
 const g=world();settle(g,0,20);const last=M.topicsOf(g,0).at(-1).d.id;assert.equal(M.runMethodKnowledgeAction(g,'method:work:'+last).accepted,true);
 assert.equal(M.topicsOf(g,0)[0].d.id,last);assert.match(M.topicsOf(g,0)[0].pull.why,/set out to learn/);
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.deepEqual(back.state.methods.problems,[last]);
 M.runMethodKnowledgeAction(g,'method:work:'+last);assert.deepEqual(g.state.methods.problems,[]);
 for(const t of M.methodKnowledgeTopics(g)){assert.ok(t.actions.length<=2);for(const s of [t.need,t.observation,t.experiment,t.result])assert.doesNotMatch(s,/undefined|[a-z][A-Z]|:[a-z]/,s);}
});
test('an age is what people do: no goods are asked, the player may choose its course, then it settles by itself',()=>{
 const g=world();settle(g,0,20);const know=id=>M.proveMethod(g,0,M.methodDef(id),people(g,0)[0],{quiet:true});
 for(const id of ['arms.spearDrill','arms.archery','build.linedCistern','metal.oreSmelting','metal.forgeHearth'])know(id);M.reviewMethodHolders(g,0);
 assert.match(g.ageUpIssue(0),/worked at a forge/);g.state.buildings.push(g.makeBld('forge',0,60,0));Object.assign(g.tribe(0),{wood:0,stone:0,copper:0});
 assert.equal(g.ageUpIssue(0),null);M.agesDay(g,0);assert.equal(g.tribe(0).age,0);assert.match(g.state.lifeHistory.at(-1).text,/new age has come/);
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.equal(back.state.methods.agesDue['0'],g.state.methods.agesDue['0']);
 g.state.time+=7*DAY;M.agesDay(g,0);assert.equal(g.tribe(0).age,1);assert.equal(g.state.methods.agesDue['0'],undefined);
});
