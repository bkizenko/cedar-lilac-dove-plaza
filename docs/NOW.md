# NOW: the one Hearthwild list

**BLUF:** Read this first, every session. It holds the goal, what is live, what is next and everything still owed to Boris. If another doc disagrees, this one wins. Boris never has to remind anyone: anything he asks for is added here the moment he says it, and leaves only when he has seen it in the running game.

Last updated 2026-12-23, afternoon. Working copy: `docs/NOW.md` on `claude/grand-strategy`. The copy in the Claude project is refreshed whenever this one changes.

## The goal

A serious game that starts as survival and grows into city, war, empire, diplomacy and exploration. Leave the world running for centuries and its history should be worth reading. Rivals think for themselves, want to win, and differ every game.

## The rule behind every feature

Boris's examples are symptoms, not feature requests. For anything new, think through every society, every biome, every system it touches, and what happens when it runs out. Do that without being asked. The design behind it is `docs/WORLD-DESIGN.md`.

Everything must close this loop, or it is decoration:

**need → notice → decide → get → make → use → wear out or run short → need again**

Before building anything, answer: Who needs it? How do they notice? What do they give up for it? What changes when they have it? What happens when it runs out? Does every civ do it, not just the player? Model it on real life.

## Where things are

| Place | What | State |
|---|---|---|
| `main` | The game Boris plays. Codex works here | None of the new ruler work is in it |
| `claude/grand-strategy`, latest | Ruler brains, scouts who judge land | Codex can test it. Not ready to merge |
| `claude/models-ages` at `66664571` | Art and models | Concepts only |
| `claude/fix-freezes` at `a487b1d4` | Speed fix | Never merged |

**Nothing goes into `main` from Claude without Boris's yes.**

## Working now, on the branch

- Rulers imagine futures, compare plans, learn from failure, and start from instincts trained by self-play.
- Each ruler picks a way to win and holds it about 6 years: rule everyone, be everyone's friend and market, be the biggest and best fed, or build what nobody forgets.
- No war or raid starts unless a ruler chose it, in every case found so far.
- Rival people after 6 years, four worlds added up: 154, against 110 in the original.

## Known broken, measured

- Metal tools are in the fields 13 to 18% of the time and barely wear.
- Rivals had children at the same slow rate whatever their size, and could go to war by one route no ruler had chosen (found by Codex). Both fixed on the branch, not yet proven over long games.
- The game runs at about 25x on one computer core, whatever the speed button says. No single slow part explains it.
- 57 kinds of made goods cannot be traded. Rivals could not make anything but food and bronze, so they had nothing to sell. Now they make rope, cloth, clothes, tools, nets, felt and pots by one rule (`strategy/making.ts`). In worlds 5 and 777 over 5 years, trades went from none to 4. Amounts are still tiny: about 30 rope per hundred people a year.
- Woolly rhinos, bears and boar kill many people in small villages. Most deaths are still logged as "other".
- Rulers now found towns by choice, for a reason: in worlds 2000 and 2001 by year 9, for copper and good soil 517 m away and for good soil and game 304 m away. Being checked on 32 worlds.
- In 32 long worlds of the version from 16:37 on 2026-12-23, thinking rulers did no better than chance (79 rival people a world at year 20 against 98). 115 of 151 peoples that ended starved, and 132 of 160 that arrived late died out. Causes found and changed since: grain left unthreshed while raw meat lay about, no seed or stores on landing, a seventh of all people idle as spearmen.
- World 42 got worse in the latest version: one people fell from 27 to 7 by year 8, with wars. Cause unknown.
- One world's save was rejected around year 5 in an earlier run (`validObservedSettlements`). Not seen since. Cause unknown.
- Nobody has been seen making bronze yet. The missing tin smelting step was added but not seen working.
- In one world a late-arriving people reached zero again. Last cause unknown.
- Boris has seen worlds reach year 169 in the game he plays. The longest recorded with the new brain is year 48, stopped by the clock, not by collapse. What matters now is what happens in those years.

## How we know whether it works

`scripts/study.mjs` runs a world without pictures and records everything: people, goods, towns, trades, wars, deaths, what each ruler saw, chose, hoped for and got. `scripts/study-report.mjs` turns that into answers. A push to `claude/study` runs about 80 worlds at once on GitHub and puts results in `claude/study-results`.

1. **Thinking beats chance.** Same world, thinking rulers against rulers who choose at random. If thinking does not win clearly, the brain is not good enough.
2. **What they expect comes true.** Compare what a ruler saw coming with what happened, and correct its picture of the world.
3. **They want more.** Even well fed, they found towns, build, trade and fight to stand above others.
4. **No two worlds alike.** Different land and rulers lead to different ways of living and winning.
5. **History moves.** Leaders rise and fall for reasons in the log.
6. **Boris reads a log and says it makes sense.**

Then train rulers on those records, not only on imagined worlds.

## Next, in order

Boris agreed to this order on 2026-12-23. Do one. Finish it. Then the next.

**Everyone wants to grow, not only the hungry.** Rulers want to be bigger, stronger and above their neighbours. Enough is never the goal. Ministers are voices inside the one brain, not extra screens.

**These steps fix the world, not the choices.** Never script what a ruler does. Give it true facts and real consequences, and let it decide.

