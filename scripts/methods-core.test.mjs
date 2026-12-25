// P1 method core (claude/DESIGN-discovery-and-empire-abstraction.md section 2): table, inert when absent, insight from
// practice, contact copying with the watching ceiling, trials and failure, incentives cap, lapse, legacy gates, save, determinism.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {BUILDINGS,UNITS} from '../src/game/constants.ts';
import {SHIP_CLASSES} from '../src/game/tradeFleet.ts';
import {BRONZE_RECIPES,bronzeAgeIssue} from '../src/game/bronze.ts';
import {MASONRY_RECIPES} from '../src/game/masonry.ts';
import {coinageIssue} from '../src/game/coinage.ts';
import {lateRecipeIssue} from '../src/game/lateAgeRules.ts';
import {runExtensionTicks,extensionKnowledgeTopics,resolveGate,runExtensionKnowledgeAction} from '../src/game/extensions.ts';
import {simulationDaySeconds} from '../src/game/calendarPacing.ts';
import * as M from '../src/game/methods/index.ts';

const fresh=(request)=>{const g=new Game();g.reset(4242,10,request);g.enterIsland();return g;};
const roundTrip=g=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
const workers=(g,team)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker');
const batch=(g,recipe,success=true,team=0)=>{const maker=workers(g,team)[0];const t=g.tribe(team);t.productionPractice??={};const h=t.productionPractice[recipe]??={batches:0,failedBatches:0,usefulOutputs:0,firstAt:0,lastAt:0,makers:[]};if(success)h.batches++;else h.failedBatches++;
 M.onProductionPractice(g,{team,recipe,makerId:maker.id,outputs:{},useful:success?1:0,success,project:{}});};

test('method table: no cycles, every legacy age gate mapped, eraHint equals the old minimum age',()=>{
 assert.deepEqual(M.methodTableProblems(),[]);
 const want=new Map();
 for(const r of BRONZE_RECIPES)want.set(`recipe:${r}`,1);for(const r of MASONRY_RECIPES)want.set(`recipe:${r}`,2);
 for(const r of ['carburizeSteel','forgeSteelBlades'])want.set(`recipe:${r}`,4);for(const r of ['bindBook','grindGunpowder','pressPaper'])want.set(`recipe:${r}`,5);
 for(const[k,v]of Object.entries(BUILDINGS))if(v.age>0&&v.age<=5)want.set(`building:${k}`,v.age);
 for(const[k,v]of Object.entries(UNITS))if(v.age>0&&v.age<=5)want.set(`unit:${k}`,v.age);
 for(const c of SHIP_CLASSES)if(c.minAge>0)want.set(`shipClass:${c.id}`,c.minAge);
 for(const[k,a]of [['mine:copper',1],['mine:iron',2],['coinage',1],['press:wine',1],['press:oliveOil',1],['facing',2]])want.set(k,a);
 for(const[gate,age]of want){const id=M.methodForGate(gate);assert.ok(id,`gate ${gate} has a method`);assert.equal(M.methodDef(id).eraHint,age,`${gate} eraHint`);}
});

test('inert when state.methods is absent: no record, no topics, legacy gates unchanged',()=>{
 const g=fresh();assert.equal(g.state.methods,undefined);
 for(let i=0;i<5;i++){g.state.time+=simulationDaySeconds;runExtensionTicks(g,simulationDaySeconds);}
 batch(g,'makeCharcoal');
 assert.equal(g.state.methods,undefined);
 assert.equal(extensionKnowledgeTopics(g).filter(t=>t.id.startsWith('method:')).length,0);
 assert.equal(runExtensionKnowledgeAction(g,'method:trial:arms.spearDrill')?.accepted,false);assert.equal(g.state.methods,undefined);
 assert.equal(resolveGate(g,0,'recipe:smeltTin'),undefined);
 g.tribe(0).age=0;assert.match(bronzeAgeIssue(g,0,'smeltTin'),/Bronze Age/);g.tribe(0).age=1;assert.equal(bronzeAgeIssue(g,0,'smeltTin'),null);
 g.tribe(0).age=3;assert.match(lateRecipeIssue(g,0,'carburizeSteel'),/advanced age/);
});

