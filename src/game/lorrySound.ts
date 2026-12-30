/** What a lorry is heard as: an old engine that knocks and strains when it pulls away, a low diesel for the later ones, a whir for those on current. Only the nearest that drives is heard, no farther than ninety metres. */
import type {Game} from './sim';
import {LORRIES,motorOf} from './lorryRules';
export type LorryHeard={kind:0|1|2;near:number;pan:number;/** 0 rolling .. 1 pulling hard */load:number;speed:number;id:number};
export const EARSHOT=90;
export function lorryHeard(g:Game,ear:{x:number;z:number;yaw:number;dist:number}):LorryHeard|null{
 let best:LorryHeard|null=null;const lift=Math.max(0,ear.dist-14)*.7;if(lift>=EARSHOT)return null;
 for(const u of g.state.units){if(u.motor===undefined||u.hp<=0||!motorOf(u))continue;const speed=Math.hypot(u.vx,u.vz);if(speed<.5)continue;const dx=u.x-ear.x,dz=u.z-ear.z,flat=Math.hypot(dx,dz),near=Math.hypot(flat,lift);if(near>=EARSHOT||best&&near>=best.near||u.team!==0&&!g.visibleAt(u.x,u.z))continue;
  const age=g.tribe(u.team)?.age??LORRIES.age;best={kind:age>=LORRIES.current?2:age>LORRIES.age?1:0,near,pan:flat<3?0:Math.max(-.8,Math.min(.8,(Math.cos(ear.yaw)*dx-Math.sin(ear.yaw)*dz)/flat)),load:u.carry>0?.8:.3,speed,id:u.id};}
 return best;
}
export class LorryVoice{
 private live:{o:OscillatorNode[];knock:OscillatorNode;depth:GainNode;beat:GainNode;low:BiquadFilterNode;rush:AudioBufferSourceNode;band:BiquadFilterNode;air:GainNode}|null=null;private out:GainNode;private pan:StereoPannerNode|null=null;private quiet=0;private pace=0;private ctx:AudioContext;private noise:AudioBuffer;
 constructor(ctx:AudioContext,dest:AudioNode,noise:AudioBuffer){this.ctx=ctx;this.noise=noise;this.out=ctx.createGain();this.out.gain.value=0;if(typeof ctx.createStereoPanner==='function'){this.pan=ctx.createStereoPanner();this.out.connect(this.pan);this.pan.connect(dest);}else this.out.connect(dest);}
 private start(){const c=this.ctx,low=c.createBiquadFilter(),beat=c.createGain(),knock=c.createOscillator(),depth=c.createGain(),rush=c.createBufferSource(),band=c.createBiquadFilter(),air=c.createGain(),o=[1,1.5,2.01].map((_,i)=>{const q=c.createOscillator();q.type=i===1?'triangle':'sawtooth';q.connect(low);q.start();return q;});
  low.type='lowpass';low.Q.value=.6;beat.gain.value=0;depth.gain.value=0;knock.type='sine';knock.connect(depth);depth.connect(beat.gain);knock.start();low.connect(beat);beat.connect(this.out);rush.buffer=this.noise;rush.loop=true;band.type='bandpass';band.Q.value=.6;air.gain.value=0;rush.connect(band);band.connect(air);air.connect(this.out);rush.start();this.live={o,knock,depth,beat,low,rush,band,air};this.pace=0;}
 update(h:LorryHeard|null,paused:boolean){
  const c=this.ctx,now=c.currentTime;this.out.gain.setTargetAtTime(h&&!paused?Math.min(1,7/Math.max(7,h.near))*(1-(h.near/EARSHOT)**2)*.4:0,now,.22);
  if(!h){if(this.live&&(this.quiet||=now)&&now-this.quiet>2)this.rest();return;}this.quiet=0;if(!this.live)this.start();const v=this.live!;this.pan?.pan.setTargetAtTime(h.pan,now,.15);
  // it pulls away with the revs up, then settles in a higher gear
  this.pace+=(h.speed-this.pace)*.05;const pull=Math.max(0,Math.min(1,(h.speed-this.pace)/5)),r=Math.min(1,h.speed/11),f=h.kind===2?150+r*170:h.kind===1?31+r*17+pull*20:38+r*20+pull*26;
  v.o.forEach((q,i)=>q.frequency.setTargetAtTime(f*[1,1.5,2.01][i],now,.25));v.knock.frequency.setTargetAtTime(h.kind===0?9+r*7+pull*6:h.kind===1?13+r*8:3,now,.25);
  const loud=h.kind===2?.022:.13+h.load*.05+pull*.06;v.beat.gain.setTargetAtTime(loud,now,.2);v.depth.gain.setTargetAtTime(h.kind===2?.002:loud*(h.kind===0?.5:.3),now,.2);v.low.frequency.setTargetAtTime(h.kind===2?620:h.kind===1?190+pull*160:260+pull*220,now,.25);
  v.band.frequency.setTargetAtTime(h.kind===2?900:420+r*260,now,.3);v.air.gain.setTargetAtTime(.02+r*.05,now,.3);
 }
 private rest(){const v=this.live;if(!v)return;for(const q of [...v.o,v.knock,v.rush]){try{q.stop();}catch{/* over */}q.disconnect();}for(const n of [v.low,v.beat,v.depth,v.band,v.air])n.disconnect();this.live=null;}
 dispose(){this.rest();this.out.disconnect();this.pan?.disconnect();}
}
