# Known failing tests (baseline on origin/main 28a7970, 2026-11-30)

STATUS: PARTIAL. Only the first 33 of 878 scripts/*.test.mjs files (alphabetical, advancement .. arming-call) had been run when this was written. Result so far: 33 pass, 0 fail, 0 timeout.

Why partial: each file takes 5-90 s of wall time under the shared /tmp/hw.lock (one file per acquisition, 120 s timeout), and other helpers contend for the lock, so throughput was about 3 files per 10 minutes. The full 878 would take many hours.

Not yet run: the remaining ~845 scripts files, plus src/lib/app-data/app-data.test.ts and src/lib/auth/gate-identity.test.ts.

## Failing files
None found so far.

## Real bugs (ranked by player impact)
None found so far.

## How to finish the baseline
Resumable runner (skips files already recorded); results land in /home/claude/p05/results.tsv (file, PASS/FAIL/TIMEOUT, exit code, seconds incl. lock wait), logs in /home/claude/p05/logs/:

    nohup /home/claude/p05/resume.sh >/dev/null 2>&1 &

Worktree used: /home/claude/wt-P05.
