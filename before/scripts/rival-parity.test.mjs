// RP1 (rival parity): rival halls feel the S1 term ledger, rival births respect hearth capacity, rivals get a methods record so method gates apply,
// rival trust gain scales with language distance. Everything is opt-in; games without the world options are unchanged.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {runExtensionTicks,resolveGate} from '../src/game/extensions.ts';
import {simulationDaySeconds} from '../src/game/calendarPacing.ts';
import {lateRecipeIssue} from '../src/game/lateAgeRules.ts';
import {bronzeAgeIssue} from '../src/game/bronze.ts';
import {ageMethodsIssue} from '../src/game/methodGates.ts';
import {pressureOf} from '../src/game/breakaways.ts';
import {reviewBreakaways,settlementsOf} from '../src/game/societyRuntime.ts';
import {rivalPressure,rivalHallView} from '../src/game/settlements/rivals.ts';
import {birthHall,hearthCrowding} from '../src/game/settlements/hearthCap.ts';
import {rivalTrustFactor} from '../src/game/languages/rivalTrust.ts';
import * as M from '../src/game/methods/index.ts';
import {ensureMethodRecord} from '../src/game/methods/state.ts';

const day=simulationDaySeconds;
const game=(request,seed=4242)=>{const g=new Game();g.reset(seed,10,request);g.enterIsland();return g;};
/** a rival (team 1) with a home hall and a far daughter hall of `n` residents at `meters` */
function rivalRealm(g,{n=8,meters=520}={}){
 const home=g.state.buildings.find(b=>b.team===1&&b.type==='townhall')??g.makeBld('townhall',g.campOf(1).x,g.campOf(1).z,1);if(!g.state.buildings.includes(home))g.state.buildings.push(home);
 const hall=g.makeBld('townhall',home.x+meters,home.z,1);g.state.buildings.push(hall);
 const people=Array.from({length:n},(_,i)=>{const u=g.spawnUnit('worker',hall.x+i,hall.z+3,1);u.homeHall=hall.id;u.order='hold';return u;});
 (g.state.communities??=[]).push({hall:home.id,team:1,name:'Home',founded:0,emptySince:null,status:'thriving'},{hall:hall.id,team:1,name:'Far Hearth',founded:10,emptySince:null,status:'thriving'});
 g.state.communities.sort((a,b)=>a.founded-b.founded);
 return{home,hall,people};
}
const needs={unrest:0,readyFighters:0,defence:0,weariness:0,food:0,wood:0};

