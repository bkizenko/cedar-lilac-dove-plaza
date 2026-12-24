# December 24 · Water collection after an alarm

Tested against 47d626ae41bbf97c7a211498448fa572b43f8e42. Source only. The Mac play service on 8126 remains on release 2026-12-24T11-55-08-167Z. No owner session, village, saved game or Lab data used.

## Why the job stopped

A temporary defender returned a borrowed spear. The same cleanup that handles replacement orders paused the worker's trip. A paused trip could still reserve the person, but the water routine correctly respected the pause. With manual work the person stood waiting for a new order.

The [seed 42 test](../../../scripts/water-work-resume.test.mjs) starts a real water job, fills for one second, positions the worker at the supply drop, raises an alarm and expires it. It saves during weapon return and reloads through the strict reader. [Before](before.log), the spear was back in stock but the worker still had one second of progress and zero litres after 300 seconds of work updates. [After](water.log), the worker returns that spear and finishes the same trip, including the walk back to the bank and a single delivery. Other checks cover a prior pause, a full vessel and a new gathering order.

## Scope and design

Every society uses the same automatic return path in ordinary play. Auto still starts off. The only change is that an automatic defense return leaves water work in its previous state. A player should see a carrier return the weapon and finish the interrupted water trip without a click. Existing pauses stay paused, including in old saves where the reason for a pause is unknown. Cargo, movement, water demand, balance and save rules are unchanged. No new resource, appearance or control. The [1280 × 720 view](recovered.jpg) shows the existing HUD with no new overlap.

## Generated year 8 check

The [prior browser run](../hunger2030-dec24/browser.log) showed 2807 and 3098 with a collection record while returning or gathering. It did not capture whether they were paused. [Three baseline replays](fast.log) using [this probe](probe.mjs.txt) with draw offsets 0, 1 and 2 did not reproduce the overlap. Each passed strict validation and reload after 360 simulated seconds. The controlled alarm proves the defect independently. We cannot attribute those exact two cases to it.

In a fresh isolated Chrome session the [same generated 2030 checkpoint](../hunger2030-dec24/README.md) ran at 16×. At 5025.68 seconds all nine tracked workers had cleared their trips. Eight worked in fields and one cooked fish. Population was 50. [Log](browser.log) and [runner](browser.mjs.txt) record order, phase, litres, pause, emergency, demobilization and reason. No page or simulation errors. Random outcomes vary.

The seven reported hunger collapses are still open. Next, replay 2007 from before the first sustained deficit and compare available food, crop work, deliveries and reservations. Use the original study checkpoints if available. Keep generated runs separate.

## Checks

[Regression suite](tests.log) passed all 75 tests. [Typecheck and targeted lint](type.log) passed with 22 existing unused-variable warnings in sim.ts. [Production build and smoke test](build.log) loaded all six chunks. No release switch.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{water-work-resume,survival-needs,water-workboard,short-stream-water,finite-camp,water-bank-obstruction,food3,local-water-physics,cisterns,food-guard-starvation,water-commands,water-vessel-identity,post-defense-reload,demobilization-full-cache}.test.mjs
npm run typecheck && ./node_modules/.bin/eslint src/game/sim.ts scripts/water-work-resume.test.mjs
test ! -e .play/waterorders24/static && HW_LOCAL_RELEASE=waterorders24 HW_LOCAL_STATIC=.play/waterorders24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/waterorders24/static/local-play.html .play/waterorders24/static/index.html && node scripts/bundle-smoke.mjs .play/waterorders24
```
