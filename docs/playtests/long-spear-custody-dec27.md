# Long-spear reach follows the held weapon

On `66da1ac9`, an early trained long-spear candidate received no reach bonus. A civilian who took the only stock spear returned it to the hall but kept the 1.2 m reach bonus on that turn. The two failures reproduced with paid barracks training and Call to Arms rather than changing the actor's class in the test.

The same culture, age and distribution rules now recognize early trained spears. The matched paid recruits reach 3.8 m and 2.6 m after Continue, stay enlisted and add no stock. The borrower goes from 3.8 m to a worker's 1.6 m during the physical return at hall 16680. The hall receives one spear. A save carrying an old stale profile loads with the bonus cleared.

The shared equipment rules apply to every society. Players can use the same orders. No save fields, methods, controls or visuals were added. One read-only specialist checked the new pickup paths independently.

## Picking up a sword

On `1096a216`, a paid early recruit's original spear disappeared when they took a recovered sword. The temporary borrower packed theirs, but the physical handoff credited only the sword. Native pickup now packs the paid recruit's spear and uses the existing regular soldier status while the recruit holds the sword. Continue preserves both weapons and the recruit can swap back after village stand-down. The temporary borrower hands in one spear and one sword at the same hall. The borrower keeps the prior village policy of depositing carried weapons during physical stand-down.

The existing pickup and handoff rules apply to all societies. No new items, fields, controls or visuals were added. Older saves that already lost a spear cannot establish a replacement weapon. The original C00 two-town checkpoint stays first when available.

## Keep Arms at Home

On `68c515c2`, the trained resident carried a sword and packed spear, used the Fight panel’s stand-down order, then delivered 28 timber to hall 16696 after strict Continue with Auto off. The spear had already been moved to communal stock by the collection sweep. Immediate weapon switching and field pickup also activated a fighter who still had a sword recorded in reserve.

Keep Arms now preserves the packed spear during ordinary work. Call Up restores the sword and spear in their prior places. Switching, field pickup and the rack draw the reserve first, retain paid service, and move the prior weapon to its physical place in the pack without a second reserve or free stock. Existing Call Up still handles reserves that the pack cannot represent as individual weapons. The rule applies to each society and uses existing orders and save fields. No methods, controls, visuals or balance values were added.

Next in C00/C03, distinguish the borrowed weapon from recovered equipment after a swap, then verify ownership after capture or transfer. A paid material blade needs its grade carried through the separate active pack and drop paths. C01’s independent source review found a 0.5-second pickup recovery with a 0.4-second attack input window. Reproduce one immediate press against a reachable target, then return to the mirrored matrix after the next compatible C00 case. V01/M3-04 still needs the stale raid-plunder receipt witness and Claude-owned food provenance work. The original two-town checkpoint remains first when available. Acceptance stays 37/98.
