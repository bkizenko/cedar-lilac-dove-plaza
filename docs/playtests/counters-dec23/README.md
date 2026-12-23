# Counter witnesses · 23 December 2026

Source baseline `a96ccd75969e9a2b8e3999d49901e53c4916346c`, Node 24.24.0, controlled native combat executor (not campaign, browser, input latency or rendered FPS). One attack-move each, actual formations, combat AI, damage, projectiles and separation at fixed 0.1-second slices. Five existing native troop actors on each side, same age, no special equipment granted, matched 20–32 m initial separation, mirrored faction assignments (native faction stats differ) and alternating update order. All fixture actors marked militia; native role/type, damage, movement and health otherwise used. Isolated flattened terrain and no economy/planner. Raw per-fight results in `baseline-a96ccd75.json`. Reproduce in a clean baseline worktree with the witness script copied in:

```sh
node --import ./scripts/game-loader.mjs scripts/combat-counter-witness.mjs --out=/tmp/unique-counter-results.json
```

| Expected winner | Wins / 20 | Other wins | Unresolved | Mean simulated seconds |
|---|---:|---:|---:|---:|
| Spearmen vs cavalry | 0 | 20 | 0 | 9.89 |
| Cavalry vs archers | 20 | 0 | 0 | 6.28 |
| Archers vs spearmen | 0 | 20 | 0 | 10.27 |

Findings: the numerical counter tooltips alone did not yield the requested troop triangle. Two reasons need investigation beyond simply increasing multipliers: cavalry has considerably more health and damage than spear infantry, and advancing archers close into melee rather than exploiting their range. Existing damage limits, actual movement, shields, armor and formation attrition must remain meaningful. Next: examine actual bracing/reach, ranged distance and first-wave approach, measure the same matrix and fewer-vs-more/armored cases; no arbitrary tuning solely to reach a test number.

Independent verified defect: native pre-Classical training leaves a spear recruit's type `worker`, while the weapon reach and militia are real. Use a shared role helper for hit facts and formation rank instead of treating such a trained resident as an unarmed civilian. Bare militia remain civilian; native save identity unchanged. The owner matchup read only accepts an owned fighter and a visible, living hostile target, and the existing chip follows an actual visible combat target or nearest visible foe. Regular troops no longer disappear from the matchup because they are not militia. No new HUD control or visual asset. Two new focused native tests prove actual early training, strict reload, regular troop and fog/friendly/dead/foreign authority; no full matrix acceptance claimed for balance. Raw focused output `role-runner-focused.log`.

Verification of source change and runner safeguards: focused role/read/run-loop tests **7/7**, unchanged doctrine, formation, player controls, physical recruitment and horn tests **28/28**, TypeScript PASS, Vite development build PASS, bundle smoke six chunks PASS, focused ESLint exit 0 (26 warnings, 0 errors). Full test/lint suite not run within this bounded iteration; no candidate whole-game balance, mature FPS, local release, browser or frozen acceptance claim. No account usage reading available. The owner then reported temporary defenders staying armed instead of returning to work; C00 now comes first in `TASKS.md` and issue #4 has the triage handoff.
