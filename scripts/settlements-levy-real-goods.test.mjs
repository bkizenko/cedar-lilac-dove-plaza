// S2: the levy moves goods by a real carrier; nothing is minted. Restive sends one step lighter, autonomous none. Aid walks the other way.
import test from 'node:test';import assert from 'node:assert/strict';
import {dispatchLevy,sendAid,tickJourneys,LEVY_RULES} from '../src/game/settlements/levy.ts';
import {realmFixture,totals} from './settlements-runtime-fixture.mjs';

function setup(levy=2){const f=realmFixture({levy});const carrier=f.farPeople[0];carrier.order='idle';f.rec().levyAt=-1e6;return{...f,carrier};}
function walkUntilDelivered(g,u,maxSteps=4000){
 for(let i=0;i<maxSteps&&g.state.settlements.journeys?.length;i++){
  if(u.order==='move'){const cap=g.state.buildings.find(b=>b.id===g.state.settlements.journeys[0].to);u.x=cap.x+12;u.z=cap.z+4;g.invalidateRoute(u);} // skip the long walk
  const wood=g.tribe(0).wood,carry=u.carry;g.step(0.1);
  if(carry>0&&u.carry===0)return{wood,after:g.tribe(0).wood,carry};
 }
 return null;
}
test('a levy is taken from the store by a real resident at the hall and returned to the store at the capital',()=>{
 const{g,far,cap,rec,carrier}=setup(),before=totals(g,[0]);
 const r=dispatchLevy(g,rec(),far,cap);assert.equal(r.ok,true,r.reason);const j=r.journey;
 assert.equal(j.unitId,carrier.id);assert.equal(j.kind,'levy');assert.equal(j.to,cap.id);assert.ok(j.amount>0&&j.amount<=LEVY_RULES.amount[2]);
 assert.equal(carrier.carry,j.amount);assert.equal(carrier.carryType,j.good);assert.equal(carrier.order,'move');
 assert.deepEqual(totals(g,[0]),before,'nothing minted or lost at pickup');
 assert.equal(dispatchLevy(g,rec(),far,cap).ok,false,'not due again');
 const dep=walkUntilDelivered(g,carrier);assert.ok(dep,'the carrier deposited');
 assert.ok(Math.abs(dep.after-dep.wood-(j.good==='wood'?dep.carry:0))<=1,'the store received the load');
 g.state.time+=2;tickJourneys(g);assert.equal(g.state.settlements.journeys,undefined,'journey closed');
});
test('a carrier who dies loses the load with them: the total falls by exactly the load',()=>{
 const{g,far,cap,rec,carrier}=setup(),before=totals(g,[0]);
 const j=dispatchLevy(g,rec(),far,cap).journey;carrier.hp=0;g.state.time+=2;
 const ended=tickJourneys(g);assert.equal(ended[0].outcome,'lost');
 const after=totals(g,[0]);assert.equal(before[j.good]-after[j.good],j.amount);
});
test('restive sends one step lighter, autonomous sends none, no free resident sends none',()=>{
 let f=setup(3);f.rec().stage='restive';let r=dispatchLevy(f.g,f.rec(),f.far,f.cap);assert.equal(r.ok,true);assert.ok(r.journey.amount<=LEVY_RULES.amount[2]);
 f=setup(3);f.rec().stage='autonomous';const w=f.g.tribe(0).wood;r=dispatchLevy(f.g,f.rec(),f.far,f.cap);assert.equal(r.ok,false);assert.equal(f.g.tribe(0).wood,w);
 f=setup(2);f.carrier.order='hold';r=dispatchLevy(f.g,f.rec(),f.far,f.cap);assert.equal(r.ok,false);assert.match(r.reason,/No free resident/);
});
test('aid: a capital resident carries goods to the hall; delivery feeds the Aid term',()=>{
 const{g,far,rec,capPeople}=setup();capPeople[0].order='idle';const before=totals(g,[0]);
 const r=sendAid(g,far.id,'stone',5);assert.equal(r.ok,true,r.reason);assert.equal(r.journey.kind,'aid');assert.deepEqual(totals(g,[0]),before);
 const u=capPeople[0];assert.equal(u.carry,Math.min(5,u.carry));
 const dep=walkUntilDelivered(g,u);assert.ok(dep);g.state.time+=2;tickJourneys(g);
 assert.ok(rec().aidAt!==undefined&&rec().aidGoods>0,'aid recorded at the hall');
});
