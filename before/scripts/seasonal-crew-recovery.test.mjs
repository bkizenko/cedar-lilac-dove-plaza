import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {fieldCrewSlots} from '../src/game/plots.ts';
import {reviewSeasonalFields} from '../src/game/cerealProcessing.ts';
import {farmWork,sowingStillPays} from '../src/game/settlement.ts';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {setPolicyPaused} from '../src/game/realm/index.ts';

function ground(g){
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];
 for(const b of g.state.buildings)b.y=4;
 for(const u of g.state.units)u.y=4;
 g.rebuildWalk();g.vision.fill(2);
}
function makeVillage(time,people,seed=42){
 let g=new Game();g.reset(seed,10);g.enterIsland();
 g.state.units=[];g.state.buildings=[];
 for(const k of ['trees','stones','forage','fish','copper','iron','wildlife'])g.state[k]=[];
 Object.assign(g.state,{time,yearLength:600,autoWorkEnabled:false,advisors:{food:'auto'},weather:'clear',weatherT:10000,raidT:10000,visitorTimer:900,conflict:'quiet',encounter:undefined});
 delete g.state.fullAutonomy;
 for(const t of g.state.tribes)t.thinkT=10000;
 Object.assign(g.tribe(0),{food:450,foodLots:{provisions:450},wood:0,stone:0,seeds:0,cultivated:['grain'],items:{}});
 g.tribe(0).survival.waterLiters=300;
 g.state.campSites=[{team:0,x:0,z:30}];
 const hall=g.makeBld('townhall',0,30,0);
 g.state.buildings.push(hall);
 for(let i=0;i<people;i++){
  const u=g.spawnUnit('worker',-6+i%6*2,35+Math.floor(i/6)*2,0);
  u.order='hold';u.jobLock=false;
 }
 ground(g);
 return g;
}
function field(g,x,z,{large=false,planted=1,tended=1,remaining=0,ripened=false}={}){
 const f=g.makeBld('farm',x,z,0);
 if(large){f.w*=2;f.d*=2;}
 Object.assign(f,{cropType:'grain',cerealProcessingVersion:1,crop:{year:0,kind:'grain',planted,tended,remaining,ripened,sownAt:0,water:1}});
 g.state.buildings.push(f);ground(g);return f;
}
function drive(g,seconds,sample=()=>{}){
 const end=g.state.time+seconds;
 while(g.state.time<end){g.state.paused=false;const before=g.state.time;g.step(.1);assert.ok(g.state.time>before);assert.deepEqual(g.simulationErrors,[]);sample();}
}
function reload(g){const h=decodeGame(encodeGame(g));ground(h);return h;}
function workers(g,f){return g.state.units.filter(u=>u.hp>0&&u.node===f&&u.order==='gather');}

test('Food advisor tends an existing crop after the last sowing window, then carries its real harvest home',()=>{
 let g=makeVillage(884,2);g.state.yearLength=1800;
 let f=field(g,-3,38,{tended:0}),blank=field(g,-15,44,{planted:0,tended:0});
 const id=f.id,people=g.state.units.filter(u=>u.team===0).map(u=>u.id);
 assert.equal(sowingStillPays(g),false);
 drive(g,15);
 const tended=f.crop.tended;
 console.log('late summer tended',tended);
 assert.ok(tended>.025,'late field care must happen even after new sowing stops');
 assert.equal(blank.crop.planted,0,'do not start a doomed late crop');
 g=reload(g);f=g.state.buildings.find(b=>b.id===id);
 drive(g,80);
 assert.ok(g.state.cerealProcessing?.deliveredSheaves>0,'actual autumn delivery');
 assert.ok(f.crop.ripened);
 assert.ok(people.every(id=>g.state.units.some(u=>u.id===id&&u.hp>0)));
 assert.equal(g.state.autoWorkEnabled,false);
});

