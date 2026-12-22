import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {assignPlacedConstruction,orderConstruction} from '../src/game/construction.ts';
import {availableToPlanner} from '../src/game/workCommitments.ts';
import {freeHand} from '../src/game/autoWool.ts';
import {tickAutoDefence,wantedArmed} from '../src/game/autoDefence.ts';
import {planStoneScout} from '../src/game/autoGrowth.ts';
import {stewardMayUse} from '../src/game/realm/intents.ts';
import {rememberArmingCall,tickArmingCall} from '../src/game/armingCall.ts';

function village(){
 const g=new Game();g.reset(345,2);g.enterIsland();
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;
 g.state.units=[];g.state.buildings=[g.makeBld('townhall',0,38,0)];
 for(const k of ['trees','stones','forage','fish','wildlife'])g.state[k]=[];
 g.state.autoWorkEnabled=true;g.state.fullAutonomy=true;g.state.weather='clear';
 g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};
 Object.assign(g.tribe(0),{food:4000,foodLots:{provisions:4000},wood:400,stone:60});
 g.vision.fill(2);g.rebuildWalk();
 const worker=(x=12)=>{const u=g.spawnUnit('worker',x,38,0);Object.assign(u,{job:null,jobLock:false,order:'idle',maturesAt:0});return u;};
 const site=g.makeBld('hut',26,38,0);site.build=0;g.state.buildings.push(site);g.rebuildWalk();
 return {g,site,worker};
}

test('only a new command to a named worker can supersede their locked gathering job',()=>{
 const {g,site,worker}=village();
 const miner=worker(19),mover=worker(18),builder=worker(17),queued=worker(16),paid=worker(15);
 Object.assign(miner,{order:'gather',job:'stone',jobLock:true});
 Object.assign(mover,{order:'move',stationOnArrival:true,tx:100,tz:90});
 Object.assign(builder,{order:'build',buildOrder:site.id+1});
 queued.constructionQueue={sites:[site.id+2]};
 paid.productionProjectId=25;
 const before=structuredClone(g.state.units);
 assignPlacedConstruction(g,site);g.assignBuilders(site);
 assert.equal(orderConstruction(g,site,[]),false);
 assert.deepEqual(g.state.units,before);
 for(const u of g.state.units){
  assert.equal(availableToPlanner(u),false);
  assert.equal(freeHand(g,u),false);
  assert.equal(stewardMayUse(g,u),false);
 }
 const other=worker(-12);other.order='gather';other.job='wood';
 assignPlacedConstruction(g,site);
 assert.equal(other.buildOrder,site.id);
 assert.equal(miner.jobLock,true);assert.equal(miner.order,'gather');
 assert.equal(orderConstruction(g,site,[miner]),true);
 assert.equal(miner.jobLock,false);assert.equal(miner.buildOrder,site.id);
});

test('a move cancels a pending arms call and the station holds until released',()=>{
 const {g,site,worker}=village(),u=worker();
 g.clearSelect();u.selected=true;g.tribe(0).spears=2;
 rememberArmingCall(g,0,[u.id]);
 g.issueMove(u.x,u.z);g.workerAI(u,1/30);tickArmingCall(g);
 assert.equal(g.state.armingCall,undefined);
 assert.equal(u.order,'hold');assert.equal(u.stationOnArrival,true);
 assert.equal(u.type,'worker');assert.equal(g.tribe(0).spears,2);
 g.setAutoWork(true);assignPlacedConstruction(g,site);
 assert.equal(u.order,'hold');assert.equal(u.buildOrder,undefined);
 g.assignJob('auto');
 assert.equal(u.stationOnArrival,undefined);
 g.assignJob('hold');assert.equal(u.stationOnArrival,true);
 assert.equal(freeHand(g,u),false);
});

test('automatic defence and stone scouting cannot conscript a locked village',()=>{
 const {g,worker}=village();
 g.state.time=12000;g.state.difficulty='hard';
 for(let i=0;i<12;i++)Object.assign(worker(10+i),{order:'gather',job:'wood',jobLock:true});
 g.tribe(0).spears=1;
 assert.ok(wantedArmed(g,0)>0);
 tickAutoDefence(g,0);
 assert.equal(g.tribe(0).spears,1);
 g.tribe(0).stone=0;
 assert.equal(planStoneScout(g),false);
 assert.ok(g.state.units.every(u=>u.job==='wood'&&u.jobLock&&u.order==='gather'&&!u.weaponWork&&!u.militia&&!u.expedition));
});
