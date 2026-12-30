import {tickVillageDefense,emergencyResponse} from '../src/game/defense.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {tickAutoDefence,wantedArmed,defenceThreat} from '../src/game/autoDefence.ts';
import {weaponWorkAI} from '../src/game/warfare.ts';

function camp(n=6){
 const g=new Game();g.reset(345,2);g.enterIsland();
 g.world.heights.fill(4);Object.assign(g.world,{waterHeights:undefined,rivers:[],waterBodies:[],features:[],ecology:undefined});
 Object.assign(g.state,{units:[],buildings:[],campSites:[{team:0,x:0,z:30}],time:20,difficulty:'normal',conflict:'balanced',autoWorkEnabled:true,fullAutonomy:true,weather:'clear',nightWork:true});
 for(const key of ['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];
 const hall=g.makeBld('townhall',0,30,0);hall.build=1;hall.hp=hall.maxHp;g.state.buildings.push(hall);
 const t=g.tribe(0);Object.assign(t,{wood:70,stone:9,food:600,foodLots:{provisions:600},items:{},spears:0,blades:0,bows:0});
 const hands=Array.from({length:n},(_,i)=>Object.assign(g.spawnUnit('worker',10+i,30,0),{maturesAt:0,job:null,order:'idle'}));
 g.rebuildWalk();g.vision.fill(2);
 return {g,t,hands,hall};
}
test('full autonomy crafts, delivers and equips one real weapon before the first invasion',()=>{
 const {g,t,hands,hall}=camp(10); // one sentry only where he is one of ten or more (the rule in wantedArmed)
 assert.equal(wantedArmed(g),1);
 tickAutoDefence(g);
 const maker=hands.find(u=>u.weaponWork);assert.equal(maker?.weaponWork.kind,'spear');
 assert.deepEqual([t.wood,t.stone,t.spears],[68,8,0]);
 const p=g.interactionSpot(maker,hall);maker.x=p.x;maker.z=p.z;
 for(let i=0;i<160&&maker.weaponWork;i++){g.state.time+=.5;weaponWorkAI(g,maker,.5);}
 assert.equal(t.spears,1);assert.ok(!maker.weaponWork);
 g.state.time+=11;tickAutoDefence(g);
 const guards=hands.filter(u=>u.militia);assert.equal(guards.length,1);assert.equal(guards[0].order,'hold');
 g.state.time+=31;tickAutoDefence(g);assert.deepEqual([t.spears,t.wood,t.stone],[0,66,7]);
 assert.equal(hands.filter(u=>u.weaponWork).length,1,'one spare spear is on the bench, looking ahead (mind/ahead.ts), and no more');
});
test('the early watch requires adequate food, hands, active council and non-peaceful settings',()=>{
 const {g,t,hands}=camp(10);
 delete g.state.fullAutonomy;assert.equal(wantedArmed(g),0);g.state.fullAutonomy=true;
 g.state.conflict='quiet';assert.equal(wantedArmed(g),0);g.state.conflict='balanced';
 g.state.difficulty='super-easy';assert.equal(wantedArmed(g),0);g.state.difficulty='normal';
 hands[0].hp=0;assert.equal(wantedArmed(g),0);hands[0].hp=hands[0].maxHp;
 t.wood=2;tickAutoDefence(g);assert.equal(t.wood,2);
 t.wood=60;t.food=0;t.foodLots={};assert.equal(wantedArmed(g),0);
});
test('the watch repels a visible raid before the emergency horn, stopping at fog or a new player order',()=>{
 const {g,hall,t}=camp(10);t.spears=1;tickAutoDefence(g);const guard=g.state.units.find(u=>u.militia);assert.ok(guard);
 const foe=g.spawnUnit('spearman',hall.x+58,hall.z,3);foe.homeCamp=123;
 assert.equal(defenceThreat(g).level,0);delete foe.homeCamp;
 foe.seaRaid={phase:'retreat'};assert.equal(defenceThreat(g).level,0);foe.seaRaid.phase='raid';
 g.vision.fill(0);assert.equal(defenceThreat(g).level,0);g.vision.fill(2);
 g.state.time++;tickAutoDefence(g);assert.equal(guard.target,foe);assert.equal(guard.order,'attack');
 const before=guard.x;g.combatAI(guard,.2);assert.ok(guard.x>before,'moves to intercept');
 g.vision.fill(0);g.state.time++;tickAutoDefence(g);assert.equal(guard.target,null);assert.equal(guard.order,'hold');
 g.vision.fill(2);g.state.time++;tickAutoDefence(g);assert.equal(guard.target,foe);
 guard.pillage=3;foe.x=hall.x+90;g.state.time++;tickAutoDefence(g);assert.equal(guard.target,foe,'manual attack on the same unit wins');
});
test('a raid never recruits food gatherers, manual orders, a paid artisan, children or a posted guard',()=>{
 const {g,t,hands,hall}=camp();t.spears=3;
 Object.assign(hands[0],{job:'food',order:'gather'});Object.assign(hands[1],{job:'wood',jobLock:true,order:'gather'});
 Object.assign(hands[2],{stationOnArrival:true,order:'hold'});Object.assign(hands[3],{productionProjectId:9});
 Object.assign(hands[4],{order:'move',tx:100});Object.assign(hands[5],{type:'spearman',militia:true,stationOnArrival:true,order:'hold'});
 hands.push(Object.assign(g.spawnUnit('worker',12,35,0),{maturesAt:999}));
 hands.push(Object.assign(g.spawnUnit('worker',14,35,0),{maturesAt:0,foodRole:true,job:null,order:'idle'}));
 g.spawnUnit('spearman',hall.x+58,hall.z,3);
 const before=structuredClone(hands);tickAutoDefence(g);assert.deepEqual(hands,before);assert.deepEqual([t.spears,t.wood,t.stone],[3,70,9]);
});

test('first automatic raid releases borrowed hunters to civilian work but respects manual hunting',()=>{
 const {g,t,hands}=camp(6);
 Object.assign(t,{food:45,foodLots:{provisions:45}});
 for(const u of hands)Object.assign(u,{type:'spearman',militia:true,order:'hold',stationOnArrival:false});
 const manual=hands.at(-1);
 Object.assign(manual,{job:'food',huntOnly:true,jobLock:true,order:'idle'});
 tickAutoDefence(g);
 const borrowed=hands.filter(u=>u!==manual&&u.huntOnly);
 assert.ok(borrowed.length>=2,'planner assigned spare militia to hunting');
 const enemy=g.spawnUnit('spearman',18,30,3);
 enemy.order='attack';enemy.target=borrowed[0];g.state.time+=15;
 tickVillageDefense(g);tickAutoDefence(g);
 assert.ok(borrowed.every(u=>u.emergency?.defending),'responded to first raid');
 enemy.hp=0;g.state.time+=20;
 Object.assign(t,{food:0,foodLots:{}});
 for(const u of [...borrowed,manual])emergencyResponse(g,u,.1);
 tickAutoDefence(g);
 assert.ok(borrowed.every(u=>u.demobilizing||!u.militia),JSON.stringify(borrowed.map(u=>[u.order,u.job,u.huntOnly,u.jobLock,u.emergency?.until])));
 assert.ok(manual.huntOnly&&manual.jobLock&&!manual.demobilizing);
 g.state.paused=false;g.state.raidT=10000;g.state.encounter=undefined;
 for(let i=0;i<300&&borrowed.some(u=>u.demobilizing);i++)g.step(.1);
 assert.deepEqual(g.simulationErrors,[]);
 for(const u of borrowed){
  assert.equal(u.type,'worker',JSON.stringify([u.x,u.z,u.tx,u.tz,u.order,u.workReason,u.stuckT,u.recalled,u.demobilizing,u.carry]));assert.ok(!u.huntOnly&&!u.jobLock&&!u.emergency&&!u.demobilizing);
 }
 assert.ok(manual.huntOnly&&manual.jobLock&&!manual.demobilizing);
 assert.ok(t.spears>=borrowed.length);
 const patch={id:g.id(),kind:'forage',x:15,z:38,y:4,amount:24,maxAmt:24,regenT:0,cropCandidate:'tubers'};
 g.state.forage.push(patch);g.workBoard.reset();
 for(let i=0;i<900&&t.food<1;i++)g.step(.1);
 assert.ok(t.food>=1&&patch.amount<24,JSON.stringify([g.state.time,t.food,patch.amount,borrowed.map(u=>[u.order,u.workReason])]));
 assert.deepEqual(g.simulationErrors,[]);
});

test('automatic hunting ownership survives reload and yields to a later manual order',()=>{
 const {g,t,hands}=camp(6);
 Object.assign(t,{food:45,foodLots:{provisions:45}});
 for(const u of hands)Object.assign(u,{type:'spearman',militia:true,order:'hold',stationOnArrival:false});
 tickAutoDefence(g);
 const hunter=hands.find(u=>u.autoDefenseHunt);
 assert.ok(hunter);
 const loaded=decodeGame(encodeGame(g)),u=loaded.state.units.find(v=>v.id===hunter.id);
 assert.equal(u.autoDefenseHunt,true);
 loaded.interruptMission(u);assert.ok(!u.autoDefenseHunt);
});

test('dehydration releases only missing carriers when remaining workers cannot haul water',async()=>{
 const {initializeSurvival}=await import('../src/game/survivalNeeds.ts');
 const {g,t,hands}=camp(6);
 initializeSurvival(g);t.survival.waterLiters=0;
 for(const u of hands.slice(0,4))Object.assign(u,{type:'spearman',militia:true,order:'hold',stationOnArrival:false});
 hands[4].carry=3;hands[4].carryType='wood';hands[4].order='return';
 hands[5].resting=true;
 tickAutoDefence(g);
 assert.equal(hands.filter(u=>u.demobilizing).length,2);
 assert.equal(hands[4].carry,3);assert.ok(hands[5].resting);
});
test('dehydration counts active water trips and available workers before standing down guards',async()=>{
 const {initializeSurvival}=await import('../src/game/survivalNeeds.ts');
 const {g,t,hands}=camp(6);
 initializeSurvival(g);t.survival.waterLiters=0;
 for(const u of hands.slice(0,4))Object.assign(u,{type:'spearman',militia:true,order:'hold',stationOnArrival:false});
 Object.assign(hands[4],{order:'hold',waterWork:{phase:'returning',liters:3,paused:false}});
 tickAutoDefence(g);
 assert.equal(hands.filter(u=>u.demobilizing).length,0);
 assert.equal(hands[4].waterWork.liters,3);
});
