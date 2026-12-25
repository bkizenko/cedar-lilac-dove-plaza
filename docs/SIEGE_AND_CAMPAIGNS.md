# Wars and sieges

BLUF: a war is a campaign with an aim. A ruler who cannot march does not declare. The host moves and fights as one body, makes or brings what it needs for the wall before it, and goes home when the aim is reached or the price is too high. The same code runs for every rival and for the player's own council.

## Why wars came to nothing (measured 24 December)

Read from the saves inside four studies of the merged branch (2019, 2041, 2048, 2103; 85 world runs with a save): 171 campaigns, 61 hosts marched, 26 arrived, 33 "beaten back", 6 won.

- **No one led the host.** Each fighter walked alone to the hall. Columns were 200 m long, some went back to gathering, and the first few judged the odds for all and sent everyone home. One host of 51 turned round after 108 seconds against a town with nobody under arms.
- **One lost scout ended the plan** (42 of 171).
- **Uneven reckoning.** A farmer counted .9 at home and .3 on the march, so equals never attacked (24 plans ended there).
- **War without marching.** Slow "conquest pressure" declared war on paper. So did any scuffle.
- **Tribute was never asked for.** A host sent for tribute was told to loot.

## How a campaign runs

`rivalInvasion.ts` holds the campaign, `campaign/aims.ts` the aim, `campaign/host.ts` the march, `siege/means.ts` the engines.

1. Aim: land, rule, tribute, plunder, people, revenge.
2. A scout looks and comes home; up to three are sent.
3. A threat comes first where it may be enough: tribute from a weaker, less proud rival is paid without war; the player gets the known demand.
4. Stone walls: engines are made at home first (`trainFor`). War is declared when the host leaves.
5. The host gathers 34 m outside its town, marches in stages of 46 m with the head waiting, halts out of bowshot and looks again. If the town is much stronger than told, it goes home.
6. It storms, or makes means on the spot, or shuts the town in.
7. The defender goes out when 1.3 times stronger, else stays behind the walls (`meetHost`). The player's own people wait for the player unless the council rules.
8. Nobody makes peace by magic. Envoys do (below).

## How a general decides (`campaign/tactics.ts`)

At the halt he prices five ways in seconds and lives, and takes the cheapest: storm, feint, lure, night, ring. A poor general only thinks of storming and misjudges by up to 60%; a commander with levels, a wise ruler or old hands think of more. A people trusts what worked before (`warLessons`). In the open, riders or the quick go round the side while the line holds.

- Lure: the enemy is drawn out by a show of flight. [UNVERIFIED: Hastings, 1066, is the usual example; the English Heritage page could not be opened.]
- Wing: Hannibal's centre gave ground while his best foot and horse stood at the ends and closed in (Cannae, 216 BC): https://www.ebsco.com/research-starters/military-history-and-science/battle-cannae
- Ring: Caesar's double line at Alesia, 52 BC: https://www.worldhistory.org/roman_siege_warfare/
- Trenches towards the wall in parallels: Vauban at Maastricht, 1673; the Turks are said to have used them before at Candia: https://militarymaps.rct.uk/other-17th-century-conflicts/siege-of-maastricht-1673-pianta-della-citta-di . Not in the game yet.

## Peace (`campaign/account.ts`, `campaign/terms.ts`)

Every war keeps an account: the fallen, hosts beaten, towns taken. From it comes `standing`, -1 beaten to 1 victorious. Terms weigh against it: goods, tribute, a town, a town bought back, or just stopping. A side signs when the terms fit how the war stands, its pride and how tired it is. Prisoners go home. Tribute is carried by real people. A hard peace leaves a grudge.

An envoy walks to the other hall and brings the answer home. Nobody strikes him, except raiders. The player has one sheet, "Peace with ...": who is winning, why, and what each offer would probably get. A war nobody fights for 1.6 years between rivals dies down.

A hall remembers its former peoples (`pastTeams`). They want it back: it is the first mark of their next war, or they buy it back.

## Means by age

The one table is `DEVICE_DEFS` and `VERSUS` in `siege/rules.ts`; range, crew, speed, cost and the answer to each stand there. Numbers are game units.

| Age | Means | Good against | A town answers with |
|---|---|---|---|
| any | brands, brush, axes | timber | stone, water, men on the wall |
| Bronze | ladders, mantlets | low walls with few guards; arrows | men and towers |
| Iron | ram, earth ramp, mine | gates; any wall with time; heavy stone | ditch, sally, digging to meet the mine, a moat |
| Classical | siege tower, bolt thrower, stone thrower | high walls; single men; timber | ditch, fire, sally |
| Medieval | trebuchet, pavise | tall stone | sally, earth behind the wall |
| Renaissance | bombard, siege cannon, mortar, powder in mines | tall stone; houses behind walls | low walls banked with earth |
| Electric | heavy howitzer, railway gun | every old wall | planes, trenches, cutting the line |

Field guns, tanks, planes and rockets stay where they were and are named in `OTHER_MEANS`.

Wood burns, guns do not. An engine left among the enemy is taken. Guns eat iron, powder or shells from the stores. A ramp stays until the town digs it away in peace. "Pile earth" is on a wall's own card; Auto and rivals do it when they fear guns or trebuchets (`wallAdvice`).

## Sources

- Lachish, 701 BC: ramp of small boulders begun about 80 m out, workers behind large shields, perhaps 25 days. Hebrew University, https://en.huji.ac.il/news/siege-ramps-and-breached-walls-ancient-warfare-and-assyrian-conquest-lachish
- Ladders fail above about 10 m; mines on burnt props; torsion engines under Philip II and Alexander; trebuchets about 100 kg over 150 m: EBSCO Research Starters, "Ancient and medieval sieges and siegecraft", https://www.ebsco.com/research-starters/arts-and-entertainment/ancient-and-medieval-sieges-and-siegecraft
- Hides, clay and vinegar against fire; countermines; ramps answered by higher walls: World History Encyclopedia, https://www.worldhistory.org/roman_siege_warfare/
- Mine against mine at Dura-Europos: American Journal of Archaeology 115.1, https://ajaonline.org/article/360/
- Stirling, 1304: five master carpenters and 50 men on the War Wolf: Historic Environment Scotland, https://blog.historicenvironment.scot/2024/04/the-war-wolf-at-stirling-castle/
- Constantinople, 1453: the largest guns took three hours to reload, breaches were patched between shots: Cabinet, University of Oxford, https://www.cabinet.ox.ac.uk/node/7303
- Tall thin walls against guns, low earth-backed walls as the answer: Bret Devereaux, https://acoup.blog/2021/12/17/collections-fortification-part-iv-french-guns-and-italian-lines/
- The 42 cm guns: one kind needed a railway to its firing place, the other went by road: 1914-1918-online, https://encyclopedia.1914-1918-online.net/article/Dicke_Berta

[UNVERIFIED]: how often bombards burst, the pavise's exact use, mortars setting roofs alight, and every crew number.
