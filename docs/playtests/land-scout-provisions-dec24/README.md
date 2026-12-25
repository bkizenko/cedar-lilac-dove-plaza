# Drinking water on a scout trip

Two [checks on 8ab5b098](base.txt) placed an idle scout beside the home cache with a loaded pack. The simulation treats idle as the end of that mission. On the first step the scout returned all 4.8 liters and resumed drinking from shared stores. The [paired trace](probes.txt) shows the same start with a move order. That scout left with the pack. This explains both failures without a change to gameplay.

The [updated checks](../../../scripts/scout-provisions.test.mjs) on fa60f9ff separate the two orders. They also follow a normal rival dispatch among five residents from the walk to the cache through departure and return.

* Over two seconds four residents used 0.064 liters from stores. The scout drank 0.016 liters from the pack. After the scout walked back and unloaded, 99.5752 liters remained in stores and 0.4248 liters had been consumed. None of the original 100 liters was counted twice.
* Cancellation at the cache returned the unused pack once. The former scout then drank at the usual communal rate.
* In a separate controlled loss the scout first moved out of reach of the store. Death occurred after the people update. The remaining water was charged to loss exactly once during removal. Loss plus consumption equaled the initial 4.8 liters carried. No water reached the cache.

[All 45 checks passed](wide.txt), including camp returns, annexation, strict save validation, survival needs and rival sea exploration. The negative save tests deliberately log rejections of invalid data.

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{scout-provisions,rival-camp-scout,scout-return,rulers-scout-legs,annexation-information-scout,survival-needs,rival-sea-exploration}.test.mjs
```

These are simulation checks only. No change to any society's goals, resources, defaults, controls, materials, appearance or saves. Players should see the existing scout behavior. No owner campaign, Lab or browser was opened. The Mac release remains pinned to 73021bda on 8126. No new owner acceptance claimed.

Next, trace the [variable coastal builder result](../sea-exploration-dec24/README.md) before deciding whether a dispatch rule needs to change.
