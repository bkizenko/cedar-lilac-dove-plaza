import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {GameAudio} from '../src/game/audio.ts';
import {ProceduralAudio} from '../src/game/proceduralAudio.ts';
import {busGain,busOff,normaliseSettings,AUDIO_SETTINGS_KEY,DEFAULT_AUDIO_SETTINGS} from '../src/scene/audioMix.ts';
globalThis.Audio=class{paused=true;volume=0;addEventListener(){}removeEventListener(){}removeAttribute(){}load(){}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}};
globalThis.document={hidden:false,addEventListener(){},removeEventListener(){}};
// fake graph: every node records what it connects to, so we can prove where a one-shot ends up
class N{constructor(k){this.k=k;this.out=[];this.gain={value:1,setTargetAtTime(v){this.value=v;},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};this.frequency={value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}};this.detune={value:0};this.playbackRate={value:1};this.Q={value:0};this.delayTime={value:0};this.pan={value:0};}
 connect(n){this.out.push(n);return n;}disconnect(){}start(){}stop(){}}
const ctx=()=>({currentTime:1,state:'running',sampleRate:8000,destination:new N('dest'),createGain:()=>new N('gain'),createOscillator:()=>new N('osc'),createBiquadFilter:()=>new N('filter'),createDelay:()=>new N('delay'),createStereoPanner:()=>new N('pan'),
 createBuffer:(c,l)=>({getChannelData:()=>new Float32Array(l)}),createBufferSource:()=>new N('src')});
const reach=(from,to,seen=new Set())=>{if(from===to)return true;if(seen.has(from))return false;seen.add(from);return (from.out??[]).some(n=>reach(n,to,seen));};
function rig(){const a=new GameAudio();const c=ctx();a.ctx=c;a.unlocked=true;a.master=new N('master');a.sfx=new N('sfx');a.sfx.connect(a.master);a.master.connect(c.destination);
 a.proc.attach(c,a.master,1);return a;}
const buses=a=>a.proc.buses;

