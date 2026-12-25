# Truce and local surrender

Source de819700 with test follow-up 3aafdb0e. A signed truce now withdraws active occupation orders between both signatories immediately. A hall held at the instant of peace can no longer be taken through the occupation action while paused. Player guards also stop trying to seize it on the next step. Existing withdrawal rules send militia home to stand down. The treaty leaves other wars, completed transfers and formal subject garrisons alone.

## Reproduction

[Before](red.txt), a paused truce left the rival eligible to take a village, and two simultaneous opposing occupations remained held. The unrelated third party and a repeated treaty are covered in the [corrected run](focus.txt). All seven focused cases passed, including a strict save and reload after peace with the same moored crew and timber.

The [original three crew failures](../hosted-start-dec24/handover.txt) were a scenario problem. A peaceful rival was described as occupying the hall while the village spent minutes building and sailing. Its guards correctly withdrew. The pen-water check made the same assumption. All four scenarios now carry out the physical work first, declare hostilities and run the occupation timer with a present guard before surrender. This is a controlled handover check. It exercises the control subsystem separately from the rest of the battle simulation. The game still refuses a withdrawn army.

- [Paid voyage evidence](crew.json) records 40 logs, 4 stone, 70 m under load and all 5 logs aboard after the complete local crew transferred. Mixed crews and sailors away from the dock kept their original hull and team. Checks now inspect the committed game objects as well as pre-transfer references.
- Animals and their keeper retained both carried and stored water. The two societies recorded matching transfers, with no second credit after reload.

## Related checks

[Broader rules](broad.txt) initially passed 74 of 75 cases. The [same custody assertion failed on unchanged game code](basecustody.txt) at 84b366fa. An ordinary third party also protects unarmed civilians. The updated test separately checks normal restraint, custody under explicit targeting and the existing third-party exception for a raid ordered to destroy the settlement. Targeting rules are unchanged. The [entire affected suite](intent.txt) passed 12 of 12 on rerun. [Four targeted cases](extra.txt) include returning invasion forces and nonlethal raids.

[Type checking](typecheck.txt), all 13 [production checks](production.txt) and seven [local checks](local.txt) passed. [Isolated Chrome at 1280×720](chrome.txt) saved and resumed a generated village without errors. A separate in-memory production scenario started with each side holding the other's hall. The truce ended both orders before time advanced. Both annexation attempts failed and each town kept its owner. This exercised the game commands directly, without a messenger journey or a UI layout check.

## Reproduction commands

Node 22.15 in the repository root. The crew report variable is optional.

```sh
export INTACT_BOAT_REPORT=/tmp/hearthwild-truce-crew.json; export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2  --test-name-pattern='truce|treaty|surrender|handover|occupation' scripts/{intact-boat-handover,pen-water}.test.mjs
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{conflict-intent,conflict-stand-down,peace,deals-peace,domination,capitulation,society-relations,raider-occupation,local-peace-pressure,annexation-preflight-boundary}.test.mjs
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2  --test-name-pattern='custody protection|nonlethal target|peace made after|disbands at peace' scripts/{conflict-intent,raid-intent,rival-invasion}.test.mjs
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/conflict-intent.test.mjs
```

## Design review

The default rule applies to all treaty partners, including pairs of rival societies. Raiders cannot sign truces. The existing goal is to withdraw after a settlement. The trigger is a signed agreement with a pending occupation between its parties. No new assets, controls, settings, save fields or AI preferences. The player can agree to peace and immediately save without leaving either side able to claim the held town. Owner review remains pending. No live deployment, personal village access or acceptance count change.
