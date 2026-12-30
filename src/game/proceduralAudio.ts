/** One-shots and environmental beds only. The single music owner lives in GameAudio.
 * This graph never schedules any pitched accompaniment. */
import {seededRandom,hashSeed} from '../scene/buildingParts';
import {MomentGate,momentRecipe,type MomentKind} from './momentAudio';
import {FightMixer,FIGHT_MIX,fightEvent,type FightDetail,type FightEvent} from './fightSounds';
import {FIGHT_FILE,FIGHT_TYPES,FIGHT_SCALE} from './fightClips';
import {WORLD_FILE,WORLD_TYPES,WORLD_SCALE,WORLD_CLIPS,type WorldClip} from './worldClips';
import {LorryVoice,type LorryHeard} from './lorrySound';
import {PlaneVoice,type PlaneHeard} from './planeSound';
import {TrainVoice,type TrainHeard} from './trainSound';
import type {GatheringSite} from '../scene/gatheringMusic';
import {ENV_LAYERS,BED_PARAMS,SFX_SPECS,VoiceBudget,envMix,envEvents,envRecipe,sfxRecipe,atEar,BANGS,bangRecipe,type BangKind,smoothEnv,emitterGain,busGain,DuckFollower,sfxDuckLoad,
 DEFAULT_AUDIO_SETTINGS,busOff,type AudioSettings,type ScoreInput,type EnvInput,type EnvLayer,type SfxKind,type Recipe} from '../scene/audioMix';

export type Emitter={kind:SfxKind;x:number;z:number};
export type WorldAudio={score:ScoreInput;env:EnvInput;biome:string;listener:{x:number;z:number;yaw:number;dist:number};emitters:Emitter[];paused:boolean;/** gathering music (musicVersion 1 worlds): places where a society sings and plays, read from real state */gatherings?:{sites:GatheringSite[];time:number;seed:number}};

/** Work and water that is played from recordings. The made-up versions are used only where recordings cannot be loaded at all. */
const RECORDED:Partial<Record<SfxKind,WorldClip>>={pick:'pick',hoe:'hoe',saw:'saw',creak:'creak',splash:'splash',oar:'oar',hull:'hull',sail:'sail',ram:'ram',wave:'wave'};
const ONLY_RECORDED=new Set<SfxKind>(['oar','hull','sail','ram','wave']);

/** One file with many short recordings in it: fetched when first needed, let go when unused. */
class Reel{
 buffer:AudioBuffer|null=null;state:'none'|'loading'|'ready'|'failed'='none';usedAt=0;
 private file:string;private types:readonly string[];
 constructor(file:string,types:readonly string[]){this.file=file;this.types=types;}
 need(ctx:AudioContext,done?:()=>void){
  this.usedAt=ctx.currentTime;if(this.state!=='none')return;
  if(typeof fetch!=='function'||typeof ctx.decodeAudioData!=='function'){this.state='failed';return;}
  this.state='loading';
  // Half the usual sample rate is plenty for blows, shouts and water, and takes half the memory.
  const Offline=(globalThis as {OfflineAudioContext?:typeof OfflineAudioContext}).OfflineAudioContext,small=()=>{try{return Offline?new Offline(1,1,24000):ctx;}catch{return ctx;}};
  const read=async(ext:string)=>{const r=await fetch(this.file+ext);if(!r.ok)throw Error('missing');return small().decodeAudioData(await r.arrayBuffer());};
  void read(this.types[0]).catch(()=>read(this.types[1])).then(b=>{if(this.state==='loading'){this.buffer=b;this.state='ready';done?.();}}).catch(()=>{if(this.state==='loading')this.state='failed';});
 }
 rest(now:number,after:number){if(this.buffer&&now-this.usedAt>after)this.drop();}
 drop(){this.buffer=null;this.state='none';}
}

