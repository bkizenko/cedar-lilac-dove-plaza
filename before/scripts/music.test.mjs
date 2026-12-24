import test from 'node:test';import assert from 'node:assert/strict';
import {AcousticScore} from '../src/game/music.ts';import {GameAudio} from '../src/game/audio.ts';
function fixture(){
  const oldAudio=globalThis.Audio,oldDocument=globalThis.document,tracks=[],events=new Map();
  globalThis.document={hidden:false,addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k)};
  globalThis.Audio=class {paused=true;volume=0;currentTime=0;plays=0;listeners=new Map();constructor(file){this.file=file;tracks.push(this);}addEventListener(k,f){this.listeners.set(k,f);}play(){this.paused=false;this.plays++;return Promise.resolve();}pause(){this.paused=true;}removeAttribute(){}load(){}};
  return {score:new AcousticScore(),tracks,events,restore(){globalThis.Audio=oldAudio;globalThis.document=oldDocument;}};
}
test('music plays while simulation is paused and idle tracks do not decode silently',()=>{
  const f=fixture();try{assert.equal(f.score.status,'Ready — enable music');f.score.unlock();f.score.update('village',6,true,.7);assert.equal(f.tracks[0].paused,false);assert.ok(f.tracks[0].volume>.1);assert.equal(f.tracks[1].plays,0);assert.equal(f.tracks[2].plays,0);assert.equal(f.score.status,'Playing');}finally{f.restore();}
});
test('mute/unmute and background visibility pause and resume the active piece',()=>{
  const f=fixture();try{f.score.unlock();f.score.update('village',6,false);f.score.setMuted(true);assert.equal(f.tracks[0].volume,0);assert.equal(f.tracks[0].paused,true);f.score.setMuted(false);assert.equal(f.tracks[0].paused,false);globalThis.document.hidden=true;f.events.get('visibilitychange')();assert.equal(f.tracks[0].paused,true);globalThis.document.hidden=false;f.events.get('visibilitychange')();assert.equal(f.tracks[0].paused,false);}finally{f.restore();}
});
test('seasonal transitions start the new track, fade the old one and restart after quiet gaps',()=>{
  const f=fixture();try{f.score.unlock();f.score.update('village',20,false);f.score.update('adventure',6,true);assert.equal(f.score.stage,'adventure');assert.equal(f.tracks[1].paused,false);assert.equal(f.tracks[0].paused,true);assert.ok(f.tracks[1].volume>0);f.tracks[1].paused=true;f.tracks[1].listeners.get('ended')();assert.match(f.score.status,/Quiet/);const count=f.tracks[1].plays;f.score.update('adventure',41,false);assert.equal(f.tracks[1].plays,count+1);assert.equal(f.tracks[1].currentTime,0);}finally{f.restore();}
});
test('failed autoplay is visible and another gesture retries it without rebuilding audio',async()=>{
  const f=fixture();try{f.score.unlock();f.tracks[0].play=()=>Promise.reject({name:'NotAllowedError'});f.score.unlock();await Promise.resolve();await Promise.resolve();assert.match(f.score.error,/Enable music/);f.tracks[0].play=function(){this.paused=false;return Promise.resolve();};f.score.unlock();await Promise.resolve();assert.equal(f.score.error,'');}finally{f.restore();}
});
test('an already unlocked effects context still retries music on a user gesture',()=>{
  let retries=0;GameAudio.prototype.unlock.call({unlocked:true,ctx:{state:'running'},score:{unlock(){retries++;}}});assert.equal(retries,1);
});

test('ages evolve peaceful music without forcing battle or lively music in calm mode',async()=>{
  const {peacefulMusic,TRACKS}=await import('../src/game/music.ts');
  assert.equal(peacefulMusic(0,'Spring'),'village');assert.equal(peacefulMusic(1,'Spring'),'village');
  assert.equal(peacefulMusic(2,'Spring'),'village');assert.equal(peacefulMusic(5,'Spring',false),'celtic');
  for(let age=0;age<=5;age++)for(const season of ['Spring','Summer','Autumn','Winter']){
    const stage=peacefulMusic(age,season,true);assert.ok(TRACKS[stage]);assert.ok(!['battle','celtic'].includes(stage));
  }
  const f=fixture();try{
    f.score.unlock();f.score.update('village',20,false);f.score.update('folk',6,false);
    assert.equal(f.score.stage,'folk');assert.equal(f.tracks[3].paused,false);assert.equal(f.tracks[0].paused,true);
    f.score.setMuted(true);assert.equal(f.tracks[3].paused,true);
  }finally{f.restore();}
});

