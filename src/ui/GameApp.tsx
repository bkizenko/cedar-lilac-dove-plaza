import {fieldStoreSafe} from '@/game/fieldStore'; // first: on the battle field page the browser's real stores are swapped out before anything can read them
import {exportGame} from '@/game/save';
import {isolatedProfile} from '@/game/saveStore';
import {LocalTrial} from './LocalTrial';
import {expectedTerrain,pendingUpdate,resumeUpdate} from '@/game/updateResume';
import { restoreFailedLine } from "@/game/bootRestore";
import {useLifecycleAction} from './useLifecycleAction';
import {WorldSetup} from './WorldSetup';
import {startTutorial} from '@/game/tutorial';
// Retain the welcome layout for later; iteration opens straight onto the map.
const SHOW_WELCOME=false;
import {EncounterDialog} from "./EncounterDialog";
import {UltimatumDialog} from "./UltimatumDialog";
import {SettlementIndependenceDialog} from "./SettlementIndependenceDialog";
import { SettlementLedger } from "./SettlementLedger";
import { PlayTools } from "./PlayTools";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { Engine } from "@/game/engine";
import type { HudSnapshot } from "@/game/types";
import { HudRoot } from "./HudRoot";
import {PickedKinds} from "./FightOverlay";
import {watchButtons} from "./buttonUse";
import { LoadingScreen } from "./LoadingScreen";
import { loadProgress } from "@/game/loadProgress";
import { StartScreen, beginNewGame, startScreenWanted } from "./StartScreen";
import {OPEN_START_EVENT,startRequestMode,type StartRequestMode} from "./openStart";
import type { StartOptions } from "@/game/startOptions";

const EMPTY: HudSnapshot = {
  food: 0,
  wood: 0,
  stone: 0,
  copper: 0,
  iron: 0,
  pop: 0,
  popCap: 0,
  age: 0,
  ages: ["Stone", "Bronze", "Iron", "Classical", "Medieval", "Renaissance"],
  time: 0,
  day: 1,
  clock: "06:42",
  period: "Dawn",
  weather: "Valley mist · 11°C",
  season: "Spring",
  paused: false,
  speed: 1,
  ended: null,
  endReason: "",
  objective: "",
  placing: null,
  placeIssue: null,
  banner: null,
  selection: { name: "No selection", info: "", hp: 0, maxHp: 1, kind: "none" },
  canAge: false,
  ageIssue: null,
  ageCost: null,
  nextAge: "Bronze",
  tribes: [],
  trainOptions: [],
  buildOptions: [],
  fps: 0,
  started: false,
  awaitingStart: true,
  founding: false,
  muted: false,
  quality: "high",
  workerSelected: 0,
  militiaSelected: 0,
  militarySelected: 0,
  job: null,
  canRaid: false,
  trade: null,
  rivalX: 82,
  rivalZ: -86,
  homeX: 0,
  homeZ: 38,
  camps: [],
  raidName: null,
  idleWorkers: 0,
  pendingAge: null,
  routeOffer: null,
  routes: [],
  event: null,
  regions: [],
  richRes: "food",
  clusters: [],
  prestige: 0,
  stockCap: 140,
  port: false,
  night: false,
  threat: 0,
  spears: 0,
  bows: 0,
  blades: 0,
  armed: 0,
  raidIn: 0,
};

const BuildSandbox=lazy(()=>import('./BuildSandbox'));
const BattleSetup=lazy(()=>import('./BattleSetup')),HudSandbox=lazy(()=>import('./HudSandbox')),RelationsSandbox=lazy(()=>import('./relations/RelationsSandbox'));

// Choose before mounting any campaign hooks, including save hydration and autosave.
export function GameApp({search=typeof window==='undefined'?'':window.location.search}:{search?:string}) {
  const sandbox=new URLSearchParams(search).get('sandbox');
  // The very same game, opened on a field with two armies instead of a village.
  if(sandbox==='battle')return <Campaign field/>;
  if(sandbox==='build')
    return <Suspense fallback={<div role="status">Preparing the ground…</div>}><BuildSandbox/></Suspense>;
  if(sandbox==='hud')
    return <Suspense fallback={<div role="status">Laying out…</div>}><HudSandbox/></Suspense>;
  if(sandbox==='relations')
    return <Suspense fallback={<div role="status">Coming to meet you…</div>}><RelationsSandbox/></Suspense>;
  return <Campaign/>;
}

