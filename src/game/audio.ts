import { OriginalScore, SEASON_CUES, natureAmbienceKind, natureAmbienceGap } from "./music";
import { audibleSites } from '../scene/gatheringMusic';
import { ProceduralAudio, type WorldAudio } from "./proceduralAudio";
import {BANGS,type BangKind, AUDIO_SETTINGS_KEY, normaliseSettings, LEGACY_SFX, BUS_OFF_KEY, busGain, busOff, loadSettings, saveSettings, type AudioSettings, type Bus, type SubBus } from "../scene/audioMix";
import { fightEvent, type FightDetail } from "./fightSounds";
import type { MomentKind } from "./momentAudio";
import { DIRECTOR_RULES } from "../scene/audioState";


export class GameAudio {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  sfx: GainNode | null = null;
  muted = false;
  unlocked = false;
  score = new OriginalScore();
  private listener?:WorldAudio['listener'];
  private culture='';
  private gathering=false;
  private nearby?:WorldAudio['gatherings'];
  setScoreIdentity(seed:number,people:string){
    if(this.seed!==seed||this.culture!==people){
      this.seed=seed;this.culture=people;
      this.nearby=undefined;this.gathering=false;this.tradeTime=this.tradeHold=0;
    }
    this.score.identity(seed,people);
  }
  /** Effects and environmental beds have no music output. */
  proc = new ProceduralAudio();
  seed = 1;
  settings: AudioSettings = loadSettings(typeof localStorage === "undefined" ? null : localStorage);
  private noise: AudioBuffer | null = null;
  /** True once the player has pressed a key or clicked/tapped (User Activation API). Browsers without it are not blocked. */
  static userActive(): boolean {
    try { const ua = (globalThis as { navigator?: { userActivation?: { hasBeenActive?: boolean } } }).navigator?.userActivation; return ua ? !!ua.hasBeenActive : true; } catch { return true; }
  }
  private waiting = false;
  private disposed = false;
  private background = false;
  private onTitle = false;
  private static owner:GameAudio|null=null;
  /** Silence the previous world during setup and loading without changing saved preferences. */
  setTitleOpen(open:boolean){
    if(this.onTitle===open||this.disposed)return;
    this.onTitle=open;this.applySettings();
  }
  private cancelGesture?:()=>void;
  // Apply silence at the final output even if a source or delay was scheduled earlier.
  // Keep the user's sliders separate from temporary browser focus and visibility.
  private focusChanged = (event?:Event) => {
    this.background = event?.type==='blur' || document.hidden;
    this.applySettings();
  };
  private settingsChanged = (e:StorageEvent) => {
    if(e.key!==AUDIO_SETTINGS_KEY||!e.newValue)return;
    try{this.settings=normaliseSettings(JSON.parse(e.newValue));this.applySettings();}
    catch{/* Ignore a malformed write by an older tab. */}
  };
  constructor(){
    if(typeof window==='undefined')return;
    window.addEventListener?.('storage',this.settingsChanged);
    window.addEventListener?.('focus',this.focusChanged);
    window.addEventListener?.('blur',this.focusChanged);
    document.addEventListener?.('visibilitychange',this.focusChanged);
    this.focusChanged();
  }
  /** Starts audio. Before the first user interaction nothing is created (no AudioContext, no music); the first click, tap or key then starts it. */
  unlock() {
    if(this.disposed)return;
    if (!this.unlocked && !GameAudio.userActive()) {
      if (!this.waiting && typeof window !== "undefined" && window.addEventListener) {
        this.waiting = true;
        const evs = ["pointerdown", "pointerup", "keydown", "touchend"] as const;
        const go = () => {
          if (!GameAudio.userActive()) return;
          this.cancelGesture?.();
          this.waiting = false;
          try { this.unlock(); } catch { /* audio unavailable */ }
        };
        this.cancelGesture=()=>{for(const t of evs)window.removeEventListener(t,go,true);this.cancelGesture=undefined;};
        for (const t of evs) window.addEventListener(t, go, true);
      }
      return;
    }
    if (this.unlocked) {
      if (this.ctx?.state === "suspended") void this.ctx.resume();
      this.score.unlock();
      return;
    }
    // A remounted canvas can overlap the outgoing engine while the old save drains.
    // Retire its audio graph synchronously before creating a new context.
    if(GameAudio.owner&&GameAudio.owner!==this)GameAudio.owner.dispose();
    GameAudio.owner=this;
    this.cancelGesture?.();
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.score.unlock();
    if(!AC)return;
    try{this.ctx = new AC({ latencyHint: "interactive" });}catch{return;}
    this.master = this.ctx.createGain();
    this.sfx = this.ctx.createGain();
    this.sfx.gain.value = 0.45;
    this.master.gain.value = 0;
    this.sfx.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.noise = this.makeNoise(this.ctx);
    void this.ctx.resume();
    this.unlocked = true;
    try{this.proc.attach(this.ctx, this.master, this.seed);}catch{/* Recorded music is independent of environmental audio. */}
    this.applySettings();
    this.score.unlock();
  }

