# Changing civilian jobs during defense

A temporary defender became a spearman while holding the village weapon. This hid Work and made Food return “Select gatherers first” even on the walk home. [Baseline](baseline.log) also shows a second attack was already handled for a woodcutter.

The existing Work tab now accepts gathering jobs and Auto for an emergency borrower or returning civilian. A change updates the stored civilian assignment without interrupting combat or the walk home. A renewed alarm preserves the new assignment, including when switching out of hunting. Assigned guards and trained early spears keep their duties in a mixed Auto selection.

- [66 sequential gameplay tests](suite.log) passed. The food order delivered about 40 berries, with zero wood. The renewed attack test delivered 28 wood. Each recovered exactly one spear. Strict reload preserved the change to Food. Also includes the warehouse extension suite.
- [37 startup and checkpoint tests](startup.log) passed, including isolation of campaign and test saves. [Typecheck](typecheck.log) and [focused lint](lint.log) exited 0 with 22 lint warnings. Node 22.15. Machine paths shortened in logs.
- Default shared eligibility uses the actual emergency loan and return state. Work orders remain player-directed. No AI planner, art, layout, control, default setting or save format changes. The existing selection panel shows a temporary defender's next job. No acceptance credit before owner review.

## Two-town follow-up

[Two-town test output](towns.log) covers two constructed Iron Age towns with 24 adults, 16 buildings, 12 shared spears, two attacks per town and locked food orders. The first attack arrives immediately. Before the second one the horn gives people time to borrow weapons. Each run accounts for all spears at every step. In both manual and Auto work the original workers returned every spear, and at least one returning defender per town per wave started empty-handed foraging and delivered 40 food. The setup uses controlled terrain and supplied buildings. It does not establish long-run survival or full-autonomy behavior in an organically grown campaign.

[Isolated Chrome output](work-tab.log) at 1280×720 shows the actual Work and Food clicks while a selected spearman carried the borrowed weapon. The temporary browser harness used the generated terrain case from `scripts/post-defense-reload.test.mjs`, saving at the start of the walk home, restoring in a fresh browser context, selecting that same person, and checking the job and stock before arrival. Work, Fight, Command and job button rectangles fit without intersecting. The harness was local and used no existing campaign or Lab saves.

Next check builders in interrupted paid projects and towns grown through normal play. Three earlier priority-defense failures are outside this set.
