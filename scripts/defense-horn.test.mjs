import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {defenseMobilizationStatus} from '../src/game/defense.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
function fixture(){const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.units=[];g.state.buildings=[g.makeBld('hut',0,40,0)];for(const k of ['trees','stones','copper','iron','forage','fish','wildlife'])g.state[k]=[];g.state.autoWorkEnabled=false;g.state.conflict='quiet';g.state.visitorTimer=900;g.state.weather='clear';g.state.weatherT=10000;Object.assign(g.tribe(0),{spears:2,bows:1,blades:1});g.rebuildWalk();g.vision.fill(2);return g;}
function resident(g,x,z=30){const u=g.spawnUnit('worker',x,z,0);u.y=4;u.order='hold';u.jobLock=true;return u;}
function drive(g,seconds,until=()=>false){const end=g.state.time+seconds;let n=0;while(g.state.time<end&&!until()&&n++<20000){g.state.paused=false;g.step(.1);}assert.ok(n<20000);assert.deepEqual(g.simulationErrors,[]);}
function detail(g){return JSON.stringify({time:g.state.time,stock:{spear:g.tribe(0).spears,bow:g.tribe(0).bows,blade:g.tribe(0).blades},units:g.state.units.map(u=>({id:u.id,type:u.type,x:u.x,z:u.z,order:u.order,hp:u.hp,emergency:u.emergency,reason:u.workReason})),errors:g.simulationErrors});}
test('dedicated horn mobilizes within70m and adults physically fetch finite weapons while children/injured shelter',()=>{const g=fixture(),adults=[resident(g,30),resident(g,-28),resident(g,48),resident(g,-50)],child=resident(g,7,42),injured=resident(g,-7,42),far=resident(g,100);child.maturesAt=360;injured.hp=injured.maxHp*.2;const hp=adults.map(u=>u.hp),weapons=g.tribe(0).spears+g.tribe(0).bows+g.tribe(0).blades;const response=g.soundDefenseHorn();assert.equal(response.ready,4);assert.equal(response.vulnerable,2);assert.equal(far.emergency,undefined);assert.ok(adults.every(u=>u.type==='worker'),'remote stock cannot equip people instantly');drive(g,30,()=>adults.every(u=>u.militia)&&child.shelterId&&injured.shelterId);assert.ok(adults.every(u=>u.militia),detail(g));assert.equal(g.tribe(0).spears+g.tribe(0).bows+g.tribe(0).blades,0);assert.equal(defenseMobilizationStatus(g).weaponsTaken,weapons);assert.deepEqual(adults.map(u=>u.hp),hp);assert.equal(child.shelterId,g.state.buildings[0].id);assert.equal(injured.shelterId,g.state.buildings[0].id);drive(g,80,()=>adults.every(u=>!u.militia));assert.ok(adults.every(u=>!u.militia),detail(g));assert.equal(g.tribe(0).spears,2);assert.equal(g.tribe(0).bows,1);assert.equal(g.tribe(0).blades,1);});
test('visible village intruders trigger all nearby healthy adults, tool defense after stock runs out, and eventual standdown',()=>{const g=fixture();Object.assign(g.tribe(0),{spears:1,bows:0,blades:0});const people=[resident(g,0),resident(g,15),resident(g,-20),resident(g,65)],enemy=g.spawnUnit('spearman',22,30,3);enemy.y=4;enemy.order='hold';drive(g,1);assert.ok(people.every(u=>u.emergency),detail(g));assert.ok(people.some(u=>u.militia));assert.equal(g.tribe(0).spears,0);assert.ok(people.some(u=>u.type==='worker'&&u.emergency.defending));assert.ok(defenseMobilizationStatus(g).automaticAlarms>=1);enemy.hp=0;drive(g,90,()=>people.every(u=>!u.emergency&&!u.militia));assert.ok(people.every(u=>!u.emergency&&!u.militia),detail(g));assert.equal(g.tribe(0).spears,1);});
test('horn preserves distant expeditions and local ongoing guard duties until actual intruders threaten the village',()=>{const g=fixture(),guard=resident(g,15),traveler=resident(g,60),far=resident(g,120);guard.escortId=999;traveler.expedition={food:8,returning:false,forage:0};traveler.order='explore';far.expedition={food:8,returning:false,forage:0};far.order='explore';g.soundDefenseHorn();assert.equal(guard.emergency,undefined);assert.equal(traveler.emergency,undefined);assert.equal(far.emergency,undefined);assert.equal(guard.escortId,999);const enemy=g.spawnUnit('spearman',20,30,3);enemy.y=4;enemy.order='hold';drive(g,1);assert.ok(guard.emergency);assert.equal(guard.escortId,999);assert.equal(far.emergency,undefined);assert.ok(far.expedition);});
test('a saved rally continues physical arming after reload and reusing Game resets alarm timing and metrics',()=>{let g=fixture();const u=resident(g,60),id=u.id;g.soundDefenseHorn();drive(g,.5);assert.equal(u.type,'worker');g=decodeGame(encodeGame(g));g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];for(const u of g.state.units)u.y=4;for(const b of g.state.buildings)b.y=4;g.rebuildWalk();const loaded=g.state.units.find(u=>u.id===id);drive(g,18,()=>loaded.militia);assert.equal(loaded.militia,true,detail(g));g.reset(42,10,{size:1040,layout:'pangaea'});assert.equal(defenseMobilizationStatus(g).hornCalls,0);});
test('temporary defense returns borrowed weapons before resuming an existing queued loaded Explore order',()=>{const g=fixture(),u=resident(g,15);u.selected=true;u.carry=3;u.carryType='stone';const stone=g.tribe(0).stone,spears=g.tribe(0).spears;g.vision.fill(0);g.updateVision();g.issueExplore();/* E1 (6302aa5): a loaded Explore keeps going and forages; it no longer queues an unload first, so exploreAfterDelivery stays unset */assert.ok(u.exploreAfterDelivery===undefined||u.exploreAfterDelivery===true);g.soundDefenseHorn();drive(g,100,()=>u.expedition&&u.order==='explore');assert.equal(u.exploreAfterDelivery,undefined,detail(g));assert.ok(!u.militia,detail(g));assert.equal(g.tribe(0).spears,spears);});
import {tickVillageDefense} from '../src/game/defense.ts';
test('manual villages sound the alarm before visible raiders reach homes, ignoring prisoners and fog',()=>{
 const g=fixture(),adult=resident(g,0),raider=g.spawnUnit('spearman',42,30,3);
 g.vision.fill(0);tickVillageDefense(g);assert.ok(!adult.emergency);
 g.state.time+=1;g.vision.fill(2);raider.prisoner=true;tickVillageDefense(g);assert.ok(!adult.emergency);
 g.state.time+=1;raider.prisoner=false;tickVillageDefense(g);assert.ok(adult.emergency?.defending);
});
test('automatic alarm sends the far side of the village to intercept without recalling distant workers',()=>{
 const g=fixture(),adult=resident(g,-54),injured=resident(g,-20),far=resident(g,-110);
 injured.hp=injured.maxHp*.25;
 const enemy=g.spawnUnit('spearman',60,30,3);enemy.y=4;enemy.order='hold';
 tickVillageDefense(g);
 assert.equal(adult.emergency?.rush,true);assert.equal(adult.target,enemy);
 assert.equal(injured.emergency?.defending,false);assert.equal(far.emergency,undefined);
 g.step(.1);assert.equal(adult.order,'attack');assert.equal(adult.target,enemy);
 assert.ok(adult.x>-54);assert.notEqual(injured.order,'attack');
});
test('incoming raiders advance and exchange blows with automatically mobilized residents',()=>{
 const g=fixture(),people=[resident(g,0),resident(g,4),resident(g,-5)];
 const band=[-2,0,2].map(offset=>{
  const r=g.spawnUnit('spearman',44,30+offset,3);r.y=4;
  r.seaRaid={x:96,z:r.z,goalX:0,goalZ:30,phase:'raid',thinkAt:0,departAt:480};
  r.order='move';return r;
 });
 drive(g,35,()=>band.some(r=>r.hp<r.maxHp));
 assert.ok(band.some(r=>r.x<40),detail(g));
 assert.ok(people.some(u=>u.x>6),detail(g));
 assert.ok(band.some(r=>r.hp<r.maxHp),detail(g));
});
test('a 24-person band closes with the village at 32x and both sides fight without player input',()=>{
 const g=fixture();g.state.autoWorkEnabled=true;g.state.speed=32;g.state.paused=false;
 const residents=Array.from({length:28},(_,i)=>resident(g,i%7-3,25+Math.floor(i/7)*2));
 const band=Array.from({length:24},(_,i)=>{
  const r=g.spawnUnit('spearman',50+Math.floor(i/6)*2,24+i%6*2,3);r.y=4;
  r.seaRaid={x:96,z:r.z,goalX:0,goalZ:30,phase:'raid',thinkAt:0,departAt:480};
  r.order='move';return r;
 });
 let defending=0;
 for(let i=0;i<50;i++){
  g.step(1/30);assert.equal(g.state.paused,false);
  defending=Math.max(defending,residents.filter(u=>u.emergency?.defending&&u.order==='attack').length);
  if(band.some(r=>r.hp<r.maxHp)&&residents.some(u=>u.hp<u.maxHp))break;
 }
 const report=JSON.stringify({defending,advanced:band.filter(r=>r.x<45).length,wounded:band.filter(r=>r.hp<r.maxHp).length,hit:residents.filter(u=>u.hp<u.maxHp).length});
 assert.deepEqual(g.simulationErrors,[]);assert.ok(defending>=20,report);
 assert.ok(band.filter(r=>r.x<45).length>=18,report);
 assert.ok(band.some(r=>r.hp<r.maxHp)&&residents.some(u=>u.hp<u.maxHp),report);
});
test('18 healthy adults against five spearmen at a flat camp',()=>{
 const g=fixture();g.state.autoWorkEnabled=true;g.state.paused=false;
 const adults=Array.from({length:18},(_,i)=>resident(g,i%6-3,26+Math.floor(i/6)*2));
 const band=Array.from({length:5},(_,i)=>{
  const r=g.spawnUnit('spearman',42,26+i*2,3);r.y=4;
  r.seaRaid={x:96,z:r.z,goalX:0,goalZ:30,phase:'raid',thinkAt:0,departAt:480};
  r.order='move';return r;
 });
 let armed=0,defending=0;
 for(let i=0;i<600&&!g.state.ended&&band.some(u=>u.hp>0&&u.seaRaid?.phase==='raid');i++){
  g.step(.1);
  defending=Math.max(defending,adults.filter(u=>u.emergency?.defending).length);
  armed=Math.max(armed,adults.filter(u=>u.militia).length);
 }
 const alive=adults.filter(u=>u.hp>0).length;
 console.log({alive,armed,defending,raiders:band.filter(u=>u.hp>0).length,retreat:band.filter(u=>u.seaRaid?.phase==='retreat').length});
 // Owner, 24 December 13:16: five raiders do not empty the village; about two to one answer, more if it goes badly. (Was: all 18.)
 assert.deepEqual(g.simulationErrors,[]);assert.ok(defending>=8&&defending<=18,'answered '+defending);assert.ok(armed>0);assert.ok(alive>0);assert.ok(band.every(r=>r.hp<=0||r.seaRaid?.phase==='retreat'));
});
test('armed adults on local posts join a raid without a horn, as many as it takes',()=>{
 const g=fixture();g.state.autoWorkEnabled=true;
 const guards=Array.from({length:18},(_,i)=>{
  const u=g.spawnUnit('spearman',-15+i%6,26+Math.floor(i/6)*2,0);
  Object.assign(u,{militia:true,order:'hold',stationOnArrival:true,y:4});return u;
 });
 const enemy=g.spawnUnit('spearman',46,30,3);enemy.order='hold';enemy.y=4;
 tickVillageDefense(g);g.step(.1);
 const gone=guards.filter(u=>u.emergency?.defending&&u.target===enemy&&u.order==='attack').length;assert.ok(gone>=3&&gone<=6,`owner 26 Dec: as many as it takes, not all eighteen against one: ${gone} `+detail(g));
});
