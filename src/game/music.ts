import {choosePiece,pieceFile,type ScoreContext,type ScorePiece} from "./scoreLibrary";
import {DIRECTOR_RULES} from "../scene/audioState";
import {musicDuck,musicRestSeconds} from "../scene/audioMix";
export type MusicStage = "village" | "adventure" | "battle" | "folk" | "celtic" | "harp";
export const TRACKS: Record<MusicStage, { title: string; file: string }> = {
  village: { title: "Meditation Impromptu 01", file: "/audio/meditation-impromptu-01.mp3" },
  adventure: { title: "Atlantean Twilight", file: "/audio/atlantean-twilight.mp3" },
  battle: { title: "Five Armies", file: "/audio/five-armies.mp3" },
  folk: { title: "Folk Round", file: "/audio/folk-round.mp3" },
  celtic: { title: "Celtic Impulse", file: "/audio/celtic-impulse.mp3" },
  harp: { title: "Evening Fall (Harp)", file: "/audio/evening-fall-harp.mp3" },
};
/** Evolving peaceful palettes; winter remains quiet even in later ages.
 * Calm mode never picks the lively Celtic piece or combat recording. */
export function peacefulMusic(age:number,season:string,calm=true):MusicStage{
  const winter=season==="Winter",autumn=season==="Autumn";
  if(calm)return winter?"harp":autumn||age>=2&&season==="Summer"?"folk":"village";
  if(age<=0)return winter||autumn?"adventure":"village";
  if(age===1)return winter?"village":"adventure";
  if(age===2)return winter||autumn?"adventure":"folk";
  if(age===3)return winter?"village":autumn?"adventure":"folk";
  if(age===4)return winter?"adventure":"folk";
  if(age>=6)return winter?"harp":autumn?"village":"adventure"; // LATE2: the Industrial Age (ladder E worlds only) has its own, steadier palette
  return winter?"village":!calm&&!autumn?"celtic":"folk";
}
/** Streamed acoustic/orchestral recordings. No oscillator-generated music. */
export class AcousticScore {
  stage: MusicStage = "village";
  volume = 0.2;
  calm = true;
  muted = false;
  /** The player's own pause/play for the recorded score (kept apart from the master mute). */
  userPaused = false;
  private duck = 1;
  error = "";
  private seasonMul = 1;
  private tracks = new Map<MusicStage, HTMLAudioElement>();
  private levels: Record<MusicStage, number> = { village: 0, adventure: 0, battle: 0, folk: 0, celtic: 0, harp: 0 };
  private rests = new Map<MusicStage, number>();
  private dwell = 0;
  private peacefulTime = 0;
  private requested: MusicStage = "village";
  private interlude = false;
  private skipped: {context:MusicStage;stage:MusicStage}|null = null;
  private disposed = false;
  unlock() {
    if (this.disposed) return;
    if (!this.tracks.size) {
      for (const stage of Object.keys(TRACKS) as MusicStage[]) {
        const a = new Audio(TRACKS[stage].file);
        a.loop = false;
        a.addEventListener("ended", () => {
          if(stage!==this.stage)return;
          // Keep the long nature break in winter. During real contact an
          // extended silent interval would suggest that the danger passed.
          const rest = musicRestSeconds(Math.random());
          this.rests.set(stage, stage==="battle" ? 1.5 : stage==="harp" ? rest : rest*.5);
        });
        a.preload = stage===this.stage?"auto":"metadata";
        a.volume = 0;
        a.addEventListener("error", () => {
          this.error = `Cannot load ${TRACKS[stage].title}`;
        });
        this.tracks.set(stage, a);
      }
      document.addEventListener("visibilitychange", this.visibility);
    }
    this.error = "";
    if(!document.hidden&&!this.silent&&!this.rests.has(this.stage))this.playCurrent();
  }
  private playbackError = (error: unknown) => {
    // Opening a paused menu can intentionally cancel a pending play().
    if (
      this.disposed ||
      document.hidden ||
      (error as { name?: string })?.name === "AbortError"
    )
      return;
    this.error = "Music could not start. Choose Enable music below to retry.";
  };
  private visibility = () => {
    for (const [stage, a] of this.tracks) {
      if (document.hidden) a.pause();
      else if (stage===this.stage&&!this.silent&&!this.rests.has(stage)) this.playCurrent();
    }
  };
  update(requested: MusicStage, dt: number, _paused: boolean, seasonMul = 1) {
    if (!this.tracks.size || this.disposed) return;
    // Planning menus pause the simulation, not the calm soundtrack.
    if (document.hidden || this.silent) return;
    if(this.skipped&&this.skipped.context!==requested)this.skipped=null;
    if(this.requested!==requested)this.interlude=false;
    this.requested=requested;
    requested=this.skipped?.stage??(this.interlude?"harp":requested);
    this.dwell += dt;
    this.peacefulTime = requested === "battle" ? 0 : this.peacefulTime + dt;
    if (
      requested !== this.stage &&
      (requested === "battle" ||
        (this.dwell >= 20 && (this.stage !== "battle" || this.peacefulTime >= 20)))
    ) {
      this.stage = requested;
      this.dwell = 0;
      this.tracks.get(requested)!.currentTime = 0;
      this.rests.delete(requested);this.playCurrent();
    }
    const rest = this.rests.get(this.stage);
    if (rest !== undefined) {
      if (rest > dt) this.rests.set(this.stage, rest - dt);
      else {
        this.rests.delete(this.stage);
        // A long spring/summer can last for several full tracks. Answer one
        // complete piano piece with a harp piece, then return to the piano.
        if(this.calm&&!this.skipped&&this.requested==="village"&&(this.stage==="village"||this.interlude)){
          this.levels[this.stage]=0;
          this.interlude=!this.interlude;
          this.stage=this.interlude?"harp":"village";
          this.dwell=0;
        }
        const track = this.tracks.get(this.stage)!;
        track.currentTime = 0;
        this.levels[this.stage] = 0;
        this.playCurrent();
      }
    }
    const fade = this.stage==="battle" ? DIRECTOR_RULES.fade.intoCombat : DIRECTOR_RULES.fade.other;
    for (const stage of Object.keys(TRACKS) as MusicStage[]) {
      const target = stage === this.stage ? 1 : 0;
      this.levels[stage] +=
        Math.sign(target - this.levels[stage]) *
        Math.min(Math.abs(target - this.levels[stage]), dt / fade);
      if(stage!==this.stage&&this.levels[stage]<=0)this.tracks.get(stage)?.pause();
    }
    this.seasonMul = seasonMul;
    this.applyVolume();
  }
  /** A manual track choice lasts until the world requests a different mood. */
  skip() {
    if(this.disposed)return;
    if(!this.tracks.size)this.unlock();
    const peaceful:MusicStage[]=this.calm?['village','harp','folk']:['village','adventure','folk','celtic','harp'];
    const choices:MusicStage[]=this.requested==='battle'?['battle',...peaceful]:peaceful;
    const next=choices[(choices.indexOf(this.stage)+1)%choices.length];
    for(const [stage,track] of this.tracks){track.pause();this.levels[stage]=0;}
    this.interlude=false;this.stage=next;this.skipped={context:this.requested,stage:next};this.dwell=0;
    this.rests.delete(next);this.error='';
    const track=this.tracks.get(next);if(track)track.currentTime=0;
    this.levels[next]=1;this.applyVolume();
    if(!this.silent&&!document.hidden)this.playCurrent();
  }
  private get silent(){return this.muted||this.userPaused;}
  /** Nature ambience level (0..1 bus gain): the score steps down under it so birds, wind and water stay clear. */
  /** Effects-busy duck (1 = none), set per frame by GameAudio; steps the recorded score down while chopping, building or fighting is loud. */
  setSfxDuck(d:number){const v=Math.max(0,Math.min(1,d));if(Math.abs(v-this.sfxDuckMul)<.004)return;this.sfxDuckMul=v;this.applyVolume();}
  private sfxDuckMul=1;
  setAmbience(gain:number){this.duck=musicDuck(gain);this.applyVolume();}
  /** Player pause/play. Pausing holds the current piece in place; playing resumes it. */
  setUserPaused(v:boolean){
    if(this.userPaused===v)return;this.userPaused=v;
    if(v)for(const t of this.tracks.values())t.pause();
    else if(!this.muted){if(!this.tracks.size)this.unlock();else if(!document.hidden){this.rests.delete(this.stage);this.playCurrent();}}
    this.applyVolume();
  }
  private playCurrent(){
    const track=this.tracks.get(this.stage);if(!track)return;
    void track.play().then(()=>{this.error="";}).catch(this.playbackError);
  }
  get status(){const track=this.tracks.get(this.stage);return this.muted?"Muted":this.userPaused?"Paused":this.error?this.error:this.rests.has(this.stage)?"Quiet interval between pieces":!track||track.paused?"Ready — enable music":"Playing";}
  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    this.applyVolume();
  }
  setMuted(v: boolean) {
    this.muted = v;
    if (!v) this.unlock();
    else for(const track of this.tracks.values())track.pause();
    this.applyVolume();
  }
  private applyVolume() {
    for (const [s, a] of this.tracks)
      a.volume = this.silent ? 0 : this.volume * this.levels[s] * this.seasonMul * this.duck * this.sfxDuckMul;
  }
  dispose() {
    this.disposed = true;
    document.removeEventListener("visibilitychange", this.visibility);
    for (const a of this.tracks.values()) {
      a.pause();
      a.removeAttribute("src");
      a.load();
    }
    this.tracks.clear();
  }
}

