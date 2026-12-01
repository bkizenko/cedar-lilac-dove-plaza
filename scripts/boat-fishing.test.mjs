import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {SEGS,MAP,HALF} from '../src/game/constants.ts';
import {launchRiverboat,boardRiverboat,riverboatAI,syncRiverboats} from '../src/game/boats.ts';
import {tickBoatFishing,fishFromBoat,boatFishingIssue,boatFishers,BOAT_FISHING_RULES} from '../src/game/boatFishing.ts';
import {dispatchExploration,tickExplorationParties,explorationParties} from '../src/game/explorationParties.ts';
function terrain(g){for(let z=0;z<=SEGS;z++)for(let x=0;x<=SEGS;x++){const p=z/SEGS*MAP-HALF;g.world.heights[z*(SEGS+1)+x]=Math.abs(p)<12?g.world.waterY-1:4;}g.rebuildWalk();}
function fixture(){const g=new Game();g.reset(123456);g.enterIsland();g.state.units=[];g.state.buildings=[];for(const k of['trees','stones','forage','fish','wildlife','copper','iron'])g.state[k]=[];terrain(g);const dock=g.makeBld('dock',0,-15,0);g.state.buildings=[dock];Object.assign(g.tribe(0),{food:1000,wood:100,stone:30});for(let i=0;i<3;i++)g.spawnUnit('worker',i,-17,0);g.rebuildWalk();launchRiverboat(g,dock);const b=g.state.boats[0];boardRiverboat(g,b.id,g.state.units);for(let i=0;i<600;i++){g.state.time+=.1;g.navBudget=30;for(const u of g.state.units)riverboatAI(g,u,.1);syncRiverboats(g);}assert.ok(b.captain);return{g,b};}
const sit=(g,seconds)=>{for(let i=0;i<seconds;i++){g.state.time+=1;tickBoatFishing(g,1);}};
test('hungry people aboard an idle boat fish over the side and eat the catch',()=>{
 const {g,b}=fixture();assert.equal(boatFishingIssue(g,b),null,'idle boat on open water can fish');
 for(const u of g.state.units)u.hunger=200;const before=g.state.units.reduce((n,u)=>n+u.hunger,0);
 sit(g,BOAT_FISHING_RULES.periodSeconds*6);
 const after=g.state.units.reduce((n,u)=>n+u.hunger,0);assert.ok(after<before,`hunger fell ${before} -> ${after}`);
 assert.equal(g.tribe(0).food,1000,'no remote credit to the village stores');});
test('a surveyed fish ground near the boat is a finite stock charged first; surplus is carried home as fish',()=>{
 const {g,b}=fixture();g.state.fish=[{id:9501,kind:'fish',x:b.x+4,z:b.z,y:0,amount:5,maxAmt:8,regenT:0}];
 let caught=0;for(let s=0;s<40&&caught===0;s++)caught=fishFromBoat(g,b,s);
 assert.ok(caught>0);assert.ok(g.state.fish[0].amount<5,'ground stock went down');
 assert.ok(g.state.units.some(u=>u.carryType==='food'&&u.carryFood==='fish'&&u.carry>0),'catch kept aboard as carried fish');
 const total=()=>g.state.units.reduce((n,u)=>n+(u.carryFood==='fish'?u.carry:0),0);for(let s=40;s<400;s++)fishFromBoat(g,b,s);
 assert.ok(total()<=BOAT_FISHING_RULES.carryCap+1e-9,'bounded: nobody hungry and nowhere to stow means no more fishing');});
test('the helm does not fish while the boat is under way, and a fed moving crew does not stop to fish',()=>{
 const {g,b}=fixture();const helm=g.state.units.find(u=>u.id===b.captain);helm.order='move';helm.tx=b.x+50;helm.tz=b.z;
 assert.ok(!boatFishers(g,b).includes(helm));assert.match(boatFishingIssue(g,b)||'',/Under way/);
 g.state.units.find(u=>u!==helm).hunger=100;assert.equal(boatFishingIssue(g,b),null,'hungry passengers fish while the helm rows');});
test('no fishing on dry land or with nobody aboard',()=>{const {g,b}=fixture();for(const u of g.state.units)u.boat=undefined;assert.match(boatFishingIssue(g,b)||'',/Nobody aboard/);});
test('a sea exploration party fishes from its boat at sea',()=>{
 const g=new Game();g.reset(123456,3);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.forage=[];g.state.wildlife=[];g.state.fish=[];terrain(g);
 g.state.buildings.push(Object.assign(g.makeBld('townhall',0,-60,0),{build:1}),Object.assign(g.makeBld('dock',0,-15,0),{build:1}));for(let i=0;i<9;i++)g.spawnUnit('worker',6+i,-58,0);Object.assign(g.tribe(0),{food:400});
 g.clockState=()=>({period:'Morning'});g.state.weather='clear';
 const r=dispatchExploration(g,{mode:'sea',members:g.state.units.slice(0,3).map(u=>u.id),provisions:4});assert.equal(r.accepted,true,r.reason);
 const p=explorationParties(g)[0];for(let i=0;i<200;i++){g.state.time+=1;tickExplorationParties(g,1);}
 assert.ok(p.foraged.fish>0,'fish caught from the boat');});
