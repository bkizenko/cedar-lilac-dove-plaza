# Dec 24 · Shared routes and active wall construction

**Source only. V04 remains open.** On b0f8338, one person retrying the same destination could trigger an entire shared route calculation. The [original algorithm with a counter](baseline.log) built 13 fields during the single destination test. Three of those fields each served demand from just one person at creation. The unchanged test allows 12.

The game now counts distinct unit IDs within each game, walking grid, destination and navigation revision. It releases the list once eight people qualify. Repeated attempts still use existing individual routes or A* until then. Anonymous low-level requests retain the old counting rule. Field limits, fallback rules and path budgets did not change.

| 120 residents on native terrain | Shared fields | Arrived with sharing | Arrived using A* |
| --- | ---: | ---: | ---: |
| One destination before | 13 | 75 | 76 |
| One destination after | 10 | 75 | 76 |
| Three destinations after | 30 | 61 | 60 |

The old assertion stopped the run before three destinations. The [candidate](candidate.log) passed both cases, including the existing arrival and timing checks. The [navigation run](tests.log) passed 29 tests, including repeated requests, zero ID, revision and owner isolation and eviction. See [town walls](walls.log) and [typecheck, isolated build, bundle smoke and focused lint](build.log). The build still warns about chunk size and imports.

## 265 residents at 16× speed

- [Four fresh processes](bench.log) used the same generated three-hall village, seed 1729, 35 warm-up steps then 205 measured steps of 1/30 second. Only the flow field implementation was swapped. The original took 9.790 and 11.691 seconds, the candidate 10.155 and 10.919 seconds. All four built 36 fields and finished with 264 people, identical food, time, random state and byte-identical 1,641,761-byte saves. All passed write validation and reload. **No clear speed gain** in this village. The [separate CPU sample](original.log) is diagnostic only.
- [Active construction](wall.log) used a different fixture from the wall tests. A threatened 265-person town with Auto work on completed three gates and started one more section of a 58-cell ring. In 35 warm-up and 240 sampled steps the walking grid changed 25 times. A strict save and reload retained the population, clock and ring length. This short profile covers construction in progress.
- During that sample, site preparation review accounted for **26.8%** of CPU samples, including 24.1% in crew assignment. Ordinary work assignment accounted for 19.4% and steering 7.7%. These are inclusive shares. Next, avoid repeated crew and gatherer scans during a single review, preserving worker choices, reservations and cargo. Compare snapshots and completed walls before measuring rendered FPS again. No new browser measurement or 30 FPS / 16× acceptance claim here.

## Design and release

All societies use the same route selection in plain New. Old saves without shared routes keep their original search. There are no new goals, resources, visuals, controls, transactions or save fields. Auto work still starts off. Boris should see groups continue to travel together while a lone traveller can retry without starting a shared map search. No layout changes or new owner review. The live game stayed on a1d3ad3. Tests did not use the owner's village, saves or Lab. No acceptance count change.

## Reproduce

Use Node 22.15.0 on this revision in a clean checkout with dependencies installed. Start with empty scratch directories. Generate the [three-hall fixture](../fast265-dec24/README.md) separately on 4ba002d using its fixture instructions and copy its generated active.json into .play/nav265/ here. The original input SHA-256 was 0c0cddc1c4a4495a478cae50d393f5b474faa42014e9f34656efd0465cbd1a67. No campaign is checked in.

```sh
mkdir -p .play/flowtrace .play/nav265
for f in docs/playtests/flow-demand-dec24/*.mjs.txt; do
  cp "$f" ".play/flowtrace/$(basename "$f" .txt)"
done
git show b0f8338:src/game/flowFields.ts > .play/flowtrace/base.ts
python3 - <<'PY'
from pathlib import Path
p = Path('.play/flowtrace/base.ts')
s = p.read_text().replace(' if(start===goal)return [];', ''' if(start===goal)return [];
 if(globalThis.revision!==revision){globalThis.revision=revision;globalThis.calls=new Map();}
 const ids=globalThis.calls.get(goal)??new Set();
 ids.add(arguments[7]);globalThis.calls.set(goal,ids);''', 1)
s = s.replace('  const t=performance.now();field=', """  console.log('field',revision,goal,'distinct people',ids.size);
  const t=performance.now();field=""", 1)
p.with_name('scoped.ts').write_text(s)
PY
# Expected failure with the old counter
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/flowtrace/scoped.mjs --test --test-name-pattern='native terrain, 120 residents' scripts/flow-fields.test.mjs
# Candidate and tests
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-name-pattern='native terrain, 120 residents' scripts/flow-fields.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/flow-field-demand.test.mjs scripts/flow-field-memo.test.mjs scripts/flow-field-resume.test.mjs scripts/flow-fields-new-game.test.mjs scripts/flow-fields.test.mjs scripts/flow-options-native.test.mjs scripts/navigation-scratch.test.mjs scripts/simulation-route-abstraction.test.mjs scripts/tight-space-routing.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/town-walls.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=flowtrace HW_LOCAL_STATIC=.play/flowtrace/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/flowtrace/static/local-play.html .play/flowtrace/static/index.html && node scripts/bundle-smoke.mjs .play/flowtrace && ./node_modules/.bin/eslint src/game/flowFields.ts scripts/flow-field-demand.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/flowtrace/wallprofile.mjs
# Three-hall fixture required below
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/flowtrace/frozen.mjs .play/flowtrace/profile.mjs original
set -e
for arm in before1 after1 after2 before2; do
 if [[ "$arm" == before* ]]; then
  node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/flowtrace/frozen.mjs .play/flowtrace/bench.mjs "$arm"
 else
  node --experimental-strip-types --import ./scripts/game-loader.mjs .play/flowtrace/bench.mjs "$arm"
 fi
done
cmp .play/flowtrace/before1.json .play/flowtrace/after1.json
```
