# Save recovery release on 8126

Released 9f714210e5af9271891abf838999db055b658466 at 2026-12-24T23-27-15-348Z as requested in issue 4. Newer integration builds remain on hold. Restored the local server after the restart. Kept the 16-35-13-958Z rollback.

* [90 passing checks](releaseTests.txt) cover damaged villages, protected slots, worker and synchronous writes and stale construction orders. Two worker tests initially could not load TypeScript on Node 22.15. The same suite passed with NODE_OPTIONS=--experimental-strip-types inherited by child workers. No expectations changed.
* [Type checking and strict saves](strict.txt) used generated populations of 300, 323 and 1,000. [Seven built chunks](stage.txt) loaded. [Construction sandbox](preview.txt) checked at 1280×720 in disposable Chrome.
* [Update ready](switch.txt) kept the generated 323-person campaign paused through four polls, preserved terrain and time, then resumed. [Activation](activate.txt) verified health, HTML, entry, 162 retained assets and rollback.

## Recovery and follow-up

The original Chrome origin was backed up locally before switching. All village diagnostics ran on copies. Continue in a disposable profile could use the backup. A separate recovered primary passed strict reload with matching resident IDs, building IDs and clock. Saved worlds → Import file on the live build committed in an isolated browser. No profile, private logs or saves are in this report. Original campaign and Lab slots were left alone.

Next, reproduce stale IndexedDB pointer lengths, invalid structure report handover chains, excess food in a fallen raider camp and invalid work tools on generated fixtures. Preserve valid cargo and continue protecting the last good copies. Recheck the incoming integration build before any subsequent release.

The changes affect saved worlds across societies. No new material, artwork, dock controls or starting options. The player can reopen a compatible checkpoint after a failed save. Owner review pending.