test('settings: separate on/off per bus, defaults on, malformed values fall back',()=>{
 const d=DEFAULT_AUDIO_SETTINGS;assert.equal(d.sfxOff,false);assert.equal(d.musicOff,false);assert.equal(d.ambienceOff,false);
 const n=normaliseSettings({sfxOff:'yes',musicOff:true});assert.equal(n.sfxOff,false);assert.equal(n.musicOff,true);
 const s={...d,sfxOff:true};assert.equal(busGain(s,'sfx'),0);assert.ok(busGain(s,'music')>0);assert.ok(busGain(s,'ambience')>0);assert.ok(busGain(s,'master')>0);
 assert.equal(busOff({...d,muted:true},'music'),true);assert.equal(busOff(s,'master'),false);
});
test('sound effects switch silences only the sfx buses, in the legacy and procedural paths',()=>{
 const a=rig();a.setVolume('master',1);a.setVolume('sfx',1);a.setVolume('music',1);a.setVolume('ambience',1);
 const g=n=>n.gain.value;const on=g(a.sfx),pOn=g(buses(a).sfx);assert.ok(on>0&&pOn>0);
 a.setSfxOff(true);
 assert.equal(g(a.sfx),0);assert.equal(g(buses(a).sfx),0);
 assert.ok(!('music' in buses(a)),'effects device cannot play a competing song');assert.ok(g(buses(a).amb)>0,'nature bus untouched');assert.ok(a.score.volume>0);assert.equal(a.score.muted,false);
 a.setSfxOff(false);assert.equal(g(a.sfx),on);assert.equal(g(buses(a).sfx),pOn);
 a.toggleSfxOff();assert.equal(a.settings.sfxOff,true);a.toggleBusOff('sfx');assert.equal(a.settings.sfxOff,false);
});
test('music and nature switches are independent of effects',()=>{
 const a=rig();a.setBusOff('music',true);assert.equal(a.score.muted,true);assert.ok(a.sfx.gain.value>0);assert.equal(a.score.volume,0);
 a.setBusOff('music',false);a.setBusOff('ambience',true);assert.equal(buses(a).amb.gain.value,0);assert.ok(buses(a).sfx.gain.value>0);assert.equal(a.score.muted,false);
});
test('every one-shot (legacy tones and noise, procedural cues) ends on the sfx bus and never on music or nature',()=>{
 const a=rig();a.setVolume('master',1);
 const made=[];const origG=a.ctx.createGain;a.ctx.createGain=()=>{const n=origG();made.push(n);return n;};
 const names=['click','place','move','chop','hit','death','train','age','win','lose','invalid','horn','bow','drop','rustle','fish','splash','hammer','pillage','fire','birth','trade','thunder'];
 // legacy path (procedural inactive)
 a.proc.active=false;a.noise=a.noise??{};
 for(const n of names){a.lastSfx={};a.voices=0;made.length=0;a.play(n);for(const g of made)assert.ok(reach(g,a.sfx),`legacy ${n} reaches sfx`),assert.ok(!reach(g,buses(a).amb),`legacy ${n} avoids nature`);}
 // procedural path
 a.proc.active=true;const b=buses(a);
 made.length=0;a.proc.playSfx('axe');a.play('chop');a.play('axe');assert.equal(made.length,0,'no synthetic fallback or global woodcutting cue');
 for(const k of ['click','horn','thunder','splash','bell','clash']){made.length=0;a.proc.playSfx(k);const mine=made.filter(g=>g!==b.sfx);assert.ok(mine.some(g=>reach(g,b.sfx)),`proc ${k} reaches sfx bus`);for(const g of mine)assert.ok(!reach(g,b.amb),`proc ${k} avoids music/nature`);}
 for(const kind of ['ordinary','discovery','major','urgent']){
  made.length=0;a.ctx.currentTime+=10;
  assert.ok(a.playMoment(kind,4));assert.ok(made.length>0);
  for(const g of made){assert.ok(reach(g,b.sfx));assert.ok(!reach(g,b.amb));}
 }
 a.proc.rulerEvent('rise');a.proc.diplomacyCue('treaty');
});
test('when effects are off nothing is synthesised',()=>{
 const a=rig();a.setSfxOff(true);let made=0;a.ctx.createOscillator=()=>{made++;return new N('osc');};a.ctx.createBufferSource=()=>{made++;return new N('src');};
 for(const n of ['click','chop','horn','hit'])a.play(n);a.proc.playSfx('click');a.proc.playSfx('horn',3,4);assert.equal(made,0);
 a.setSfxOff(false);a.proc.playSfx('click');assert.ok(made>0);
});
test('persistence: switches reload; broken storage never throws and keeps the session value',()=>{
 const saved=globalThis.localStorage,vals=new Map();globalThis.localStorage={getItem:k=>vals.get(k)??null,setItem:(k,v)=>vals.set(k,v)};
 try{const a=new GameAudio();a.setSfxOff(true);a.setBusOff('ambience',true);assert.ok(vals.has(AUDIO_SETTINGS_KEY));const b=new GameAudio();assert.equal(b.settings.sfxOff,true);assert.equal(b.settings.ambienceOff,true);assert.equal(b.settings.musicOff,false);
  globalThis.localStorage={getItem(){throw Error('blocked');},setItem(){throw Error('full');}};
  const c=new GameAudio();assert.equal(c.settings.sfxOff,false);assert.doesNotThrow(()=>c.setSfxOff(true));assert.equal(c.settings.sfxOff,true);}
 finally{if(saved===undefined)delete globalThis.localStorage;else globalThis.localStorage=saved;}
});
test('audit: no audio output exists outside GameAudio, ProceduralAudio, the scores and the battle sandbox',()=>{
 const hits=[];const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=d+'/'+e.name;if(e.isDirectory())walk(f);else if(/\.(ts|tsx)$/.test(e.name)&&/new (?:webkit)?AudioContext|createOscillator|new Audio\(|\.play\(\)/.test(fs.readFileSync(f,'utf8')))hits.push(f.replace(/.*\/src\//,'src/'));}};
 walk(new URL('../src',import.meta.url).pathname);
 assert.deepEqual(hits.sort(),['src/game/audio.ts','src/game/music.ts','src/game/proceduralAudio.ts','src/game/recordedScore.ts',/* the voice ProceduralAudio lends to the nearest train, on its own effects bus */'src/game/trainSound.ts']);
});
test('silence cuts the final output immediately, survives O, follows other tabs and clears on focus only when allowed',()=>{
 const before=globalThis.window,doc=globalThis.document,listeners={};
 const remove=(k,f)=>{listeners[k]=(listeners[k]??[]).filter(x=>x!==f);if(!listeners[k].length)delete listeners[k];};
 const add=(k,f)=>(listeners[k]??=[]).push(f);
 const emit=(k,event)=>{for(const f of [...(listeners[k]??[])])f(event);};
 let focus=true;
 try{
  globalThis.window={addEventListener:add,removeEventListener:remove};
  globalThis.document={hidden:false,hasFocus:()=>focus,addEventListener:add,removeEventListener:remove};
  const a=rig();a.ctx.close=()=>{};a.setMuted(true);
  assert.equal(a.master.gain.value,0);assert.equal(buses(a).master.gain.value,0);
  a.toggleSfxOff();a.toggleSfxOff();assert.equal(a.master.gain.value,0);
  a.setMuted(false);assert.ok(a.master.gain.value>0);
  focus=false;emit('blur',{type:'blur'});assert.equal(a.master.gain.value,0);assert.equal(a.settings.muted,false);
  emit('storage',{key:AUDIO_SETTINGS_KEY,newValue:JSON.stringify({...a.settings,muted:true})});
  focus=true;emit('focus',{type:'focus'});assert.equal(a.master.gain.value,0);
  emit('storage',{key:AUDIO_SETTINGS_KEY,newValue:JSON.stringify({...a.settings,muted:false})});
  assert.ok(a.master.gain.value>0);
  globalThis.document.hidden=true;emit('visibilitychange',{type:'visibilitychange'});
  assert.equal(a.master.gain.value,0);assert.equal(a.playMoment('urgent'),false);
  globalThis.document.hidden=false;emit('visibilitychange',{type:'visibilitychange'});assert.ok(a.master.gain.value>0);
  a.setVolume('master',0);assert.equal(a.master.gain.value,0);
  a.dispose();assert.deepEqual(Object.keys(listeners),[]);
 }finally{globalThis.document=doc;if(before===undefined)delete globalThis.window;else globalThis.window=before;}
});
test('neither water loop starts even directly on the coastline',()=>{
 const a=rig();a.proc.env.surf=1;a.proc.env.river=1;a.proc.env.wind=1;
 a.proc.updateBeds(0);assert.ok(!a.proc.beds.has('surf'));assert.ok(!a.proc.beds.has('river'));
 const wind=a.proc.beds.get('wind');assert.ok(wind.gain.gain.value>0);
 a.proc.env.wind=0;a.proc.updateBeds(.5);assert.equal(wind.gain.gain.value,0);
});

test('construction, placement and unrecorded chopping stay silent while ordinary clicks still play in both mixers',()=>{
 for(const active of [false,true]){
  const a=rig();a.proc.active=active;
  let voices=0;
  a.ctx.createOscillator=()=>{voices++;return new N('osc');};
  a.ctx.createBufferSource=()=>{voices++;return new N('src');};
  for(const n of ['place','hammer','chop','axe'])a.play(n);
  a.proc.playSfx('hammer',1,1);a.proc.playSfx('axe',1,1);
  assert.equal(voices,0);
  a.play('click');assert.ok(voices>0);
  const before=voices;
  a.setMuted(true);a.ctx.currentTime+=10;a.play('click');a.proc.playSfx('click');
  assert.equal(voices,before);
 }
});

test('only the campaign score may play, even with three gatherings and an old oscillator preference',()=>{
 const old=globalThis.localStorage;
 globalThis.localStorage={getItem:k=>k==='hearthwild.proceduralMusic'?'1':null,setItem(){}};
 try{
  const a=rig(),c=a.ctx;
  a.setScoreIdentity(778,'skoldar');
  a.setBusOff('ambience',true);a.setBusOff('sfx',true);
  assert.equal(a.score.muted,false);
  let oscillators=0;
  c.createOscillator=()=>{oscillators++;return new N('osc');};
  const stages=[];
  a.score.update=(scene)=>stages.push(scene.mood);
  const world={score:{seed:778,tradeActive:false,mood:'peace'},env:{biome:'plains',weather:'clear',hour:20,season:'Spring'},paused:false,
   listener:{x:0,z:0,dist:8,yaw:0},emitters:[],gatherings:{seed:778,time:22,
   sites:[0,1,2].map(i=>({key:'hall'+i,team:0,x:0,z:i,strength:1,level:5,stock:i,age:5,kind:'hall'}))}};
  a.updateWorld(.01,world);a.setMood('peace',1,20,.01,false,'Spring');
  assert.equal(oscillators,0,'no parallel gathering notes or old oscillator score');
  assert.deepEqual(stages,['peace']);
  a.setMood('raid');assert.equal(stages.at(-1),'raid');
  a.setTitleOpen(true);assert.equal(a.master.gain.value,0);
  a.setMood('peace');assert.equal(stages.length,2);
  a.setScoreIdentity(779,'skoldar');a.setTitleOpen(false);
  a.setMood('peace');assert.equal(stages.at(-1),'peace');
  a.dispose();
 }finally{if(old===undefined)delete globalThis.localStorage;else globalThis.localStorage=old;}
});
test('a second engine retires the previous context and neither repeated unlock nor disposal resumes it',()=>{
 const win=globalThis.window;
 const live=new Set();
 globalThis.window={AudioContext:class {
  constructor(){Object.assign(this,ctx());live.add(this);}
  resume(){return Promise.resolve();}
  close(){live.delete(this);return Promise.resolve();}
 }};
 try{
  const a=new GameAudio(),b=new GameAudio();
  a.unlock();a.unlock();assert.equal(live.size,1);
  const previous=a.ctx;
  b.unlock();assert.equal(live.size,1);assert.ok(!live.has(previous));
  assert.equal(a.ctx,null);assert.equal(a.score.deck,null);assert.equal(a.proc.active,false);
  a.unlock();assert.equal(live.size,1);
  b.dispose();b.dispose();assert.equal(live.size,0);
 }finally{if(win===undefined)delete globalThis.window;else globalThis.window=win;}
});

test('visible game score survives a stale desktop focus event but hidden tabs remain silent',()=>{
 const oldW=globalThis.window,oldD=globalThis.document;const listeners={};
 try{globalThis.window={addEventListener:(k,f)=>{listeners[k]=f;},removeEventListener(){}};
  globalThis.document={hidden:false,hasFocus:()=>false,addEventListener:(k,f)=>{listeners[k]=f;},removeEventListener(){}};
  const a=rig();a.setMuted(false);assert.equal(a.score.muted,false);
  listeners.blur({type:'blur'});assert.equal(a.score.muted,false);assert.equal(a.master.gain.value,0);
  globalThis.document.hidden=true;listeners.visibilitychange({type:'visibilitychange'});assert.equal(a.score.muted,true);
  globalThis.document.hidden=false;listeners.visibilitychange({type:'visibilitychange'});assert.equal(a.score.muted,false);
 }finally{globalThis.window=oldW;globalThis.document=oldD;}
});