export class ProceduralAudio{
 ctx:AudioContext|null=null;active=false;
 private buses:{master:GainNode;sfx:GainNode;amb:GainNode}|null=null;
 private beds=new Map<EnvLayer,{gain:GainNode;level:number;stop:()=>void}>();
 private noise:AudioBuffer|null=null;private rng=seededRandom(0x5eed);private budget=new VoiceBudget(20);
 private axeBuffers:AudioBuffer[]=[];private axeNext=0;
 private voices=new Map<number,()=>void>();private stopSounds=new Set<()=>void>();
 private env=Object.fromEntries(ENV_LAYERS.map(l=>[l,0])) as Record<EnvLayer,number>;
 private settings:AudioSettings={...DEFAULT_AUDIO_SETTINGS};private seed=1;
 /** Music ducks under busy effects: followed per frame from the voices started since the last update. */
 private duckFollow=new DuckFollower();private duckImpulse=0;duck=1;

 /** Call once from a user gesture with the shared context and its destination node. */
 attach(ctx:AudioContext,dest:AudioNode,seed=1){
  if(this.ctx)return;this.ctx=ctx;this.seed=seed;this.rng=seededRandom(hashSeed(seed,'audio'));
  const mk=()=>{const g=ctx.createGain();return g;};
  const master=mk(),sfx=mk(),amb=mk();sfx.connect(master);amb.connect(master);master.connect(dest);
  this.buses={master,sfx,amb};this.noise=this.makeNoise(ctx);
  this.active=true;this.applySettings();
  // Decode once, outside the hot path. A missing recording leaves the disliked synthetic chop silent.
  if(typeof ctx.decodeAudioData==='function'&&typeof fetch==='function')void this.loadAxeRecordings(ctx);
 }
 private async loadAxeRecordings(ctx:AudioContext){
  const samples=await Promise.all([1,2,3].map(async i=>{try{const r=await fetch(`/audio/sfx/axe-${i}.ogg`);return r.ok?await ctx.decodeAudioData(await r.arrayBuffer()):null;}catch{return null;}}));
  if(this.active&&this.ctx===ctx)this.axeBuffers=samples.filter((b):b is AudioBuffer=>b!==null);
 }
 setSettings(s:AudioSettings){this.settings=s;this.applySettings();}
 private applySettings(){
  if(!this.ctx||!this.buses)return;const t=this.ctx.currentTime,b=this.buses,s=this.settings;
  // master carries mute and master; each bus is its own slider (busGain already multiplies master for sub-buses, so master node stays at 1 unless muted)
  const level=(node:GainNode,gain:number)=>{
   node.gain.cancelScheduledValues?.(t);
   if(!gain){node.gain.value=0;node.gain.setValueAtTime?.(0,t);}else node.gain.setTargetAtTime(gain,t,.045);
  };
  level(b.master,s.muted?0:1);
  level(b.sfx,busGain(s,'sfx'));level(b.amb,busGain(s,'ambience'));
 }
 /** Slow diplomacy events get a short cue on the sfx bus (muted by the same mute key): a claim raised against us rings the bell, a treaty or marriage signed sounds the horn. */
 diplomacyCue(kind:'claim'|'treaty'){if(this.ctx&&this.active)this.playSfx(kind==='claim'?'bell':'horn');}
 rulerEvent(tone:'mourning'|'rise'){if(this.ctx&&this.active)this.playSfx(tone==='mourning'?'bell':'horn');}

