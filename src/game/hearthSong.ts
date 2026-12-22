/** One ancestral tune per people and world. All randomness is private to the score.
 * The note list also serves as a reproducible test fixture independent of Web Audio. */
import {hashSeed,seededRandom} from '../scene/buildingParts';
import {MODES,musicDuck} from '../scene/audioMix';
import type {MusicStage} from './music';
import type {CivId} from '../scene/civStyles';

type Voice='reed'|'lyre'|'bow'|'skin';
type Tone={at:number;duration:number;voice:Voice;midi:number;gain:number};
const scales=[MODES.pentatonic,MODES.minorPentatonic,[0,2,5,7,10],[0,3,5,7,9]];
const names=['Willow','Rowan','Reed','Ash','Sedge','Alder','Heather','Ember'];
const places=['Water','Crossing','Vale','Hill','Shore','Wood','Marsh','Pass','Fields'];
const subtitles=['The Long Path','Smoke at Dawn','The Homecoming','Beyond the Ford'];
// Original orchestrations for the fictional peoples. The landscape informs
// phrasing, scale and instrumentation, with no sampled songs or historical claims.
type Tradition=[string,number,'bow'|'reed'|'lyre',number,number,number];
const traditions:Record<CivId,Tradition>={
 skoldar:['Oar and tide',1,'bow',48,48,0],
 brythen:['The hill fold',3,'reed',53,52,.2],
 aureline:['Harbor lamps',0,'lyre',57,51,.12],
 sandrill:['Cliff road',2,'lyre',48,50,.33],
 tigrane:['The river gate',3,'bow',52,51,.15],
 nilemark:['Floodplain',0,'reed',48,50,.28],
 sahelan:['Earth towers',1,'lyre',56,49,.25],
 hanrei:['Timber court',0,'lyre',46,53,0],
 vedara:['After rain',3,'reed',50,51,.34],
 steppan:['Far riders',2,'bow',59,49,.3],
 quillan:['Terraces',1,'reed',47,53,.1],
 kaaltun:['Forest steps',2,'reed',58,50,.37],
 mekhari:['The long range',0,'bow',50,50,.2],
 rusvolt:['Deep winter',3,'bow',45,49,0],
};
export function tune(seed:number,people:string){
 const culture=people.toLowerCase().replace(/^civ:/,'');
 const lineage=hashSeed('ancestry',culture),key=hashSeed(lineage,seed,'song');
 const random=seededRandom(key),pick=(n:number)=>Math.floor(random()*n);
 const [tradition,mode,lead,tempo,bass,lilt]=Object.hasOwn(traditions,culture)
   ?traditions[culture as CivId]:Object.values(traditions)[lineage%14];
 const scale=scales[mode],root=bass+pick(4);
 const motif=[0,1+pick(2),3+pick(2),2+pick(2),pick(2),0];
 return {key,scale,root,motif,lead,bpm:tempo+pick(6),lilt,tradition,
  name:names[pick(names.length)]+' '+places[pick(places.length)]};
}
type Tune=ReturnType<typeof tune>;
export function verse(t:Tune,section:number,stage:MusicStage,age:number,population:number){
 const random=seededRandom(hashSeed(t.key,section)),notes:Tone[]=[];
 const battle=stage==='battle',feast=stage==='folk'||stage==='celtic',winter=stage==='harp';
 const beat=60/(t.bpm+(battle?15:feast?5:winter?-3:0));
 const pitch=(d:number)=>{
  const note=t.root+12*Math.floor(d/5)+t.scale[(d+50)%5];
  return note<36?note+12:note; // Invert very low bass onto the small speaker's usable range.
 };
 const put=(a:number,v:Voice,d:number,dur:number,vol:number)=>{
  const at=a*beat+random()*.06;
  notes.push({at,voice:v,midi:v==='skin'?43:pitch(d),duration:dur*beat,gain:vol*(.85+.15*random())});
 };
 // Slow moving string harmony. Long rests between the solo calls leave space
 // for nearby work. Only the closing line answers with the full family of voices.
 const [,rise,peak,fall,step]=t.motif;
 const phrases=[[0,rise,peak],[fall,step],[step,peak,3,fall],[3,rise,0]];
 const bass=[-5,-7,-6,-5];
 for(let line=0;line<4;line++){
  const i=line*8,ending=line===3;
  const response=line===1||section%3===2&&line===2;
  const voice=response?(t.lead==='reed'?'lyre':'reed'):t.lead;
  const melody=phrases[line];
  const beats=line===2?[.75,2.5,3.5,5]:[1,3.25,4.75];
  const start=bass[line];
  put(i,'bow',start,8.6,.49);
  put(i+.26,'bow',start+3,7.5,.29);
  if(line!==1&&!winter)put(i+.15,'lyre',start,3.5,.4);
  if(line===2||ending||age>=2)put(i+2.3,'bow',ending?-2:0,5.5,.21);
  for(let j=0;j<melody.length;j++){
   if(winter&&j===1&&line!==3)continue;
   const a=beats[j]+(j%2?t.lilt:0);
   const dur=j===melody.length-1?(ending?3.5:2.1):beats[j+1]-a;
   put(i+a,voice,melody[j],voice==='lyre'?2.7:dur+.32,voice==='reed'?.25:voice==='bow'?.39:.46);
  }
  if(age>=2||feast){
   put(i+5.4,'lyre',line===1?1:3,2.5,.23);
   if(!ending)put(i+6.5+t.lilt,'lyre',line===1?2:5,1.8,.19);
  }
  if(battle||feast||!winter&&population>=30){
   for(const a of battle?[0,1.5,3,4,6]:[0,4+t.lilt])put(i+a,'skin',0,.95,battle?.49:.22);
  }
 }
 notes.sort((a,b)=>a.at-b.at);
 return {notes,duration:32*beat+(battle?1.3:winter?17:7+random()*9)};
}

