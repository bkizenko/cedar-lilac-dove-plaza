# Long-running fleets can still save after hull losses

Dec 24, 2026. Reproduced on `9e7e83a712d0e08e68bea3fd9de26340b4b8599f`.

Dock construction counts a people's living boats. The save validator instead counted every hull record against 96. The game keeps lost hulls in that list. A village could pay for and complete its ninety-seventh hull and then be unable to write a strict checkpoint. [Raw reproduction](before.log)

The validator now uses the shared save-array safety limit. The living fleet cap, individual boat validation, owner and dock IDs, and stored losses remain in place. The test pays real wood and stone and completes dock work for 97 hulls, applying a controlled loss to each of the first 96. It verifies records, owner, dock and health across strict reload, and confirms a forged duplicate ID still fails. The lead reproduced and ran the checks. One read-only specialist traced the previously reported daughter-town failure and the hull counter.

The unchanged daughter-wall tests both pass. Player and rival closed their second-town walls, then strictly reopened the same plans. Their forage fixture was corrected in `ce9f86a0`. [Raw daughter tests](daughter.log)

## Results

[Focused output](tests.log) passed 22 of 26. All eight riverboat checks passed. The four launch and surrender failures matched their assertions on the [unchanged base](base-failures.log). The same pre-existing `prefer-const` lint finding in the persistence reader is outside this patch. Final parent `ea3fc8a20ded234dab529ce932fa846dfe80472b` changes only documentation relative to the source tested. Typecheck and Node 24 development build pass. The [unchanged main bundle](base-bundle.log) and [review bundle](candidate-bundle.log) fail at the same raider hook initialization, `src/game/bands/life.ts:142`. Both workers load. The raider lane has the exact startup error on issue 4. This patch stays on its review branch until the public client starts.

## Next verification

1. Check naval commissioned-vessel capacity separately. It counts commissions and records against 48 and prunes by remaining hull ID. Reproduce a genuine replacement refusal before changing naval behavior. The sea lane owns that runtime.
2. Check storm exposure history when fleets from many peoples cross the same storm. The saved 64-exposure limit is independent of the 12-living-vessel cap per people. Coordinate with sea before changing it.
3. Keep the Mac on the coordinated `73021bda` pin pending a green bundle and a new release decision. C00 and multi-year save acceptance stay open.
