// P6 realm core (claude/DESIGN-discovery-and-empire-abstraction.md section 4): stewards, standing orders, reports.
// Inert when state.realm is absent; a standing order acts through the ordinary repair path; a steward acts on its policy;
// reports rank by severity and merge; the player's people are never taken; save round trip.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {tickRealm,fileReport,rankedReports,addStandingOrder,tickOrders,setOrderEnabled,ensurePolicy,setPolicyStance,setPolicyPaused,appointSteward,stewardFor,reviewPolicy,realmView,defaultPolicy} from '../src/game/realm/index.ts';

const fresh=(request)=>{const g=new Game();g.reset(4242,10,request);g.enterIsland();return g;};
const roundTrip=g=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
function hallOf(g){
 let hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0);if(hall)return hall;
 // fixture: found a finished hall beside the leader (as governance-rules.test.mjs does)
 const lead=g.state.units.find(u=>u.team===0),spot=g.findOpenSpot(lead.x,lead.z,'townhall',0);assert.ok(g.placeBuilding('townhall',spot.x,spot.z,0));
 hall=g.state.buildings.find(b=>b.type==='townhall'&&b.team===0);hall.build=1;hall.hp=hall.maxHp;assert.ok(g.finished(hall));
 for(const u of g.state.units)if(u.team===0&&u.type!=='leader')u.ageT=Math.max(u.ageT,30*1800);
 return hall;
}
const stock=g=>{const t=g.tribe(0);t.wood=Math.max(t.wood||0,200);t.stone=Math.max(t.stone||0,200);};
function freeWorkers(g){for(const u of g.state.units)if(u.team===0&&u.type==='worker'){u.selected=false;u.jobLock=false;if(u.order==='hold')u.order='idle';}}
const damage=(g,b)=>{b.hp=Math.floor(b.maxHp*.4);};

test('inert when state.realm is absent',()=>{
 const g=fresh();assert.equal(g.state.realm,undefined);
 assert.ok(registeredExtensions().ticks.includes('realm:tick'));
 const hall=hallOf(g);if(hall)damage(g,hall);
 const before=JSON.stringify(g.state.buildings);
 tickRealm(g);assert.equal(tickOrders(g,true),0);
 assert.equal(g.state.realm,undefined);assert.equal(JSON.stringify(g.state.buildings),before);
 assert.equal(realmView(g),null);
 assert.equal(fileReport(g,{scope:{kind:'realm'},severity:'alarm',cause:'x',text:'x',jump:{x:0,z:0}}),undefined);
 assert.ok(!('realm' in JSON.parse(JSON.stringify(encodeGame(g))).state));
});

test('reports rank by severity, merge by cause and cap at 256',()=>{
 const g=fresh({realmVersion:1}),scope={kind:'realm'},jump={x:0,z:0};
 fileReport(g,{scope,severity:'info',cause:'a',text:'info',jump});
 fileReport(g,{scope,severity:'alarm',cause:'b',text:'alarm',jump});
 fileReport(g,{scope,severity:'notice',cause:'c',text:'notice',jump});
 fileReport(g,{scope,severity:'decision',cause:'d',text:'decision',jump});
 assert.deepEqual(rankedReports(g.state.realm).map(r=>r.severity),['alarm','decision','notice','info']);
 fileReport(g,{scope,severity:'decision',cause:'a',text:'info grew',jump});
 assert.equal(g.state.realm.reports.length,4,'same cause merged');
 const a=g.state.realm.reports.find(r=>r.cause==='a');assert.equal(a.severity,'decision');assert.equal(a.text,'info grew');
 for(let i=0;i<300;i++)fileReport(g,{scope,severity:'info',cause:'n'+i,text:'x',jump:{x:1e9,z:-1e9}});
 assert.equal(g.state.realm.reports.length,256);
 assert.ok(g.state.realm.reports.some(r=>r.severity==='alarm'),'interrupting rows survive the ring');
 const half=(g.state.worldOptions?.size||1040)/2;for(const r of g.state.realm.reports)assert.ok(Math.abs(r.jump.x)<half&&Math.abs(r.jump.z)<half);
});

test('a standing order acts through the ordinary repair path; cooldown and disable hold',()=>{
 const g=fresh({realmVersion:1}),hall=hallOf(g);assert.ok(hall,'fixture has a hall');
 stock(g);freeWorkers(g);damage(g,hall);
 const o=addStandingOrder(g,{kind:'village',hallId:hall.id},{k:'buildingDamaged'},{k:'build',type:'townhall',max:1},120);
 assert.equal(typeof o,'object');
 const wood=g.tribe(0).wood;
 assert.equal(tickOrders(g,true),1);
 assert.ok(hall.repair,'paid repair queued');assert.ok(hall.repair.actorId!==null,'a free adult was sent');
 assert.ok(g.tribe(0).wood<wood,'materials paid from stores');
 const rep=g.state.realm.reports.find(r=>r.orderId===o.id);assert.ok(rep);assert.equal(rep.severity,'info');
 assert.equal(o.fired,1);
 // condition no longer holds (repair queued) and cooldown: no refire
 assert.equal(tickOrders(g,true),0);
 const alert=addStandingOrder(g,{kind:'realm'},{k:'stockBelow',good:'wood',amount:1e9},{k:'alert',severity:'notice'},60);
 assert.equal(tickOrders(g,true),1);assert.equal(tickOrders(g,true),0,'cooldown');
 g.state.time+=61;assert.equal(tickOrders(g,true),1);
 setOrderEnabled(g,alert.id,false);g.state.time+=61;assert.equal(tickOrders(g,true),0,'disabled never fires');
});