// Original short PCM instruments. Each buffer is built once on first use, then
// transposed with the hardware mixer. No oscillators, streams or per-frame DSP.
const roots={reed:62,bow:48,lyre:55,skin:43};
const lengths={reed:5,bow:9,lyre:4,skin:1};
export const SAMPLE_RATE=16000;
export function* instrumentFrames(v:Voice){
 const rate=SAMPLE_RATE,n=lengths[v]*rate,data=new Float32Array(n),rng=seededRandom(hashSeed(v));
 const rad=2*Math.PI*440*Math.pow(2,(roots[v]-69)/12);
 let hiss=0,low=0;
 for(let i=0;i<n;i++){
  if(i&&i%4096===0)yield;
  const s=i/rate,x=rad*s,sin=Math.sin,exp=Math.exp;
  hiss+=.34*(rng()*2-1-hiss);low+=.12*(hiss-low);
  let sample:number;
  if(v==='lyre'){
   // Slightly separated string courses, with a fast, bright nail transient.
   sample=.46*(sin(x)+.5*sin(x*1.003))*exp(-1.7*s)
    +(.27*sin(2.001*x)+.18*sin(3.005*x))*exp(-3.3*s)
    +(.12*sin(5.016*x)+.08*sin(7.047*x)+.22*hiss)*exp(-13*s);
  }else if(v==='skin'){
   sample=.73*sin(x*.84+3.5*(1-exp(-38*s)))*exp(-8*s)
    +.26*sin(1.57*x)*exp(-15*s)+.42*hiss*exp(-40*s);
  }else if(v==='bow'){
   // Three bowed strings drift independently in pitch and bow pressure.
   const y=x+.09*sin(28*s)+.14*sin(6*s);
   const b=.996*x+.13*sin(24*s)+.12*sin(2.9*s),c=1.004*x+.15*sin(32*s)+.16*sin(3.5*s);
   const bow=(z:number)=>.19*sin(z)+.092*sin(2*z)+.071*sin(3*z)+.04*sin(4*z)+.021*sin(5*z);
   sample=(bow(y)+.87*bow(b)+.8*bow(c)+.055*hiss)
    *(1-exp(-2.1*s))*(.8+.2*sin(2.2*s));
  }else{
   const y=x+.115*sin(30*s)*(1-exp(-3*s))-.82*(1-exp(-25*s))+.14*sin(4.3*s);
   sample=(.62*sin(y)+.123*sin(2*y)+.074*sin(3*y)+.023*sin(5*y)
    +(.11+.37*exp(-28*s))*(hiss-low))*(1-exp(-13*s))*(.89+.11*sin(9*s));
  }
  data[i]=sample*Math.min(1,s*360,(n-i)/1600);
 }
 // Bake two early reflections into each instrument, avoiding a live effects chain.
 for(let i=n-1;i>=2077;i--)data[i]=(data[i]+data[i-1233]*.135+data[i-2077]*.077)*.85;
 return data;
}

