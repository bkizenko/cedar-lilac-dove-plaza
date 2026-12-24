# Keep the last good save when the worker is unavailable

Dec 24, 2026. Base `8c8d7562f4d5996b99646452667496810d483b86`.

The generated campaign uses the real autosave controller and synchronous campaign writer with three in-memory save slots. Blocking worker startup with a corrupted resident's health caused the old fallback to write both the primary and the backup. [Raw reproduction](before.log)

The shared synchronous campaign writer checks the snapshot before serialization using the same strict validation and bounded repair as the worker. The controller reports a rejected fallback through the existing autosave warning. The stale-save check still runs first. Quota retry passes through the same validation. These rules apply to the entire campaign, including rivals, and require no control or save-format change.

The regression checks that all three slots retain their exact bytes on rejection, then that a later valid save can drop an invalid optional assignment on the snapshot without changing the live resident, losing a resident, or replacing protected bytes. The lead ran reproduction and verification. One read-only specialist audited the shared writer and quota retry.

## Results

[Raw focused output](tests.log) shows 63 passed and no failures. The owner-export test was skipped because the private fixture was unavailable. Typecheck, touched-file lint, the Node 24 development build and 13 bundle smoke checks passed. The passing suite covers worker timeout and recovery, stale saves, deliberate rollback, and genuine near-full storage with encoding-only quota retry.

## Follow-up

1. Check whether a failed explicit protected-checkpoint promotion can replace the last good protected bytes. Its separate writer needs a reproduction before editing.
2. Measure the synchronous fallback at 323 and 1,000 residents. Compare main-thread blocking time when worker startup is denied, separating validation, storage and frame effects. Keep the existing recovery backoff.
3. Local deployment still needs guarded publication and the owner's incompatible campaign verified in a protected copy. C00 and V01 remain open, including naturally grown town raids and real multi-year reload. No acceptance gate or play-performance measurement changed.
