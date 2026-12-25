# Two first winters at 16×

Both villages reached spring of year two without manual orders after enabling full autonomy. The most immediate issue was a food crisis report that still looked current after the village had recovered. A raid marker also covered the startup hint. [Winter](apocalypse-20.jpg) and [next spring](apocalypse-end.jpg) show the same warning.

| Measure | [Normal samples](normal.csv) | [Apocalypse samples](apocalypse.csv) |
|---|---:|---:|
| Map seed | −1456170963 | 411105602 |
| Living player units, first → peak → last | 5 → 9 → 9 | 5 → 14 → 11 |
| Rival populations, first → last | 6 → 14 and 7 → 9 | 6 → 8 and 7 → 7 |
| Lowest sampled total food stock | 58 | 6 |
| Final food / wood | 168 / 186 | 364 / 28 |
| Final milestone shown | Mesolithic | Neolithic |
| Elapsed simulation / real seconds | 2015.6 / 135.9 | 2060 / 148.3 |
| Effective speed | 14.8× | 13.9× |
| Median sampled engine FPS after startup | 32.5 | 30 |

## What to fix first

1. **Date the food warning and show the current reserve.** [In spring](apocalypse-4.jpg), the crisis report describes 85 raw food waiting to cook. Its last lines and actions sit below the visible scroll area. In autumn the card says 13 units await processing. The same text appears in 13 samples spanning 64 real seconds, into spring of year two. The pointer was parked over the card area, which can hold a report open. This does not establish a bad food calculation. The card needs an event time and a visible distinction between the earlier warning and the present supply. The health of the food supply depends on ready meals, not just the total in the CSV.
2. **Keep the raid count legible.** [One raider and one mobilized](apocalypse-10.jpg) runs into the Menu and Keys hint. Check the measured chip width when the defender count changes and the pin moves to the edge. [In Normal](normal-10.jpg), only the heading of the raid result fits above Journeys. The stack scrolls. [A speed tooltip](normal-20.jpg) covers the war heading while the pointer stays on 16×. The extra Update ready button in Normal came from a different test directory name and release label. It was absent in the second run.
3. **Make later ages easier to find.** The [age strip](normal-age.jpg) ends midway through Atomic at this width until scrolled horizontally. The [future buildings](apocalypse-cards.jpg) have very low contrast on the dark green glass. All 11 cards fit their own widths. Atomic, Information and Solar showed 7, 9 and 5 buildings. These were previews. Neither village reached Bronze during the runs.

## Work and defenses

Normal repelled sea raiders around simulation second 676. Five of nine units were gathering at 827. At 1296 the village entered war with five idle and three holding. By 1369 five of eight were gathering. Apocalypse had one gathering at 634 during raid news and five gathering at 688. Nobody clicked a stand-down button. In winter eight of twelve had hold orders at 1564, falling to two of eleven by 1926. This warrants a longer check of defender release times. Stationary workers and idle children must not be counted as stuck adults.

Neither run showed a wall, gate or palisade in sampled building lists, so enclosure quality remains untested. Both villages completed a town hall and two farms. Apocalypse came close to empty food stores before the fish run. Wood fell to four in winter and recovered to 28. The two rivals ended with 125 and 140 wood. Neither short run establishes long-term progression or famine rates.

## Method and limits

Main 9e7e83a712d0e08e68bea3fd9de26340b4b8599f has the same game source as [the tested local bundle](../scout-reports-dec24/bundle.txt) at 6798aff6. Fresh disposable Chrome profiles, local loopback ports separate from 8126, 1280×720 with software rendering. The two sessions ran sequentially. New game with default map and Classic year, selected difficulty, normal council command and the 16× button. No grants or injected residents. The CSV records every living team at about 4.8 real second intervals plus screenshot time. Team 0 is the player, 1 and 2 are rivals, 3 is raiders. The age index stays zero through prehistoric milestones. Order counts include all living units. Median FPS uses the upper middle sample for even counts. The game's automatic graphics reductions were enabled. These figures do not predict hardware performance. No page or simulation errors were seen in either local run. Cloud separately reported a client initialization failure on this revision. The evidence applies only to the local bundle.

This was an observation pass. Auto work was off initially. No changes to rules for any society, player controls, materials, game defaults, private saves or live release. Next, reproduce the marker overlap with a changing defender count, test report age on hover and run a longer defense study with completed walls.
