# Dec 24 · Declare war

[Play locally](http://127.0.0.1:8126/) on e0ade2ae22d284aab544573750c719244c907a72, release 2026-12-24T11-55-08-167Z. This is the direct child of 96b8de2 and includes the earlier food range changes. The separate search party experiment is outside this release.

## Playing

Scroll through **Neighbours** under the map. On a living, known neighbour at peace, choose **Declare war**, then **Yes, war** within four seconds. Waiting cancels it. A declaration ends the selected pact immediately. Sending troops is a separate decision. [Before](neighbours.jpg) · [Confirm](confirm.jpg) · [At war](war.jpg).

This is a player order in ordinary games, with Auto initially off. The shared relationship changes for both sides. Rival leaders keep their own decisions. A player can now choose hostility without waiting for an invasion. The existing warning red marks a destructive choice. No goods, materials or save fields were added.

## Checks

- [The first build](first.log) let the second row cover the first one's actions at 1280×720. See [overlap](overlap.jpg). The grid now sizes each row to its contents. The list scrolls vertically. [Chrome](final.log) confirmed both declarations and ceasefire were reachable without overlap. The unrelated Food status above the map still clips at this height.
- [Browser procedure](ui.mjs.txt) used a disposable generated 1,000-person game and two staged diplomatic reports while paused. A single click left both at peace, timed out, then confirmation against the second neighbour broke only its pact. The shared notice now reads “At war with …” so it does not blame a neighbour for our decision.
- [Type check](type.log), [84 release tests](tests.log), [40 focused checks](focused.log) and [six bundle checks](stage.log) passed. The [eight repeated checks](regression.log) include invalid targets, repeat orders, strict reload and local peace pressure. The engine was unchanged after 96b8de2.
- The [original withdrawal test](first-focused.log) also [failed on 13667f5](prev.log). At 1.9 seconds [one soldier](motion.log) at (37.26, 17.49) was already beyond the 26 m circle of the nearest witness at (12, 10). The test checks real separation from all witnesses when leverage ends, then continued movement past x = 38. All eight must remain alive and the queued proposal must survive.
- [Two strict round trips](strict.log) for 1,000, 323 and 300 residents. The [isolated update](switch.log) kept the old village paused until an explicit click, restored its time, people and terrain, and resumed without errors. [After update](updated.jpg). No owner tab, personal save or Lab session was used.
- [Live verification](live.log) compared health, HTML, entry script and retained assets. Rollback remains available at 2026-12-24T11-22-11-541Z.

Next, finish the measured exploration pass separately and trace repeated water lookups in crowded games.
