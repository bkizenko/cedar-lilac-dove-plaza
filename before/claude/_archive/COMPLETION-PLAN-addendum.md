# Addendum to COMPLETION-PLAN-fable.md (2026-11-30)

BLUF: The Fable plan was written without project-doc access. It covers the feature gaps; it misses the visual-quality asks, quests and rulers, first-person beyond polish, several parked ideas, and a few specific bugs. Add these to the phases. (Project copy: claude/COMPLETION-PLAN-addendum.md in the Hearthwild Project.)

## Quests, rulers, first-person
- Quests exist only as design: "Quests as ambitions" in the great-persons spec; the rulers spec has an ambition/glory ledger and a "Dossier, court and quest UI" phase. No quest code on main. Add to Phase 3: ambition/glory ledger (pure module + validators), quest goals for the player ruler, quest UI/dossier. See docs/parallel/CLAUDE_RULERS_INGAME.md.
- Rulers, dynasties, succession, marriage alliances, revolutions: not built.
- First person: walk and possess a villager are on main (src/game/firstPerson.ts, firstPersonActions.ts, src/ui/hearth/FirstPersonOverlay.tsx). Real renders in docs/renders/firstperson-real show findings f1-f7 (terrain facets, near-LOD people at 3 m, flat door slabs, shadow sheet, ground cover filling the view, eye under water, one black rectangle). Not built: steward reports, audience mode, scout mode, ride-along (docs/FIRST_PERSON_DESIGN.md).

## Missed items
- Visual quality: V1 more detail, V2 less cartoony, V3 unique look per civ (all open). One Phase 3 visual-pass package, reviewed by Boris on real renders.
- Wonders: ruins and a suggest mode remain open.
- 11-16 specifics still unverified in a browser: camera over hills, "4x does not feel like 4x", animations at speed multiples, clay, pen cone/tent glitch, mining and chopping sound quality, pen deaths, storage-full chip. These are tour stops.

## Parked (Phase 4 or later unless Boris asks): real Earth map, managers/abstraction layers for big empires, unique pottery/goods per village, cash crops, trade-history research.

## Boris direction 2026-11-30
Current ages first (new resources each era; the first few ages are good, later existing ones are thin), then first person and later ages. Unlocks come from experimentation, practice, copying others and incentives, not a research yield; ships built in sections scaling from dugouts to later eras; later aircraft carriers, underwater bases, space bases and ships. Empire autopilot needs higher abstraction levels. Design doc in progress: DESIGN-discovery-and-empire-abstraction.md.

## Process rules (ledger)
Ship to main; "live" only after /__hearthwild_health shows the release; visual items stay LIVE until Boris confirms.
