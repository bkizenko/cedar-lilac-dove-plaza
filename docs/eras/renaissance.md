# Renaissance: guns made of bread, silver made of people

**BLUF:** The age used to be a few goods with little use. It now has nine working buildings and six linked troubles, the same for the player by hand, the player on Auto and every rival. Powder is taken out of the fields' dung. Silver leans on a mine that ruins its workers. Print splits a people in two. Gunmen want coin twice a year, and somebody has to lend it. Ships bring a fever to peoples who never had it. Coal is dug, and the pit fills with water, which is the door to steam.

Amounts are game units. Anything without a source is marked [UNVERIFIED].

## What was there before (main c5bc5c3a8)

| Thing | Where | Real or a name |
|---|---|---|
| Saltpetre from a bed in a pen | `ladder/nitre.ts` | Real goods, but took straw and bone. The fields lost nothing |
| Powder at a kiln, arquebusiers | `ladder/nitre.ts`, `lateAgeRules.ts` | Real, small lots |
| Paper, ink, bound books | `lateAgeRules.ts`, `ladder/medieval.ts` | Real. One book a time, no print |
| Coke, pig iron, ironworks, bricks | `ladder/industry.ts` | Real |
| Silver by fire from lead | `ladder/silverLead.ts` | Real. No quicksilver |
| Galleon | `methods/defs.ts` | A larger trade hull. Brought no danger |
| Debt, army pay, new teachings, sickness by sea | none | Did not exist |

## The troubles, and the ways out

| Trouble | What it inherits | Ways out, and what each costs |
|---|---|---|
| **Powder or bread.** Saltpetre is leached from the real dung heap (`farmDepth.ts`) that is spread on fields in spring | Stone walls and drilled ranks that only guns answer | Take the dung (a thinner harvest next year). Dig under people's floors (resentment, and each floor only once in years). Buy it. Bird dung, later. Fewer guns |
| **The mill that blows up.** A powder mill makes powder by the barrel. If it burns, what is in store goes with it | The wish for more powder | Keep it apart from homes. Keep little powder. Mix small lots at a kiln |
| **Two poles.** Silver ore gives far more with quicksilver and salt, and no fire. Quicksilver comes from the same vents as sulphur, which powder wants. Whoever roasts it is weaker for life | Forests gone, poor ore left over | Pay dearly. Force turns (people hate it). Stay with fire and lead. Too much coin makes everything dear, soldiers too |
| **Print.** Books by the stack speed every craft. A new teaching travels in them, to neighbours who read as well. A people split in half quarrels most | Slow copying | Forbid it (books burnt, it goes underground). Take it up (neighbours of the old teaching resent it). Let both speak (less strife, steady work) |
| **Armies that cost more than harvests.** Gunmen are paid each half year in coin, else they take food, else they rise | Small feuds become standing armies | Borrow from a real people that has coin (it grows if unpaid, and after three misses nobody lends). Lend, and carry the risk. Send the men home |
| **The fever on the ships.** A crowded people living among its beasts carries a sickness and hardly feels it. Its ships carry it far away | A known world too small | A lazaret (bread and time). No sea trade. Go through it once and be seasoned |
| **Water in the pit.** Coal beside a seam. Every load lets in water | Woods eaten by furnaces | Bail by hand (slow, tiring). A steam pump. Another pit. Buy coal |

**How they tie together.** Guns want powder, powder wants dung, thin harvests want bought grain, grain and soldiers want coin, coin wants silver, silver wants quicksilver and people to ruin, or a loan. Bare woods want coal, and coal wants the water out.

**Who gains, who loses.** Peoples with herds, vents, seams or a warm coast sell to all others. Small far peoples lose most to the fever. Peoples with no vent stay with lead and fire, those with no seam with charcoal, those without paper with copied books. All of it still works.

**Into the next age.** Pits that flood ask for a pump. Cotton grown on warm ground has no great use until a mill wants it.

## What the sources say

- Saltpetre men dug mainly in [stables, dovecotes and cellars](https://reviews.history.ac.uk/print/review/1481), some even in churches. People complained for generations. Imports from India ended the trouble.
- In one village saltpetre took as much as [23% of the nitrogen in the manure](https://link.springer.com/doi/10.1007/s10113-014-0737-2).
- Quicksilver let poorer ore be used [with a great saving in fuel](https://press-files.anu.edu.au/downloads/press/p66561/html/ch07s04.html). The same page calls the forced turns at Huancavelica exceptionally frightful, and says free workers could hold out for higher pay.
- One more printer in a town just before the Reformation went with [about 20% more Protestant content](https://cepr.org/voxeu/columns/media-markets-and-institutional-change-evidence-protestant-reformation).
- A cartel led by Genoese lent to Philip II and could [stop the payments to his army in Flanders](https://www.bde.es/wbe/en/publicaciones/analisis-economico-investigacion/documentos-trabajo/theory-sovereign-debt-and-spain-under-philip-ii.html).
- Dubrovnik kept arrivals apart from 1377, [so that it could go on trading](https://www.npr.org/2021/07/06/1012490871/how-a-medieval-city-dealing-with-the-black-death-invented-quarantine).
- Quicksilver ore near sulphur vents, sickness of herding peoples being new to others, mutinies over pay, powder mill explosions: [UNVERIFIED - general knowledge].

## Where it lives

`src/game/eras/renaissance/`: `table.ts` (buildings, goods, batches), `needs.ts` (what Auto and rivals want), `dung.ts`, `powder.ts`, `silver.ts`, `print.ts`, `debt.ts`, `ocean.ts`, `land.ts`. Shared with other ages: `eras/sickness.ts`, `eras/steam.ts`, `eras/modern.ts` (one optional saved field). Tests: `scripts/powder-renaissance.test.mjs`.

## Not done

- No new great work of this age.
- Ships do not take tall timber of their own yet, so "forests gone to ships" is only the wood a hull already costs.
- Cannon against walls are not part of this lane's work so far. Combat rules belong to claude/team-war.
- Only trade by sea carries the fever. Exploring ships do not.
