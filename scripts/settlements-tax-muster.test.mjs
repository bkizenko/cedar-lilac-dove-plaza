import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {hallOrders} from '../src/game/settlements/hallOrders.ts';
import {tickJourneys} from '../src/game/settlements/levy.ts';
import {keepBond} from '../src/game/settlements/bonds.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
const cmd=(g,hall,kind,fields)=>applyEngineCommand(g,{hall,kind,...fields});

test('charter and payload checks, real local tax gathering, physical delivery and return',()=>{
 const {g,far,cap,rec}=realmFixture({charter:'town'});
 const tax=(rate,good='stone')=>cmd(g,far.id,'town-tax',{rate,good});
 g.state.time=300;
 assert.equal(tax(2).accepted,false);
 assert.equal(tax(-1).accepted,false);
 assert.equal(tax(1,'food').accepted,false);
 assert.equal(cmd(g,cap.id,'town-tax',{rate:1,good:'wood'}).accepted,false);
 const amount=50,start=g.tribe(0).stone;
 const node={id:g.id(),kind:'stone',x:far.x+10,z:far.z+8,y:4,scale:1,rich:1,regenT:0,maxAmt:amount,amount};
 g.state.stones.push(node);g.vision.fill(2);
 assert.equal(rec().levy,0);
 const r=tax(1);assert.ok(r.accepted,r.reason);
 const j=g.state.settlements.journeys?.[0];assert.ok(j,r.reason);
 const u=g.state.units.find(p=>p.id===j.unitId);assert.equal(u.homeHall,far.id);
 assert.equal(u.node,node);assert.equal(u.carry,0);assert.equal(g.tribe(0).stone,start);
 assert.ok(tax(1).accepted);assert.equal(g.state.settlements.journeys.length,1);
 const copy=decodeGame(encodeGame(g));
 assert.equal(copy.state.settlements.halls[0].taxGood,'stone');
 assert.equal(copy.state.settlements.journeys[0].nodeId,node.id);
 let loaded=false,delivered=false;
 for(let i=0;i<2400;i++){
   g.state.time+=.2;g.navBudget=30;g.workerAI(u,.2);tickJourneys(g);
   if(u.order==='move'&&u.carry>0)loaded=true;
   if(g.tribe(0).stone>start){delivered=true;break;}
 }
 assert.ok(loaded&&delivered,u.workReason);
 assert.equal(g.tribe(0).stone-start,amount-node.amount);
 assert.ok(Math.hypot(u.x-cap.x,u.z-cap.z)<30);
 assert.equal(u.order,'move');assert.ok(Math.hypot(u.tx-far.x,u.tz-far.z)<20);
 g.state.time+=2;tickJourneys(g);assert.equal(g.state.settlements.journeys,undefined);
});

test('actual fighters walk to the capital, leave a home contingent, and distant military service costs more allegiance',()=>{
 const {g,far,cap,farPeople,rec}=realmFixture();
 Object.assign(g.tribe(0),{spears:2,blades:0,bows:0,items:{}});
 farPeople[0].jobLock=true;farPeople[1].maturesAt=900;farPeople[2].stationOnArrival=true;
 g.state.time=80;
 const ids=g.state.units.map(p=>p.id),before=hallOrders(g,far.id);
 assert.equal(before.troops.length,2);
 assert.equal(cmd(g,far.id,'town-troops',{count:3}).accepted,false);
 assert.equal(g.tribe(0).spears,2);
 assert.equal(cmd(g,far.id,'town-troops',{count:2}).accepted,true);
 assert.equal(g.tribe(0).spears,0);
 const called=farPeople.filter(p=>p.militia);assert.equal(called.length,2);
 assert.ok(called.every(p=>p.homeHall===far.id&&p.order==='move'&&p.x>200&&p.tx< -200));
 assert.ok(farPeople.slice(0,3).every(p=>!p.militia));
 assert.deepEqual(g.state.units.map(p=>p.id),ids);
 assert.equal(cmd(g,far.id,'town-troops',{count:1}).accepted,false);
 // it is remembered as men called away, more for a far town than a near one, and fades with the years
 const wrong=far.townBond.wrongs;assert.equal(far.townBond.wrong,'men');assert.ok(wrong>.02);
 {const n=realmFixture();n.far.x=-160;n.g.rebuildWalk();for(const [i,u] of n.farPeople.entries()){u.x=-163+i*2;u.z=8;}Object.assign(n.g.tribe(0),{spears:2,blades:0,bows:0,items:{}});n.g.state.time=80;assert.equal(cmd(n.g,n.far.id,'town-troops',{count:2}).accepted,true);assert.ok(n.far.townBond.wrongs<wrong);}
 {const t=g.state.time;g.state.time+=3*1800;keepBond(g,far,cap);assert.ok(far.townBond.wrongs<wrong*.6);g.state.time=t;far.townBond.at=t;far.townBond.wrongs=wrong;}
 const copy=decodeGame(encodeGame(g));assert.equal(copy.state.settlements.halls[0].musterCount,2);
 for(let i=0;i<1300&&called.some(p=>p.order==='move');i++){g.state.time+=.2;g.navBudget=30;for(const p of called)g.combatAI(p,.2);}
 assert.ok(called.every(p=>p.order==='hold'&&Math.hypot(p.x-cap.x,p.z-cap.z)<20));
});

test('autonomy, refusal, recovery and aid are enforced in the authoritative command',()=>{
 const {g,far,rec}=realmFixture();const troops=()=>cmd(g,far.id,'town-troops',{count:1});
 assert.equal(isEngineDispatchCommand({kind:'town-troops',hall:far.id,count:1.5}),false);
 Object.assign(g.tribe(0),{spears:1,bows:0,blades:0});
 Object.assign(g.tribe(0),{age:0,items:{steelBlade:1}});
 assert.equal(hallOrders(g,far.id).troops.length,1);
 assert.equal(cmd(g,far.id,'town-troops',{count:2}).accepted,false);
 assert.equal(g.tribe(0).spears,1);
 rec().stage='restive';assert.equal(troops().accepted,false);assert.equal(g.tribe(0).spears,1);
 rec().stage='autonomous';assert.equal(troops().accepted,false);
 assert.equal(cmd(g,far.id,'town-tax',{rate:1,good:'wood'}).accepted,false);
 const wood=g.tribe(0).wood;assert.equal(cmd(g,far.id,'town-aid',{}).accepted,true);
 assert.equal(g.tribe(0).wood,wood-12);assert.equal(cmd(g,far.id,'town-aid',{}).accepted,false);
 delete g.state.settlements;assert.equal(troops().accepted,false);assert.equal(hallOrders(g,far.id),null);
});

test('empire-wide call uses the same local readiness and never rehomes fighters',()=>{
 const {g,far,farPeople}=realmFixture();
 Object.assign(g.tribe(0),{spears:2,blades:0,bows:0,items:{}});
 g.state.time=80;
 assert.ok(isEngineDispatchCommand({kind:'empire-muster'}));
 const r=applyEngineCommand(g,{kind:'empire-muster'});
 assert.ok(r.accepted,r.reason);
 const called=farPeople.filter(p=>p.militia);
 assert.equal(called.length,2);
 assert.ok(called.every(p=>p.homeHall===far.id&&p.order==='move'));
 assert.equal(applyEngineCommand(g,{kind:'empire-muster'}).accepted,false);
});
