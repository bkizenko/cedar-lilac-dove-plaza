/** What a train is heard as: the beat of the exhaust that quickens with the wheels, the roll of the wheels and the double knock of the rail joints, a motor or a soft hum in later ages, and one call before it leaves.
 *  Made of noise and a few low tones on the effects bus, quiet by day and gone at a hundred and sixty metres. Only the nearest train is heard. */
import {lineOf,onTrack,toGo,trackOf,trainKind,trainLength,trainsOf,TRAINS} from './trains';
import type {Game} from './sim';
export type TrainHeard={id:number;kind:0|1|2;v:number;run:number;wait:number;/** metres from the ear to the nearest part of it */near:number;pan:number;/** the player sits in it */aboard:boolean;busy:boolean};
export const TRAIN_SOUND={far:160,/** exhaust beats to a turn of the driving wheel; four in truth, but that is a rattle at speed */beats:2,wheel:4.9,joint:12,level:.5,callGap:25} as const;
/** The train the ear is nearest to. */
export function trainHeard(g:Game,ear:{x:number;z:number;yaw:number;dist:number},rider?:number):TrainHeard|null{
 let best:TrainHeard|null=null;const lift=Math.max(0,ear.dist-18)*.7;
 for(const t of trainsOf(g)){const c=lineOf(g,t);if(!c)continue;const k=trackOf(g,c),L=trainLength(t);let near=Infinity,pan=0;
  for(let s=0;s<=L;s+=L/4){const p=onTrack(k,t.at+s),dx=p.x-ear.x,dz=p.z-ear.z,d=Math.hypot(dx,dz);if(d<near){near=d;pan=d<3?0:(Math.cos(ear.yaw)*dx-Math.sin(ear.yaw)*dz)/d*Math.min(1,d/14);}}
  near=Math.hypot(near,lift);if(t.team!==0&&rider!==t.id&&!g.visibleAt(onTrack(k,t.at).x,onTrack(k,t.at).z))continue;
  if(near<TRAIN_SOUND.far&&(!best||near<best.near))best={id:t.id,kind:trainKind(t.age),v:t.v,run:t.run,wait:t.wait,near,pan,aboard:rider===t.id,busy:!t.held&&toGo(g,t)>TRAINS.brake*4};}
 return best;
}
/** Loudness by distance: full within eight metres. */
export const trainLoud=(near:number)=>near>=TRAIN_SOUND.far?0:Math.min(1,8/Math.max(8,near))**.8*(1-(near/TRAIN_SOUND.far)**2);
/** Exhaust beats a second. */
export const trainBeat=(v:number)=>v/TRAIN_SOUND.wheel*TRAIN_SOUND.beats;
type Loop={gain:GainNode;filter:BiquadFilterNode;stop():void};
export class TrainVoice{
 private ctx:AudioContext;private out:GainNode;private pan:StereoPannerNode|null=null;private noise:AudioBuffer;private roll:Loop|null=null;private hiss:Loop|null=null;private motor:{gain:GainNode;tones:OscillatorNode[];stop():void}|null=null;
 private id=0;private beatAt=0;private jointAt=0;private wasWait=0;private called=-99;private quiet=0;private live=new Set<AudioScheduledSourceNode>();
 constructor(ctx:AudioContext,dest:AudioNode,noise:AudioBuffer){this.ctx=ctx;this.noise=noise;this.out=ctx.createGain();if(typeof ctx.createStereoPanner==='function'){this.pan=ctx.createStereoPanner();this.out.connect(this.pan);this.pan.connect(dest);}else this.out.connect(dest);this.out.gain.value=0;}
 private loop(type:BiquadFilterType,fc:number,q:number):Loop{const c=this.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.noise;s.loop=true;f.type=type;f.frequency.value=fc;f.Q.value=q;g.gain.value=0;s.connect(f);f.connect(g);g.connect(this.out);s.start(c.currentTime,Math.random()*4);return{gain:g,filter:f,stop:()=>{try{s.stop();}catch{/* over */}s.disconnect();f.disconnect();g.disconnect();}};}
 private burst(at:number,fc:number,q:number,atk:number,dur:number,gain:number,type:BiquadFilterType='bandpass'){const c=this.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.noise;s.loop=true;f.type=type;f.frequency.setValueAtTime(fc,at);f.frequency.exponentialRampToValueAtTime(fc*.6,at+atk+dur);f.Q.value=q;g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(gain,at+atk);g.gain.exponentialRampToValueAtTime(.0001,at+atk+dur);s.connect(f);f.connect(g);g.connect(this.out);this.keep(s,[f,g]);s.start(at,Math.random()*4);s.stop(at+atk+dur+.03);}
 private keep(s:AudioScheduledSourceNode,nodes:AudioNode[]){this.live.add(s);s.onended=()=>{this.live.delete(s);s.disconnect();for(const n of nodes)n.disconnect();};}
 /** The call: a chime of steam, a two-tone horn, two soft notes. */
 call(kind:0|1|2,long=false){
  const c=this.ctx,t=c.currentTime+.03;if(t-this.called<2)return;this.called=t;
  const note=(f:number,at:number,dur:number,gain:number,wave:OscillatorType,cut:number)=>{const o=c.createOscillator(),l=c.createBiquadFilter(),g=c.createGain();o.type=wave;o.frequency.setValueAtTime(f*(kind?1:.955),at);o.frequency.linearRampToValueAtTime(f,at+.12);if(!kind)o.frequency.linearRampToValueAtTime(f*.965,at+dur+.16);l.type='lowpass';l.frequency.value=cut;g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(gain,at+.07);g.gain.setValueAtTime(gain,at+Math.max(.08,dur));g.gain.exponentialRampToValueAtTime(.0001,at+dur+.22);o.connect(l);l.connect(g);g.connect(this.out);this.keep(o,[l,g]);o.start(at);o.stop(at+dur+.26);};
  if(kind===0){for(const [at,d] of long?[[0,1.1]] as const:[[0,.42],[.62,.85]] as const){for(const [i,f] of [311,370,466].entries())note(f,t+at,d,.085-i*.012,'triangle',1500);this.burst(t+at,1900,.7,.05,d+.1,.05);}}
  else if(kind===1)for(const [i,f] of [277,349,415].entries())note(f,t,long?1:.75,.05-i*.006,'sawtooth',1100);
  else{note(392,t,.32,.07,'sine',1600);note(494,t+.36,.42,.06,'sine',1600);}
 }
 /** Once a picture. `null`: nothing near. */
 update(h:TrainHeard|null,paused:boolean){
  const c=this.ctx,now=c.currentTime,loud=h&&!paused?trainLoud(h.near)*TRAIN_SOUND.level:0;this.out.gain.setTargetAtTime(loud,now,.12);if(this.pan&&h)this.pan.pan.setTargetAtTime(Math.max(-.8,Math.min(.8,h.pan)),now,.1);
  if(!h){if(this.roll&&(this.quiet||=now)&&now-this.quiet>2)this.rest();return;}this.quiet=0;if(paused)return;
  if(h.id!==this.id){this.id=h.id;this.wasWait=h.wait;this.jointAt=h.run;this.beatAt=0;}
  this.roll??=this.loop('lowpass',150,.4);this.hiss??=this.loop('highpass',2600,.3);const v=h.v,p=Math.min(1,v/16);
  // inside a carriage the wheels are under the floor and the engine is far ahead
  this.roll.gain.gain.setTargetAtTime(Math.min(.4,v/16*.3)*(h.kind===2?.6:1)*(h.aboard?.8:1),now,.25);this.roll.filter.frequency.setTargetAtTime(95+v*7,now,.3);
  this.hiss.gain.gain.setTargetAtTime(h.kind===0?(v<.3?.035:.012):h.kind===2?Math.min(.05,v/40*.05):0,now,.4);
  if(h.kind===0){const b=trainBeat(v);if(b>.2){if(this.beatAt<now-.4)this.beatAt=now+.02;while(this.beatAt<now+.12){const n=Math.round(this.beatAt*97)%4;this.burst(this.beatAt,420+p*260+n*18,.8,.012,Math.min(.2,.62/b),(1.7-.6*p)*(n?1:1.18));this.beatAt+=1/b;}}else this.beatAt=0;}
  else{if(!this.motor){const g=c.createGain(),f=c.createBiquadFilter(),tones=[1,1.503,2.01].map(k=>{const o=c.createOscillator();o.type=h.kind===1?'sawtooth':'sine';o.frequency.value=(h.kind===1?42:150)*k;o.connect(f);o.start();return o;});f.type='lowpass';f.frequency.value=h.kind===1?210:900;g.gain.value=0;f.connect(g);g.connect(this.out);this.motor={gain:g,tones,stop:()=>{for(const o of tones){try{o.stop();}catch{/* over */}o.disconnect();}f.disconnect();g.disconnect();}};}
   const base=h.kind===1?42+p*26:150+Math.min(40,v)*5;this.motor.tones.forEach((o,i)=>o.frequency.setTargetAtTime(base*[1,1.503,2.01][i],now,.5));this.motor.gain.gain.setTargetAtTime(h.kind===1?.1+p*.05:Math.min(.022,v*.002),now,.4);}
  // welded rail came with the fast lines
  if(h.kind<2&&h.near<45){if(h.run<this.jointAt-1||h.run>this.jointAt+TRAIN_SOUND.joint*3)this.jointAt=h.run;if(h.run>=this.jointAt){this.jointAt+=TRAIN_SOUND.joint;const gap=1.36/Math.max(3,v),g=.16*Math.min(1,v/8);this.burst(now+.01,210,1.2,.004,.06,g*1.2);this.burst(now+.01+gap,180,1.2,.004,.07,g);}}
  if(this.wasWait>2.2&&h.wait<=2.2&&h.busy&&now-this.called>TRAIN_SOUND.callGap)this.call(h.kind);this.wasWait=h.wait;
 }
 private rest(){this.roll?.stop();this.hiss?.stop();this.motor?.stop();this.roll=this.hiss=null;this.motor=null;this.id=0;}
 dispose(){this.rest();for(const s of this.live){try{s.stop();}catch{/* over */}}this.out.disconnect();this.pan?.disconnect();}
}
