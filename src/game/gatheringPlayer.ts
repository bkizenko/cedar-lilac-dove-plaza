/** WebAudio side of gathering music: thin scheduling over the pure src/scene/gatheringMusic.ts. One gain node and panner per audible
 *  gathering (at most three), notes scheduled ahead on the audio clock (no timers, no main-thread work beyond a handful of notes per bar),
 *  faded by distance from the camera. Routed through the music bus by the caller, so the Music switch, volume, pause and master mute apply.
 *  Uses no unseeded randomness and not the sim RNG. */
import {audibleSites,songFor,barEvents,instrumentRecipe,type GatheringSite,type Song,type Instrument} from '../scene/gatheringMusic';
import type {Recipe} from '../scene/audioMix';

export type PlayFn=(rec:Recipe,dest:AudioNode,t0:number,gain:number,pan:number)=>number;
export type GatherFeed={sites:GatheringSite[];time:number;seed:number;cam:{x:number;z:number;yaw:number;dist:number};/** music bus on, unpaused, volume above zero */enabled:boolean};
type Voice={gain:GainNode;pan:StereoPannerNode|null;song:Song;songKey:string;nextBar:number;bar:number;idle:number;level:number};
const LOOKAHEAD=.8,NOTE_GAIN=.9;
export class GatheringPlayer{
 private voices=new Map<string,Voice>();
 get count(){return this.voices.size;}
 update(ctx:AudioContext,dest:AudioNode,dt:number,feed:GatherFeed|null,play:PlayFn){
  const t=ctx.currentTime,aud=feed&&feed.enabled?audibleSites(feed.sites,feed.cam,3):[],seen=new Set<string>();
  for(const a of aud){
   const s=a.site,key=s.key;seen.add(key);let v=this.voices.get(key);
   const songKey=`${s.team}|${s.stock}|${s.age}|${s.level}|${Math.floor(feed!.time/300)}`;
   if(!v||v.songKey!==songKey){
    const song=songFor({seed:feed!.seed,team:s.team,site:key,stock:s.stock,age:s.age,level:s.level,time:feed!.time});
    if(!v){const g=ctx.createGain();g.gain.value=0;let p:StereoPannerNode|null=null;if(typeof ctx.createStereoPanner==='function'){p=ctx.createStereoPanner();g.connect(p);p.connect(dest);}else g.connect(dest);
     v={gain:g,pan:p,song,songKey,nextBar:t+.1+(Math.abs(hashCode(key))%50)/100,bar:0,idle:0,level:0};this.voices.set(key,v);}
    else{v.song=song;v.songKey=songKey;}
   }
   v.idle=0;v.level=a.gain;
   v.gain.gain.setTargetAtTime(a.gain*NOTE_GAIN,t,.4);v.pan?.pan.setTargetAtTime(a.pan,t,.3);
   this.schedule(ctx,v,play);
  }
  for(const [key,v] of this.voices){
   if(seen.has(key))continue;v.idle+=dt;v.gain.gain.setTargetAtTime(0,t,.4);
   if(v.idle>2.5){try{v.gain.disconnect();v.pan?.disconnect();}catch{/* already gone */}this.voices.delete(key);}
  }
 }
 private schedule(ctx:AudioContext,v:Voice,play:PlayFn){
  const now=ctx.currentTime,barSec=v.song.steps*v.song.stepSec;
  if(v.nextBar<now-.25)v.nextBar=now+.05;
  let guard=0;
  while(v.nextBar<now+LOOKAHEAD&&guard++<4){
   if(v.level>=.02)for(const e of barEvents(v.song,v.bar)){
    const dur=e.len*v.song.stepSec;play(instrumentRecipe(e.inst,e.midi,dur,e.vel),v.gain,v.nextBar+e.step*v.song.stepSec,1,0);
   }
   v.nextBar+=barSec;v.bar++;
  }
 }
 dispose(){for(const v of this.voices.values()){try{v.gain.disconnect();v.pan?.disconnect();}catch{/* */}}this.voices.clear();}
}
function hashCode(s:string){let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return h;}
