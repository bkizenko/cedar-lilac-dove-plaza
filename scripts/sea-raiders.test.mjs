// Raiders from the sea: real ships from beyond the map, seen only when in sight, ashore together, home again in the same ships.
import test from 'node:test';import assert from 'node:assert/strict';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {launchFrontierRaid} from '../src/game/frontierRaids.ts';
import {boatCrew} from '../src/game/boats.ts';
import {waterNavigation} from '../src/game/waterNavigation.ts';
import {SEGS} from '../src/game/constants.ts';
import {channel,shape as banks} from './helpers/channel-villages.mjs';
/** The player's village stands on a south coast: open sea to the north-west, out to the edge of the map. */
function shape(g){const size=g.world.size;banks(g);for(let z=0;z<=SEGS;z++)for(let x=0;x<=SEGS;x++){const px=x/SEGS*size-size/2,pz=z/SEGS*size-size/2;if(px<-25&&pz>-8)g.world.heights[z*(SEGS+1)+x]=g.world.waterY-3;}g.rebuildWalk();waterNavigation(g,true);}

function village(){const g=channel();for(let i=0;i<16;i++){const u=g.spawnUnit('worker',-108+i,-36,0);u.order='hold';}
 shape(g);g.state.conflict='dangerous';g.state.time=1200;g.state.raidWave=0;g.tribe(0).food=2000;return g;}
const raiders=g=>g.state.units.filter(u=>u.team===3&&u.hp>0&&u.frontierArrival);
function until(g,seconds,done){const end=g.state.time+seconds;while(g.state.time<end&&!done()){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);return done();}
function raid(g){for(let i=0;i<12;i++){if(!launchFrontierRaid(g))continue;if(raiders(g)[0]?.frontierArrival.ship!==undefined&&[0,1,3].includes(raiders(g)[0].frontierArrival.clan))return;
  g.state.units=g.state.units.filter(u=>u.team!==3);g.state.boats=[];if(g.state.raidCampaign)g.state.raidCampaign.active=false;}
 assert.fail('no raid by sea');}

test('sea-raid: they set out from the edge of the map, unseen and unannounced, and land together',{timeout:240000},()=>{
 let g=village();raid(g);const half=g.world.size/2,all=raiders(g);assert.ok(all.length>=3);
 const ships=g.state.boats.filter(b=>b.team===3);assert.ok(ships.length>=1);for(const b of ships){assert.ok(Math.max(Math.abs(b.x),Math.abs(b.z))>half-30,`starts at ${b.x|0},${b.z|0}`);assert.ok(boatCrew(g,b.id).length<=b.capacity);assert.ok(!g.visibleAt(b.x,b.z));}
 assert.ok(all.every(u=>u.boat&&!u.frontierArrival.seen),'nobody knows yet');
 g=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));shape(g);g.seaT=1e9;g.calamityT=1e9;
 assert.ok(until(g,900,()=>raiders(g).some(u=>u.frontierArrival.seen)),'seen when in sight');
 const first=[];assert.ok(until(g,400,()=>{if(!first.length&&raiders(g).some(u=>!u.boat))first.push(g.state.time);return raiders(g).length>0&&raiders(g).every(u=>!u.boat);}),'all ashore');
 until(g,.3,()=>false);assert.ok(g.state.time-first[0]<60,'ashore together');assert.ok(raiders(g).every(u=>u.frontierArrival.phase==='raid'));assert.ok(g.state.boats.some(b=>b.team===3&&b.hp>0),'the ships wait on the beach');
});
test('sea-raid-home: those who withdraw board the same ships and are gone over the horizon with them',{timeout:240000},()=>{
 const g=village();raid(g);assert.ok(until(g,1200,()=>raiders(g).every(u=>!u.boat&&u.frontierArrival.phase==='raid')));
 for(const u of raiders(g)){u.seaRaid.phase='retreat';u.x=u.frontierArrival.landing.x;u.z=u.frontierArrival.landing.z;u.y=g.height(u.x,u.z);}
 assert.ok(until(g,300,()=>raiders(g).length>0&&raiders(g).some(u=>u.boat?.phase==='aboard')),'aboard again');
 assert.ok(until(g,1200,()=>!raiders(g).length),raiders(g).map(u=>`${u.frontierArrival.phase} ${u.workReason}`).join());assert.equal(g.state.boats.filter(b=>b.team===3).length,0);
});
test('sea-raid-sunk: a ship lost on the way costs lives, and the rest swim ashore without a ship',{timeout:240000},()=>{
 const g=village();raid(g);until(g,20,()=>false);for(const b of g.state.boats)if(b.team===3)b.hp=0;until(g,1,()=>false);const left=raiders(g);assert.ok(left.length>0&&left.every(u=>!u.boat&&u.hp<=u.maxHp*.6));decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
});
