# Release check, December 25

**Keep 8126 on 73021bda.** The proposed release 69abac2c and the live version both reject an older Test Lab autosave. The fix is in c164787c on top of 496d2da5. It needs a replacement release and a safe handoff. No live server switch, refresh or edits to original saves. All Chrome checks used disposable profiles on other ports.

## What broke

Copper axes once lasted 640 work seconds and iron axes lasted 1,300. After b05a5540, remaining work above 480 or 1,200 respectively failed validation. Loading now converts those values proportionally inside the cloned payload, up to the historical maximum. Values already in range are untouched. Unknown items, wrong classes, excessive wear values and invalid writes still fail. Nothing new is minted.

[Checks](checks.txt) cover both builds, both workers, local and hosted bundles and the isolated storage copy. The campaign primary, backup, protected checkpoint and manual Lab run passed on both builds. With the fix the Lab autosave passed too. Each passed two strict encode, validate and decode cycles with the same world seed, clock and unit and building IDs. New game, save and Continue passed in Chrome. A copy of the latest campaign opened, saved and reopened with both Lab slots byte-identical. Automatic Lab recovery was checked through the loader only. The regular Load test run action reads the manual slot.

A generated 323-person campaign stayed paused for four update polls. Chrome retrieved all 184 earlier script and style assets byte-for-byte. Accepting Update ready reloaded once with identical terrain, water, landforms, clock and population. Resume advanced time without errors.

## Timing on Apple M1

[Measurements](timings.json) compare 73021bda and 69abac2c in Chrome at 1280×720, using the same copied scene, camera and Auto graphics setting. The owner's actual window dimensions were unavailable. One run each, 15 seconds of warmup then about 10 seconds of measurement. Frame gaps are from browser callbacks. Render scale at 1× changed from 0.6 to 1.0. No GPU timing or sustained performance claim.

| Speed | Drawn frames/s, old → candidate | Median gap in ms | p95 gap in ms | Simulated seconds per real second |
|---|---|---|---|---|
| 1× | 25.86 → 43.56 | 33.3 → 16.7 | 66.6 → 49.9 | 0.86 → 0.73 |
| 16× | 15.48 → 16.39 | 66.6 → 66.6 | 100 → 100 | 8.26 → 8.27 |

Rendering improved. At normal speed the village clock advanced more slowly. Repeat on the next release before promotion.

## Battle

The isolated 48 vs 48 field had no buildings. At the opening distance, just two friendly centers were clear of the interface at 1280×720. Zooming out exposed 41. Pan, keyboard and mouse turning, zoom, box selection, right-click movement, fallback and first-person entry and exit worked. A melee-only selection closed on the band using attack-move. A mixed selection of 26 confirmed eight archers acquired the clicked enemy. The Wedge indicator was inconsistent. The 16× fight ended with zero active friendly fighters, 12 fallen and 36 fled. The opposing side still had 34 active. The aggregate fled tally can include people still withdrawing.

## Tests and remaining work

- [Candidate](tests.txt) passed 30 of 30. [Focused checks](focused.txt) passed 32 of 32 on the fix, including the new durability tests. Type checking passed on both.
- [Wider run](fixTests.txt) passed 68 of 74. The [unmodified parent](original.txt) also failed the same two flint and one bronze automation checks. A battle missed the 170-second deadline once. Both repeats passed the battle tests. The result requires actual departure even when the tally already counts someone as fleeing.
- [Parent](base-repeat.txt) and [fixed](fixed-repeat.txt) passed 19 of 21 with the same random sequence. Removing production or the worker's production project reference in isolation failed on both. The wider run also saw a fibre dependency. Investigate coupled records without weakening write validation.
- Next, recheck the replacement pin, simulation pacing and village handoff. Keep the separate character branch out of this measurement.

Run under Node 22 with the type stripping option inherited by workers. The repeat preloaded the following deterministic generator in both builds.

```js
let seed=42;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
```

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{legacy-axe-wear,ore-work-tools,work-tool-ui-model,lane-d-resources,save-roundtrip-legacy,save-recovery-presence,play-server,play-release,local-update-guard}.test.mjs
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{legacy-axe-wear,ore-work-tools,work-tool-ui-model,age6c-bronze,age6-flint,lane-d-resources,save-roundtrip-defaults,save-roundtrip-legacy,save-recovery-presence,battle-field,play-server,play-release,local-update-guard}.test.mjs
```

## Design review

The same read rule covers every society and ordinary New game saves. No new visuals, resources, AI goals or controls. The measured gap was an unreadable checkpoint. The player can reopen an older run and keep the issued tools. Owner review pending.
