import type {MusicStage} from './music';
// Kevin MacLeod, CC BY 4.0. Two streaming decks overlap only during fades.
// The shared bus handles mute and effects ducking independently of the fades.
const tracks=[
 ['evening-fall-harp','Evening Fall (Harp)'],['at-rest','At Rest'],
 ['meditation-impromptu-01','Meditation Impromptu 01'],['atlantean-twilight','Atlantean Twilight'],
 ['folk-round','Folk Round'],['celtic-impulse','Celtic Impulse'],['five-armies','Five Armies']
] as const;
const FADE={peace:5,attack:2.5,release:4,contactGrace:2} as const;
type Deck={audio:HTMLAudioElement;gain:GainNode;source:MediaElementAudioSourceNode;track:number};
export class RecordedScore{
 calm=true;error='';volume=.2;muted=false;userPaused=false;stage:MusicStage='village';
 private ctx?:AudioContext;private decks:Deck[]=[];bus?:GainNode;
 private applied=-1;private seed=0;private people='';private count=0;private active=-1;private duck=1;private level=1;private disposed=false;
 private season="Spring";
 private peaceTime=0;private inBattle=false;private pending=-1;private token=0;private fadeEnd=0;private pendingSince=0;
 get title(){return tracks[this.decks[this.active]?.track]?.[1]||'Hearthwild score';}
 get status(){return this.error||(this.muted?'Muted':this.userPaused?'Paused':this.decks[this.active]&&!this.decks[this.active].audio.paused?'Playing':'Ready');}
 identity(seed:number,people:string){
  if(this.seed===seed&&this.people===people)return;
  this.seed=seed;this.people=people;this.count=0;this.clear();this.inBattle=false;this.peaceTime=0;this.stage='village';
 }
 attach(ctx:AudioContext,master:GainNode){
  if(this.ctx||this.disposed)return;
  this.ctx=ctx;this.bus=ctx.createGain();this.bus.gain.value=0;this.bus.connect(master);
  for(let i=0;i<2;i++){
   const audio=new Audio();audio.preload='none';const gain=ctx.createGain();gain.gain.value=0;
   const source=ctx.createMediaElementSource(audio);source.connect(gain);gain.connect(this.bus);
   const deck={audio,gain,source,track:-1};this.decks.push(deck);
   audio.onended=()=>{if(this.active===i&&this.pending<0&&!this.silent)this.next(FADE.peace);};
  }
 }
 private get silent(){return this.muted||this.userPaused||!this.volume||this.disposed;}
 private zero(deck:Deck){const now=this.ctx!.currentTime;deck.gain.gain.cancelScheduledValues(now);deck.gain.gain.setValueAtTime(0,now);}
 private resetDeck(i:number){
  const d=this.decks[i];if(!d)return;this.zero(d);d.audio.pause();d.audio.removeAttribute('src');d.audio.load();d.track=-1;
 }
 private clear(){this.token++;this.pending=-1;this.active=-1;this.fadeEnd=0;for(let i=0;i<this.decks.length;i++)this.resetDeck(i);}
 private mix(){
  const g=this.bus,c=this.ctx;if(!g||!c)return;
  const target=this.silent?0:this.volume*this.duck*this.level*.85;
  if(Math.abs(this.applied-target)<.002&&target!==0)return;
  this.applied=target;g.gain.cancelScheduledValues(c.currentTime);
  if(!target)g.gain.setValueAtTime(0,c.currentTime);else g.gain.setTargetAtTime(target,c.currentTime,.6);
 }
 private seasonalPool(){
  if(this.stage==='battle')return [6];
  return this.season==='Winter'?[0,1,3]:this.season==='Autumn'?[1,2,3]:this.season==='Summer'?(this.calm?[2,4,0]:[2,4,5]):(this.calm?[2,4,1]:[2,4,5,1]);
 }
 private pick(){
  const pool=this.seasonalPool();
  let hash=this.seed|0;for(const ch of this.people)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
  const start=((hash%pool.length)+pool.length)%pool.length;let pick=pool[(start+this.count++)%pool.length];
  if(pool.length>1&&pick===this.decks[this.active]?.track)pick=pool[(start+this.count++)%pool.length];
  return pick;
 }
 private crossfade(i:number,seconds:number){
  const now=this.ctx!.currentTime,deck=this.decks[i],old=this.active>=0?this.decks[this.active]:undefined;
  this.active=i;this.fadeEnd=now+seconds;
  const ramp=(d:Deck,target:number)=>{
   const a=d.gain.gain;
   if(a.cancelAndHoldAtTime)a.cancelAndHoldAtTime(now);
   else{const value=a.value;a.cancelScheduledValues(now);a.setValueAtTime(value,now);}
   a.linearRampToValueAtTime(target,this.fadeEnd);
  };
  ramp(deck,1);if(old&&old!==deck)ramp(old,0);
 }
 private switchMood(seconds:number){
  // Contact can break and return during the fade. Reverse it rather than
  // reload a recording or cut off the tail that is still audible.
  if(this.pending>=0){this.token++;this.resetDeck(this.pending);this.pending=-1;}
  const wantBattle=this.inBattle,d=this.decks[this.active];
  if(d&&(d.track===6)===wantBattle&&!d.audio.paused)return;
  const other=this.decks.findIndex((x,i)=>i!==this.active&&x.track>=0&&(x.track===6)===wantBattle&&!x.audio.paused);
  if(other>=0){this.crossfade(other,seconds);return;}
  this.next(seconds);
 }
 private next(seconds:number){
  if(this.silent||!this.ctx||!this.decks.length)return;
  // Leave the present recording intact while the new one buffers.
  const i=this.active===0?1:0,deck=this.decks[i],token=++this.token;
  this.pending=i;this.pendingSince=this.ctx.currentTime;this.resetDeck(i);
  deck.track=this.pick();this.error='';deck.audio.src=(import.meta.env?.BASE_URL??'/')+'audio/'+tracks[deck.track][0]+'.mp3';this.mix();
  void deck.audio.play().then(()=>{
   if(token!==this.token||this.silent)return;
   this.pending=-1;
   // AudioParam ramps run at audio rate, independently of rendering or sim speed.
   this.crossfade(i,seconds);
  }).catch(()=>{
   if(token!==this.token)return;
   this.pending=-1;this.resetDeck(i);this.error='Music could not start. Choose Enable music to retry.';
  });
 }
 private pause(){
  this.token++;if(this.pending>=0)this.resetDeck(this.pending);this.pending=-1;
  for(let i=0;i<this.decks.length;i++)if(i!==this.active)this.resetDeck(i);
  const d=this.decks[this.active];if(d){d.audio.pause();this.zero(d);}this.fadeEnd=0;
 }
 unlock(){
  if(this.silent||!this.ctx||this.pending>=0)return;
  const d=this.decks[this.active];
  if(!d||(d.track===6)!==(this.stage==='battle')){this.next(1.5);return;}
  if(d.audio.paused){this.zero(d);void d.audio.play().then(()=>{
   if(this.silent||this.decks[this.active]!==d)return;
   this.error='';const now=this.ctx!.currentTime;d.gain.gain.linearRampToValueAtTime(1,now+1.5);
  }).catch(()=>{this.error='Choose Enable music to retry.';});}
 }
 skip(){if(this.fadeEnd&&this.ctx&&this.ctx.currentTime<this.fadeEnd)return;this.next(FADE.peace);}
 setUserPaused(value:boolean){if(value===this.userPaused)return;this.userPaused=value;this.mix();if(this.silent)this.pause();else this.unlock();}
 setMuted(value:boolean){if(value===this.muted)return;this.muted=value;this.mix();if(this.silent)this.pause();else this.unlock();}
 setVolume(value:number){const was=this.silent;this.volume=value;this.mix();if(this.silent&&!was)this.pause();else if(was&&!this.silent)this.unlock();}
 setAmbience(_value:number){}
 setSfxDuck(value:number){this.duck=value;this.mix();}
 update(stage:MusicStage,dt:number,_paused:boolean,level=1,_age=0,_population=0,season="Spring"){
  this.season=season;
  const danger=stage==='battle';this.peaceTime=danger?0:this.peaceTime+dt;
  const entering=danger&&!this.inBattle,leaving=this.inBattle&&!danger&&this.peaceTime>=FADE.contactGrace;
  if(entering)this.inBattle=true;if(leaving)this.inBattle=false;
  this.stage=this.inBattle?'battle':stage;this.level=level;this.mix();
  if(this.silent||!this.ctx)return;
  const now=this.ctx.currentTime;
  if(this.fadeEnd&&now>=this.fadeEnd){for(let i=0;i<this.decks.length;i++)if(i!==this.active&&i!==this.pending)this.resetDeck(i);this.fadeEnd=0;}
  if(this.pending>=0&&now-this.pendingSince>15){this.token++;this.resetDeck(this.pending);this.pending=-1;this.error='Music is taking too long to load.';}
  const d=this.decks[this.active];
  if(entering||leaving){this.switchMood(entering?FADE.attack:FADE.release);return;}
  if(this.pending>=0)return;
  if(!d){if(!this.error)this.next(1.5);return;}
  if((d.track===6)!==this.inBattle){if(!this.error)this.next(this.inBattle?FADE.attack:FADE.release);return;}
  if(!this.inBattle&&!this.fadeEnd&&!this.seasonalPool().includes(d.track)){this.next(FADE.peace);return;}
  // When the duration is known, start the next piece before this one ends,
  // so natural track endings are also smooth rather than silence then a jump.
  const left=d.audio.duration-d.audio.currentTime;
  if(!this.fadeEnd&&!d.audio.paused&&Number.isFinite(left)&&left>0&&left<=FADE.peace)this.next(Math.max(.6,left));
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;this.clear();
  for(const d of this.decks){d.audio.onended=null;d.source.disconnect();d.gain.disconnect();}
  this.bus?.disconnect();this.decks=[];
 }
}