test('large autumn field staffs several real rows, carries crops, and resumes after a strict reload',()=>{
 let g=makeVillage(410,12,345);
 let f=field(g,17,46,{large:true,remaining:300,ripened:true});
 const id=f.id,slots=fieldCrewSlots(f),people=g.state.units.filter(u=>u.team===0).map(u=>u.id);
 assert.equal(slots,12);
 const stationed=g.state.units[0];stationed.stationOnArrival=true;stationed.jobLock=true;
 const locked=g.state.units[1];locked.jobLock=true;
 let peak=0;
 const start=performance.now();
 const sample=()=>{peak=Math.max(peak,workers(g,f).length);assert.ok(workers(g,f).length<=slots);};
 drive(g,18,sample);
 const pre=g.state.cerealProcessing?.deliveredSheaves??0;
 const mid=f.crop.remaining;
 g=reload(g);f=g.state.buildings.find(b=>b.id===id);
 drive(g,36,sample);
 const delivered=g.state.cerealProcessing?.deliveredSheaves??0;
 console.log(JSON.stringify({peak,pre,mid,delivered,remaining:f.crop.remaining,simSeconds:54,hostSeconds:(performance.now()-start)/1000,residents:g.state.units.filter(u=>u.team===0&&u.hp>0).length}));
 assert.ok(peak>=3,'large field has spare rows and multiple available hands');
 assert.equal(delivered,600,'all 300 standing crop units arrive as 600 actual sheaves');
 assert.equal(g.state.cerealProcessing.harvestedSheaves,delivered,'no duplicated or missing crop');
 assert.ok(people.every(id=>g.state.units.some(u=>u.id===id&&u.hp>0)));
 assert.ok(g.state.units.find(u=>u.id===stationed.id).jobLock);
 assert.ok(g.state.units.find(u=>u.id===locked.id).jobLock);
 assert.equal(g.state.autoWorkEnabled,false);
 assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});

test('one town crew owner honors paused stewards, returning loads, row capacity and released-worker cooldown',()=>{
 const {g,capPeople,farPeople,far}=realmFixture({request:{realmVersion:1},capResidents:6,farResidents:12});
 g.state.time=950;g.state.autoWorkEnabled=false;g.state.advisors={food:'auto'};
 const f=field(g,far.x+10,19,{remaining:40,ripened:true}),scope={kind:'village',hallId:far.id};
 const [manual,carrier,blocked,available]=farPeople;
 Object.assign(manual,{order:'gather',node:f,job:'food',jobLock:true});
 Object.assign(carrier,{order:'gather',node:f,job:'food'});
 farmWork(g,carrier,f,.3);
 assert.ok(carrier.itemCargo.grainSheaves>0);carrier.order='return';
 const cargo=carrier.itemCargo.grainSheaves;
 Object.assign(blocked,{blockedTask:f.id,retryWorkAt:g.state.time+60,profession:'farming'});
 for(const u of farPeople.slice(4))u.jobLock=true;
 assert.ok(setPolicyPaused(g,scope,true).ok);
 assert.equal(reviewSeasonalFields(g),false);
 assert.equal(workers(g,f).length,1);
 assert.ok(setPolicyPaused(g,scope,false).ok);
 g.state.time+=11;
 assert.equal(reviewSeasonalFields(g),true);
 assert.equal(available.node,f);
 assert.equal(workers(g,f).length,2,'manual row plus new assignment, one row reserved for returning carrier');
 assert.notEqual(blocked.node,f);
 assert.ok(capPeople.every(u=>u.node!==f));
 assert.equal(carrier.order,'return');assert.equal(carrier.itemCargo.grainSheaves,cargo);
 g.state.time+=11;assert.equal(reviewSeasonalFields(g),false);
 assert.ok(manual.jobLock);
});

test('starving idle food hands and unsuccessful searches can harvest without pulling someone off a real berry source',()=>{
 const g=makeVillage(335,6,61);
 g.state.autoWorkEnabled=true;g.state.starvationAlarm=true;
 Object.assign(g.tribe(0),{food:0,foodLots:{}});
 const f=field(g,8,40,{remaining:24,ripened:true});
 const [idle,searching,forager,...others]=g.state.units;
 for(const u of g.state.units){u.job='food';u.hunger=63;}
 Object.assign(idle,{order:'idle',node:null});
 Object.assign(searching,{order:'explore',searchJob:'food',node:null});
 const berries={id:g.id(),kind:'forage',x:-5,z:42,y:4,amount:80,maxAmount:80};
 g.state.forage=[berries];Object.assign(forager,{order:'gather',node:berries});
 for(const u of others)u.jobLock=true;
 assert.equal(reviewSeasonalFields(g),true);
 assert.equal(idle.node,f);
 assert.equal(searching.node,f);
 assert.equal(forager.node,berries);
 assert.equal(forager.order,'gather');
 drive(g,35);
 assert.ok(g.state.cerealProcessing?.deliveredSheaves>0);
});
