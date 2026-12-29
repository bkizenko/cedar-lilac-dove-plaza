import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {ensureForcesState} from '../src/game/forces/index.ts';import {touchRoutes} from '../src/game/routeWear.ts';
import {TRAINS,trainsOf,trainKind,seatAt,sanitizeTrains,trackOf,lineOf,railY} from '../src/game/trains.ts';
function world(age=6){
 const g=new Game();g.reset(345,2);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.wildlife=[];g.vision.fill(2);g.waterAt=()=>-10;g.height=()=>4;g.world.heights=g.world.heights.slice();g.state.weather='clear';
 g.state.routeWear={version:1,enabled:true,nextId:2,corridors:[]};ensureForcesState(g.state);g.state.ladderE=1;g.state.autoWorkEnabled=false;
 const pts=[];for(let i=0;i<=20;i++)pts.push(-150+15*i,0);g.state.routeWear.corridors.push({id:1,ax:-150,az:0,bx:150,bz:0,pts,len:300,trips:40,count:10,last:0,byTeam:{0:40},surface:{v:1,team:0,progress:1,need:1,rail:{team:0,progress:1,need:1}}});
 touchRoutes(g);g.state.walkDirty=true;g.rebuildWalk();for(let i=0;i<4;i++){const u=g.spawnUnit('worker',i*3,150,0);u.order='hold';}const h=g.makeBld('townhall',0,170,0);h.build=1;g.state.buildings.push(h);g.state.ended=null;const t=g.tribe(0);t.alive=true;t.food=4000;t.age=age;t.wood=300;t.items={steamEngine:1,pigIron:20,coal:5};return g;}
const run=(g,s,each)=>{g.state.paused=false;for(let i=0;i<s*10;i++){g.step(.1);each?.(i);}};
const walker=(g,x,z,tx,tz)=>{const u=g.spawnUnit('worker',x,z,0);u.order='move';u.tx=tx;u.tz=tz;u.stationOnArrival=true;return u;};
test('a finished line gets one train, paid for once: an engine, iron, timber',()=>{
 const g=world(),t=g.tribe(0);t.items.steamEngine=0;run(g,12);assert.equal(trainsOf(g).length,0,'no engine, no train');t.items.steamEngine=2;run(g,25);assert.equal(trainsOf(g).length,1);assert.equal(t.items.steamEngine,1);assert.equal(t.items.pigIron,20-TRAINS.cost.pigIron);
 const track=trackOf(g,lineOf(g,trainsOf(g)[0]));assert.ok(track.len>290);assert.deepEqual(g.simulationErrors,[]);
});
test('it goes to and fro, burns coal, and stands when there is neither coal nor wood; current moves it without either',()=>{
 const g=world(),t=g.tribe(0),seen=new Set();run(g,90,()=>{const r=trainsOf(g)[0];if(r&&r.v===0&&r.wait>0)seen.add(Math.round(r.at));});assert.equal(seen.size,2,'two stations');assert.ok(t.items.coal<5);
 t.items.coal=0;t.wood=0;trainsOf(g)[0].fire=0;run(g,90);assert.equal(trainsOf(g)[0].held,'fuel');const at=trainsOf(g)[0].at;run(g,20);assert.equal(trainsOf(g)[0].at,at);
 t.age=8;const b=g.makeBld('powerStation',0,120,0);b.build=1;g.state.buildings.push(b);run(g,30);assert.notEqual(trainsOf(g)[0].held,'fuel');assert.equal(trainKind(8),1);
});
test('whoever goes that way rides with his load and gets off at the other end; a short walk is walked',()=>{
 const g=world();run(g,11);const u=walker(g,-136,9,140,10),near=walker(g,-138,14,-90,30);u.carry=9;u.carryType='stone';let rode=false,wrong=false,high=0;run(g,60,()=>{if(u.ride){rode=true;high=Math.max(high,u.y);}if(near.ride)wrong=true;});
 assert.ok(rode,'he took the train');assert.ok(high>railY(g,trackOf(g,lineOf(g,trainsOf(g)[0])),100)+.9,'on the floor of the carriage, not on the ground');assert.equal(wrong,false);assert.equal(u.ride,undefined);assert.ok(u.x>90,'he is over there: '+u.x);assert.deepEqual(g.simulationErrors,[]);
});
test('a ride survives a save, and nobody rides a train that is gone',()=>{
 const g=world();run(g,11);const u=walker(g,-136,9,140,10);let n=0;while(!u.ride&&n++<400)run(g,.1);assert.ok(u.ride);
 const s=JSON.parse(JSON.stringify(encodeGame(g))),h=decodeGame(JSON.parse(JSON.stringify(s)));assert.equal(trainsOf(h).length,1);assert.deepEqual(h.state.units.find(o=>o.id===u.id).ride,u.ride);
 const bad=s.state;bad.trains.list[0].line=77;sanitizeTrains(bad);assert.equal(bad.trains.list.length,0);assert.equal(bad.units.find(o=>o.id===u.id).ride,undefined);
 g.state.routeWear.corridors[0].surface.rail=undefined;run(g,2);assert.equal(trainsOf(g).length,0);assert.equal(u.ride,undefined);
});
test('people on the rails jump aside, and every seat is its own',()=>{
 const g=world();run(g,13);const u=g.spawnUnit('worker',20,0,0);u.order='hold';const hp=u.hp;run(g,30);assert.equal(u.hp,hp);assert.ok(Math.abs(u.z)>1.9,'off the track: '+u.z);
 for(const cars of [1,2,4]){const c=cars>1?cars-1:1,all=new Set();for(let i=0;i<c*TRAINS.seats;i++){const s=seatAt(i,cars);all.add(s.back+':'+s.across);assert.ok(s.back<c*TRAINS.car);}assert.equal(all.size,c*TRAINS.seats);}
});
