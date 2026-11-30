# Why food surplus feels lower (read from diffs; nothing measured, nothing changed)

1. No single commit cut crop yield or consumption: `farmHarvestEstimate` (160+100*tended per plot) and `FOOD_PER_PERSON_SECOND` are unchanged in git history since 11-14; the year-length commit (3abdb7c) only multiplies yield and storage by 1.0 on the Classic year.
2. The biggest change is how food is counted: cereal now leaves the field as unthreshed sheaves and rough grain (102bb2a), and the top-bar number is "ready to eat" (no raw grain or fish), so a good harvest shows low until it is threshed, ground and baked.
3. Meat is capped: hunters stop at 36 raw meat and deliveries above 60 are culled as spoiled (ecc3054), so hunting no longer piles up surplus.
4. More mouths and sickness: pregnancy slows gathering (24b6c0d), illness risk from crowding, water and housing can sideline workers (4d98964, 95d7c20), and prosperous villages now draw willing migrants who eat the surplus (f0e716b).
5. Small new food sinks: each snare catch costs 1 pantry food as bait (e9b110b) and each pen taming trial costs 6 to 20 food bait.
6. Bread is richer (nourishment 1.3, f63c14b) which pushes the other way; to confirm the real cause, run the same seed on 126089b and on main and compare `foodDays` at year 2.
