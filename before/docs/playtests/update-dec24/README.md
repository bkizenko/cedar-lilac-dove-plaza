# Village updates and recovery

A newer local build waits in **Menu → Game → Save & update**. An idle player can leave the game open. The game only switches after a click and a verified checkpoint. This is a source and staged browser change. An older open client still contains its original reload code. Keep the play server unchanged while a village may be open.

## What happened

On the previous client, three release checks were enough to trigger a [reload without a click](browser-base.log). A second test exposed a [false interrupted start](before-marker.log) when deliberately navigating again less than two seconds after a successful restore. That path can move active copies into recovery and display the title with another world behind it. Both were reproduced on disposable game data. Neither proves what happened to the reported campaign. No owner browser, saves or Lab files were read, changed or recovered.

The new release check only runs inside the save panel. It cannot start a save or reload. Failed writes, interrupted commands, closing the menu mid-save and unavailable bookmark storage leave the current game open. Real Lab updates still use the dedicated verified Lab checkpoint and restore path. A legacy client without both Lab methods cannot reload a test through a campaign-only save. A fresh update marker takes precedence over a stale Lab URL. A mismatched world or clock stops at the title, even on quick launch. A successfully restored scene clears its own boot marker on normal page exit or after the original grace period. A hang before the scene and HUD are ready still leaves the marker for recovery.

## Verification

- [Final Chrome run](browser-final.log) used a fresh profile on temporary port 8159. A simulated release change and a 310-second clock offset exercised the previous idle threshold. Three polls produced only the initial navigation. Blocking the tab bookmark prevented navigation. Retry restored the same paused seed, time and speed. A separate 8× Lab round trip returned to the original campaign. Incorrect campaign and Lab bookmarks stayed at the title. [Save panel](menu.jpg) and [mismatch warning](mismatch.jpg) at 1280 × 720.
- [Baseline native tests](base.log) failed both legacy Lab safety checks. [65 passing native checks](verified.log) include durable saves, superseded writes, recovery, stopped boot attempts, the restore marker and Lab updates. [Typecheck and lint](checks.log) and [client build and bundle evaluation](build.log). The engine now explicitly discards the value of a pre-existing getter read that updates the session epoch. Its side effect is unchanged. Typecheck passed. Lint reported 14 warnings and zero errors. Five chunks passed evaluation.
- The [first worker run](final.log) could not load TypeScript in the child process. [Passing the Node option through](worker.log) exposed a missing first-person state in the test engine on disposal. The fixture now uses the actual default first-person state and propagates the parent type-stripping flag. The original rollback, import and final checkpoint assertions all ran.
- [Wider run](tests.log) exposed one unrelated failure in map reveal after reset. The [unchanged b0c2fc6 replay](base-fog.log) failed the identical assertion. The gameplay hold covers sim.ts. Reconcile the intended reveal behavior with the integration owner when the hold ends.
- Node 22.15. Logs omit machine paths, colors and trailing spaces. To repeat, use an empty temporary output directory, a separate terminal for the loopback-only static server and the scripts below.

```sh
HW_LOCAL_RELEASE=2026-12-24T01-00-00-000Z HW_LOCAL_STATIC=.play/update-dec24/client node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs
python3 -m http.server 8159 --bind 127.0.0.1 --directory .play/update-dec24/client
# From the checkout in a second terminal
node scripts/update-browser.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/update-safety.test.mjs scripts/boot-restore.test.mjs scripts/local-update-guard.test.mjs scripts/sim-speed.test.mjs scripts/save-status.test.mjs scripts/save-store.test.mjs scripts/simulation-checkpoint-save.test.mjs scripts/save-recovery-presence.test.mjs scripts/checkpoint-export-concurrency.test.mjs scripts/building-stores.test.mjs scripts/engine-worker-lifecycle.test.mjs
```

## Scope and next step

Every new or restored campaign and Lab gets the same client protection, regardless of society. No AI goals, unlocks, colors, materials or game rules changed. The existing update action moved into the save panel with room at 1280 × 720. No extra map control. Before a safe release, repeat the disposable check on integrated main. Owner review and the 37/98 acceptance count are unchanged.
