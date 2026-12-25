# Dock launch clearance

Source 84b366fa7849355bcfd6d5debc18bebc61974669. The [first accepted bank on seed 777](base.txt) had a wet edge but no space for a hull in the 18 m launch search. The first sample found by extending the diagnostic search was 52 m out. The game still uses the original 18 m limit.

Both marked and unmarked sites now need the same clearance as a launching boat. A dry rock under the centre fails even when the bow, stern and sides all have water. An old dock stays in the village. If it loses its launch water, a new riverboat or class order is refused before charging. Work already paid for keeps its existing wait for clear water. Local clearance alone cannot guarantee an open route to a particular destination, future water levels or a fish stock.

## Evidence

The [generated shore replay](shore.txt) now finds a usable dock, launches, boards, rows and explores on the same seed with the original assertions. A second test checks both teams, a small pool, outdated markers, a dry centre, refusal without payment and a single 40-log, 4-stone charge when water returns. [Type checking](typecheck.txt) passed.

[Broader run](regression.txt) passed 66 of 71, including actual ferry crossings, manual and automatic fishing, hull manufacture and raider returns. The shore case ran in both runs. The extra regression was added during the broad run and passed separately. Five failures reproduced in the unchanged game code at c8cf137f, identical to b4fce2c3.

- [Two trade failures](basecoast.txt) compare whole-village timber after other construction. A [diagnostic trace](cost.txt) of the rival's wood deductions found one 40-log home in the first case and two in the second. They exactly account for the differences. Preserve those real payments when isolating trade accounting.
- [Three rival exploration failures](basesea.txt) cover a voyage unloading before departure, the balance after a lost hull and the service reservation scenario. Review the actual commitments and costs before changing any expectation.

Reproduce with Node 22.15 and the game loader, using the following command from the game root.

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{boat-real-shore,dock-fishers-real,riverboats,road-and-shipwright,boat-classes,boat-class-components,boat-exploration-load,coastal-strategy,coastal-trade,ferry-river-crossing,sea-raider-return,rival-sea-exploration,dock-staffing}.test.mjs
```

The [production client](production.txt) passed all 13 load checks and the [local client](local.txt) passed seven. In [isolated Chrome at 1280×720](chrome.txt), a generated game saved and resumed with the same seed and five residents. A separate in-memory game in that production client refused the small pool and accepted open water for both peoples. This checked the placement result directly. It did not exercise pointer placement or inspect the banner layout.

## Design review

All peoples use the same clearance rule in ordinary new games. It serves the existing shipbuilding goal when a proposed berth cannot fit the hull. No new AI goal, visual asset, saved fields or controls. The existing placement feedback and banner indicate the need for open water. Players can move the proposed site before spending logs. Owner review on Mac remains pending. No deployment, personal village access or acceptance count change.
