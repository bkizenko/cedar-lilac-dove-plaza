import {routineRest} from '../src/game/journeys.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {acceptPrisonerSurrender} from '../src/game/captivity.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {beginEraUpgrade,beginHousingUpgrade} from '../src/game/housing.ts';
import {ERA_UPGRADE_RULES,fabricContext,eraUpgradeIssue,reservedBuildingFootprint,validFabricState,commitEraUpgrade,homeStoreys,buildingHousingPlaces} from '../src/game/buildingFabric.ts';
import {planHomeFloor} from '../src/game/autoGrowth.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
// Controlled finite flat, dry authoring fixture; this is not native-terrain evidence.
// Terrain/resources/positions are authored before the clock starts; no route overrides.
function fixture(){
 const g=new Game();g.reset(345,14);g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.waterBodies=[];g.world.waterfalls=[];g.world.waterHeights=undefined;g.world.ecology=undefined;
 for(const k of ['units','buildings','trees','stones','forage','copper','iron','fish','wildlife'])g.state[k]=[];
 g.state.campSites=[];g.state.autoWorkEnabled=false;g.state.nightWork=true;g.state.conflict='quiet';g.state.weather='clear';g.state.weatherT=10000;g.state.raidT=10000;g.state.visitorTimer=1000;g.state.birthT=10000;g.calamityT=10000;
 for(const t of g.state.tribes)t.thinkT=10000;
 Object.assign(g.tribe(0),{wood:240,stone:100,food:1000,foodLots:{provisions:1000},items:{}});g.tribe(0).survival.waterLiters=1000;
 const hall=g.makeBld('townhall',0,40,0),b=g.makeBld('hearth',20,40,0);g.state.buildings.push(hall,b);
 const u=g.spawnUnit('worker',8,40,0);u.order='hold';g.vision.fill(2);g.territory.fill(255);g.rebuildWalk();g.state.paused=false;return{g,b,u,hall};
}
function drive(g,seconds,done){const end=g.state.time+seconds,wall=Date.now();while(g.state.time<end&&!done()){assert.ok(Date.now()-wall<25000,'bounded fixture wall time');const before=g.state.time;g.step(.1);assert.deepEqual(g.simulationErrors,[]);assert.ok(g.state.time>before,JSON.stringify({paused:g.state.paused,ended:g.state.ended,time:g.state.time,people:g.state.units.map(u=>({id:u.id,hp:u.hp,team:u.team,order:u.order,reason:u.workReason}))}));}assert.ok(done(),JSON.stringify({time:g.state.time,projects:g.state.buildings.filter(b=>b.renovation).map(b=>b.renovation),people:g.state.units.map(u=>({x:u.x,z:u.z,order:u.order,reason:u.workReason}))}));}
test('paid rebuild uses physical cache packets and labour, grants repairable durability without healing, and survives strict save',()=>{
 const{g,b}=fixture();const hp=b.hp=70,max=b.maxHp,wood=g.tribe(0).wood;g.tribe(0).age=1;
 assert.equal(beginEraUpgrade(g,b.id,'rebuild').accepted,true);assert.equal(b.renovation.paid,false);const project=b.renovation;assert.equal(g.tribe(0).wood,wood);assert.equal(b.maxHp,max);assert.equal(b.hp,hp);
 drive(g,240,()=>!b.renovation);assert.equal(b.hp,hp);assert.equal(b.maxHp,max*1.15);assert.equal(b.type,'hearth');assert.equal(b.fabric.upgrades.length,1);
 assert.match(commitEraUpgrade(g,b,project,project.actorId),/actual paid project/);assert.equal(b.maxHp,max*1.15);
 const r=b.fabric.upgrades[0];assert.deepEqual(r.materials,{wood:24,stone:8,plantFibre:0});assert.equal(r.workSeconds,48);assert.equal(fabricContext(b).built.era,1);
 assert.equal(validFabricState(g.state),true);const copy=decodeGame(encodeGame(g)),saved=copy.state.buildings.find(x=>x.id===b.id);assert.deepEqual(saved.fabric,b.fabric);assert.equal(saved.hp,hp);assert.equal(saved.maxHp,max*1.15);
});
test('shifted wing reserves full ground and physically completes before durability benefits',()=>{
 const{g,b}=fixture(),origin={x:b.x,z:b.z,w:b.w,d:b.d},hp=b.hp,max=b.maxHp,revision=g.navigationRevision();
 assert.equal(beginEraUpgrade(g,b.id,'extend','north').accepted,true);const target=structuredClone(b.renovation.eraChange.target);assert.deepEqual(target,{x:origin.x,z:origin.z-origin.d/2,w:origin.w,d:origin.d*2});assert.deepEqual(reservedBuildingFootprint(b),target);
 assert.match(g.placementIssue('hearth',20,34,0),/reserves.*footprint/);assert.deepEqual({x:b.x,z:b.z,w:b.w,d:b.d},origin);assert.equal(b.maxHp,max);
 drive(g,300,()=>!b.renovation);assert.deepEqual({x:b.x,z:b.z,w:b.w,d:b.d},target);assert.equal(b.hp,hp);assert.equal(b.maxHp,max*1.15);assert.ok(g.navigationRevision()>revision);assert.deepEqual(fabricContext(b).extensions,[{era:0}]);
 assert.equal(validFabricState(g.state),true);
 g.tribe(0).age=1;assert.equal(beginEraUpgrade(g,b.id,'rebuild').accepted,true);drive(g,240,()=>!b.renovation);
 assert.equal(b.maxHp,max*1.3);assert.equal(b.hp,hp);assert.equal(b.fabric.upgrades.length,2);assert.match(eraUpgradeIssue(g,b.id,'extend','south'),/Two paid/);
});
test('old saves grant no legacy durability; unsupported and malformed intents are rejected',()=>{
 const{g,b}=fixture(),hp=b.hp,max=b.maxHp;delete b.fabric;const old=encodeGame(g),copy=decodeGame(old),legacy=copy.state.buildings.find(x=>x.id===b.id);
 assert.equal(legacy.maxHp,max);assert.equal(legacy.hp,hp);assert.equal(legacy.fabric.upgrades.length,0);assert.equal(legacy.fabric.built.legacy,true);
 assert.match(eraUpgradeIssue(g,g.makeBld('dock',40,40,0).id,'rebuild'),/owned/);
 const dock=g.makeBld('dock',40,40,0);g.state.buildings.push(dock);assert.match(eraUpgradeIssue(g,dock.id,'extend','east'),/own.*upgrade rules/);
 assert.equal(beginEraUpgrade(g,b.id,'extend','diagonal').accepted,false);assert.equal(b.renovation,undefined);
 assert.equal(beginEraUpgrade(g,b.id,'extend','north').accepted,true);const bad=encodeGame(g);bad.state.buildings.find(x=>x.id===b.id).renovation.eraChange.target.x+=1;assert.throws(()=>decodeGame(bad));
});
test('existing hut housing conversion keeps its original costs, capacity and health semantics',()=>{
 const{g,b}=fixture();b.type='hut';b.w=4;b.d=4;b.maxHp=140;b.hp=80;delete b.fabric;
 assert.equal(beginHousingUpgrade(g,b.id).accepted,true);assert.deepEqual(b.renovation.quote,{wood:24,stone:8,plantFibre:0});assert.equal(b.renovation.duration,48);
 drive(g,240,()=>!b.renovation);assert.equal(b.type,'house');assert.equal(b.maxHp,320);assert.equal(b.hp,80);assert.equal(b.fabric?.upgrades.length??0,0);
});

