import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {advanceRulers,RULERS_YEAR_SECONDS} from '../src/game/rulersRuntime.ts';
import {tickAutopilot,appointSteward,fileReport,rankedReports,emptyRealmState} from '../src/game/realm/index.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
test('fast forward records every year and announces succession without changing speed',()=>{
 const {g}=realmFixture({request:{realmVersion:1,rulersVersion:2}});
 const notices=[];
 g.banner=text=>notices.push(text);
 assert.ok(applyEngineCommand(g,{kind:'speed',speed:8,resume:true}).accepted);
 g.state.time=100*RULERS_YEAR_SECONDS;
 for(let i=0;i<4;i++)advanceRulers(g);
 assert.equal(g.state.rulers.year,100);
 assert.ok(g.state.rulers.societies['0'].dynasty.generation>1);
 assert.ok(notices.some(text=>text.includes(' succeeds ')));
 assert.equal(g.state.speed,8);
 assert.equal(g.state.paused,false);
 assert.equal(g.snapshot().speed,8);
});
test('urgent reports keep the selected speed and pause state while warnings and deadlines still work',()=>{
 for(const speed of [1,2,4,8])for(const paused of [false,true]){
  const banners=[];
  const g={state:{time:10,realm:emptyRealmState()},banner:text=>banners.push(text)};
  assert.ok(applyEngineCommand(g,{kind:'speed',speed,resume:true}).accepted);
  assert.ok(applyEngineCommand(g,{kind:'pause',paused}).accepted);
  const info={scope:{kind:'realm'},cause:'watch',text:'Watch',jump:{x:0,z:0}};
  fileReport(g,{...info,severity:'notice'});
  const choice=fileReport(g,{...info,cause:'choice',text:'Choose',severity:'decision',expiresAt:70});
  for(let i=0;i<5;i++)fileReport(g,{...info,cause:'raid',text:'Raid',severity:'alarm'});
  assert.deepEqual(banners,['Choose','Raid']);
  assert.ok(rankedReports(g.state.realm,69).includes(choice));
  assert.ok(!rankedReports(g.state.realm,70).includes(choice));
  assert.equal(g.state.speed,speed);
  assert.equal(g.state.paused,paused);
  assert.ok(applyEngineCommand(g,{kind:'pause',paused:false}).accepted);
  assert.equal(g.state.speed,speed);
 }
});
test('new chartered town delegates locally, respects dismissal and manual capital',()=>{
 const {g,far,farPeople}=realmFixture({charter:'town',request:{realmVersion:1}});
 g.state.autoWorkEnabled=false;
 g.state.governance={'0':{gov:'chiefdom',since:0,changed:-1e9,policies:[],governors:{}}};
 for(const u of farPeople)u.ageT=30*1800;
 tickAutopilot(g,true);
 const p=g.state.realm.policies.find(p=>p.scope.hallId===far.id);
 assert.ok(farPeople.some(u=>u.id===p.stewardId));
 appointSteward(g,p.scope,null);tickAutopilot(g,true);
 assert.equal(p.stewardId,undefined);
 assert.equal(g.state.autoWorkEnabled,false);
});
