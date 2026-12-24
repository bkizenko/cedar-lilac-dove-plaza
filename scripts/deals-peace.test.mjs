import test from 'node:test';
import assert from 'node:assert/strict';
import {can,cloneSketch} from '../src/game/strategy/imagine.ts';
import {fixture} from './helpers/deals-fixture.mjs';
import * as deals from '../src/game/deals/index.ts';
import {delegationAI} from '../src/game/delegations.ts';
import {declareSocietyHostility,societyRelation} from '../src/game/societyRelations.ts';
import {yearSecondsOf} from '../src/game/calendarPacing.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';

const treaty=(from,to,kind='peace')=>({from,to,give:[{kind}],get:[]});
const reload=g=>{const raw=encodeGame(g);validateGameSnapshotForWrite(raw);return decodeGame(raw);};
function walk(g,u,stop){
 for(let i=0;i<1800&&!stop(u.envoy);i++){g.state.time+=.1;g.navBudget=10;delegationAI(g,u,.1);}
 assert.ok(stop(u.envoy),u.workReason);
}
const waiting=m=>m?.phase==='outbound'&&m.talk>=20;
const returning=m=>m?.phase==='return';
for(const [from,to] of [[0,1],[1,2],[1,0]])for(const kind of ['peace','truce'])test(kind+' travels '+from+' to '+to+' with strict saves at both ends',()=>{
 let g=fixture(from,to);declareSocietyHostility(g,from,to);
 const d=treaty(from,to,kind),before=structuredClone(g.state);
 assert.equal(deals.issue(g,d),null);
 const w=deals.weigh(g,to,d);
 assert.ok(w.withDeal>w.withoutDeal,JSON.stringify(w));
 assert.equal(deals.answer(g,to,d).kind,'yes');
 assert.deepEqual(g.state,before);
 const r=deals.propose(g,d);assert.ok(r.ok,r.reason);
 const find=()=>g.state.units.find(p=>p.id===r.id);
 assert.equal(deals.propose(g,d).ok,false);
 assert.equal(deals.answerEnvoy(g,r.id,true),false);
 assert.ok(g.isFoe(from,to));
 g=reload(g);
 if(to===0){
  walk(g,find(),waiting);assert.ok(g.isFoe(from,to));
  g=reload(g);assert.ok(deals.answerEnvoy(g,r.id,true));
  assert.equal(deals.answerEnvoy(g,r.id,true),false);
 }else walk(g,find(),returning);
 assert.equal(find().envoy.reply,'accepted');
 assert.equal(g.isFoe(from,to),false);
 const until=g.state.time+yearSecondsOf(g.state)*(kind==='peace'?1:.5);
 for(const [a,b] of [[from,to],[to,from]])assert.equal(societyRelation(g,a,b).peaceUntil,until);
 assert.ok(deals.issue(g,treaty(from,to,'truce')));
 g=reload(g);walk(g,find(),m=>!m);
 assert.equal(find().order,'idle');assert.ok(find().x<26);
 assert.equal(societyRelation(g,from,to).peaceUntil,until);
 reload(g);
});
test('forged missions and mixed clauses cannot become real terms',()=>{
 const g=fixture(1,0),d=treaty(1,0);
 assert.ok(deals.issue(g,d));
 assert.ok(deals.issue(g,{...d,give:[{kind:'truce',amount:10}]}));
 declareSocietyHostility(g,1,0);
 assert.ok(deals.issue(g,{...d,get:[{kind:'goods',good:'wood',amount:5}]}));
 const r=deals.propose(g,d);assert.ok(r.ok);
 for(const patch of [{team:1},{team:3},{treaty:'tribute'},{reply:'accepted'},{term:'puppet'},{talk:123456},{kind:'gift'},{extra:1}]){
  const raw=encodeGame(g);Object.assign(raw.state.units.find(p=>p.id===r.id).envoy,patch);
  assert.throws(()=>decodeGame(raw),JSON.stringify(patch));
 }
});
for(const reason of ['refused','timeout','missing hall','captured'])test('no agreement on '+reason,()=>{
 const g=fixture(1,0);declareSocietyHostility(g,1,0);
 const r=deals.propose(g,treaty(1,0)),u=g.state.units.find(p=>p.id===r.id);assert.ok(u);
 walk(g,u,waiting);
 if(reason==='refused')assert.ok(deals.answerEnvoy(g,r.id,false));
 if(reason==='missing hall')g.state.buildings.pop();
 if(reason==='captured')u.prisoner={phase:'held'};
 if(reason!=='timeout')assert.equal(deals.answerEnvoy(g,r.id,true),false);
 walk(g,u,m=>!m||returning(m));
 assert.ok(g.isFoe(0,1));
});

