# The sea: harbours, ships, trade, war, ponds

**In short:** the dock is now the start of a harbour that grows by real parts, and each part does one thing: boats lie deeper, more boats fit, goods move faster, storms do less harm. Cargoes of any size cross in as many ships and voyages as they need. Raiders arrive in real ships from beyond the map. Every people builds, guards, robs and fishes by the same rules.

## What was wrong before

| Seen in the game | Cause | Now |
|---|---|---|
| A bigger port brought nothing | Works only changed a number of places and a title | Parts change draught, places, loading, shelter and storage (`sea/harbour.ts`) |
| Other peoples never had a port or a navy | Port works and warships could only be ordered by the player's menu | One planner for Auto and every people, by work saved against work spent (`sea/planner.ts`, `sea/navy.ts`) |
| Small cargoes not worth the trip | One hold and three carriers to a bargain | Up to 12 holds' worth, several voyages, several ships in convoy (`tradeByWater.ts`) |
| Raiders appeared near the shore in canoes | They were placed 50 m out | Real hulls from the edge of the map, seen when a watcher can see a sail (`sea/raidFleet.ts`, `sea/sight.ts`) |
| No fish farms | Did not exist | `sea/ponds.ts` |

## Economy of scale, without a bonus number

Handling is loads moved for each walk between ship and store: beach 0.7, dock 1, jetty 1.5, with crane 3, with deep quay more. A quay warehouse puts the store at the water. A breakwater, a light and a dredged channel serve every boat, so each load carries less of their cost. A deep quay lets a hull of 200 loads lie alongside with a crew hardly larger than a boat of 12. A deep ship at a shallow landing is emptied through small boats at 0.4 of the pace. Traders choose ship and partner by seconds per load, so trade moves to the better port by itself.

## Site

Depth is measured at 10, 20 and 32 m from the dock (bank, jetty, deep quay). Shelter is how much of the horizon is land within 140 m. River mouths silt up; dredging undoes it. On generated maps the shore is about 1.0 to 1.5 m deep at 10 m and 1.8 to 2.1 m at 32 m.

## Ships

`ships/hulls.ts`: raft, voyaging canoe, war canoe, longship, war galley, round ship, cog, ocean ship, gun ship, steamer, steel freighter. Each needs a craft that works among these people, its goods section by section, and enough water at the quay. Steamers burn coal on every voyage. Drawings are borrowed from the hulls that already exist, made larger.

## War

A ship has an order (`Riverboat.war`): hunt, guard, hold a harbour, go home. A ram runs in, archers and guns keep off, others board. Fire arrows can set a hull alight. A crew with no fighters gives up its cargo and lives. Merchants turn back from a stronger enemy. Crews are armed from the stores and bring the weapons back.

## Pirates

They settle a hidden cove when enough cargo passes within reach, live on what they take, grow or give up. Warships keep them away. They can be fought in their cove, paid for a year, or hired against another people, who may find out.

## Ponds

- A shore pond has a wall of loose stone and fixed wooden grates. Water and young fish pass, grown fish do not. University of Hawaii manual: <https://dlnr.hawaii.gov/ahamoku/files/2022/04/Keala-Graydon-with-James-Hollyer-and-Luisa-Castro-Loko-Ia-A-Manual-on-Hawaiian-Fishpond-Restoration-and-Management-College-of-Tropical-Agriculture-and-Human-Resources-University-of-Hawaii-2007.pdf>
- Storms, broken walls and silt are the usual ends of such ponds (same source).
- Monasteries dammed streams for ponds, and had to drain, clean, mend and restock them. University of Sheffield: <https://cistercians.shef.ac.uk/cistercian_life/environment/water/water3.php>
- The game's numbers (160 fish, 40% left to breed, about two people fed) are chosen for play, not taken from the sources.

## Files

`src/game/sea/`: `harbour` (site, places, handling), `planner` (next part), `shipChoice`, `navy` (build, man, send), `war` (fights), `pirates`, `raidFleet`, `sight`, `ponds`, `cards` (dock card), `index` (clock). Tests: `scripts/sea-*.test.mjs`.

## Not done yet

- Peoples do not yet build ships because they want to land an army; they use the ships they have (`sea/landings.ts`).
- Harbour chain and shore batteries as buildings.
- Harbour parts are plain timber and stone shapes (`scene/harbourParts.ts`) until the 3D revamp.
