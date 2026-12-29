/** What an airliner is heard as: two engines a little out of step for the old ones, a rush of air and a whine for the jets, a soft hum for ours. Made of noise and low tones, quiet, gone at three hundred metres. Only the nearest is heard. */
import type {Game} from './sim';
import {planeAt,planesOf} from './liners';
import {FLY} from './airways';
export type PlaneHeard={kind:0|1|2;near:number;pan:number;/** 0 idling .. 1 all it has */power:number;aboard:boolean};
export function planeHeard(g:Game,ear:{x:number;z:number;yaw:number;dist:number},rider?:number):PlaneHeard|null{
 let best:PlaneHeard|null=null;const lift=Math.max(0,ear.dist-18)*.7;for(const p of planesOf(g)){if(!p.fly)continue;const l=planeAt(g,p);if(!l||p.team!==0&&rider!==p.id&&!g.visibleAt(l.x,l.z))continue;
  const dx=l.x-ear.x,dz=l.z-ear.z,flat=Math.hypot(dx,dz),near=rider===p.id?6:Math.hypot(flat,lift-(l.y-g.height(l.x,l.z)));if(near<300&&(!best||near<best.near))best={kind:p.age>=10?2:p.age>=8&&!p.goods?1:0,near,pan:flat<4?0:Math.max(-.8,Math.min(.8,(Math.cos(ear.yaw)*dx-Math.sin(ear.yaw)*dz)/flat)),power:Math.min(1,.25+l.v/FLY.start*.6+Math.max(0,l.pitch)*1.2),aboard:rider===p.id};}
 return best;
}
export class PlaneVoice{
 private ctx:AudioContext;private out:GainNode;private pan:StereoPannerNode|null=null;private noise:AudioBuffer;private live:{rush:AudioBufferSourceNode;band:BiquadFilterNode;air:GainNode;tones:OscillatorNode[];low:BiquadFilterNode;hum:GainNode}|null=null;private quiet=0;
 constructor(ctx:AudioContext,dest:AudioNode,noise:AudioBuffer){this.ctx=ctx;this.noise=noise;this.out=ctx.createGain();this.out.gain.value=0;if(typeof ctx.createStereoPanner==='function'){this.pan=ctx.createStereoPanner();this.out.connect(this.pan);this.pan.connect(dest);}else this.out.connect(dest);}
 private start(){const c=this.ctx,rush=c.createBufferSource(),band=c.createBiquadFilter(),air=c.createGain(),low=c.createBiquadFilter(),hum=c.createGain(),tones=[1,1.012,2.01,3.02].map(()=>{const o=c.createOscillator();o.type='sawtooth';o.connect(low);o.start();return o;});rush.buffer=this.noise;rush.loop=true;band.type='bandpass';band.Q.value=.5;air.gain.value=hum.gain.value=0;low.type='lowpass';rush.connect(band);band.connect(air);air.connect(this.out);low.connect(hum);hum.connect(this.out);rush.start();this.live={rush,band,air,tones,low,hum};}
 update(h:PlaneHeard|null,paused:boolean){
  const c=this.ctx,now=c.currentTime,loud=h&&!paused?Math.min(1,14/Math.max(14,h.near))**.9*(1-(h.near/300)**2)*(h.aboard?.34:.5):0;this.out.gain.setTargetAtTime(Math.max(0,loud),now,.18);if(!h){if(this.live&&(this.quiet||=now)&&now-this.quiet>2)this.rest();return;}this.quiet=0;if(!this.live)this.start();const v=this.live!,p=h.power;this.pan?.pan.setTargetAtTime(h.pan,now,.15);
  const base=h.kind===0?38+p*34:h.kind===1?95+p*80:120+p*60;v.tones.forEach((o,i)=>o.frequency.setTargetAtTime(base*[1,1.012,2.01,3.02][i],now,.5));v.low.frequency.setTargetAtTime(h.kind===0?230+p*160:h.kind===1?260:200,now,.4);v.hum.gain.setTargetAtTime(h.kind===0?.09+p*.07:h.kind===1?.018:.03,now,.4);
  v.band.frequency.setTargetAtTime(h.kind===0?240+p*160:h.kind===1?420+p*520:340+p*260,now,.4);v.air.gain.setTargetAtTime(h.kind===0?.07+p*.1:h.kind===1?.12+p*.26:.05+p*.08,now,.4);
 }
 private rest(){const v=this.live;if(!v)return;try{v.rush.stop();}catch{/* over */}for(const o of v.tones){try{o.stop();}catch{/* over */}o.disconnect();}for(const n of [v.rush,v.band,v.air,v.low,v.hum])n.disconnect();this.live=null;}
 dispose(){this.rest();this.out.disconnect();this.pan?.disconnect();}
}
