# Dec 26 An arrow keeps the bow attack it left with

The disposable paid-armor fixture launches one aimed arrow at the farther spearman. The nearer spearman wears the same paid piece and intercepts it. The three branches leave the shooter alone, call the normal sidearm switch and advance the shooter a meter, or remove the dead shooter from the field. Each strictly reloads while the shot is in the air. All shots use the same release geometry, intended target and actual interceptor.

| Unchanged main, b8b0c6b7 | Bow held | Switched to knife | Dead shooter removed |
| --- | ---: | ---: | ---: |
| Damage entering hit processing | 14.5571 | 19.4095 | 29.1142 |
| HP lost by armored interceptor | 15.4361 | 4.9395 | 27.5903 |

Changing or losing the live source altered both the matchup at the collision and the later damage multipliers. Newly released bows and ranger bows now save their ranged attack context with the projectile. Impact still uses the target's current armor, shield, position and formation. The live source, when present, remains available for combat attribution and existing mission rules. Older projectiles without the optional launch context use their previous path.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/combat-paid-armor.test.mjs scripts/arrow-reload.test.mjs scripts/armor-requests.test.mjs
```

## Fixed replay

All three branches applied 14.5571 damage at interception, removed 15.4361 HP, and left the exact paid piece at 92.72% condition. The shot still hit the nearer enemy 0.25 seconds after release. It cost one arrow. The strict save check also covers a legacy projectile without the launch record and rejects an invalid bow range.

## Next checks

1. Resume C00 when the original mature two-town checkpoint is accessible.
2. Recheck the same intercepted shot against a shield and on a raised wall. Impacts now keep the launch position for directional defenses and keep the distinction between a shot from below and one from the wall.
3. C02 has a separate return-to-post failure. Verify it with the full simulation, including the emergency step omitted by the arena, before editing defense behavior.
