# Full autonomy on the same island · December 24 UTC

**Keep the preview separate.** Its council built a storehouse earlier and the settlement survived a dangerous opening. But in the same amount of game time the repeat on main grew a larger town, and neither build showed any society reaching Bronze. The preview's war notice also obscured the raid warning and part of the map at 1280×720.

## What happened

| Run | Wall time | Simulated seconds | Player on screen | Eshmar units / logs | Arruk units / logs |
| --- | ---: | ---: | --- | ---: | ---: |
| Main, first attempt | 20 min including defeat screen | 1,531 | 0, winter Y1 | 8 / 167 | 5 / 112 |
| Preview | 20 min | 6,544 | 47, autumn Y4 | 8 / 277 | 1 / 213 |
| Main, fresh repeat | 15 min | 4,592 | 60, autumn Y3 | 5 / 206 | 7 / 226 |

- **The first winter was survivable but unpredictable.** At two minutes, the [main run](8126-tick-8.txt) had two people and 11 food. Its guide still asked for a storehouse. A notice counted 501 harvest out in the fields. By 3½ minutes it had lost everyone. The year summary listed seven wild animal deaths and one cold death. The preview already had nine people, 56 food and a storehouse at two minutes. A named villager had recovered from a mauling. The preview gives some defensive herds a cooldown after driving off a victim in `megafauna.ts`. That is worth investigating separately. The repeat on main survived without it.
- **Growth and age diverged.** At nearly identical simulated times (4,592 and 4,593 seconds), [main on the repeat](8126-end.txt) had 60 residents, the preview 37. At 16 minutes [preview Work](8130-work-32.txt) still reported a charter waiting on settlers or a route with one resource to clear. The 10-minute capture showed the same wording on a different charter. No evidence that one project stalled for six minutes. Both surviving villages ended Neolithic. The sampled rivals all remained within age index 0. Arruk shrank from seven living units to one in the preview despite 213 logs left. Check labor, deaths and qualifying production before changing timber supplies again.
- **Diplomacy was visible but difficult to act on.** A [war declaration](8130-tick-24.txt) told me why I could not send a messenger to Eshmar, and offered the horn and neighbours. At 12 minutes the card hid the nearby raider count and part of the minimap. By [the end](8130-end.txt), Arruk had an Offer peace button while the Eshmar card still asked me to find its settlement. Keep each action visibly attached to its target and preserve sight of the approaching raid. Main showed a direct peace action after discovering Eshmar in the repeat. Different discovery histories prevent treating the missing action as a broken treaty.
- **Wood visibility regressed in the preview** relative to the new main dock. At two minutes both versions had logs. Only main showed the count beside food at 1280×720. The previous [first-player pass](../new-player-dec23/README.md) explains the fix. Preserve it during any future integration.

## Reproduction and limits

The [paired samples](pair.jsonl) come from main `cce8c50603f08cbec222eec8680b799c8898a784` on 8126 and `claude/grand-strategy` at `b05a55406508e30475445784a6d81e5da44e8a53` in a separate clone on 8130. [Repeat](repeat.jsonl) started in another isolated main context after the first defeat while the preview kept running. Chrome headless with SwiftShader, separate temporary browser contexts, ordinary New game, Skoldar, Normal, Standard Island, Classic year. Enter seed -1173128550 through Saved seeds. Pause, open Village → Work, enable Full autonomy, close and select 8×. Leave Normal focus and arrivals alone. Reopen Work every six minutes starting at minute four. No injected resources, accelerated clock outside the game controls, or existing saves.

Run `node scripts/compare-grand-strategy.mjs` with both servers available. Use `--repeat-main` for the 15-minute repeat or `--smoke` for a short launch and reload. The script writes text, screenshots and measurements under `.play/grand-checks`. Seed controls geography, not the exact playthrough. Sampling is every 30 wall seconds and the two clocks drift. Speed under concurrent rendering is not a frame rate measurement.

The original JSONL field `residents` counts living units including any leader. The replay now labels that count `livingUnits`, excludes leaders from `residents` like the HUD and also records the Stone substage. The table uses HUD population and sampled rival units. Food in the samples is gross stock, distinct from the ready meals shown in the dock. Building arrays include construction sites. Age index 0 includes multiple Stone stages.

Neither session logged a browser error. The first harness timed out **after** 20 minutes trying to click Pause behind the main defeat screen. It had already captured both final samples and the preview Continue result. The repeat skipped reload on defeat by design and exited cleanly. The checked-in harness handles terminal games separately and waits for both browser checks to finish. Continue restored the preview at 6,552 game seconds and 47 residents, the repeat at 4,596 and 60. The timed playtest used the earlier harness.

## Release and design checks

This comparison changes no gameplay, art, rules, controls, save data or flags. Ordinary new games started with Auto off. The council was enabled by choice. Observed the player and both settled neighbours, with raids occurring naturally. Boris can compare the dock, first winter and diplomacy without importing any preview code. Owner review and mature battle evidence remain open at 37/98.

After the comparison, the independent Iron reserve change `a97157c` passed [seven focused tests](iron.log), [type and lint checks](checks.log) and the five-chunk local bundle check. Main 8126 now serves `2026-12-24T00-25-57-673Z`. Preview 8130 remains on `2026-12-24T00-00-41-970Z`. [Post-release browser checks](browser.log) are separate from the timed runs. Next up are mirrored counter fights and recorded 10v10 and 40v40 controls. No acceptance gate closed.
