# Dec 24 · Clock hints at 1280×720

**Source only.** Hovering Pause or 16× keeps stocks, the clock and alerts visible. The tip measures its actual text, opens below the speed row and moves sideways to avoid occupied space. A newly opened hint also clears a stale one left behind by a resize. When no slot fits, the clock hint stays closed and the accessible button label remains.

[Original 16×](before1280Sixteen.jpg) · [Updated 16×](after1280Sixteen.jpg) · [Pause while running](running.jpg)

- [Original release](before.log) had collisions with the stock or time row on 18 of 21 hovers. This included all seven at 1280×720. The original sample used the separate c2aa763 build. The clock code was unchanged on the c8c3058 source base.
- [Disposable Chrome](checked.log) had zero collisions across the same 21 hovers at 1024×768, 1280×720 and 1440×900. Tested Resume, 1×, 4×, 8×, 16×, 32× and Menu. The 1280×720 16× tip ended at x=880, eight pixels clear of alerts, with its top eight pixels below the controls. Each hover showed a single correct title. Keyboard focus, resize while focused and Escape passed. Auto was then enabled in the fixture and 16× selected. Pause appeared clear of the HUD with a raid warning visible and stopped the simulation. Zero page or simulation errors. Smaller screens and every possible panel combination remain unverified.
- [27/27 checks](tests.log) including measured widths, fallback below full-width obstructions, moving alerts and no space. [Typecheck, lint, production build and five bundle checks](rebuilt.log) passed with build size and plugin timing warnings.

Shared interface for ordinary new and restored games with all societies. No goals, rules, defaults, controls, art, materials, saved fields or owner acceptance counts changed. The real village, Lab and browser stayed untouched. Port 8126 still serves c2aa763. Next profile local step checks and travel speed on the generated 323-person world. V04 remains open.

## Reproduction

Use a disposable checkout and Node 22. Run the [fixture generator](../update-map-dec24/large.mjs.txt) in a fresh .play/trade-dec24 and copy [the browser check](browser.mjs.txt) to .play/hint720/browser.mjs. The optional before argument reads the archived original release. The after check serves the isolated build on an ephemeral port.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test scripts/{clock-tooltip,ui5-bt10-layout,hud-docks-layout,hearth-layout-contract,handle-dock-layout}.test.mjs && ./node_modules/.bin/eslint scripts/clock-tooltip.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=hint720 HW_LOCAL_STATIC=.play/hint720/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/hint720/static/local-play.html .play/hint720/static/index.html && node scripts/bundle-smoke.mjs .play/hint720 && ./node_modules/.bin/eslint src/ui/GameTooltip.tsx src/ui/tooltipPlace.ts
node .play/hint720/browser.mjs after
```
