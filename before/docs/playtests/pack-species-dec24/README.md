# Donkey and ox custody through stable training · December 24

Paid stable training preserved the animal ID and silently changed donkeys and oxen to goats. Both [native reproductions](before.log) failed after the animals arrived at the stable, the full training time elapsed and the harness wood was paid. The weaker goat profile reduced capacity and feed. It could also invalidate retained pregnancy progress that was legal for the actual species.

Harness conversion now uses the same allowed pack species as strict validation. The same animal leaves the pen, retains its species and biology, and receives the paid harness. Valid legacy goat records still load. Earlier snapshots that already recorded the wrong species do not contain enough identity information to recover the original animal reliably.

| Working animal | Harness timber | Healthy wood capacity with an empty handler | Load delivered after strict reload | Feed and water withdrawn over ten seconds |
| --- | ---: | ---: | ---: | ---: |
| Donkey | 4 logs | 84 units | 60 units | 0.24 food and 0.08 L water |
| Ox | 8 logs | 100.8 units | 60 units | 0.48 food and 0.16 L water |

An unassisted handler held 28 wood units in the same setup. Each [passing fixture](focused.log) starts with a penned animal, existing stocks and authored flat geometry. The native stable order moves the animal and handler, pays for the harness and removes the pen record. The trip stages 60 units by debiting existing wood, then follows real steering to a cache and records one delivery. Strict reload preserves the animal, pregnancy and the in-transit load. The fixture reapplies its authored terrain after reload. A separate slope probe checks the existing uphill pace penalty, and care debits real stocks only after arriving.

The conversion applies whenever a society harnesses an existing animal. It uses existing orders, resources and save fields. A read-only specialist independently identified the original species loss and checked the pasture-release and draft eligibility code.

1. Verify that bulk dispatch ranks real available pack handlers and carts by payable carrying capacity, safe travel time and care budget. Coordinate actual large deals with Mac and Auto selection with its owner. Keep held weapons and job commitments in place.
2. Check unhitched equine pace against the animal's own speed and the terrain over a loaded journey. The existing uphill penalty works in the focused terrain probe. Base pace still explicitly caps bovines and fitted draft carts.

The two new regressions passed. The [wider run](wide.log) passed 23/24. The remaining native cattle case stops before stable training, with the same recall and animal-arrival failure on [unchanged main](cattle-base.log). Changed-file lint, Node 24 TypeScript, the development build and [13 bundle evaluations](bundle.log) passed.

This native batch leaves natural herd growth, bulk deal dispatch, mature performance and C00 open. The acceptance count remains 37/98. Mac and browser verification are tracked on [issue #4](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4).
