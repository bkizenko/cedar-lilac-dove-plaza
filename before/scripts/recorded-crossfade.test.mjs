import test from 'node:test';
import assert from 'node:assert/strict';
import {RecordedScore} from '../src/game/recordedScore.ts';
const tick=()=>new Promise(r=>setImmediate(r));
test('recordings overlap through an audio-rate fade and return to peace after contact ends',async()=>{
 const created=[],oldAudio=globalThis.Audio;
 class AudioMock{
  constructor(){this.paused=true;this.duration=120;this.currentTime=0;created.push(this);}
  play(){this.paused=false;return Promise.resolve();}
  pause(){this.paused=true;}
  removeAttribute(){this.src='';}
  load(){}
 }
 const gains=[],ctx={currentTime:0,createGain(){const gain={value:0,ramps:[],cancelScheduledValues(){},setValueAtTime(v){this.value=v;},setTargetAtTime(v){this.value=v;},linearRampToValueAtTime(v,t){this.ramps.push([v,t]);}};gains.push(gain);return{gain,connect(){},disconnect(){}};},createMediaElementSource(){return{connect(){},disconnect(){}};}};
 globalThis.Audio=AudioMock;
 try{
  const s=new RecordedScore();s.attach(ctx,{});s.unlock();await tick();assert.equal(created.filter(a=>!a.paused).length,1);
  ctx.currentTime=6;s.update('battle',.1,false);await tick();assert.equal(created.filter(a=>!a.paused).length,2);
  assert.equal(s.title,'Five Armies');assert.deepEqual(gains[1].ramps.at(-1),[0,8.5]);assert.deepEqual(gains[2].ramps.at(-1),[1,8.5]);
  ctx.currentTime=9;s.update('battle',3,false);assert.equal(created.filter(a=>!a.paused).length,1);
  s.update('village',1,false);assert.equal(s.stage,'battle');ctx.currentTime=10;s.update('village',1,false);await tick();
  assert.notEqual(s.title,'Five Armies');assert.equal(created.filter(a=>!a.paused).length,2);
  ctx.currentTime=15;s.update('village',5,false);assert.equal(created.filter(a=>!a.paused).length,1);
  s.setMuted(true);assert.equal(created.filter(a=>!a.paused).length,0);assert.equal(s.bus.gain.value,0);s.dispose();
 }finally{globalThis.Audio=oldAudio;}
});
