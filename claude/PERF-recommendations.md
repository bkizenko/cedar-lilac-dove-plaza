# Performance and crash findings (Lane A, 2026-11-30)

Method: static read of the frame loop (`src/game/engine.ts` frame, `src/scene/world.ts` sync), save path, and a size probe of `encodeGame`. Not profiled in a browser; ranks are estimates.

## Findings, ranked by expected FPS gain

1. **Frame hitch from autosave snapshots.** A fresh village already encodes to about 1.0 MB of state (trees 629 KB for 3,456 trees, forage 117 KB, vision and visAge 74 KB each). `AutosaveController` builds that snapshot on the main thread (`autosave.ts` receive -> `encode`) and structured-clones it to the worker every 18 s (`engine.ts` frame, `saveAcc>18`). Larger worlds and later ages grow it. Changed: skip the autosave when the sim clock has not moved (paused or idle). Left: encode trees as a typed array or only once per terrain/forest change; send only deltas.
2. **Trees.** 3,456 sim trees serialise at about 180 bytes each and are re-walked by the biome layer every 0.1 s (`BIOME_SCENE_RULES.treeRefreshSeconds`, `biomeSceneLayer.ts`). Left: raise the refresh to 0.2 s on Low and Medium; cache the visible set until camera or tree set changes.
3. **Detailed grass on every quality level.** `biomeSceneLayer.ts` dressing sync built grass, tallgrass, drygrass, flowers and bloom instances on Medium too. Changed: those kinds now exist on High only (`DETAILED_GRASS_KINDS`). Medium and Low keep ferns, bushes, rocks, pebbles, reeds.
4. **Fish.** Every fishing ground drew its full shoal plus a ripple ring per fish (`animalAdapter.ts` FishAdapter.frame). Changed: Low and Medium draw at most 3 fish per ground; High draws all. Also `world.ts` ran the legacy marker-fish matrix loop and `game.state.fish.slice()` every frame even when the rig adapter was active; now skipped (no per-frame array copy, no wasted matrix writes).
5. **Per-frame array passes over units and buildings in `syncBuildings`/unit sync** (`world.ts` around `visible=game.state.units.filter(...)`, `styleHalls=game.state.buildings.filter(...)`, the many `visible.filter(...)` counts for pack animals and ards). Each is O(n) with a fresh array every frame. Left: compute once per sim tick and reuse; count in one loop.
6. **Sim steps.** `advanceFrameSimulation` already caps steps (3 per frame, 10 ms wall budget, 1/30 s of carried debt). That bounds freezes. At 8x each step simulates up to 0.43 s, so the cap is the safety valve, not frame time.
7. **Shadows** are off by default (`GRAPHICS_RULES.defaultShadows=false`); shadow map is re-created on every `applyQuality` (`world.ts` applyQuality), which is fine because it runs on a setting change only.

## Save / crash review

- Save writes are guarded: quota errors are caught and trigger compaction (`save.ts` quotaExceeded path); values too large for localStorage overflow to IndexedDB (`saveStore.ts`); primary, backup and protected copies are kept. I found no unguarded throw in the autosave path; failures fall back to a synchronous save, with exponential cooldown (`autosave.ts`).
- Three copies of a 1 MB+ save is the main quota pressure, and it is already handled by the IndexedDB overflow. Not tested against a real quota in a browser.
- Caches I checked are bounded (`characterRigLayer.ts` states/inds/carries are pruned past a multiple of `maxBodies`). I did not find an unbounded array in the render layer. I could not run a long soak: the node sim runs at well under real time (1,200 sim-seconds did not finish in 15 minutes), so growth of saved logs over many years is unverified. Check `state.*` sizes after a long browser session with `JSON.stringify(encodeGame(game).state[key]).length`.
- Likely crash causes on a tab (unconfirmed): GPU memory from large instanced buffers and shadow maps recreated on quality change; the 1 MB snapshot clone every 18 s adding GC pressure. Both are reduced by the changes above.

## Changed in this lane
- Camera: view direction now comes only from pitch and yaw; terrain moves the eye but never the angle (`world.ts` updateCamera).
- Grass on High only; fish capped on Low and Medium; fish per-frame waste removed.
- Autosave skipped when the sim clock has not advanced; also saves on season change, and shows a small Saved cue.
- 8x speed.

## Left
Items 1, 2 and 5 above, a real browser profile (Chrome Performance tab, 60 s on a mid-game save), and a long-run save size soak.
