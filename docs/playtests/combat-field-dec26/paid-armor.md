# Dec 26 Paid armor against a mounted strike

The two branches start from the same strict save of a disposable seed-42 village on generated terrain. A resident takes eight cloth and two cordage from a finite stock, works at a completed tailor and delivers one padded torso piece to a real cache through normal simulation steps. The two combatants are placed for the test. Their gear and damage are resolved by the game.

The control leaves the item in its cache. The treatment equips that exact item using the engine command at the reached cache. Both branches reload before the mounted attack, use the same initial positions and random seed, and stop when the first regular rider strike lands. The test compares strike time, input damage and the matchup reported by production combat. Positions at contact must agree within five centimeters to allow for native separation and armor movement.

The test strictly reloads both outcomes and verifies the original asset ID, ownership, production project reference, condition and remaining material stock. It then returns the worn piece to the same cache, reloads, equips it again and reloads once more.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/combat-paid-armor.test.mjs scripts/armor-repair.test.mjs scripts/armor-requests.test.mjs scripts/player-recruitment.test.mjs scripts/command-gateway.test.mjs
```

## Measured result

Source `190abc7f`, Node 22.15.0. Project 6534 used 120 game seconds of tailoring work and delivered armor 6536 at 120.60 seconds. Cloth fell from 14 to 6 and cordage from 7 to 5. Both first regular strikes landed at 0.40 seconds with the same 17.3999 damage entering the shared damage routine, a ×1.00 counter multiplier, and a full-health spear.

| Measurement | Cached | Worn |
| --- | ---: | ---: |
| HP lost on first rider hit | 6.7658 | 5.2773 |
| Damage prevented at the armor step | 0 | 1.1484 |
| Remaining armor condition after reload | 100% | 97.91% |
| Movement multiplier | 1.00 | 0.94 |

Wearing the piece reduced final HP loss by 22%. The armor-step counter is measured earlier in the damage pipeline than final HP, so those numbers differ. The two contact positions differed by up to 2.87 cm. Armor 6536 returned to the original cache and was reequipped at the same 97.91% condition. One armor asset and one crafted unit remained recorded throughout.

This is one native first-strike comparison. It does not measure battle wins, travel speed in a long charge, a naturally trained army or owner acceptance. No frozen gate was closed.

## Verification

The armor test, armor requisition and repair suites, and command gateway tests passed. The full focused run passed 25 of 26. On unchanged `190abc7f`, a separate recruitment run with `Math.random` seeded by `mulberry32(1)` reproduced the same cancellation test failure at `walkOut`: the fixture reported “Training complete” while its original horse was still inside the pen. The cavalry cancellation and destroyed-stable case remains open for C03. TypeScript and ESLint passed.

## Next checks

1. C00 has priority when the original mature two-town checkpoint is accessible.
2. C01 terrain is the next independent counter check. A read-only review found that the built-in hill start changes deployment, starting distance and enemy orders. Start with the same deployment and compare level, uphill and downhill approaches. Measure actual contact height and charge speed separately. Mild slopes can affect speed without reaching the one-meter contact threshold for a height damage modifier.
3. C01 ranged armor still needs a paid-item comparison. Arrows can change the counter multiplier on top of condition-based protection. Hold range, facing and the exact physical armor asset constant, and record the applied multiplier as well as actual HP loss.
4. C02 retains the independently reproduced return-to-post failure. Existing repair tests already cover death and recoverable armor, so this run adds evidence for normal return with wear rather than duplicating the death case.
