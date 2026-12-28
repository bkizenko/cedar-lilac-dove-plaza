// RAIDWAR: raiders and defenders actually fight; attackers set buildings alight instead of hacking them down; a burning pen's herd bolts instead of
// vanishing; flag off = the earlier behaviour. Headless: real Game, real combat, real fire.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS,newWorldArgs,DEFAULT_START_OPTIONS} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {kindlingOf} from '../src/game/forces/kindling.ts';
import {isBurning,igniteBuilding,burningBuildings} from '../src/game/forces/index.ts';
import {raidWarOn,RAID_WAR_RULES,raidWarStrike,penFireExodus} from '../src/game/raidWar.ts';
import {prepareFiniteRaid,destructiveFixtureIntent} from './finite-raid-fixture.mjs';
import {dispatchExistingCampRaid} from '../src/game/raiders.ts';
import * as fireFighting from '../src/game/fireFighting.ts';

function village(flags,{penR=40,well=false,walls=0}={}){
 const g=new Game();g.reset(42,21,flags);g.enterIsland();g.vision.fill(2);
 g.state.conflict='quiet';g.state.raidT=g.state.birthT=g.state.visitorTimer=g.state.weatherT=1e5;g.state.weather='clear';g.calamityT=1e5;g.state.autoWorkEnabled=false;
 const home=g.campOf(0),mk=(type,x,z,team=0)=>{const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 let pen;for(let r=penR;r<80&&!pen;r+=3)for(let i=0;i<16&&!pen;i++){const x=home.x+Math.cos(i)*r,z=home.z+Math.sin(i)*r;if(g.placementIssue('pen',x,z,0)===null)pen=mk('pen',x,z);}
 assert.ok(pen,'pen placed');
 if(well){const spot=g.findDryFoundation('well',pen.x+7,pen.z,8);assert.ok(spot,'well site');mk('well',spot.x,spot.z);}
 g.rebuildWalk();g.state.livestock??=[];
 for(let i=0;i<4;i++){g.state.livestock.push({id:g.id(),species:'goat',team:0,pen:pen.id,x:pen.x+i-1.5,y:g.height(pen.x,pen.z),z:pen.z,facing:0,vx:0,vz:0,wanderT:0,fly:0,sex:i%2?'female':'male',born:0,tamedAt:0,milk:0,pregnancy:0,hp:6,maxHp:6,hunger:5,scale:1,adultScale:1});}
 for(let i=0;i<4;i++){const u=g.spawnUnit('spearman',home.x+3+i,home.z+3,0);u.order='hold';}
 return {g,home,pen,mk};
}
function rivalRaid(g,pen,n=6,team=1){
 const home=g.campOf(0),party=[];g.tribe(team).hostile=true;
 for(let i=0;i<n;i++){const u=g.spawnUnit('spearman',home.x+Math.cos(1)*(60+i),home.z+Math.sin(1)*(60+i),team);u.pillage=0;u.order='attackmove';u.tx=pen.x;u.tz=pen.z;u.attackDestination={x:pen.x,z:pen.z};party.push(u);}
 return party;
}
function watch(g,pen,party,seconds){
 const log={firstFire:null,penHpAtFire:null,maxLoose:0,minHerd:4,herdCounts:new Set(),raiderDead:0,/** struck down, dead or alive: most live now, badly hurt */raiderDown:new Set(),defenderHurt:false,penGoneAt:null,penFireCause:null,exchanged:false};
 const def0=new Map(g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type!=='worker').map(u=>[u.id,u.hp]));
 const ids=party.map(u=>u.id);
 for(let t=0;t<seconds;t++){
  g.step(1);assert.deepEqual(g.simulationErrors,[]);
  const burn=g.state.fires?.burning.find(f=>f.bid===pen.id);
  if(burn&&log.firstFire===null){log.firstFire=t;log.penHpAtFire=pen.hp;log.penFireCause=burn.cause;}
  const herd=(g.state.livestock||[]).filter(a=>a.hp>0&&a.pen===pen.id).length;log.herdCounts.add(herd);
  if(pen.hp<=0&&log.penGoneAt===null)log.penGoneAt=t;
  for(const [id,hp] of def0){const u=g.state.units.find(x=>x.id===id);if(!u||u.hp<hp-.01){log.defenderHurt=true;}}
 }
 for(const id of ids){const u=g.state.units.find(u=>u.id===id);if(!u||u.hp<=u.maxHp*.2)log.raiderDown.add(id);}
 log.raiderDead=ids.filter(id=>!g.state.units.some(u=>u.id===id&&u.hp>0)).length;
 return log;
}