test('legacy calm playlist uses only verified instrumental recordings',async()=>{
  const {peacefulMusic,TRACKS}=await import('../src/game/music.ts');
  const allowed=new Set(['/audio/meditation-impromptu-01.mp3','/audio/folk-round.mp3','/audio/evening-fall-harp.mp3']);
  for(let age=0;age<=5;age++)for(const season of ['Spring','Summer','Autumn','Winter'])assert.ok(allowed.has(TRACKS[peacefulMusic(age,season)].file));
});

test('calm winters use harp while developed summers gain acoustic folk',async()=>{
 const {peacefulMusic}=await import('../src/game/music.ts');assert.equal(peacefulMusic(0,'Winter'),'harp');assert.equal(peacefulMusic(0,'Summer'),'village');assert.equal(peacefulMusic(2,'Summer'),'folk');
});
test('default calm soundtrack still changes for actual attack and defense, then returns to seasonal peace',()=>{
 const audio=new GameAudio(),stages=[];audio.score={calm:true,update:stage=>stages.push(stage)};
 audio.setMood('peace',0,5,.2,false,'Spring');audio.setMood('pillage',0,5,.2,false,'Spring');audio.setMood('raid',0,5,.2,false,'Spring');audio.setMood('peace',0,5,.2,false,'Spring');
 assert.notEqual(stages[0],'battle');assert.equal(stages[1],'battle');assert.equal(stages[2],'battle');assert.equal(stages[3],stages[0]);
});
test('Skip changes the actual recording and manual choice survives unchanged world mood',()=>{const f=fixture();try{f.score.unlock();f.score.update('village',6,true);f.score.skip();assert.equal(f.score.stage,'harp');assert.equal(f.tracks[0].paused,true);assert.equal(f.tracks[5].paused,false);f.score.update('village',60,true);assert.equal(f.score.stage,'harp');f.score.update('battle',.2,false);assert.equal(f.score.stage,'battle');assert.equal(f.tracks[2].paused,false);}finally{f.restore();}});
test('Skip respects mute, background visibility and calm playlist',()=>{const f=fixture();try{f.score.unlock();f.score.setMuted(true);f.score.skip();assert.equal(f.score.stage,'harp');assert.ok(f.tracks.every(t=>t.paused&&t.volume===0));f.score.setMuted(false);globalThis.document.hidden=true;f.events.get('visibilitychange')();f.score.skip();assert.equal(f.score.stage,'folk');assert.ok(f.tracks.every(t=>t.paused));globalThis.document.hidden=false;f.events.get('visibilitychange')();assert.equal(f.tracks[3].paused,false);for(let i=0;i<10;i++){f.score.skip();assert.ok(['village','harp','folk'].includes(f.score.stage));}}finally{f.restore();}});

test('each season has a start cue and nature moments are spaced and seasonal',async()=>{
  const {SEASON_CUES,natureAmbienceKind,natureAmbienceGap}=await import('../src/game/music.ts');
  for(const s of ['Spring','Summer','Autumn','Winter'])assert.ok(SEASON_CUES[s].notes.length>=2);
  assert.equal(natureAmbienceKind('Winter',.1),'wind');assert.equal(natureAmbienceKind('Spring',.9),'birds');
  assert.ok(natureAmbienceGap(0)>=45&&natureAmbienceGap(1)<=120);
});

test('the long peaceful piano season makes room for a harp interlude, with battle taking priority',()=>{
 const f=fixture();try{
  f.score.unlock();f.score.update('village',22,false);
  f.tracks[0].paused=true;f.tracks[0].listeners.get('ended')();
  f.score.unlock();assert.match(f.score.status,/Quiet/);
  f.score.update('village',16,false);assert.equal(f.score.stage,'harp');
  f.score.update('village',24,false);assert.equal(f.score.stage,'harp');
  f.tracks[5].paused=true;f.tracks[5].listeners.get('ended')();
  f.score.update('village',31,false);assert.equal(f.score.stage,'village');
  f.score.update('battle',2,false);assert.equal(f.score.stage,'battle');
  assert.ok(f.tracks[0].paused);assert.ok(f.tracks[2].volume>0);
  f.tracks[2].paused=true;f.tracks[2].listeners.get('ended')();
  f.score.update('battle',1.6,false);assert.equal(f.tracks[2].paused,false);
 }finally{f.restore();}
});
