import {ProceduralAudio} from '../game/proceduralAudio';
import {fightEvent,type FightDetail} from '../game/fightSounds';
import {loadSettings,LEGACY_SFX} from '../scene/audioMix';
import type {Match} from '../game/combatArena';
/** The village's own battle sounds, without its music or its world. Nothing is made before the first click. */
export class SandboxSound{
 private proc:ProceduralAudio|null=null;private ctx:AudioContext|null=null;private at={x:0,z:0,dist:40};muted=false;
 /** Call from a click. */
 start(){
  if(this.ctx){void this.ctx.resume();return;}
  try{this.ctx=new AudioContext();const out=this.ctx.createGain();out.gain.value=.5;out.connect(this.ctx.destination);this.proc=new ProceduralAudio();this.proc.attach(this.ctx,out,777);this.proc.setSettings(loadSettings(typeof localStorage==='undefined'?null:localStorage));this.proc.readyFight();}catch{this.proc=null;}
 }
 hear(x:number,z:number,dist:number){this.at={x,z,dist};}
 bind(m:Match){m.g.onSfx=(name:string,at?:{x:number;z:number},detail?:FightDetail)=>{
  if(fightEvent(name)){if(at&&!this.muted)this.proc?.playFight(name,detail,at.x-this.at.x,at.z-this.at.z,this.at.dist,0);return;}
  const kind=LEGACY_SFX[name];if(!kind||this.muted||!this.proc?.active)return;this.proc.playSfx(kind,at?at.x-this.at.x:0,at?at.z-this.at.z:0,this.at.dist,0);};}
 horn(){if(!this.muted&&this.proc?.active)this.proc.playSfx('horn');}
 dispose(){this.proc?.dispose();void this.ctx?.close().catch(()=>{});this.proc=null;this.ctx=null;}
}