test('no science: books, an academy and many days with no practice change nothing',()=>{
 const g=fresh({methodsVersion:1});for(const u of g.state.units)if(u.skills)u.skills.x={};
 (g.tribe(0).items??={}).book=10;runExtensionTicks(g,1);const before=JSON.stringify(g.state.methods.teams['0']); // RP1: rivals now learn at their own pace (methods-rivals); the player does not
 for(let i=0;i<64;i++){g.state.time+=simulationDaySeconds;runExtensionTicks(g,simulationDaySeconds);}
 assert.equal(JSON.stringify(g.state.methods.teams['0']),before);
});

test('practice batches raise insight of adjacent methods monotonically, never past 1; failures after practice teach more',()=>{
 const g=fresh({methodsVersion:1});runExtensionTicks(g,1);
 let last=0;for(let i=0;i<10;i++){batch(g,'makeCharcoal');const m=M.methodRecord(g,0,'metal.oreSmelting');assert.ok(m.insight>last&&m.insight<=1);last=m.insight;}
 assert.equal(M.methodRecord(g,0,'metal.tinSmelting'),undefined,'tin smelting is not adjacent until ore smelting works');
 const a=M.methodRecord(g,0,'metal.oreSmelting').insight;batch(g,'makeCharcoal',false);const fail=M.methodRecord(g,0,'metal.oreSmelting').insight-a;
 const b=M.methodRecord(g,0,'metal.oreSmelting').insight;batch(g,'makeCharcoal');const ok=M.methodRecord(g,0,'metal.oreSmelting').insight-b;
 assert.ok(fail>ok,'a failed batch after real practice teaches more than one more success');
 for(let i=0;i<200;i++)batch(g,'makeCharcoal');assert.equal(M.methodRecord(g,0,'metal.oreSmelting').insight,1);
 assert.equal(M.methodRecord(g,0,'metal.oreSmelting').stage,'trial');
 assert.match(M.methodTrialIssue(g,0,'metal.oreSmelting'),/practice|kiln/,'evidence and site still required');
});

test('copying from a skilled neighbour: watching reaches seen and stops at 0.4; a lesson reaches a trial',()=>{
 const g=fresh({methodsVersion:1});runExtensionTicks(g,1);
 const foreign=g.state.units.find(u=>u.team!==0&&u.hp>0&&u.type==='worker');assert.ok(foreign,'a foreign worker exists');
 const team=foreign.team;g.state.methods.teams[String(team)]={'metal.oreSmelting':{v:1,stage:'working',insight:1,ceiling:1,trials:1,failures:0,holders:[foreign.id],provenance:[],firstAt:0,lastPractisedAt:0}};
 const mine=workers(g,0)[0];mine.x=foreign.x+3;mine.z=foreign.z;
 for(let i=0;i<200;i++)M.watchForeignHolders(g);
 const m=M.methodRecord(g,0,'metal.oreSmelting');assert.equal(m.stage,'seen');assert.ok(m.insight>0&&m.insight<=.4+1e-9,`insight ${m.insight}`);
 assert.ok(m.provenance.some(p=>p.kind==='observed'&&p.sourceTeam===team));
 mine.x=foreign.x+500;const far=M.methodRecord(g,0,'arms.spearDrill');assert.equal(far,undefined);
 M.grantMethodInsight(g,0,'metal.oreSmelting',1,'lesson',{summary:'paid lesson'});
 assert.equal(M.methodRecord(g,0,'metal.oreSmelting').stage,'trial');assert.equal(M.methodRecord(g,0,'metal.oreSmelting').insight,1);
 assert.equal(M.grantMethodInsight(g,0,'arms.spearDrill',1,'record'),.8,'a record stops at 0.8');
});