 update(dt:number,w:WorldAudio){
  const ctx=this.ctx,b=this.buses;if(!ctx||!b||!this.active)return;
  // The shared context also carries the score. Pausing the world must not freeze
  // a work stroke halfway through, then replay it when the player resumes.
  if(globalThis.document?.hidden||this.settings.muted||this.settings.master===0)return;
  if(w.paused||ctx.state!=='running')return;
  const t=ctx.currentTime;
  smoothEnv(this.env,envMix(w.env),dt);this.updateBeds(t);
  if(!busOff(this.settings,'ambience')&&this.settings.ambience>0)for(const e of envEvents(this.env,dt,this.rng)){
   const rec=envRecipe(e.kind,w.biome,w.env.hour,this.rng);
   this.play(rec,b.amb,t+e.delay,e.gain*(e.kind==='crackle'?.8:1),(this.rng()-.5)*(e.kind==='thunder'?0:1.2));
  }
  if(!busOff(this.settings,'sfx'))this.updateEmitters(dt,w);
  if(w.score.mood!=='peace')this.readyFight();this.restReels(t);
  this.duck=this.duckFollow.step(this.duckImpulse,dt);this.duckImpulse=0;
 }
 private updateEmitters(dt:number,w:WorldAudio){
  const L=w.listener;
  for(const e of w.emitters){if(e.kind==='axe'||e.kind==='hammer')continue;const spec=SFX_SPECS[e.kind];const dx=e.x-L.x,dz=e.z-L.z;
   if(dx*dx+dz*dz>=spec.spatial.max**2||this.rng()>dt/Math.max(.2,spec.cooldown*1.4))continue;
   this.playSfx(e.kind,dx,dz,L.dist,L.yaw);}
 }
 /** Play a sound kind. dx,dz are metres relative to the listener (omit for a non-positional cue). */
 playSfx(kind:SfxKind,dx?:number,dz?:number,camDist=0,yaw=0){
  if(kind==='wave'&&(busOff(this.settings,'ambience')||!this.settings.ambience))return;
  const ctx=this.ctx,b=this.buses;if(kind==='hammer'||!ctx||!b||!this.active||ctx.state!=='running'||!busGain(this.settings,'sfx')||globalThis.document?.hidden)return;
  // Axe is recorded, never a global cue or a synthetic substitute. The visual strike owns its timing.
  if(kind==='axe'&&(dx===undefined||dz===undefined||!this.axeBuffers.length))return;
  // The recorded horn and the recorded crash replace the made-up ones as soon as they are in memory.
  if(this.fightReel.buffer&&(kind==='horn'||kind==='clash')&&this.playFight(kind==='horn'?'fight:horn':'fight:hit',{weapon:'club',target:'wood',heavy:true},dx??0,dz??0,dx===undefined?0:camDist,yaw))return;
  const spec=SFX_SPECS[kind],pos=dx!==undefined&&dz!==undefined,sp=pos?emitterGain(dx!,dz!,spec.spatial,camDist,yaw):{gain:1,pan:0,dist:0};
  const g=sp.gain*spec.gain,v=this.budget.acquire(kind,g,ctx.currentTime);if(!v)return;
  for(const id of v.evicted)this.voices.get(id)?.();
  this.duckImpulse=Math.max(this.duckImpulse,sfxDuckLoad(kind,g));
  if(this.playWorldClip(kind,g,sp.pan,sp.dist,v.id))return;
  if(kind==='axe')this.playAxe(b.sfx,g,sp.pan,v.id);
  else this.play(sfxRecipe(kind,this.rng),b.sfx,ctx.currentTime,g,sp.pan,v.id);
 }

