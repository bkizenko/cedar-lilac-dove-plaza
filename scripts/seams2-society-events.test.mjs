// L0 seams (claude/DESIGN-languages-civs-settlements.md section 7): every notifySocietyEvent call site fires once
// with the right teams; with no hook registered nothing fires and the actions behave as before.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {registerSocietyEventHook,unregisterExtension,registeredExtensions} from '../src/game/extensions.ts';
import {acceptVisitorTrade} from '../src/game/visitors.ts';
import {performContactAction} from '../src/game/encounters.ts';
import {recordTradeMeeting} from '../src/game/barter.ts';
import {reviewWillingMigrants} from '../src/game/willingMigrants.ts';
import {answerRefugees} from '../src/game/refugees.ts';
import {tickCaptivity} from '../src/game/captivity.ts';
import {supplyApproach} from '../src/game/campAnchor.ts';

const ID='test:seams2';
function listen(){const seen=[];registerSocietyEventHook(ID,(_g,ev)=>seen.push(ev));return seen;}
test.afterEach(()=>unregisterExtension(ID));

function flat(seed=123456){const g=new Game();g.reset(seed,10);g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.waterBodies=[];g.world.waterHeights=undefined;g.world.ecology=undefined;
 g.state.units=[];g.state.buildings=[];for(const k of['trees','stones','forage','fish','wildlife','copper','iron'])g.state[k]=[];g.state.weather='clear';g.vision.fill(2);return g;}
function visitorFixture(){
 const g=flat();g.state.campSites=[{team:0,x:0,z:38}];g.state.buildings.push(g.makeBld('townhall',0,38,0),g.makeBld('warehouse',100,38,0),g.makeBld('townhall',200,38,1));
 for(const t of g.state.tribes)Object.assign(t,{hostile:false,food:200,foodLots:{provisions:200},wood:100,stone:80,copper:80,iron:80,age:2});
 g.rebuildWalk();const stranger=g.spawnUnit('worker',110,38,1),own=g.spawnUnit('worker',109,38,0);const at=supplyApproach(g,stranger,g.state.buildings[1]);
 g.spend(1,{wood:24});Object.assign(stranger,{x:at.x,z:at.z,carry:24,carryType:'wood',visit:{phase:'waiting',wait:0},order:'hold'});Object.assign(own,{x:at.x+1,z:at.z,order:'hold',selected:true});
 return {g,stranger,own};
}

test('hook is registered and removable by id',()=>{listen();assert.ok(registeredExtensions().societyEvents.includes(ID));unregisterExtension(ID);assert.ok(!registeredExtensions().societyEvents.includes(ID));});

test('contact trade with a visitor: one meeting (encounters.ts) and one visitor trade (visitors.ts)',()=>{
 const {g,stranger,own}=visitorFixture();const seen=listen();
 assert.equal(performContactAction(g,'trade',stranger.id,own.id,'visitor:food').accepted,true);
 assert.deepEqual(seen,[{kind:'trade',team:0,other:1,via:'visitor',unitId:stranger.id},{kind:'meeting',team:0,other:1,action:'trade',unitId:stranger.id}]);
});
test('a refused contact action and a refused visitor trade fire nothing',()=>{
 const {g,stranger,own}=visitorFixture();g.tribe(0).food=0;g.tribe(0).foodLots={};const seen=listen();
 assert.equal(performContactAction(g,'trade',stranger.id,own.id,'visitor:food').accepted,false);assert.equal(acceptVisitorTrade(g,stranger.id,'food').accepted,false);assert.deepEqual(seen,[]);
});
test('decline-trade is a meeting without a trade',()=>{
 const {g,stranger}=visitorFixture();stranger.x=3;stranger.z=38;const seen=listen();
 assert.equal(performContactAction(g,'decline-trade',stranger.id).accepted,true);assert.deepEqual(seen,[{kind:'meeting',team:0,other:1,action:'decline-trade',unitId:stranger.id}]);
});

test('trade meeting at a foreign hall (barter.ts)',()=>{
 const g=flat(345);g.state.buildings=[g.makeBld('townhall',0,38,0),g.makeBld('townhall',80,38,1)];g.state.time=100;g.rebuildWalk();
 const u=g.spawnUnit('worker',80,45,0);const e=g.interactionSpot(u,g.state.buildings[1]);u.x=e.x;u.z=e.z;Object.assign(g.tribe(1),{hostile:false,alive:true,trust:0,ally:false,food:500,wood:500});
 for(let i=0;i<10;i++)g.spawnUnit('worker',85+i%3,48+Math.floor(i/3),1);const seen=listen();
 u.hp=0;assert.equal(recordTradeMeeting(g,1,u),undefined);assert.deepEqual(seen,[]);u.hp=40;
 assert.ok(recordTradeMeeting(g,1,u));assert.deepEqual(seen,[{kind:'trade',team:0,other:1,via:'tradeMeeting',unitId:u.id}]);
});

test('willing migrant joins (willingMigrants.ts)',()=>{
 const g=new Game();g.reset(123456);g.enterIsland();g.world.heights.fill(4);g.state.weather='clear';
 const hall=g.makeBld('townhall',0,0,0);const rh=g.makeBld('townhall',60,0,1);g.state.buildings=[hall,rh];g.state.units=[];g.rebuildWalk();g.state.time=1200;
 for(let i=0;i<4;i++)g.spawnUnit('worker',i*2,5,0);Object.assign(g.tribe(0),{food:4000,foodLots:{provisions:4000}});
 for(let i=0;i<8;i++){const u=g.spawnUnit('worker',40+i*2,5,1);u.ageT=20*1800;u.maturesAt=undefined;}
 Object.assign(g.tribe(1),{food:0,foodLots:{},alive:true});for(const o of g.state.tribes)if(o.id!==0&&o.id!==1&&o.id!==3)o.alive=false;g.state.growthPolicy='welcome';g.rebuildWalk();
 const seen=listen();let u=null;for(let w=5;w<400&&!u;w++)u=reviewWillingMigrants(g,w);
 assert.ok(u,'someone comes');assert.deepEqual(seen,[{kind:'joined',team:0,from:1,unitId:u.id,via:'migrant'}]);
});

