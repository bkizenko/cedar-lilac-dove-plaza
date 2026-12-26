# The Solar Age

**BLUF:** This age did not exist in the game. Daylight now carries the current, if you give it land, chips and batteries. Then the limit is the world itself: a ship takes real people and real loads off the map, and where they land it is the first day again, with air, water and nitrogen as what is scarce. Help comes too late, so they decide for themselves, and on the day their last loop closes they are free. A town of yours there can be visited: it has its own map, and the old world stands still while you are away. Rival towns there have no map; they live by numbers under the same rules.

## Troubles the age inherits

Heat, worn land, tired seams, one world for everyone, and machines without a purpose.

## Answers, and what each one breaks

| Answer | What it gives | What it costs or breaks |
|---|---|---|
| Solar field | Current with nothing to burn | None at night, little under cloud; open ground that could grow bread; panels need glass and chips |
| Battery house | The day kept for the night | Lead, wire |
| Closed garden | People learn how a sealed place fails, before it is their only air | A nitrogen tank each time |
| Long clock (great work) | People trust a house that thinks far ahead | The dearest thing in the game to build |
| Colony ship | A town on the Moon or Mars | 4 rockets, 8 chips, 16 steel, 4 panels, 8 people, food and tanks |
| Supplies | They live through a bad stretch | A rocket each; to Mars most of half a year |
| Asking metal of them | Silver and uranium come home | Their goodwill |

**Without a spaceport:** a people can stay, live from daylight and mended soil, and trade with those who left.

## Worlds of each game

