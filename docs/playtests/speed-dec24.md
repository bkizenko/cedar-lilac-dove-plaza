# Speed, 24 December 2026

**Bottom line.** Unexplored land no longer goes to the graphics card, and a larger map now costs little extra per step early on. The worst freeze, one step of 66 seconds, is gone. A village of 1,000 steps twice as fast as before. A village of about 100 in a new world is 10 to 30% faster. All times are from GitHub machines; nobody has measured this on a real Mac.

"Step" is one step of the game at 16x: about half a second of village time. Keeping 16x at 30 steps a second needs a step of 33 ms or less, drawing included.

## Why it was slow

1. **Neighbours looking for a bridge site** (a change of 23 December) searched every bank in one go. The game stood still for up to 66 seconds.
2. **Every idle person counted everybody** to choose a job, so 1,000 people cost far more than ten times 100.
3. **Once a second all the ground was repainted and sent to the graphics card**, seen or not, with every river bank and the whole mist.
4. **Every people's work list named the whole map.**

## Step time, before and now

Old and new code in the same job on the same machine, one run each, new worlds, 288 seconds of village time in. Before is 9ceedbaf6, now is c569cce6b. Now also contains all the features merged on the 24th.

| Map | People at home | Before, ms | Now, ms | Worst step before, ms | Worst step now, ms |
|---|---|---|---|---|---|
| 1040 | 90 | 28.9 | 23.2 | 65 | 75 |
| 1560 | 90 | 30.3 | 27.5 | 102 | 98 |
| 2080 | 90 | 32.0 | 25.8 | 79 | 73 |
| 2940 | 90 | 52.4 | 37.3 | 148 | 144 |
| 2080 | 300 | 58.8 | 51.8 | 200 | 131 |
| 2080 | 1,000 | 223.3 | 111.6 | 594 | 271 |

The largest map still costs about 60% more than the smallest: it holds more peoples and animals.

## Old worlds, same method

Before is this morning's code (0c0f0baa8), now is c569cce6b; averages of two runs each.

| Saved world | Before, ms | Now, ms | Worst step before | Worst step now |
|---|---|---|---|---|
| seed 2009, year 7.5, 357 people | 337 | 193 | 4.3 s | 0.6 s |
| seed 2000, year 12, 550 people | 272 | 294 | 0.65 s | 0.76 s |

The second world is still 8% slower than this morning. What is left there is spread thinly over the new features; the largest single part is rivals choosing what to cook (9 ms, was 4).

The freeze itself, in a saved world of seed 2024 at year 6.5: worst step 66 s before, 0.36 s after. Those two runs were on different machines.

## What is drawn

2080 map, new world, view near the village. Counters from the renderer in a browser without a graphics card.

| | Before | Now |
|---|---|---|
| Shape data in memory | 162 MB | 82 MB |
| Shape data sent while starting | 125 MB | 28 MB |
| Mist triangles | 86,000 | 15,000 |
| Triangles, far view | 214,000 | 100,000 |
| Draw calls | 390 | 390 |

Render distance over explored land was not changed.

## Rules that changed

- Within one step, a people's food outlook, material aims, copper stock, working range, head count and practice builder are read once, not once for each person. Crews still count every job as it is given.
- A neighbour's search for a bridge site is spread over many steps, and neighbours no longer snap a bridge to a nearby better spot.
- A water carrier keeps to the chosen store for up to 4 seconds.
- A people waiting for its water chart keeps the shore it found.

Before these went in, the speed work gave exactly the same worlds as the old code in every run compared. With them, worlds drift from older runs, so no such comparison is possible at the final commit.

## Not checked

- A real Mac, a real graphics card, or whether 16x now holds on an 8 GB M1.
- How the coarse mist and the edge of explored land look to the eye.
- Sizes and crowds beyond the first five minutes of a world at the final commit.
- The full test suite. The type check and the 14 test files run at c569cce6b pass. `priority-defense`, `rival-material-needs`, `coastal-autonomous-profit` and `workboard-refresh-invariants` fail, and fail without this work too.

Tools: `scripts/speed-profile.mjs`, `scripts/speed-save.mjs`, `scripts/speed-hash.mjs`. Tests: `speed-unexplored-draw`, `speed-crew-count`.

# Second stage, December 25

The owner's complaint was the frame rate, mostly at 16x. Codex Mac's timings on an 8 GB M1 with 323 people showed where a picture went at 16x (Low graphics): 44.5 of about 60 ms were world steps, 5.4 the scene, 2.9 the drawing.

## Battles and crowds

Same GitHub job before and after (10f559fd3 against fae8bdb2a), milliseconds of processor time a step.

| Case | Before | After |
|---|---:|---:|
| Battle page, 200 against 200 | 20.7 | 14.8 |
| Village, 200 against 200, 1x | 196 | 66 |
| Village, 200 against 200, 16x | 1,519 | 268 |
| 1,000 people | 150 | 108 |

The goal of 60 ms at 1,000 people was not met. Single steps over 200 ms still occur in old worlds; the longest fell from 1.76 to 1.19 s.

## The picture

| Change | Before | After | Measured in |
|---|---:|---:|---|
| Finishing passes, 1600x900 | 2,969 ms | 1,387 ms | software drawing |
| Lamps by day | 80 ms | 56 ms | software drawing |
| Worn paths sent to the graphics chip | 4.3 MB each time | at most 29 KB | test |
| Shaders built in the picture that changes the graphics level | 10 | 0 | test scene |

A table for the ground noise was tried and dropped: no faster in software.

## Picture and world

- People and animals glide between two steps.
- At 1x the full pace comes first. A step may last up to 1/10 s, less world time than one step at 16x.
- At 16x the pace has a floor: what whole steps gave, less up to about 5%. Pictures get the rest.
- Panels and the mouse no longer force the rest of a step into a picture.

## The world beside the page

With `world=away` in the address the village runs in a worker and the page keeps a copy that is told only what changed. It is off by default. A GitHub machine, 321 people at 16x, one run each: the usual picture cost the page 12 ms instead of 60.

- Tests cover equal worlds on both sides, orders, new buildings, pause, saving, a failing worker and the change-over. A browser test plays a village with the mouse.
- In first person and on the battle page the world stays on the page.
- Workload estimates in a big town differed by about 2% between the copy and the world.

## Measuring on a Mac

F8 or `fps=1` in the address opens a small panel with a Copy button (`src/ui/speedPanel.ts`).

## Not checked

- Any of this stage except the battle page and the first part of the picture work on a real Mac.
- The pace with the world beside the page, and its memory use.
- Whether the change-over is felt in a large old village.
