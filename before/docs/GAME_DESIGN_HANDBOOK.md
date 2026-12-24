# Hearthwild · Game Design Handbook

*From a single fire*

**22 December 2026** · Start here, then check [the current handoff](CURRENT_HANDOFF.md), [verified features](FEATURE_LEDGER.md) and [what happened in play](PLAYTEST_FINDINGS.md). This is a working game with a long campaign ahead of it. Scenes below describe targets unless the ledger says otherwise.

## Approved direction from 21 December

The creative direction the owner singled out is the 21 December conversation about exploration, intuitive crafting, cultural identity, ease of play, evolving presentation and long campaigns. This is a summary of the approved ideas, not a transcript. Apply it across the [design principles](DESIGN-PRINCIPLES.md), [master plan](INCENTIVE_FIRST_MASTER_PLAN.md) and [feature ledger](FEATURE_LEDGER.md).

* Begin with one fire. People, family ties, remembered discoveries, political decisions and geography should shape the history of a civilization over many eras.
* Let a player ask for a finished thing. Workers gather, carry, process, make and deliver its components. Show one real blocker and give a direct way to address it.
* Give scouts reasons to travel. Discoveries should change what a community can make, cultivate, negotiate and trade. Give garments, pottery and tools an origin, tradition and quality that other settlements value.
* Let settlements handle the routine. Follow visible people and goods from fields and workshops to households. A single alarm should mobilize residents. Reserve advanced tactics for players who want them.
* New screens, art direction, visual identity and the evolution of music belong with Claude. Keep simplifying existing controls, preserve the current campaigns and keep the simulation responsive.

**Release direction.** Ship playable changes in small groups. Report the working URL and what can be tried there. Preserve saves at their existing origins. Historical realism and grounded construction apply across the game. E and G guide the eventual environment pass. First person comes after the core simulation. Its first uses will be exploration and battle.

**Interaction direction (22 December).** Keep advisors inside the council. Important new crises deserve a distinct screen with direct game actions, not a wall of text. Make occupation, supply, work and threats visible in the world. Capital districts can live from physical imports of food and resources from outlying settlements; do not require autarky.

## The promise

You found a place your grandchildren will have to live with. Start with a handful of people you can recognize by their walk and clothing. Trace the ambitions of mortal rulers, rival towns, merchants and families through the landscape they change. The player can lose a war, a dynasty, a capital or a whole way of living and still have a civilization worth saving.

**What stays personal at any scale?** A named person, the place they live, an obligation they inherited and a thing they made. Follow one pot from the clay bank to a winter store, across a frontier as a gift, then onto the table at which a new ruler decides whether to renew a treaty. The four events must still be possible if a rival makes the pot.

## A minute, an evening, a dynasty

- **One minute.** Pick a shore. Hear its tune. Notice smoke, an unmet need and the next ridge. Choose what the first pair of free hands will do. See a person move and bring something home. The first surprising find poses a choice between fetching it now and remembering where it is.
- **One evening.** Build a drying rack, learn to keep food through rain, decide which scarce input to buy from a neighbor. Revisit the same valley after a season. A landing, a wheel rut, workers in dyed cloth and a changed tune tell the story.
- **One dynasty.** The useful neighbor founded a daughter town at the landing. A marriage binds the heir to that family. A broken crossing forces a decision about whose granary opens. When the old ruler dies, the route, quarrel and family survive.
- **A world.** The same link can spread knowledge, migration, sanctions or an emergency. Staggered warnings allow preparation, alternative routes and negotiated relief. Large events earn their scale through the number of real dependencies they affect.

## Design and production map

| Discipline | Living documents | First proof |
| --- | --- | --- |
| Creative direction | [Identity](CREATIVE_DIRECTION.md) · [Loops](GAMEPLAY_LOOPS.md) · [Benchmarks](GAME_DESIGN_BENCHMARKS.md) | Two starts support different decisions without a scripted quest. |
| Land and work | [Exploration](EXPLORATION_AND_DISCOVERY.md) · [Craft](CRAFTING.md) · [Exchange](ECONOMY_AND_TRADE.md) | A sighting reaches a worker, a workshop and a trading partner. |
| Society | [Material culture](CULTURE_AND_MATERIAL_CIVILIZATION.md) · [Politics](POLITICS_AND_DYNASTIES.md) · [Crisis design](DISASTERS_AND_COLLAPSE.md) | A promise outlives its maker and costs someone a real shipment. |
| Scale | [Simulation](SIMULATION_ARCHITECTURE.md) · [Time](TIME_AND_SCALE.md) · [Governors](AI_AND_AUTONOMY.md) | An isolated steward knows what is actually in town. |
| Experience | [Art](ART_DIRECTION_MASTER.md) · [Controls and news](UI_UX_MASTER.md) · [Music](AUDIO_DIRECTION.md) | A player can spot the change, hear its consequence and act without a mouse. |
| Delivery | [Roadmap](IMPLEMENTATION_ROADMAP.md) · [Grain boat test](CAMPAIGN-PLAYTEST.md) · [Long runs](PLAYTEST_JOURNAL.md) | Check old and new games on the small Mac. Keep previous saves readable. |
| Research | [Evidence](EXTERNAL_RESEARCH.md) · [53 repositories](REPOSITORY_REFERENCE_LIBRARY.md) · [Decisions](REUSE_AND_INTEGRATION_PLAN.md) · [Attribution](THIRD_PARTY_LICENSES.md) | Each borrowed idea has a local test and an owner in the code. |

**Continuity rule.** Before a handoff, record the playable revision and local address, the last observed outcome and failure, the next test that could disprove the design, and where the evidence lives. A polished concept or a passing test alone cannot establish player approval.

**Full-era coverage:** [Building and technology gap ledger](ERA_CAPABILITY_COVERAGE.md). Prioritize real functionality, historical methods and original regional visuals; Claude visual task is recorded in `claude/VISUAL-ERA-HANDOFF-2026-12-21.md`.

## Settlement-first and interface principles (21 December)
- Every resident has a persistent home settlement. Local production, assignments, storage and defense are the normal unit of operation; empire view aggregates, never substitutes for the local economy.
- Empire powers are explicit: call to war, levy troops/labor, collect tribute, transfer goods, set policy. Local government normally acts autonomously; rival societies must grow, trade, explore and compete under comparable constraints.
- One obvious primary action per panel; verb labels, important status first, actionable blocker only, optional detail on demand. Use consistent visual hierarchy and controls; never present a command that cannot be performed without explaining the missing prerequisite. See Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/writing
- Visual asset direction: [Claude modular production handoff](CLAUDE_VISUAL_HANDOFF.md).
