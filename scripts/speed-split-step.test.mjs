import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {FramePacer,stepPieces,FRAME_SIMULATION_RULES} from '../src/game/frameSimulation.ts';
import {encodeGame} from '../src/game/persistence.ts';
import {speedWorld,run} from './speed-world.mjs';
test('a step taken in pieces makes the same world as a step taken whole',()=>{
 const real=performance.now;let clock=0;performance.now=()=>(clock+=.002); // some rules spread their work by the clock
 try{const play=split=>{clock=0;const g=speedWorld(1040,14);let n=0,pieces=0;for(let i=0;i<90;i++){clock=1000+i*50;run(g,0);
   if(!split)g.step(1/30);else{g.beginStep(1/30);assert.equal(g.stepOpen,true);while(!g.moreOfStep(()=>(n=(n*7+3)%11)<4))pieces++;assert.equal(g.stepOpen,false);}}
  return {pieces,time:g.state.time,errors:g.simulationErrors.length,hash:createHash('sha1').update(JSON.stringify(encodeGame(g))).digest('hex')};};
 const whole=play(false),split=play(true);assert.ok(split.pieces>300);assert.equal(split.time,whole.time);assert.equal(split.errors,whole.errors);assert.equal(split.hash,whole.hash);
 }finally{performance.now=real;}
});
test('an open step is finished before the next begins',()=>{
 const g=speedWorld(1040,6),t=g.state.time;g.beginStep(1/30);g.moreOfStep(()=>true);assert.equal(g.stepOpen,true);g.step(1/30);assert.equal(g.stepOpen,false);const one=g.state.time-t;
 g.beginStep(1/30);g.moreOfStep(()=>true);g.finishStep();assert.equal(g.stepOpen,false);assert.ok(Math.abs(g.state.time-t-one*1.5)<.2);
});
/** A 60 Hz screen: a picture that is late waits for the next beat. */
function screen(stepMs,restMs,old=false,seconds=20){
 const beat=1000/60,pacer=new FramePacer();let clock=0,last=0,left=0,steps=0,frames=0,pending=0;
 const sim={get open(){return left>0;},begin(){left=stepMs;},more(stop){while(left>0){const d=Math.min(.25,left);left-=d;clock+=d;if(left>0&&stop())return false;}steps++;return true;}};
 while(clock<seconds*1000){const elapsed=Math.min(.1,(clock-last)/1000);last=clock;
  if(old){pending+=elapsed;let n=0;const from=clock;while(pending+1e-12>=1/30&&n<3){if(n>0&&clock-from>=10)break;clock+=stepMs;pending-=1/30;n++;steps++;}pending=Math.min(pending,1/30);}
  else pacer.advance(elapsed,sim,()=>clock);
  const from=clock;clock+=restMs;if(!old)pacer.noteRest(clock-from);frames++;clock=Math.max(Math.ceil(clock/beat-1e-9)*beat,last+beat);}
 return{fps:frames/seconds,steps:steps/seconds};
}
test('a village that was locked at 30 pictures a second gets 60, and the world runs as fast',()=>{
 const before=screen(10,8,true),now=screen(10,8);assert.ok(before.fps<32,`before ${before.fps}`);assert.ok(now.fps>55,`now ${now.fps}`);assert.ok(now.steps>29,`steps ${now.steps}`);
});
test('a heavier world never shows fewer pictures than before and keeps most of its speed',()=>{
 for(const [s,r] of [[40,8],[22,9],[3,5],[120,12],[25,10],[15,7],[60,14],[12,12]]){const before=screen(s,r,true),now=screen(s,r);
  assert.ok(now.steps>=before.steps*.68,`${s}/${r}: ${now.steps} steps, was ${before.steps}`);assert.ok(now.fps>=before.fps*.97,`${s}/${r}: ${now.fps} pictures, was ${before.fps}`);}
 const town=[screen(25,10,true),screen(25,10)];assert.ok(town[1].fps>=town[0].fps*1.4,JSON.stringify(town));
 assert.equal(stepPieces(3,5),1);assert.equal(stepPieces(10,8),2);assert.equal(FRAME_SIMULATION_RULES.maximumSteps,3);
});