function Campaign({field=false}:{/** a prepared field with two armies: never a stored village, and the real stores are out of reach (fieldStore.ts) */field?:boolean}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(EMPTY);
  const [fail, setFail] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ sx: number; sy: number; x: number; y: number } | null>(null);
  const [boot, setBoot] = useState(0);
  const lifecycle=useLifecycleAction(engineRef.current);
  // Start screen: Continue / New game / Tutorial over the booted village. Opens once per page load (skip with ?quick).
  const [startOpen, setStartOpen] = useState(() => !field && typeof window !== "undefined" && startScreenWanted(window.location.search, !!navigator.webdriver));
  const [startError, setStartError] = useState("");
  const [startMode, setStartMode] = useState<StartRequestMode>(null), [startVisit, setStartVisit] = useState(0);
  const [hadSave, setHadSave] = useState(false);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const skipRestoreRef = useRef(false); // set by "Raise the camp again": the next boot never reads a stored village
  const startOpenRef = useRef(startOpen);
  startOpenRef.current = startOpen;
  useEffect(watchButtons,[]);
  useEffect(() => {
    // A request may ask for the New game options page directly (after a defeat, or New game in the menu); see openStart.ts.
    const open = (ev: Event) => { setStartError(""); setRestoreFailed(false); setStartMode(startRequestMode((ev as CustomEvent).detail)); setStartVisit(n => n + 1); setStartOpen(true); const e = engineRef.current; if (e) { e.setTitleVisible(true); e.audio.setTitleOpen(true); e.setPaused(true); setHadSave(e.hasSavedGame()); } };
    window.addEventListener(OPEN_START_EVENT, open);
    return () => window.removeEventListener(OPEN_START_EVENT, open);
  }, []);
  const retryRestore = () => { engineRef.current?.retryRestore(); setRestoreFailed(false); setStartError(""); setFail(null); setHud(EMPTY); setBoot((n) => n + 1); };
  const continueGame = () => { setStartOpen(false); const e = engineRef.current; if (e) { e.setTitleVisible(false); e.audio.setTitleOpen(false); e.setPaused(false); e.canvas.focus(); e.pushHud(); } };
  const [blocked, setBlocked] = useState<{mode:"new"|"tutorial";opts:StartOptions}|null>(null);
  /** The old village cannot be shelved: hand it over as a file, then start. */
  const beginAnyway = () => { const e = engineRef.current; if (e && blocked) { exportGame(e.game); begin(blocked.mode, blocked.opts, true); } };
  const begin = (mode: "new" | "tutorial", opts: StartOptions, anyway = false) => {
    const e = engineRef.current; if (!e) return;
    setStartOpen(false); setStartError(""); setRestoreFailed(false);
    setBlocked(null);
    void beginNewGame(e, mode, opts, anyway).then((ok) => {
      if (!ok) { const why = e.newWorldIssue; setStartError(why ?? "The new world could not be created. Your village is unchanged."); if (why?.startsWith("Your village could not be stored")) setBlocked({mode, opts}); setStartOpen(true); return; }
      e.setTitleVisible(false); e.audio.setTitleOpen(false);
      e.canvas.focus();
    }, (err) => { setStartError(err instanceof Error ? err.message : "The new world could not be created."); setStartOpen(true); });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let engine: Engine | null = null;
    let dragTimer: number | null = null;

    loadProgress.start("boot");
    const bootEngine = async () => {
      try {
        if(field&&!fieldStoreSafe())throw new Error('This browser would not keep the battle field apart from your village, so it stays closed.');
        const { hydrateSaveStorage } = await import("@/game/saveStore");
        await hydrateSaveStorage(); // large saves live in IndexedDB; load them before any save is read
        const { Engine } = await import("@/game/engine");
        if (cancelled || !canvasRef.current) return;
        await new Promise<void>((r) => setTimeout(r, 0)); // let the loading screen paint before the heavy synchronous start
        if (cancelled || !canvasRef.current) return;
        engine = new Engine(canvasRef.current, (snap) => {
          if (!cancelled) setHud(snap);
        });
        engineRef.current = engine;
        if(field){const {openField}=await import('@/game/battleOpen');if(cancelled)return;openField(engine);dragTimer=window.setInterval(()=>setDrag(engine?.getDragRect()??null),50);return;}
        setHadSave(engine.hasSavedGame());
        const skipRestore = skipRestoreRef.current; skipRestoreRef.current = false;
        engine.audio.setTitleOpen(startOpenRef.current);
        engine.begin({ skipRestore });
        const expected=skipRestore?null:pendingUpdate();
        const terrain=expected?expectedTerrain():undefined;
        const expectedLab=expected?.testMode?{...expected,terrain}:null;
        const labQuery=new URLSearchParams(location.search).get('resumeLab')==='1';
        const explicitLab=!skipRestore&&!expected&&labQuery;
        // A stale lab link must never redirect a later campaign reload.
        if(labQuery&&(expected||explicitLab)){
          const url=new URL(location.href);url.searchParams.delete('resumeLab');history.replaceState(history.state,'',url);
        }
        let resumedLab=false;
        if(expectedLab||explicitLab){
          // Keep an interim campaign or fresh preview frozen during asynchronous Lab restore.
          engine.setTitleVisible(true,!!engine.restoreFailure||!engine.hasSavedGame());
          engine.game.state.paused=true;
          resumedLab=await engine.restoreLabAfterReload(expectedLab??undefined);
          if(cancelled)return;
          if(!resumedLab)setStartError(expectedLab?'Test Lab could not resume the same map at seed '+expectedLab.seed+'.':'Test Lab could not resume. Open Test Lab and choose Load test run to check your saved copy.');
        }
        const rf = resumedLab?null:engine.restoreFailure;
        const restoredUpdate=!skipRestore&&resumeUpdate(engine);
        // A fallback slot may be readable but belong to a different world.
        // Even quick launch must stop at the title until the player chooses.
        const refused=!!expected&&!restoredUpdate;
        if(!rf&&!restoredUpdate&&(refused||explicitLab&&!resumedLab)){
          if(expected&&!expected.testMode){
            setHadSave(false);
            setStartError('Update stopped. The saved map for seed '+expected.seed+' could not be verified.');
          }
          if(expectedLab&&resumedLab)setStartError('Test Lab could not resume the same view at seed '+expectedLab.seed+'.');
          startOpenRef.current=true;setStartOpen(true);
        }
        if (restoredUpdate||(resumedLab&&explicitLab)) {
          startOpenRef.current=false;setStartOpen(false);
          engine.setTitleVisible(false);engine.audio.setTitleOpen(false);engine.canvas.focus();engine.pushHud();
        }
        if (rf) { setHadSave(false); setRestoreFailed(true); setStartError(restoreFailedLine(rf.reason)); setStartMode(null); setStartVisit((n) => n + 1); startOpenRef.current = true; setStartOpen(true); }
        if (startOpenRef.current) { engine.setTitleVisible(true,refused||!!rf||!engine.hasSavedGame()); engine.audio.setTitleOpen(true); engine.game.state.paused = true; engine.pushHud(); } // the valley waits behind the start screen (no save write)
        dragTimer = window.setInterval(() => {
          setDrag(engine?.getDragRect() ?? null);
        }, 50);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        console.error(err);
        loadProgress.finish();
        setFail(msg || "The valley failed to load.");
      }
    };
    void bootEngine();

    return () => {
      cancelled = true;
      if (dragTimer) window.clearInterval(dragTimer);
      loadProgress.finish();
      engine?.dispose();
      engineRef.current = null;
    };
  }, [boot]);

  return (
    <div
      id="game-root"
      className="game-root relative h-dvh w-full overflow-hidden bg-ink"
      style={{ height: "100dvh", width: "100%" }}
    >
      <canvas
        ref={canvasRef}
        tabIndex={0}
        aria-label="Game world. H for keyboard help; L for village ledger; Tab for menus."
        className="absolute inset-0 size-full touch-none"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          display: "block",
          cursor: hud.placing ? "crosshair" : "default",
        }}
      />
      {drag && (
        <div
          className="pointer-events-none absolute z-20 border border-bronze-bright/80 bg-bronze/10"
          style={{
            left: Math.min(drag.sx, drag.x),
            top: Math.min(drag.sy, drag.y),
            width: Math.abs(drag.x - drag.sx),
            height: Math.abs(drag.y - drag.sy),
          }}
        />
      )}
      <HudRoot hud={hud} engine={engineRef.current} />
      <PickedKinds engine={engineRef.current} />
      {field&&hud.started&&engineRef.current&&<Suspense fallback={null}><BattleSetup engine={engineRef.current}/></Suspense>}
      <PlayTools engine={engineRef.current} />
      <SettlementLedger engine={engineRef.current} hud={hud} />
      <EncounterDialog engine={engineRef.current} />
      <UltimatumDialog engine={engineRef.current} tick={hud} />
      <SettlementIndependenceDialog engine={engineRef.current} tick={hud} />
      {SHOW_WELCOME && hud.awaitingStart && hud.started && !fail ? (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-ink/55 backdrop-blur-[2px]">
          <p className="font-display text-xs tracking-[0.4em] text-bronze uppercase">
            A home on open ground
          </p>
          <h1 className="mt-3 font-display text-6xl tracking-[0.22em] text-bronze-bright md:text-7xl">
            HEARTH
          </h1>
          <p className="mt-1 font-display text-xl tracking-[0.42em] text-parchment-dim">
            WILD
          </p>
          <p className="mt-8 max-w-sm px-6 text-center text-sm leading-relaxed text-parchment">
            Hunt, gather and prepare for winter.
          </p>
          {engineRef.current&&<WorldSetup engine={engineRef.current}/>}
          <button
            type="button"
            onClick={() => engineRef.current?.enterIsland()}
            className="mt-8 min-h-12 rounded-lg border border-bronze bg-ink-soft px-8 py-3 font-display text-lg tracking-[0.18em] text-bronze-bright hover:bg-bronze/20"
          >
            Begin your settlement
          </button>
          <button
            type="button"
            onClick={() => { const e = engineRef.current; if (e) { startTutorial(e.game.state); e.enterIsland(); } }}
            className="mt-3 rounded-lg border border-bronze px-6 py-2 text-parchment hover:bg-bronze/20"
          >
            Tutorial: guided first year
          </button>
          {engineRef.current?.hasSavedGame() && (
            <button
              type="button"
              className="mt-3 rounded-lg border border-bronze px-6 py-2 text-parchment"
              disabled={lifecycle.busy} onClick={() => void lifecycle.run(()=>engineRef.current!.resumeSaved())}
            >
              Resume saved village
            </button>
          )}
          {(lifecycle.error||hud.banner) && <p role="status">{lifecycle.error||hud.banner}</p>}
          <p className="mt-4 text-[11px] text-parchment-dim">
            Press Enter to begin · H for keyboard controls
          </p>
        </div>
      ) : null}
      {startOpen && hud.started && !fail && (
        <StartScreen key={startVisit} initialMode={startMode} engine={engineRef.current} hasSave={hadSave} onContinue={continueGame} onBegin={(mode, opts) => begin(mode, opts)} onAnyway={blocked ? beginAnyway : undefined} error={startError} onRetry={restoreFailed ? retryRestore : undefined} />
      )}
      {isolatedProfile&&hud.started&&!startOpen&&engineRef.current&&<LocalTrial engine={engineRef.current}/>}
      <LoadingScreen pending={!hud.started && !fail} />
      {!hud.started && fail && (
        <div
          id="boot"
          className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[radial-gradient(ellipse_at_70%_20%,#6a4a20_0%,#1a160e_55%,#0c0e0a_100%)]"
        >
          <p className="font-display text-xs tracking-[0.35em] text-bronze uppercase">
            A home on open ground
          </p>
          <h1 className="mt-3 font-display text-6xl tracking-[0.22em] text-bronze-bright md:text-7xl">
            HEARTH
          </h1>
          <p className="mt-1 font-display text-xl tracking-[0.42em] text-parchment-dim">
            WILD
          </p>
          <p className="mt-6 max-w-md px-6 text-center text-sm leading-relaxed text-parchment-dim">
            {fail ? fail : "Raising the camp…"}
          </p>
          {fail ? (
            <button
              type="button"
              onClick={() => {
                skipRestoreRef.current = true; // never read a stored village this time; boot quarantines it (copies kept) and lands on the start screen
                setFail(null);
                setHud(EMPTY);
                setBoot((n) => n + 1);
              }}
              className="mt-5 rounded-lg border border-bronze/40 bg-ink-soft px-5 py-2 text-sm text-bronze-bright hover:bg-ink"
            >
              Raise the camp again
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
