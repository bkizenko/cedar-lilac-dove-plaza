// A click near a river finds the nearest workable crossing; a refusal names the one real reason.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {SEGS} from '../src/game/constants.ts';
import {planTeamBridge,settleDrawnBridge} from '../src/game/bridgeSpans.ts';import {validBridgeSpan} from '../src/game/transport.ts';
function river(level){const g=new Game();g.reset(123456);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.trees=[];g.state.stones=[];g.state.forage=[];g.vision.fill(2);const size=g.world.size;
 for(let iz=0;iz<=SEGS;iz++)for(let ix=0;ix<=SEGS;ix++)g.world.heights[iz*(SEGS+1)+ix]=level(ix/SEGS*size-size/2,iz/SEGS*size-size/2,g.world.waterY);g.rebuildWalk();return g;}
const plain=half=>(x,z,w)=>Math.abs(z)<half?w-.6:w+1.6;
test('bridge-snap: aiming at the bank, or beside another bridge, still finds a crossing that can be placed',()=>{
 const g=river(plain(6));assert.equal(g.placementIssue('bridge',0,11,0),null,'from the bank');
 Object.assign(g.tribe(0),{wood:900,stone:900});assert.equal(g.placeBuilding('bridge',0,0,0),true);const first=g.state.buildings.at(-1);
 const s=planTeamBridge(g,0,1,0);assert.ok(s&&validBridgeSpan(g,s));assert.ok(Math.abs((s.ax+s.bx)/2-first.x)>3);assert.equal(g.placeBuilding('bridge',1,0,0),true,g.state.banner);
 const drawn=settleDrawnBridge(g,0,{ax:40,az:-4,bx:40,bz:4});assert.ok(validBridgeSpan(g,drawn),'a short drag is stretched to the banks');
});
test('bridge-reason: the refusal says what is wrong and by how much',()=>{
 assert.match(river(plain(30)).placementIssue('bridge',0,0,0),/^Too wide by \d+ m/);
 assert.match(river((x,z,w)=>Math.abs(z)<6?w-9:w+1.6).placementIssue('bridge',0,0,0),/^Water too deep by [\d.]+ m/);
 assert.match(river((x,z,w)=>Math.abs(z)<6?w-.6:w+1+(Math.abs(z)-6)*3).placementIssue('bridge',0,0,0),/steep/);
 assert.equal(river(()=>40).placementIssue('bridge',0,0,0),'No water here to cross');
});