/** The maker is at the place and does the work of the try. */
function atWork(g,team,id){const m=M.methodRecord(g,team,id),u=g.state.units.find(u=>u.id===m.pending.makerId);assert.equal(u.tryWork?.method,id,'somebody is sent, not a clock');const at=M.tryPlace(g,team,M.methodDef(id)),p=at.site?g.interactionSpot(u,at.site):g.nearestWalk(u,at.x,at.z);u.x=p.x;u.z=p.z;for(let i=0;i<400&&m.pending.work<m.pending.need;i++)M.tryWorkAI(g,u,1);assert.equal(m.pending.work,m.pending.need);return u;}
test('trial: paid inputs, work by a person; a failure finds a snag and leaves fewer; success opens the gate',()=>{
 const g=fresh({methodsVersion:1,skillsVersion:0});runExtensionTicks(g,1);const id='arms.spearDrill';
 assert.match(M.methodTrialIssue(g,0,id),/insight/);
 M.grantMethodInsight(g,0,id,1,'lesson');g.tribe(0).wood=100;
 assert.equal(M.methodTrialIssue(g,0,id),null);
 assert.ok(resolveGate(g,0,'unit:spearman'),'closed before the trial');
 const m=M.methodRecord(g,0,id),d=M.methodDef(id),left=()=>M.snagsLeft(g,0,d,M.trialMaker(g,0,d).m),n0=left();assert.ok(n0>0,'the first try cannot work yet');
 const wood=g.tribe(0).wood;assert.equal(runExtensionKnowledgeAction(g,`method:trial:${id}`).accepted,true);assert.equal(g.tribe(0).wood,wood-4);
 g.state.time=m.pending.readyAt+500;runExtensionTicks(g,0);assert.ok(m.pending,'waiting alone finishes nothing');
 atWork(g,0,id);runExtensionTicks(g,0);
 assert.equal(m.failures,1);assert.equal(m.stage,'trial');assert.equal(left(),n0-1,'one snag less');assert.ok(m.lastFault);
 while(left()>0){assert.equal(M.beginMethodTrial(g,0,id).accepted,true);atWork(g,0,id);runExtensionTicks(g,0);}
 assert.equal(M.beginMethodTrial(g,0,id).accepted,true);atWork(g,0,id);runExtensionTicks(g,0);
 assert.equal(m.stage,'working');assert.equal(m.holders.length>=1,true);assert.equal(resolveGate(g,0,'unit:spearman'),null);
});

test('legacy gates: in a methods game the method decides for the player; rivals gated by their own record (RP1), or by age rules without one',()=>{
 const g=fresh({methodsVersion:1});runExtensionTicks(g,1);g.tribe(0).age=5;
 assert.match(bronzeAgeIssue(g,0,'castBronze'),/trial/);assert.match(coinageIssue(g,0)??'',/trial|market/);
 const rival=g.state.tribes.find(t=>t.id!==0&&t.alive);rival.age=1;assert.match(bronzeAgeIssue(g,rival.id,'smeltTin')??'',/trial|learned/,'a rival with a record is gated by the method (RP1)');delete g.state.methods.teams[String(rival.id)];assert.equal(bronzeAgeIssue(g,rival.id,'smeltTin'),null,'no record: age rule');
 g.state.methods.teams['0']['metal.alloying']={v:1,stage:'working',insight:1,ceiling:1,trials:1,failures:0,holders:[workers(g,0)[0].id],provenance:[],firstAt:0,lastPractisedAt:0};
 assert.equal(bronzeAgeIssue(g,0,'castBronze'),null);assert.match(bronzeAgeIssue(g,0,'smeltTin'),/trial/);
 g.tribe(0).age=0;assert.equal(bronzeAgeIssue(g,0,'castBronze'),null,'age no longer gates a working method');
});

test('incentives: multiplier capped at 3; the problem board and a bounty raise it',()=>{
 const g=fresh({methodsVersion:1});runExtensionTicks(g,1);const d=M.methodDef('metal.ironSmelting');
 const base=M.incentiveMultiplier(g,0,d);g.state.methods.problems=['metal'];g.state.methods.bounties=[{id:1,team:0,target:{family:'metal'},escrow:{wood:5},postedAt:0}];
 const up=M.incentiveMultiplier(g,0,d);assert.ok(up>base);assert.ok(up<=3);
 g.tribe(0).food=1e6;g.tribe(0).items??={};for(const k of ['tin','tinOre','bronze'])g.tribe(0).items[k]=0;assert.ok(M.incentiveMultiplier(g,0,d)<=3);
});

