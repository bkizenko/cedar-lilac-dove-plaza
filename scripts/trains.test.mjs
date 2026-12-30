import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {ensureForcesState} from '../src/game/forces/index.ts';import {touchRoutes} from '../src/game/routeWear.ts';
import {TRAINS,trainsOf,trainKind,seatAt,sanitizeTrains,trackOf,lineOf,railY,trainBeside,board,drive,drives,stepDown,sitDown,walkAboard,placeAboard,toGo} from '../src/game/trains.ts';
function world(age=6){
 const g=new Game();g.reset(345,2);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.wildlife=[];g.vision.fill(2);g.waterAt=()=>-10;g.height=()=>4;g.world.heights=g.world.heights.slice();g.state.weather='clear';
 g.state.routeWear={version:1,enabled:true,nextId:2,corridors:[]};ensureForcesState(g.state);g.state.ladderE=1;g.state.autoWorkEnabled=false;
 const pts=[];for(let i=0;i<=20;i++)pts.push(-150+15*i,0);g.state.routeWear.corridors.push({id:1,ax:-150,az:0,bx:150,bz:0,pts,len:300,trips:40,count:10,last:0,byTeam:{0:40},surface:{v:1,team:0,progress:1,need:1,rail:{team:0,progress:1,need:1}}});
 touchRoutes(g);g.state.walkDirty=true;g.rebuildWalk();for(let i=0;i<4;i++){const u=g.spawnUnit('worker',i*3,150,0);u.order='hold';}const h=g.makeBld('townhall',0,170,0);h.build=1;g.state.buildings.push(h);g.state.ended=null;const t=g.tribe(0);t.alive=true;t.food=4000;t.age=age;t.wood=300;t.items={steamEngine:1,pigIron:20,coal:5};return g;}
import {takeHand,handOf} from '../src/game/fighterHands.ts';import {TrainPace} from '../src/scene/trainPace.ts';import {trainHeard,trainBeat,trainLoud} from '../src/game/trainSound.ts';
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

test('in person: into the cab, off with W, stop anywhere with S, down where she stands; the end of the line stops her by itself',()=>{
 const g=world();run(g,11);const t=trainsOf(g)[0],u=g.spawnUnit('worker',-130,3,0);const mine=()=>{const h=handOf(u)??takeHand(g,u);h.at=g.state.time;};mine();
 u.x=-150+0.1;u.z=60;assert.equal(trainBeside(g,u),null,'too far');const k=trackOf(g,lineOf(g,t));void k;
 for(let x=-150;x<-90&&!trainBeside(g,u)?.cab;x+=1){u.x=x;u.z=3;}const s=trainBeside(g,u);assert.ok(s?.cab,'by the engine one may drive');assert.ok(board(g,u,s.train,true));assert.ok(drives(u,t));
 run(g,20,mine);assert.equal(t.v,0,'she waits for the lever');drive(u,t,1);run(g,6,()=>{mine();drive(u,t,1);});assert.ok(t.v>8);const x=u.x;run(g,1,()=>{mine();drive(u,t,1);});assert.ok(Math.abs(u.x-x)>7,'the driver goes with her');assert.equal(stepDown(g,u),false,'nobody jumps off');
 run(g,8,()=>{mine();drive(u,t,-1);});assert.equal(t.v,0);const at=t.at;assert.ok(toGo(g,t)>20,'in the open');run(g,5,()=>{mine();drive(u,t,0);});assert.equal(t.at,at);
 run(g,60,()=>{mine();drive(u,t,1);});assert.equal(t.v,0);assert.equal(t.way,-1,'at the end, and the lever is held: she does not turn back by herself');const end=t.at;drive(u,t,0);run(g,2,()=>{mine();drive(u,t,1);});assert.ok(t.at<end);
 run(g,6,()=>{mine();drive(u,t,-1);});assert.ok(stepDown(g,u));assert.equal(u.ride,undefined);assert.equal(drives(u,t),false);assert.ok(Math.abs(u.y-4)<.6,'on the ground');run(g,25);assert.ok(Math.abs(t.at-end)>5,'she goes on without him');assert.deepEqual(g.simulationErrors,[]);
});
test('in person: a seat in the carriage, up and down the aisle, and out at the station; left alone he gets off like everybody',()=>{
 const g=world();run(g,11);const t=trainsOf(g)[0],u=g.spawnUnit('worker',-140,3,0),mine=()=>{(handOf(u)??takeHand(g,u)).at=g.state.time;};mine();u.x=-142;u.z=3;const s=trainBeside(g,u);assert.equal(s?.cab,false);assert.ok(board(g,u,s.train,false));
 const was=placeAboard(u).back;walkAboard(u,t,3,0);assert.ok(placeAboard(u).back>was+2.9);walkAboard(u,t,0,5);assert.ok(Math.abs(placeAboard(u).across)<=.71);for(let i=0;i<60;i++)walkAboard(u,t,1,0);assert.ok(placeAboard(u).back<t.cars*TRAINS.car);
 run(g,40,mine);assert.ok(u.ride,'the player stays aboard until he steps off');sitDown(u);let off=false;run(g,60,()=>{if(!u.ride)off=true;});assert.ok(off);assert.deepEqual(g.simulationErrors,[]);
});
test('the picture runs evenly between two tidings, and catches up without a jump',()=>{
 const g={state:{paused:false,speed:1}},p=new TrainPace(),t={id:1,at:100,way:1,v:20};let last=p.where(g,t,0),worst=0,least=9;
 for(let i=1;i<240;i++){const now=i*16.7;if(i%20===0)t.at=100+20*(now-40)/1000;const w=p.where(g,t,now);if(i>40){worst=Math.max(worst,w-last);least=Math.min(least,w-last);}last=w;}
 assert.ok(worst<.45&&least>.22,`${least} to ${worst} m a picture, .33 is even`);g.state.paused=true;const a=p.where(g,t,240*16.7);for(let i=1;i<120;i++)p.where(g,t,(240+i)*16.7);assert.ok(Math.abs(p.where(g,t,361*16.7)-t.at)<.2,'stands where the world has it'+a);
});
test('it is heard near by, more beats the faster it goes but never a rattle, and not at all far off',()=>{
 const g=world();run(g,18);g.vision.fill(2);const near=trainHeard(g,{x:-120,z:10,yaw:0,dist:2}),far=trainHeard(g,{x:-120,z:400,yaw:0,dist:2});assert.ok(near&&near.near<22,JSON.stringify(near));assert.equal(far,null);assert.ok(Math.abs(trainLoud(8)-1)<.01&&trainLoud(80)<.2);assert.ok(trainBeat(4)>trainBeat(2));for(let v=0;v<40;v++)assert.ok(trainBeat(v)<=17);
});

