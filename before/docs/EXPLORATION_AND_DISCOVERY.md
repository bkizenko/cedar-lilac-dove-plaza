# Exploration and discovery

## First playable question

The scout is charting the next ridge. Do I pull a worker off reserve to fetch grain for a trial, search an old cache for an unknown return, or keep everyone close to home? It costs travel and a pair of hands to act. A sighting alone pays nothing.

Existing systems already trace the frontier, pack provisions, forage, journal party camps and reveal foreign sites. Standing stones already have a persistent seeded reward, taken only within reach and carried home. A weakness of the old discovery log was that a once-per-era list of firsts did not help the player act on a particular location. A solo explorer could pass a cache just outside looting distance without anyone remembering where it was.

## Implemented in this batch

- `src/game/discovery.ts` calls `recordExplorationFind` on its existing simulation-second clock. This is active in ordinary play. No UI timers advance simulation.
- `src/game/explorationFinds.ts` records an actual witness, fixed position and original site identifier. Only a living explorer with sight or an outward party within its reveal radius can file a note. Discovered ground alone is insufficient. Standing stones, wild seed plants, metal seams and fish are leads. No free metal, recipes, food, tech, map reveal or legacy points. The observer journal belongs to the player. AI economics and gathering rules remain unchanged.
- A steady trickle of duplicate sightings would drown out the first meaningful one. Suppress nearby similar finds, cap history at 48, allow at most one entry per 15 simulation seconds. These are initial tuning choices. Identifiers include the world seed and actual node or stone index. A party also writes its own short journal entry.
- `visit-find` on the ordinary dispatch path rechecks the site, stock, slots, route, iron requirements, worker availability and selected people. Eligibility is deliberately strict. An order uses exactly one free adult. It preserves prior selection and issues normal movement or gathering, with normal inventory and work rules. No blind substitution if a specific selected worker is carrying goods, locked or otherwise committed. A failed order leaves the note available for another attempt.
- The optional notes array is serialized with the world. Old saves need no migration. A note describes an earlier sighting, not a live feed of hidden stocks. An order can fail because another group has used the site. Replay checks live in `scripts/exploration-finds.test.mjs`. Run with Node 22, `node --experimental-strip-types --import ./scripts/game-loader.mjs --test scripts/exploration-finds.test.mjs`.

## Playtest gate

1. At 1280×720, send an explorer past a crop and a standing stone. Find the named observer, bearing or camera jump and follow-up in the existing journey surface. Verify no overlap or duplicate sound. Confirm that someone new to the game knows what to try without opening the console.
2. Send one villager to gather. Observe departure, harvest, return and a real sample receipt. Only after enough samples have arrived should a paid cultivation trial become available.
3. Send another to the stones. Save before arrival, reload, compare the item and amount, recall en route and attempt a second search. One cache must never pay twice. Recheck with worker authority and fog active.
4. Measure attempts, elapsed gameplay until the first useful lead, refusals, idle claimants, completed deliveries and whether the route changed a player's immediate plan. A notice that nobody acts on needs a better opportunity or a better explanation.
5. Profile large worlds with multiple scouts before expanding the catalog. The current implementation searches active resource arrays once per eligible review and only when scouts are out. Consider indexed nearby queries if this costs measurable frame time.

## Next decisions, still design

- Track map provenance and recency. Let scouts choose whether to push farther, escort a specialist or return. Add a per-witness record of what is known only in the field. A long-range survey may return a dated report instead of changing the capital's knowledge immediately.
- Let traders exchange approximate leads. Draw a parchment search area from observed information. Keep exact claims, stock and occupants hidden until verified. Send a caravan through ordinary navigation. A blocked ford, previously stripped mine or vanished herd must matter.
- Add practical distinctions between local guides, herbalists, sailors and prospectors. Geological hints should reduce uncertainty about an already seeded deposit. Only worked, assayed ore supports a production plan. Use the same incentives for competitors.
- Give lost expeditions a last known position, remaining food estimate and rescue window. Recover named people, goods or a surviving chart physically. Never spawn a party's possessions back home.
- Tie first finds to material culture. A foreign vessel can suggest a technique. A craftsperson must still test local clay and fuel. Name exceptional objects after their makers and preserve custody through gifts, conquest and inheritance.
