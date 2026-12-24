# Five-seed Year 100 pilot — December 23
Baseline: c07a446eef357613b5a430d446462b819005508a, Node 24.24.0, isolated Linux CPU. Ordinary New game with core default options, Normal, Rapid (600s/year), 512x, in-game Full Auto command, no grants, forced births, forced war or god mode. One sequential run with 38 wall seconds per seed; **all five stopped on the deliberate wall limit, not extinction or Year 100**. Year 35 decline cannot be assessed. No player save or browser was opened.

| Seed | Start people | End Year 1 people | Last observed people | Simulation seconds | Wall seconds |
|---|---:|---:|---:|---:|---:|
|5|5|7|10|955.73|38.44|
|42|5|7|7|1024.00|38.13|
|777|5|4|8|1143.47|38.27|
|123456|5|7|16|1198.15|38.18|
|34567|5|7|8|1109.33|38.48|

All 10 start/annual save validation attempts succeeded, with no recorded simulation errors. These native simulation measurements are **not rendered FPS**. Real throughput varied roughly 25–31 simulated seconds per wall second despite choosing 512x; later population may be slower. Raw CSV and event records are here. Each annual row was sampled on the first full 512x frame after the year boundary (actual seconds included), terminal sample is a partial next year. First observed native player deaths include combat, wildlife, starvation or other as listed in run.json; rival noncombat cause columns are explicitly inferred, not recorded facts. A team departure/transfer is not a death. The pilot recorded completed land needs-trade receipts where observable, not all other exchange systems; war counts and invasion counters are scope-limited.

The enhanced published witness adds raid-wave counts, minute-level health timeline, checked round-trip checkpoints including a last healthy checkpoint and an optional resume path. The pilot predates those enhancements, so its CSV intentionally has the earlier header. Complete the full uninterrupted 5-seed protocol (or clearly label resumed runs), replay any actual collapse from the last healthy checkpoint, record exact causes and compare Year 35. Never infer acceptance from this partial run.

Run sequentially, on a machine where it will not compete with the owner's live campaign/build:
```sh
node --import ./scripts/game-loader.mjs scripts/year100-witness.mjs --out=/tmp/hw-year100-full
```
For bounded runs add `--wall-seconds=300`; continue a **new** segment using `--resume-from=/tmp/hw-year100-full` and a fresh output directory. This is a genuine reload continuation, not bit-identical uninterrupted replay. Synthetic checkpoints remain outside Git, never copied over actual campaign or Lab saves.
