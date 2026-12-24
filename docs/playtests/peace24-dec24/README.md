# Envoys at the hall · December 24

The Mac restarted with 8126 offline. Restarted the server from the existing release 2026-12-24T15-45-26-631Z (2f69fb7). The health response matched and the home page and entry script matched the current release byte for byte. No deployment, save access, owner browser interaction or change to startup settings. The earlier 389984f76 is already an ancestor of this release.

## Trying the new terms in isolation

Run `node scripts/deals-sandbox.mjs` with Chrome. The [small page](chrome.txt) runs three trades and six journeys between generated villages using the worker loop for talks. The player can send or receive either proposal. Two rivals can negotiate directly. Each envoy must reach a real hall, settle the question there and walk home. An absent hall, captured envoy, lapse of the invitation or refusal leaves the war intact.

* Use `propose(g,{from,to,give:[{kind:'peace'}],get:[]})` or `kind:'truce'`. One term on either side or the same term on both sides is enough. Mixed contracts remain unavailable. Full peace requires war and protects the pair for one game year. A truce protects them for half a game year and can prevent war. These are initial durations for review. Existing settlement terms and timers keep their old path.
* A visitor to the player waits with `unit.envoy.treaty`, target team 0, phase outbound and talk at least 20. Call `answerEnvoy(g,unit.id,true)` to accept or use false to refuse. Departure at 120 seconds ends the invitation. The caller must check the boolean return. The real meeting, living participants and continued eligibility are checked again.
* The ruler compares 24 paired futures, with the same plan and luck. Trust and grievance follow the real agreement rules. The forecast blocks attacks by either signatory against the other for the agreed time. A shorter truce is a possible counter only when its forecast improves on the status quo. A counter signs nothing. No resource transfer or remote stock inquiry is needed.
* The binding legal state changes at the meeting. The receiving hall remembers the agreement then. The sender's ruler history and the player return message wait for the envoy to get home. The existing player ledger records a signed agreement immediately. Optional mission state is strictly checked.

## Scope and review

All settled peoples, including the player, use the same rules. Raiders are excluded. There is no new toggle, visual material, button or panel. Auto work stays off. Screen layout at 1280×720 awaits the relations screen. In the live game Boris still sees the existing peace controls. The new journeys are source only pending review. No acceptance gate changed.

Next, wire the incoming decision into the relations screen before enabling automatic approaches to the player. Exercise the ruler's choice of whom to approach in isolation. Test a breach and a kept promise travelling beyond the signatories. Keep combined terms, annual deliveries, wider news and historical hunger replays open.

## Checks on c65de06 with this patch

The [initial 11 cases failed](red.txt) before implementation. All 14 final envoy tests passed, including strict saves before arrival, during player talks and during the return journey. [70 of 71 total](final.txt) passed. The single failure in the existing copper planner scenario reproduced on [unchanged c65de06](parent.txt) with 13 digs, 7 uses, 0 arms and 7 tools. No expectations changed. [Type and lint](static.txt) and [seven bundled chunks](bundle.txt) passed. Chrome used a disposable context. Two existing local payment variables in the forecast were changed to const for lint.
