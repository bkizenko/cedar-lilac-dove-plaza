# Steam release checklist

BLUF: Nothing can be released until Boris (1) clears outside-business activity with his ethics office, (2) picks a final name that passes a USPTO search, and (3) pays the $100 app fee. Do the ethics check FIRST: it can change who owns the game and whether Boris can take revenue at all. Facts below cite Valve pages already read in `claude/STEAM-PUBLISH-PLAN.md`; items without a verified source are flagged. Phases carry no durations on purpose (Valve's own waiting-period figures disagree, see Phase 2).

## Phase 0. Federal employee gate (blocking)
- Boris is a federal employee (Treasury). Whether he may run a game business, publish on Steam and receive income, and whether prior approval or a disclosure filing is required, is **[UNVERIFIED - Source: Boris's agency ethics office / 5 CFR part 2635 subpart H on outside activities; not researched]**. Boris or his ethics office must check this. Do not create the Steamworks account, sign the Steam Distribution Agreement, or pay the fee before the answer.
- Same check for the Department of War role if the transition goes through, and for use of government time, equipment or knowledge (the game was built on personal time/equipment: confirm). **[UNVERIFIED - Source: ethics office]**
- Entity choice (individual "Sole Proprietorship" vs LLC) changes the legal name entered in Steamworks, which must match tax and bank documents exactly. [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)

## Phase 1. Name and trademark (before the store page; the name locks after pre-release review [Store Page](https://partner.steamgames.com/doc/store/page))
- Candidates to search: Cairnfire, Firetongue, Kindlemark, Thousand Hearths.
- Avoid: Legatum (per Boris), Wickfire (search engine auto-corrected to Witchfire), Embertide (near-identical Ember & Tide on Steam), any "Hearth-" prefix (crowded Hearth titles on Steam). Evidence: collision table in `claude/STEAM-PUBLISH-PLAN.md` section 2.3 (domain-restricted web search, a weak check).
- Run each finalist at https://tmsearch.uspto.gov. USPTO guidance: check marks that look alike, sound alike or mean the same; try alternate spellings; only live marks block registration; a search cannot guarantee registrability. [USPTO searching](https://www.uspto.gov/trademarks/search/federal-trademark-searching)
- Search goods/services: downloadable video game software, entertainment software. **[UNVERIFIED - Source: USPTO ID Manual, not read]** Record serial numbers and status in a table here.
- Not yet checked for any name: Steam's own search box, domain, social handles, EUIPO and other offices, other storefronts. Attorney review recommended by USPTO for complex searches.
- Decide whether to file a trademark application. **[UNVERIFIED - Source: USPTO fee schedule]**
- After the decision, follow `claude/NAME-CHANGE-PLAN.md`; keep old saves working.

## Phase 2. Steamworks account, identity, tax, bank
- Sign NDA and Steam Distribution Agreement; legal names exactly as on bank/tax documents. [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- Steam Direct fee: $100 per product, not payable with Steam Wallet, non-refundable, recoupable after the game reaches $1,000 adjusted gross revenue. [Steam Direct](https://partner.steamgames.com/steamdirect)
- Identity verification with legal ID. [Steam Direct](https://partner.steamgames.com/steamdirect)
- Tax questionnaire: US persons give information similar to W-9. Cannot edit until third-party verification finishes. [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- Bank account: account holder name must match the legal name. [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- Waiting period after paying the fee before release: Valve's Onboarding and Steam Direct pages disagree (30 vs 21 days). Plan on the longer and confirm in Steamworks after paying.
- Valve revenue share: **[UNVERIFIED - Source: Steam Distribution Agreement, read inside Steamworks]**.
- Tax on income (self-employment, state), and Valve withholding for foreign developers: **[UNVERIFIED - Source: IRS / Valve tax docs, not read]**.

## Phase 3. Store page
- Create app, finish "Your Store Presence" checklist, Mark As Ready For Review, then Post as Coming Soon; the Coming Soon page must be live at least two weeks before release. [Coming Soon](https://partner.steamgames.com/doc/store/coming_soon)
- Capsule art (sizes from [Graphical Assets](https://partner.steamgames.com/doc/store/assets/standard)):
  - [ ] Header capsule 920x430
  - [ ] Small capsule 462x174
  - [ ] Main capsule 1232x706
  - [ ] Vertical capsule 748x896
  - [ ] At least 5 gameplay screenshots, 1920x1080 or larger, 16:9; at least four marked suitable for all ages
  - [ ] Optional page background 1438x810
  - [ ] Library and community assets (sizes **[UNVERIFIED - Source: https://partner.steamgames.com/doc/store/assets/libraryassets]**)
- Trailer: gameplay trailer "strongly recommended". [Coming Soon](https://partner.steamgames.com/doc/store/coming_soon) Spec (length, resolution, format): **[UNVERIFIED - Source: Steamworks trailer docs, not read]**.
- Description: English name, no prices or time references, no links to other sites, no Steam-UI imitation; accurate content survey and AI survey. [Review Process](https://partner.steamgames.com/doc/store/review_process), [Store Page](https://partner.steamgames.com/doc/store/page)
- System requirements: reviewed field; measure on the real Electron build. [Review Process](https://partner.steamgames.com/doc/store/review_process)
- Age rating questionnaire: Steamworks has a content survey in the store checklist (Review Process above). Whether it also feeds IARC or regional ratings, and any per-country requirements: **[UNVERIFIED - Source: https://partner.steamgames.com/doc/store/application/rating (not read)]**.
- Tags, developer/publisher names, support info: reviewed fields. [Review Process](https://partner.steamgames.com/doc/store/review_process)

## Phase 4. Builds and depots
- Wrapper: `desktop/` (see `claude/STEAM-DESKTOP-WRAPPER.md`). Produce win-x64, mac-universal, linux-x64 unpacked folders.
- In Steamworks define launch options and depots, add depots to a package, build account needs "Edit App Metadata" and "Publish App Changes To Steam". Upload with steamcmd `+run_app_build`. [Uploading](https://partner.steamgames.com/doc/sdk/uploading) Templates in `desktop/steam/depots/`.
- Set builds live on a beta branch; default branch only via the App Admin panel. [Uploading](https://partner.steamgames.com/doc/sdk/uploading)
- Setting a released app's build live needs a phone number or the Steam Mobile App on the build account. [Uploading](https://partner.steamgames.com/doc/sdk/uploading)
- Features listed on the page (Cloud, achievements) must work in the build; build must be a Release configuration, full build, played through Steam for five minutes within the past 7 days. [Review Process](https://partner.steamgames.com/doc/store/review_process)
- macOS/Windows code signing and notarization: **[UNVERIFIED - Source: Apple developer docs / Microsoft docs, not read]**.
- Steam Deck: Playable is the realistic first target; Verified needs full controller support, text at least 9px at 1280x800, 30fps at 800p. [Deck compat](https://partner.steamgames.com/doc/steamhardware/compat)

## Phase 5. Friend testing (beta branch with free keys)
- Preferred: Steam Playtest (free, child app of the main app, signup on the main store page, Friend Invites of 1 to 3 per player). [Playtest](https://partner.steamgames.com/doc/features/playtest)
- Alternative: password-protected beta branch; testers still need a license. [Branches](https://partner.steamgames.com/doc/store/application/branches)
- Beta keys / Release State Override keys: about 2,500 total case by case, never sell, first-time developers wait three weeks after creating the AppID before requesting. [Keys](https://partner.steamgames.com/doc/features/keys), [Testing](https://partner.steamgames.com/doc/store/testing)
- Dev Comp keys are for the developer side, not basic testing. [Keys](https://partner.steamgames.com/doc/features/keys)
- Every Steam route needs the AppID, so the fee comes first. Until then friends use the browser build.
- Whether Playtest needs the fee paid before use: **[UNVERIFIED - Source: Playtest doc silent]**.

## Phase 6. Price
- Comparable base prices $19.99 to $39.99 (table in `claude/STEAM-PUBLISH-PLAN.md` section 3). Set a price in every currency; Valve reviews initial prices; no price change for 30 days after release; a price increase blocks new discounts for 30 days. [Pricing](https://partner.steamgames.com/doc/store/pricing?language=german)
- Decide Early Access vs full release. [Release Options](https://partner.steamgames.com/doc/store/types)

## Phase 7. Review and release
- Submit store page first, then build. [Releasing](https://partner.steamgames.com/doc/store/releasing) Valve review times are stated inconsistently (3-5 business days, 1-5 days, 7 days notice); plan on the longest. [Releasing](https://partner.steamgames.com/doc/store/releasing), [Review Process](https://partner.steamgames.com/doc/store/review_process), [Steam Direct](https://partner.steamgames.com/steamdirect)
- Release is manual: Release App, Publish Now, Release Now; needs "Publish app changes to Steam" and "Manage pricing and discounts". [Releasing](https://partner.steamgames.com/doc/store/releasing)
- Changing a release date within 14 days of going live requires contacting Valve. [Release Options](https://partner.steamgames.com/doc/store/types)

## Gate summary
1. Ethics clearance written down (Phase 0). 2. Name chosen and USPTO-searched. 3. Rename done with save migration. 4. Fee, identity, tax, bank. 5. Store page assets. 6. Builds on all three depots tested through Steam. 7. Friend beta. 8. Price. 9. Release.
