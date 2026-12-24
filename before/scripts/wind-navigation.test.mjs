import test from 'node:test';import assert from 'node:assert/strict';
import {windNow,windAt,prevailingToward,sailPolar,propulsion,voyageWind,offWindAngle,seasonalStrength,windFromBearing,compassPoint,pointOfSail,WIND_RULES} from '../src/game/wind.ts';
import {oarPose,strokePhase,sailTrim,windSide} from '../src/scene/boatMotion.ts';
import {SHIP_CLASSES,shipDrive} from '../src/game/tradeFleet.ts';

const Y=1800,st=(seed,time,weather='clear')=>({seed,time,weather,yearLength:Y});
const deg=d=>d*Math.PI/180;

test('wind is deterministic per seed and differs between worlds',()=>{
 for(const t of [0,123.4,900,5000])assert.deepEqual(windNow(st(42,t)),windNow(st(42,t)));
 assert.notEqual(prevailingToward(42),prevailingToward(777));
 assert.notDeepEqual(windNow(st(42,300)),windNow(st(777,300)));
});
test('time 0 keeps the pre-E2 sailing wind direction (old saves and early game unchanged)',()=>{
 for(const seed of [1,123456,987654321]){const phase=(seed>>>0)%6283/1000,old=phase*.34+.28*Math.sin(phase*.61),w=windNow(st(seed,0));
  assert.ok(Math.abs(Math.atan2(Math.sin(w.toward-old),Math.cos(w.toward-old)))<1e-9,`seed ${seed}`);}
});
test('seasons change the wind: calm summers, hard winters, and the prevailing direction swings through the year',()=>{
 assert.ok(seasonalStrength(.375)<seasonalStrength(.125)&&seasonalStrength(.875)>seasonalStrength(.375));
 const mean=(f0,f1)=>{let s=0,n=0;for(let f=f0;f<f1;f+=.005){s+=windNow(st(9,f*Y+Y*3)).strength;n++;}return s/n;};
 assert.ok(mean(.3,.45)<mean(.8,.95)*.8,'summer averages well below winter');
 const mid=f=>windNow(st(9,f*Y+Y*2)).toward,turn=Math.abs(Math.atan2(Math.sin(mid(.25)-mid(.75)),Math.cos(mid(.25)-mid(.75))));
 assert.ok(turn>.6,`summer and winter prevailing directions differ (${turn.toFixed(2)} rad)`);
 // gusts and veer vary it within a season, deterministically
 const a=windNow(st(9,Y*2+100)),b=windNow(st(9,Y*2+160));assert.notEqual(a.strength,b.strength);
 assert.ok(windNow(st(9,100,'storm')).strength>windNow(st(9,100,'clear')).strength*1.5&&windNow(st(9,100,'storm')).gale);
});
test('sea storms are gales that circle their centre',()=>{
 const storm={x:100,z:0,radius:40,intensity:1},calm=windNow(st(3,50,'storm')),inside=windAt(st(3,50,'storm'),110,0,[storm]),outside=windAt(st(3,50,'storm'),300,0,[storm]);
 assert.ok(inside.gale&&inside.strength>=WIND_RULES.galeBase);assert.deepEqual(outside,calm);
 const north=windAt(st(3,50),100,-20,[storm]),south=windAt(st(3,50),100,20,[storm]);assert.ok(Math.cos(north.toward-south.toward)<-.5,'opposite sides blow opposite ways');
});
test('point of sail: reaching fastest, running good, beating slow, dead upwind blocked',()=>{
 const w={toward:0,strength:1,season:0,gale:false};// blows toward +z: heading +z is running, -z is head to wind
 const at=d=>sailPolar(offWindAngle(Math.PI-deg(d),w));// d = degrees off the wind's source
 assert.equal(at(0),0);assert.equal(at(30),0);assert.ok(at(50)>0&&at(50)<at(90));assert.ok(at(120)>at(180)&&at(180)>at(50));
 assert.equal(pointOfSail(Math.PI,w),'in irons');assert.equal(pointOfSail(0,w),'running');assert.equal(pointOfSail(Math.PI/2,w),'beam reach');
 const both={sail:true,oars:true},sailOnly={sail:true,oars:false},oars={sail:false,oars:true};
 assert.equal(propulsion(both,Math.PI,w).mode,'oar','sail-and-oar hull rows head to wind');
 const tack=propulsion(sailOnly,Math.PI,w);assert.equal(tack.mode,'tack');assert.ok(tack.factor<propulsion(sailOnly,Math.PI-deg(50),w).factor);
 assert.equal(propulsion(both,Math.PI/2,w).mode,'sail');assert.ok(propulsion(both,Math.PI/2,w).factor>WIND_RULES.rowFraction);
 for(const h of [0,1,2,3])assert.deepEqual(propulsion(oars,h,w),{mode:'oar',factor:1,sail:0,oar:1},'rowing ignores the wind');
 const light={...w,strength:.25},gale={...w,strength:2.2};assert.ok(propulsion(sailOnly,Math.PI/2,light).factor<propulsion(sailOnly,Math.PI/2,w).factor);assert.ok(propulsion(sailOnly,Math.PI/2,gale).factor<propulsion(sailOnly,Math.PI/2,w).factor,'a gale forces a reef');
});
test('voyage estimates: downwind out is faster than the beat home; rowed hulls ignore the wind and spend more food',()=>{
 const w={toward:0,strength:1,season:0,gale:false},route=[{x:0,z:0},{x:0,z:60},{x:0,z:120}];
 const sail=voyageWind(route,{sail:true,oars:false},w);assert.ok(sail.outbound>sail.inbound*1.5);assert.ok(sail.factor>0&&Number.isFinite(sail.factor));
 const row=voyageWind(route,{sail:false,oars:true},w);assert.equal(row.factor,1);assert.equal(row.rowedShare,1);
 const mixed=voyageWind(route,{sail:true,oars:true},w);assert.ok(mixed.rowedShare>0&&mixed.rowedShare<1);assert.ok(mixed.factor>=sail.factor);
 const cross=voyageWind([{x:0,z:0},{x:120,z:0}],{sail:true,oars:false},w);assert.ok(cross.factor>sail.factor,'a beam reach both ways beats a run-and-beat');
 assert.deepEqual(shipDrive(SHIP_CLASSES.find(c=>c.id==='raft')),{sail:false,oars:true});assert.deepEqual(shipDrive(SHIP_CLASSES.find(c=>c.id==='cog')),{sail:true,oars:false});
 assert.equal(compassPoint(windFromBearing({toward:0})),'N','wind blowing toward +z (south) comes from the north');
});
test('animation: oars stroke in time, ship when stopped; yard square running, braced close-hauled; heel to leeward',()=>{
 const p=strokePhase(12.3,7,1);assert.ok(p>=0&&p<1);assert.equal(strokePhase(12.3,7,1),p,'one phase per hull: every oar shares it');
 const drive=oarPose(.3,true),recover=oarPose(.8,true),shipped=oarPose(.3,false);assert.equal(drive.lift,0);assert.ok(recover.lift>0);assert.ok(shipped.lift>recover.lift);
 assert.ok(strokePhase(10,1,1)!==strokePhase(10.4,1,1));
 const w={toward:0,strength:1.2,season:0,gale:false};
 const run=sailTrim(0,w),reach=sailTrim(Math.PI/2,w),close=sailTrim(Math.PI-deg(50),w),furled=sailTrim(0,w,false);
 assert.ok(Math.abs(run.yaw)<1e-9&&Math.abs(run.heel)<1e-9);assert.ok(Math.abs(close.yaw)>Math.abs(reach.yaw));assert.ok(Math.abs(reach.heel)>0&&Math.abs(reach.heel)<=.22);
 assert.equal(Math.sign(reach.heel),windSide(Math.PI/2,w));assert.deepEqual(furled,{yaw:0,heel:0,draws:false});
});
test('save compatibility: wind is derived, adds no state, and survives a save round trip unchanged',async()=>{
 const {Game}=await import('../src/game/sim.ts'),{encodeGame,decodeGame}=await import('../src/game/persistence.ts'),{sailingWind}=await import('../src/game/boatSailing.ts');
 const g=new Game();g.reset(4242,2);g.state.time=777;g.state.weather='rain';const before=sailingWind(g),keys=Object.keys(g.state).filter(k=>/wind/i.test(k));
 assert.deepEqual(keys,[],'no wind field in the save');const copy=decodeGame(encodeGame(g));assert.deepEqual(sailingWind(copy),before);
 assert.equal(before.directionRadians,windNow(g.state).toward);
});
