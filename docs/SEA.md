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

Handling is loads moved for each walk between ship and store: beach 0.7, dock 1, jetty 1.5, with crane 3, with deep quay more. A quay warehouse puts the store at the water. A breakwater, a light and a dredged channel serve every boat, so each load carries less of their cost. A deep quay lets a hull of 200 loads lie alongside with a crew hardly larger than a boat of 12. A deep ship at a shallow landing is emptied through small boats at 0.4 of the pace. Every bargain is reckoned on foot and by ship, in as many voyages as pay (`commerce/worth.ts`). A people builds a better ship when the best cargo it would find to carry repays the work within two years (`shipPromise`). Traders choose ship and partner by seconds per load, so trade moves to the better port by itself.

## Site

Depth is measured at 10, 20 and 32 m from the dock (bank, jetty, deep quay). Shelter is how much of the horizon is land within 140 m. River mouths silt up; dredging undoes it. On generated maps the shore is about 1.0 to 1.5 m deep at 10 m and 1.8 to 2.1 m at 32 m.

## Ships

`ships/hulls.ts`: raft, voyaging canoe, war canoe, longship, war galley, round ship, cog, ocean ship, gun ship, steamer, steel freighter. Each needs a craft that works among these people, its goods section by section, and enough water at the quay. Steamers burn coal on every voyage. Drawings are borrowed from the hulls that already exist, made larger.

## War

A ship has an order (`Riverboat.war`): hunt, guard, hold a place, land an army, go home. She carries it out as she is built, and every people uses the same rules. With an enemy about her a ship keeps about half her pace, because she is turning, backing and holding.

| Age | Ship | How she fights | Where it comes from |
|---|---|---|---|
| Bronze | War canoe | Spears and arrows, then hand to hand | [UNVERIFIED] No source read |
| Iron | Longship | Closes and boards from beach or open water | Svolder: ships tied together in a line; a ship with iron on her stems broke the line apart (saga of Olaf, told by the University of Chicago: <https://penelope.uchicago.edu/~grout/encyclopaedia_romana/britannia/anglo-saxon/maldon/longserpent.html>) |
| Classical | War galley | Goes round to the enemy's side, then runs in. Bow to bow is weak and hurts both. Running close alongside breaks the other's oars | Thucydides 7.36: Syracuse built short stout prows to win bow to bow in a narrow harbour (<https://fgh.perseids.org/read/greekLit/tlg0003/tlg001/1st1K-eng1/7.36.1-7.36.6>). Diodorus 20.51: oars swept off, crews left unable to flee |
| Classical | Boarding galley | Drops a spiked bridge and holds the other ship fast | Polybius 1.22 to 23: a gangway about 11 m by 1.2 m, two men abreast, "like a fight on land" (<https://www.livius.org/articles/concept/corvus/>) |
| Classical, with throwing engines | Catapult galley | Bolts for the men, stones for the hull, from beyond bowshot; grapnels from an engine | Diodorus 20.49 and 51 (<https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diodorus_Siculus/20C*.html>). Appian on Agrippa's thrown grapnel (<https://cts.perseids.org/read/greekLit/tlg0551/tlg017/perseus-eng2/5.12.113-5.12.122>) |
| Medieval | Fighting cog | Archers on high castles; no oars, so she needs the wind | [UNVERIFIED] No source read |
| Renaissance | Gun ship | Broadside from the ship's side, never over the bow; uses gunpowder | Mary Rose: 91 guns, and still 172 longbows, pikes and bills against boarders (<https://maryrose.org/discover/collections/the-weaponry-of-the-mary-rose>) |

- **Oars and sails.** Oars go in any wind; a sail draws well with the wind behind or beside her and hardly at all against it (`windDrive` in `boats.ts`). Measured on the rebuilt trireme Olympias: about 6 knots for hours under oar, just under 9 in a sprint, 10.8 touched under sail in a gust (<https://eodg.atm.ox.ac.uk/user/dudhia/rowing/trireme/poster.pdf>). Wind and crowding beat a whole fleet at Patrae (Thucydides 2.84: <https://fgh.perseids.org/read/greekLit/tlg0003/tlg001/1st1K-eng1/2.84.1-2.84.5>).
- **Prizes.** A ship whose crew is dead or has given up is manned and sailed home. After Salamis in 306 BC Demetrius had 40 warships taken with their crews, and towed in about 80 more that were full of water (Diodorus 20.52). A crew hopelessly outnumbered gives up after the first blows; raiders never do.
- **By hand.** Click a ship, or draw a box round ships; right-click where they go or whom they attack. Several keep a line. Right-click on land puts soldiers ashore. Attack and Fall back work as on land. With people picked, right-click on a ship sends them aboard.
- The game's numbers (damage, reach, seconds) are chosen for play, not taken from the sources.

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
- Ships tied together in a line, and ships in a tight crowd running foul of each other, are in the sources but not in the game.
- Harbour parts are plain timber and stone shapes (`scene/harbourParts.ts`) until the 3D revamp.
