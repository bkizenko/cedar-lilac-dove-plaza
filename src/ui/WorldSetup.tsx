import {useLifecycleAction} from './useLifecycleAction';
import { DIFFICULTIES, difficultyEffects } from "../game/difficulty";
import { useState } from "react";
import type { Engine } from "../game/engine";
import { SkinPicker } from "./SkinPicker";
import { PRESETS, type MapPreset } from "../game/mapgen/presets";
import { YEAR_LENGTH_PRESETS } from "../game/calendarPacing";
import { SIZE_CHOICES, defaultStartOptions, newWorldArgs, type StartOptions } from "../game/startOptions";

/** Every existing new-world option, as one controlled form. Shared by the start screen and the in-game New world panel. */
export function WorldOptionsForm({ value, onChange, testMode = false, showSkin = true }: { value: StartOptions; onChange: (o: StartOptions) => void; testMode?: boolean; showSkin?: boolean }) {
  const set = <K extends keyof StartOptions>(k: K, v: StartOptions[K]) => onChange({ ...value, [k]: v });
  const size = value.size;
  return (
    <>
      <label><input type="checkbox" checked={!!value.fullHearthwild} onChange={(e) => set("fullHearthwild", e.target.checked)} /> Full Hearthwild (all new systems: methods, realm, forces and fire, languages, civs, settlements, quests, victory, riding and siege, sectional ships, dye and marble, glass and ink, the Industrial Age) · new worlds only</label>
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
        Year length
        <select aria-label="Year length" value={value.yearLength} onChange={(e) => set("yearLength", Number(e.target.value))}>
          {YEAR_LENGTH_PRESETS.map((p) => (
            <option key={p.seconds} value={p.seconds}>{p.name} · {p.hint}</option>
          ))}
        </select>
      </label>
      {showSkin && <SkinPicker value={value.skin} onChange={(skin) => set("skin", skin)} />}
      <label><input type="checkbox" checked={value.wildCraft} onChange={(e) => set("wildCraft", e.target.checked)} /> Detailed hunting, hides and preserving · new worlds only</label>
      {testMode && <label><input type="checkbox" checked={value.previewRiverbanks} onChange={(e) => set("previewRiverbanks", e.target.checked)} /> Experimental riverbanks</label>}
      <label><input type="checkbox" checked={value.sharedRoutes} onChange={(e) => set("sharedRoutes", e.target.checked)} /> Shared routes</label>
      <label><input type="checkbox" checked={value.seaTides} onChange={(e) => set("seaTides", e.target.checked)} /> Sea tides</label>
      <label><input type="checkbox" checked={!!value.victory||!!value.fullHearthwild} disabled={!!value.fullHearthwild} onChange={(e) => set("victory", e.target.checked)} /> Victory paths (the run goes on after a win) · new worlds only</label>
      <label><input type="checkbox" checked={!!value.ladderC||!!value.fullHearthwild} disabled={!!value.fullHearthwild} onChange={(e) => set("ladderC", e.target.checked)} /> Dye and marble (woad, murex, marble: blue and purple cloth, marble slabs) · new worlds only</label>
      <label><input type="checkbox" checked={!!value.farmDepth||!!value.fullHearthwild} disabled={!!value.fullHearthwild} onChange={(e) => set("farmDepth", e.target.checked)} /> Farming depth (rotation, manure, tillage, weather risk, seed, granary losses) · new worlds only</label>
      <label><input type="checkbox" checked={!!value.neighbours||!!value.fullHearthwild} disabled={!!value.fullHearthwild} onChange={(e) => set("neighbours", e.target.checked)} /> Neighbours (requests from rivals, woodland folk, ruins to explore) · new worlds only</label>
      <label><input type="checkbox" checked={!!value.ladderD||!!value.fullHearthwild} disabled={!!value.fullHearthwild} onChange={(e) => set("ladderD", e.target.checked)} /> Glass and ink (alum shale, glass sand, oak galls: broadcloth, window panes, ink) · new worlds only</label>
      <label><input type="checkbox" checked={!!value.ladderF||!!value.fullHearthwild} disabled={!!value.fullHearthwild} onChange={(e) => set("ladderF", e.target.checked)} /> Electric Age (dynamos, power stations, wire, arc lamps, telegraph; includes the Industrial Age) · new worlds only</label>
      <label><input type="checkbox" checked={!!value.ladderE||!!value.ladderF||!!value.fullHearthwild} disabled={!!value.fullHearthwild||!!value.ladderF} onChange={(e) => set("ladderE", e.target.checked)} /> Industrial Age (coal seams, coke, pig iron, ironworks: steam engines, riflemen, steam packets) · new worlds only</label>
      <label><input type="checkbox" checked={!!value.quests||!!value.fullHearthwild} disabled={!!value.fullHearthwild} onChange={(e) => set("quests", e.target.checked)} /> Quests and ambition ledger · new worlds only</label>
      <label><input type="checkbox" checked={!!value.siege||!!value.fullHearthwild} disabled={!!value.fullHearthwild} onChange={(e) => set("siege", e.target.checked)} /> Riding and siege (horses ridden by practice, ladders, rams, towers, trebuchets) · new worlds only</label>
      <label><input type="checkbox" checked={value.sectionalShips||!!value.fullHearthwild} disabled={!!value.fullHearthwild} onChange={(e) => set("sectionalShips", e.target.checked)} /> Ships built in sections at a slipway · new worlds only</label>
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
          const a = newWorldArgs(opts, engine.game.testMode);
          return await engine.configureNewWorld(a.request, a.previewRiverbanks, a.wildCraft);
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
