// AUTO1 realm autopilot: with Auto work on in a realm game every finished player hall gets a policy and the default village orders once;
// off with Auto work off or without state.realm; a deleted order is not put back; save round trip; default games unchanged.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {tickAutopilot,provisionHall,policyFor,removeStandingOrder,tickRealm,tickOrders} from '../src/game/realm/index.ts';

const fresh=(request)=>{const g=new Game();g.reset(4242,10,request);g.enterIsland();return g;};
const roundTrip=g=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
function addHall(g,dx=0){
 const lead=g.state.units.find(u=>u.team===0),spot=g.findOpenSpot(lead.x+dx,lead.z,'townhall',0);assert.ok(g.placeBuilding('townhall',spot.x,spot.z,0));
 const hall=g.state.buildings.filter(b=>b.type==='townhall'&&b.team===0).pop();hall.build=1;hall.hp=hall.maxHp;assert.ok(g.finished(hall));return hall;
}
const villageOrders=(g,hall)=>g.state.realm.orders.filter(o=>o.scope.kind==='village'&&o.scope.hallId===hall.id);

test('off without Auto work, and without realm records',()=>{
 const g=fresh({realmVersion:1});g.state.autoWorkEnabled=false;const hall=addHall(g);
 assert.equal(tickAutopilot(g,true),0);assert.equal(g.state.realm.orders.length,0);assert.equal(g.state.realm.provisioned,undefined);
 const h=fresh();h.state.autoWorkEnabled=true;addHall(h);tickRealm(h);assert.equal(h.state.realm,undefined);
 assert.ok(hall);
});

test('every finished hall is provisioned once with a policy and three orders',()=>{
 const g=fresh({realmVersion:1});g.state.autoWorkEnabled=true;const a=addHall(g);
 assert.equal(tickAutopilot(g,true),1);
 assert.ok(policyFor(g.state.realm,{kind:'village',hallId:a.id}));
 assert.deepEqual(villageOrders(g,a).map(o=>o.then.k).sort(),['alert','build','setFocus']);
 assert.equal(tickAutopilot(g,true),0,'once only');assert.equal(villageOrders(g,a).length,3);
 // an unfinished hall waits; a second hall (another society-sized village of the same player) is provisioned too
 const lead=g.state.units.find(u=>u.team===0),b=g.makeBld('townhall',lead.x+120,lead.z,0);b.build=.5;g.state.buildings.push(b);assert.ok(!g.finished(b));assert.equal(tickAutopilot(g,true),0);
 b.build=1;b.hp=b.maxHp;assert.equal(tickAutopilot(g,true),1);assert.equal(villageOrders(g,b).length,3);
 // the player deletes one: it stays deleted
 removeStandingOrder(g,villageOrders(g,a)[0].id);assert.equal(tickAutopilot(g,true),0);assert.equal(villageOrders(g,a).length,2);
 // provisioning never duplicates what the player already set
 const n=g.state.realm.orders.length;provisionHall(g,b.id);assert.equal(g.state.realm.orders.length,n);
});

test('a provisioned hall repairs itself through the ordinary path, and the record survives a save',()=>{
 const g=fresh({realmVersion:1});g.state.autoWorkEnabled=true;const hall=addHall(g);tickAutopilot(g,true);
 for(const u of g.state.units)if(u.team===0&&u.type!=='leader')u.ageT=Math.max(u.ageT,30*1800);
 const t=g.tribe(0);t.wood=Math.max(t.wood||0,200);t.stone=Math.max(t.stone||0,200);
 for(const u of g.state.units)if(u.team===0&&u.type==='worker'){u.selected=false;u.jobLock=false;if(u.order==='hold')u.order='idle';}
 hall.hp=Math.floor(hall.maxHp*.4);
 assert.ok(tickOrders(g,true)>=1);assert.ok(hall.repair,'repair queued by the default order');
 const l=roundTrip(g);assert.deepEqual(l.state.realm.provisioned,g.state.realm.provisioned);assert.equal(l.state.realm.orders.length,g.state.realm.orders.length);
 assert.equal(tickAutopilot(l,true),0,'not re-provisioned after load');
});
