// Writing grows out of counting: stores outgrow memory, seals and tallies stretch it, scribes give true counts and letters that hold far towns,
// written crafts and bargains outlive people, and the script itself dies with its few readers unless it has few signs. Player and rival alike.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run,saved} from './helpers/age-buildings.mjs';
import {ensureMethodsState,knows,work} from './helpers/eras.mjs';
import {muddle,memoryRoom,memoryNote,writtenHold,writtenRoom,writtenDeal,canRead,newsDelay,WRITING} from '../src/game/eras/writing/index.ts';
import {termLeft} from '../src/game/eras/state.ts';
import {storageLossFactor} from '../src/game/extensions.ts';
import {readCounter,evidenceMissing,methodDef,methodStage,reviewMethodHolders,lapseGraceSeconds,topicsOf,tinkerDay,tinkerWork,resolveMethodTrials,dropTry} from '../src/game/methods/index.ts';
import {agePeace,planAgeBuilding,serviceLine,workAgeBuildings} from '../src/game/ages/runtime.ts';
import {buildingEraIssue} from '../src/game/methodGates.ts';
import {productionIssue} from '../src/game/production.ts';
import {constructionAuthority} from '../src/game/settlements/civicLife.ts';
import {recordPractice,unitRecord} from '../src/game/skillRuntime.ts';
import {simulationDaySeconds} from '../src/game/calendarPacing.ts';
import {fileReport,ensureRealmState,tickRealm} from '../src/game/realm/index.ts';
const methodWorks=m=>m?.stage==='working'||m?.stage==='refined';
const passDays=(g,s)=>{g.state.time+=s;};