test('a living person in the future wing prevents atomic commit until they physically leave',()=>{
 const{g,b}=fixture(),visitor=g.spawnUnit('worker',20,35,0);visitor.order='hold';const hp=b.hp,max=b.maxHp;
 assert.equal(beginEraUpgrade(g,b.id,'extend','north').accepted,true);const original={x:b.x,z:b.z,w:b.w,d:b.d};
 drive(g,300,()=>b.renovation?.progress+1e-8>=b.renovation?.duration);
 assert.deepEqual({x:b.x,z:b.z,w:b.w,d:b.d},original);assert.equal(b.maxHp,max);assert.equal(b.hp,hp);assert.match(b.renovation.blockedReason,/living people/);assert.equal(b.renovation.paid,true);
 g.clearSelect();g.selectEntity(visitor);g.issueMove(30,30);
 drive(g,60,()=>!b.renovation);assert.equal(b.maxHp,max*1.15);assert.equal(b.hp,hp);assert.equal(validFabricState(g.state),true);
});
test('a paid builder death drops the exact physical packet and strict save retains the unpaid remainder',()=>{
 const{g,b,u}=fixture();assert.equal(beginEraUpgrade(g,b.id,'extend','north').accepted,true);
 drive(g,120,()=>!!u.housingCargo);const packet=structuredClone(u.housingCargo.materials),position={x:u.x,z:u.z},quote=structuredClone(b.renovation.quote),max=b.maxHp;
 u.hp=0;g.step(.1);assert.equal(b.renovation.paid,true);assert.equal(b.renovation.actorId,null);assert.equal(b.renovation.parcel.kind,'ground');
 assert.deepEqual(b.renovation.packet,packet);assert.equal(b.renovation.parcel.x,position.x);assert.equal(b.renovation.parcel.z,position.z);assert.deepEqual(b.renovation.quote,quote);assert.equal(b.maxHp,max);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});
