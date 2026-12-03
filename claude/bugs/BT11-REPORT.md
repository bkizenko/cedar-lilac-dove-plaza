# BT11 browser re-verification (main b29f17e, 2026-12-03): BLOCKED, production bundle crashes at load

Server: `/__hearthwild_health` returned `{"service":"hearthwild-play","release":"2026-12-03T05-52-44-817Z"}` (expected). Hard navigation (`?r=bt11a`, `?r=bt11b`, `cache:'no-store'` fetches) served `assets/index-K-iAtcPD.js` + `assets/routes-C6uHlsx6.js`; the index references exactly that routes chunk, no service worker, no Cache Storage, so this is the new bundle, not a stale one.

Result: the page never reaches the start screen. It renders the error boundary "Something went wrong / Vgt is not a function". Console: `TypeError: Vgt is not a function at routes-C6uHlsx6.js:1:2370754`. Reproduced on two loads; it happens at module evaluation, so it does not depend on localStorage / saved games. None of items (1)-(4) could be run. No game was started, nothing was tested.

## BT11-1 (BLOCKER) AUTO6 practice-builder registry: call runs before its definition in the built bundle

Minified context around the failing offset:

    ...return Bnt.set(e.state,s.id),s}Vgt(yV);function Vnt(e,t){...   // = autoDefence.ts: registerPracticeBuilderPicker(pickPracticeBuilder)
    ...var yY={method:`build.lookout`,boost:150,...},Bgt=()=>null,Vgt=e=>{Bgt=e},Hgt=e=>Bgt(e),...   // = autoLabour.ts: practicePicker / registerPracticeBuilderPicker / practiceBuilder

Source: `src/game/autoLabour.ts` lines ~29-33 define `let practicePicker`, `export const registerPracticeBuilderPicker`, `export const practiceBuilder`; `src/game/autoDefence.ts:215` calls `registerPracticeBuilderPicker(pickPracticeBuilder)` at top level. The comment in autoLabour.ts says the picker lives in autoDefence.ts to avoid a module cycle through settlement.ts, but the cycle is still there at bundle level: Rollup placed autoDefence's body before autoLabour's declarations, so `Vgt` is a hoisted `var` that is still `undefined` when called. Vitest passes because it evaluates modules in a different order (ESM live bindings per file), so unit tests cannot catch it. Introduced by AUTO6 (5fa3742 / 6f609b4); present at b29f17e. Anything on main since 6f609b4 is unplayable in the browser.

Suggested fix (not applied here; this was a verification task): move the registry into a new leaf module with no imports, e.g. `src/game/practiceBuilderRegistry.ts`:

    let picker = (_g: Game) => null as Unit | null;   // type-only imports
    export function registerPracticeBuilderPicker(f){ picker = f; }
    export function practiceBuilder(g){ return picker(g); }

and import it from both autoLabour.ts (re-export if callers need it) and autoDefence.ts, so the default and the registration live in one module that is always evaluated first. Do NOT just turn the arrow into a `function` declaration inside autoLabour.ts: the `practicePicker=()=>null` initialiser would still run later and wipe the registration. Then add a smoke check that loads the built `dist` in a real browser (or at least `node --input-type=module -e "import('./dist/assets/routes-*.js')"` under jsdom) to the release script so a load-time exception fails the build; a Playwright load-and-check-no-error-boundary step in the release gate would have caught this. After the fix, the whole BT11 plan (new release, then Game A seed 178642132 Auto ON to year 5+, Game B seed -1533393147 Auto OFF to year 4, UI5 layouts at 1024/1440, console) still needs to be run.

## Verdicts

| Item | Status |
|---|---|
| Release live | PASS (health stamp 2026-12-03T05-52-44-817Z, new bundle hash) |
| Page loads | FAIL, BT11-1 |
| STAB2/MAN2/AUTO5, UI5, PLAY1, AUTO6, PERF1, CLOTH1 behaviour | UNVERIFIED (blocked) |
| Seeds 178642132 / -1533393147 runs, wall-seconds per 1000 sim s, year 5+ | NOT RUN |
| UI5 layout measurements | NOT RUN |
