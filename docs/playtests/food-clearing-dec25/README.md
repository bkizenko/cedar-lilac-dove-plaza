# C00 · Keep a food gatherer on meals through a shortage

In a controlled shortage the village had one person gathering berries. A farm needed a rock cleared. The automatic site review took the closest person, interrupted the berry trip and put that person on the construction queue. Once queued, the worker was protected from automatic reassignment by the food guard. This also happened to the first food trip after a borrowed spear came back.

On de32b559, automatic recruitment checks the current job while food is short. A gatherer can have returned from defense too recently to appear in the last food review. The recruiter walks down the same candidate list to the next available adult. A site with nobody available waits for another review. A recovered village can recruit the same person again.

## Evidence

[Before the change](before.txt), seven of nine checks failed on 10a0ceb7. The food node changed from forage to stone for the player and a rival. The manual and disabled-alarm checks already passed. The comparison loaded the original sitePreparation.ts with the new tests in a separate process.

[All 116 focused checks passed](checks.txt). The run includes a controlled return with six workers and 180 seconds of provisions. The test equips a real spear from stock and supplies an expired defense alarm. It runs the ordinary alarm response, physical return, work selection, automatic site review and simulation. The same unlocked worker returned the spear, depleted the bush and delivered **36 food** at a store after **54.9 game seconds**. Another adult took the stone assignment while the food worker kept the berry assignment. The check requires a positive delivered amount from that worker, so load size and time can vary.

Two existing field checks also failed on the original revision. The test camp lacked a hut and cooking hearth. The fixture now supplies them and runs the game's camp progression check. With that fixed, an older expectation still conflicted with the December 23 rule. The test now verifies that an old reachable field keeps its seed, that loss of access returns seed and marks the spot to avoid, and that an unbuilt old field does not count as food. The field abandonment rules in the game are unchanged.

[Build and browser checks](build.txt) cover TypeScript, both bundles, the simulation and autosave workers, and a temporary Chrome profile on a separate port. New Game, Village → Work → Expansion, Save and Continue passed at 1280×720. The campaign seed, population and review periods matched after reload. The browser check covers integration. The controlled simulation proves the work handoff.

## Reproduce

Use Node 22.15 at the repository root on de32b559.

```sh
npm run typecheck
export NODE_OPTIONS=--experimental-strip-types
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{food-clearing,site-preparation,site-preparation-crews,site-preparation-runtime,bt13-field-sites,food-guard-starvation,one-auto-food,fam5-safeguards,construction-queue,post-defense-construction,post-defense-production,post-defense-reload,post-defense-towns,post-defense-work,demobilization-full-cache,defense-grow}.test.mjs
```

## Scope and next check

- Player and rival villages use the same rule in shared-route games. Autonomous daughter towns follow their own hunger alarm. Ordinary New Game keeps its current defaults. The rule takes effect with Auto enabled. Manual play, existing queues, locks and active assignments stay intact.
- The measured need is low food and a gatherer already on a food trip. No food, seeds or labor are added. No new art, materials, controls or save fields. Boris should see a returned defender keep picking food while another worker clears a field.
- Source only. The release on 8126 stays on 73021bda pending the existing release checks and owner review.
- The [long campaign](../defense-growth-dec25/README.md) recorded 15 hunger deaths and two prolonged loans. This controlled case establishes one way to interrupt gathering. It does not explain the whole collapse or the long loans. Next, check a fresh Normal game for real deliveries, store access, nearby danger and cargo through an extended return. Continue to require two working towns for C00.
