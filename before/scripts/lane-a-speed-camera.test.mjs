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
test('speed command accepts 512 and the camera keeps pitch-driven view direction',async()=>{
 const {isEngineDispatchCommand}=await import('../src/game/engineDispatch.ts');
 for(const speed of [32,48,64,128,256,512])assert.ok(isEngineDispatchCommand({kind:'speed',speed,resume:true}));
 assert.ok(!isEngineDispatchCommand({kind:'speed',speed:129}));
 const {WorldView}=await import('../src/scene/world.ts'),THREE=await import('three');
 const v={pan:{x:0,z:0},mapSize:1040,look:new THREE.Vector3(),tmpCam:new THREE.Vector3(),
   yaw:1.12,pitch:.38,dist:58,camera:new THREE.PerspectiveCamera(),
   cameraGround:{size:1040,height:(x,z)=>4+3*Math.sin(x/8)}};
 for(const x of [0,12,45,80]){
   v.look.x=x;
   WorldView.prototype.updateCamera.call(v,1/60);
   const direction=v.camera.getWorldDirection(new THREE.Vector3());
   assert.ok(Math.abs(direction.y+Math.sin(.38))<1e-10);
   assert.ok(Math.abs(direction.x+Math.sin(1.12)*Math.cos(.38))<1e-10);
   assert.ok(Math.abs(v.camera.position.y-(4+.55+1.2+58*Math.sin(.38)))<1e-10);
 }
});
