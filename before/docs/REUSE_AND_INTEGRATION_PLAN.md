# Reuse and integration decisions

21 December 2026 · [53 reviewed codebases](REPOSITORY_REFERENCE_LIBRARY.md) · local baseline `decefa0`

**Keep one simulation, one owner of orders and one audio mixer.** The playable increment uses existing TypeScript, React, Three.js, Lucide and Web Audio support. It adds no package, copied implementation or third-party recording. The following decisions distinguish current behavior from experiments. Reassess an experiment against its actual workload before importing anything.

## What is already paid for

| Current player action | Reused Hearthwild path | What to verify again after changes |
| --- | --- | --- |
| Choose an opening, send a scout and return to a discovery | [Seed choices](../src/game/startingValleys.ts), [sightings](../src/game/explorationFinds.ts), [command dispatch](../src/game/engineDispatch.ts) | Same seed and people reproduce the opening. A sighting conveys remembered evidence only. A busy worker keeps their current job and depleted sites grant nothing. |
| Ask for a vessel or tunic | [Household orders](../src/game/householdOrders.ts), [production batches](../src/game/batchOrders.ts) | UI and simulation quote the same materials. A shortage offers a concrete next action. A save during a batch preserves the work. |
| Find a nearby source of wine or oil | [Climate checks](../src/game/regionalGoods.ts), [plots](../src/game/vineyards.ts), [trade needs](../src/game/tradeNeeds.ts) | Run [three harvests](../scripts/three-harvests.test.mjs). The fixture delivers fruit manually. Verify independent hauling separately. |
| Notice a discovery or urgent hall request | [News queue](../src/ui/hearth/momentFeed.ts), [journal](../src/ui/hearth/journalPanel.tsx), [sound cues](../src/game/momentAudio.ts) | Pause, fast-forward, mute, replace the village and reopen history. A visible report must never create a second reward or order. |
| Delegate work to a hall | [Autopilot](../src/game/realm/autopilot.ts) and [capacity test](../scripts/realm-autopilot-capacity.test.mjs) | A full order list must leave the hall and its prior settings intact. A distant hall's ability to feed itself still needs a local supply check. |

## Which research changes the next build

| Decision | Why this route | Evidence needed to proceed |
| --- | --- | --- |
| Independently implement local forecasts in the steward | [Widelands, Unknown Horizons, Simutrans](research/logistics.md) distinguish dispatch, projections and inbound capacity. Existing [reservations](../src/game/tradeReservations.ts) already debit some cargo. | Trace every transition for one crossing. Report reachable stores, incoming goods, storage space and pledged lots separately. Cancel after loading and reload before arrival. Every lot has exactly one holder throughout. |
| Extend the existing route search | [Navigation](research/navigation.md#first-implementation-experiment) identifies long retries even with a request cap. Replacing the heap cannot guarantee a bounded step. | Trace expansions and competing orders first. If path search dominates stalls, resume one job across ticks and invalidate it on terrain, target or authority changes. Compare reachability, cost and idle delay. Test Flatbush only for fixed extents and RBush for dynamic footprints if candidate lookup dominates. |
| Implement public obligations and private favors as distinct events | [Freeciv, Neighborly, ClanGen and OpenRA](research/societies.md) suggest consent tied to terms, shared event references and staggered reviews. A second story engine would duplicate state. | Change the captain, change terms and then change ruler. Check who still consented, what each side knows and why a missing crew member can block the voyage. Use Ink only for an offline authoring trial if dialogue becomes the bottleneck. |
| Reuse the same machinery during a crisis | [Campaign AI](research/societies.md#governing-a-crisis-without-using-every-frame) and [disaster scenarios](DISASTERS_AND_COLLAPSE.md) center on lost capacity, warning time and recovery. | Show the same supply interruption to two autonomous towns. Give only one a usable second landing. Record which town asks for aid, when a witness reports it and who actually delivers it. World-scale scenarios remain designs. |
| Keep Three.js, prototype local material and contact detail | [Graphics comparison](research/graphics.md#comparison-protocol) favors measured changes within the current renderer. The evaluated instancing package needs a newer Three.js release. The GPU classifier depends on an extra benchmark dataset. | Compare low and normal settings under matched cameras. Trial separate detail thresholds during zoom if objects flicker. Trial a static mesh BVH only if picking time dominates. Defer meshoptimizer and glTF conversion until repeated geometry or imported assets justify an offline pipeline. |
| Write an original recurring theme with the existing mixer | [Tone.js and Howler](research/audio.md#audio-transport-playback-and-production) inform scheduling and voice ownership. The follow-up score should reflect the player's people and world, superseding the earlier suggestion to audition more generic recordings. | Listen blind to two peoples on the same map and one people across two seeds. A reload should preserve the theme. Pause, skip, background, mute and rapid news must leave no overlapping owners. Confirm musical variation does not consume simulation randomness. |
| Retain browser and Node harnesses, pilot development tools selectively | [Testing reviews](research/testing.md) favor short property-based command traces, accessibility scans and visual comparison of stable controls. | Try fast-check on order/cancel/load, axe-core on focus and names, Pixelmatch on a fixed HUD crop. Keep a manual keyboard and listening pass. Use Spector or WebGL-lint individually, outside timing runs, only when needed to isolate a defect. |

## One comparison that can reject a change

Use the [three starting landscapes diagnostic](../scripts/diagnostics/campaign-openings.mjs) with Node 22 from the game root. Run the same command for both trees, with matching loader roots. Prepare a complete baseline tree from the same workspace snapshot, including missing local dependencies. Keep the diagnostic and current starting locations available in the working tree.

```sh
BASE_TREE="$baseline" node --experimental-strip-types --import "$baseline/scripts/game-loader.mjs" scripts/diagnostics/campaign-openings.mjs 90
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/diagnostics/campaign-openings.mjs 90
```

Here `baseline` is the path to the earlier game directory. Alternate order, run at least three matched pairs on an idle Mac and report initialization, per-step median, p95, p99, total simulation time and resident counts by seed. A baseline with no discovery reader returns an empty list by construction. These are headless simulation times. Capture browser rendering and audio independently. Reject a change that breaks a known route, loses a save, or repeatedly degrades the affected low-end workload without an acceptable fallback. Investigate noisy pairs before claiming a speed change.

For release, record the exact dependency version, source files or assets, licenses, credit text and distribution checks in [the inventory](THIRD_PARTY_LICENSES.md). Include the amount of JavaScript or texture memory added, a removal path and a reason the existing implementation failed. A research link alone creates no shipped dependency.
