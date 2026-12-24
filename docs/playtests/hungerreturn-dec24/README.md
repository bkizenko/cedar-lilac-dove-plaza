# A war save opens again and a food hand finishes work

## Live on 8126

After the restart the play server was down. Restored the local service and switched to 2026-12-24T15-00-36-492Z from 2d705a6c12dcf29579e78f2c9bedfdf30f71f26a including 7757f1f. Team zero can really be the target when another people joins a war. The conflict record now reloads without editing the save. The old release 2026-12-24T12-47-35-048Z and all 119 prior files remain. No owner save or tab was used. The current service is a detached process, so recheck it after a restart.

* [Release tests](releaseTests.txt) 88 passed including [the war case](war.txt). [Types and strict save checks](strict.txt) passed on generated 300, 323 and 1,000 person cases.
* [Disposable browser](switch.txt) remained paused across four checks for an update. Clicking Update ready restored the same time, population and terrain and allowed play to continue. [Live check](activate.txt) covers health, page, bundle and rollback assets.

## Source only after that release

On a generated 2007 continuation from year 7 through 5401.3 seconds, 67 samples showed 43 to 60 people, at least 359 ready food and no observed hunger or deaths. Strict reload passed. This does not explain the original seven study losses. Two armed people retained station orders. Trace the origins of those orders before changing them.

An independent failure was reproducible after defense. At 13.8 s the returning worker started gathering food. At 13.9 s Auto work gave the same worker a personal quarry order. [Paired trace](pairs.txt) on da0f232 used map 123456 and three random starts. Only one control delivered in time, against all three with the crew fix. [Parent checks](prior.txt) on 2d705a6 reproduce both new test failures and two separate older failures in the Auto-off work board and survey without workers. Those two remain open.

Both automatic quarry paths now respect the existing 90 seconds of ready food. Auto waits for a free builder instead of claiming a protected food worker or spending timber for an empty crew. Under food priority the worker can finish a real trip. Ordinary manual placement and independent rival planners stay as they were. This affects only villages using that automation, creates no resource, adds no saved data, button, shape or colour and leaves Auto off in ordinary manual play.

[50 checks](quarry.txt) passed including the delivery event, unchanged deadline, spare builder, manual placement, construction orders, mining, water work and defense. [Types and lint](qrtype.txt) passed with three pre-existing unused imports. Next priority from issue 4 is deal evaluation through each ruler's planner. Keep the famine investigation open.
