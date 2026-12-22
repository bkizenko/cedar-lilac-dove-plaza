# Local release workflow

Use the existing Hearthwild game at http://127.0.0.1:8126/ for rapid iterations.

## Default for gameplay work

1. Read the existing implementation and the relevant roadmap section. Use the agreed design and the latest integrated baseline.
2. Implement a coherent change directly in the game. Keep simulation ownership and save compatibility intact.
3. Commit just the intended source changes. Do not commit saves or unrelated workspace files.
4. Run `node scripts/local-publish.mjs` with Node 22 and the existing dependencies. Use the repository root as the working directory.
5. Report what actually shipped and continue implementation.

The local publisher builds a single production client using Vite. It evaluates the actual client and worker bundles once, retains previous immutable assets and atomically switches the local play server to the completed release. The game keeps its existing browser origin, IndexedDB, save keys, save-before-update and resume behavior. A failed build or bundle load leaves the previous release running. The local shell mounts the same GameApp and includes the existing font and CSS styling.

Measured December 21: 5.12 seconds compilation and 7.7 seconds total publish, versus 51.16 + 20.94 + 19.58 seconds compilation for the previous complete TanStack/Nitro build. These are observed times, which vary with machine load. Local publishing does not validate the public site's SSR, authentication or database. Use the full existing production pipeline for public releases and changes to those systems.

## Work cadence

- Bundle related user-visible changes and publish once when they are usable.
- Reserve full regression suites for milestones, schema migrations or a concrete regression. Use focused checks for high-risk mechanics and a single bundle load check on each local release. Avoid rebuilding the same unchanged revision to repeat a passing check.
- Prefer the existing terrain, building, character and UI art systems. Add real game behavior and reuse visual conventions.
- Keep save protection. Never force a live village to reload if saving fails.
- Keep the existing production release and public hosting infrastructure separate from the local iteration loop. Never overwrite a working live version with an incomplete build.
- Send brief updates with shipped mechanics or verified blockers. Maintain the roadmap as the source of truth for remaining work.

The machine's RAM and CPU are shared with the game. Avoid multiple heavy build and typecheck processes competing with the player's running game. Use one publisher at a time.