export class HearthSong {
 stage:MusicStage='village';
 calm=true;error='';volume=.2;muted=false;userPaused=false;
 private seed=0;private people='';private theme=tune(0,'');
 private ctx:AudioContext|null=null;private bus:GainNode|null=null;
 private section=0;private started=0;private cursor=0;private heldAt:number|null=null;
 private piece:ReturnType<typeof verse>|null=null;
 private bank=new Map<Voice,AudioBuffer>();
 private preparing=false;
 // Build roughly 1.2 MiB in small slices, with no long burst of math on a new world frame.
 private prepare(){
  if(!this.ctx||this.preparing||this.bank.size===4||this.disposed)return;
  this.preparing=true;
  const order:Voice[]=['lyre','bow','reed','skin'];
  const next=()=>{
   const v=order.shift();
   if(!v||!this.ctx||this.disposed){this.preparing=false;return;}
   const frames=instrumentFrames(v);
   const slice=()=>{
    if(!this.ctx||this.disposed)return;
    const start=performance.now();
    do{
     const part=frames.next();
     if(!part.done)continue;
     const data=part.value,b=this.ctx.createBuffer(1,data.length,SAMPLE_RATE);
     b.getChannelData(0).set(data);
     this.bank.set(v,b);
     setTimeout(next,0);return;
    }while(performance.now()-start<1.5);
    setTimeout(slice,0);
   };
   setTimeout(slice,0);
  };
  next();
 }
 private playing=new Set<AudioBufferSourceNode>();
 private duck=1;private nature=1;private level=1;private disposed=false;
 get title(){return this.theme.tradition+' · '+this.theme.name+' · '+(this.stage==='battle'?'War Drums':subtitles[this.section%4]);}
 get status(){
  if(this.muted)return 'Muted';
  if(this.userPaused)return 'Paused';
  if(this.error)return this.error;
  if(!this.ctx||this.ctx.state!=='running')return 'Ready — enable music';
  return this.piece&&this.cursor>=this.piece.notes.length&&!this.playing.size?'Quiet interval between verses':'Playing';
 }
 identity(seed:number,people:string){
  if(this.seed===seed&&this.people===people)return;
  this.seed=seed;this.people=people;this.theme=tune(seed,people);
  this.section=0;this.stage='village';this.reset();
 }
 attach(ctx:AudioContext,master:GainNode){
  if(this.ctx||this.disposed)return;
  this.ctx=ctx;this.bus=ctx.createGain();this.bus.gain.value=0;this.bus.connect(master);
  this.mix();
 }
 unlock(){if(this.ctx?.state==='suspended')void this.ctx.resume().catch(()=>{this.error='Choose Enable music to retry.';});}
 private get silent(){return this.muted||this.userPaused||this.volume<=0||typeof document!=='undefined'&&document.hidden;}
 private mix=()=>{
  if(!this.ctx||!this.bus)return;
  const now=this.ctx.currentTime,off=this.silent;
  this.bus.gain.cancelScheduledValues?.(now);
  if(off){this.bus.gain.value=0;this.bus.gain.setValueAtTime?.(0,now);}
  else this.bus.gain.setTargetAtTime(this.volume*this.duck*this.nature*this.level*1.55,now,.09);
  if(off&&this.heldAt===null){
   this.heldAt=now;
   // Cancel lookahead. Resume at the next attack, without replaying old notes.
   if(this.piece)while(this.cursor>0&&this.piece.notes[this.cursor-1].at+this.started>now)this.cursor--;
   this.stopVoices();
  }else if(!off&&this.heldAt!==null){
   this.started+=now-this.heldAt;this.heldAt=null;
  }
 };
 private stopVoices(){
  for(const src of this.playing){
   // Stop both sounding and lookahead notes before another arrangement takes over.
   src.disconnect();
   src.stop();
  }
  this.playing.clear();
 }
 private reset(){
  this.stopVoices();this.piece=null;this.cursor=0;
 }
 skip(){this.section++;this.reset();}
 setUserPaused(value:boolean){this.userPaused=value;this.mix();}
 setMuted(value:boolean){this.muted=value;this.mix();}
 setVolume(value:number){this.volume=value;this.mix();}
 setAmbience(value:number){this.nature=musicDuck(value);this.mix();}
 setSfxDuck(value:number){if(Math.abs(this.duck-value)>.004){this.duck=value;this.mix();}}
 private sound(note:Tone,when:number){
  const ctx=this.ctx!;
  if(this.playing.size>=14)return;
  const b=this.bank.get(note.voice)!;
  const src=ctx.createBufferSource(),amp=ctx.createGain();
  src.buffer=b;src.playbackRate.value=Math.pow(2,(note.midi-roots[note.voice])/12);
  const dur=note.duration;
  if(note.voice==='bow'){
   amp.gain.setValueAtTime(0,when);
   amp.gain.linearRampToValueAtTime(note.gain,when+dur*.28);
   amp.gain.linearRampToValueAtTime(note.gain*.77,when+dur*.62);
  }else if(note.voice==='reed'){
   amp.gain.setValueAtTime(.22*note.gain,when);
   amp.gain.linearRampToValueAtTime(note.gain,when+Math.min(.105,dur*.24));
   amp.gain.linearRampToValueAtTime(.7*note.gain,when+dur*.57);
  }else{
   amp.gain.setValueAtTime(note.gain,when);
   amp.gain.setValueAtTime(note.gain,when+dur*.72);
  }
  amp.gain.linearRampToValueAtTime(0,when+dur);
  const pan=ctx.createStereoPanner?.();
  src.connect(amp);
  if(pan){
   pan.pan.value=note.voice==='lyre'?.32:note.voice==='reed'?-.23:note.voice==='bow'?(note.midi%2?.17:-.24):0;
   amp.connect(pan);pan.connect(this.bus!);
  }else amp.connect(this.bus!);
  this.playing.add(src);
  src.onended=()=>{this.playing.delete(src);amp.disconnect();pan?.disconnect();src.disconnect();};
  src.start(when);src.stop(when+dur+.015);
 }
 update(requested:MusicStage,_dt:number,_paused:boolean,level=1,age=0,population=0){
  if(!this.ctx||this.disposed||this.silent||this.ctx.state!=='running')return;
  if(level!==this.level){this.level=level;this.mix();}
  const now=this.ctx.currentTime;
  if(requested==='battle'&&this.stage!=='battle')this.reset();
  if(this.bank.size<4){this.prepare();return;}
  if(!this.piece||now>=this.started+this.piece.duration){
   if(this.piece)this.section++;
   this.stage=requested;this.started=now+.08;this.cursor=0;
   this.piece=verse(this.theme,this.section,this.stage,age,population);
  }
  while(this.cursor<this.piece.notes.length){
   const note=this.piece.notes[this.cursor],when=this.started+note.at;
   if(when>now+.95)break;
   this.cursor++;
   if(when>=now-.04)this.sound(note,Math.max(now+.005,when));
  }
 }
 dispose(){
  this.disposed=true;this.reset();this.bus?.disconnect();this.bank.clear();this.bus=null;this.ctx=null;
 }
}
