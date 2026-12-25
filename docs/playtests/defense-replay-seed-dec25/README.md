# Reproducible defense checkpoints · December 25

The [original cooking replay](../defense-cargo-dec25/README.md) still needs its exact two-town fixture. That snapshot is on the Mac at `.play/return25/continued.json`. The cloud could read the [recorded run](../defense-handoff-dec25/README.md) and its source commits, but could not read that file. Running the original `adf57102` seed on Node 22.15.0 diverged before either replay could start. At game second 1,028 it had 10 residents instead of 9. At second 1,336 it had 11 residents in hall 3420 instead of 19 in hall 3442. The reconstruction was stopped at a 1,745-second sample. It produced no substitute checkpoint.

`defense-grow.mjs` used to create the game before seeding randomness. That made the first calamity timer depend on an unrecorded draw. The new regression runs the same seed and cutoff twice with different ambient randomness. It also checks that a write to an existing checkpoint fails and leaves its bytes intact. On `ba940aac`, the saved timers were 187.7333 and 283.7333 seconds. The seeded constructor now gives both runs the same saved timer, random cursor and checkpoint bytes. Partial and qualifying checkpoints log the exact game clock, Node version and SHA-256 of the bytes written. The snapshot format and qualification checks are unchanged.

The focused Node 22.15.0 run passed all 35 tests. In the existing controlled two-town scenes, all 12 spears returned after each wave and both halls received fresh food with Auto on and off. These scenes are separate from the original cooking replay.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{defense-grow,defense-work-trace,defense-cargo,post-defense-towns,fauna}.test.mjs
```

```text
not ok 1 - the same seed and game clock reproduce checkpoint bytes independent of ambient randomness
    + 187.73333333333335
    - 283.7333333333331
```

```text
ok 7 - the same seed and game clock reproduce checkpoint bytes independent of ambient randomness
ok 34 - two Iron Age towns resume food deliveries after successive raids with Auto off
ok 35 - two Iron Age towns resume food deliveries after successive raids with Auto on
1..35
# tests 35
# suites 0
# pass 35
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 113683.543954
```

Next, recover the original **disposable** Mac fixture and run `defense-two-town.mjs --follow-work --cargo --during-meal` against `e3bb2cd` and the current candidate with identical input bytes. Keep the 120-second windows, all-cause casualty check and original batch receipts. If the fixture remains inaccessible, the independent priority is a wounded automatic hunter with no connected retreat. Check whether it still defends itself and retains the finite weapon and any cargo across strict Continue, then confirm an explicit escort order still takes precedence. C00 and the frozen 37/98 count remain open. This change affects the witness only. Mac release and browser were unavailable to this run.
