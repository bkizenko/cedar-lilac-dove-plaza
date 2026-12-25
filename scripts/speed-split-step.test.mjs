import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {FramePacer,pictureShare,stepLength,FRAME_PACE_RULES} from '../src/game/frameSimulation.ts';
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
/** A 60 Hz screen: a picture that is late waits for the next beat. `lumps`: how finely the step can be cut; every tenth picture is dearer, every thirtieth renews the panels. */
function screen(stepMs,restMs,{speed=1,seconds=30,lump=.25,panels=0,old=false}={}){
 const beat=1000/60,pacer=new FramePacer();let clock=0,last=0,left=0,world=0,frames=0,pending=0,n=0,q=1/30,widest=0,shown=[];
 const sim={get open(){return left>0;},begin(d){left=stepMs;q=d;widest=Math.max(widest,d);},more(stop){while(left>0){const d=Math.min(lump,left);left-=d;clock+=d;if(left>0&&stop())return false;}world+=q;return true;}};
 while(clock<seconds*1000){const from0=clock,elapsed=Math.min(.1,(clock-last)/1000);last=clock;n++;const extra=n%30===0&&panels>0;
  if(old){pending+=elapsed;let k=0;const from=clock;while(pending+1e-12>=1/30&&k<3){if(k>0&&clock-from>=10)break;clock+=stepMs;pending-=1/30;k++;world+=1/30;}pending=Math.min(pending,1/30);}
  else pacer.advance(elapsed,sim,()=>clock,speed,extra);
  const rest=restMs*(n%10?1:1.3);clock+=rest;if(!old)pacer.noteRest(rest);if(extra){clock+=panels;if(!old)pacer.noteExtra(panels);}
  frames++;clock=Math.max(Math.ceil(clock/beat-1e-9)*beat,from0+beat);if(clock>5000)shown.push(clock-from0);}
 return{fps:shown.length/(seconds-5),pace:world/seconds,widest,late:shown.filter(x=>x>beat*1.5).length/shown.length};
}
test('sixty pictures a second wherever the world can keep its speed beside them',()=>{
 for(const [step,rest,speed] of [[3,5,1],[10,8,1],[27,7,1],[27,8,1],[10,7,16]]){const r=screen(step,rest,{speed,panels:3});assert.ok(r.fps>=57,`${step}/${rest} at ${speed}x: ${JSON.stringify(r)}`);}
});
test('a town too heavy for 16x keeps the pace it had, and never shows fewer pictures',()=>{
 for(const [step,rest] of [[45,9.5],[50,9],[35,9],[70,10],[120,8],[25,10]]){const was=1000/(step+rest+FRAME_PACE_RULES.wholeStepMs),now=screen(step,rest,{speed:16,lump:1});
  assert.ok(now.pace>=Math.min(1,was/30)*.93,`${step}/${rest}: pace ${now.pace}, was ${was/30}`);assert.ok(now.fps>=was*.97,`${step}/${rest}: ${now.fps} pictures, was ${was}`);console.log('pass '+JSON.stringify({step,rest,pictures:[+was.toFixed(1),+now.fps.toFixed(1)],pace:[+Math.min(16,was/30*16).toFixed(1),+(now.pace*16).toFixed(1)]}));}
});
test('at 1x a town keeps the full speed of the world: steps get longer before the world gets slower',()=>{
 assert.ok(screen(27,8,{old:true}).pace<.9,'as it was');
 for(const [step,rest] of [[10,8],[20,8],[27,7],[27,8]]){const r=screen(step,rest);assert.ok(r.pace>.97,`${step}/${rest}: ${JSON.stringify(r)}`);assert.ok(r.widest<=.1+1e-9);}
 assert.equal(screen(4,6).widest,1/30,'a village that has the time takes the finest steps');
});
test('no step covers more of the world than one at 16x does',()=>{
 for(const speed of [1,2,4,8,16,64])for(const ms of [1,30,500])assert.ok(stepLength(ms,pictureShare(8),speed)*Math.min(16,speed)<=FRAME_PACE_RULES.worldSeconds+1e-9);
 assert.equal(stepLength(500,pictureShare(8),16),1/30);assert.equal(stepLength(500,pictureShare(8),1),1/10);
});
test('coarse pieces and dear panels do not make pictures late',()=>{const r=screen(27,7,{lump:1.5,panels:4});assert.ok(r.fps>54,JSON.stringify(r));});