for(const team of [0,1]){const who=team?'a rival':'the player';
test(`${who}: a small people needs no writing; large stores go missing until they are sealed, tallied and listed`,()=>{
 const f=ageFixture(team,1),{g,t}=f;knows(f);Object.assign(t,{food:300,wood:100,stone:50});t.foodLots={provisions:300};
 assert.equal(muddle(g,team),0);assert.equal(evidenceMissing(g,team,methodDef('record.seals')).length,1,'nothing to count yet');assert.ok(!topicsOf(g,team).some(t=>t.d.family==='record'&&t.d.anyAge));
 passDays(g,20);Object.assign(t,{food:5000,wood:2500,stone:1500,foodLots:{grain:5000}});
 assert.ok(muddle(g,team)>.9);const loss=storageLossFactor(g,team,'grain');assert.ok(loss>1.2);assert.match(memoryNote(g,team),/Too much to remember/);
 assert.deepEqual(evidenceMissing(g,team,methodDef('record.lists')),[],'now it pays');
 assert.ok(topicsOf(g,team).some(t=>t.d.id==='record.seals'),'and people start to puzzle over it');knows(f,'record.seals');const sealed=storageLossFactor(g,team,'grain');assert.ok(sealed<loss);knows(f,'record.tallies');assert.ok(storageLossFactor(g,team,'grain')<sealed);
});
test(`${who}: scribes keep true counts for a while; it gives room to build and is resented`,()=>{
 const f=ageFixture(team,1),{g,t}=f;knows(f);assert.match(buildingEraIssue(g,'tabletHouse',team),/written lists/);knows(f,'record.lists');assert.equal(buildingEraIssue(g,'tabletHouse',team),null);
 const b=f.add('tabletHouse');t.items.clay=9;const roomNow=()=>constructionAuthority(g,team).maximum-2*g.popNow(team),room=roomNow(),calm=agePeace(g,team).calm;
 assert.match(productionIssue(g,'writeLetters',b.id),/letters and laws/);
 work(f,'keepAccounts');assert.equal(memoryRoom(g,team),WRITING.lists);assert.equal(writtenRoom(g,team),32);assert.equal(roomNow(),room+32,'beside what newborn hands add');assert.equal(agePeace(g,team).calm,calm-WRITING.resent);
 assert.match(serviceLine(g,b),/^Stores are counted/);
 assert.equal(writtenHold(g,team),0,'counting is not writing letters');g.state.time+=termLeft(g.state,'accounts:'+team)+1;assert.notEqual(memoryRoom(g,team),WRITING.lists,'counts go stale when the scribes stop');
});
test(`${who}: letters let more far towns be held, and stop when nobody can read`,()=>{
 const f=ageFixture(team,2),{g,t}=f;knows(f,'record.lists','record.letters');f.add('tabletHouse');t.items.clay=9;assert.equal(writtenHold(g,team),0);
 work(f,'writeLetters');assert.equal(writtenHold(g,team),WRITING.lettersHold);knows(f,'record.alphabet');assert.equal(writtenHold(g,team),WRITING.lettersHold+1);
 const m=g.state.methods.teams[String(team)];delete m['record.alphabet'];m['record.lists'].stage='lapsed';assert.equal(canRead(g,team),false);assert.equal(writtenHold(g,team),0,'the court fell and its letters with it');
});
test(`${who}: a craft on a tablet outlives its last master, but only while somebody reads; a script of the few dies with them`,()=>{
 const make=()=>{const f=ageFixture(team,2),m=knows(f,'metal.alloying','record.lists');for(const d of ['metal.alloying','record.lists'])m[d].holders=[f.people[0].id];return{...f,m};};
 const kill=(f,...us)=>{for(const u of us){u.hp=0;}f.g.state.units=f.g.state.units.filter(u=>u.hp>0);};
 const pass=f=>{for(let i=0;i<3;i++){reviewMethodHolders(f.g,team);f.g.state.time+=lapseGraceSeconds(f.g,team)+1;}};
 const bare=make();kill(bare,bare.people[0]);pass(bare);assert.equal(methodStage(bare.g,team,'metal.alloying'),'lapsed');assert.equal(methodStage(bare.g,team,'record.lists'),'lapsed');
 const kept=make();kept.t.items.tablet=1;kept.m['record.lists'].holders=[kept.people[1].id];kill(kept,kept.people[0]);pass(kept);assert.equal(methodStage(kept.g,team,'metal.alloying'),'working','read again from the tablet');
 assert.deepEqual(kept.m['record.lists'].holders,[kept.people[1].id],'nobody picks up hundreds of signs by looking on');
 kill(kept,kept.people[1]);pass(kept);pass(kept);assert.equal(methodStage(kept.g,team,'record.lists'),'lapsed');assert.equal(methodStage(kept.g,team,'metal.alloying'),'lapsed','a tablet nobody can read');
});
test(`${who}: builds a tablet house when there is much to remember, and works it with its own people`,()=>{
 const f=ageFixture(team,1),{g,t}=f;g.state.autoWorkEnabled=true;knows(f,'record.lists');t.items.clay=6;assert.equal(planAgeBuilding(g,team),null,'nothing to write down yet');
 passDays(g,20);Object.assign(t,{food:6000,wood:3000,stone:1500,foodLots:{provisions:6000}});assert.equal(planAgeBuilding(g,team),'tabletHouse');
 const b=g.state.buildings.at(-1);b.build=1;b.hp=b.maxHp;g.rebuildWalk();run(g,120,()=>{workAgeBuildings(g,team);return g.state.production?.projects.some(p=>p.workplace===b.id&&p.recipe==='keepAccounts');});
});}
test('a borrowed script needs a neighbour who writes; a bargain binds the house only when both sides write',()=>{
 const f=ageFixture(0,2),{g}=f;knows(f,'record.lists','record.letters');assert.equal(writtenDeal(g,0,1),false);assert.equal(readCounter(g,0,'memory:foreign'),0);
 const o={g,team:1,people:g.state.units.filter(u=>u.team===0)};knows(o,'record.lists','record.letters');assert.equal(writtenDeal(g,0,1),true);
});
test('small news from a far town comes late, alarms and letters do not; a save keeps tablets and served terms',()=>{
 const f=ageFixture(0,2),{g,t}=f;knows(f,'record.lists','record.letters');ensureRealmState(g.state);const far=g.makeBld('townhall',400,40,0);g.state.buildings.push(far);
 const news=severity=>({scope:{kind:'village',hallId:far.id},severity,cause:'x'+severity,text:'Timber is short',jump:{x:far.x,z:far.z}});
 assert.ok(newsDelay(g,news('info'))>100);assert.equal(fileReport(g,news('info')),undefined);assert.ok(fileReport(g,news('alarm')),'alarms are shouted from hill to hill');
 tickRealm(g);assert.equal(g.state.realm.reports.length,1);g.state.time+=WRITING.lateMost+1;tickRealm(g);assert.equal(g.state.realm.reports.length,2);
 f.add('tabletHouse');t.items.clay=4;work(f,'writeLetters');assert.equal(newsDelay(g,news('info')),0);t.items.tablet=2;
 const back=saved(g);assert.equal(back.tribe(0).items.tablet,2);assert.equal(writtenHold(back,0),WRITING.lettersHold);
 ensureMethodsState(g.state);
});
for(const team of [0,1])test(`${team?'a rival':'the player on Auto'} comes to seals, tallies and lists by itself once there is too much to remember`,()=>{
 const f=ageFixture(team,1),{g,t}=f;g.state.autoWorkEnabled=true;knows(f,'metal.oreSmelting','metal.forgeHearth');for(const u of f.people){u.order='idle';recordPractice(g,u,'toolmaking',1);const x=unitRecord(u).x.toolmaking;x[0]=x[2]=3000;}
 const day=simulationDaySeconds,m=g.state.methods.teams[String(team)];let days=0;
 for(;days<400&&!methodWorks(m['record.lists']);days++){Object.assign(t,{food:6000,wood:3000,stone:1500,foodLots:{provisions:6000}});t.items.clay=20;g.state.time+=day;/* a day is long enough for the walk and the work of any try (scripts/discovery.test.mjs follows one step by step) */for(const r of Object.values(m))if(r.pending?.need)r.pending.work=r.pending.need;for(const u of g.state.units)if(u.tryWork?.left!==undefined)dropTry(g,u);resolveMethodTrials(g);tinkerDay(g,team);tinkerWork(g,team);}
 assert.ok(methodWorks(m['record.seals'])&&methodWorks(m['record.tallies']),`${days} days`);assert.ok(methodWorks(m['record.lists']),'and at last lists');
});