test('capturing a paid carrier cannot transfer remote inputs or complete the original owner’s upgrade',()=>{
 const{g,b,u}=fixture();
 // Authored neutral party starts away from the worker. The guard approaches
 // only after payment through ordinary move intent, never a body-position edit.
 g.agreeTruce(1);const guard=g.spawnUnit('spearman',35,46,1);guard.order='hold';
 const resident=g.spawnUnit('worker',-18,50,0);resident.order='hold';resident.jobLock=true;
 assert.equal(beginEraUpgrade(g,b.id,'extend','north').accepted,true);
 drive(g,120,()=>!!u.housingCargo);
 const end=g.state.time+40,wall=Date.now();let observed=0;
 while(g.state.time<end&&(!u.housingCargo||Math.hypot(guard.x-u.x,guard.z-u.z)>5)){
  assert.ok(Date.now()-wall<15000,'bounded physical guard approach');
  guard.order='move';guard.tx=u.x+2;guard.tz=u.z+2;
  const before=g.state.time;g.step(.1);assert.deepEqual(g.simulationErrors,[]);
  if(g.state.encounter){assert.equal(g.state.encounter.team,1);answerEncounter(g,'observe');observed++;}
  assert.ok(g.state.time>before,JSON.stringify({ended:g.state.ended,paused:g.state.paused}));
 }
 assert.ok(u.housingCargo&&Math.hypot(guard.x-u.x,guard.z-u.z)<=5,JSON.stringify({time:g.state.time,guard:{x:guard.x,z:guard.z,reason:guard.workReason},carrier:{x:u.x,z:u.z,order:u.order,reason:u.workReason,cargo:u.housingCargo},project:b.renovation}));
 // Surrender needs an available stationary guard; finish the ordinary move intent.
 guard.order='hold';g.invalidateRoute(guard);
 assert.ok(observed>0,'the real first-contact modal was answered through its observe API');
 const packet=structuredClone(u.housingCargo.materials),max=b.maxHp,position={x:u.x,z:u.z};
 const capture=acceptPrisonerSurrender(g,u,1);assert.equal(capture.accepted,true,capture.reason);assert.equal(u.team,1);assert.equal(u.constructionQueue,undefined);assert.equal(b.renovation.actorId,null);assert.equal(b.renovation.packetTeam,0);assert.deepEqual(b.renovation.packet,packet);assert.equal(b.renovation.parcel.kind,'ground');
 assert.equal(b.renovation.parcel.x,position.x);assert.equal(b.renovation.parcel.z,position.z);assert.equal(u.housingCargo,undefined);assert.equal(b.maxHp,max);assert.equal(b.fabric.upgrades.length,0);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
 // A legitimate replacement may claim the project on the next frame. Custody
 // must remain with the original owner, never with the captured builder.
 g.step(.1);assert.notEqual(b.renovation.actorId,u.id);assert.equal(b.renovation.paidBy,0);assert.equal(b.maxHp,max);assert.equal(b.fabric.upgrades.length,0);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});

test('Auto growth spends real work on vertical homes, with beds only after completion',()=>{
 const {g,b}=fixture();g.tribe(0).age=3;
 const home=g.makeBld('house',b.x,b.z,0);g.state.buildings.splice(g.state.buildings.indexOf(b),1,home);g.rebuildWalk();
 const beds=buildingHousingPlaces(home),shape={x:home.x,z:home.z,w:home.w,d:home.d};
 assert.equal(planHomeFloor(g,0),true);assert.equal(home.renovation.mode,'rebuild');assert.equal(homeStoreys(home),1);assert.equal(buildingHousingPlaces(home),beds);
 assert.equal(planHomeFloor(g,0),false,'no competing floor project');
 drive(g,240,()=>!home.renovation);assert.equal(homeStoreys(home),2);assert.equal(buildingHousingPlaces(home),beds*2);
 assert.deepEqual({x:home.x,z:home.z,w:home.w,d:home.d},shape);assert.equal(validFabricState(g.state),true);
});