  /** Shared settings reach both the campaign score and procedural/fallback audio.
   * The context master stays at its calibrated gain: procedural busGain already
   * includes the user's master slider, so applying it here again would apply the slider twice. */
  private applySettings() {
    this.muted = this.settings.muted;
    const quiet = this.disposed || this.onTitle || this.background || this.muted || this.settings.master===0;
    this.score.setVolume(busGain(this.settings, 'music'));
    this.score.setAmbience(busGain(this.settings, 'ambience'));
    this.score.setUserPaused(this.settings.musicPaused);
    // Visibility, not OS-window focus, controls score playback. Some desktop browsers report blur/hasFocus incorrectly while the game is visible.
    const scoreQuiet=this.disposed||this.onTitle||this.muted||this.settings.master===0||(typeof document!=='undefined'&&document.hidden);
    this.score.setMuted(scoreQuiet || busOff(this.settings, 'music'));
    this.proc.setSettings(quiet ? {...this.settings,muted:true} : this.settings);
    if (this.ctx) {
      const now=this.ctx.currentTime;
      const level=(node:GainNode|null,gain:number)=>{
        if(!node)return;
        node.gain.cancelScheduledValues?.(now);
        if(!gain){node.gain.value=0;node.gain.setValueAtTime?.(0,now);}
        else node.gain.setTargetAtTime(gain,now,.025);
      };
      level(this.master,quiet?0:.5);
      level(this.sfx,.45*busGain(this.settings,'sfx'));
    }
  }
  setMuted(m: boolean) {
    this.settings = { ...this.settings, muted: m };
    saveSettings(typeof localStorage === "undefined" ? null : localStorage, this.settings);
    this.applySettings();
  }

  /** Sound effects are silent while everything is muted or the effects switch is off (one-shots are skipped, not just turned down). */
  get sfxOff() { return this.disposed || this.background || this.onTitle || !busGain(this.settings, "sfx"); }
  /** Per-bus on/off, independent of the other buses and of the master mute. Persisted with the volumes. */
  setBusOff(bus: SubBus, off: boolean) {
    if (!(bus in BUS_OFF_KEY)) return;
    this.settings = { ...this.settings, [BUS_OFF_KEY[bus]]: !!off };
    saveSettings(typeof localStorage === "undefined" ? null : localStorage, this.settings);
    this.applySettings();
  }
  toggleBusOff(bus: SubBus) { this.setBusOff(bus, !this.settings[BUS_OFF_KEY[bus]]); }
  setSfxOff(off: boolean) { this.setBusOff("sfx", off); }
  toggleSfxOff() { this.toggleBusOff("sfx"); }

  private makeNoise(ctx: AudioContext) {
    const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return n;
  }

  private lastSfx: Record<string, number> = {};
  private voices = 0;