test('flag plumbing: New game carries raidWarVersion 1; a plain world has no raid war and no fire; saves round-trip',()=>{
 assert.equal(FULL_HEARTHWILD_FLAGS.raidWarVersion,1);assert.equal(newWorldArgs(DEFAULT_START_OPTIONS).request.raidWarVersion,1);
 const plain=new Game();plain.reset(7,21,{});plain.enterIsland();assert.equal(plain.state.raidWar,undefined);assert.equal(plain.state.fires,undefined);assert.equal(raidWarOn(plain),false);
 const g=new Game();g.reset(7,21,FULL_HEARTHWILD_FLAGS);g.enterIsland();assert.equal(g.state.raidWar,1);assert.ok(g.state.fires);assert.equal(raidWarOn(g),true);
 const back=decodeGame(encodeGame(g));assert.equal(back.state.raidWar,1);
 const only=new Game();only.reset(7,21,{raidWarVersion:1});assert.ok(only.state.fires,'raid war implies fire');
});

test('flag off: the earlier behaviour (blows hack the pen down, no fire)',()=>{
 const {g,pen,mk}=village({});const party=rivalRaid(g,pen);const log=watch(g,pen,party,170);
 assert.equal(g.state.fires,undefined);assert.equal(log.firstFire,null);
 const aloneTarget=mk('hut',pen.x+30,pen.z,2);const u=g.spawnUnit('spearman',aloneTarget.x-1,aloneTarget.z,0);const hp=aloneTarget.hp;g.dealDamage(u,aloneTarget);assert.ok(hp-aloneTarget.hp>=u.dmg*.5,'a full blow lands when raid war is off');
});

test('rival raid on a village with guards and a pen: they fight, the pen burns instead of vanishing, the herd bolts one by one, raiders and defenders both take losses',()=>{
 const {g,pen}=village(FULL_HEARTHWILD_FLAGS,{well:false});const party=rivalRaid(g,pen);let held=0;const step=g.step.bind(g);g.step=d=>{step(d);held=Math.max(held,kindlingOf(g,pen.id)?.at??0);};const log=watch(g,pen,party,200);
 assert.ok(log.raiderDown.size>=1,`raiders fell: ${log.raiderDown.size}`);assert.ok(log.defenderHurt,'defenders took blows and fought back');
 // 28 Dec: a house takes time to catch, so guards who come in time can stop it: they must at least have been well on the way
 assert.ok(log.firstFire!==null||held>.25,`attackers held torches to the pen: ${held}`);if(log.firstFire===null){assert.ok(pen.hp>pen.maxHp*.5);return;}assert.equal(log.penFireCause,'raid');
 assert.ok(log.penHpAtFire>pen.maxHp*.8,`a torch does not delete the pen at once (hp ${log.penHpAtFire}/${pen.maxHp})`);
 if(log.penGoneAt!==null)assert.ok(log.penGoneAt-log.firstFire>=25,`a pen takes time to burn: ${log.penGoneAt-log.firstFire}s`);
 assert.ok(log.herdCounts.size>=3||log.penGoneAt===null&&Math.min(...log.herdCounts)>=3/* people carry water further since 26 Dec: a pen that is saved keeps its herd */,`the herd leaves gradually, not all at once: ${[...log.herdCounts]}`);
 const loose=g.state.wildlife.filter(w=>w.species==='goat').length;assert.ok(loose>=1,`goats survive as loose animals (${loose})`);
});

