# Steam publish plan

Status date: 2026-12-01. Scope: research only. No accounts were created, nothing was paid, no game source was touched.

Sourcing rule used throughout: every fact carries a link to a primary source (Valve Steamworks docs, Steam store pages, USPTO, Electron/Tauri docs). Anything I could not trace to a primary source is marked **[UNVERIFIED - needs research]** or left out. Page contents were read through a summarizing fetch tool, not a raw browser, so exact wording should be re-checked on the page before anyone relies on a number for money or legal decisions.

## BLUF

- Steam publishing is a $100-per-game fee plus identity, tax and bank paperwork, a store page, and two Valve reviews (store page, build). The fee is non-refundable and recoupable after the game reaches $1,000 adjusted gross revenue. [Steam Direct](https://partner.steamgames.com/steamdirect)
- Valve states fixed waits you cannot shorten: a waiting period between paying the fee and releasing (the two Valve pages disagree: 30 days vs 21 days, see section 1.2), and a public "coming soon" page for at least two weeks before release. [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding), [Steam Direct](https://partner.steamgames.com/steamdirect), [Coming Soon](https://partner.steamgames.com/doc/store/coming_soon)
- Friends as free beta testers: use Steam Playtest. It is free and has no separate store page, but signup lives on the main game's store page, so the main app (and so the fee) comes first. Password-protected beta branches and release-override keys are the other two routes. [Playtest](https://partner.steamgames.com/doc/features/playtest), [Testing on Steam](https://partner.steamgames.com/doc/store/testing)
- Rename before the store page goes through review. Valve: the game name cannot be changed once it has been through pre-release review. [Store Page](https://partner.steamgames.com/doc/store/page) Hearthwild should be replaced before that point; section 2 has 15 candidates.
- Packaging: a three.js game must ship as a native-launchable app. Steam's overlay docs say browser-based games are not supported; the documented workaround is embedding Chromium in a native app. [Overlay](https://partner.steamgames.com/doc/features/overlay) Electron (bundles Chromium) and Tauri (uses the OS webview) are the two options; tradeoffs in 1.6. Whether the Steam overlay works inside an Electron window is **[UNVERIFIED - needs research]** (Valve's page does not mention Electron).
- Pricing: six of the seven comparables below list at $19.99 to $39.99 base price; Age of Empires II DE is $34.99. A first-time indie sim from a new studio should treat the low end as the realistic anchor. Revenue figures are not given because I found no primary source for them: **[UNVERIFIED - needs research]**.
- Collision check: no exact-title match for any of the top 8 names surfaced in web-search results restricted to store.steampowered.com. This is a weak check (not Steam's own search box). The USPTO trademark search could not be run from here at all. Details in 2.3.

## 1. What it takes to ship a web-tech game on Steam

### 1.1 Steamworks partner signup and the app fee

- Sign the digital Non-Disclosure Agreement and Steam Distribution Agreement. [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- Enter legal first and last name and legal company name/form exactly as on bank and tax documents; no DBA or nickname. Individuals enter "Sole Proprietorship". [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- Pay the app fee: $100 per product (the Onboarding page says "$100 USD (or equivalent)"). Not payable with Steam Wallet, non-refundable. [Steam Direct](https://partner.steamgames.com/steamdirect), [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- Recoupment: the fee is recoupable "in the payment made after your product has at least $1,000.00 Adjusted Gross Revenue". [Steam Direct](https://partner.steamgames.com/steamdirect)
- Valve's revenue share percentage: **[UNVERIFIED - needs research]** (not on the pages I could read; it is in the Steam Distribution Agreement that Boris signs during onboarding).

### 1.2 Identity, tax, bank

- Identity verification with legal identification is part of onboarding. [Steam Direct](https://partner.steamgames.com/steamdirect)
- Tax questionnaire: US persons provide information similar to Form W-9; treaty-country persons similar to W-8BEN. Third-party verification takes 2 to 7 business days per the Onboarding page, and tax info cannot be changed until verification is complete. [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- Bank: routing number, account number, bank address. Account holder name must match the legal company name; if no business account exists, open one first. [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- Valve's stated paperwork timeline: "between 15-30 days to complete". [Steam Direct](https://partner.steamgames.com/steamdirect)
- Post-fee waiting period before release: the Onboarding page says 30 days from fee payment until you can release; the Steam Direct page says 21 days. Valve's own pages disagree, so treat the longer figure as the planning fact and confirm inside Steamworks after paying. [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding), [Steam Direct](https://partner.steamgames.com/steamdirect)

### 1.3 Store page requirements and assets

- Create the app in Steamworks, finish the checklist ("Your Store Presence"), click "Mark As Ready For Review", wait for approval, then click "Post as Coming Soon". [Coming Soon](https://partner.steamgames.com/doc/store/coming_soon)
- Coming soon page must be live "at least two weeks before releasing". [Coming Soon](https://partner.steamgames.com/doc/store/coming_soon)
- Required art: header capsule 920x430, small capsule 462x174, main capsule 1232x706, vertical capsule 748x896, at least 5 screenshots at 1920x1080 minimum 16:9 (gameplay only; mark at least four as suitable for all ages). Page background 1438x810 is optional. [Graphical Assets](https://partner.steamgames.com/doc/store/assets/standard)
- Library assets and community assets are also required for Playtest and release. [Library Assets](https://partner.steamgames.com/doc/store/assets/libraryassets) (sizes not read; **[UNVERIFIED - needs research]**)
- A gameplay trailer is "strongly recommended". [Coming Soon](https://partner.steamgames.com/doc/store/coming_soon)
- Store description rules: English game name, complete description with no prices or time-based references, accurate content survey answers. No links to other websites in the description, no imagery imitating Steam UI. [Review Process](https://partner.steamgames.com/doc/store/review_process), [Store Page](https://partner.steamgames.com/doc/store/page)
- Reviewed fields also include content survey and AI survey answers, system requirements, support info, developer/publisher names and tags. [Review Process](https://partner.steamgames.com/doc/store/review_process)
- Name is locked after pre-release review. [Store Page](https://partner.steamgames.com/doc/store/page)
- Publishing store data moves it to Steam's public servers where it may be scraped, even for unreleased apps. [Store Page](https://partner.steamgames.com/doc/store/page)

### 1.4 Build upload (SteamPipe)

Source: [Uploading to Steam](https://partner.steamgames.com/doc/sdk/uploading).

1. In Steamworks: define launch options, create depots, publish, add depots to a package (for example Developer Comp) so your account owns them.
2. Build account needs "Edit App Metadata" and "Publish App Changes To Steam" permissions.
3. SDK `tools/ContentBuilder`: `content` (game files), `scripts` (VDF), `output`, and a `builder` folder holding `steamcmd`.
4. Write an app build script (AppID, Desc, ContentRoot, BuildOutput, Depots) and a depot build script (DepotID, FileMapping).
5. Run: `steamcmd +login <account> +run_app_build ..\scripts\app_build_<id>.vdf +quit`. For CI, log in once interactively so the login token is saved.
6. Set the build live. A beta branch can be set live from the script or web UI; the default branch can only be set live in the App Admin panel.
7. Setting a build live for a released app needs a phone number or the Steam Mobile App on the build account.

Orchestrator-friendly: steps 3 to 5 can be scripted once Boris supplies a build account. Credentials must never go in the repo.

### 1.5 Testing with friends: Playtest vs beta branches vs keys

| Route | Needs store page? | Needs paid app? | Notes | Source |
|---|---|---|---|---|
| Steam Playtest | No dedicated page; signup appears as a section on the main game's store page. Playtest is a child app of the main game. | Main app must exist. Playtest itself is "a completely free feature". The Playtest docs do not state whether the $100 fee must already be paid; the child app hangs off the main app. **[UNVERIFIED - needs research]** | Valve calls it the preferred option for closed betas. Playtest review checklist covers capsule images and icons; it still requires completing the release process including build review. Limited signup grants access in batches; Friend Invites allow 1, 2 or 3 invites per player. | [Playtest](https://partner.steamgames.com/doc/features/playtest), [Testing](https://partner.steamgames.com/doc/store/testing) |
| Password-protected beta branch | The branches page does not say a store page or release is required. | Needs the app (and depot ownership via a package). | Testers opt in under Properties > Game Versions & Betas and must know the password. Players need a license for the app, so they still need a key or Dev Comp. | [Branches](https://partner.steamgames.com/doc/store/application/branches) |
| Release State Override keys | Valve recommends a Coming Soon page for this process. | Needs the app. | Generally limited to about 2,500 total, case-by-case. Never sell. First-time developers must wait three weeks after creating an AppID before requesting keys. | [Keys](https://partner.steamgames.com/doc/features/keys), [Testing](https://partner.steamgames.com/doc/store/testing) |
| Dev Comp keys | No | Needs the app | For people on the developer side, not for distributing to customers. Valve: "Not for basic testing" (Developer Autogrant, devcomp). Also lifts new-account limits when activated. | [Keys](https://partner.steamgames.com/doc/features/keys), [Testing](https://partner.steamgames.com/doc/store/testing) |

Practical read: every Steam route needs an AppID, so the fee comes before any Steam-hosted friend beta. If friends need to play sooner, host the existing browser build outside Steam (that is how the game runs today).

### 1.6 Packaging a three.js game: Electron vs Tauri

- Steam overlay: "browser-based games are not supported"; Valve's suggested workaround is embedding Chromium in a native app, noting partners often use CEF and calling it "not an easy task". Overlay supports DirectX 7-12, OpenGL, Metal and Vulkan and is disabled in software-rasterized games. `SteamAPI_Init` must run before the graphics device is created. [Overlay](https://partner.steamgames.com/doc/features/overlay) Electron is not mentioned on that page. **[UNVERIFIED - needs research]** whether the overlay hooks an Electron or Tauri window.
- Electron: bundles its own Chromium. Docs recommend Electron Forge for packaging; manual packaging is also supported (an `app` folder or `app.asar` placed in Electron's resources directory). [Application Distribution](https://www.electronjs.org/docs/latest/tutorial/application-distribution)
- Tauri v2: uses the OS webview. Windows: WebView2 (Chromium-based, preinstalled on Windows 11, installer ensures it on older). macOS: WKWebView. Linux: webkit2gtk, version depends on the distro. [Webview Versions](https://v2.tauri.app/reference/webview-versions/) Implication for a WebGL game: rendering behavior differs per platform, and Linux/Steam Deck uses whatever WebKitGTK is present, so Electron's single known Chromium is the lower-risk way to keep three.js behavior identical to what is tested today. This is a judgment from those two docs, not a Valve statement.
- Steamworks API from JavaScript (achievements, cloud, overlay init): Valve's documented API is the native Steamworks SDK. The `steamworks.js` wrapper is a third-party project and I found no primary Valve/Electron/Tauri source for it. **[UNVERIFIED - needs research]** (check its repository and license before depending on it).
- Saves: Steam Cloud has two modes. Auto-Cloud needs no code: list file groups (root, subdirectory, pattern, OS) and Steam syncs at launch and exit. The Cloud API (ISteamRemoteStorage) needs code. Developers set "Byte quota per user" and "Number of files allowed per user". A single write call is capped at 100MB. After publishing allow up to 10 minutes. [Steam Cloud](https://partner.steamgames.com/doc/features/cloud) Auto-Cloud fits a wrapper that saves JSON to a known user-data directory; the game's current browser storage (localStorage or IndexedDB) would need to move to files first.
- Achievements: defined in Steamworks App Admin; games start with a limit of 100. Calls are `SetAchievement` then `StoreStats` on `ISteamUserStats`. Before release you cannot see earned achievements in Community or library, so the game needs its own display. [Stats and Achievements](https://partner.steamgames.com/doc/features/achievements)

### 1.7 System requirements and performance targets

- System requirements are a reviewed store page field. [Review Process](https://partner.steamgames.com/doc/store/review_process)
- Valve gives no universal minimum spec. Steam Deck Verified performance bar: playable framerate, stated as 30fps at 800p on Deck (and 30fps at 1080p on Steam Machine). [Steam Deck compat](https://partner.steamgames.com/doc/steamhardware/compat)
- Specific CPU/RAM/GPU figures for this game: must be measured from the real build. **[UNVERIFIED - needs research]** (no number exists yet).

### 1.8 Steam Deck verification basics

Source: [Steam Deck and Steam Machine Compatibility Review](https://partner.steamgames.com/doc/steamhardware/compat).

- Badges: Verified, Playable, Unsupported, Unknown.
- Verified needs: full controller support on the Deck's physical controls with the default config reaching all content; glyphs matching the input; text entry via the Steamworks keyboard API or controller-friendly built-in entry; display at a supported resolution, preferably 1280x800; text at least 9px tall at 1280x800 (12px recommended); 30fps at 800p; no unsupported-hardware warnings; launchers fully controller-navigable.
- Windows-only games run via Proton; blocking Proton bugs mean Unsupported. The page does not mention Electron, Chromium or web components.
- A standard build review must be completed before a compatibility review. Partners can request one via the Steam Hardware Compatibility Review link, offered to a limited set of partners.
- For an RTS with a mouse-heavy UI, controller support is the largest work item. Playable (not Verified) is acceptable for a first release and needs no controller work to avoid a block, but text-size and launcher rules still matter.

### 1.9 Review process and Valve's release rules

- Order: complete the store page and build checklists, submit the store page first, then the build. [Releasing](https://partner.steamgames.com/doc/store/releasing)
- Build must be "mostly final" on the default branch and contain all features described on the store page. [Releasing](https://partner.steamgames.com/doc/store/releasing)
- Stated review times (Valve's pages are not consistent): store page review "typically takes 3-5 business days" [Releasing](https://partner.steamgames.com/doc/store/releasing); submit at least 7 days before wanted live [Releasing](https://partner.steamgames.com/doc/store/releasing) or 7 business days [Review Process](https://partner.steamgames.com/doc/store/review_process); store page and build review "between 1-5 days" [Steam Direct](https://partner.steamgames.com/steamdirect). Plan on the most conservative statement.
- Build must have been played through Steam for five minutes within the past 7 days (or since last upload if older). Must be a Release configuration, a full (not demo) build, with a working launch option for each listed platform. [Review Process](https://partner.steamgames.com/doc/store/review_process)
- Policy: no in-game review prompts, no intrusive ads, only Steam Wallet for in-app purchases. Features listed (Cloud, achievements, Workshop, Steam Input) must work in the build. [Review Process](https://partner.steamgames.com/doc/store/review_process)
- Release is manual: click "Release App", "Publish Now", "Release Now". You need "Publish app changes to Steam" and "Manage pricing and discounts" permissions. [Releasing](https://partner.steamgames.com/doc/store/releasing)
- If the release date is within 14 days of the page going live, changing it requires contacting Valve. [Release Options](https://partner.steamgames.com/doc/store/types)
- Early Access is an option; the two-week Coming Soon minimum still applies. [Release Options](https://partner.steamgames.com/doc/store/types)
- Pricing rules at release: no price changes for 30 days after release; after any price increase there is a 30-day period with no new discounts. [Pricing](https://partner.steamgames.com/doc/store/pricing?language=german) (read in German, English summary)

## 2. Name candidates

Constraints from Boris: Hearthwild is disliked, First Fire is liked somewhat, "Dawn" is crowded, do not copy "Legatum". Theme: village to empire sim, fire/hearth, many settlements, languages, seasons.

### 2.1 Fifteen original candidates

1. Emberfold
2. Kindlemark
3. Thousand Hearths
4. Hearthspan
5. Cairnfire
6. Firetongue
7. Embertide
8. Wickfire
9. Tinderfold
10. Brandreach
11. Ashkindle
12. Hearthward
13. Emberspan
14. Kindlewold
15. Many Hearths

Rationale in one line each for the top 8: Emberfold (settlements folding into an empire; ember = first fire), Kindlemark (a mark left by kindling; maps to territory), Thousand Hearths (many settlements, plain English), Hearthspan (one hearth growing across a span of lands and years), Cairnfire (boundary cairns plus fire), Firetongue (fire plus languages), Embertide (seasons and tides of civilization), Wickfire (wick = the small start).

### 2.2 What I searched

Method: web search restricted to the domain store.steampowered.com, one query per name ("<name> game"; "Thousand Hearths" bare). Records what titles come back. This is a general web search engine limited to that domain, not Steam's own search box.

### 2.3 Collision findings (top 8)

| Name | Exact title on Steam in results? | Nearest similar titles returned | Verdict |
|---|---|---|---|
| Emberfold | No | [Emberfall](https://store.steampowered.com/app/3301890/Emberfall/), [Ember Folks](https://store.steampowered.com/app/4670160/Ember_Folks/), [Emberbound](https://store.steampowered.com/app/4634770/Emberbound/), [Ember Fall](https://store.steampowered.com/app/3628840/Ember_Fall/), [Embervale](https://store.steampowered.com/app/2364430/Embervale/) | The "Ember-" prefix is crowded; Emberfall/Ember Fall is one letter away. Weakest on confusion risk. |
| Kindlemark | No | [Kindling](https://store.steampowered.com/app/3961820/Kindling/), [The Kindling](https://store.steampowered.com/app/3960940/The_Kindling/), [Enkindle](https://store.steampowered.com/app/2809110/Enkindle/), [Cursemark](https://store.steampowered.com/app/3219180/Cursemark/) | No exact match; "Kindling" nearby but distinct. |
| Thousand Hearths | No | [FarHearth](https://store.steampowered.com/app/2787730/FarHearth/), [Hearth](https://store.steampowered.com/app/3870230/Hearth/), [Thousand Hells](https://store.steampowered.com/app/3794210/Thousand_Hells:_The_Underworld_Heists/), [Thousand Threads](https://store.steampowered.com/app/972770) | No exact match; "Hearth" titles exist (also part of why Hearthwild is weak). |
| Hearthspan | No | [Hearthlands](https://store.steampowered.com/app/336300/Hearthlands/), [Hearth and Hamlet](https://store.steampowered.com/app/4315040/Hearth_and_Hamlet/), [HearthFall](https://store.steampowered.com/app/4584130), [Hearth](https://store.steampowered.com/app/3870230/) | No exact match; Hearth- family crowded, and Hearthlands/Hearth and Hamlet are settlement-flavored. |
| Cairnfire | No | [Cairn](https://store.steampowered.com/app/1588550/Cairn/), [A Cairn Tale](https://store.steampowered.com/app/2375640/A_Cairn_Tale/) | No exact match; distinct. |
| Firetongue | No | Unrelated "Fire ..." titles only (for example [Fire Tonight](https://store.steampowered.com/app/1188900/Fire_Tonight/)) | No exact match returned. |
| Embertide | No | [Ember & Tide](https://store.steampowered.com/app/5632120/), [Ebbtide](https://store.steampowered.com/app/4915700/Ebbtide/) | Ember & Tide is a near-identical title. Avoid. |
| Wickfire | No | [Witchfire](https://store.steampowered.com/app/3156770/Witchfire/) | Search engine auto-corrected to Witchfire, a well-known title one letter away. Avoid. |

Lowest apparent collision risk from this check: Cairnfire, Firetongue, Kindlemark, Thousand Hearths. Treat that as "no hit found in a limited check", not as cleared.

### 2.4 What I could and could not check

Could do:
- Domain-restricted web search against store.steampowered.com for all 8 names (results above).
- Read USPTO's own guidance on how to search: use tmsearch.uspto.gov, check marks that look alike, sound alike or mean the same, try wildcard and alternate spellings, only live marks block registration, and a search "can't give you a clear-cut answer about whether your trademark can be registered". [USPTO federal trademark searching](https://www.uspto.gov/trademarks/search/federal-trademark-searching), [USPTO search page](https://www.uspto.gov/trademarks/search)

Could not do:
- Steam's own search page (store.steampowered.com/search): the fetch was blocked by the tool's permission layer, so exact in-store search results were not seen. Unlisted, unreleased, delisted and "coming soon" apps may be missing from the web-search index.
- USPTO trademark search (tmsearch.uspto.gov): blocked, and web search returned only USPTO help pages, not mark records. No trademark records were checked for any name. The trademark status of all 15 names is **[UNVERIFIED - needs research]**. Boris (or a trademark attorney, which USPTO recommends for complex searches) must run each finalist at tmsearch.uspto.gov, including similar-sounding spellings and related goods and services (video game software, downloadable games).
- Domain names, social handles, non-US trademark offices (EUIPO and others), and other storefronts (itch.io, Epic, GOG).

## 3. Pricing: comparables on Steam

List (base) price read from each Steam store page. Sale prices shown on pages are ignored. Pages were fetched on the status date.

| Game | Base price (USD) | Notes from the page | Store page |
|---|---|---|---|
| Banished | $19.99 | no discount shown | https://store.steampowered.com/app/242920/Banished/ |
| Against the Storm | $29.99 | on sale at fetch time | https://store.steampowered.com/app/1336490/Against_the_Storm/ |
| Going Medieval | $29.99 | had Early Access from Jun 1, 2021; full release Mar 17, 2026 | https://store.steampowered.com/app/1029780/Going_Medieval/ |
| Farthest Frontier | $34.99 | Early Access Aug 9, 2022; full release Oct 23, 2025 | https://store.steampowered.com/app/1044720/Farthest_Frontier/ |
| RimWorld | $34.99 | on sale at fetch time | https://store.steampowered.com/app/294100/RimWorld/ |
| Age of Empires II: Definitive Edition | $34.99 | on sale at fetch time | https://store.steampowered.com/app/813780/Age_of_Empires_II_Definitive_Edition/ |
| Manor Lords | $39.99 | page listed as an Early Access game at fetch time | https://store.steampowered.com/app/1363080/Manor_Lords/ |

Reading: the village/colony cluster sits between $19.99 and $39.99. Valve's pricing page says to base prices on market research such as comparable games and reviews, not simply undercut. [Pricing](https://partner.steamgames.com/doc/store/pricing?language=german)

Valve pricing rules that affect launch: prices must be set per currency (37 currencies listed), and unset currencies cannot buy; Valve reviews initial prices, usually within 1 to 2 business days; no price change for 30 days after release; a price increase blocks new discounts for 30 days (so raising the price at launch means no launch discount); paywalls and paid advertising are not supported but free demos are allowed. [Pricing](https://partner.steamgames.com/doc/store/pricing?language=german)

Revenue per copy, sales estimates and wishlist-to-sales conversion: **[UNVERIFIED - needs research]** (no primary source; deliberately omitted).

Free-to-play note: free products cannot request Steam keys by default. [Keys](https://partner.steamgames.com/doc/features/keys)

## 4. Dependency-ordered checklist: feature-complete to release

Order is by dependency only. No durations. Valve-stated waits are quoted where they gate a step.

Legend: **O** = orchestrator can do; **B** = only Boris can do (identity, money, legal, accounts).

### A. Before any Steam account exists

1. **B** Confirm with the appropriate ethics/outside-activity authority whether a federal employee may publish and earn from a commercial game, and whether a company is needed. (I have no primary source on this; **[UNVERIFIED - needs research]**.)
2. **B** Decide legal seller: individual (Sole Proprietorship) or company. If company, form it and open a business bank account. [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
3. **B** Pick the final name from section 2 shortlist.
4. **B** (or attorney) Run USPTO search for finalists at tmsearch.uspto.gov; decide whether to file.
5. **O** Re-run Steam-store and web collision checks on the finalist with Boris's search access; check domain and handles.
6. **O** Rename the game in code, repo, UI strings and assets (source change, so done only after Boris approves the name; not part of this task).

### B. Technical groundwork that does not need Steam

7. **O** Choose wrapper (Electron vs Tauri) with a test of three.js rendering on Windows; build a wrapper that launches the existing game offline.
8. **O** Move saves from browser storage to files in a per-user directory (enables Auto-Cloud).
9. **O** Define achievements list and the in-game achievement display (needed because earned achievements are not visible before release).
10. **O** Controller and Steam Deck work: text size at 1280x800, no launcher, controller navigation (only if Verified is a goal).
11. **O** Measure performance on a low-end machine to produce real system requirements (30fps at 800p is the Deck bar).
12. **O** Produce store assets from game renders: capsules (920x430, 462x174, 1232x706, 748x896), at least 5 gameplay screenshots at 1920x1080, library/community assets, trailer (strongly recommended).
13. **O** Draft store description (no prices, no external links), tags, content survey and AI survey answers, system requirements, EULA/support links.

### C. Accounts, money, legal (gates all Steam-hosted steps)

14. **B** Create the Steamworks partner account and sign the NDA and Steam Distribution Agreement.
15. **B** Enter legal name and company info exactly as on bank/tax documents.
16. **B** Complete identity verification and the tax questionnaire (W-9 or W-8BEN).
17. **B** Enter bank details (account holder name must match legal name).
18. **B** Pay the $100 app fee. Starts Valve's post-fee waiting period (30 days per Onboarding; 21 days per Steam Direct; confirm in Steamworks). [Steam Direct](https://partner.steamgames.com/steamdirect)
19. **B** Create the app in Steamworks; grant the orchestrator's build account only the permissions it needs ("Edit App Metadata", "Publish App Changes To Steam"). Keep "Manage pricing and discounts" and the release click with Boris.

### D. Steam-hosted build, store page, beta

20. **O** Create depots and packages, write SteamPipe VDF scripts, upload a build to a beta branch with `steamcmd`. [Uploading](https://partner.steamgames.com/doc/sdk/uploading)
21. **O** Integrate Steamworks API (cloud, achievements) in the wrapper after verifying the wrapper library (see 1.6, **[UNVERIFIED - needs research]**).
22. **O** Fill in the store page in Steamworks from the drafts in step 12-13 and complete the checklist.
23. **B** Review final store page text, name, and content survey answers (legal declarations are his).
24. **B** Click "Mark As Ready For Review" and, once approved, "Post as Coming Soon". Name is locked after pre-release review. [Store Page](https://partner.steamgames.com/doc/store/page) Coming soon must run at least two weeks before release. [Coming Soon](https://partner.steamgames.com/doc/store/coming_soon)
25. **O** Create the Steam Playtest child app and its required capsule/community assets; enable signups in the main store page's Special Settings; tell friends to sign up. [Playtest](https://partner.steamgames.com/doc/features/playtest) Alternative for named friends: password-protected branch or Release State Override keys (first-time developers wait three weeks after AppID creation to request keys). [Keys](https://partner.steamgames.com/doc/features/keys)
26. **B** Approve and grant playtest batches (Steam picks players at random from the signup pool); friends are asked for feedback.
27. **O** Triage feedback, fix bugs, upload new builds to the beta branch.

### E. Release gates

28. **O** Upload a mostly-final build to the default branch containing every feature on the store page; Release configuration; verify install and launch through Steam; play it through Steam for five minutes within 7 days of submission. [Review Process](https://partner.steamgames.com/doc/store/review_process) (setting the default branch live is done in App Admin, a Boris-permission click.)
29. **B** Set price and regional pricing (37 currencies) and submit for pricing review. [Pricing](https://partner.steamgames.com/doc/store/pricing?language=german)
30. **B** Submit store page, then build, for review; respond to Valve feedback. [Releasing](https://partner.steamgames.com/doc/store/releasing)
31. **O** Fix review feedback in the build and re-upload.
32. **B** Optional: request Steam Deck compatibility review if Valve offers it to this account. [Steam Deck compat](https://partner.steamgames.com/doc/steamhardware/compat)
33. **B** Confirm all waits are met: post-fee waiting period elapsed, Coming Soon live at least two weeks, both checklists approved.
34. **B** Click "Release App", "Publish Now", "Release Now". [Releasing](https://partner.steamgames.com/doc/store/releasing)

### F. After release

35. **O** Monitor reviews, crash reports, and ship patches through the default branch.
36. **B** Pricing changes and discounts (note: 30 days of no price changes after release; no discounts for 30 days after a price increase). [Pricing](https://partner.steamgames.com/doc/store/pricing?language=german)

## 5. Open items (all marked UNVERIFIED above)

- Steam revenue share percentage (Steam Distribution Agreement text).
- Whether the Playtest child app requires the main app's $100 fee to already be paid.
- Library asset sizes.
- Whether the Steam overlay works in an Electron or Tauri window.
- Third-party `steamworks.js` status and license.
- USPTO trademark status of every candidate; Steam's own search-box results.
- Whether a federal employee needs approval to run a commercial game business.
- Which of Valve's conflicting numbers is current (30 vs 21 days post-fee; 3-5 business days vs 1-5 days review).
- Sales or revenue expectations.
