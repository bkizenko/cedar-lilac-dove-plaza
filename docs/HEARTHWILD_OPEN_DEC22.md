# Hearthwild outstanding requests · December 22

Reconstructed from available project chats and handoffs. These are acceptance checks, including partially implemented work. Keep items open until demonstrated in the integrated game. Preserve Claude’s current art and animation work. Use existing design docs, audit and reference projects before adding systems.

## Release and stability

- [ ] Keep one current local build and Test Lab on the same revision. Check the launcher, live version indicator, save before reload, interrupted updates, recovery and rollback. Never replace a newer village with an older checkpoint. Keep named campaigns, rotating backups and backward compatibility. Reproduce the reported corrupt save.
- [ ] Keep small map choices and Test Lab map reduction. Verify camera and speed survive updates, pauses, map expansion and saves. Test Normal, 4×, 8×, 16× and 32× in real play.
- [ ] Benchmark 30 FPS minimum and 60 target across population, multiple towns, zoom, raids, rain and speed changes. Cull rendering and animation beyond visibility while simulating distant societies consistently. Check navigation capacity, stuck recovery, and camera changes across fog.
- [ ] Keep tested incremental pushes, restart-safe task tracking and the requested 5% usage reserve. Check research findings against actual implementation.

## Playable village first

- [ ] Test incoming raids on real coastlines, rivers, gates, farms and outlying towns. Track approach, breach, combat, loot, withdrawal and return to jobs. Test a 24-person raid and a saved mid-raid reload. Check for idle bands outside town, including rival and camp dispatches.
- [ ] Verify automatic local defense, finite weapons and tools, noncombatant flight or shelter, unified horn and repel, drag selection, attack box, direct orders, commanders, formations, optional first-person command, surrender, capture, ransom, forced labor, integration, lethal outcomes, burning vs occupation.
- [ ] Balance hearth ignition, rain suppression, assignment and pathing of bucket crews, burning crops and rubble removal. Identify cyan dashes beside active hearths.
- [ ] Make raw food, meals, spoilage, pantry access and cooking capacity agree. Test full automation through winter with abundant raw food and zero prepared meals. Monitor hunger, fuel, warming, clothing, deaths, growth and pioneer departures over several years.
- [ ] Explain seed access, farming knowledge, fertility near rivers, irrigation and fertilizer. Separate terraces from field placement. Test snapping, harvest, threshing, milling, cooking, drying and food distribution between towns.
- [ ] Distinguish pen search from direct single/group capture. Test reachable capture, shepherds, grazing, pig feed, cold, breeding from one pair, worthwhile yields, wild populations and disease from crowding or animals.
- [ ] Unify clothing and show missing inputs, warmth in °C and cold-death warnings. Check starting clothes, wool, hides, leather, tree bast, fibre and tailoring.
- [ ] Test central production orders, multiple slots, repeat and minimum reserves, 25% tool maintenance, implicit subcomponents, smelting, charcoal, copper, iron gear, kiln, clay, carts, early stone mining, indoor work and scrolling. Fix false full stores and unloading beside capacity.
- [ ] Give player commands priority. Test 90° rotation, forgiving placement, building upgrades, vertical multi-story expansion, house occupancy, trail wear and decay, inns and route services. Verify first-person bridges and camera over hills.

## Expansion and interface

- [ ] Scouts forage, hunt, fish, camp, return when low, report resources and propose distant viable colonies. Allow dispatch and map selection. Test autonomous construction, productive daughter towns, immigration defaults, local production, empire totals, shipments, specialization, imports, taxes, levies and distance discontent.
- [ ] Show every town hall, settlement cycling and map key. Simplify HUD, notices, council advisers, expeditions and tutorials. Keep decisions actionable without modal queues or empty-adult dead ends. Show exact tool benefits and production blockers. Verify audio mute, horn, placement, mining, woodcutting and civilization music.
- [ ] Individual aptitudes, practice, decay, superior goods, gold and trade value. Verify trade after contact, visitor inventory and interaction options, regional goods, people, clothing, weapons, livestock, beer and pottery.
- [ ] Rival societies must grow independently, compete, replace fallen powers and retain population, supplies, trade, armies, technology, politics and disease across discovery. Include languages, diplomacy, houses, dynasties, factions, secession and city-states.
- [ ] Restore era-appropriate mills and buildings. Review vineyard and olive gates and timber lookout. Progress by practice, experiment, trade and copying. Test obsolete technology, industrial resources, electricity, networks, AI, ships, bases and later space progression without unrealistic population gates.
- [ ] World events include water disputes, scarcity, migration, religion, plague, sea peoples, world wars, nuclear crises, zombies and environmental collapse. Review season pacing, quests, achievements, Earth map and naming.
- [ ] Coordinate with Claude on oversized storage squares, building styles, biome materials, vegetation, clothing, weather, water, leader screens and animation. Keep gameplay fixes independent of the visual overhaul.
