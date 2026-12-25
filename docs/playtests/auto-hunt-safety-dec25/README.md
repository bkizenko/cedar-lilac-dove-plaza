# Automatic militia hunting during post-raid recovery

Base `e3bb2cde4a5eaf08f98cf7c014ffb6d0e4907794`. The Mac's controlled cooking replay found 2940 already hunting before the alarm. He struck a mammoth, six animals charged and he struck again at 4 health before dying. The isolated test put three brave armed people near six defensive mammoths and then started a real herd charge. The original code admitted the hunt and kept the 4-HP hunter on Gather. A directly ordered spearman still fought back in the control. [Baseline](before.txt) · [Mac trace](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4#issuecomment-8060548368).

Automatic militia now assess whether close healthy armed help can match a highly dangerous defensive herd before hunting it. A badly wounded automatic hunter backs away from a charge when a connected position leads farther from the animal. Without such a route, the existing self-defense behavior remains available. The withdrawal retains the worker's weapon, job and custody flags. A lone animal can still be hunted if the normal courage requirement is met. Direct orders, guard and military duties, carcasses and unrelated wildlife behavior use their existing paths.

This applies to both player and rival automatic militia when wildlife danger is enabled through the existing world rules. There is no new control, visual, good, unlock or save field. The measurable inputs are nearby supporting people, live herd members, remaining health, and a connected escape destination.

## Adjacent cases

1. Replay the exact two-town cooking sequence with its original all-cause loss check and another alarm. Track 2940, weapon returns, paid meals and fresh gathering together. This needs the Mac lane's disposable checkpoint and stays part of C00.
2. Check withdrawal at a narrow crossing with no connected escape and with a directly ordered escort nearby. The militia hunter should not be redirected into water or onto the guard's job. Keep both standing support and carcass work available after the threat ends.

The cloud scenes are controlled generated worlds. They do not establish survival in the complete two-town replay, close C00, or change the release gate count.

## Verification

[38 focused checks](regressions.txt) passed, including wildlife, direct Hunt commands, physical carcasses, wounded-defender weapon returns, and the new strict Continue case. TypeScript, the hosted build and 20 bundle evaluations passed. Changed-file lint had zero errors and two existing test warnings. Cloud Node 24 only. Mac Node 22, port 8126 and the Chromium executable were unavailable here, so there is no new browser, FPS, simulation pacing, or live-save evidence.