 /** Fighting is recorded. One file holds every take; it is fetched when a fight is near and let go when peace has lasted. */
 private fightReel=new Reel(FIGHT_FILE,FIGHT_TYPES);private worldReel=new Reel(WORLD_FILE,WORLD_TYPES);private lastTake=new Map<WorldClip,number>();
 private fightMixer=new FightMixer(()=>this.rng());
 private waiting:{e:FightEvent;d?:FightDetail;dx:number;dz:number;dist:number;yaw:number;t:number}[]=[];
 /** Fetch the fighting sounds ahead of the first blow. Safe to call often. */
 readyFight(){
  const ctx=this.ctx;if(!ctx||!this.active)return;
  this.fightReel.need(ctx,()=>{const now=ctx.currentTime,late=this.waiting;this.waiting=[];if(this.active&&this.ctx===ctx)for(const w of late)if(now-w.t<1.2)this.playFight(w.e,w.d,w.dx,w.dz,w.dist,w.yaw);});
 }
 /** Plays part of a reel in place. */
 private playTake(buffer:AudioBuffer,at:number,start:number,length:number,rate:number,gain:number,cut:number,pan:number,dest:AudioNode,voiceId?:number){
  const ctx=this.ctx!,src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),nodes:AudioNode[]=[src,f,g];
  src.buffer=buffer;src.playbackRate.value=rate;f.type='lowpass';f.frequency.value=cut;f.Q.value=.5;g.gain.value=gain;
  src.connect(f);f.connect(g);g.connect(this.output(dest,pan,nodes));
  src.onended=this.trackSound(nodes,[src],at+length/rate,voiceId);src.start(at,start,length);
 }
 /** True when this kind belongs to the recordings (played now, or still loading), so nothing made up may stand in for it. */
 private playWorldClip(kind:SfxKind,gain:number,pan:number,dist:number,voiceId:number):boolean{
  const clip=RECORDED[kind],ctx=this.ctx!;if(!clip)return false;
  this.worldReel.need(ctx);const buffer=this.worldReel.buffer;
  if(!buffer){if(this.worldReel.state==='failed'&&!ONLY_RECORDED.has(kind))return false;this.budget.release(voiceId);return true;}
  const all=WORLD_CLIPS[clip],last=this.lastTake.get(clip)??-1;let take=Math.floor(this.rng()*all.length)%all.length;if(take===last)take=(take+1)%all.length;this.lastTake.set(clip,take);
  const [start,length]=all[take];
  this.playTake(buffer,ctx.currentTime,start,length,.93+this.rng()*.14,gain*WORLD_SCALE*(.8+.35*this.rng())*1.5,1500+7500/(1+(dist/40)**2),pan,kind==='wave'?this.buses!.amb:this.buses!.sfx,voiceId);
  return true;
 }
 private bangAt=new Map<string,number>();private deafAt=-1e9;private deafBy=0;
 /** 0..1: how much a bang close by has taken from the hearing just now. */
 private get deaf(){const t=(this.ctx?.currentTime??0)-this.deafAt;return t<0||t>4?0:this.deafBy*Math.exp(-t*1.1);}
 /** Guns, shells, stones and drums, from where they are. close: the player stands there in person. */
 bang(kind:BangKind,heavy:boolean,dx:number,dz:number,camDist:number,yaw:number):void{
  const ctx=this.ctx,b=this.buses;if(!ctx||!b||!this.active||ctx.state!=='running'||!busGain(this.settings,'sfx')||globalThis.document?.hidden)return;
  const B=BANGS[kind],now=ctx.currentTime,close=camDist<4,sp=emitterGain(dx,dz,B.spatial,camDist,yaw);if(sp.gain<.02||now-(this.bangAt.get(kind)??-9)<B.gap)return;this.bangAt.set(kind,now);
  const ear=close?atEar(dx,dz,yaw):{pan:sp.pan,clear:1},far=Math.min(1,1/(1+(sp.dist/70)**2)+.12)*ear.clear*(1-.7*this.deaf);
  // far off only the low part arrives, and late
  this.play(bangRecipe(kind,this.rng,heavy).map(p=>p.fc?{...p,fc:Math.max(90,p.fc*far)}:p),b.sfx,now+Math.min(.6,sp.dist/340),B.gain*sp.gain*(1-.5*this.deaf),ear.pan);
  this.duckImpulse=Math.max(this.duckImpulse,Math.min(.5,sp.gain*.4));
  const big=kind==='cannon'||kind==='shellburst',ring=close?(big?1.1:.6)*Math.max(0,1-sp.dist/(big?16:4.5)):0;
  if(ring>.15&&ring>this.deaf){this.deafAt=now;this.deafBy=Math.min(.95,ring);this.play([{wave:'sine',f0:1180,atk:.05,dur:2.4,gain:.02*ring}],b.sfx,now+.06,1,0);}
 }
 /** One event of a fight, dx,dz metres from where the player looks. Returns how many recordings it started. */
 playFight(name:string,d:FightDetail|undefined,dx:number,dz:number,camDist=0,yaw=0):number{
  const ctx=this.ctx,b=this.buses,e=fightEvent(name);if(!e||!ctx||!b||!this.active||ctx.state!=='running'||!busGain(this.settings,'sfx')||globalThis.document?.hidden)return 0;
  const close=camDist<4;const sp=emitterGain(dx,dz,{ref:close?4.5:FIGHT_MIX.nearMetres,max:e==='fight:horn'||e==='fight:roar'?FIGHT_MIX.farMetres*2:FIGHT_MIX.farMetres,rolloff:e==='fight:horn'?.35:1},camDist,yaw);if(!sp.gain)return 0;
  this.readyFight();const buffer=this.fightReel.buffer;
  if(!buffer){if(this.fightReel.state==='loading'){this.waiting.push({e,d,dx,dz,dist:camDist,yaw,t:ctx.currentTime});if(this.waiting.length>3)this.waiting.shift();}return 0;}
  const ear=close?atEar(dx,dz,yaw):null,clear=(ear?.clear??1)*(1-.8*this.deaf);if(ear)sp.pan=ear.pan;this.fightMixer.close=close;
  const now=ctx.currentTime,voices=this.fightMixer.plan(e,d,sp,now);
  for(const v of voices){
   this.playTake(buffer,now+v.delay,v.start,v.length,v.rate,v.gain*FIGHT_SCALE*(1-.4*this.deaf),Math.max(300,v.cut*clear),v.pan,b.sfx);
   this.duckImpulse=Math.max(this.duckImpulse,Math.min(.4,v.gain*.3));
  }
  return voices.length;
 }
 /** Give the memory back once nothing has been heard from a reel for a while. */
 private restReels(now:number){if(!this.fightMixer.busy(now))this.fightReel.rest(now,180);this.worldReel.rest(now,300);}

 private momentGate=new MomentGate();
 /** Each phrase is one limited event on the effects bus. Louder events briefly lower the score. */
 playMoment(kind:MomentKind,age:number){
  const ctx=this.ctx,b=this.buses;
  if(!ctx||!b||!this.active||ctx.state!=='running'||!busGain(this.settings,'sfx')||globalThis.document?.hidden)return false;
  const now=ctx.currentTime;
  if(!this.momentGate.admit(kind,now))return false;
  const end=this.play(momentRecipe(kind,age),b.sfx,now+.012,1,0);
  if(kind!=='ordinary')this.duckImpulse=Math.max(this.duckImpulse,kind==='urgent'?.85:.44);
  return end>now;
 }

 private train:TrainVoice|null=null;
 /** The nearest train, once a picture; nothing is made until there is one. */
 private lorry:LorryVoice|null=null;
 lorryNear(h:LorryHeard|null,paused:boolean){const ctx=this.ctx,b=this.buses;if(!ctx||!b||!this.noise||!this.active||ctx.state!=='running'||!h&&!this.lorry)return;(this.lorry??=new LorryVoice(ctx,b.sfx,this.noise)).update(h,paused);}
 private plane:PlaneVoice|null=null;
 planeNear(h:PlaneHeard|null,paused:boolean){const ctx=this.ctx,b=this.buses;if(!ctx||!b||!this.noise||!this.active||ctx.state!=='running'||!h&&!this.plane)return;(this.plane??=new PlaneVoice(ctx,b.sfx,this.noise)).update(h,paused);}
 trainNear(h:TrainHeard|null,paused:boolean){const ctx=this.ctx,b=this.buses;if(!ctx||!b||!this.noise||!this.active||ctx.state!=='running'||!h&&!this.train)return;(this.train??=new TrainVoice(ctx,b.sfx,this.noise)).update(h,paused);}
 /** The hand on the cord. */
 trainCall(kind:0|1|2){this.train?.call(kind,true);}
 // ---- ambience beds
 private updateBeds(t:number){
  for(const l of ENV_LAYERS){
   // Distance to a sampled wet tile does not prove there are waves or running water.
   if(l==='surf'||l==='river')continue;
   const p=BED_PARAMS[l];if(!p)continue;const g=this.env[l];let bed=this.beds.get(l);
   if(!bed){if(g<.02)continue;bed=this.makeBed(p);this.beds.set(l,bed);}
   bed.gain.gain.setTargetAtTime(g*bed.level,t,.4);}
 }
 private makeBed(p:NonNullable<typeof BED_PARAMS[EnvLayer]>){
  const ctx=this.ctx!,src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),lfo=ctx.createOscillator(),depth=ctx.createGain();
  src.buffer=this.noise;src.loop=true;f.type=p.filter;f.frequency.value=p.fc;f.Q.value=p.q;g.gain.value=0;
  const mod=ctx.createGain();mod.gain.value=1;const nodes:AudioNode[]=[src,f,g,lfo,depth,mod];
  lfo.frequency.value=p.lfoHz*(.8+this.rng()*.4);depth.gain.value=p.lfoDepth*.5;lfo.connect(depth);depth.connect(mod.gain);
  src.connect(f);f.connect(mod);mod.connect(g);g.connect(this.buses!.amb);src.start(ctx.currentTime,this.rng()*3);lfo.start();
  // wind and rain also sweep their filter so they breathe
  if(p.lfoDepth>=.5){const fd=ctx.createGain();fd.gain.value=p.fc*.35;lfo.connect(fd);fd.connect(f.frequency);nodes.push(fd);}
  return {gain:g,level:p.level*.48,stop:()=>{try{src.stop();lfo.stop();}catch{}for(const n of nodes)n.disconnect();}};
 }
 /** Brown-ish noise with an equal-power crossfaded seam so the 6 s loop has no click. */
 private makeNoise(ctx:AudioContext){
  const len=Math.floor(ctx.sampleRate*6),x=Math.floor(ctx.sampleRate*.5),n=ctx.createBuffer(1,len,ctx.sampleRate),d=n.getChannelData(0),r=seededRandom(hashSeed(this.seed,'noise'));
  const raw=new Float32Array(len+x);let last=0;for(let i=0;i<raw.length;i++){const w=r()*2-1;last=(last+.12*w)/1.12;raw[i]=w*.55+last*5;}
  for(let i=0;i<len;i++)d[i]=raw[i];
  for(let i=0;i<x;i++){const a=i/x;d[i]=raw[i]*Math.sin(a*Math.PI/2)+raw[len+i]*Math.cos(a*Math.PI/2);}
  let peak=0;for(let i=0;i<len;i++)peak=Math.max(peak,Math.abs(d[i]));if(peak>0)for(let i=0;i<len;i++)d[i]/=peak;
  return n;
 }

 /** Finish once; evictions actually stop audio, rather than only deleting a budget entry. */
 private trackSound(nodes:AudioNode[],sources:AudioScheduledSourceNode[],end:number,voiceId?:number){
  const ctx=this.ctx!;let closed=false,timer:ReturnType<typeof setTimeout>;
  const stop=()=>{if(closed)return;closed=true;clearTimeout(timer);
   for(const source of sources){try{source.stop();}catch{}}
   for(const node of nodes){try{node.disconnect();}catch{}}
   this.stopSounds.delete(stop);
   if(voiceId!==undefined){this.voices.delete(voiceId);this.budget.release(voiceId);}
  };
  this.stopSounds.add(stop);if(voiceId!==undefined)this.voices.set(voiceId,stop);
  timer=globalThis.setTimeout(stop,Math.max(50,(end-ctx.currentTime)*1000+50));
  return stop;
 }
 private output(dest:AudioNode,pan:number,nodes:AudioNode[]):AudioNode{
  const ctx=this.ctx!;
  if(pan!==0&&typeof ctx.createStereoPanner==='function'){const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));p.connect(dest);nodes.push(p);return p;}
  return dest;
 }
 private playAxe(dest:AudioNode,gain:number,pan:number,id:number){
  const ctx=this.ctx!,buffer=this.axeBuffers[this.axeNext++%this.axeBuffers.length],src=ctx.createBufferSource(),g=ctx.createGain(),nodes:AudioNode[]=[src,g];
  src.buffer=buffer;src.playbackRate.value=.93+this.rng()*.14;
  // Recorded close-up strikes are substantially quieter than alarms and combat.
  g.gain.value=gain*.55;src.connect(g);g.connect(this.output(dest,pan,nodes));
  const stop=this.trackSound(nodes,[src],ctx.currentTime+buffer.duration/src.playbackRate.value,id);
  src.onended=stop;src.start(ctx.currentTime);
 }
 /** Plays a recipe; returns the context time when it ends. */
 private play(rec:Recipe,dest:AudioNode,t0:number,gain:number,pan:number,voiceId?:number):number{
  const ctx=this.ctx!;let end=t0;
  const nodes:AudioNode[]=[],sources:AudioScheduledSourceNode[]=[],out=this.output(dest,pan,nodes);
  for(const p of rec){
   const at=t0+(p.at??0),stop=at+p.atk+p.dur+.05;end=Math.max(end,stop);
   const g=ctx.createGain(),peak=Math.max(.0002,p.gain*gain);nodes.push(g);
   g.gain.setValueAtTime(0.0001,at);g.gain.linearRampToValueAtTime(peak,at+Math.max(.001,p.atk));g.gain.exponentialRampToValueAtTime(.0001,at+p.atk+p.dur);
   let node:AudioNode;
   if(p.wave==='noise'){const s=ctx.createBufferSource();s.buffer=this.noise;s.loop=true;s.start(at,this.rng()*4);s.stop(stop);node=s;nodes.push(s);sources.push(s);}
   else{const o=ctx.createOscillator();o.type=p.wave;o.frequency.setValueAtTime(p.f0,at);if(p.f1)o.frequency.exponentialRampToValueAtTime(Math.max(20,p.f1),at+p.atk+p.dur);
    if(p.vib){const l=ctx.createOscillator(),d=ctx.createGain();l.frequency.value=p.vib.hz;d.gain.value=p.vib.cents;l.connect(d);d.connect(o.detune);l.start(at);l.stop(stop);nodes.push(l,d);sources.push(l);}
    o.start(at);o.stop(stop);node=o;nodes.push(o);sources.push(o);}
   if(p.filter){const f=ctx.createBiquadFilter();f.type=p.filter;f.frequency.setValueAtTime(p.fc??1000,at);if(p.fc1)f.frequency.exponentialRampToValueAtTime(Math.max(20,p.fc1),at+p.atk+p.dur);f.Q.value=p.q??1;node.connect(f);node=f;nodes.push(f);}
   if(p.am){const a=ctx.createGain(),l=ctx.createOscillator(),d=ctx.createGain();a.gain.value=1-p.am.depth/2;l.frequency.value=p.am.hz;d.gain.value=p.am.depth/2;l.connect(d);d.connect(a.gain);l.start(at);l.stop(stop);node.connect(a);node=a;nodes.push(a,l,d);sources.push(l);}
   node.connect(g);g.connect(out);
  }
  this.trackSound(nodes,sources,end,voiceId);
  return end;
 }
 dispose(){
  this.active=false;this.train?.dispose();this.train=null;
  for(const stop of this.stopSounds)stop();this.axeBuffers=[];this.axeNext=0;this.fightReel.drop();this.worldReel.drop();this.waiting=[];
  this.buses?.master.disconnect();
  for(const b of this.beds.values())b.stop();
  this.beds.clear();this.buses=null;this.ctx=null;
 }
}
