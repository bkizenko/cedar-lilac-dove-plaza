// Boris 12-09: "boats dont work i cant sail them the buttons dont work". A hull moored against a real bank sat one cell outside the sailable-water map, so Row, Explore and Land were all refused.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {coreStartOptions,newWorldArgs,DEFAULT_START_OPTIONS} from '../src/game/startOptions.ts';
import {launchRiverboat,boardRiverboat,riverboatAI,syncRiverboats,commandRiverboat} from '../src/game/boats.ts';
import {beginBoatExploration} from '../src/game/boatExploration.ts';
test('on a real new-game world a boat launched from a dock rows and explores',()=>{
 const a=newWorldArgs(coreStartOptions(DEFAULT_START_OPTIONS)),g=new Game();g.reset(777,21,a.request);g.enterIsland();
 const h=g.campOf(0);let spot=null;
 for(let r=5;r<180&&!spot;r+=3)for(let k=0;k<32;k++){const t=k/32*Math.PI*2,x=h.x+Math.cos(t)*r,z=h.z+Math.sin(t)*r;if(g.placementIssue('dock',x,z,0)===null){spot={x,z};break;}}
 assert.ok(spot,'a dock site exists');
 Object.assign(g.tribe(0),{food:1000,wood:500,stone:200});
 const dock=g.makeBld('dock',spot.x,spot.z,0);dock.build=1;dock.hp=dock.maxHp;g.state.buildings.push(dock);
 for(let i=0;i<4;i++)g.spawnUnit('worker',dock.x+i,dock.z+2,0);g.rebuildWalk();
 assert.ok(launchRiverboat(g,dock));const b=g.state.boats[0];
 boardRiverboat(g,b.id,g.state.units.filter(u=>u.team===0&&u.type==='worker').slice(0,4),0,false,30);
 for(let i=0;i<600;i++){g.state.time+=.1;g.navBudget=30;for(const u of g.state.units)riverboatAI(g,u,.1);syncRiverboats(g);}
 assert.ok(b.captain,'a captain is at the helm');
 let wp=null;for(let r=8;r<150&&!wp;r+=4)for(let k=0;k<24;k++){const t=k/24*Math.PI*2,x=b.x+Math.cos(t)*r,z=b.z+Math.sin(t)*r;if(g.height(x,z)<g.waterAt(x,z))wp={x,z};}
 assert.ok(commandRiverboat(g,b.id,wp.x,wp.z),'Row is accepted');
 const p0={x:b.x,z:b.z};for(let i=0;i<200;i++)g.step(.1);assert.ok(Math.hypot(b.x-p0.x,b.z-p0.z)>3,'the boat moved');
 assert.equal(beginBoatExploration(g,b.id),null);const q={x:b.x,z:b.z};for(let i=0;i<300;i++)g.step(.1);assert.ok(Math.hypot(b.x-q.x,b.z-q.z)>10,'the survey sailed');
});