export const SCORE_RULES={battleFade:1.5,peaceFade:4,/** quiet seconds after the last blow before peace returns */battleHold:12,/** a skirmish shorter than this earns no victory or mourning piece */battleCounts:15,restMin:4,restSpan:8,remember:6,/** make-up gain: the season and ambience ducks left the score barely audible */trim:1.9}as const;
/** Hearthwild's own recorded score. One piece plays at a time and only the current and fading files are open, so memory stays flat.
 *  Seasons, night and eras change what is chosen NEXT; only battle interrupts a piece. */
export class OriginalScore {
  volume = 0.2;calm = false;muted = false;userPaused = false;error = "";
  piece: ScorePiece | null = null;
  private deck: {a:HTMLAudioElement;level:number}|null=null;
  private fading: {a:HTMLAudioElement;level:number;rate:number}[]=[];
  private recent: string[]=[];
  private objectUrls=new Map<HTMLAudioElement,string>();
  private rest=0;private duck=1;private sfxDuckMul=1;private seasonMul=1;
  private ctx: ScoreContext={mood:"peace",age:0,season:"Spring",night:false};
  private fight:{seconds:number;quiet:number;people:number}|null=null;
  private people=0;private lastAge=-1;private started=false;private disposed=false;private retryIn=0;private playing:HTMLAudioElement|null=null;private loadWatch=0;private fallback: (()=>void)|null=null;
  private rand:()=>number;
  private worldKey="";
  identity(seed:number,people:string){const key=seed+":"+people;if(key===this.worldKey)return;if(this.worldKey){if(this.deck)this.close(this.deck.a);this.deck=null;this.dropFading();this.recent=[];this.fight=null;this.lastAge=-1;this.rest=0;this.ctx={mood:"peace",age:0,season:"Spring",night:false};}this.worldKey=key;}
  constructor(rand:()=>number=Math.random){this.rand=rand;}
  get title(){return this.piece?.title??"No piece yet";}
  diagnostic(){const a=this.deck?.a;return {title:this.title,status:this.status,paused:a?.paused,currentTime:a?.currentTime,duration:a&&Number.isFinite(a.duration)?a.duration:null,volume:a?.volume,ready:a?.readyState,network:a?.networkState,mediaError:a?.error?.code,muted:this.muted,userPaused:this.userPaused};}
  private get silent(){return this.muted||this.userPaused;}
  get status(){return this.muted?"Muted":this.userPaused?"Paused":this.error?this.error:this.rest>0?"Quiet interval between pieces":!this.deck||this.deck.a.paused?"Ready — enable music":typeof this.deck.a.readyState==="number"&&this.deck.a.readyState<2?"Loading music":"Playing";}
  unlock(){
    if(this.disposed)return;
    if(!this.started){this.started=true;document.addEventListener("visibilitychange",this.visibility);}
    this.error="";this.retryIn=0;
    if(document.hidden||this.silent)return;
    // Every click reaches here, so a quiet interval must survive it.
    if(!this.deck)this.begin(1);else if(this.rest<=0&&this.deck.a.paused)this.play();
  }
  private visibility=()=>{if(document.hidden){this.deck?.a.pause();this.dropFading();}else if(!this.silent&&this.rest<=0)this.play();};
  private play(){
    const d=this.deck;if(!d||this.playing===d.a)return;
    this.playing=d.a;
    void d.a.play().then(()=>{if(this.deck===d)this.error="";}).catch((e:unknown)=>{
      if(this.disposed||this.deck!==d||document.hidden||(e as {name?:string})?.name==="AbortError")return;
      this.error="Music could not start. Press Play to retry.";this.retryIn=5;
    }).finally(()=>{if(this.playing===d.a)this.playing=null;});
  }
  private close(a:HTMLAudioElement){a.pause();a.removeAttribute("src");a.load();const url=this.objectUrls.get(a);if(url){URL.revokeObjectURL(url);this.objectUrls.delete(a);}}
  private dropFading(){for(const f of this.fading)this.close(f.a);this.fading=[];}
  /** Start a new piece; the old one fades out over `fade` seconds. */
  private begin(fade:number){
    this.dropFading();
    const p=choosePiece(this.ctx,this.recent,this.calm,this.rand);
    if(this.ctx.moment)this.ctx.moment=undefined;
    this.recent.push(p.id);if(this.recent.length>SCORE_RULES.remember)this.recent.shift();
    if(this.deck){if(this.deck.a.paused||this.deck.level<=0)this.close(this.deck.a);else this.fading.push({...this.deck,rate:1/fade});}
    const a=new Audio(pieceFile(p));a.loop=false;a.preload="auto";a.volume=0;
    a.addEventListener("ended",()=>{if(this.deck?.a===a)this.rest=this.fight?.quiet===0?.01:SCORE_RULES.restMin+this.rand()*SCORE_RULES.restSpan;});
    let triedBlob=false;
    this.loadWatch=0;this.fallback=()=>{
      if(this.deck?.a!==a)return;
      if(!triedBlob&&typeof fetch==="function"&&typeof URL.createObjectURL==="function"){
        triedBlob=true;this.error=`Loading ${p.title}…`;
        void fetch(pieceFile(p)).then(r=>{if(!r.ok)throw Error("score unavailable");return r.blob();}).then(blob=>{
          if(this.disposed||this.deck?.a!==a)return;
          const url=URL.createObjectURL(blob);this.objectUrls.set(a,url);a.src=url;a.load();this.error="";this.playing=null;
          if(!this.silent&&!document.hidden)this.play();
        }).catch(()=>{if(this.deck?.a===a){this.error=`Cannot load ${p.title}`;this.rest=SCORE_RULES.restMin;}});
      }else{this.error=`Cannot load ${p.title}`;this.rest=SCORE_RULES.restMin;}
    };a.addEventListener("error",this.fallback);
    // Pieces carry their own quiet openings; battle music comes straight in.
    this.deck={a,level:this.ctx.mood==="peace"?.4:1};this.piece=p;this.rest=0;
    this.applyVolume();if(!this.silent&&!document.hidden)this.play();
  }
  update(world:{mood:ScoreContext["mood"];age:number;season:string;night:boolean;people:number},dt:number,seasonMul=1){
    if(!this.started||this.disposed)return;
    const c=this.ctx;c.season=world.season;c.night=world.night;
    if(this.lastAge>=0&&world.age>this.lastAge)c.moment="ageUp";
    this.lastAge=c.age=world.age;this.seasonMul=seasonMul;
    // The fight is followed even while muted, so unmuting afterwards does not start with war music.
    let cut=0;
    if(world.mood!=="peace"){
      if(!this.fight){this.fight={seconds:0,quiet:0,people:Math.max(this.people,world.people)};c.mood=world.mood;c.moment=undefined;cut=SCORE_RULES.battleFade;}
      else if(world.mood==="raid"&&c.mood==="pillage"&&this.fight.seconds>=SCORE_RULES.battleHold){c.mood="raid";cut=SCORE_RULES.battleFade;}
      this.fight.seconds+=dt;this.fight.quiet=0;
    }else if(this.fight){
      this.fight.quiet+=dt;
      if(this.fight.quiet>=SCORE_RULES.battleHold){
        if(this.fight.seconds>=SCORE_RULES.battleCounts)c.moment=world.people<this.fight.people?"mourning":"victory";
        this.fight=null;c.mood="peace";cut=SCORE_RULES.peaceFade;
      }
    }
    this.people=world.people;
    if(document.hidden||this.silent){if(cut&&this.deck){this.close(this.deck.a);this.deck=null;this.dropFading();}return;}
    if(!this.deck||cut)this.begin(cut||1);
    else if(this.rest>0&&(this.rest-=dt)<=0)this.begin(1);
    else if(this.rest<=0&&this.deck.a.paused&&(this.retryIn-=dt)<=0){this.retryIn=5;this.play();}
    if(this.deck){const a=this.deck.a;if(typeof a.readyState==="number"&&a.readyState<2&&this.rest<=0){this.loadWatch+=dt;if(this.loadWatch>=8&&this.fallback){const retry=this.fallback;this.fallback=null;retry();}}else this.loadWatch=0;this.deck.level=Math.min(1,this.deck.level+dt/2);}
    for(const f of this.fading)f.level-=dt*f.rate;
    for(const f of this.fading)if(f.level<=0)this.close(f.a);
    this.fading=this.fading.filter(f=>f.level>0);
    this.applyVolume();
  }
  skip(){
    if(this.disposed)return;
    if(!this.started){this.unlock();return;}
    this.error="";this.begin(.6);
  }
  setSfxDuck(d:number){const v=Math.max(0,Math.min(1,d));if(Math.abs(v-this.sfxDuckMul)<.004)return;this.sfxDuckMul=v;this.applyVolume();}
  setAmbience(gain:number){this.duck=musicDuck(gain);this.applyVolume();}
  setVolume(v:number){this.volume=Math.max(0,Math.min(1,v));this.applyVolume();}
  setUserPaused(v:boolean){if(this.userPaused===v)return;this.userPaused=v;this.silence(v);}
  setMuted(v:boolean){if(this.muted===v)return;this.muted=v;this.silence(v);}
  private silence(v:boolean){if(v){this.deck?.a.pause();this.playing=null;this.dropFading();}else if(!this.silent)this.unlock();this.applyVolume();}
  private applyVolume(){
    const g=this.silent?0:SCORE_RULES.trim*this.volume*this.seasonMul*this.duck*this.sfxDuckMul;
    if(this.deck)this.deck.a.volume=Math.min(1,g*this.deck.level);
    for(const f of this.fading)f.a.volume=Math.min(1,Math.max(0,g*f.level));
  }
  dispose(){this.disposed=true;document.removeEventListener("visibilitychange",this.visibility);if(this.deck)this.close(this.deck.a);this.deck=null;this.dropFading();}
}