test('a steward (named governor) acts on its policy; band council delegates nothing; paused issues nothing',()=>{
 const g=fresh({realmVersion:1}),hall=hallOf(g);stock(g);freeWorkers(g);damage(g,hall);
 const scope={kind:'village',hallId:hall.id};const p=ensurePolicy(g.state.realm,scope);
 assert.equal(stewardFor(g,p),null,'band council: no steward');
 const r0=reviewPolicy(g,p);assert.equal(r0.intents.length,0);assert.equal(hall.repair,undefined);
 assert.equal(appointSteward(g,scope,g.state.units.find(u=>u.team===0&&u.type==='worker').id).ok,false,'band council appoints none');
 const gov=g.state.units.filter(u=>u.team===0&&u.type==='worker'&&u.hp>0).sort((a,b)=>b.ageT-a.ageT)[0];
 g.state.governance={'0':{gov:'chiefdom',since:0,changed:-1e9,policies:[],governors:{[hall.id]:gov.id}}};
 const st=stewardFor(g,p);assert.ok(st,'the hall governor is the steward');assert.equal(st.unitId,gov.id);assert.equal(st.via,'governor');
 assert.ok(st.competence>0&&st.competence<=1);
 setPolicyPaused(g,scope,true);const rp=reviewPolicy(g,p);assert.equal(rp.intents.length,0,'paused');
 setPolicyPaused(g,scope,false);setPolicyStance(g,scope,'fortify');
 p.spendCap={wood:1000,stone:1000};
 // retry a few review times so a seeded "overlooked" draw cannot fail the test
 let out;for(let i=0;i<6&&!hall.repair;i++){out=reviewPolicy(g,p);g.state.time+=1;}
 assert.ok(hall.repair,'steward queued the repair');assert.ok(out.intents.some(x=>x.command==='repair'));
 assert.ok(g.state.realm.reports.some(r=>r.severity==='info'&&r.text.includes('saw to it')));
 assert.ok(p.spent&&(p.spent.res.wood||0)+(p.spent.res.stone||0)>0,'spending recorded against the cap');
 assert.ok(p.nextReviewAt>g.state.time-10);
});

test('player wins: selected or locked people are never taken; spend cap refuses with a decision',()=>{
 const g=fresh({realmVersion:1}),hall=hallOf(g);stock(g);damage(g,hall);
 for(const u of g.state.units)if(u.team===0)u.selected=true;
 const o=addStandingOrder(g,{kind:'village',hallId:hall.id},{k:'buildingDamaged'},{k:'build',type:'townhall',max:1},30);
 tickOrders(g,true);assert.equal(hall.repair,undefined,'no one free to take');
 assert.ok(g.state.realm.reports.some(r=>r.orderId===o.id&&r.severity==='notice'));
 freeWorkers(g);for(const u of g.state.units)if(u.team===0)u.selected=false;
 const p=ensurePolicy(g.state.realm,{kind:'village',hallId:hall.id});p.spendCap={wood:0,stone:0};
 g.state.time+=31;tickOrders(g,true);assert.equal(hall.repair,undefined,'over the spend cap');
});

test('save round trip keeps policies, stewards, orders and reports',()=>{
 const g=fresh({realmVersion:1}),hall=hallOf(g);
 const p=ensurePolicy(g.state.realm,{kind:'village',hallId:hall.id});p.stewardId=g.state.units.find(u=>u.team===0).id;p.spent={season:0,res:{wood:3}};p.nextReviewAt=12;
 g.state.realm.policies.push(defaultPolicy({kind:'realm'},'grow'));
 addStandingOrder(g,{kind:'realm'},{k:'all',of:[{k:'season',is:3},{k:'foodSeasonsBelow',n:2}]},{k:'alert',severity:'decision'},90);
 fileReport(g,{scope:{kind:'realm'},severity:'alarm',cause:'t',text:'Raiders near the hall.',jump:{x:hall.x,z:hall.z}});
 const before=JSON.parse(JSON.stringify(encodeGame(g))).state.realm,back=roundTrip(g);
 assert.deepEqual(back.state.realm,before);
 const again=roundTrip(back);assert.deepEqual(again.state.realm,before);
 // malformed extras are repaired, never fatal
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));raw.state.realm.policies[0].stewardId='x';raw.state.realm.policies[0].spent=5;
 const fixed=decodeGame(raw);assert.equal(fixed.state.realm.policies[0].stewardId,undefined);assert.equal(fixed.state.realm.policies[0].spent,undefined);
});