  tone(freq: number, dur: number, type: OscillatorType = "triangle", vol = 0.08, detune = 0) {
    if (!this.ctx || !this.sfx || this.sfxOff) return;
    if (this.voices > 10) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    o.type = type === "sawtooth" || type === "square" ? "triangle" : type;
    o.frequency.value = freq;
    o.detune.value = detune;
    f.type = "lowpass";
    f.frequency.value = 1400;
    const now = this.ctx.currentTime;
    const v = Math.max(0.0008, vol);
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(v, now + Math.min(.012,dur*.2));
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    o.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    this.voices++;
    o.onended = () => {
      this.voices = Math.max(0, this.voices - 1);
      o.disconnect();
      g.disconnect();
      f.disconnect();
    };
    o.start(now);
    o.stop(now + dur + 0.02);
  }

  playMoment(kind: MomentKind, age = 0) {
    if (!this.unlocked || this.sfxOff) return false;
    try { return this.proc.playMoment(kind, age); }
    catch { return false; } // A failed effects device must never block a decision.
  }

  play(name: string, at?:{x:number;z:number}, detail?:FightDetail) {
    // Drop construction and chopping cues before both the fallback and positional mixers.
    if (!this.ctx || this.sfxOff || name==="chop" || name==="axe" || name==="place" || name==="hammer") return;
    if(at&&this.listener&&this.proc.active&&Object.hasOwn(BANGS,name)){const L=this.listener;this.proc.bang(name as BangKind,!!detail?.heavy,at.x-L.x,at.z-L.z,L.dist,L.yaw);return;}
    const fight = fightEvent(name);
    if (fight && (at || name !== 'death') && (this.proc.active || name.startsWith('fight:'))) {
      const L = this.listener;
      // A horn carries everywhere; a blow must have a place in the world. An elder's passing has none and keeps its quiet tone.
      if (at && L) this.proc.playFight(fight, detail, at.x-L.x, at.z-L.z, L.dist, L.yaw);
      else if (fight === 'fight:horn') this.proc.playSfx('horn');
      return;
    }
    if (this.proc.active) {
      const kind = LEGACY_SFX[name];
      if (kind !== undefined) {
        // positional work sounds come from the world probe; only whole-village cues route here
        if(at&&this.listener&&kind!==null){const L=this.listener;this.proc.playSfx(kind,at.x-L.x,at.z-L.z,L.dist,L.yaw);}
        else if (kind === "horn" || kind === "thunder" || kind === "splash" || kind === "click") this.proc.playSfx(kind);
        return;
      }
    }
    const now = this.ctx.currentTime;
    const gap = name === "fish" || name === "rustle" ? 2.5 : name === "drop" ? .8 : name === "hit" ? .18 : name === "cannon" || name === "shellburst" ? .07 : .04;
    if (this.lastSfx[name] !== undefined && this.lastSfx[name] + gap > now) return;
    this.lastSfx[name] = now;
    const r = 0.94 + Math.random() * 0.12;
    switch (name) {
      case "click":
        this.tone(480 * r, 0.05, "sine", 0.02);
        break;
      case "move":
        this.tone(180 * r, 0.04, "sine", 0.012);
        break;
      case "hit":
        this.tone(96 * r, 0.07, "triangle", 0.035);
        this.noiseBurst(0.05, 0.04, 700);
        break;
      case "death":
        this.tone(82, 0.22, "sine", 0.04);
        this.tone(62, 0.3, "sine", 0.025);
        break;
      case "train":
        this.tone(392, 0.12, "sine", 0.03);
        this.tone(523, 0.16, "sine", 0.018);
        break;
      case "age":
        this.tone(196, 0.4, "sine", 0.04);
        this.tone(294, 0.5, "sine", 0.03);
        break;
      case "win":
        this.tone(262, 0.4, "sine", 0.045);
        this.tone(330, 0.55, "sine", 0.035);
        break;
      case "lose":
        this.tone(165, 0.5, "sine", 0.04);
        break;
      case "invalid":
        this.tone(150, 0.08, "sine", 0.02);
        break;
      case "horn":
        this.tone(174, 0.55, "sine", 0.07);
        this.tone(220, 0.7, "sine", 0.045);
        this.tone(130, 0.8, "sine", 0.03);
        break;
      case "bow":
        this.tone(620 * r, 0.05, "sine", 0.028);
        this.tone(180, 0.08, "triangle", 0.02);
        break;
      case "drop":
        this.tone(240 * r, 0.07, "sine", 0.022);
        this.noiseBurst(0.05, 0.02, 500);
        break;
      case "rustle":
        this.noiseBurst(.16, .009, 400);
        break;
      case "fish":
        this.noiseBurst(.28, .018, 650);
        break;
      case "splash":
        this.noiseBurst(0.12, 0.045, 1600);
        this.tone(320 * r, 0.08, "sine", 0.015);
        break;
      case "pillage":
        this.tone(110, 0.18, "triangle", 0.05);
        this.tone(146, 0.28, "sine", 0.035);
        this.noiseBurst(0.1, 0.04, 400);
        break;
      case "fire":
        this.noiseBurst(0.28, 0.05, 1200);
        this.tone(70, 0.2, "sine", 0.02);
        break;
      case "birth":
        this.tone(440, 0.1, "sine", 0.025);
        this.tone(554, 0.14, "sine", 0.018);
        break;
      case "trade":
        this.tone(330, 0.1, "sine", 0.03);
        this.tone(392, 0.16, "sine", 0.022);
        break;
      case "cannon": case "shellburst": case "engine": case "stonefall": {
        const L=this.listener,far=at&&L?Math.hypot(at.x-L.x,at.z-L.z,L.dist*.6):40,near=1/(1+(far/70)**2);
        if(near<.03)break;
        if(name==="engine"){this.tone(92*r,.16,"triangle",.05*near);this.noiseBurst(.12,.03*near,500);}
        else if(name==="stonefall"){this.tone(58*r,.22,"sine",.07*near);this.noiseBurst(.2,.06*near,350);}
        else{this.noiseBurst(name==="cannon"?.38:.6,.17*near,name==="cannon"?520:300);this.tone(44*r,name==="cannon"?.45:.6,"sine",.11*near);}
        break;
      }
      case "thunder":
        this.noiseBurst(0.45, 0.08, 280);
        this.tone(48, 0.5, "sine", 0.04);
        break;
      default:
        break;
    }
  }