Each game makes its own solar system from its seed (`src/game/eras/solar/system.ts`). The kinds below lean on known worlds, not on their names. Trips are the least-fuel half orbit between two circles: half of ((1 + a) / 2)^1.5 years, with a the distance from the Sun next to home. [Europa and Enceladus hide oceans under ice, and Titan has a thick air with rain and lakes of methane](https://science.nasa.gov/?p=200402). Amounts of air, water and nitrogen per panel are game units. That gas giants form far from the Sun because ices freeze there: [UNVERIFIED - general knowledge].

## Moon and Mars (the worlds the rules began with)

| | Moon | Mars |
|---|---|---|
| Air | Baked from rock, slowly | Oxygen from the carbon dioxide that is [about 95% of the air](https://pmc.ncbi.nlm.nih.gov/articles/PMC9432831) |
| Nitrogen | None: every tank comes from home [UNVERIFIED - general knowledge] | A thin trace [UNVERIFIED - general knowledge] |
| Water | Ice in dark craters [UNVERIFIED - general knowledge] | Ice under the ground [UNVERIFIED - general knowledge] |
| A word home | Seconds | [Up to 20 minutes one way](https://www.nasa.gov/hrp/hazard-distance-from-earth/); shortened to fit play |

## Situations that really happened

| It happened | In play |
|---|---|
| MOXIE made [6 to 8 grams of oxygen an hour on Mars](https://pmc.ncbi.nlm.nih.gov/articles/PMC9432831); a crew would need a plant hundreds of times larger | Air from panels and spare parts, never for nothing |
| In Biosphere 2 oxygen [fell from 21% to about 14% in 16 months](https://www.earthmagazine.org/article/benchmarks-september-26-1991-crew-sealed-inside-biosphere-2/): rich soil breathed it, bare concrete locked it away, and it had to be pumped in. The crew grew about 80% of their food | Loops start leaky and close by living in them. What was learned at home in the closed garden counts |
| The space station gets back [98% of its water](https://www.nasa.gov/mission_pages/station/research/news/water_recovery_milestone/) | A loop counts as closed at 96% |
| Colonies that could feed and arm themselves left their founders [UNVERIFIED - general knowledge] | At closed loops they ask to go. Say yes and they stay kin; say no and they go anyway |

## How it goes on

The wheel does not stop. Each new town starts near the beginning, with its own shortages, and may one day send ships of its own.

Amounts are game units.

## Troubles of each world

**BLUF:** every kind of world tries its people in its own way (`src/game/eras/solar/trials.ts`). Each trouble grows slowly, is told before it hurts, and has a way out that costs goods. Under Auto the people see to it themselves. A town left alone lives on all 13 kinds (measured: 12 people land, 17 to 21 live there 40 minutes of play later).

| Trouble | Where | In play | Way out |
|---|---|---|---|
| Radiation | Moons near a giant, airless worlds | A dose for each person outside; the sick lose health; those with too much rest indoors | Bury the homes under rock |
| Storms on the Sun | Worlds without thick air | Told 45 seconds ahead | Call everyone inside |
| Weak daylight | Far from the Sun | Panels give by the square of the distance | The ship's small reactor, then more fuel |
| Long night | The first moon | A day five times as long | Batteries, reactor |
| Dust | Red desert, salt world, grey moon | Panels dim, faster in a storm | Sweep the panels, again and again |
| Poison in the soil | Red desert, salt world | Half of the food is lost | Wash the soil |
| Heat | World close to the Sun | Work outside by day hurts | Shade |
| Cold | Far moons | Homes need spare current | Line the homes |
| Quakes | Moons that are pulled about | Something breaks now and then | Houses on legs |
| Acid | World under hot clouds | Spare parts go three times as fast | Coat the metal |
| Weight, or too little | Giants; small worlds | Hearts, or bones, wear out | Rails and lifts; a spinning sleeping hall |

What it rests on:

- NASA lists dust, surviving the night and heat control among the main problems of a house on the Moon ([NASA, 2024](https://ntrs.nasa.gov/api/citations/20240000265/downloads/PDF%20for%20NTRS_V2.pdf)).
- NASA chose nuclear fission as the first source of power for people on Mars ([NASA, 2024](https://www.nasa.gov/wp-content/uploads/2024/12/2024-architecture-executive-overview.pdf)).
- On Europa a person outside would take a deadly dose within hours ([ESA](https://www.esa.int/sv/articles/jupiter-s-radiation-belts-and-how-to-survive-them)).
- The space station now wins back about 98% of its water, close to what a long journey needs ([NASA](https://www.nasa.gov/missions/station/iss-research/nasa-achieves-water-recovery-milestone-on-international-space-station)).
- Perchlorate salts in Mars soil are poison to people and bad for plants ([Crop Science Society of America, 2022](https://www.sciencesocieties.org/publications/csa-news/2022/february/what-will-it-take-to-grow-food-on-mars)).
- Quakes, acid, weight and bones: [UNVERIFIED - general knowledge; to be sourced].
- Times and amounts are game units, shortened to fit play.

## Going to look

**BLUF:** every world has three or four places worth a walk (`finds.ts`). The town hall says how far and which way the nearest is. The ruler can send somebody or go in person; under Auto somebody goes now and then. On worlds of cloud a probe falls instead.

| Find | What it gives |
|---|---|
| Old, clean ice | The ice works give a third more water each time |
| A lava tunnel | Homes safe from rays, heat and cold |
| Iron from the sky | 70 iron and 4 parts |
| Trapped gas | Nitrogen for the soil |
| Patterns in old mud | The gardeners lose less |
| Warm ground | Homes safe from the cold |
| Ore that gives off heat | Two fuel rods |

Lava tubes as shelter, ice in dark craters, iron from the sky and warm vents under ice are known or proposed for real worlds [UNVERIFIED - general knowledge; to be sourced].

## Ships from the old world

A town on another world may send for goods. The old world pays: a rocket, 4 motor fuel and the load leave its stores, as counted on the day its people left. The first ship follows the settlers. One flies at a time, and the way takes 300 to 1200 seconds by distance. The load has parts, nitrogen, chips and food; stone and iron for worlds of cloud; iron where the ground has none; fuel rods where the Sun is far.

Where the air holds carbon, the air works can also make plates from it, so a town in the clouds can build without ships.

## Towns kept by numbers

Rivals' towns, and the player's while nobody is there, meet the same troubles (`TOLL` in `colony.ts`). They spend spare parts on them, one at a time, never the last eight. What was overcome on the ground stays overcome in the numbers, and the other way round.