test('completed paid upper floor shelters twice as many actual sleepers at its reachable door',()=>{
 const {g,b,u}=fixture();g.tribe(0).age=3;
 const home=g.makeBld('house',b.x,b.z,0);
 g.state.buildings.splice(g.state.buildings.indexOf(b),1,home);g.rebuildWalk();
 const beds=buildingHousingPlaces(home);assert.equal(planHomeFloor(g,0),true);assert.equal(buildingHousingPlaces(home),beds);
 drive(g,240,()=>!home.renovation);
 assert.equal(buildingHousingPlaces(home),2*beds);assert.equal(homeStoreys(home),2);
 // Only the paid house is offered as shelter. The authored camp already
 // completed payment and labour before the occupants are introduced.
 g.state.buildings=[home];g.state.weather='storm';g.rebuildWalk();
 const residents=[u,...Array.from({length:beds*2},()=>g.spawnUnit('worker',home.x+11,home.z,0))];
 for(const actor of residents){actor.order='hold';actor.pillage=-1;actor.jobLock=true;actor.x=home.x+11;actor.z=home.z;actor.shelterId=undefined;}
 for(const actor of residents.slice(0,beds*2)){
  for(let i=0;i<600&&!actor.shelterId;i++){g.navBudget=8;routineRest(g,actor,.1);}
  assert.equal(actor.shelterId,home.id,'resident reached the real upper-floor home');
 }
 const extra=residents.at(-1);assert.equal(routineRest(g,extra,.1),false);assert.equal(extra.shelterId,undefined);
 assert.match(extra.workReason,/No shelter room/);
 const loaded=decodeGame(encodeGame(g));assert.equal(loaded.state.units.filter(p=>p.shelterId===home.id).length,beds*2);
});

test('A paid rebuild above an existing framed second floor adds a third floor and real beds',async()=>{
 const {storeysOf}=await import('../src/game/forces/buildings.ts');
 const {g,b}=fixture();g.tribe(0).age=3;
 const home=g.makeBld('house',b.x,b.z,0);home.storeys=2;
 g.state.buildings.splice(g.state.buildings.indexOf(b),1,home);g.rebuildWalk();
 const beds=buildingHousingPlaces(home)/2;
 assert.equal(planHomeFloor(g,0),true);assert.equal(storeysOf(home),2);
 drive(g,240,()=>!home.renovation);
 assert.equal(storeysOf(home),3);assert.equal(buildingHousingPlaces(home),3*beds);
 g.state.forces={};assert.match(eraUpgradeIssue(g,home.id,'rebuild'),/stone/i);
 home.faced=true;assert.equal(eraUpgradeIssue(g,home.id,'rebuild'),null);
});

