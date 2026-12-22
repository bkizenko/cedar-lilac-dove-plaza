# Third-party licenses and release checklist

21 December 2026 • inspected Mac workspace at `decefa0` • local evidence index

**Release concern.** The workspace contains more than the local Git history. At inspection, `git ls-files` returned the three axe recordings and their credit, but did not list the seven MP3s, most of the license folder, `package.json`, `package-lock.json`, `ASSET_MANIFEST.md` or `THIRD_PARTY_ASSETS.md`. Those files exist here. A fresh clone of this exact local history alone cannot be assumed to reproduce the build or its notices. Check the intended source archive and generated release separately. Do not publish missing files automatically.

This is an inventory of the evidence available here. It does not assign rights to inherited code or art, replace upstream license texts, or certify a complete distribution. Resolve ambiguous entries before a public release.

## Changes under review

- The default [campaign soundtrack](../src/game/hearthSong.ts) is an original, locally synthesized arrangement. It imports no media. The archived recordings below remain in the workspace. Retain their notices wherever the recordings ship.

- Commit `decefa0` added programmatic news cues, dispatch logic, regional products, starting locations, household guidance, discovery and styling. Its paths show no imported media or new dependency manifest. The *Far bank* notification phrase is locally authored logic in [momentAudio.ts](../src/game/momentAudio.ts). It uses the existing effects bus. No third-party sample or code was taken from the eight projects reviewed in [audio research](research/audio.md).
- Existing Lucide icons are still used in [MomentCard](../src/ui/hearth/MomentCard.tsx). Product decisions, geometry and game systems keep their existing ownership. The news cards and the [mix changes](AUDIO_DIRECTION.md) add no new recording license.
- The research papers, upstream implementations, external examples and prospective packs discussed in this folder are references. A link does not grant permission to redistribute the target. Each later implementation that adds packages, assets, source, snippets or derivatives needs its own entry tied to the actual change.

The fourteen [people previews](../public/peoples/) are rendered locally from Hearthwild meshes and procedural materials. The offline generator uses the PNG encoder already bundled with the development dependency Playwright. No encoder ships in the game client. The review images and diagnostic scripts stay outside the runtime bundle.

## Local model review

[Hearthwild-Model-Room.html](Hearthwild-Model-Room.html) includes bundled Three.js 0.185.1 and its GLTFLoader, OrbitControls, BufferGeometryUtils and required modules. The full MIT license from node_modules/three/LICENSE is embedded under the gallery footer. The [build script](../scripts/diagnostics/art-review.mjs) packages original local studies and screenshots. No model-room assets load in the actual game.

## Recordings

### Kevin MacLeod • Incompetech