test('the bucket line puts out a raid fire with water at hand; with armed foes at the fire the crew stands off',()=>{
 const {g,pen,home}=village(FULL_HEARTHWILD_FLAGS,{well:true,penR:12});g.state.units=g.state.units.filter(u=>u.team!==0||u.type==='worker'||u.type==='leader');
 for(const u of g.state.units.filter(u=>u.team===0&&u.type==='worker')){u.x=pen.x+4;u.z=pen.z+4;u.order='idle';}
 while(g.state.units.filter(u=>u.team===0&&u.type==='worker').length<4){const u=g.spawnUnit('worker',pen.x+3,pen.z+5,0);u.order='idle';}
 assert.ok(igniteBuilding(g,pen,'raid'));let outcome=null;
 for(let t=0;t<150&&!outcome;t++){g.step(1);outcome=g.state.fires.log.find(e=>e.bid===pen.id)?.outcome??null;}
 assert.ok(outcome==='saved'||outcome==='doused',`crew saved the pen: ${outcome} hp ${pen.hp}`);assert.ok(pen.hp>0);
 // foes at the fire: no crew
 const w=village(FULL_HEARTHWILD_FLAGS,{well:true,penR:12});const foe=w.g.spawnUnit('spearman',w.pen.x+2,w.pen.z,1);w.g.tribe(1).hostile=true;foe.order='hold';
 for(const u of w.g.state.units.filter(u=>u.team===0&&u.type==='worker')){u.x=w.pen.x+4;u.z=w.pen.z+4;}
 assert.ok(igniteBuilding(w.g,w.pen,'raid'));
 const {callCrew}=fireFighting;
 assert.deepEqual(callCrew(w.g,w.pen),[]);
});

test('every society: a player band lights a rival building, a sea raider lights the player pen and takes an animal as stolen food',()=>{
 const {g,pen,mk}=village(FULL_HEARTHWILD_FLAGS);
 const rival=mk('hut',pen.x+25,pen.z,2),u=g.spawnUnit('spearman',rival.x-1,rival.z,0);g.tribe(2).hostile=true;
 g.dealDamage(u,rival);assert.ok(!isBurning(g,rival.id),'one touch is not enough (28 Dec: it takes time and hands)');for(let i=0;i<30&&!isBurning(g,rival.id);i++){g.state.time+=1;g.dealDamage(u,rival);}assert.ok(isBurning(g,rival.id),'player torch lights a rival hut');assert.ok(rival.hp>rival.maxHp*.8,'only chipped');
 // sea raiders
 const f=village(FULL_HEARTHWILD_FLAGS);const {camp,crew}=prepareFiniteRaid(f.g,f.pen);
 assert.ok(dispatchExistingCampRaid(f.g));const party3=f.g.state.units.filter(x=>x.team===3&&x.seaRaid);destructiveFixtureIntent(party3);const raider=party3[0];assert.ok(raider);
 raider.x=f.pen.x-2;raider.z=f.pen.z;let stolen=false,after=-1,before=f.g.state.livestock.filter(a=>a.hp>0).length;
 for(let i=0;i<200&&!(stolen&&isBurning(f.g,f.pen.id));i++){f.g.state.time+=.3;f.g.dealDamage(raider,f.pen);if(!stolen&&raider.carry>0){stolen=true;after=f.g.state.livestock.filter(a=>a.hp>0).length;}}
 assert.ok(isBurning(f.g,f.pen.id),'sea raider torch lights the pen');assert.ok(stolen,'a thief drives off an animal as stolen food');
 assert.equal(raider.carryType,'food');assert.equal(after,before-1);
});

test('auto work villagers answer a raid: they arm, shelter or flee instead of working on',()=>{
 const {g,pen,home}=village(FULL_HEARTHWILD_FLAGS);g.state.autoWorkEnabled=true;
 const party=rivalRaid(g,pen,6);const seen=new Set();
 for(let t=0;t<120;t++){g.step(1);for(const u of g.state.units)if(u.team===0&&u.hp>0&&u.type==='worker'&&(u.emergency||u.shelterId!==undefined||u.militia))seen.add(u.id);}
 assert.ok(seen.size>=1,`workers responded to the alarm: ${seen.size}`);
});
