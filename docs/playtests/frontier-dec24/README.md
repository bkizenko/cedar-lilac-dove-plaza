# Gates and paid crafting during a priority change

Source b2e739b6 and 07f24045. No change to the 8126 pin, release directory, village or Test Lab.

## Gates

The [original failures](baseline.txt) included a closed gate with a living person already in its centre. The old control only checked hostile occupants if the gate was already open. A gate now clears a person whose centre is inside its solid footprint. An attacker pressing against the outside of a closed gate cannot open it. Once open it waits until the whole body clears the opening. The former sight distance, threat memory, visitor rules and explicit modes remain in use.

The controlled gate scenarios cover player and rival gates, a hostile approach, a resident trapped inside, partial overlap as the last occupant leaves, a dead attacker and collision checks. The pre-existing ring scenarios check actual travel, including a runner and closed walls.

## Benches

The original tests also reproduced an ignored wood priority for waiting spear makers and copper trials. A priority change now reads the actual queue before assigning any workers. Workers using benches, job locks, manual work and other commitments remain protected. An eligible hand above the available bench count can suspend the job through the existing work interruption process. A repeat of the same priority does not suspend new work.

A [longer recall check](extra.txt) caught the automatic tool review interrupting a food gatherer to resume weapon work. Automatic reviews now respect matching resource gathering and check for a free bench before restarting paused work. Worn tool repairs retain their existing special treatment. Manual Resume is still available.

Tests include a waiting spear maker who physically returns logs and resumes the same paid spear, and a toolmaker who resumes a paid hoe after JSON reload with unchanged timber and stone. The work examples are controlled villages and make no claim about long campaign balance.

## Results

[69 checks](finaltests.txt) and a [nine-case targeted run](confirm.txt) passed with some overlap. [Type checking](finaltype.txt), [13 production startup checks](finalprod.txt) and [seven local startup checks](local.txt) passed. In [isolated Chrome at 1280×720](finalchrome.txt), a generated village saved and resumed with the same five residents. In a separate in-memory scenario the gate opened while occupied and closed when clear. Three workers kept their benches, one suspended the order, and the 92 logs and 96 stone remaining after payment did not change on reassignment. The initial browser scenario had no player residents at the first simulation step. The final scenario includes both populations and checks the clock advances. These checks used game commands directly for the controlled scenario, without a HUD layout review.

## Reproduction

Use Node 22.15 and the game loader from the project root.

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{frontier-defense,gate-pottery-release,gate-routing,gate-geometry,material-study,practical-helpers,haulage-projects,weapons-craft,material-cargo-priority,gate-integration,focus-modes,transport-retry}.test.mjs
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 --test-name-pattern='paused crafting and recalled|waiting maker|priority change releases|queued copper|gates stand open|timber focus reaches|Resume on a paused weapon|crafting focus|war focus|attacker against' scripts/{ways-in,priority-defense,frontier-defense,material-study,player-directed-work,focus-modes}.test.mjs
```

## Design review

Every society uses the same gate rule. The player's existing labor priority controls affect their own workers. Rival priorities remain autonomous. Both changes apply by default. The measured conditions are physical occupancy, more crafters than benches and an explicit change of work priority. No new art, controls, saved fields or materials. Players see the gate stay open for an occupant and waiting hands become available for gathering. Owner review remains pending.
