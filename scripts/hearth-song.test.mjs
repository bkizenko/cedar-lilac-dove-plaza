import assert from 'node:assert/strict';
import test from 'node:test';
import {GameAudio} from '../src/game/audio.ts';
import {HearthSong,instrumentFrames,tune,verse} from '../src/game/hearthSong.ts';

test('a world and people carry their musical signature between sessions',()=>{
 const a=tune(778,'Skoldar'),b=tune(778,'Skoldar');
 const material=t=>verse(t,0,'village',0,5).notes.map(n=>[n.at,n.voice,n.midi]);
 assert.deepEqual(material(a),material(b));
 assert.notDeepEqual(material(a),material(tune(778,'Redfolk')));
 assert.notDeepEqual(material(a),material(tune(779,'Skoldar')));
 assert.notDeepEqual(verse(a,0,'village',0,5),verse(a,1,'village',0,5));
 assert.ok(!verse(a,0,'village',0,5).notes.some(n=>n.voice==='skin'));
 assert.ok(verse(a,0,'battle',0,5).notes.some(n=>n.voice==='skin'));
 assert.ok(verse(a,0,'village',3,80).notes.length>material(a).length);
 for(let seed=0;seed<300;seed++){
  const song=verse(tune(seed,'a'+seed%16),seed%7,seed%2?'battle':'harp',3,35);
  assert.ok(song.notes.every(n=>n.duration>0&&n.at>=0&&n.at<song.duration&&n.midi>=36&&n.midi<=72&&n.gain<1));
 }
});

test('the default game mixer actually schedules local musical samples through a separate gain',async()=>{
 const old=globalThis.document,win=globalThis.window,events={},sources=[],buffers=[];
 globalThis.window={addEventListener(){},removeEventListener(){}};
 globalThis.document={hidden:false,addEventListener:(k,fn)=>events[k]=fn,removeEventListener:k=>delete events[k]};
 const node=()=>({connect(n){this.out=n;},disconnect(){this.disconnected=true;},gain:{setTargetAtTime(v){this.value=v;},setValueAtTime(){},linearRampToValueAtTime(){}}});
 const ctx={currentTime:0,state:'running',createGain:node,
  createBuffer(ch,n,rate){assert.equal(rate,16000);const d=new Float32Array(n);buffers.push(d);return {getChannelData:()=>d};},
  createBufferSource(){const s={...node(),playbackRate:{},start(t){this.when=t;},stop(t){this.stopAt=t;}};sources.push(s);return s;}};
 const audio=new GameAudio(),score=audio.score,master=node();
 try{
  assert.ok(score instanceof HearthSong);
  audio.setScoreIdentity(99,'a');score.attach(ctx,master);score.update('village',.2,true);
  for(let i=0;i<100&&buffers.length<4;i++)await new Promise(r=>setTimeout(r,25));
  assert.equal(buffers.length,4);
  assert.ok(buffers.every(b=>b.some(x=>Math.abs(x)>.2)&&b.every(x=>Math.abs(x)<=1)));
  assert.ok(buffers.reduce((a,b)=>a+b.byteLength,0)<=1250000);
  audio.setMood('peace',0,5,.2,true,'Spring');
  assert.ok(sources.length>0);
  assert.equal(sources[0].out.out.out,master);
  const n=sources.length;
  audio.setScoreIdentity(99,'a');score.update('village',1,true);
  assert.equal(sources.length,n);
  score.setUserPaused(true);ctx.currentTime=2;score.update('battle',1,false);
  assert.equal(sources.length,n);assert.equal(score.status,'Paused');
  assert.ok(sources.every(s=>s.disconnected));assert.equal(score.playing.size,0);
  score.setUserPaused(false);score.update('battle',1,false);
  assert.equal(score.stage,'battle');assert.ok(sources.length>n);
  globalThis.document.hidden=true;events.visibilitychange();
  assert.equal(sources[0].out.out.gain.value,0);
  globalThis.document.hidden=false;events.visibilitychange();
  assert.ok(sources[0].out.out.gain.value>0);
  score.setMuted(true);assert.equal(sources[0].out.out.gain.value,0);
  score.setMuted(false);audio.setScoreIdentity(778,'Skoldar');
  assert.ok(sources.every(s=>s.disconnected));
  score.update('village',.1,false);assert.ok(score.playing.size>0);
  const title=score.title;score.skip();assert.notEqual(score.title,title);
  assert.ok(sources.every(s=>s.disconnected));assert.equal(score.playing.size,0);
  audio.dispose();assert.ok(!events.visibilitychange);
 }finally{globalThis.document=old;if(win===undefined)delete globalThis.window;else globalThis.window=win;}
});
