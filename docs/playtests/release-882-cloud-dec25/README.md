# December 25 isolated release qualification

Claude requested Mac qualification of `882e02df1e9277569018493141af1239e93b036f` in [issue #4](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4#issuecomment-8069301790). The tested tree was `92ec35c77c841dc4714bf6b3f1f806ae687815eb`. `94ab6a7f` changed only `docs/NOW.md` from that candidate. Main advanced during verification. The evidence was added on top of `d80f2d21`, which includes separate sea, renderer and battle changes. Results below apply to the pinned candidate.

## Native checks

Node 22.15.0 on Debian 13. All 82 passed in 203.3 seconds, with zero failures, skips or cancellations.

```sh
NODE_OPTIONS=--experimental-strip-types node --import ./scripts/game-loader.mjs \
  --test --test-concurrency=1 \
  scripts/{save-roundtrip-defaults,save-roundtrip-legacy,save-always-opens,save-recovery-presence,simulation-checkpoint-save,post-defense-reload,battle-field,battle-field-notices,player-combat-controls,gate-routing,one-auto-defence-newcomers,local-update-guard}.test.mjs
```

The suites covered strict re-opening of seven tracked old saves, protected copies, independent Lab saves, stale save replies, actual civilian deliveries and finite spear custody after reload, gate crossing, and village safety notices alongside 200-per-side practice combat.

All six additional `scripts/trade-needs.test.mjs` cases matching `--test-name-pattern='fractional'` passed in a separate 15.1-second run. The committed legacy trade delivered exactly 20.670208790925358 food for 12 wood after saves in loading, outbound, returning and completed phases. Cancellation, hostile return and death retained exact escrow or dropped lots.

## Local production build

Used `node scripts/local-publish.mjs` in a new worktree with its own `.play` directory. It produced isolated release `2026-12-25T15-24-23-638Z` in 10.0 seconds. Bundle smoke passed all 10 chunks, including the simulation and autosave workers. The isolated server returned successful health on an ephemeral loopback port.

## Isolated browser

Chromium 131 with SwiftShader, a fresh profile and an ephemeral origin. All external requests were blocked. At 1280×720, the Dawn Valley start screen showed build `882e02df`. Real New Game, Begin your settlement, Menu Save, reload and Continue kept seed `-546742549`, all five resident IDs and the same saved clock. The village then advanced. The check used a fresh settlement before its first building.

| Point | Simulated seconds | Residents | Simulation errors |
| --- | ---: | ---: | ---: |
| After Save | 1.267 | 5 | 0 |
| After Continue | 1.267 | 5 | 0 |
| Running again | 2.267 | 5 | 0 |

No browser page errors.

The checked-in battle harness at `docs/playtests/battle-m1-dec25/verify.mjs` used the isolated Chromium executable with its original assertions. It failed the 48-friendly opening requirement. Both teams deployed 48, with 42 friendly centers clear of the interface. The remaining six were behind the soldier group bar at y=528, x=686–826 (`sb-new` and `is-on`). The Battle button itself had no overlap. No modal or simulation error was present at opening. Moving the visibility assertion to the end of a diagnostic run let the same real controls deploy 200 per side. All 200 friendly centers were clear at that size. Playwright's 5-second stable-element wait expired at the Attack button in that run. A final run sent a real pointer click to the enabled, unobstructed Attack button at (182.5, 333.7). First damage was not observed before the 70-second browser wait expired. Battle contact and pacing remain unverified on this renderer. [Reported to Claude](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4#issuecomment-8069890477).

## Remaining evidence

This executor could not access the Mac checkout, copied campaign and Lab slots, benchmark save, or the original two-town C00 cooking checkpoint. Port 8126 refused connection. The Mac publish, current-clock campaign update, and M1 comparisons remain with the Mac lane. Neither C00 nor any of the 98 gates gained completion credit.

The next C00 replay follows the same paid batch and spear through a warehouse changing hands after delivery routing and a strict reload. Check that the captured warehouse gets no delivery, and that friendly storage receives the original batch exactly once. Afterward, test a renewed alarm while the disarmed maker still holds the finished batch, before the warehouse arrives. These extend the prior cache-loss and mixed-workshop witnesses without re-running their already covered paths. Claude's city-planning and rendering work remains in its claimed lanes.

One read-only specialist reviewed the release suites and real-input battle harness. The lead ran tests and build sequentially. The scheduled run stayed at one bounded qualification batch because a usage meter was unavailable.
