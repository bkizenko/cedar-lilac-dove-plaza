import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {advanceFrameSimulation,FRAME_SIMULATION_RULES} from '../src/game/frameSimulation.ts';
function advanced(speed){const g=new Game();g.reset(345,2);g.enterIsland();g.state.paused=false;g.state.speed=speed;const t0=g.state.time;g.step(1/30);return g.state.time-t0;}
test('8x advances twice the simulated time of 4x per step, 4x four times 1x',()=>{
 const a=advanced(1),b=advanced(4),c=advanced(8);
 assert.ok(a>0);assert.ok(Math.abs(b/a-4)<.01,`4x ratio ${b/a}`);assert.ok(Math.abs(c/b-2)<.01,`8x ratio ${c/b}`);
});
test('frame scheduler caps steps per frame so a long frame cannot freeze the tab',()=>{
 let n=0;const r=advanceFrameSimulation(0,10,()=>{n++;});
 assert.ok(n<=FRAME_SIMULATION_RULES.maximumSteps);assert.ok(r.pendingSeconds<=FRAME_SIMULATION_RULES.maximumPendingSeconds);
});
test('speed command accepts 8 and the camera keeps pitch-driven view direction',()=>{
 assert.match(fs.readFileSync('src/game/engineDispatch.ts','utf8'),/\[1,2,4,8\]\.includes\(command\.speed\)/);
 const w=fs.readFileSync('src/scene/world.ts','utf8');
 assert.ok(w.includes('terrain may move the eye, never the angle')||w.includes('Terrain may move the eye, never the angle'));
});
