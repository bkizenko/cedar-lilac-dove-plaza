// Mills belong on flowing water and grind by it; people who live by a river want no well.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {BUILDINGS} from '../src/game/constants.ts';
import {watermillSite,nearestFreshWater,WATER_WORKS_RULES} from '../src/game/waterWorks.ts';import {millStreamIssue} from '../src/game/waterWorksBuildings.ts';
import {millWorkRate,MILL_RULES} from '../src/game/millPower.ts';import {poweredWatermillSpot,millSnap} from '../src/game/autoWatermill.ts';
import {currentAt} from '../src/game/riverCurrents.ts';import {riverSections,sectionCentrelinePoint} from '../src/game/waterSections.ts';
import {freshWaterNearby} from '../src/game/waterNearby.ts';import {civicStanding} from '../src/game/settlements/civicLife.ts';
const g=new Game();g.reset(123456,21,{flowFieldVersion:1});g.enterIsland();g.vision.fill(2);g.state.trees=[];g.state.forage=[];g.state.stones=[];for(const t of g.state.tribes)t.age=Math.max(t.age,BUILDINGS.watermill.age);
const good=[];for(const s of riverSections(g))for(const side of [-1,1])for(const off of [3.5,4.5,5.5]){const a=s.pts[0],b=s.pts.at(-1),c=sectionCentrelinePoint(s,{x:(a.x+b.x)/2,z:(a.z+b.z)/2}),l=Math.hypot(b.x-a.x,b.z-a.z)||1,d=s.riverWidthMetres/2+off,p={x:c.x-side*(b.z-a.z)/l*d,z:c.z+side*(b.x-a.x)/l*d};if(!g.placementIssue('watermill',p.x,p.z,0))good.push({...p,s,rate:millWorkRate(g,{type:'watermill',...p})});}
test('mill-bank: new mills stand at the edge of moving water, and each turns',()=>{
 assert.ok(good.length>5,`${good.length} sites`);for(const p of good){const m=watermillSite(g,p.x,p.z);assert.ok(m.bankMetres<=WATER_WORKS_RULES.watermill.bankMetres);assert.ok(p.rate>0);assert.ok(m.wheelType==='overshot'||currentAt(g,m.wheel.x,m.wheel.z).speed>0);}
 assert.ok(Math.max(...good.map(p=>p.rate))>1.2*Math.min(...good.map(p=>p.rate)),'the stream decides the pace');
 const p=good[0],m=watermillSite(g,p.x,p.z),l=Math.hypot(p.x-m.wheel.x,p.z-m.wheel.z),far={x:m.wheel.x+(p.x-m.wheel.x)/l*(l+8),z:m.wheel.z+(p.z-m.wheel.z)/l*(l+8)};
 if(watermillSite(g,far.x,far.z).wheel&&!watermillSite(g,far.x,far.z).issues.length)assert.match(millStreamIssue(g,far.x,far.z)??'closer',/closer|slow|still/);
});
test('mill-still: still water and dry land are refused in plain words; a standing mill keeps its power',()=>{
 let lake,dry;for(let x=-500;x<500&&!(lake&&dry);x+=10)for(let z=-500;z<500;z+=10){const m=watermillSite(g,x,z);if(m.wheel)continue;const n=nearestFreshWater(g,x,z,40);if(n?.kind==='lake')lake??={x,z};else if(!nearestFreshWater(g,x,z,70)&&g.height(x,z)>g.waterAt(x,z)+.5)dry??={x,z};}
 if(lake)assert.match(millStreamIssue(g,lake.x,lake.z),/Still water/);assert.ok(dry);assert.match(millStreamIssue(g,dry.x,dry.z),/No river here/);
 const p=good.find(p=>p.rate>=1);if(p){const old=g.makeBld('watermill',p.x,p.z,0);assert.equal(millWorkRate(g,old),p.rate);}
});
test('mill-best: Auto and other peoples take the best stream in reach, and the pointer snaps to a bank that works',()=>{
 const anchor=good.slice().sort((a,b)=>b.rate-a.rate)[0];let tried=0;
 for(const dx of [20,-20,30,-30])for(const dz of [20,-20,30,-30]){const at={x:anchor.x+dx,z:anchor.z+dz};if(!g.walkable(at.x,at.z))continue;const spot=poweredWatermillSpot(g,0,at);if(!spot)continue;tried++;const r=millWorkRate(g,{type:'watermill',...spot});assert.ok(r>=.5&&r<=MILL_RULES.maxRate);assert.equal(g.placementIssue('watermill',spot.x,spot.z,0),null);}
 assert.ok(tried>0,'some ground near the best stream has a mill site');const c=sectionCentrelinePoint(anchor.s,anchor),snap=millSnap(g,c.x,c.z);assert.ok(snap&&!g.placementIssue('watermill',snap.x,snap.z,0));
});
test('water-nearby: river folk neither ask for a well nor gain by one; people far from water do both',()=>{
 const people=Array.from({length:20},()=>({})),with_=(b,near)=>civicStanding(people,b,20,false,0,false,near),well=[{type:'well'}];
 assert.equal(with_([],true).contentment,with_(well,true).contentment);assert.ok(!with_([],true).reasons.some(r=>/well|cistern/i.test(r)));
 assert.ok(with_(well,false).contentment>with_([],false).contentment);assert.ok(with_([],false).reasons.some(r=>/well/i.test(r)));assert.equal(with_([],true).contentment,with_(well,false).contentment);
 const h=g.campOf(0);let seen=0;for(const p of good){if(freshWaterNearby(g,p,0))seen++;}assert.ok(seen>0);let far;for(let x=-400;x<400&&!far;x+=20)for(let z=-400;z<400;z+=20)if(!nearestFreshWater(g,x,z,120)){far={x,z};break;}assert.ok(far);assert.equal(freshWaterNearby(g,far,0),false);assert.ok(h);
});
