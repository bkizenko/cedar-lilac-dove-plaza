# Restore damaged saves without losing healthy bridges

Dec 24, 2026. Base `99f266d99c307a8d57a7b23ca47b193ecd5a769f`. The fixture starts with a generated village and a valid, finished bridge. Strict validation accepts it before two bridge records with missing spans are added.

- [Before](before.log). Both new tests failed. Opening stripped all three bridges. Write-side recovery also reported one group deletion.
- The fix checks whether repair can advance past the damaged record before trying to reset a whole list or remove a building type. Opening leaves the original bytes alone. The detached write snapshot keeps the working bridge, every other building and each faction's stock. Both paths remove the two damaged records. The repaired snapshot passes strict reopen.
- [Final focused output](after.log) passed 2/2. The [wider run](suite.log) passed 48/50, including the real rival construction round trip, protected storage, and native bridge crossing. Both existing corruption checks failed at the same assertions on [unchanged main](base-failures.log), accepting non-finite speed or an invalid resident HP on write repair. No test was changed to accommodate a failing result.
- Typecheck, the development build and bundle smoke passed sequentially on Node 24. Mac Node 22 and browser verification were unavailable.
- The lead handled reproduction and verification. One read-only specialist audited record preservation. No player profile, existing save or Lab was used.

Reproduce the decisive checks.

```sh
npm run test:one -- --test-concurrency=1 --test-name-pattern='healthy bridge' scripts/save-always-opens.test.mjs
```

## Follow-up

1. Verify the incompatible-save hotfix on a protected Mac copy with the original failure. Port 8126 was unreachable from this runner.
2. Reproduce whether the worker should reject a non-finite core simulation field or repair it to a default before committing. The existing invalid-snapshot test covers this contract. Also inspect whether stale ownership fields discarded on read are still serialized by the write path. Verify the exact affected bytes and custody before making a change.
3. Keep V01 open for real multi-year saves, fractional rival offers and their physical cargo. Keep C00 open until the repeated defense scenario succeeds in two naturally grown towns. Claude's war lane and the later grand-strategy integration remain coordinated on issue 4. No new acceptance gate or performance measurement in this batch.
