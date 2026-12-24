globalThis.__legacyCereal=true;
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {yearSeconds} from '../src/game/settlement.ts';
function setup(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.vision.fill(2);g.state.units=[];g.state.buildings=[g.makeBld('townhall',0,40,0)];for(const k of ['trees','stones','forage','fish','wildlife'])g.state[k]=[];g.state.weather='clear';g.state.time=0;const b=g.makeBld('farm',30,40,0);g.state.buildings.push(b);g.rebuildWalk();return {g,b};}
test('idle (Auto) workers harvest a ripe field in autumn',()=>{
 const {g,b}=setup();const Y=yearSeconds(g);g.state.time=Y*0.5+5;
 b.crop={year:0,planted:1,tended:1,remaining:0,ripened:false,sownAt:0,water:1,kind:'grain'};
 Object.assign(g.tribe(0),{food:100});
 const people=Array.from({length:3},(_,i)=>g.spawnUnit('worker',20,38+i*2,0));
 g.state.paused=false;g.state.weatherT=10000;g.state.conflict='quiet';g.dayPhase=()=>.5;
 const start=b.crop.remaining;let max=0,worked=0;
 for(let i=0;i<1500;i++){g.step(.1);max=Math.max(max,b.crop.remaining);if(people.some(u=>u.node===b))worked++;}
 assert.ok(worked>0,'someone worked the field');
 assert.ok(max>0&&b.crop.remaining<max,'harvest progressed');assert.ok(g.tribe(0).items?.grainSheaves>0||g.tribe(0).food>100,'harvest reached storage');
});
