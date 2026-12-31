import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame,openGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';import {ARMING_CALL_RULES,armingCallStatus,nearStores,tickArmingCall,weaponStockReport,weaponStockText} from '../src/game/armingCall.ts';
import {defenceThreat,tickAutoDefence} from '../src/game/autoDefence.ts';
import {lootRuins,tickRuins} from '../src/game/ruinsWorld.ts';
import {buildingStore} from '../src/game/buildingStores.ts';
function fixture(){const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.units=[];g.state.buildings=[g.makeBld('hut',0,40,0)];for(const k of ['trees','stones','copper','iron','forage','fish','wildlife'])g.state[k]=[];g.state.autoWorkEnabled=false;g.state.conflict='quiet';g.state.visitorTimer=900;g.state.weather='clear';g.state.weatherT=10000;Object.assign(g.tribe(0),{spears:2,bows:1,blades:0});g.rebuildWalk();g.vision.fill(2);return g;}
function resident(g,x,z=30){const u=g.spawnUnit('worker',x,z,0);u.y=4;u.order='hold';u.jobLock=true;return u;}
function drive(g,seconds,until=()=>false){const end=g.state.time+seconds;let n=0;while(g.state.time<end&&!until()&&n++<20000){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);}
test('one press arms those at the stores and sends the rest, who arm themselves on arrival',()=>{
 const g=fixture(),near=resident(g,4,30),far=[resident(g,60,30),resident(g,-60,30)];
 assert.equal(g.callToArms(),1,'only one person stands at the stores');assert.ok(near.militia);
 assert.equal(armingCallStatus(g).waiting,2);assert.ok(far.every(u=>u.workReason==='Walking to the stores to take up arms'));
 drive(g,60,()=>far.every(u=>u.militia));
 assert.ok(far.every(u=>u.militia),'walkers arm on arrival without a second press');
 assert.equal(g.tribe(0).spears+g.tribe(0).bows+g.tribe(0).blades,0,'stock moved to people exactly once');
 assert.equal(armingCallStatus(g).waiting,0);
});
test('pending call survives save and load, and stock is never created',()=>{
 const g=fixture();Object.assign(g.tribe(0),{spears:1,bows:0});const far=resident(g,70,30);g.callToArms();assert.equal(armingCallStatus(g).waiting,1);
 const r=decodeGame(encodeGame(g));r.world.heights.fill(4);r.world.rivers=[];r.world.features=[];for(const u of r.state.units)u.y=4;for(const b of r.state.buildings)b.y=4;r.rebuildWalk();assert.equal(armingCallStatus(r).waiting,1);
 drive(r,80,()=>r.state.units.find(u=>u.id===far.id).militia);assert.ok(r.state.units.find(u=>u.id===far.id).militia);assert.equal(r.tribe(0).spears,0);
});
function continueMuster(g,open=decodeGame){
 const save=encodeGame(g);validateGameSnapshotForWrite(save);
 const r=open(save);
 r.world.heights.fill(4);r.world.rivers=[];r.world.features=[];r.dayPhase=()=>.5;r.rebuildWalk();
 return r;
}
test('reissuing Arm before the expired walk is reviewed lets the original resident deliver food',()=>{
 const g=fixture(),original=resident(g,60),replacement=resident(g,-53);
 g.dayPhase=()=>.5;g.state.raidT=g.state.birthT=g.state.calamityT=1e9;
 const hall=g.makeBld('townhall',0,30,0);g.state.buildings.push(hall);
 original.homeHall=replacement.homeHall=hall.id;
 Object.assign(g.tribe(0),{spears:1,bows:0,food:4000,foodLots:{provisions:4000}});
 if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=100;
 g.state.forage=[{id:g.id(),kind:'forage',x:36,z:33,y:4,amount:80,maxAmt:80,regenT:0,scale:1,rich:1}];
 g.rebuildWalk();g.clearSelect();g.selectEntity(original);g.assignJob('food');
 assert.equal(g.callToArms(),0);assert.equal(original.called?.foodRole,true);
 g.state.time=g.state.armingCall.until+.1;
 g.clearSelect();g.selectEntity(replacement);assert.equal(g.callToArms(),0);
 assert.deepEqual(g.state.armingCall.ids,[replacement.id]);
 assert.deepEqual([original.order,original.stationOnArrival,original.called,original.job,original.jobLock,original.foodRole],
  ['idle',undefined,undefined,'food',true,true],'the expired walker must be released before the new call replaces it');
 const r=continueMuster(g),worker=r.state.units.find(u=>u.id===original.id),other=r.state.units.find(u=>u.id===replacement.id);
 const receipt=()=>r.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===worker.id&&e.resource==='food');
 const hasSpear=()=>other.militia||other.reserve?.type==='spearman';
 drive(r,150,()=>receipt()&&hasSpear());
 assert.ok(receipt());assert.equal(receipt().storeId,hall.id);
 assert.equal(worker.foodRole,true);assert.equal(worker.jobLock,true);assert.equal(worker.militia,false);
 assert.ok(hasSpear());assert.equal(r.tribe(0).spears,0);
 validateGameSnapshotForWrite(encodeGame(r));
 console.log('expired call replaced',JSON.stringify({actor:worker.id,replacement:other.id,hall:hall.id,food:receipt().amount,at:receipt().timeSeconds}));
});
test('Arm leaves the 201st distant resident on Food until an arming slot opens',()=>{
 const g=fixture(),cap=ARMING_CALL_RULES.maximumIds;
 Object.assign(g.tribe(0),{spears:cap+1,bows:0});
 const first=Array.from({length:cap},(_,i)=>resident(g,70+i%20,20+Math.floor(i/20)*2));
 const waiting=resident(g,-60);
 g.clearSelect();g.selectEntity(waiting);g.assignJob('food');g.clearSelect();
 const originalOrder=waiting.order;
 assert.equal(waiting.foodRole,true);
 assert.equal(g.callToArms(),0);assert.equal(armingCallStatus(g).waiting,cap);
 assert.deepEqual(g.state.armingCall.ids,first.map(u=>u.id));
 assert.deepEqual([waiting.order,waiting.stationOnArrival,waiting.called,waiting.jobLock,waiting.foodRole],
  [originalOrder,undefined,undefined,true,true],'an excluded worker must keep the job and order');
 g.selectEntity(waiting);assert.equal(g.callToArms(),0);
 assert.equal(waiting.order,originalOrder);assert.equal(waiting.foodRole,true);
 g.clearSelect();g.selectEntity(first[0]);g.issueMove(first[0].x,first[0].z+5);
 assert.equal(armingCallStatus(g).waiting,cap-1);assert.equal(first[0].called,undefined);
 g.clearSelect();g.selectEntity(waiting);assert.equal(g.callToArms(),0);
 assert.equal(armingCallStatus(g).waiting,cap);assert.equal(waiting.called?.foodRole,true);
 assert.ok(g.state.armingCall.ids.includes(waiting.id));assert.ok(!g.state.armingCall.ids.includes(first[0].id));
 assert.equal(g.tribe(0).spears,cap+1);
 const r=continueMuster(g);
 assert.equal(armingCallStatus(r).waiting,cap);
 assert.equal(r.state.units.find(u=>u.id===waiting.id).called?.foodRole,true);
 assert.equal(r.tribe(0).spears,cap+1);
});
test('an unselected store arrival frees a queue place on the next Arm press',()=>{
 const g=fixture(),cap=ARMING_CALL_RULES.maximumIds;
 Object.assign(g.tribe(0),{spears:cap+1,bows:0});
 const first=Array.from({length:cap},(_,i)=>resident(g,70+i%20,20+Math.floor(i/20)*2));
 const arriving=first[0],waiting=resident(g,-60);
 for(const u of [arriving,waiting]){g.clearSelect();g.selectEntity(u);g.assignJob('food');}
 g.clearSelect();
 assert.equal(g.callToArms(),0);
 assert.equal(armingCallStatus(g).waiting,cap);
 const remaining=first.slice(1),routes=remaining.map(u=>[u.tx,u.tz]);
 // The first worker enters camp frontage between the regular queue reviews.
 arriving.x=4;arriving.z=30;
 assert.equal(nearStores(g,arriving),true);
 g.selectEntity(waiting);g.callToArms();
 assert.equal(arriving.militia,true,'the earlier caller already at the store must collect');
 assert.equal(arriving.called?.foodRole,true);
 assert.equal(waiting.called?.foodRole,true,'the newly selected worker takes the freed place');
 assert.deepEqual(g.state.armingCall.ids,[...remaining.map(u=>u.id),waiting.id]);
 assert.deepEqual(remaining.map(u=>[u.tx,u.tz]),routes);
 assert.equal(g.tribe(0).spears,cap);
 const resumed=continueMuster(g),after=resumed.state.units.find(u=>u.id===arriving.id);
 assert.equal(after.militia,true);assert.equal(after.called?.foodRole,true);
 assert.equal(armingCallStatus(resumed).waiting,cap);
 assert.equal(resumed.tribe(0).spears,cap);
});
test('a repeated Arm leaves a distant Food specialist working when the lone spear already has a walker',()=>{
 const g=fixture(),first=resident(g,60),specialist=resident(g,-43);
 const hall=g.makeBld('townhall',0,30,0);g.state.buildings.push(hall);
 first.homeHall=specialist.homeHall=hall.id;
 g.dayPhase=()=>.5;g.state.raidT=g.state.birthT=g.state.calamityT=1e9;
 Object.assign(g.tribe(0),{spears:1,bows:0,food:4000,foodLots:{provisions:4000}});
 if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=100;
 g.state.forage=[{id:g.id(),kind:'forage',x:-36,z:33,y:4,amount:80,maxAmt:80,regenT:0,scale:1,rich:1}];
 g.rebuildWalk();
 g.selectEntity(first);assert.equal(g.callToArms(),0);
 const route=[first.tx,first.tz,g.state.armingCall.until];
 g.clearSelect();g.selectEntity(specialist);g.assignJob('food');
 const order=specialist.order;
 assert.equal(g.callToArms(),0);
 assert.deepEqual(g.state.armingCall.ids,[first.id],'the same spear must not send a second worker away');
 assert.deepEqual([first.tx,first.tz,g.state.armingCall.until],route);
 assert.deepEqual([specialist.order,specialist.called,specialist.jobLock,specialist.foodRole],[order,undefined,true,true]);
 g.clearSelect();
 const resumed=continueMuster(g),holder=resumed.state.units.find(u=>u.id===first.id);
 const receipt=()=>resumed.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===specialist.id&&e.resource==='food');
 drive(resumed,170,()=>receipt()&&(holder.militia||holder.reserve?.type==='spearman'));
 assert.ok(receipt());assert.equal(receipt().storeId,hall.id);
 assert.ok(holder.militia||holder.reserve?.type==='spearman');assert.equal(resumed.tribe(0).spears,0);
 validateGameSnapshotForWrite(encodeGame(resumed));
 console.log('earmarked spear',JSON.stringify({actor:specialist.id,holder:holder.id,hall:hall.id,food:receipt().amount,at:receipt().timeSeconds}));
});
for(const store of ['camp','hall'])test(`outer callers in a large ${store} muster reach the weapons after Continue`,()=>{
 const g=fixture(),count=store==='camp'?25:73;
 if(store==='hall')g.state.buildings.push(g.makeBld('townhall',0,30,0));
 Object.assign(g.tribe(0),{spears:count,bows:0,food:4000,foodLots:{provisions:4000}});
 if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=100;
 g.dayPhase=()=>.5;g.state.raidT=g.state.birthT=g.state.calamityT=1e9;
 const bearing=(count-1)*2.4;
 for(let i=0;i<count-1;i++){
  const side=bearing+Math.PI+(i%11-5)*.075,range=36+Math.floor(i/11)*3;
  resident(g,Math.cos(side)*range,30+Math.sin(side)*range);
 }
 const outer=resident(g,Math.cos(bearing)*43,30+Math.sin(bearing)*43);
 g.selectEntity(outer);g.assignJob('food');g.clearSelect();g.rebuildWalk();
 assert.equal(g.callToArms(),0);
 assert.equal(armingCallStatus(g).waiting,count);
 const travelRadius=Math.hypot(outer.tx,outer.tz-30);
 const r=continueMuster(g),walker=r.state.units.find(u=>u.id===outer.id);
 drive(r,40,()=>walker.militia);
 const armed=r.state.units.filter(u=>u.team===0&&(u.militia||u.reserve?.type==='spearman')).length;
 console.log('outer muster',JSON.stringify({store,actor:walker.id,travelRadius,arrivalRadius:Math.hypot(walker.x,walker.z-30),
  at:r.state.time,order:walker.order,armed,stock:r.tribe(0).spears}));
 assert.equal(walker.militia,true,'the outer caller must collect without another press');
 assert.equal(walker.called?.foodRole,true);assert.equal(walker.called?.jobLock,true);
 assert.equal(armed+r.tribe(0).spears,count);
 drive(r,40,()=>r.tribe(0).spears===0);
 assert.equal(r.tribe(0).spears,0,'all callers reach pickup');
 assert.equal(r.state.units.filter(u=>u.team===0&&(u.militia||u.reserve?.type==='spearman')).length,count);
 validateGameSnapshotForWrite(encodeGame(r));
});
test('a blocked nearest hall sends the caller to the reachable alternate',()=>{
 const g=fixture(),blocked=g.makeBld('townhall',0,30,0),alternate=g.makeBld('townhall',43,90,0),worker=resident(g,43);
 g.state.buildings.push(blocked,alternate);g.rebuildWalk();
 Object.assign(g.tribe(0),{spears:1,bows:0});
 const approach=g.interactionSpot.bind(g);
 g.interactionSpot=(unit,store)=>store===blocked?null:approach(unit,store);
 g.selectEntity(worker);g.assignJob('food');
 assert.equal(g.callToArms(),0);assert.equal(armingCallStatus(g).waiting,1);
 assert.ok(Math.hypot(worker.tx-alternate.x,worker.tz-alternate.z)<20);
 const r=continueMuster(g),walker=r.state.units.find(u=>u.id===worker.id);
 drive(r,50,()=>walker.militia);
 assert.equal(walker.militia,true);
 assert.ok(Math.hypot(walker.x-alternate.x,walker.z-alternate.z)<20);
 assert.equal(walker.called?.foodRole,true);
 assert.equal(r.tribe(0).spears,0);
});
function armWalkFixture(withAlternate=false,automatic=false){
 const g=fixture(),hall=g.makeBld(withAlternate?'warehouse':'townhall',withAlternate?-82:0,30,0),alternate=withAlternate?g.makeBld('townhall',23,65,0):undefined;
 g.state.buildings.push(hall,...(alternate?[alternate]:[]));
 const worker=resident(g,withAlternate?-130:-48);
 worker.homeHall=alternate?.id??hall.id;
 g.dayPhase=()=>.5;g.state.raidT=g.state.birthT=g.state.calamityT=1e9;
 Object.assign(g.tribe(0),{spears:1,bows:0,food:4000,foodLots:{provisions:4000}});
 if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=100;
 g.state.forage=[{id:g.id(),kind:'forage',x:-32,z:35,y:4,amount:80,maxAmt:80,regenT:0,scale:1,rich:1}];
 g.rebuildWalk();
 g.selectEntity(worker);g.assignJob('food');
 assert.equal(automatic?g.callToArms(0,1,[worker]):g.callToArms(),0);g.clearSelect();
 return {g,hall,alternate,worker};
}
test('a saved caller already holding at the legacy outer waypoint resumes pickup',()=>{
 const {g,worker}=armWalkFixture();
 // The 73rd hall caller used an outer ring of 20.8 m before pickup points were bounded.
 Object.assign(worker,{x:-20.8,z:30,tx:-20.8,tz:30,order:'hold',workReason:'At your destination — waiting for orders'});
 assert.equal(nearStores(g,worker),false);
 assert.equal(g.tribe(0).spears,1);assert.equal(armingCallStatus(g).waiting,1);
 const r=continueMuster(g),walker=r.state.units.find(u=>u.id===worker.id),deadline=r.state.armingCall.until;
 const formerRadius=Math.hypot(walker.x,walker.z-30);
 drive(r,1,()=>walker.order==='move');
 assert.equal(walker.order,'move');assert.equal(r.state.armingCall.until,deadline);
 drive(r,30,()=>walker.militia);
 console.log('saved outer hold',JSON.stringify({actor:walker.id,formerRadius,at:r.state.time,order:walker.order,armed:walker.militia,stock:r.tribe(0).spears}));
 assert.equal(walker.militia,true);
 assert.equal(walker.called?.foodRole,true);assert.equal(walker.called?.jobLock,true);
 assert.equal(r.tribe(0).spears,0);assert.equal(armingCallStatus(r).waiting,0);
 const resumed=continueMuster(r),civilian=resumed.state.units.find(u=>u.id===walker.id);
 const receipt=()=>resumed.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===civilian.id&&e.resource==='food');
 drive(resumed,220,()=>!!receipt());
 assert.ok(receipt());assert.equal(civilian.foodRole,true);assert.equal(civilian.jobLock,true);
 assert.equal(civilian.militia,false);assert.equal(civilian.reserve?.type,'spearman');assert.equal(resumed.tribe(0).spears,0);
 console.log('recovered muster food',JSON.stringify({actor:civilian.id,hall:receipt().storeId,food:receipt().amount,at:receipt().timeSeconds}));
 validateGameSnapshotForWrite(encodeGame(resumed));
});
test('losing the store mid-walk redirects the caller to an owned alternate after Continue',()=>{
 const {g,hall,alternate,worker}=armWalkFixture(true);
 assert.ok(Math.hypot(worker.tx-hall.x,worker.tz-hall.z)<20);
 drive(g,1);assert.equal(worker.order,'move');
 hall.hp=0;g.rebuildWalk();
 const r=continueMuster(g),walker=r.state.units.find(u=>u.id===worker.id);
 drive(r,80,()=>walker.militia);
 console.log('lost store walk',JSON.stringify({actor:walker.id,oldStore:hall.id,alternate:alternate.id,at:r.state.time,
  radius:Math.hypot(walker.x-alternate.x,walker.z-alternate.z),order:walker.order,reason:walker.workReason,
  waiting:armingCallStatus(r).waiting,armed:walker.militia,stock:r.tribe(0).spears}));
 assert.equal(walker.militia,true);
 assert.ok(Math.hypot(walker.x-alternate.x,walker.z-alternate.z)<20);
 assert.equal(walker.called?.foodRole,true);assert.equal(r.tribe(0).spears,0);
 validateGameSnapshotForWrite(encodeGame(r));
});
test('a caller without a reachable pickup resumes actual Food work',()=>{
 const {g,worker,hall}=armWalkFixture();
 Object.assign(worker,{x:-20.8,z:30,tx:-20.8,tz:30,order:'hold',workReason:'At your destination — waiting for orders'});
 assert.equal(nearStores(g,worker),false);
 const r=continueMuster(g),walker=r.state.units.find(u=>u.id===worker.id);
 const normalApproach=r.interactionSpot.bind(r);
 r.interactionSpot=(u,b)=>b.id===hall.id?null:normalApproach(u,b);
 drive(r,2,()=>!walker.called);
 assert.deepEqual([walker.job,walker.jobLock,walker.foodRole,walker.called],['food',true,true,undefined]);
 assert.equal(armingCallStatus(r).waiting,0);
 r.interactionSpot=normalApproach;
 const receipt=()=>r.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===walker.id&&e.resource==='food');
 drive(r,130,()=>!!receipt());
 assert.ok(receipt());assert.equal(receipt().storeId,hall.id);assert.equal(r.tribe(0).spears,1);
 assert.equal(walker.militia,false);
 console.log('unreachable muster food',JSON.stringify({actor:walker.id,hall:hall.id,food:receipt().amount,at:receipt().timeSeconds,stock:r.tribe(0).spears}));
 validateGameSnapshotForWrite(encodeGame(r));
});
function armPastRuins(type='warehouse'){
 const g=fixture(),worker=resident(g,-46),wreck=g.makeBld(type,-15,30,0);
 wreck.hp=0;g.state.buildings.push(wreck);g.world.megaliths=[];
 g.dayPhase=()=>.5;g.state.raidT=g.state.birthT=g.state.calamityT=1e9;
 Object.assign(g.tribe(0),{spears:1,bows:0,food:4000,foodLots:{provisions:4000}});
 if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=100;
 g.state.forage=[{id:g.id(),kind:'forage',x:17,z:30,y:4,amount:80,maxAmt:80,regenT:0,scale:1,rich:1}];
 g.rebuildWalk();tickRuins(g,5);
 const site=g.state.ruins.sites.find(s=>s.src===wreck.id);
 assert.ok(site);
 g.selectEntity(worker);g.assignJob('food');
 assert.equal(g.callToArms(),0);g.clearSelect();
 assert.equal(armingCallStatus(g).waiting,1);
 assert.ok(Math.hypot(worker.tx,worker.tz-30)<=9,'the camp waypoint is still usable');
 return {g,worker,site};
}
test('a saved Arm trip past a ruined warehouse keeps its valid camp pickup and returns to Food',()=>{
 const {g,worker,site}=armPastRuins();
 const r=continueMuster(g),walker=r.state.units.find(u=>u.id===worker.id),ruin=r.state.ruins.sites.find(s=>s.id===site.id);
 r.world.megaliths=[];
 drive(r,30,()=>walker.militia||ruin.loot.some(find=>find.taken));
 console.log('arm past ruins',JSON.stringify({actor:walker.id,ruin:site.id,at:r.state.time,order:walker.order,
  reason:walker.workReason,stock:r.tribe(0).spears,taken:ruin.loot.filter(find=>find.taken).length}));
 assert.equal(walker.militia,true);assert.equal(walker.called?.foodRole,true);
 assert.equal(ruin.loot.filter(find=>find.taken).length,0);
 assert.equal(r.tribe(0).spears,0);assert.equal(armingCallStatus(r).waiting,0);
 const resumed=continueMuster(r),civilian=resumed.state.units.find(u=>u.id===worker.id);
 const receipt=()=>resumed.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===civilian.id&&e.resource==='food');
 drive(resumed,230,()=>!!receipt());
 assert.ok(receipt());
 assert.deepEqual([civilian.job,civilian.jobLock,civilian.foodRole,civilian.militia,civilian.reserve?.type,resumed.tribe(0).spears],
  ['food',true,true,false,'spearman',0]);
 console.log('ruin bypass food',JSON.stringify({actor:civilian.id,food:receipt().amount,at:receipt().timeSeconds}));
 validateGameSnapshotForWrite(encodeGame(resumed));
});
test('an explicit Move to the ruin replaces Arm and still delivers finite salvage',()=>{
 const {g,worker,site}=armPastRuins();
 const r=continueMuster(g),walker=r.state.units.find(u=>u.id===worker.id),ruin=r.state.ruins.sites.find(s=>s.id===site.id);
 r.world.megaliths=[];
 r.selectEntity(walker);r.issueMove(ruin.x,ruin.z);
 assert.equal(armingCallStatus(r).waiting,0);
 drive(r,35,()=>walker.order==='return'&&walker.carry>0);
 assert.equal(walker.order,'return');assert.ok(walker.carry>0);assert.ok(ruin.loot.some(find=>find.taken));
 const amount=walker.carry,resource=walker.carryType;
 const receipt=()=>r.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===walker.id&&e.resource===resource);
 drive(r,35,()=>!!receipt());
 assert.equal(receipt()?.amount,amount);assert.equal(r.tribe(0).spears,1);assert.equal(walker.militia,false);
 console.log('explicit ruin salvage',JSON.stringify({actor:walker.id,resource,amount,at:receipt().timeSeconds}));
});
test('a living Arm call passes a cairn without losing the saved job',()=>{
 const {g,worker}=armPastRuins();
 g.world.megaliths=[{x:-36,z:30,ry:0,cache:'stone',amt:5}];g.looted.clear();
 drive(g,30,()=>worker.militia||g.looted.has(0));
 assert.equal(worker.militia,true);assert.equal(worker.called?.foodRole,true);
 assert.equal(g.looted.has(0),false);assert.equal(g.tribe(0).spears,0);
});
function legacyArmSalvage(){
 const {g,worker,site}=armPastRuins();
 // Replay the old opportunistic collection path with its original Arm record.
 worker.x=site.x-2;worker.z=site.z;
 assert.equal(lootRuins(g,worker),true);
 assert.equal(worker.order,'return');assert.equal(worker.carryType,'stone');assert.equal(worker.carry,18);
 assert.equal(worker.called?.foodRole,true);assert.equal(worker.jobLock,false);
 return {g,worker,site};
}
for(const stillQueued of [false,true])test(`legacy Arm salvage delivers before restored Food work with the old queue ${stillQueued?'retained':'gone'}`,()=>{
 const {g,worker,site}=legacyArmSalvage();
 if(!stillQueued)tickArmingCall(g);
 assert.equal(armingCallStatus(g).waiting,stillQueued?1:0);
 const r=continueMuster(g),carrier=r.state.units.find(u=>u.id===worker.id),before=r.tribe(0).stone;
 assert.deepEqual([carrier.order,carrier.recalled,carrier.stationOnArrival,carrier.carry,carrier.carryType],
  ['return',true,false,18,'stone']);
 const receipts=resource=>r.state.simulationEvents?.recent.filter(e=>e.kind==='cargo_delivered'&&e.actorId===carrier.id&&e.resource===resource)??[];
 drive(r,45,()=>receipts('stone').length>0);
 const stoneReceipt=receipts('stone')[0];
 assert.equal(stoneReceipt?.amount,18);
 assert.equal(r.tribe(0).stone,before+18);
 drive(r,230,()=>receipts('food').length>0);
 console.log('legacy Arm salvage work',JSON.stringify({stillQueued,actor:carrier.id,stone:stoneReceipt.amount,
  stoneAt:stoneReceipt.timeSeconds,food:receipts('food')[0]?.amount,foodAt:receipts('food')[0]?.timeSeconds,
  job:carrier.job,lock:carrier.jobLock,stock:r.tribe(0).spears}));
 assert.equal(r.tribe(0).stone,before+18);
 assert.ok(receipts('food')[0]?.amount>0);
 assert.ok(stoneReceipt.timeSeconds<receipts('food')[0].timeSeconds);
 assert.deepEqual([carrier.job,carrier.jobLock,carrier.foodRole,carrier.called,carrier.militia,r.tribe(0).spears],
  ['food',true,true,undefined,false,1]);
 assert.equal(armingCallStatus(r).waiting,0);
 assert.equal(r.state.ruins.sites.find(s=>s.id===site.id).loot.filter(l=>l.taken).length,1);
 const final=continueMuster(r);
 assert.equal(final.tribe(0).stone,before+18);
 assert.equal(final.state.units.find(u=>u.id===worker.id).foodRole,true);
});
test('a newer explicit Food-to-Wood order takes precedence over a legacy salvage trip',()=>{
 const {g,worker}=legacyArmSalvage();
 g.selectEntity(worker);g.assignJob('wood');g.clearSelect();
 assert.equal(armingCallStatus(g).waiting,0);
 const r=continueMuster(g),carrier=r.state.units.find(u=>u.id===worker.id);
 assert.deepEqual([carrier.job,carrier.jobLock,carrier.foodRole,carrier.called],['wood',true,undefined,undefined]);
 assert.equal(r.tribe(0).spears,1);
});
function legacyArmWorkshop(bone,cordage){
 const {g,worker,site}=armPastRuins('workshop'),store=buildingStore(g,site.src,true);
 store.outputs.bone=bone;store.inputs.cordage=cordage;
 Object.assign(g.tribe(0).items??={}, {bone:7,cordage:9});
 worker.x=site.x-2;worker.z=site.z;
 assert.equal(lootRuins(g,worker),true);
 assert.deepEqual(worker.itemCargo,{bone,cordage});
 assert.equal(worker.carry,0);assert.equal(worker.order,'return');assert.equal(worker.called?.foodRole,true);
 assert.equal(store.outputs.bone,undefined);assert.equal(store.inputs.cordage,undefined);
 return {g,worker,site};
}
for(const [bone,cordage,stillQueued] of [[2,2,false],[.1,.2,true]])test(`legacy Arm workshop salvage ${stillQueued?'with fractional goods and a stale queue':'with mixed goods'} resumes Food`,()=>{
 const {g,worker,site}=legacyArmWorkshop(bone,cordage);
 if(!stillQueued)tickArmingCall(g);
 assert.equal(armingCallStatus(g).waiting,stillQueued?1:0);
 const r=continueMuster(g),carrier=r.state.units.find(u=>u.id===worker.id),t=r.tribe(0);
 assert.deepEqual([carrier.order,carrier.recalled,carrier.stationOnArrival,carrier.itemCargo],['return',true,false,{bone,cordage}]);
 assert.deepEqual([t.items.bone,t.items.cordage],[7,9]);
 drive(r,45,()=>carrier.itemCargo===undefined);
 assert.equal(carrier.itemCargo,undefined);
 assert.ok(Math.abs(t.items.bone-7-bone)<1e-8);
 assert.ok(Math.abs(t.items.cordage-9-cordage)<1e-8);
 const depositedAt=r.state.time;
 const food=()=>r.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===carrier.id&&e.resource==='food');
 drive(r,220,()=>!!food());
 console.log('legacy workshop salvage',JSON.stringify({stillQueued,actor:carrier.id,bone,cordage,depositedAt,
  totalBone:t.items.bone,totalCordage:t.items.cordage,food:food()?.amount,foodAt:food()?.timeSeconds,lock:carrier.jobLock,stock:t.spears}));
 assert.ok(food()?.amount>0);assert.ok(food().timeSeconds>depositedAt);
 assert.deepEqual([carrier.job,carrier.jobLock,carrier.foodRole,carrier.called,carrier.militia,t.spears],
  ['food',true,true,undefined,false,1]);
 assert.equal(armingCallStatus(r).waiting,0);
 const final=continueMuster(r),wreck=buildingStore(final,site.src);
 assert.ok(Math.abs(final.tribe(0).items.bone-7-bone)<1e-8);
 assert.ok(Math.abs(final.tribe(0).items.cordage-9-cordage)<1e-8);
 assert.equal(wreck?.outputs.bone??0,0);assert.equal(wreck?.inputs.cordage??0,0);
});
test('a legacy workshop load with an unrelated return reason keeps its existing state on Continue',()=>{
 const {g,worker}=legacyArmWorkshop(2,2);
 worker.workReason='Material cache full; keeping the carried materials';
 const r=continueMuster(g),carrier=r.state.units.find(u=>u.id===worker.id);
 assert.deepEqual(carrier.itemCargo,{bone:2,cordage:2});
 assert.equal(carrier.called?.foodRole,true);assert.equal(carrier.jobLock,false);assert.equal(carrier.order,'return');
 assert.equal(r.tribe(0).spears,1);
});
function cutOffMuster(keepAlternate,blocksEndpoint=true,automatic=false){
 const {g,hall,worker}=armWalkFixture(false,automatic);
 drive(g,1);
 const alternate=keepAlternate?g.makeBld('townhall',-94,55,0):undefined;
 if(alternate)g.state.buildings.push(alternate);
 const r=continueMuster(g),walker=r.state.units.find(u=>u.id===worker.id);
 // Model a physical barrier that the coarse navigation grid still sees as open.
 const canStep=r.canStep.bind(r);
 r.canStep=(unit,x,z)=>(unit.id!==walker.id||x<-34||!blocksEndpoint&&x>-29)&&canStep(unit,x,z);
 assert.equal(walker.order,'move');
 assert.ok(Math.hypot(walker.tx-hall.x,walker.tz-hall.z)<20);
 assert.equal(r.workBoard.connected(r,walker.x,walker.z,walker.tx,walker.tz),true);
 return {r,walker,alternate,hall};
}
test('a physically blocked Arm walk reaches the owned hall on the near side after Continue',()=>{
 const {r,walker,alternate}=cutOffMuster(true),deadline=r.state.armingCall.until;
 const original=[walker.tx,walker.tz];
 drive(r,45,()=>walker.tx!==original[0]||walker.tz!==original[1]);
 assert.notDeepEqual([walker.tx,walker.tz],original);
 assert.equal(r.state.armingCall?.until,deadline);
 drive(r,60,()=>walker.militia);
 console.log('blocked Arm alternate',JSON.stringify({actor:walker.id,alternate:alternate.id,at:r.state.time,
  destination:[walker.tx,walker.tz],position:[walker.x,walker.z],order:walker.order,stuck:walker.stuckT,
  deadline,waiting:armingCallStatus(r).waiting,stock:r.tribe(0).spears}));
 assert.equal(walker.militia,true);
 assert.ok(Math.hypot(walker.x-alternate.x,walker.z-alternate.z)<20);
 assert.equal(walker.called?.foodRole,true);
 assert.equal(r.tribe(0).spears,0);assert.equal(armingCallStatus(r).waiting,0);
 validateGameSnapshotForWrite(encodeGame(r));
});
test('a physically blocked Arm walk with no alternate releases the Food assignment before expiry',()=>{
 const {r,walker,hall}=cutOffMuster(false),deadline=r.state.armingCall.until;
 drive(r,45,()=>!walker.called);
 console.log('blocked Arm release',JSON.stringify({actor:walker.id,at:r.state.time,deadline,
  order:walker.order,stuck:walker.stuckT,waiting:armingCallStatus(r).waiting,stock:r.tribe(0).spears}));
 assert.deepEqual([walker.job,walker.jobLock,walker.foodRole,walker.called,walker.militia],
  ['food',true,true,undefined,false]);
 assert.ok(r.state.time>=ARMING_CALL_RULES.stalledWalkSeconds&&r.state.time<deadline);
 assert.equal(armingCallStatus(r).waiting,0);assert.equal(r.tribe(0).spears,1);
 // Restore the crossing and check actual work from the released resident after another Continue.
 const resumed=continueMuster(r),worker=resumed.state.units.find(u=>u.id===walker.id);
 const receipt=()=>resumed.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===worker.id&&e.resource==='food');
 drive(resumed,210,()=>!!receipt());
 assert.ok(receipt());assert.equal(receipt().storeId,hall.id);assert.equal(resumed.tribe(0).spears,1);
 console.log('blocked Arm food',JSON.stringify({actor:worker.id,hall:hall.id,food:receipt().amount,at:receipt().timeSeconds}));
 validateGameSnapshotForWrite(encodeGame(resumed));
});
test('a stalled Arm walk with a clear pickup tries the other owned hall after Continue',()=>{
 const {r,walker,alternate}=cutOffMuster(true,false),deadline=r.state.armingCall.until;
 const original=[walker.tx,walker.tz];
 assert.equal(r.canStep({...walker,x:walker.tx,z:walker.tz,y:4},walker.tx,walker.tz),true);
 drive(r,50,()=>walker.tx!==original[0]||walker.tz!==original[1]);
 console.log('clear pickup stalled walk',JSON.stringify({actor:walker.id,at:r.state.time,
  stuck:walker.stuckT,waypoint:[walker.tx,walker.tz],waiting:armingCallStatus(r).waiting,stock:r.tribe(0).spears}));
 assert.notDeepEqual([walker.tx,walker.tz],original);
 assert.ok(Math.hypot(walker.tx-alternate.x,walker.tz-alternate.z)<20);
 assert.equal(r.state.armingCall?.until,deadline);assert.equal(r.tribe(0).spears,1);
 drive(r,60,()=>walker.militia);
 assert.equal(walker.militia,true);assert.equal(r.tribe(0).spears,0);
 assert.equal(walker.called?.foodRole,true);
 console.log('clear pickup alternate',JSON.stringify({actor:walker.id,hall:alternate.id,at:r.state.time,stock:r.tribe(0).spears}));
 validateGameSnapshotForWrite(encodeGame(r));
});
for(const automatic of [false,true])test(`a horn during an alternate ${automatic?'automatic':'manual'} Arm trip preserves defense and actual Food work through Continue`,()=>{
 const {r,walker,alternate}=cutOffMuster(true,false,automatic);
 drive(r,50,()=>walker.workReason==='Walking to a different store to take up arms');
 assert.ok(Math.hypot(walker.tx-alternate.x,walker.tz-alternate.z)<20);
 const alarm=continueMuster(r),caller=alarm.state.units.find(u=>u.id===walker.id);
 const raider=alarm.spawnUnit('spearman',caller.x-3,caller.z+2,3);
 raider.y=4;raider.hp=15;raider.dmg=1;raider.order='attack';raider.target=caller;
 alarm.vision.fill(2);
 alarm.soundDefenseHorn(alternate.id);
 assert.equal(caller.target,raider);
 assert.equal(caller.emergency?.job,'food');assert.equal(caller.emergency?.jobLock,true);
 const resumed=continueMuster(alarm),worker=resumed.state.units.find(u=>u.id===caller.id);
 const foe=()=>resumed.state.units.find(u=>u.id===raider.id&&u.hp>0);
 assert.equal(worker.target?.id,raider.id);
 drive(resumed,35,()=>!foe()||foe().hp<15);
 assert.ok(!foe()||foe().hp<15,'the caller must fight');
 if(foe()){
  foe().order='move';foe().target=null;foe().x=190;foe().tx=200;
 }
 drive(resumed,55,()=>!worker.emergency);
 assert.equal(worker.emergency,undefined);
 assert.equal(resumed.tribe(0).spears,1,'no weapon was borrowed during close combat');
 assert.equal(armingCallStatus(resumed).waiting,0);
 assert.equal(worker.job,'food');assert.equal(worker.jobLock,true);
 if(!automatic)assert.equal(worker.foodRole,true);
 assert.equal(worker.militia,false);
 if(automatic){
  const hall=resumed.state.buildings.find(b=>b.id===worker.homeHall);
  const delivered=()=>resumed.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===worker.id&&e.resource==='food');
  drive(resumed,150,()=>!!delivered());
  console.log('alternate automatic pickup horn',JSON.stringify({actor:worker.id,at:resumed.state.time,order:worker.order,station:worker.stationOnArrival,food:delivered()?.amount,stock:resumed.tribe(0).spears}));
  assert.equal(delivered()?.amount,40);assert.equal(delivered().storeId,hall.id);
  validateGameSnapshotForWrite(encodeGame(resumed));
  return;
 }
 // With berries gone, ordinary Food processing is the next available civilian task.
 resumed.state.forage=[];
 resumed.state.laborPolicy='food';
 Object.assign(resumed.tribe(0),{wood:100,food:80,foodLots:{fish:80}});
 const hearth=resumed.makeBld('hearth',-12,33,0);
 resumed.state.buildings.push(hearth);resumed.rebuildWalk();
 const peace=continueMuster(resumed),cook=peace.state.units.find(u=>u.id===worker.id);
 const cooked=()=>peace.state.production?.metrics.foodOutputsProduced?.cookedFish??0;
 drive(peace,150,()=>cooked()>0);
 console.log('alternate pickup horn',JSON.stringify({actor:cook.id,hp:cook.hp,at:peace.state.time,foe:foe()?.hp,
  order:cook.order,reason:cook.workReason,job:cook.job,station:cook.stationOnArrival,finished:cooked(),
  stock:peace.tribe(0).spears,waiting:armingCallStatus(peace).waiting}));
 assert.ok(cooked()>0,'the same Food specialist should cook and deliver usable food');
 assert.equal(peace.tribe(0).spears,1);assert.equal(armingCallStatus(peace).waiting,0);
 validateGameSnapshotForWrite(encodeGame(peace));
});
test('a second Arm approach stall returns the caller to saved Food instead of cycling between halls',()=>{
 const {r,walker,hall}=cutOffMuster(true,false),original=[walker.tx,walker.tz];
 drive(r,50,()=>walker.tx!==original[0]||walker.tz!==original[1]);
 assert.notDeepEqual([walker.tx,walker.tz],original);
 const retried=continueMuster(r),caller=retried.state.units.find(u=>u.id===walker.id),canStep=retried.canStep.bind(retried);
 retried.canStep=(unit,x,z)=>(unit.id!==caller.id||((x<-65||x>-59)&&(x<-34||x>-29)))&&canStep(unit,x,z);
 drive(retried,65,()=>!caller.called);
 assert.deepEqual([caller.job,caller.jobLock,caller.foodRole,caller.called,caller.militia],
  ['food',true,true,undefined,false]);
 assert.equal(armingCallStatus(retried).waiting,0);assert.equal(retried.tribe(0).spears,1);
 const releasedAt=retried.state.time,resumed=continueMuster(retried),worker=resumed.state.units.find(u=>u.id===walker.id);
 const receipt=()=>resumed.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===worker.id&&e.resource==='food');
 drive(resumed,210,()=>!!receipt());
 assert.ok(receipt());assert.equal(receipt().storeId,hall.id);assert.equal(resumed.tribe(0).spears,1);
 console.log('clear pickup stall food',JSON.stringify({actor:worker.id,hall:hall.id,releasedAt,food:receipt().amount,at:receipt().timeSeconds}));
 validateGameSnapshotForWrite(encodeGame(resumed));
});
function overlappingMusters(){
 const g=fixture(),player=resident(g,60);
 g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};
 g.state.conflict='balanced';g.state.nightWork=true;
 g.state.raidT=g.state.birthT=g.state.calamityT=1e9;
 for(const tribe of g.state.tribes)tribe.thinkT=1e9;
 Object.assign(g.tribe(0),{spears:1,bows:0,food:4000,foodLots:{provisions:4000}});
 Object.assign(g.tribe(1),{alive:true,spears:1,bows:0,blades:0,food:4000,foodLots:{provisions:4000}});
 const hall=g.makeBld('townhall',110,30,1);g.state.buildings.push(hall);
 const workers=Array.from({length:6},(_,i)=>{
  const u=g.spawnUnit('worker',149+i*3,30,1);
  delete u.maturesAt;u.y=4;u.homeHall=hall.id;u.order='idle';
  return u;
 });
 const witness=g.spawnUnit('worker',185,30,1);
 delete witness.maturesAt;witness.jobLock=true;witness.y=4;
 const intruder=g.spawnUnit('spearman',195,30,3);
 intruder.order='move';intruder.y=4;
 g.rebuildWalk();
 assert.equal(defenceThreat(g,1).level,2);
 assert.equal(tickAutoDefence(g,1),true);
 assert.equal(armingCallStatus(g,1).waiting,1);
 const rival=workers.find(u=>u.workReason==='Walking to the stores to take up arms');
 assert.ok(rival);
 assert.equal(rival.militia,false);assert.equal(g.tribe(1).spears,1);
 g.clearSelect();g.selectEntity(player);g.assignJob('wood');
 assert.equal(g.callToArms(),0);assert.equal(armingCallStatus(g).waiting,1);
 assert.equal(armingCallStatus(g,1).waiting,1,'the ordinary player call must preserve the existing rival walk');
 g.clearSelect();
 intruder.hp=0;
 return {g,player,rival};
}
test('rival Auto and player Arm finish their own store walks across Continue',()=>{
 const {g,player,rival}=overlappingMusters();
 const r=continueMuster(g);
 const p=r.state.units.find(u=>u.id===player.id),q=r.state.units.find(u=>u.id===rival.id);
 assert.equal(armingCallStatus(r,0).waiting,1);assert.equal(armingCallStatus(r,1).waiting,1);
 assert.equal(p.called?.job,'wood');
 drive(r,80,()=>p.militia&&q.militia);
 assert.ok(p.militia&&q.militia,JSON.stringify({player:p.workReason,rival:q.workReason}));
 assert.equal(p.team,0);assert.equal(q.team,1);
 assert.equal(r.tribe(0).spears,0);assert.equal(r.tribe(1).spears,0);
 assert.equal(armingCallStatus(r,0).waiting,0);assert.equal(armingCallStatus(r,1).waiting,0);
 validateGameSnapshotForWrite(encodeGame(r));
 console.log('simultaneous store walks',JSON.stringify({player:p.id,rival:q.id,time:r.state.time,playerStock:r.tribe(0).spears,rivalStock:r.tribe(1).spears}));
});
test('a newer player Move cancels only that walk while the rival muster completes',()=>{
 const {g,player,rival}=overlappingMusters();
 const r=continueMuster(g);
 const p=r.state.units.find(u=>u.id===player.id),q=r.state.units.find(u=>u.id===rival.id);
 r.clearSelect();r.selectEntity(p);
 const x=p.x,z=p.z+4;r.issueMove(x,z);
 assert.equal(armingCallStatus(r,0).waiting,0);assert.equal(armingCallStatus(r,1).waiting,1);
 drive(r,80,()=>q.militia&&p.order==='hold');
 assert.ok(q.militia);assert.equal(p.militia,false);assert.equal(p.called,undefined);
 assert.equal(p.stationOnArrival,true);assert.ok(Math.hypot(p.x-x,p.z-z)<3);
 assert.equal(r.tribe(0).spears,1);assert.equal(r.tribe(1).spears,0);
});
for(const ending of ['last spear taken','call expires'])test(`a waiting Food worker delivers after ${ending} across Continue`,()=>{
 const g=fixture();
 g.dayPhase=()=>.5;g.state.raidT=g.state.birthT=g.state.calamityT=1e9;
 const hall=g.makeBld('townhall',0,30,0);g.state.buildings.push(hall);
 Object.assign(g.tribe(0),{spears:1,bows:0,food:4000,foodLots:{provisions:4000}});
 if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=100;
 const far=resident(g,60),near=resident(g,3);
 far.homeHall=near.homeHall=hall.id;
 g.state.forage=[{id:g.id(),kind:'forage',x:26,z:33,y:4,amount:80,maxAmt:80,regenT:0,scale:1,rich:1}];
 g.rebuildWalk();
 g.selectEntity(far);g.assignJob('food');
 assert.equal(far.foodRole,true);
 assert.equal(g.callToArms(),0);assert.equal(armingCallStatus(g).waiting,1);
 assert.equal(far.called?.foodRole,true);
 g.clearSelect();
 drive(g,2);
 if(ending==='last spear taken'){
  g.selectEntity(near);assert.equal(g.callToArms(),1);assert.equal(g.tribe(0).spears,0);assert.ok(near.militia);
 }else{
  // Continue a pending call saved before weapon origins were recorded.
  delete far.called.weaponSource;
  g.state.time=g.state.armingCall.since+ARMING_CALL_RULES.maximumSeconds+.1;
 }
 const r=continueMuster(g),worker=r.state.units.find(u=>u.id===far.id),holder=r.state.units.find(u=>u.id===near.id);
 const receipt=()=>r.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===far.id&&e.resource==='food');
 drive(r,155,()=>!!receipt());
 assert.ok(receipt(),JSON.stringify({id:worker.id,order:worker.order,job:worker.job,called:worker.called,station:worker.stationOnArrival,reason:worker.workReason,spears:r.tribe(0).spears}));
 assert.equal(receipt().storeId,hall.id);assert.ok(r.tribe(0).foodLots.berries>0);
 assert.equal(worker.called,undefined);assert.equal(worker.stationOnArrival,undefined);
 assert.equal(worker.job,'food');assert.equal(worker.jobLock,true);assert.equal(worker.foodRole,true);
 assert.equal(worker.militia,false);assert.equal(worker.reserve,undefined);
 assert.equal(armingCallStatus(r).waiting,0);assert.equal(r.tribe(0).spears,ending==='last spear taken'?0:1);
 if(ending==='last spear taken')assert.ok(holder.militia||holder.reserve);
 validateGameSnapshotForWrite(encodeGame(r));
 console.log('canceled arms run',JSON.stringify({ending,actor:worker.id,hall:hall.id,food:receipt().amount,at:receipt().timeSeconds,spears:r.tribe(0).spears}));
});
for(const atStore of [false,true])test(`a lost Arm queue in a saved ${atStore?'store hold':'walk'} recovers the original Food work`,()=>{
 const g=fixture();
 g.dayPhase=()=>.5;g.state.raidT=g.state.birthT=g.state.calamityT=1e9;
 const hall=g.makeBld('townhall',0,30,0);g.state.buildings.push(hall);
 const worker=resident(g,60),holder=resident(g,3),ordered=resident(g,-54);
 worker.homeHall=holder.homeHall=ordered.homeHall=hall.id;
 Object.assign(g.tribe(0),{spears:1,bows:0,food:4000,foodLots:{provisions:4000}});
 if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=100;
 g.state.forage=[{id:g.id(),kind:'forage',x:24,z:33,y:4,amount:86,maxAmt:86,regenT:0,scale:1,rich:1}];
 g.rebuildWalk();
 g.clearSelect();g.selectEntity(worker);g.assignJob('food');
 assert.equal(g.callToArms(),0);assert.equal(armingCallStatus(g).waiting,1);
 g.clearSelect();g.selectEntity(holder);
 assert.equal(g.callToArms(),1);assert.equal(g.tribe(0).spears,0);
 // The former empty-stock review saved the original walker without its queue.
 delete g.state.armingCall;
 if(atStore){delete worker.called.weaponSource;drive(g,35,()=>worker.order==='hold');}
 assert.equal(worker.order,atStore?'hold':'move');
 assert.equal(worker.stationOnArrival,true);
 assert.equal(worker.called?.foodRole,true);
 g.clearSelect();g.selectEntity(ordered);g.issueMove(ordered.x,ordered.z);
 g.clearSelect();g.selectEntity(holder);
 const r=continueMuster(g,atStore?openGame:decodeGame);
 const source=r.state.units.find(u=>u.id===worker.id),troop=r.state.units.find(u=>u.id===holder.id),station=r.state.units.find(u=>u.id===ordered.id);
 const receipt=()=>r.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===worker.id&&e.resource==='food');
 drive(r,150,()=>!!receipt());
 assert.ok(receipt(),JSON.stringify({actor:source.id,order:source.order,called:source.called,reason:source.workReason,spears:r.tribe(0).spears}));
 assert.equal(receipt().storeId,hall.id);assert.ok(r.tribe(0).foodLots.berries>0);
 assert.deepEqual([source.job,source.jobLock,source.foodRole,source.called,source.stationOnArrival],['food',true,true,undefined,undefined]);
 assert.equal(source.militia,false);assert.equal(source.reserve,undefined);
 assert.equal(r.tribe(0).spears,0);assert.ok(troop.militia||troop.reserve);
 assert.equal(station.order,'hold');assert.equal(station.stationOnArrival,true);
 validateGameSnapshotForWrite(encodeGame(r));
 const again=continueMuster(r);
 assert.equal(again.state.units.find(u=>u.id===worker.id).foodRole,true);
 assert.equal(again.tribe(0).spears,0);
 console.log('lost Arm recovery',JSON.stringify({atStore,actor:worker.id,holder:holder.id,hall:hall.id,food:receipt().amount,at:receipt().timeSeconds}));
});
test('a new alarm takes over a waiting store trip without the old queue erasing it',()=>{
 const g=fixture(),far=resident(g,60);
 const hall=g.makeBld('townhall',0,30,0);g.state.buildings.push(hall);g.rebuildWalk();
 Object.assign(g.tribe(0),{spears:1,bows:0});g.state.raidT=1e9;
 g.selectEntity(far);g.assignJob('food');
 assert.equal(g.callToArms(),0);assert.equal(armingCallStatus(g).waiting,1);
 g.clearSelect();
 const r=continueMuster(g),u=r.state.units.find(person=>person.id===far.id);
 // Reach the broad muster radius before the next review, still short of the physical counter.
 u.x=18;u.z=30;r.invalidateRoute(u);assert.ok(nearStores(r,u));
 const raider=r.spawnUnit('spearman',u.x+3,u.z,3);
 raider.order='attack';raider.target=u;r.updateVision();
 r.soundDefenseHorn(hall.id);
 assert.equal(u.emergency?.job,'food');assert.equal(u.target,raider);
 assert.equal(u.militia,false);assert.equal(r.tribe(0).spears,1);
 tickArmingCall(r);
 assert.equal(u.emergency?.job,'food');assert.equal(u.target,raider);
 assert.equal(u.militia,false);assert.equal(r.tribe(0).spears,1);
 assert.equal(armingCallStatus(r).waiting,0);
 validateGameSnapshotForWrite(encodeGame(r));
});
test('old saves without a call load and an empty store arms nobody',()=>{
 const g=fixture();Object.assign(g.tribe(0),{spears:0,bows:0,blades:0});const u=resident(g,4,30);assert.equal(g.callToArms(),0);assert.equal(armingCallStatus(g).waiting,0);assert.ok(!u.militia);
 assert.ok(decodeGame(encodeGame(g)));
});
test('weapon stock report counts stores, armed people and free adults',()=>{
 const g=fixture(),a=resident(g,4,30),b=resident(g,40,30);resident(g,-40,30).maturesAt=999;g.callToArms();
 const r=weaponStockReport(g,0);assert.equal(r.stored+r.armedTotal,3,'stock plus armed equals what existed');assert.equal(r.armedTotal,r.armed.spearman+r.armed.archer+r.armed.swordsman);
 assert.match(weaponStockText(r),/In stores: \d+ [\w-]+ spears/);assert.equal(a.militia,true);
});