test('a pact stops only the fighting between its signatories and news returns with the envoy',()=>{
 const g=fixture(1,2);g.state.yearLength=3600;
 g.state.worldOptions={...g.state.worldOptions,rulersVersion:2};
 declareSocietyHostility(g,1,2);declareSocietyHostility(g,1,0);
 const hall=g.state.buildings[1],third=g.makeBld('townhall',-70,0,0);
 g.state.buildings.push(third);
 const r=deals.propose(g,treaty(1,2)),u=g.state.units.find(p=>p.id===r.id);
 const [a,b]=g.state.units.filter(p=>p.team===1&&p!==u);
 Object.assign(a,{pillage:2,target:hall,massRaidTarget:hall.id,order:'attack'});
 Object.assign(b,{pillage:0,target:third,massRaidTarget:third.id,order:'attack'});
 g.state.projectiles=[{team:1,target:hall},{team:2,target:a},{team:1,target:third}];
 walk(g,u,returning);
 assert.equal(a.pillage,-1);assert.equal(a.target,null);assert.equal(a.massRaidTarget,undefined);
 assert.equal(b.pillage,0);assert.equal(b.target,third);assert.equal(b.massRaidTarget,third.id);
 assert.ok(g.isFoe(1,0));assert.equal(g.state.projectiles.length,1);assert.equal(g.state.projectiles[0].target,third);
 assert.equal(societyRelation(g,2,1).peaceUntil,g.state.time+3600);
 assert.equal(deals.facts(g,1,2).remembers.length,0);
 assert.match(deals.facts(g,2,1).remembers[0],/our hall/);
 walk(g,u,m=>!m);
 assert.match(deals.facts(g,1,2).remembers[0],/their hall/);
});
test('the ruler can refuse a truce with no gain, and a stale offer cannot replace another agreement',()=>{
 const g=fixture();g.tribe(1).trust=1;
 const d=treaty(0,1,'truce');
 assert.equal(deals.answer(g,1,d).kind,'no');
 const r=deals.propose(g,d),u=g.state.units.find(p=>p.id===r.id);
 walk(g,u,returning);assert.equal(u.envoy.reply,'refused');
 assert.equal(societyRelation(g,0,1).peaceUntil,0);
 walk(g,u,m=>!m);
 declareSocietyHostility(g,0,1);
 const second=deals.propose(g,treaty(0,1)),v=g.state.units.find(p=>p.id===second.id);
 g.tribe(1).ally=true;g.tribe(1).hostile=false;
 walk(g,v,returning);assert.equal(v.envoy.reply,'missed');assert.ok(g.tribe(1).ally);
});

test('the forecast blocks attacks in both directions for only the promised half-years',()=>{
 const p=Array.from({length:3},(_,id)=>({id,alive:true,quiet:0,pop:30,over:-1,seat:[true,true,true],
  met:[true,true,true],trust:[0,0,0],grudge:[0,0,0],pact:[false,false,false]}));
 const w=cloneSketch({p,t:1,truce:{partner:1,until:2}});
 for(const v of ['raid','take','demand']){
  assert.equal(can(w,0,{v,to:1}),false);
  assert.equal(can(w,1,{v,to:0}),false);
  assert.ok(can(w,0,{v,to:2}));assert.ok(can(w,2,{v,to:1}));
  assert.ok(can({...w,t:2},1,{v,to:0}));
 }
});
