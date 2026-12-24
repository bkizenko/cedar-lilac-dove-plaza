# Medieval age

**BLUF:** The age had eight buildings with a percentage each. It now turns on who owns what everybody needs: the mill, the land, the craft, the letter of debt. Its great danger, too few hands after a dying, comes from its own crowded towns. Player, Auto and rivals share the rules (`src/game/eras/medieval/`).

## What was there before (2026-12-24)

| Thing | File | Really did |
|---|---|---|
| Watermill, windmill | `waterWorks.ts`, `millPower.ts` | Real wind and water power. Nobody owned them |
| Guild hall, inn, bell tower, great barn | `ages/*` | A percentage while staffed |
| Fulling mill, blast forge, armoury, steel | `ages/recipes.ts` | Real goods in lots |
| Monastery | `ages/runtime.ts` | Fed eight hungry; copied books, which keep crafts from being forgotten |
| Keep, stone walls | `fortifications.ts` | Real defence; made no difference to who obeys |
| Rotation, rest, manure, deep ploughing | `farmDepth.ts` | Real, learned by practice |
| Fairs, credit, wages, tolls, plague | | Did not exist |

## The wheel now

| Trouble | Ways out | What each one breaks | What a people without it does |
|---|---|---|---|
| **Soldiers and no coin** | The ruler's mill (`mill.ts`): one sack in thirteen goes to his barn and pays soldiers first. It opens by itself when hunger is near | People count the sacks. If enough of them live close by and fewer than three guards stand there, they break in one night, smash the wheel and carry the flour home | Grind free; or sell the mill to the town for coins people really hold |
| | Land for service (`classical/coin.ts`) | No coin at all, but a man owes one season away. Then he goes home, siege or no siege. That is why a small strong place can say no | Pay, or duty |
| **An official with a keep, a full barn and distance** (`lord.ts`) shuts his gate: no tax, no men | Five soldiers round the town close its roads until his barn is empty | Men who hold land go home after a season, and he is still there. Meanwhile nobody guards the capital | Stay one town; count his barn in time |
| | Terms, for 60 coins | He will want them again in three years. Or let him be, and his barn grows | |
| **All light land is taken** | Heavy plough (`fields.ts`), built from iron by the wheelwright | Needs a pair of grown beasts for every three fields. Gains up to a quarter on low wet ground and nothing on dry slopes. Tires the soil, so a third of the fields must rest | Hill people keep the ard and lose nothing |
| **Too few hands after a dying** (`hands.ts`) | Pay them, or bind them to the land | Pay: coin you may not have. Bind: they hate it, and slip away one by one to a people that does not | A commune shares, and has nobody to ask |
| **Rough work, or few masters** | A closed or an open guild (`town.ts`) | Closed: fast shops, few apprentices, resentful young. Open: more learn, slower shops | |
| **Goods and coin from far away** | An autumn fair | Costs food and wood. Strangers bring dues, and fevers twice as easily | Inn and market only |
| **Wages due and an empty chest** | A letter of credit from another people at the fair | A fifth a year. Unpaid after two years, the lender has a claim on you and never lends again | |
| **Books in one place** | More than one monastery | When it burns, its books burn, and crafts nobody remembers go with them | |

**How they tie together.** Better ploughs feed more people, more people crowd behind walls, fairs bring strangers among them, sickness follows, hands grow dear, and the ruler who can neither pay nor bind loses people to the one next door.

**Leads to the Renaissance.** Letters of credit, paid labour, and strong walls that only a new weapon will open.

## Sources

- The heavy plough went with faster growing towns where the soil is clay ([Andersen, Jensen and Skovsgaard, Journal of Development Economics](https://econpapers.repec.org/RePEc:eee:deveco:v:118:y:2016:i:c:p:133-149)).
- After the plague an English statute of 1351 ordered old wages and punished those who left service ([Yale, Avalon Project](https://avalon.law.yale.edu/medieval/statlab.asp)).
- The counts of Champagne kept the peace at their fairs, and their wardens recorded contracts and enforced debts ([Edwards and Ogilvie, University of Cambridge](https://www.econ.cam.ac.uk/people-files/faculty/sco2/full-texts/Edwards-Ogilvie-2012-Champagne%20Fairs.pdf)).
- Mill monopoly and the break-in at St Albans: see `docs/DESIGN-ERAS-AND-PEOPLES.md`, 5a.
- [UNVERIFIED] The season owed for land, plough teams shared by neighbours, guild entry rules, and every number in the code.

## Not built

- Knights and pike as ways to fight: combat rules are with team-war. Here a rider costs three times a man on foot, in coin or land.
- Rivals pay a defiant lord or let him be; they do not yet march to sit him out. Nor can a lord be won by marriage.
- Inn, bell tower and great barn are still single services.
