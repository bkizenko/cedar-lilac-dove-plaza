# Guarded update and Test Lab promotion

On Dec 27, a fresh Chromium profile ran the guarded-update witness on an isolated Node 22.15.0 build of `9692b2fd`. The test generated seed `-1383676635` and used the real game checkpoint, archive and promotion methods. Save & update, Retry update and Continue used trusted browser clicks. The update poll received a staged release notice.

| Step | Observed result |
| --- | --- |
| Campaign update | The paused campaign reopened at 0.03333333333333333 simulation seconds. The named archive, its catalogue and the protected checkpoint kept their exact stored payloads. Blocking the update bookmark kept the original document open until Retry update. |
| Lab update | The Lab advanced to 0.6333333333333333 seconds and reopened at 8×, paused and still in Lab mode. The explicit Lab slot differed from the campaign. The campaign primary, campaign backup, named archive, catalogue and protected checkpoint all kept their payloads. Return reopened the original campaign. |
| Mismatched bookmarks | Both a campaign bookmark for a different seed and a Lab bookmark for a different seed and time stopped at the title with a warning. |
| Explicit promotion | The Previous campaign archive matched the pre-promotion primary byte for byte. The Promoted Test Lab archive matched the verified Lab slot byte for byte. The existing named and protected payloads remained identical. |
| Continue after promotion | The title reopened the promoted campaign at 0.6333333333333333 seconds with the same five resident IDs. Continue advanced to 1.6333333333333333 seconds at 8× in campaign mode. Seven document navigations completed with zero uncaught page errors. |

The regression in `scripts/update-browser.mjs` reads browser storage and resolves IndexedDB pointers when present. It logs digests for the protected, named, previous-campaign and promoted-Lab payloads. A read-only specialist identified the missing byte-level checks and confirmed that the campaign comparison must start after entering the Lab, which makes a deliberate campaign checkpoint.

The witness covers a newly generated campaign. A mature campaign copy on the target Mac and the large-save IndexedDB path still need browser evidence. Rank that check first when a disposable copy is available. Independently, follow a naturally intercepted or lost caravan through terminal custody reconciliation and strict Continue, complementing the completed delivery of offer 2483. For C00, the original two-town `.play/return25/continued.json` remains the first priority when accessible. Acceptance stays at 37/98.
