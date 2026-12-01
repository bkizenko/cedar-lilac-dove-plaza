# Boris requests, 2026-11-30 19:04 ET (repo copy)

BLUF: Eleven asks. Auto work must stay OFF at game start (reverts package 1.2 default). Box capture must work with a plain drag (Mac has no Alt). Old single-unit Explore order must be fixed, no excuses. Exploration recall must be offered when supplies run low, never automatic. Boats: fish from the boat, rowing/sailing animation, seasonal winds with a simple navigation model. New: real tutorial mode, a start/loading screen with selectable options, Civ 7 style leader screens (animated leader, dialogue options), more game-name ideas (First Fire is "somewhat better"; Hearthwild is "horrible").

1. Box select: drag a box, no modifier key (Mac has no Alt).
2. Trail influence: no issue seen, leave as is.
3. Auto work: NOT on at start of game. Revert default to off.
4. Tutorial mode: needed.
5. Loading screen where people can select different options (start screen with options).
6. Leader screens like Civ 7: leader animation plus dialogue options; current ones are clunky.
7. Exploration: offer Recall when supplies are low; not automatic (otherwise they always quit).
8. Fish from the boat.
9. Fix the old Explore order: stays out while carrying goods. No excuses.
10. Animation of rowing, sailing, etc.
11. Winds change by season and speed like real life; simple navigation.
12. Name: Hearthwild rejected; First Fire somewhat better; wants more ideas.

## Added 20:04-20:10 ET
13. Bridges: allow longer spans (package B2, span ladder by technique). Yes to a forces layer design pass (Fable): realistic but fun physics for sailing, building, etc.
14. SUPERSEDED 20:12: modular churches dropped.
15. SUPERSEDED 20:12: religion work dropped; existing temples are sufficient. Only keep: raiders or other tribes may have weird violent cults that the player gets quests to put down. Nothing more on religion for now.
16. "Don't stop until the game is finished."

## Added 20:14 ET
17. Languages: the farther away a civ is, the more different its language; auto-generated and modular; early contact is harder, mainly for very distant civs, not the nearest neighbours. "Something to think about" (design first, not yet a build order).
18. Boris asked whether everything else in the game is covered and whether the several earlier implementation plans are complete: answered from claude/MASTER-BACKLOG-RECONCILED.md (not all complete; see section (a) NONE list).

## Added 20:20 ET
19. Civs rise and fall; new civs arrive from beyond the map; those get different languages (extends item 17).
20. Settlement strain: the more settlements the player founds, the more likely they drift away and form their own civs, depending on how they are set up; needs a whole system. Boris feels the game does not incentivise new settlements today.
21. Languages: start the design now (Fable pass), while the other packages continue.
Note 20:25: a session restart stopped all helper agents; relaunched, continuing from their worktrees.

## 21:57 ET addition
- More incentives for expansion, tied to the proximity and border-conflict systems that already exist (frontiers.ts, defenseNeighbors.ts, claim/border messages): a hall near a contested frontier should matter (motive M6/M1), unclaimed land next to a rival should be worth taking before they do. Owner: S3 (incentives) plus a border-claim link; do not wait on more planning.
- Boris: no more planning sessions; execute everything on the reconciled backlog and the design docs without further input. He will test when everything is done. Languages design is already written and in progress (L0 running).