// Controlled small economy on native seed terrain. Buildings/initial adult are
// authored before the clock starts, but every foundation and path is surveyed,
// and the strict reload regenerates the same terrain without any override.
function nativeFloorFixture(){
 const g=new Game();g.reset(345,14);g.enterIsland();
 for(const k of ['units','buildings','trees','stones','forage','copper','iron','fish','wildlife'])g.state[k]=[];
 Object.assign(g.state,{campSites:[],autoWorkEnabled:false,nightWork:true,conflict:'quiet',weather:'clear',weatherT:10000,raidT:10000,visitorTimer:1000,birthT:10000});
 g.calamityT=10000;for(const t of g.state.tribes)t.thinkT=10000;
 Object.assign(g.tribe(0),{age:3,wood:240,stone:100,food:1000,foodLots:{provisions:1000},items:{}});g.tribe(0).survival.waterLiters=1000;
 const camp=g.world.camps.find(c=>c.team===0);assert.ok(camp);
 const hallSpot=g.findDryFoundation('townhall',camp.x,camp.z);assert.ok(hallSpot);
 const hall=g.makeBld('townhall',hallSpot.x,hallSpot.z,0);g.state.buildings.push(hall);
 const spot=g.findDryFoundation('house',hall.x+16,hall.z,40);assert.ok(spot);
 const home=g.makeBld('house',spot.x,spot.z,0);g.state.buildings.push(home);
 g.vision.fill(2);g.territory.fill(255);g.rebuildWalk();g.state.paused=false;
 let u;
 for(let i=0;i<32&&!u;i++){
  const a=i*Math.PI/16,x=hall.x+9*Math.cos(a),z=hall.z+9*Math.sin(a);
  if(!g.walkable(x,z))continue;
  const candidate=g.spawnUnit('worker',x,z,0);candidate.order='hold';
  if(g.interactionSpot(candidate,hall)&&g.interactionSpot(candidate,home))u=candidate;
  else g.state.units.pop();
 }
 assert.ok(u,'native ground connects a real adult to the home and its communal supply');
 assert.equal(eraUpgradeIssue(g,home.id,'rebuild'),null);
 return {g,home,u};
}
test('manual upper floor waits for a free builder, stays paused on request, and recovers after strict reload',()=>{
 const {g,home,u}=nativeFloorFixture();
 const beds=buildingHousingPlaces(home),shape={x:home.x,z:home.z,w:home.w,d:home.d},wood=g.tribe(0).wood;
 u.jobLock=true;const start=applyEngineCommand(g,{kind:'begin-era-upgrade',buildingId:home.id,mode:'rebuild'});
 assert.equal(start.accepted,true);assert.match(start.reason,/Waiting for a free adult builder/);
 assert.equal(home.renovation.actorId,null);assert.equal(u.constructionQueue,undefined);assert.equal(g.tribe(0).wood,wood);
 assert.equal(applyEngineCommand(g,{kind:'era-upgrade-pause',buildingId:home.id,paused:true}).accepted,true);
 // Reload an actually paused, never-funded project, not an artificially paid shell.
 const loaded=decodeGame(encodeGame(g)),saved=loaded.state.buildings.find(x=>x.id===home.id),worker=loaded.state.units.find(x=>x.id===u.id);
 assert.ok(loaded.interactionSpot(worker,saved),'the same native frontage remains reachable after reload');
 loaded.state.paused=false;worker.jobLock=false;
 const idleUntil=loaded.state.time+3;drive(loaded,4,()=>loaded.state.time>=idleUntil);
 assert.equal(saved.planPaused,true);assert.equal(saved.renovation.actorId,null);assert.equal(worker.constructionQueue,undefined);
 assert.equal(saved.renovation.paid,false);assert.equal(buildingHousingPlaces(saved),beds);
 worker.jobLock=true;
 assert.equal(applyEngineCommand(loaded,{kind:'era-upgrade-pause',buildingId:saved.id,paused:false}).accepted,true);
 assert.match(saved.renovation.blockedReason,/Waiting for a free adult builder/);
 worker.jobLock=false;
 drive(loaded,240,()=>!saved.renovation);
 assert.equal(saved.fabric.upgrades.length,1);assert.equal(saved.fabric.upgrades[0].makerId,worker.id);
 assert.deepEqual(saved.fabric.upgrades[0].materials,{wood:24,stone:8,plantFibre:0});
 assert.equal(buildingHousingPlaces(saved),beds*2);assert.equal(homeStoreys(saved),2);
 assert.deepEqual({x:saved.x,z:saved.z,w:saved.w,d:saved.d},shape);
 const finished=decodeGame(encodeGame(loaded)).state.buildings.find(x=>x.id===saved.id);
 assert.equal(buildingHousingPlaces(finished),beds*2);assert.deepEqual(finished.fabric,saved.fabric);
});

test('removing the sole extension queue stops automatic reassignment and preserves a paid physical packet for resume',()=>{
 const {g,b,u}=fixture();
 assert.equal(applyEngineCommand(g,{kind:'begin-era-upgrade',buildingId:b.id,mode:'extend',side:'north'}).accepted,true);
 const target=structuredClone(b.renovation.eraChange.target);
 drive(g,120,()=>!!u.housingCargo);
 const packet=structuredClone(u.housingCargo.materials),wood=g.tribe(0).wood,stone=g.tribe(0).stone;
 const position={x:u.x,z:u.z};
 assert.equal(applyEngineCommand(g,{kind:'construction-queue-control',unitId:u.id,action:'remove',siteId:b.id}).accepted,true);
 assert.equal(b.planPaused,true);assert.equal(b.renovation.actorId,null);assert.equal(u.housingCargo,undefined);
 assert.deepEqual(b.renovation.packet,packet);assert.deepEqual(b.renovation.parcel,{kind:'ground',...position});
 assert.equal(b.renovation.paid,true);
 const idleUntil=g.state.time+3;drive(g,4,()=>g.state.time>=idleUntil);
 assert.equal(u.constructionQueue,undefined);assert.equal(b.renovation.actorId,null);assert.deepEqual(b.renovation.packet,packet);
 assert.equal(g.tribe(0).wood,wood);assert.equal(g.tribe(0).stone,stone);
 assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
 assert.equal(applyEngineCommand(g,{kind:'era-upgrade-pause',buildingId:b.id,paused:false}).accepted,true);
 drive(g,300,()=>!b.renovation);
 assert.deepEqual({x:b.x,z:b.z,w:b.w,d:b.d},target);assert.equal(b.fabric.upgrades.length,1);
 assert.deepEqual(b.fabric.upgrades[0].materials,{wood:48,stone:16,plantFibre:0});
 assert.equal(g.tribe(0).wood,wood);assert.equal(g.tribe(0).stone,stone);
 assert.equal(validFabricState(g.state),true);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});
