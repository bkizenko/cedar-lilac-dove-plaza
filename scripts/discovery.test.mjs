import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {runExtensionTicks} from '../src/game/extensions.ts';
import * as M from '../src/game/methods/index.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {recordPractice,unitRecord} from '../src/game/skillRuntime.ts';
import {readMoments} from '../src/ui/hearth/momentFeed.ts';
const ID='arms.spearDrill',D=M.methodDef(ID);
function world(seed=2007){
 let n=(seed*2654435761)>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
 const g=new Game();g.reset(seed,21,{...FULL_HEARTHWILD_FLAGS,preset:'island',size:1040,difficulty:'normal',yearLength:600});g.enterIsland();g.checkVictory=()=>{};g.vision.fill(1);
 for(const u of g.state.units){u.order='idle';u.node=null;u.carry=0;}g.state.wildlife=[];runExtensionTicks(g,.1);
 for(const team of [0,1]){M.ensureRivalMethods(g,team);const t=g.tribe(team);t.wood=200;handy(g,team);M.grantMethodInsight(g,team,ID,1,'practice',{summary:'x'});}return g;
}
const rec=(g,team)=>M.methodRecord(g,team,ID);
/** Everybody a little handy: enough to try, not enough to spare a snag. */
function handy(g,team){for(const u of g.state.units)if(u.team===team&&u.type==='worker'){recordPractice(g,u,'fighting',1);let v=0;do{v+=5;unitRecord(u).x.fighting=[v,0,v,0,0];}while(M.personMastery(g,u,'fighting')<.17&&v<1e5);}}
/** Step only the people at a try. */
function run(g,team,most=3000){const m=rec(g,team);for(let i=0;i<most&&m.pending;i++){g.state.time+=.25;const u=g.state.units.find(u=>u.id===m.pending.makerId);if(!M.tryWorkAI(g,u,.25)&&!u.tryWork)M.resumeMethodTrials(g,team);M.resolveMethodTrials(g);}return m;}

test('a new way is tried by somebody who walks there; it fails for a named reason, finds it, and works in the end; the same for every people',()=>{
 for(const team of [0,1]){const g=world();const m=rec(g,team);let tries=0;assert.equal(M.methodTrialIssue(g,team,ID),null);const wood=g.tribe(team).wood;
  while(m.stage!=='working'&&tries<6){const left=M.snagsLeft(g,team,D,M.trialMaker(g,team,D).m),r=M.beginMethodTrial(g,team,ID);assert.ok(r.accepted,r.reason);tries++;const u=g.state.units.find(u=>u.id===m.pending.makerId);assert.equal(u.tryWork.method,ID);u.x+=6;
   run(g,team);assert.ok(!m.pending,'finished by work');assert.equal(u.tryWork,undefined);assert.equal(m.stage==='working',left===0,'what is left can be counted beforehand');if(left)assert.equal(M.snagsLeft(g,team,D,M.trialMaker(g,team,D).m),left-1);}
  assert.ok(tries>=2&&tries<=4,`${tries} tries`);assert.equal(g.tribe(team).wood,wood-4*tries,'every try costs its stuff');assert.ok(m.holders.length);}
});
test('practised hands, having seen it and being shown it each spare a try',()=>{
 const g=world(),m=rec(g,0);assert.equal(M.snagsLeft(g,0,D,0),2);assert.equal(M.snagsLeft(g,0,D,.35),1);assert.equal(M.snagsLeft(g,0,D,.7),0);
 m.provenance.push({kind:'observed',at:0,summary:'x',sourceTeam:1,sourceName:'Others'});assert.equal(M.snagsLeft(g,0,D,0),1);m.provenance.push({kind:'captured',at:0,summary:'x',sourceTeam:1});assert.equal(M.snagsLeft(g,0,D,0),0);
});
test('somebody called away leaves the try standing; they or the next good hand go on with it, and nothing is paid twice',()=>{
 const g=world(),m=rec(g,0);assert.ok(M.beginMethodTrial(g,0,ID).accepted);const wood=g.tribe(0).wood,first=g.state.units.find(u=>u.id===m.pending.makerId);m.pending.work=10;
 g.interruptMission(first);assert.equal(first.tryWork,undefined);first.order='gather';first.jobLock=true;first.job='wood';M.resumeMethodTrials(g,0);assert.notEqual(m.pending.makerId,first.id);assert.equal(m.pending.work,10);assert.equal(g.tribe(0).wood,wood);run(g,0);assert.equal(m.failures,1);
});
test('the player names the person and how many hands may be spared',()=>{
 const g=world(),m=rec(g,0),u=g.state.units.filter(u=>u.team===0&&u.type==='worker').at(-1);assert.ok(isEngineDispatchCommand({kind:'try-method',method:ID,unitId:u.id}));assert.ok(!isEngineDispatchCommand({kind:'spare-hands',spare:7}));
 const r=applyEngineCommand(g,{kind:'try-method',method:ID,unitId:u.id});assert.ok(r.accepted,r.reason);assert.equal(m.pending.makerId,u.id);
 Object.assign(g.tribe(0),{food:9000,foodLots:{provisions:9000}});const some=M.spareHands(g,0);applyEngineCommand(g,{kind:'spare-hands',spare:2});assert.equal(M.spareHands(g,0),some*2);applyEngineCommand(g,{kind:'spare-hands',spare:0});assert.equal(M.spareHands(g,0),0);
});
test('the card tells only what happened here, without percentages, and a failed try can be read',()=>{
 const g=world(),m=rec(g,0);let l=M.leadsReport(g,0).leads.find(l=>l.id===ID);assert.equal(l.stage,'ready');assert.equal(l.snags.length,2);assert.ok(l.hands.length&&l.gives&&l.cause);assert.doesNotMatch(JSON.stringify(l),/%|insight/i);
 assert.ok(M.beginMethodTrial(g,0,ID).accepted);assert.equal(M.leadsReport(g,0).leads[0].stage,'trying');run(g,0);l=M.leadsReport(g,0).leads.find(l=>l.id===ID);assert.ok(l.fault);assert.equal(l.snags.filter(s=>s.by==='found').length,1);assert.ok(readMoments(g).some(m=>m.title.includes('not yet')));
 m.provenance.push({kind:'captured',at:g.state.time,summary:'x',sourceTeam:1,sourceName:'Krekond'});assert.match(M.leadsReport(g,0).leads.find(l=>l.id===ID).cause,/captive from Krekond/);
});
test('a try under way, the named person and the spared hands survive a save; an older try without them still ends by the clock',()=>{
 const g=world();assert.ok(M.beginMethodTrial(g,0,ID).accepted);g.state.methods.spare=2;rec(g,0).pending.work=7;const u=g.state.units.find(u=>u.tryWork),back=decodeGame(encodeGame(g));assert.deepEqual(rec(back,0),rec(g,0));assert.equal(back.state.methods.spare,2);assert.deepEqual(back.state.units.find(q=>q.id===u.id).tryWork,u.tryWork);
 const old=rec(g,1);old.pending={makerId:g.state.units.find(u=>u.team===1).id,startedAt:g.state.time,readyAt:g.state.time+5};g.state.time+=6;M.resolveMethodTrials(g);assert.equal(old.pending,undefined);assert.equal(old.trials,1);
});
