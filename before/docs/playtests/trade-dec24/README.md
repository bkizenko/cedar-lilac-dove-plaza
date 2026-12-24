# Trading with another village · December 24

**On the play server** — [56e8157](https://github.com/bkizenko/cedar-lilac-dove-plaza/commit/56e81577eb57037c544a9cc7ec9be71791f7eda3) at 8126, release `2026-12-24T02-50-01-680Z`. This includes the field clearing, sowing and north-up map changes. Trade below is in source for the next review.

## Release check

The [clean build](stage56.log) used Node 22 and the local publisher in an isolated checkout. [Disposable Chrome](switch.log) started with the exact previous release on 8159, using a generated three-town village with 323 people, an empty pantry and the clock set to year 52. The test switched that server to the new build while the menu was open. Three health checks produced no navigation. All 39 older scripts and styles were served byte for byte. The deliberate **Save & update** restored the same seed, clock, population and pause state, then resumed simulation. This checks compatibility. It does not measure starvation recovery or 52 years of gameplay.

The [live check](live56.log) then verified the health ID, HTML, entry and all 39 predecessor files on 8126. The old release remains available for rollback. The owner’s open tab and campaign and Lab data were left alone. To load the new build in an open session use **Menu → Game → Save & update**.

The standalone asset-retention fixture initially failed before reaching its assertions because it copied the publisher without its real bundle checker. It now includes the checker, a manifest and a loadable entry. The previous byte and hard-link assertions are intact. No change to the publisher.

## Trade in the next build

- Open **Village → Trade** or select a known town and choose **Offer trade**. The two grids show your stock and the other village’s last observed stock. Unknown quantities stay unknown. Shortages and surpluses come from recent observations or reports.
- Choose goods and use either pair of quantity buttons. The right side moves through attainable lots at the cheapest price. The engine checks the quoted return before it opens the offer. A fair exchange can still be refused.
- Answer one invitation at a time. If short of payment, see the missing amount and propose different terms. The original stays open if the counter fails. War takes precedence over a payment shortage. A blocked journey gives a reason and a next step.
- Existing workshop orders remain under **Craft**. Individual traders and sea routes remain in the settlement ledger. Ordinary offers use the existing route selection.

[Give and receive](outgoing-quote.jpg) · [Incoming](incoming-start.jpg) · [Short payment](short-start.jpg) · [Counteroffer](counter-counter.jpg)

## Evidence and reproduction

[50 focused checks](reg56.log) and [13 UI, release and food checks, typecheck, build and lint](all56.log). The three earlier UI assertions expected a numeric field, a disabled Accept and folded workshops. They now assert the replacement controls directly, including the same 36-unit ceiling, actual owned stock, 8-unit floor, 20-for-24 cap, optimal 12-for-24 cost, exact shortfall, enabled refusal, read-only rendering and empty inbox. No frozen acceptance gate changed.

[Chrome log](browser.log) uses fresh contexts with native test villages. The player requested 11 timber for 9 stone via Enter. Accepting a separate offer reserved 16 timber without early delivery. With only 2 timber a counter proposed 35 food for 11 stone and closed the original exactly once. Returning from the counter and declining spent nothing. No reported simulation or browser errors. All seven partner goods pages fit at 1280×720. The outgoing sheet was also checked at 1024×680.

From the repository root on Node 22, with dependencies installed, use an unused 8159 and a disposable browser. The smoke build uses a test release ID.

```sh
mkdir -p .play/trade-dec24
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/trade-player.test.mjs scripts/trade-answer-blocker.test.mjs scripts/trade-ui-coins.test.mjs scripts/trade-ui-regional.test.mjs scripts/trade-offer-age.test.mjs scripts/trade-food-lot-tooltip.test.mjs scripts/age6-ui.test.mjs scripts/moment-feed.test.mjs scripts/trade-sheet.test.mjs scripts/trade-ui-expedition.test.mjs scripts/trade-ui-people.test.mjs scripts/play-release.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/player-trade-ui.test.mjs scripts/retain-release-assets.test.mjs scripts/local-update-guard.test.mjs scripts/plan-ahead.test.mjs && npm run typecheck && HW_LOCAL_RELEASE=2026-12-24T01-00-00-000Z HW_LOCAL_STATIC=.play/trade-dec24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/trade-dec24/static/local-play.html .play/trade-dec24/static/index.html && node scripts/bundle-smoke.mjs .play/trade-dec24 && ./node_modules/.bin/eslint src/game/{barter,engineDispatch,playerTrade,tradeNeeds}.ts src/ui/{NeedsTradeControls,SettlementLedger,TradeProposal}.tsx src/ui/hearth/{HudHearth,screens}.tsx src/ui/tradeChoices.ts scripts/trade-sheet.test.mjs scripts/player-trade-ui.test.mjs scripts/retain-release-assets.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/diagnostics/player-trade-fixture.mjs .play/trade-dec24/native
cp docs/playtests/trade-dec24/browser.mjs.txt .play/trade-dec24/final.mjs
python3 -m http.server 8159 --bind 127.0.0.1 --directory .play/trade-dec24/static
# In another shell
node .play/trade-dec24/final.mjs outgoing counter incoming short
```

## Design review and next step

All peoples keep the same valuation, physical stock, route, carrier and escrow rules. The player interface is available in a normal new game once contact is made. Existing icons represent existing goods. No new materials, society goals, AI incentives, balance changes or save fields. The offer and response sit in the existing panels with no overlap observed at 1280×720. Boris will see the two sides of the exchange and a single verdict. Owner review remains open.

Next compare performance on a controlled 265-person village at 16×, separating update cost from rendering. Investigate group travel failures separately. The farm release still needs a sustained food-recovery observation.