The seven files listed below are credited to **Kevin MacLeod ([incompetech.com](https://incompetech.com/))** under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Keep title, creator, source, license link and any change note with redistributed copies. Existing [Controls and music credits](../src/ui/PlayTools.tsx) list all seven titles. Confirm they remain reachable from the player-facing menu before release. The [composer licensing page](https://incompetech.com/music/royalty-free/licenses/) describes the free credit option.

[THIRD_PARTY_ASSETS.md](../THIRD_PARTY_ASSETS.md) records source URLs, identifiers and historical use. Local evidence includes [the original catalog](../public/licenses/music-catalog.json), [licensing capture](../public/licenses/incompetech-license-evidence.html), [piano catalog](../public/licenses/piano-catalog.json) and [piano capture](../public/licenses/piano-license-evidence.html). The existing record describes unmodified MP3s with gain and transitions applied in playback. Six local digests match that record. The table also establishes a local digest for *At Rest*, which lacks one in the prior record. A local digest only establishes file identity.

| Title | Incompetech ISRC | Archived role in [music.ts](../src/game/music.ts) |
|---|---|---|
| Meditation Impromptu 01 | USUAN1100163 | Peaceful piano |
| Evening Fall (Harp) | USUAN1100236 | Winter and interludes |
| Folk Round | USUAN1100357 | Autumn, developed summers and trade |
| Five Armies | USUAN1100875 | Visible combat |
| Celtic Impulse | USUAN1100297 | Alternate palette |
| Atlantean Twilight | USUAN1100322 | Alternate palette |
| At Rest | USUAN1100748 | Present in public files, outside the six archived track entries |

### Sheyvan • axe strikes

[Sheyvan, Freesound recording 476113](https://freesound.org/people/Sheyvan/sounds/476113/) via [Luanti Minetest Game default sounds](https://github.com/luanti-org/minetest_game/blob/master/mods/default/README.md) • [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) • local [woodcutting record](../public/licenses/woodcutting.txt). That upstream credits file names Sheyvan and the matching choppy series. The local names are `axe-1.ogg` through `axe-3.ogg`. No rights are inferred for unrelated sounds in the upstream collection. The receipt documents the rename, while a byte comparison against the upstream OGG files has not been performed.

### Local audio fingerprints

Paths are relative to `public/audio`. Hashes use SHA-256.

| File | SHA-256 |
|---|---|
| `at-rest.mp3` | `ec30f84d2acd6ddaefbb16246b050ba89e26e7396a2d48d7e0d0eccaff51f141` |
| `atlantean-twilight.mp3` | `a3ad327aa9661d95ab701860e5583dac2a59b710af6d204316ff6043ee7205d3` |
| `celtic-impulse.mp3` | `25db9b02ceb9875234f323cc89d38dcdbff2f0bb232d1dd0f662aa9ca5eddd8f` |
| `evening-fall-harp.mp3` | `7899334b322d0b651801c3f2f0c70adb4704871863ca6fa2de1f0d84f593ee65` |
| `five-armies.mp3` | `f56746c90756db04675a80ebd29e22253177a6fcc16f56602da62af9eae8d733` |
| `folk-round.mp3` | `b4e6aa7d67bb05a269b6f916662355358b6e849d29b81f5185f211a31fdb8051` |
| `meditation-impromptu-01.mp3` | `ac1332a12fe020cbeee206c7f33a82e29109d5ce63636e3302454e3bdfc36187` |
| `sfx/axe-1.ogg` | `04fbc08a6a1f1c292975022512c70382ba50361b1484142718042aa5b0110c5d` |
| `sfx/axe-2.ogg` | `33353ac9bde8eca97960baa250e59c8f482f03999b363a9c4dd2baa6fbc7e202` |
| `sfx/axe-3.ogg` | `0375363e545b8f6b7a1bde99f9d43987ed4178d53500037d577b541c9b634019` |

## Visual assets and fonts

- [ASSET_MANIFEST.md](../ASSET_MANIFEST.md) describes procedural meshes and acquisition candidates. It is a production specification. No GLB, glTF or WOFF payload was found in the public tree. Kenney Nature Kit is a candidate only. The project lists branding as inherited. Verify the provenance of `public/og.jpg`, `public/x-banner.jpg`, `public/favicon.svg` and `public/__grok/icon-180.png` before republishing. A procedural mesh or inherited image is not automatically CC0.
- [The page shell](../src/routes/__root.tsx) requests Cormorant Garamond and Outfit via Google Fonts. The upstream notices identify the [Cormorant Project Authors](https://github.com/google/fonts/blob/main/ofl/cormorantgaramond/OFL.txt) and [Outfit Project Authors](https://github.com/google/fonts/blob/main/ofl/outfit/OFL.txt), each under SIL Open Font License 1.1. If vendoring, retain the exact license for each downloaded family and check reserved names before modifications. Local font files were not added in this review.
- Lucide React 0.510.0 is labeled ISC in the lock. Its installed `node_modules/lucide-react/LICENSE` also identifies Feather-derived portions by Cole Bemis under MIT. Preserve that full file and applicable Feather notices with shipped icons. A single metadata label misses that history.

## Software

[package.json](../package.json) declares 52 dependencies and 20 development dependencies here. [package-lock.json](../package-lock.json) has 480 package records excluding the root. 333 lack the development-only marker and 147 carry it. These include platform alternatives, tools, server packages and transitive copies. Counts do not describe a browser bundle.

- [Storage codec](../src/game/storageCodec.ts) imports `three/examples/jsm/libs/fflate.module.js`. The installed module identifies fflate 0.8.2 by Arjun Barrett. Preserve the full [MIT notice](../public/licenses/fflate-0.8.2-LICENSE.txt) and [upstream version](https://github.com/101arrowz/fflate/blob/v0.8.2/LICENSE). The local release's static licenses folder contains this notice. The dependency rides inside Three.js and is easy to miss in a package-only scan.
- Three.js 0.185.1, React, React DOM, TanStack and Radix carry MIT labels. Preserve applicable copyright and license text from each resolved package. Inspect vendored examples separately. For Apache-2.0 components such as PGlite, retain the corresponding license and review their notice files and any bundled native or WASM components.
- Transitive records include MPL-2.0 for Lightning CSS variants, CC-BY-4.0 for caniuse-lite, Python-2.0 for argparse, and MIT AND ISC for victory-vendor. Trace actual delivery and modifications before deciding which notices or source files accompany each distribution. Build-time use and end-user distribution may differ.
- This index does not contain the full transitive notices. Generate a notice bundle from the resolved client, worker, server and desktop graphs for the actual artifact. Validate uncommon licenses, nested licenses and modified-file obligations before shipping. Keep license evidence available offline with any downloadable game.

### Direct lock entries

These lists reflect lock metadata. The installed package text governs intake review. Each entry names an exact resolved version.

**dependencies**

- **Apache-2.0** — `@electric-sql/pglite@0.5.8`, `class-variance-authority@0.7.1`
- **ISC** — `lucide-react@0.510.0`
- **MIT** — `@hookform/resolvers@5.9.1`, `@radix-ui/react-accordion@1.2.20`, `@radix-ui/react-alert-dialog@1.1.23`, `@radix-ui/react-avatar@1.2.6`, `@radix-ui/react-checkbox@1.3.11`, `@radix-ui/react-collapsible@1.1.20`, `@radix-ui/react-dialog@1.1.23`, `@radix-ui/react-dropdown-menu@2.1.24`, `@radix-ui/react-label@2.1.15`, `@radix-ui/react-popover@1.1.23`, `@radix-ui/react-progress@1.1.16`, `@radix-ui/react-radio-group@1.4.7`, `@radix-ui/react-scroll-area@1.2.18`, `@radix-ui/react-select@2.3.7`, `@radix-ui/react-separator@1.1.15`, `@radix-ui/react-slider@1.4.7`, `@radix-ui/react-slot@1.3.3`, `@radix-ui/react-switch@1.3.7`, `@radix-ui/react-tabs@1.1.21`, `@radix-ui/react-toggle@1.1.18`, `@radix-ui/react-toggle-group@1.1.19`, `@radix-ui/react-tooltip@1.2.16`, `@tailwindcss/vite@4.3.3`, `@tanstack/react-query@5.102.8`, `@tanstack/react-router@1.170.32`, `@tanstack/react-start@1.168.49`, `@tanstack/react-table@8.21.3`, `@tanstack/router-plugin@1.168.35`, `better-auth@1.6.30`, `clsx@2.1.1`, `cmdk@1.1.1`, `date-fns@4.4.0`, `jose@6.2.9`, `kysely@0.28.17`, `pg@8.23.0`, `react@19.2.8`, `react-day-picker@9.14.0`, `react-dom@19.2.8`, `react-hook-form@7.87.0`, `react-resizable-panels@4.12.3`, `recharts@2.15.4`, `sonner@2.0.8`, `tailwind-merge@3.6.0`, `tailwindcss@4.3.3`, `three@0.185.1`, `tw-animate-css@1.4.0`, `vaul@1.1.2`, `zod@4.5.4`, `zustand@5.0.15`

**devDependencies**

- **Apache-2.0** — `playwright@1.62.1`, `typescript@5.9.3`
- **MIT** — `@eslint/js@9.39.5`, `@types/node@22.20.1`, `@types/pg@8.23.1`, `@types/react@19.2.18`, `@types/react-dom@19.2.5`, `@types/three@0.185.4`, `@vitejs/plugin-react@5.2.0`, `eslint@9.39.5`, `eslint-config-prettier@10.1.8`, `eslint-plugin-prettier@5.5.6`, `eslint-plugin-react-hooks@5.2.0`, `eslint-plugin-react-refresh@0.4.26`, `globals@15.15.0`, `nitro@3.0.260610-beta`, `prettier@3.9.6`, `typescript-eslint@8.69.0`, `vite@8.2.2`
- **MPL-2.0** — `lightningcss@1.33.0`

## Intake for future changes

1. Identify the exact path, author, upstream version or revision, original URL and retrieval date. Keep a digest, the license text or dated capture, modified-file record and any attribution wording. Keep the original separate from an optimized export.
2. Distinguish reference, independent implementation, port, copied code, vendored binary, raw media and derivative. Check every nested asset, font, demo recording and vendored library. A project's software license alone does not clear its example media.
3. Prefer the project's free options with clear commercial and redistribution terms. [CC0](https://creativecommons.org/publicdomain/zero/1.0/) is a useful starting point. For [CC BY](https://creativecommons.org/licenses/by/4.0/), retain attribution, the license link and modification information. Check voices, identities, logos, trademarks and third-party content separately. Defer ambiguous terms or conflicts with the intended distribution.
4. Verify what the web client exposes as loose downloadable files. Check both source repository and release distribution. Record the exact player-visible credit location and test it offline. A free download alone does not establish redistribution rights.
5. Before tagging a release, use a clean source copy. Confirm every referenced file exists, verify hashes, run the smoke checks, inspect the built credits and notices, and record who verified the package. A private local test cannot clear a later public build.

| Increment | Source, version and owner | Files and changes | Terms and evidence | Credit and distribution | Verified by / date |
|---|---|---|---|---|---|
| Future intake | Record URL and revision | Record original and optimized paths | Preserve exact terms and digest | Record menu, notices and raw-file constraints | Pending |
