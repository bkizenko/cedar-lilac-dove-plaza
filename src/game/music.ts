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
  private skipped: {context:MusicStage;stage:MusicStage}|null = null;
  private disposed = false;
  unlock() {
    if (this.disposed) return;
    if (!this.tracks.size) {
      for (const stage of Object.keys(TRACKS) as MusicStage[]) {
        const a = new Audio(TRACKS[stage].file);
        a.loop = false;
        a.addEventListener("ended", () => {
          if(stage===this.stage)this.rests.set(stage, musicRestSeconds(Math.random()));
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
    if(!document.hidden&&!this.silent){this.rests.delete(this.stage);this.playCurrent();}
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
    this.requested=requested;
    requested=this.skipped?.stage??requested;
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
        const track = this.tracks.get(this.stage)!;
        track.currentTime = 0;
        this.levels[this.stage] = 0;
        this.playCurrent();
      }
    }
    for (const stage of Object.keys(TRACKS) as MusicStage[]) {
      const target = stage === this.stage ? 1 : 0;
      this.levels[stage] +=
        Math.sign(target - this.levels[stage]) *
        Math.min(Math.abs(target - this.levels[stage]), dt / 6);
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
    this.stage=next;this.skipped={context:this.requested,stage:next};this.dwell=0;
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
