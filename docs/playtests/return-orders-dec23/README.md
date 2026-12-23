# Changing civilian jobs during defense

A temporary defender became a spearman while holding the village weapon. This hid Work and made Food return “Select gatherers first” even on the walk home. [Baseline](baseline.log) also shows a second attack was already handled for a woodcutter.

The existing Work tab now accepts gathering jobs and Auto for an emergency borrower or returning civilian. A change updates the stored civilian assignment without interrupting combat or the walk home. A renewed alarm preserves the new assignment, including when switching out of hunting. Assigned guards and trained early spears keep their duties in a mixed Auto selection.

- [66 sequential gameplay tests](suite.log) passed. The food order delivered about 40 berries, with zero wood. The renewed attack test delivered 28 wood. Each recovered exactly one spear. Strict reload preserved the change to Food. Also includes the warehouse extension suite.
- [37 startup and checkpoint tests](startup.log) passed, including isolation of campaign and test saves. [Typecheck](typecheck.log) and [focused lint](lint.log) exited 0 with 22 lint warnings. Node 22.15. Machine paths shortened in logs.
- Default shared eligibility uses the actual emergency loan and return state. Work orders remain player-directed. No AI planner, art, layout, control, default setting or save format changes. The existing selection panel shows a temporary defender's next job. No acceptance credit before owner review.

Next reproduce the full cycle with multiple mature towns producing food under repeated pressure. Verify non-overlap and actual Work tab interaction at 1280×720 in an isolated live session. Three earlier priority-defense failures are outside this set.
