# Hearthwild design principles

BLUF: Boris's standing rules. Every change is checked against these before it is pushed. If a change breaks one, it does not ship. Add rules here; never start a second list. The full ask list is `claude/MASTER-LEDGER-2026-12-05.md` in the Project.

## The game
1. **Every system applies to every society**: player, rival tribes, civs, settlements, raiders, wherever it makes sense. A player-only system is unfinished.
2. **Core, not optional.** No per-system checkboxes or opt-in flags in what the player sees. Tests adapt to the game, never the reverse.
3. **Unlocks come from experiment, practice, copying, incentives and trade.** No research resource, no point spending.
4. **Each age brings new resources** that are found on the map, worked and traded.
5. **Era-true look.** Colour, material and shape follow what a society can actually make. Early peoples: earth, wood, thatch, undyed cloth. No blue, no bright green, no round domes, no paved stone until the method, the resource or the trade exists. Pigments are prestige: rare colours show wealth and reach.
6. **Societies act from goals, not scripts.** A society holds goals, measures the world, and picks the action that closes the largest gap. No rule written to fix one test seed. Every society's long-run goal is to be the foremost people in its world.
7. **Readable cause.** The player decides something because of a rule, sees it before paying, sees one named cause at a time, and has a remedy. Warn, then degrade, then fail.
8. **Knowledge lives in people.** Watching makes a method partly known and never grants it.
9. **Grounded societies.** Belief, migration and foreign religious communities can shape institutions, architecture and politics. No supernatural effects in historical campaigns. Global shocks must permit warning, action and recovery. Only an explicitly speculative world can include an undead catastrophe. Updated by owner direction on December 21, 2026.
10. **History from Britannica and universities.** No Wikipedia, no commentary.

## The interface
11. **One visual language.** Every button, chip and panel uses the Hearth kit (`src/ui/hearth/kit.tsx`, `hearth.css`, `palette.css`). No one-off styles.
12. **Nothing overlaps.** No control sits on top of the map, another control or a panel. Every control has one fixed home in a dock.
13. **A new feature adds no top-level button.** It goes inside an existing dock group or panel. Related functions share one control (for example Explorers and Expeditions).
14. **Every panel closes** by its Close button, by Esc and by its dock handle, and every card can be minimised.
15. **Auto work is off at the start of a new game.**

## The process
16. **Done means Boris saw it** in the build on his Mac. Merged and tested is not done.
17. **Publish, then read the health endpoint.** No match, not live.
18. **Old saves keep loading**; new saved fields are optional.
19. **No tuning to a test number** unless a village dies in the live build.

## Checklist for any change (helper pastes this into its report)
- Which societies does it apply to? (rule 1)
- Is it on in a plain New game? (rule 2)
- Any new colour, material or shape: which method, resource or trade earns it? (rule 5)
- Any new behaviour: which goal and which measured gap drives it? (rule 6)
- Any new control: which existing dock or panel holds it? Does anything overlap at 1280x720? (rules 11 to 14)
- What will Boris see, in one line? (rule 16)
