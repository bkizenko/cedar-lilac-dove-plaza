# Time and scale · Which winter belongs to this ruler?

This is a proposed player-facing pacing experiment. [Simulation architecture](SIMULATION_ARCHITECTURE.md#clock-policy) owns clock definitions and save compatibility. The [journal](PLAYTEST_JOURNAL.md) reports separate dynasty and live simulation checks.

## Tell one story across several clocks

At present, one [dynastic year](../src/game/rulersRuntime.ts) lasts 90 simulation seconds. A [resident year](../src/game/calendarPacing.ts) lasts 1,800. Multiplying the season length preserves both age clocks. That makes the same ruler's relationship to a harvest very different across settings.

| World setting | Dynastic years per season | Resident years per season |
|---|---:|---:|
| Classic | 5 | 0.25 |
| Long | 10 | 0.5 |
| Extended | 20 | 1 |
| Grand | 40 | 2 |

A Grand spring can span an entire reign. That is the risk to investigate before promising a believable family history. A faster simulation speed changes waiting time without correcting these ratios.

## A test for a future campaign

Follow one named fisher from apprenticeship to a seat on the council. Their first voyage, first winter, first child and succession each get one dated entry linked to the same household. Revisit the landing after the first ruler dies. Ask who owns the vessel, how old the heir is and which payment is due next. If the answers conflict across the family record, calendar and ship, a date label alone cannot rescue this timeline.

Compare today's pacing with a new-world-only experiment using one life clock for named rulers and residents. Let the player advance through quiet years under stewardship. Stop acceleration for a contested succession, an irreversible charter deadline or a convoy requiring a new decision. Test with two quiet towns and one town in distress. Record waiting minutes, decisions per reign, unfinished obligations inherited and reasons for each slowdown. Reject any shortcut that silently settles freight, erases a worker's trip or changes a legacy birthday.
