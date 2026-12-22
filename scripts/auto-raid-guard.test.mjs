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
 const {g,t,hands,hall}=camp(4);
 assert.equal(wantedArmed(g),1);
 tickAutoDefence(g);
 const maker=hands.find(u=>u.weaponWork);assert.equal(maker?.weaponWork.kind,'spear');
 assert.deepEqual([t.wood,t.stone,t.spears],[68,8,0]);
 const p=g.interactionSpot(maker,hall);maker.x=p.x;maker.z=p.z;
 for(let i=0;i<160&&maker.weaponWork;i++){g.state.time+=.5;weaponWorkAI(g,maker,.5);}
 assert.equal(t.spears,1);assert.ok(!maker.weaponWork);
 g.state.time+=11;tickAutoDefence(g);
 const guards=hands.filter(u=>u.militia);assert.equal(guards.length,1);assert.equal(guards[0].order,'hold');
 g.state.time+=31;tickAutoDefence(g);assert.deepEqual([t.spears,t.wood,t.stone],[0,68,8]);
});
test('the early watch requires adequate food, hands, active council and non-peaceful settings',()=>{
 const {g,t,hands}=camp(4);
 delete g.state.fullAutonomy;assert.equal(wantedArmed(g),0);g.state.fullAutonomy=true;
 g.state.conflict='quiet';assert.equal(wantedArmed(g),0);g.state.conflict='balanced';
 g.state.difficulty='super-easy';assert.equal(wantedArmed(g),0);g.state.difficulty='normal';
 hands[0].hp=0;assert.equal(wantedArmed(g),0);hands[0].hp=hands[0].maxHp;
 t.wood=2;tickAutoDefence(g);assert.equal(t.wood,2);
 t.wood=60;t.food=0;t.foodLots={};assert.equal(wantedArmed(g),0);
});
test('the watch repels a visible raid before the emergency horn, stopping at fog or a new player order',()=>{
 const {g,hall,t}=camp();t.spears=1;tickAutoDefence(g);const guard=g.state.units.find(u=>u.militia);assert.ok(guard);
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
