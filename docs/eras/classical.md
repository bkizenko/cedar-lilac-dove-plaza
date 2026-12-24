# Classical age

**BLUF:** The age had eight buildings, seven of them a percentage while someone worked there. It now runs on five linked troubles that success brings: cheapened coin, bread that became a right, sickness that travels, officials out of sight, and people who belong to nobody. Player, Auto and rivals fall into them by the same rules (`src/game/eras/`). Nothing is scripted or timed.

## What was there before (2026-12-24)

| Thing | File | Really did |
|---|---|---|
| Baths, theatre, fountain house, school, hospital, harbour light | `ages/table.ts`, `ages/serving.ts` | One worker, some goods, then a percentage for a while |
| Mint | `ages/recipes.ts`, `coinage.ts` | Real metal to real coins; a coin was always worth its face |
| Mason's yard, aqueduct, long canal, silver from lead ore, purple, marble | `ladder/*`, `waterEngineering.ts` | Real goods and works |
| Governors, policies ("granary dole", "standing army") | `governance.ts` | Paid once, then a percentage for ever. A governor's ambition was always 0, so one of the ways a town breaks away could never happen |
| Illness | `healthRisk.ts` | One person a minute at most. Nobody ever caught it from anybody |
| Sieges, engines, towers | `siege/*` | Real; belongs to team-war |

## The wheel now

| Inherited or new trouble | Ways out | What each one breaks | What a people without it does |
|---|---|---|---|
| **Soldiers miss their fields.** More than one in seven under arms as a duty makes farmers restless | Pay them (`classical/coin.ts`) | Coins leave the store and lie in people's hands. Only a market brings them back. Much coin after little bread, and prices climb, and wages with them | No silver: serve as a duty, or pay in grain from a full store |
| **Not enough silver for the wages** | Thin coin, half copper | Pays twice as many, until traders who have handled it, then your own people, mark it down. The thin coins also turn up in your neighbour's purse. Mending it takes good silver | Copper coin, barter |
| **Unpaid for half a year** | Pay, or let them go | They fight up to a sixth worse, then go home one after another | |
| **A crowded, restless town** | Give bread (`classical/bread.ts`) | A tenth more food, and in two years it is a right. The day it stops the street fills, and takes four years to forget | Stay smaller |
| **Many people close together, and roads between them** | Nurses, pipes, an aqueduct, shut gates (`shared/fever.ts`) | Shut gates cost trade. Warm shared baths pass sickness on | Small villages breed neither fever nor plague |
| **A town too far to see** | Send an official (`classical/officials.ts`) | He keeps part of the harvest in his own barn, more each year. Someone must walk there and count; he may be thrown out, or bought. A full barn and strong walls make him bold | One town, or a law code, or ships both ways |
| **People taken in war live among you** | Keep them apart, or make them citizens (`classical/law.ts`) | Apart: they have no say and some rise. Citizens: the old ones grudge it for three years | |

**How they tie together.** Pay needs silver, silver runs short, thin coin raises prices, dear bread fills the street, free bread draws a crowd, the crowd breeds fever, fever travels with the traders who bring the silver, and the far town that feeds you all has an official who knows it.

**Leads to the Medieval age.** Officials with barns and walls become lords. Soldiers nobody can pay in coin hold land instead. Fields without hands follow the sickness.

## How it plays

- By hand: select a mint, barracks, market, town hall, hospital or moot hall. Each shows two or three plain lines and its choices.
- On Auto, and for every rival: the same functions decide. A choice the player made by hand is left alone.

## Sources

- Silver content fell in steps from Nero on, and confidence lasted long before it broke; prices did not follow at once ([Butcher, University of Warwick](https://warwick.ac.uk/classics/staff/butcher/debasement_and_decline.pdf)). So here belief lags behind metal.
- Grain at a fixed price from 123 BC, free from 58 BC, abolished once by Sulla and brought back ([MIT OpenCourseWare](https://ocw.mit.edu/courses/21h-331-julius-caesar-and-the-fall-of-the-roman-republic-spring-2016/5a825cbb5709b21ca50a5a075ac5fe4b_MIT21H_331S16_Feeding.pdf)).
- Roman baths, latrines and sewers show no clear gain against parasites, and warm shared water may have spread them ([Mitchell, University of Cambridge](https://www.cam.ac.uk/research/news/roman-toilets-gave-no-clear-health-benefit-and-romanisation-actually-spread-parasites)). So baths here do not help against travelling sickness.
- Cicero accused Verres, governor of Sicily, of keeping as much grain as he sent to Rome ([In Verrem 2.3, University of Vermont](https://www.uvm.edu/~bsaylor/rome/inVerrem2.3.html)). An accuser's speech, not a count.
- Rome's allies fought for the citizenship they were refused, and got it to end the war ([World History Encyclopedia](https://www.worldhistory.org/Social_War/)).
- [UNVERIFIED] Every number in the code. They are game values.

## Not built

- Grain ships as an own supply line that can be cut. The common store still reaches every town of a people without being carried.
- Schools, theatre and harbour light are still single services.
