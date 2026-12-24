# The walls release and the first travelling deals

## Live on 8126

The server now serves e2a9bea53a202029bab7f40cfe3d5b8ca7a07fa3, release 2026-12-24T15-14-58-672Z. It includes the war save fix, protected food gatherers after defense, drawn walls with gates, fields that follow the ground and the small camp sentry change. The previous release and all 125 of its scripts and styles are still present. No personal village, tab or storage was used.

* [127 passing release tests](releaseTests.txt), [type and generated save checks](strict.txt) at 300, 323 and 1,000 people.
* [Disposable Chrome](switch.txt) stayed paused through four checks. Only clicking Update ready loaded the new build. Population, clock and terrain matched and play resumed. [Live checks](activate.txt) verified the entry file and rollback.

## Source after the release

The first rules for the new Peoples table are under src/game/deals. This change introduces no screen, art, palette or default start change. Keep the existing menus. One trader can carry a whole load of 4 to 32 ordinary resources for one exact payment. That range follows the existing minimum for a visit and the usual land load. Annual deliveries, compound terms and all non-goods terms still give reasons they cannot be sent from this table.

The human and every settled people use the same journey. A ruler on the ordinary trade review can send another offer based on a returned report. A free adult goes to a real store. The visit uses existing cache loading, food lots, weapons, local payment and return. A player can decline or pay the requested amount. The other ruler compares the position on delivery and 24 paired forecasts of their own plan. The strongest weighted difference supplies the reason. A near miss can lower the requested payment by up to eight units. A counter returns on the same person, without payment. Call returnedCounter(g,viewer,other) to read it once home. A fresh offer must still pass the checks at both ends.

Read facts for the screen. It draws on delivered reports and shared events and can say Unknown. Do not poll answer or weigh for unseen rulers. They run the planner from that ruler's viewpoint. An optional validated visit.quote holds the terms. With short cargo the order ends and actual goods stay on the person. Old journeys use their original path.

* [Standalone Chrome page and twelve tests](dsmall.txt) cover both directions with the player and a meeting between two rivals, voluntary orders, delayed news, changed inventory, a returned counter, a second offer chosen by the ruler, corrupt quotes, loading and returning saves. Run `node scripts/deals-sandbox.mjs` with Chrome installed. The page runs only generated villages and the visitor loop, with no full game or user storage.
* [Type, lint and old-world reload checks](dstrict.txt) passed. [Earlier main](dparent.txt) and [candidate](dfinal.txt) have identical results across 52 older cases, including nine failures in the old visitor, caravan, barter and report scenarios. The existing simulation warning about match also occurred on both. Investigate those separately, starting with expectations of immediate loading before the trader reaches the store. No tests were relaxed.

Next, try peace and truce on a separate small page with messengers in both directions. Connect real peace terms and persist validated promises. News of kept and broken promises still needs to travel beyond the two parties. Keep the seven historical hunger losses open. Do not release the deal work until reviewed.
