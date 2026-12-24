# Keep the last valid checkpoint when autosave detects core corruption

Dec 24, 2026. Base `9f4244d25e0e63cd1521e3cea812318a001ba74f`.

The save worker could return ready-to-commit bytes after substituting the default for invalid simulation speed or removing a resident whose health could not be read. The two existing tests and a new worker-to-storage regression all failed on the [base](before.log). All slots in the new test are in memory and contain generated villages.

Generic write recovery now respects the existing protected-field policy. It can mend an optional record and drop a single bridge missing the span it needs to function. A rejected live snapshot cannot pass the generic write check by deleting a resident, dropping another type of building, or resetting a required root. The existing recovery path for opening a stored village is unchanged.

The new regression sends invalid resident health through the actual save worker. It checks that there are no bytes to commit and all three durable slots match their originals. It then commits a valid retry after removing an invalid optional home assignment, checks every resident ID, and verifies exact backup and protected bytes.

## Results

[Raw focused output](tests.log) passed all 65 worker, storage, read-recovery, bridge and optional voyage tests. Both previously failing core-corruption tests pass without modification. Typecheck, touched-file lint, the Node 24 development build and smoke evaluation of 13 bundles passed. The lead reproduced and verified the fix. A read-only specialist audited the writer boundary and identified the separate synchronous fallback.

## Next verification

1. The synchronous save fallback still uses a separate writer. Reproduce worker startup failure with a corrupt live snapshot and in-memory durable slots before applying the same protection to that path.
2. Verify whether stale construction and procurement fields ignored by validation still appear in reopened autosave bytes after a faction change. Check that valid assignments and equipment remain intact.
3. Verify local publication against a protected copy of the owner's incompatible save. Mac port 8126 is unreachable from this runner. Real multi-year saves and naturally grown two-town defense trials remain open. No acceptance gate or performance measurement changed.
