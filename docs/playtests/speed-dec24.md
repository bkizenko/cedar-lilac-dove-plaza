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