  private noiseBurst(dur: number, vol: number, cutoff: number) {
    if (!this.ctx || !this.sfx || !this.noise || this.sfxOff) return;
    if (this.voices > 12) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = cutoff;
    const g = this.ctx.createGain();
    const now = this.ctx.currentTime;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(.02,dur*.25));
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    this.voices++;
    src.onended = () => {
      this.voices = Math.max(0, this.voices - 1);
      src.disconnect();f.disconnect();g.disconnect();
    };
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  private tradeTime = 0;
  private tradeHold = 0;
  setMood(
    mood: "peace" | "raid" | "pillage",
    age = 0,
    population = 0,
    dt = 0,
    paused = false,
    season = "Spring",
    night = false,
  ) {
    if(this.disposed||this.onTitle||(typeof document!=='undefined'&&document.hidden))return;
    if(!this.background&&!this.proc.active)this.seasonAndNature(season, dt);
    const duck = (season === "Winter" ? 0.5 : season === "Autumn" ? 0.62 : 0.7) * (population > 30 || age > 3 ? 0.9 : 1);
    this.score.update({mood,age,season,night,people:population}, dt, duck);
  }
  private lastSeason = "";
  private natureIn = natureAmbienceGap(.3);
  /** A short chime when a season begins, and an occasional bird, wind or cricket moment between. */
  private seasonAndNature(season: string, dt: number) {
    if (!this.ctx || this.sfxOff) return;
    if (this.lastSeason && this.lastSeason !== season) {
      const cue = SEASON_CUES[season];
      if (cue) for (const n of cue.notes) setTimeout(() => this.tone(n.f, n.dur, "sine", cue.vol), n.at * 1000);
      this.natureIn = natureAmbienceGap(Math.random());
    }
    this.lastSeason = season;
    this.natureIn -= dt;
    if (this.natureIn > 0) return;
    this.natureIn = natureAmbienceGap(Math.random());
    const kind = natureAmbienceKind(season, Math.random());
    if (kind === "wind") this.noiseBurst(1.6, 0.012, 380);
    else if (kind === "crickets") for (let i = 0; i < 5; i++) setTimeout(() => this.tone(4200, 0.05, "sine", 0.004), i * 90);
    else for (let i = 0; i < 3; i++) setTimeout(() => this.tone(1900 + Math.random() * 900, 0.09, "sine", 0.008), i * 130);
  }
  /** Per-frame world feed for the procedural mix (the caller throttles the probe). */
  updateWorld(dt: number, world: WorldAudio) {
    if(this.disposed||this.onTitle||this.background)return;
    if (!world.paused) {
      // The world probe refreshes twice a second. One nearby evening gathering can
      // request a fuller next verse, in the same key and on the same clock.
      if(this.nearby!==world.gatherings){
        this.nearby=world.gatherings;
        this.gathering=!!this.nearby&&this.nearby.seed===this.seed
          &&audibleSites(this.nearby.sites,world.listener,1,.22).some(a=>a.site.strength>=.7);
      }
      if (world.score.tradeActive && world.score.mood === "peace") {
        this.tradeTime += dt;
        if (this.tradeTime >= DIRECTOR_RULES.tradeEnterSeconds) this.tradeHold = DIRECTOR_RULES.tradeHoldSeconds;
      } else {
        this.tradeTime = 0;
        this.tradeHold = Math.max(0, this.tradeHold - dt);
      }
    }
    this.listener=world.listener;
    this.proc.update(dt, world);
    this.score.setSfxDuck(this.proc.active && !busOff(this.settings, 'sfx') ? this.proc.duck : 1);
  }
  setVolume(bus: Bus, v: number) {
    if (bus === "master" || bus === "music" || bus === "sfx" || bus === "ambience") {
      if (!Number.isFinite(v)) return;
      this.settings = { ...this.settings, [bus]: Math.max(0, Math.min(1, v)) };
      saveSettings(typeof localStorage === "undefined" ? null : localStorage, this.settings);
      this.applySettings();
    }
  }
  /** Player pause/play for the music only; nature ambience and effects keep playing. */
  setMusicPaused(p: boolean) {
    this.settings = { ...this.settings, musicPaused: p };
    saveSettings(typeof localStorage === "undefined" ? null : localStorage, this.settings);
    this.applySettings();
  }
  /** A direct player gesture also retries a browser-blocked or disabled soundtrack. */
  enableMusic() {
    this.background=typeof document!=='undefined'&&document.hidden;
    this.settings={...this.settings,muted:false,musicOff:false,musicPaused:false,master:this.settings.master||.8,music:this.settings.music||.65};
    saveSettings(typeof localStorage==="undefined"?null:localStorage,this.settings);
    this.applySettings();
    this.unlock();
  }
  toggleMusicPaused() { if(this.settings.musicPaused||this.settings.musicOff||this.settings.muted||this.score.error||this.score.status.startsWith("Ready"))this.enableMusic();else this.setMusicPaused(true); }
  skipTrack() {
    if (this.settings.musicPaused) this.setMusicPaused(false);
    this.score.skip();
  }
  diagnostic(){return {unlocked:this.unlocked,context:this.ctx?.state??'none',background:this.background,titleOpen:this.onTitle,settings:this.settings,score:this.score.diagnostic()};}
  setMusicVolume(v: number) {
    this.setVolume("music", v);
  }
  setSfxVolume(v: number) {
    this.setVolume("sfx", v);
  }
  dispose() {
    if(this.disposed)return;
    this.disposed=true;
    if(GameAudio.owner===this)GameAudio.owner=null;
    this.master?.disconnect();
    this.cancelGesture?.();
    if(typeof window!=='undefined'){
      window.removeEventListener?.('storage',this.settingsChanged);
      window.removeEventListener?.('focus',this.focusChanged);
      window.removeEventListener?.('blur',this.focusChanged);
      document.removeEventListener?.('visibilitychange',this.focusChanged);
    }
    this.score.dispose();
    this.proc.dispose();
    this.unlocked = false;
    void this.ctx?.close?.();
    this.ctx = null;
  }
}
