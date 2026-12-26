# Dec 26 Paid armor against a native arrow

One padded torso piece was sewn and delivered from eight cloth and two cordage using the [paid armor fixture](paid-armor.md). A strict disposable save after crafting supplies the same terrain, cache, spear, archer and starting positions to both branches. One leaves the exact piece cached. The other equips it with the normal command. Each branch strictly reloads before combat.

The archer starts seven meters from the spear and takes the normal attack path in a quiet Battle Field step, which excludes village defense from this comparison. Both trials use fresh Node processes so the shared shot sequence starts in the same state. The test reads the applied counter multiplier at release, records one fewer arrow, then follows native projectile flight to a collision with the intended spear. It compares both stages and checks remaining HP, arrow count, material stock, asset identity and armor condition after a strict reload.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/combat-paid-armor.test.mjs scripts/archery-drill.test.mjs scripts/armor-requests.test.mjs
```

## Measured result

On source `f5134803` under Node 22.15.0, both arrows launched at 0.05 seconds and hit the intended spear at 0.25 seconds. Launch position and velocity matched exactly. Each archer went from 24 to 23 arrows and kept that count after reload.

| Measurement | Armor cached | Armor worn |
| --- | ---: | ---: |
| Counter multiplier at release | ×1.50 | ×0.75 |
| Damage entering the collision routine | 32.2220 | 16.1110 |
| Spear HP lost | 52.2054 | 20.3601 |
| Remaining armor condition after reload | 100% | 91.94% |

The worn branch took 39% of the control's HP loss. The engine halved damage at release and applied the fresh piece's 22% protection later in the damage pipeline. Asset 6536 and its original project 6534 survived the reload, with six cloth and five cordage still in stock. The original mounted trial also retained its prior recorded result. This establishes one matched native hit with paid armor. The full counter matrix and acceptance gates remain open.

## Verification

The focused run passed 15 of 17, including both paid damage tests and all seven armor requisition tests. The unchanged archery suite reproduced the near/far hit-chance failure on its own. The drill assertion “arrows fly” failed in the focused run and passed on the standalone rerun. The diagnostic passed lint.

## Next checks

1. Resume C00 first when the original mature two-town checkpoint is accessible.
2. For save continuity, compare a clear-lane projectile with and without a strict mid-flight reload. Run wall and friendly interception separately. The existing projectile save records trajectory and target, while flight obstruction and friendly-fire metadata live separately. The current trial reloads before release and after impact.
3. For C01, test an arrow intercepted by a second target with different armor so collision-time matchup recalculation is measured independently. C02 still holds the separately reproduced return-to-post failure.