test('trees that come back beside the line are felled into the stores, those farther off stay',()=>{
 const g=world();run(g,11);assert.equal(trainsOf(g).length,1);const tree=(z)=>({id:g.id(),kind:'tree',x:20,z,y:4,amount:30,max:30,r:1});const near=tree(4),far=tree(12);g.state.trees=[near,far];const w=g.tribe(0).wood;run(g,65);assert.equal(near.amount,0);assert.ok(far.amount>=30);assert.ok(g.tribe(0).wood>w+10);assert.deepEqual(g.simulationErrors,[]);
});
import {gapOf,RAIL_WAR} from '../src/game/railWar.ts';
const rail=g=>g.state.routeWear.corridors[0];
const raiders=(g,x,z,n)=>Array.from({length:n},(_,i)=>{const u=g.spawnUnit('spearman',x+i*.8,z,3);u.order='hold';u.frozen=true;return u;});
test('enemies by the line tear up a rail; the train stops before it, waits while they are there, then her men mend it and she goes on',()=>{
 const g=world();run(g,12);const t=trainsOf(g)[0],foes=raiders(g,60,2.5,5);let n=0;while(gapOf(rail(g))===undefined&&n++<400){for(const [i,u] of foes.entries()){u.x=60+i*.8;u.z=2.5;}run(g,.1);}
 assert.ok(gapOf(rail(g))!==undefined,'torn up');assert.ok(g.state.time<60);
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.equal(gapOf(back.state.routeWear.corridors[0]),gapOf(rail(g)),'known after a save');
 const L=TRAINS.engine+t.cars*TRAINS.car;run(g,40,()=>{for(const [i,u] of foes.entries()){u.x=60+i*.8;u.z=2.5;u.hp=u.maxHp;}});
 assert.equal(t.held,'rail');assert.equal(t.v,0);const nose=t.way>0?t.at+L:t.at;assert.ok(Math.abs(nose-gapOf(rail(g)))>2&&Math.abs(nose-gapOf(rail(g)))<RAIL_WAR.halt+1,'before the gap: '+nose+' '+gapOf(rail(g)));
 for(const u of foes)u.hp=0;const iron=g.tribe(0).items.pigIron;run(g,RAIL_WAR.mend+6);assert.equal(gapOf(rail(g)),undefined);assert.equal(g.tribe(0).items.pigIron,iron-RAIL_WAR.metal);const at=t.at;run(g,6);assert.notEqual(t.at,at,'under way again');assert.deepEqual(g.simulationErrors,[]);
});
test('a rail lifted right in front of a fast train wrecks her; nobody aboard is killed by it; our own people never harm their line',()=>{
 const g=world();run(g,12);const mates=Array.from({length:8},(_,i)=>{const u=g.spawnUnit('spearman',40+i,2.6,0);u.order='hold';return u;});run(g,25);assert.equal(gapOf(rail(g)),undefined);void mates;
 const t=trainsOf(g)[0];let n=0;while(!(t.v>12)&&n++<900)run(g,.1);const nose=t.way>0?t.at+TRAINS.engine+t.cars*TRAINS.car:t.at;const u=g.spawnUnit('worker',0,0,0);u.ride={train:t.id,seat:0};rail(g).surface.rail.gap=nose+t.way*6;run(g,.3);
 assert.equal(trainsOf(g).length,0);assert.ok(u.hp>0&&u.hp<u.maxHp);assert.equal(u.ride,undefined);assert.deepEqual(g.simulationErrors,[]);
});