1. **Land worth moving for.** *Under way: scouting, comparing and travelling are in. Rulers still do not choose it.* Scouts report what a place offers. Rulers compare it with home and send settlers any distance they can feed. *Done when* civs in test worlds found towns on fish, ore or good soil far from home, and the reason is in the ruler's log.
2. **Tools that matter.** Each tool's worth comes from how much faster the real one was, never from telling rulers to use it. The person doing the work holds the tool. It wears, breaks and gets replaced. *Done when* metal tools are in use most of the working day and replacements get made.
3. **Trade from real shortage.** Peoples come to depend on each other, as in the Bronze Age, so losing a partner hurts and several shocks at once can bring down many. Some luck in who holds what. Places differ in what they have. Every useful good can be traded. *Done when* every test world completes trades in several kinds of goods, each filling a real shortage.
4. **Bronze needs tin, start to finish.** *Done when* a rival is seen getting tin, smelting it, casting bronze and using it.
5. **Retrain and pressure-test.** Famine, no copper, strong neighbour, lost town, dead ruler. *Done when* the choices make sense to Boris reading the log.
6. **Towns that run themselves.** Second and third towns, and the player's own on Auto, use the same brain. *Done when* a third town grows with nobody touching it.
7. **Long life.** *Done when* test worlds pass year 100 with civs alive, and rising and falling for reasons in the log.
8. **Merge.** Bring in the latest `main`, compare tests with the original, measure speed on Boris's Mac, then ask Boris.

## Owed after that

**Rule and people** (after the core; dynasties are not a priority now)
- Stability that is clear and has consequences: who is unhappy, why, what happens next
- Family and dynasty that change the game: an heir, a marriage or a feud you cannot ignore
- Real reasons for public works: loyalty, glory, food security, faster armies and goods, future wealth
- Rulers settling disputes between houses, people and towns
- How much to control other towns: Claude owes Boris a recommendation
- Great inventors and great people, the unicorns (Boris: save for later)

**War and peace**
- Combat controls like Age of Empires and Halo Wars (offered to Codex)
- Surrender against negotiated peace, with land and tribute
- Forced labour of the conquered, reclaiming empty settlements
- Ways to win for everyone, not just the player: domination, and something beyond a self-sustaining colony on another planet. Boris is unsure about a science win

**Land, goods and life**
- Every biome plays differently, so a strategy that won last game may fail in the next. Clay and mudbrick in deserts, local building materials
- People inventing uses for what is around them
- More cash crops, luxury goods, farm colonies
- Clear cause for every hardship. No unexplained starvation
- Animal pens and herding, which Boris calls completely broken
- Longer hunter-gatherer era, and a move from it that feels natural

**Cities and ages**
- Cities that change with time: more floors, districts, ports, walls, renovation
- Later eras that add things to do, from `claude/EVERY-ERA-2026-12-22.md`
- A document per era and per government with its gains and troubles
- Big cities: more made per person as they grow, but crowding, sickness, fire, hunger when the grain road is cut, and unrest. They need newcomers to keep growing
- Trade and war both grow in weight with time: more kinds of goods, longer routes, whole peoples living off trade. Armies get bigger, but a smaller share of the people fights
- Settlements ranked inside each realm by output, people, births and growth, and societies ranked internationally (Codex, asked 2026-12-23)
- Missing real-world institutions: Claude owes Boris the list
- Up to an age between planets. Settling a new moon, world or a ship should feel like the first day again. Core first, then eras, then this
- Political life as deep as Game of Thrones: houses, marriages, betrayals, succession, long memories
- (Low priority, Boris 2026-12-23) Weak kings and strong lords, as in 10th-century France. Some realms are run from the centre, in others each town is nearly its own nation. Local lords hold land, men and their own aims. It must move with the age, the ruler and the size of the realm: in some games and times it hardly matters, in others it is the whole game. Most new rulers simply rule; only a contested claim, a child on the seat or a takeover brings doubt
- Every age as deep as the first ones. Same brain and same loop from hunter-gatherers to life between planets; only the goods, dangers and gains change

**Look and feel**
- The L panel: Boris uses only focus and work through the night. Cut the rest or make it matter (2026-12-23)
- New sample screens: rich, detailed boxes and panels of different kinds, not flat. Concepts first (2026-12-23)
- Leader screens that are not flat or cliche
- Fewer words, from `claude/BUILD-THIS-2026-12-22.md`
- Graphs of people, resources and events (Codex)
- First person, ruler at a desk. Last of all, after the core and later eras

Older requests: `claude/MASTER-LEDGER-2026-12-05.md`. It predates much of the current code, so check a row before working on it.

## Who does what

- **Claude:** thinking systems, rules of the world, design, art. Files: `src/game/strategy/*`, `societyRuntime.ts`, `rival*.ts`, `rulersRuntime.ts`, `victory.ts`, `irrigation.ts`, `megafauna.ts`, settlement choice in `communities.ts`, all trade (Codex handed it over 2026-12-23), and why and when rulers fight or give in.
- **Codex:** how fights are commanded and fought, long playtests, testing Claude's branch, rankings and graphs, small fixes on `main`. Later eras wait.
- **Between them:** GitHub issue #4 is the shared inbox. Claude leads.

## How every work session runs

1. Read this file. Take the first unfinished item under Next.
2. Measure how it behaves in the running game now, and write the number down.
3. Fix the cause, not the symptom.
4. Measure again on worlds 5, 42, 777 and 123456. Report a number that got worse as plainly as one that got better.
5. Compare tests with the original. Never weaken one.
6. Commit and push to the branch.
7. Update this file: what changed, the new numbers, what is next. Then take the next item.

Tell Boris something at least every 5 minutes: what was done, what is running, what is next, and what is left of the whole plan. End each turn with what was done and what is next.

Stop and ask Boris only for: anything going into `main`, deleting anything on his Mac, spending money, or a choice about what the game should be that this file does not answer. Put the question under Waiting on Boris and carry on with the next item that does not need it.

## Waiting on Boris

- The code and the Claude/Codex inbox on GitHub are public. Keep them public?
- Should Claude run on its own on a schedule? It uses his plan's allowance.
- "Animal pens get bu..." was cut off. What happens to them?