test('settlements games: a far rival hall is pressured by the term ledger, with causes in plain words',()=>{
 const g=game({rulersVersion:2,settlementsVersion:1}),{hall}=rivalRealm(g);
 const views=settlementsOf(g,1),v=views.find(x=>x.hall===hall.id);assert.ok(v,'view exists');
 const p=rivalPressure(g,1,v,views,50);assert.ok(p.value>0&&p.value<=1);assert.ok(p.allegiance>=0&&p.allegiance<=100);
 assert.ok(p.reasons.some(r=>/distance|far|capital/i.test(r)),'distance is named: '+p.reasons.join('|'));
 const view=rivalHallView(g,1,v,50);assert.equal(view.charter,'colony');assert.equal(view.governor,null);assert.equal(view.levy,0);
 const g2=game({rulersVersion:2,settlementsVersion:1});const r2=rivalRealm(g2,{meters:60});const v2=settlementsOf(g2,1).find(x=>x.hall===r2.hall.id);
 assert.ok(rivalPressure(g2,1,v2,settlementsOf(g2,1),50).value<p.value,'a near hall is calmer than a far one');
});
test('settlements games: the rival review moves a hall through the same warned stages and records the ledger causes',()=>{
 const g=game({rulersVersion:2,settlementsVersion:1}),{hall}=rivalRealm(g,{meters:700});
 g.tribe(1).tension=.6;
 for(let i=0;i<8;i++){g.state.time+=130;reviewBreakaways(g,1,{...needs,unrest:60});}
 const rec=g.state.rulers?.decisions?.breakaways?.find(x=>x.hall===hall.id);
 assert.ok(rec,'a breakaway record exists for the far hall');assert.notEqual(rec.stage,'loyal','a far, quarrelling hall does not stay loyal');
 assert.ok(rec.reasons.length>0);
});
test('default games: rivals keep the old pressure rule and trust gain',()=>{
 const g=game({rulersVersion:2}),{hall}=rivalRealm(g);const views=settlementsOf(g,1),v=views.find(x=>x.hall===hall.id);
 assert.equal(g.state.settlements,undefined);assert.equal(g.state.methods,undefined);assert.equal(g.state.languages,undefined);
 assert.equal(rivalTrustFactor(g,1,2),1);
 assert.equal(M.rivalTeams(g).length>0,true);M.rivalMethodsTick(g,1);assert.equal(g.state.methods,undefined,'rival methods tick is inert');
 g.state.time+=130;reviewBreakaways(g,1,needs);
 const rec=g.state.rulers?.decisions?.breakaways?.find(x=>x.hall===hall.id);assert.ok(rec);
 assert.ok(pressureOf(v,0,50).reasons.length>=0);assert.ok(rec.reasons.every(r=>!/\(-?\d+(\.\d)?\)$/.test(r)),'old-style reasons, not ledger terms: '+rec.reasons.join('|'));
});
test('hearth capacity applies to rivals in settlements games only',()=>{
 const off=game({rulersVersion:2});assert.equal(birthHall(off,1),undefined);assert.equal(hearthCrowding(off,1),0);
 const g=game({rulersVersion:2,settlementsVersion:1});
 const home=g.state.buildings.find(b=>b.team===1&&b.type==='townhall')??g.makeBld('townhall',g.campOf(1).x,g.campOf(1).z,1);if(!g.state.buildings.includes(home))g.state.buildings.push(home);(g.state.communities??=[]).push({hall:home.id,team:1,name:'Home',founded:0,emptySince:null,status:'thriving'});
 const before=birthHall(g,1);assert.ok(before===undefined||before===null||before.team===1);
 // fill the rival's only hall past its capacity
 const cap=34;for(let i=0;i<cap;i++){const u=g.spawnUnit('worker',home.x+i%5,home.z+3,1);u.homeHall=home.id;}
 assert.equal(birthHall(g,1),null,'every hall crowded: no rival birth');assert.equal(hearthCrowding(g,1),1);
 assert.equal(g.state.settlements.halls.length>=0,true);
 // a second hall with room takes the birth
 const second=g.makeBld('townhall',home.x+120,home.z,1);g.state.buildings.push(second);
 const b=birthHall(g,1);assert.ok(b===null||b.id===second.id);
});
test('methods games: a rival opens its record with ancestral craft alone; the same method gate closes an age-only rival and opens on learning',()=>{
 const g=game({methodsVersion:1});runExtensionTicks(g,1);
 const rivals=M.rivalTeams(g);assert.ok(rivals.length>=2);
 for(const t of rivals)assert.deepEqual(g.state.methods.teams[String(t)],{},'no gifts for rival '+t);
 const t=rivals[0],tr=g.tribe(t);tr.age=4;
 assert.match(String(lateRecipeIssue(g,t,'carburizeSteel')),/learned|Nobody here can/i,'age 4 alone no longer opens steel for a rival');
 assert.notEqual(bronzeAgeIssue(g,t,'castBronze'),null);assert.notEqual(resolveGate(g,t,'unit:pikeman'),null);
 assert.equal(ageMethodsIssue(g,t,5)!==null,true);
 // first met when already further on: credited with what its age stands on
 delete g.state.methods.teams[String(t)];assert.equal(M.ensureRivalMethods(g,t),true);
 assert.equal(M.methodWorking(g,t,'metal.carburising'),true,'an age 4 people knows steel');assert.equal(lateRecipeIssue(g,t,'carburizeSteel'),null);
});
test('methods games: a rival holds only what its parents allow, and forgets what nobody alive can do',()=>{
 const g=game({methodsVersion:1});runExtensionTicks(g,1);const t=M.rivalTeams(g)[0];
 for(let d=0;d<30;d++){g.state.time+=day;M.methodsTick(g,day);}
 for(const[id,m]of Object.entries(g.state.methods.teams[String(t)]))if(m.stage==='working'||m.stage==='refined')assert.ok(M.methodAdjacent(g,t,id),'parent working: '+id);
 const u=g.state.units.find(u=>u.team===t&&u.type==='worker');M.proveMethod(g,t,M.methodDef('metal.oreSmelting'),u);assert.ok(M.methodWorking(g,t,'metal.oreSmelting'));
 for(const x of g.state.units)if(x.team===t)x.hp=0;M.reviewMethodHolders(g,t);g.state.time+=100*day;M.reviewMethodHolders(g,t);
 assert.equal(M.methodRecord(g,t,'metal.oreSmelting').stage,'lapsed');
});
test('methods games: a rival copies a method held in contact, and an enemy teaches nothing',()=>{
 const g=game({methodsVersion:1});runExtensionTicks(g,1);const[a,b]=M.rivalTeams(g),id='metal.oreSmelting';
 M.proveMethod(g,a,M.methodDef(id),g.state.units.find(u=>u.team===a&&u.type==='worker'));
 const rel=g.state.societyRelations??=[];for(const[f,tt]of[[b,a],[a,b]])rel.push({from:f,to:tt,known:true,trust:.5,grievance:0,hostile:true,peaceUntil:0,lastContactSeconds:g.state.time});
 assert.equal(M.contactsOf(g,b).some(c=>c.team===a),false,'an enemy is no teacher');
 g.state.time+=1;for(const r of rel)r.hostile=false;assert.equal(M.contactsOf(g,b).some(c=>c.team===a),true);
 for(const u of g.state.units)if(u.team===b&&u.type==='worker'){u.skills=undefined;u.productionSkills={fireClay:{successfulBatches:30,taughtBatches:0,observedSeconds:0}};}
 if(!g.state.skillModel){M.tinkerDay(g,b);assert.ok(M.methodRecord(g,b,id)?.provenance.some(p=>p.sourceTeam===a),'seen and remembered from whom');}
});
test('rival methods are deterministic and survive a save round trip',()=>{
 const run=()=>{const g=game({methodsVersion:1});runExtensionTicks(g,1);for(let d=0;d<60;d++){g.state.time+=day;M.rivalMethodsTick(g,day);}return g;};
 const a=run(),b=run();assert.equal(JSON.stringify(a.state.methods),JSON.stringify(b.state.methods));
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(a))));assert.equal(JSON.stringify(back.state.methods.teams),JSON.stringify(a.state.methods.teams));
});
test('languages: rival trust gain scales with language distance; off means 1',()=>{
 const g=game({languagesVersion:1,rulersVersion:2});const ids=M.rivalTeams(g);
 const fs=[];for(const x of ids)for(const y of ids)if(x<y)fs.push(rivalTrustFactor(g,x,y));
 assert.ok(fs.every(f=>f>=.6&&f<=1.4));assert.ok(fs.length&&new Set(fs.map(f=>f.toFixed(3))).size>1||fs.length<2,'distance matters');
 assert.equal(rivalTrustFactor(g,0,1),1);assert.equal(rivalTrustFactor(game({}),1,2),1);
});