/** Soft chime phrase (Hz, seconds from start) that opens each season; spring bright, winter low and slow. */
export const SEASON_CUES:Record<string,{notes:{f:number;at:number;dur:number}[];vol:number}>={
  Spring:{notes:[{f:523,at:0,dur:.5},{f:659,at:.18,dur:.5},{f:784,at:.36,dur:.8}],vol:.03},
  Summer:{notes:[{f:392,at:0,dur:.6},{f:494,at:.25,dur:.6},{f:587,at:.5,dur:.9}],vol:.03},
  Autumn:{notes:[{f:440,at:0,dur:.7},{f:392,at:.3,dur:.7},{f:330,at:.6,dur:1}],vol:.028},
  Winter:{notes:[{f:262,at:0,dur:1},{f:196,at:.5,dur:1.4}],vol:.026},
};
/** Occasional nature moment per season. */
export function natureAmbienceKind(season:string,r:number):"birds"|"wind"|"crickets"{
  if(season==="Winter")return "wind";
  if(season==="Autumn")return r<.5?"wind":"birds";
  if(season==="Summer")return r<.6?"birds":"crickets";
  return "birds";
}
/** Seconds until the next nature moment (45..120), from a 0..1 roll. */
export function natureAmbienceGap(r:number){return 45+Math.max(0,Math.min(1,r))*75;}
