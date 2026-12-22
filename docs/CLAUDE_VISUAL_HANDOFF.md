# Hearthwild — visual production brief

Create original, historically grounded assets for our game; do not reproduce Civilization or Dawn of Man models, interfaces, or art. Preserve the current December 20+ look and camera behavior. Deliver separately from simulation changes. Prioritize reusable modular kits, then cultural variants and era upgrades. Keep existing asset and model IDs stable.

## 1. Critical visual pass
- Water: clear shallows, graded shoreline, subtle flowing river and wind ripples, foam only at genuine rapids, deeper blue offshore; believable winter ice.
- Terrain: continuous elevation with no camera-relative height changes; grass, tilled soil and crops with distinct rows and growth stages; desert dunes, dry scrub, oases, rocky steppe, temperate woods, wetlands, snow and alpine.
- Farm plots: modular seamless edges, fallow/seedling/growing/ripe/harvested states; wheat, barley, legumes, flax, orchards and vines.
- Character appearance: distinguish children/adults/elders, clothing warmth/material, role silhouettes, visible tools/weapons, packs and carts. Reuse the rig.
- Animals: goat, sheep, cattle, pig, donkey, horse, ox, dog, chicken; wild/tame variants, young/adult and seasonal coats. Pens with shelter, paddock, trough, bedding and gates.
- Ships: canoe, raft, fishing boat, coastal sailboat, merchant vessel, war galley; sensible mooring and beaching.
- Roads/bridges: dirt paths, paved road, timber and masonry bridges, damage and repair states.

## 2. Modular building families (one asset per functional archetype; shared parts)
- Paleolithic: rock shelter/cave, hide tent, brush hut, fire, drying rack, toolmaking spot.
- Neolithic: wattle-and-daub hut, longhouse, raised granary, storehouse, pen, clothing shelter, pottery shelter, kiln, hearth, well, fish dock, farm, palisade, hall.
- Copper/Bronze: mudbrick and timber houses, multi-story homes, larger hall, quarry, copper mine, charcoal pit, furnace, smithy, bakery, mill, tannery, loom, brewery, oil/wine press, stable, cart shed, workshop, market, watchtower, barracks, drill yard, harbor, walls and gate.
- Iron/Classical: masonry urban houses, apartments, city hall, granaries and warehouses, aqueduct/cistern, bathhouse, hospital/infirmary, library/school, courthouse, treasury/mint, temple, theater/arena, forum, fort, siege workshop, shipyard, docks, paved roads.
- Medieval and later: upgraded housing and workplaces, civic hall, university, monastery, cathedral/other tradition-appropriate sanctuary, castle, observatory, advanced industry, canals, rail/industrial facilities only where technology warrants.

## 3. Cultural architecture kits
Use shared footprints, doors, interaction points and construction layers. Create distinct original material/roof/ornament palettes for temperate timber, arid mudbrick, Mediterranean stone, steppe/pastoral, river-valley, and coastal traditions. Civilizations choose kits based on environment and cultural history, not recycled real-world franchise factions.

## 4. Tech, economy and military visuals
- Tools: stone, copper, bronze, iron, steel families; axes, adzes, hoes, sickles, picks, hammers; wear/quality appearance.
- Production objects: vessels, baskets, grain, sheaves, flour, bread, salt, wool, yarn, cloth, hide, leather, ingots, charcoal, oil and wine jars; consistent small resource icons.
- Military: spears, slings, bows, shields, helmets, body armor, mounted warriors, chariots and historically appropriate siege gear; formation markers and banners.
- Infrastructure/scale: small/medium/large modular workshops; racks, annexes, upper floors, roads, walls, gates, market stalls; town/city silhouettes and ruined/abandoned states.
- Construction states: site outline, foundation, framing, walls, roof, complete, damaged, abandoned. Preserve the same interaction footprint throughout.

## Delivery
- Start with water, farms, terrain, animal and clothing assets, then buildings/ships.
- Export original GLB/glTF with consistent meter scale, ground-level origin, stable orientation, attachment points and shared palette/material atlas.
- Supply LOD0/LOD1/LOD2 and map-icon silhouettes; instancing-compatible geometry; texture atlas over unique textures, no expensive effects per entity.
- Include contact sheet, asset ID mapping, pivot/footprint and license/source notes. Avoid changing simulation code or publishing over the current working build. Hand off in batches.
