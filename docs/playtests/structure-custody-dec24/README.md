# Continue after a broken handover

Review candidate 6950d5955c3997bdbb5a32c99cba66a6bab09ddb on f699b1cc3. No live switch. Keep the existing release, rollback and private backups until release coordination is complete.

A resident can have a good observation and a group of stale reports at the same time. Searching one field at a time did not reliably recover the village. The candidate checks the transfer chain on each report, keeps independent reports, and retries validation on the repaired copy. Both strict validators still refuse the original. Other faults still go through the usual checks.

The two generated cases in scripts/save-structure-custody.test.mjs failed on f699b1cc3. [51 checks passed](releaseTests.txt) on the candidate, including both regressions, transfers, storage and worker saves. Run on Node 22 with NODE_OPTIONS=--experimental-strip-types and node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 against save-structure-custody, save-always-opens, save-store, annexation-information-scout, observed-infrastructure, save3-repair, autosave-worker-payload and save-recovery-presence in scripts/*.test.mjs.

- [Type and strict round trips](strict.txt) passed with generated villages of 300, 323 and 1,000 after a type-only correction in 6950d59.
- [Built client](stage.txt) at e0f760f evaluated seven chunks. [Update ready](switch.txt) preserved the paused campaign through nine polls and a reload, retained 175 assets and resumed. [Disposable Chrome](preview.txt) passed construction at 1280×720.
- Isolated copy verification only. Primary opens yes. Clock newer than backup yes.

Every society uses the same check for shared reports and eyewitnesses. It applies automatically to ordinary saves. No economic adjustment, artificial intelligence rule, artwork or control change. Players can resume a later village while keeping valid reports. Owner review pending.

Next, coordinate the common load and autosave repair with the integration lead. Repeat Continue and release gates on the agreed pin before switching 8126.