test('refugees taken in: one joined event per person; turned away fires nothing (refugees.ts)',()=>{
 const g=flat();const hall=g.makeBld('townhall',0,0,0);g.state.buildings=[hall,g.makeBld('townhall',80,0,2)];g.rebuildWalk();
 const party=[0,1].map(i=>{const u=g.spawnUnit('worker',6+i,6,2);u.refugee={home:2,phase:'waiting',year:0};u.foundingJourney={x:hall.x,z:hall.z};return u;});
 const seen=listen();
 const g2=flat();g2.state.buildings=[g2.makeBld('townhall',0,0,0)];const r=g2.spawnUnit('worker',6,6,2);r.refugee={home:2,phase:'waiting',year:0};
 assert.equal(answerRefugees(g2,2,false).ok,true);assert.deepEqual(seen,[]);
 assert.equal(answerRefugees(g,2,true).ok,true);
 assert.deepEqual(seen,party.map(u=>({kind:'joined',team:0,from:2,unitId:u.id,via:'refugee'})));
});

test('an enslaved captive whose people are gone joins as a free villager (captivity.ts); an escape fires nothing',()=>{
 const g=flat(345);g.state.buildings=[g.makeBld('townhall',0,38,0),g.makeBld('townhall',80,38,1)];g.clockState=()=>({period:'Afternoon'});g.rebuildWalk();
 Object.assign(g.tribe(1),{alive:true,hostile:false});const u=g.spawnUnit('worker',8,50,0);u.enslavedFrom=1;u.captivityUnrest=100;u.order='idle';const seen=listen();
 g.tribe(1).alive=false;tickCaptivity(g,1);assert.equal(u.team,0);assert.deepEqual(seen,[{kind:'joined',team:0,from:1,unitId:u.id,via:'captive'}]);
 const v=g.spawnUnit('worker',9,50,0);v.enslavedFrom=1;v.captivityUnrest=100;g.tribe(1).alive=true;seen.length=0;tickCaptivity(g,1);assert.equal(v.team,1,'escaped home');assert.deepEqual(seen,[]);
});

test('a town hall finishing construction fires hallFounded once (sim.ts buildAI)',()=>{
 const g=flat();const home=g.makeBld('townhall',0,0,0);const b=g.makeBld('townhall',100,0,0);b.build=.999;b.hp=b.maxHp;const hut=g.makeBld('hut',20,0,0);hut.build=.999;g.state.buildings=[home,b,hut];g.rebuildWalk();
 const seen=listen();
 for(const site of [hut,b]){const u=g.spawnUnit('worker',site.x+8,site.z,0);const at=g.interactionSpot(u,site);u.x=at.x;u.z=at.z;u.node=site;u.order='build';for(let i=0;i<20&&site.build<1;i++)g.buildAI(u,5);assert.equal(site.build,1);g.buildAI(u,5);}
 assert.deepEqual(seen,[{kind:'hallFounded',team:0,hallId:b.id,via:'built'}]);
});

test('a sea tribe landing fires hallFounded for its new hall (sim.ts landSeaTribe)',()=>{
 const g=new Game();g.reset(1,2);for(const u of g.state.units.filter(u=>u.team===2))u.hp=0;for(const b of g.state.buildings.filter(b=>b.team===2))b.hp=0;g.tribe(2).alive=false;g.state.walkDirty=true;
 const seen=listen();assert.equal(g.landSeaTribe(2),true);
 const hall=g.state.buildings.find(b=>b.team===2&&b.hp>0&&b.type==='townhall');assert.deepEqual(seen,[{kind:'hallFounded',team:2,hallId:hall.id,via:'landed'}]);
});

test('a rival losing its last person fires societyFell once (sim.ts rivalTick)',()=>{
 const g=flat();g.state.buildings=[g.makeBld('townhall',0,0,0),g.makeBld('townhall',100,0,1)];g.tribe(1).alive=true;const seen=listen();
 g.rivalTick(1,.1);g.rivalTick(1,.1);assert.equal(g.tribe(1).alive,false);assert.deepEqual(seen,[{kind:'societyFell',team:1}]);
});

test('with no hook registered the same actions fire nothing and give the same results',()=>{
 assert.deepEqual(registeredExtensions().societyEvents.filter(id=>id===ID),[]); // languages:learning (L2) and civs:events (C2) are registered at import and return at once when their state is absent
 const a=visitorFixture(),b=visitorFixture();const seen=listen();assert.equal(a.g.state.civs,undefined);
 performContactAction(a.g,'trade',a.stranger.id,a.own.id,'visitor:food');unregisterExtension(ID);const n=seen.length;
 performContactAction(b.g,'trade',b.stranger.id,b.own.id,'visitor:food');assert.equal(seen.length,n,'unregistered hook not called');
 assert.deepEqual([b.g.tribe(0).food,b.g.tribe(0).wood,b.stranger.carry],[a.g.tribe(0).food,a.g.tribe(0).wood,a.stranger.carry]);
});