test('lapse: losing every holder with no record lapses after the grace; a book prevents it; relearning starts at 0.6',()=>{
 const g=fresh({methodsVersion:1,skillsVersion:0});runExtensionTicks(g,1);const id='arms.spearDrill',u=workers(g,0)[0];
 const put=()=>{g.state.methods.teams['0'][id]={v:1,stage:'working',insight:1,ceiling:1,trials:1,failures:0,holders:[u.id],provenance:[],firstAt:0,lastPractisedAt:0};};
 // skill model off: everyone has fallback mastery and would be refreshed as a holder, so empty the village of other adults for this test
 for(const x of g.state.units)if(x.team===0&&x!==u)x.hp=0;
 put();(g.tribe(0).items??={}).book=1;u.hp=0;M.reviewMethodHolders(g,0);g.state.time+=M.lapseGraceSeconds(g,0)*3;M.reviewMethodHolders(g,0);
 assert.equal(M.methodRecord(g,0,id).stage,'working','a book in store keeps it');
 g.tribe(0).items.book=0;M.reviewMethodHolders(g,0);assert.equal(M.methodRecord(g,0,id).stage,'working','grace starts');
 g.state.time+=M.lapseGraceSeconds(g,0)+1;M.reviewMethodHolders(g,0);
 const m=M.methodRecord(g,0,id);assert.equal(m.stage,'lapsed');assert.equal(m.insight,.6);assert.match(resolveGate(g,0,'unit:spearman'),/lost/);
});

test('save round trip keeps method records; unknown and root ids are dropped; old saves stay without the field',()=>{
 const g=fresh({methodsVersion:1});runExtensionTicks(g,1);const u=workers(g,0)[0];
 for(let i=0;i<5;i++)batch(g,'makeCharcoal');
 g.state.methods.teams['0']['arms.spearDrill']={v:1,stage:'trial',insight:1,ceiling:1,trials:2,failures:1,holders:[u.id],provenance:[],firstAt:0,lastPractisedAt:0,uses:3,pending:{makerId:u.id,startedAt:0,readyAt:g.state.time+30}};
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));raw.state.methods.teams['0']['made.up']={...raw.state.methods.teams['0']['arms.spearDrill']};raw.state.methods.teams['0']['kiln.pitFiring']={...raw.state.methods.teams['0']['arms.spearDrill']};
 const back=decodeGame(raw);
 assert.equal(back.state.methods.teams['0']['made.up'],undefined);assert.equal(back.state.methods.teams['0']['kiln.pitFiring'],undefined);
 assert.deepEqual(back.state.methods.teams['0']['arms.spearDrill'],g.state.methods.teams['0']['arms.spearDrill']);
 assert.deepEqual(back.state.methods.teams['0']['metal.oreSmelting'],g.state.methods.teams['0']['metal.oreSmelting']);
 const old=roundTrip(fresh());assert.equal(old.state.methods,undefined);
});

test('determinism: the same seed and the same events give identical method JSON',()=>{
 const run=()=>{const g=fresh({methodsVersion:1,skillsVersion:0});runExtensionTicks(g,1);for(let i=0;i<40;i++)batch(g,'makeCharcoal',i%7!==3);M.grantMethodInsight(g,0,'arms.spearDrill',1,'lesson');g.tribe(0).wood=50;M.beginMethodTrial(g,0,'arms.spearDrill');for(let d=0;d<6;d++){g.state.time+=simulationDaySeconds;runExtensionTicks(g,simulationDaySeconds);}return JSON.stringify(g.state.methods);};
 assert.equal(run(),run());
});

test('transfer modifier hook (languages later): scales foreign insight only, 0 blocks, own practice untouched',()=>{
 const g=fresh({methodsVersion:1});runExtensionTicks(g,1);
 assert.equal(M.grantMethodInsight(g,0,'arms.spearDrill',.1,'lesson',{summary:'x',sourceTeam:2}),.1);
 M.registerMethodTransferModifier('test:lang',(_g,c)=>c.fromTeam===2?.5:0);
 try{
  assert.ok(Math.abs(M.grantMethodInsight(g,0,'arms.spearDrill',.1,'lesson',{summary:'x',sourceTeam:2})-.05)<1e-9);
  assert.equal(M.grantMethodInsight(g,0,'arms.spearDrill',.1,'lesson',{summary:'x',sourceTeam:3}),0,'blocked');
  assert.ok(Math.abs(M.grantMethodInsight(g,0,'arms.spearDrill',.1,'practice',{summary:'own'})-.1)<1e-9,'own practice unaffected');
 }finally{M.unregisterMethodTransferModifier('test:lang');}
});
