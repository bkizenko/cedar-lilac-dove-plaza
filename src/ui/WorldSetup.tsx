import {useLifecycleAction} from './useLifecycleAction';
import { DIFFICULTIES, difficultyEffects } from "../game/difficulty";
import { useState } from "react";
import { AGE_NAMES } from "../game/ladder/industry";
import { OTHERS, OTHERS_WORD, type Others } from "../game/settledStart";
import type { Engine } from "../game/engine";
import { SkinPicker } from "./SkinPicker";
import { PRESETS, type MapPreset } from "../game/mapgen/presets";
import { YEAR_LENGTH_PRESETS } from "../game/calendarPacing";
import { SIZE_CHOICES, coreStartOptions, defaultStartOptions, newWorldArgs, type StartOptions } from "../game/startOptions";

/** Every existing new-world option, as one controlled form. Shared by the start screen and the in-game New world panel. */
export function WorldOptionsForm({ value, onChange, testMode = false, showSkin = true }: { value: StartOptions; onChange: (o: StartOptions) => void; testMode?: boolean; showSkin?: boolean }) {
  const set = <K extends keyof StartOptions>(k: K, v: StartOptions[K]) => onChange({ ...value, [k]: v });
  const size = value.size;
  return (
    <>
      {testMode && <label><input type="checkbox" checked={!value.fullHearthwild} onChange={(e) => set("fullHearthwild", !e.target.checked)} /> Classic world, test lab only (none of the newer systems)</label>}
      <label>
        Difficulty
        <select aria-label="New world difficulty" value={value.difficulty} onChange={(e) => set("difficulty", e.target.value as StartOptions["difficulty"])}>
          {Object.entries(DIFFICULTIES).map(([id, p]) => (
            <option key={id} value={id}>{p.name}</option>
          ))}
        </select>
      </label>
      <details>
        <summary>Preset effects</summary>
        <p className="text-xs">{difficultyEffects(value.difficulty)}</p>
      </details>
      <label>
        Map type
        <select aria-label="Map type" value={value.preset} onChange={(e) => set("preset", e.target.value as MapPreset | "random")}>
          <option value="random">Surprise me</option>
          {Object.values(PRESETS).map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </label>
      <label>
        World size
        <select aria-label="World size" value={size} onChange={(e) => set("size", Number(e.target.value) as StartOptions["size"])}>
          {SIZE_CHOICES.map((c) => (
            <option key={c.size} value={c.size}>{c.name}{c.size === 1040 ? "" : ` · ${c.hint}`}</option>
          ))}
        </select>
      </label>
      {size > 2080 && <p className="hw-save-note" role="note">{size === 2940 ? "Vast worlds take noticeably longer to create and use more memory; expect slower simulation with large villages. Saves are kept in browser database storage." : "Immense worlds take much longer to create, need a recent computer with plenty of memory, and run slower. Saves are kept in browser database storage; use Export village for a file copy."}</p>}
      <label>
        Live as
        <select aria-label="Live as" value={value.raiders ? "raiders" : "settlers"} onChange={(e) => set("raiders", e.target.value === "raiders" || undefined)}>
          <option value="settlers">Settlers</option>
          <option value="raiders">Raiders · towns to rob</option>
        </select>
      </label>
      <label>
        Begin in
        <select aria-label="Begin in" value={value.startAge ?? 0} onChange={(e) => { const a = Number(e.target.value); onChange({ ...value, startAge: a || undefined, lastAge: value.lastAge !== undefined && value.lastAge < a ? undefined : value.lastAge }); }}>
          {AGE_NAMES.map((n, i) => <option key={n} value={i}>{i === 0 ? `${n} Age · from nothing` : `${n} Age · towns stand`}</option>)}
        </select>
      </label>
      <label>
        Other peoples
        <select aria-label="Other peoples" value={value.others ?? "same"} onChange={(e) => set("others", e.target.value as Others)}>
          {OTHERS.map((o) => <option key={o} value={o}>{OTHERS_WORD[o]}</option>)}
        </select>
      </label>
      <label>
        End with
        <select aria-label="End with" value={value.lastAge ?? 10} onChange={(e) => set("lastAge", Number(e.target.value) === 10 ? undefined : Number(e.target.value))}>
          {AGE_NAMES.map((n, i) => i >= Math.max(1, value.startAge ?? 0) && i <= 10 ? <option key={n} value={i}>{n} Age</option> : null)}
        </select>
      </label>
      <label>
        Year length
        <select aria-label="Year length" value={value.yearLength} onChange={(e) => set("yearLength", Number(e.target.value))}>
          {YEAR_LENGTH_PRESETS.map((p) => (
            <option key={p.seconds} value={p.seconds}>{p.name} · {p.hint}</option>
          ))}
        </select>
      </label>
      {showSkin && <SkinPicker value={value.skin} onChange={(skin) => set("skin", skin)} />}
      {testMode && <label><input type="checkbox" checked={value.previewRiverbanks} onChange={(e) => set("previewRiverbanks", e.target.checked)} /> Smoother riverbanks (trial)</label>}
    </>
  );
}

export function WorldSetup({ engine }: { engine: Engine }) {
  const [opts, setOpts] = useState<StartOptions>(() => defaultStartOptions("new", engine.game.state.difficulty ?? "normal"));
  const lifecycle = useLifecycleAction(engine), busy = lifecycle.busy;
  return (
    <div className="world-setup">
      <p className="text-xs">
        {engine.game.testMode
          ? "Test world · your village is kept."
          : "Starts a new world; keeps your current village as a protected checkpoint."}
      </p>
      <WorldOptionsForm value={opts} onChange={setOpts} testMode={engine.game.testMode} />
      <button
        type="button"
        disabled={busy}
        onClick={() => void lifecycle.run(async () => {
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
          const a = newWorldArgs(coreStartOptions(opts, engine.game.testMode), engine.game.testMode);
          return await engine.configureNewWorld(a.request, a.previewRiverbanks, a.wildCraft, a.seed);
        })}
      >
        {busy ? "Generating…" : "New world"}
      </button>
      {lifecycle.error && <p role="status" className="text-xs">{lifecycle.error}</p>}
      <span>
        {engine.game.state.skins?.slots["0"]?.name ?? "Village"} ·{" "}
        {engine.game.world.mapgen?.name ?? engine.game.world.options?.layout ?? "Classic island"} ·{" "}
        {Math.round(engine.game.world.size)} m across
      </span>
    </div>
  );
}
