# Dec 24 · Morning release checks

On db1a9bc, switching from a crafting shelter to a hearth kept the previous equipment quantity. The number field clipped the last digit, equipment offered 999 even though the command stopped at 40, and some building names extended beyond their buttons. The category strip scrolled away.

The updated controls reset quantities at a different workplace, show the existing equipment limit of 40 and keep recipe quantities up to 999. Only the list of buildings scrolls. No new commands, costs or save fields. The same controls apply in ordinary games to all workplaces, with no changes to society decisions or age unlocks.

## Disposable Chrome at 1280×720

[Before](layout-workshop.jpg) · [Equipment](final-workshop.jpg) · [Smithy](final-smithy.jpg) · [Industry](final-Industry.jpg) · [Food](final-Food.jpg) · [Hen house](final-henhouse.jpg)

[Browser measurements](final.log) checked 15 tiles in each tab, no tray overlap with the sampled panels, 42 visible quantity rows across three workplaces, an order of three nails rounded to one real batch, and six hens with eight eggs to fetch. The [browser script](layout.mjs.txt) uses a disposable late-game scenario on a separate server. No owner data. The village report and notification stack can still intersect beside a selected building.

[Release suite](tests.log) 65 passed. [Focused layout checks](focused.log) 10 passed. [Extended UI run](ui.log) 13 of 16 passed before the final tray width adjustment. [Unchanged base](ui-base.log) reproduced the same three failures about 27 vs 24 cards, the catalogue's charcoal kiln text and the old exact milk fermentation button name. No assertions were removed.

[Strict saves](strict.log) passed two writes and reloads each at 1,000, 323 and 300 people. [Typecheck](type.log) and [six bundle checks](stage.log) passed. [Update ready](switch.log) stayed on the old page through four polls and restored 323 people, paused time and terrain after a single click. All 74 previous JS and CSS files remained available. The staged release identifier is 2026-12-24T10-00-29-859Z. Confirm live status separately.

## Follow-up

The capital trial did not ship. In the earlier seed 42 scenario the raw backlog read zero at all five scheduled reviews. On seed 7, cooks were travelling but stone had run out by the third review. Investigate which construction orders spend the stone before changing Auto permissions.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{age-classical-buildings,age-iron-buildings,henhouse,bronze-batch-orders,iron-batch-orders,local-update-guard,play-release,play-server,retain-release-assets,conflict-stand-down,defense-horn,demobilization-full-cache}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{compact-production-controls,production-catalog-ui,production-worker-ui,hearth-layout-contract,ui4-glance-layout}.test.mjs
npm run typecheck
```
