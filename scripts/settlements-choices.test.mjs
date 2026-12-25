// S2: concede, tribute, coerce and recognise cost exactly what breakaways.ts states; the decision is a realm report with options and expiry,
// or a banner when the realm is off; report option ids answer through the same call.
import test from 'node:test';import assert from 'node:assert/strict';
import {BREAKAWAY_RULES as R} from '../src/game/breakaways.ts';
import {fileBreakawayDecision,answerHallDecision,answerReportOption,optionId,DECISION_RULES} from '../src/game/settlements/decisions.ts';
import {reviewHall} from '../src/game/settlements/runtime.ts';
import {realmFixture,strain,totals} from './settlements-runtime-fixture.mjs';

function atBreakaway(request={realmVersion:1}){const f=strain(realmFixture({request}));f.rec().stage='breakaway';f.rec().allegiance=0;fileBreakawayDecision(f.g,f.rec(),f.far);return f;}
test('the breakaway decision is a realm report with the four choices and an expiry',()=>{
 const{g,far,rec}=atBreakaway(),d=rec().decision;assert.ok(d);assert.equal(d.expiresAt,g.state.time+DECISION_RULES.expirySeconds);
 const row=g.state.realm.reports.find(r=>r.id===d.reportId);assert.equal(row.severity,'decision');assert.equal(row.expiresAt,d.expiresAt);
 assert.deepEqual(row.options.map(o=>o.id),['recognise','tribute','coerce','concede'].map(c=>optionId(far.id,c)));
 assert.equal(answerReportOption(g,'other:1:x'),undefined);
});
test('without the realm the decision is a banner and is answered the same way',()=>{
 const{g,far,rec}=atBreakaway({});assert.equal(g.state.realm,undefined);assert.equal(rec().decision.reportId,0);
 assert.equal(answerReportOption(g,optionId(far.id,'tribute')).ok,true);assert.equal(rec().resolution,'tributary');
});
test('making good hands over exactly the food and wood named, the town has them and forgives most',()=>{
 const{g,far,rec}=atBreakaway(),t=g.tribe(0),food=t.food,wood=t.wood,stone=t.stone,reports=g.state.realm.reports.length,wrongs=far.townBond.wrongs;
 assert.equal(answerHallDecision(g,far.id,'concede').ok,true);
 assert.ok(Math.abs(food-t.food-R.concedeFood)<1e-9);assert.equal(wood-t.wood,R.concedeWood);assert.equal(stone,t.stone);assert.ok(Math.abs(Object.values(far.townHold.food).reduce((a,b)=>a+b,0)-R.concedeFood)<1e-6,'it lies in the town');
 assert.ok(Math.abs(t.food-Object.values(t.foodLots).reduce((a,b)=>a+b,0))<1e-6,'food lots follow');assert.ok(far.townBond.wrongs<wrongs/2);
 assert.equal(rec().stage,'restive');assert.equal(rec().decision,undefined);assert.equal(g.state.realm.reports.length,reports-1,'report dismissed');
});
test('concede is refused without the goods and changes nothing',()=>{
 const{g,far,rec}=atBreakaway(),t=g.tribe(0);t.wood=R.concedeWood-1;const before=JSON.stringify(g.state);
 assert.equal(answerHallDecision(g,far.id,'concede').ok,false);assert.equal(JSON.stringify(g.state),before);assert.equal(rec().stage,'breakaway');
});
test('its own ruler for light dues: costs nothing, the hall governs itself',()=>{
 const{g,far,rec}=atBreakaway(),before=totals(g,[0]);
 assert.equal(answerHallDecision(g,far.id,'tribute').ok,true);assert.deepEqual(totals(g,[0]),before);
 assert.equal(rec().stage,'autonomous');assert.equal(rec().resolution,'tributary');
});
test('coerce needs coerceFighters ready fighters, costs no goods, and resolves by the seeded contest after conflictSeconds',()=>{
 const{g,far,rec,capPeople}=atBreakaway(),before=totals(g,[0]);
 assert.equal(answerHallDecision(g,far.id,'coerce').ok,false,'no fighters');
 for(const u of capPeople.slice(0,R.coerceFighters))u.militia=true;
 const t0=g.state.time;assert.equal(answerHallDecision(g,far.id,'coerce').ok,true);assert.deepEqual(totals(g,[0]),before);
 assert.equal(rec().conflictUntil,t0+R.conflictSeconds);assert.equal(rec().coercedAt,t0);assert.equal(g.state.rulers.weary['0'],10);
 assert.equal(answerHallDecision(g,far.id,'recognise').ok,false,'contest under way');
 g.state.time=t0+R.conflictSeconds-1;reviewHall(g,rec());assert.ok(rec().conflictUntil!==undefined,'not yet');
 g.state.time=t0+R.conflictSeconds;const n=g.state.tribes.length,out=reviewHall(g,rec());
 if(out.left){assert.equal(g.tribe(n).hostile,true,'failure makes it hostile');}
 else{assert.equal(rec().stage,'loyal');assert.equal(rec().conflictUntil,undefined);}
});
test('recognise costs nothing beyond the executor share: goods are conserved across both societies',()=>{
 const{g,far}=atBreakaway(),before=totals(g,[0]),n=g.state.tribes.length;
 const r=answerHallDecision(g,far.id,'recognise');assert.equal(r.ok,true);assert.equal(r.team,n);
 const after=totals(g,[0,n]);for(const k of['food','wood','stone'])assert.ok(Math.abs(after[k]-before[k])<1e-6,k);
});
test('choices that do not fit the stage are refused',()=>{
 const{g,far,rec}=realmFixture();assert.equal(rec().stage,'loyal');
 for(const c of['concede','tribute','coerce','recognise'])assert.equal(answerHallDecision(g,far.id,c).ok,false,c);
 assert.equal(answerHallDecision(g,far.id,'regrant').ok,true);assert.equal(rec().charter,'town');
});
test('a town that holds back can be answered: food really carried, lighter dues, its own leader, or a friendly farewell; silence is remembered',()=>{
 const ask=()=>{const f=strain(realmFixture({capResidents:8,levy:2,request:{realmVersion:1}}),{wrongs:.4,out:0});f.rec().stage='autonomous';f.g.tribe(0).food=4000;f.g.tribe(0).foodLots={provisions:4000};for(const u of f.capPeople)u.order='idle';return f;};
 {const{g,far,capPeople}=ask(),before=g.tribe(0).food,r=answerHallDecision(g,far.id,'food');assert.equal(r.ok,true,r.reason);const u=capPeople.find(u=>u.townRun);assert.equal(u.townRun.to,far.id);assert.ok(u.carry>0&&Math.abs(before-g.tribe(0).food-u.carry)<1e-6);assert.ok(far.townBond.wrongs<.4);}
 {const{g,far,rec}=ask();assert.equal(answerHallDecision(g,far.id,'dues').ok,true);assert.equal(rec().levy,1);}
 {const{g,far,rec}=ask();assert.equal(answerHallDecision(g,far.id,'regrant').ok,true);assert.equal(rec().charter,'town');assert.equal(far.townFree,true);}
 {const{g,far,capPeople}=ask();assert.equal(answerHallDecision(g,far.id,'guards').ok,false,'no fighters');for(const u of capPeople.slice(0,4))u.militia=true;assert.equal(answerHallDecision(g,far.id,'guards').ok,true);assert.ok(capPeople.some(u=>u.homeHall===far.id&&u.order==='move'));}
 {const{g,far}=ask(),n=g.state.tribes.length;const r=answerHallDecision(g,far.id,'recognise');assert.equal(r.ok,true,r.reason);assert.equal(g.tribe(n).mother.team,0);assert.equal(g.tribe(n).mother.how,'recognised');assert.equal(g.isFoe(0,n),false);}
 {const{g,far,rec}=ask();rec().askedAt=g.state.time-500;const w=far.townBond.wrongs;reviewHall(g,rec());assert.ok(far.townBond.wrongs>w,'nobody answered');assert.equal(far.townBond.wrong,'unheard');}
});
