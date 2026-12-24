import test from 'node:test';
import assert from 'node:assert/strict';
import {provisionHall,tickAutopilot,AUTOPILOT_RULES} from '../src/game/realm/autopilot.ts';
import {removeStandingOrder,addStandingOrder,ORDER_PRESETS} from '../src/game/realm/orders.ts';
import {defaultPolicy} from '../src/game/realm/policy.ts';
import {REALM_RULES,emptyRealmState,sanitizeRealmState} from '../src/game/realm/schema.ts';

function fixture(count=1){
 const realm=emptyRealmState();
 const buildings=Array.from({length:count},(_,i)=>({type:'townhall',team:0,hp:1,id:i+1}));
 const g={state:{time:0,realm,buildings,autoWorkEnabled:true},finished:()=>true};
 return {g,realm};
}
const village=hallId=>({kind:'village',hallId});
const orders=(realm,hallId)=>realm.orders.filter(o=>o.scope.hallId===hallId);

test('hall 86 waits for the full set, survives reload, and does not refill deleted defaults',()=>{
 const {g,realm}=fixture(87);
 assert.equal(tickAutopilot(g),85);
 assert.equal(realm.orders.length,255);
 assert.equal(realm.policies.length,85);
 assert.equal(realm.provisioned.length,85);
 assert.equal(orders(realm,86).length,0);
 const id=realm.nextId;
 removeStandingOrder(g,orders(realm,1)[0].id);
 assert.equal(tickAutopilot(g,true),0,'only two free slots');
 assert.equal(realm.nextId,id);
 assert.equal(provisionHall(g,1),0,'direct calls respect manual removal');
 g.state=JSON.parse(JSON.stringify(g.state));
 sanitizeRealmState(g.state);
 const saved=g.state.realm;
 removeStandingOrder(g,orders(saved,2)[0].id);
 g.state.time+=AUTOPILOT_RULES.checkSeconds;
 assert.equal(tickAutopilot(g),1);
 assert.deepEqual(orders(saved,86).map(o=>o.then.k),['alert','setFocus','build']);
 assert.equal(saved.orders.length,REALM_RULES.maxOrders);
 assert.equal(saved.provisioned.includes(87),false);
 assert.equal(orders(saved,1).length,2);
 assert.equal(orders(saved,2).length,2);
 assert.equal(tickAutopilot(g,true),0);
});
test('user-authored disabled orders count toward the missing set, even at full capacity',()=>{
 const {g,realm}=fixture();
 for(const p of ORDER_PRESETS.slice(0,3)){
  const o=addStandingOrder(g,village(1),p.when,p.then,777);
  o.enabled=false;
 }
 const other=ORDER_PRESETS[3];
 while(realm.orders.length<REALM_RULES.maxOrders)addStandingOrder(g,{kind:'realm'},other.when,other.then);
 const snapshot=JSON.stringify(realm.orders);
 assert.equal(tickAutopilot(g),1);
 assert.equal(JSON.stringify(realm.orders),snapshot);
 assert.deepEqual(realm.provisioned,[1]);
});
test('policy capacity blocks a new hall cleanly and never evicts prior completion records',()=>{
 const {g,realm}=fixture(257);
 realm.policies=Array.from({length:REALM_RULES.maxPolicies},(_,i)=>defaultPolicy(village(i+1)));
 assert.equal(provisionHall(g,257),0);
 assert.equal(realm.provisioned,undefined);
 assert.equal(realm.orders.length,0);
 realm.provisioned=realm.policies.map(p=>p.scope.hallId);
 realm.policies.pop();
 assert.equal(provisionHall(g,257),0);
 assert.equal(realm.provisioned[0],1);
 assert.equal(realm.orders.length,0);
});
