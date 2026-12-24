# C00 · Return after losing local stores

Base `041c12baf1aca6140f3dba14475f79e8f088c536`. No campaign data used.

A temporary woodworker kept a spear and stood still after the only reachable hall and store fell. A surviving barracks accepted weapons on contact, but the recall route never looked for it. See [baseline](baseline-stranded.log). With no reachable civilian store, a safe returning defender can now walk to the nearest reachable finished friendly barracks. The normal physical return check still controls release. Capture en route stops that return. Timber remains with the carrier until a proper store is reachable.

- [41 defense and custody checks](defense.log) passed sequentially in Node 24. The isolated two-town test with an impassable channel delivered 28 wood after rebuilding, with one spear back in stock. A separate carrier kept and delivered exactly seven wood. No duplicate weapon when a barracks changed hands.
- [Two existing failures](baseline-full.log) assumed 100 cloth or 100 bones filled 100 storage units. They use 40 and 30 respectively. Test setups now fill the remaining volume and assert exact occupancy including zero seed reserve. Original blocked-delivery, weapon and cargo assertions remain.
- [37 save, load and startup checks](gates-final.log) passed with Node 22.15 and TypeScript stripping. The classic-options test covers Standard Island introduced in 8a366e74 and still checks an explicit Large Random map. No default or storage rule changed.
- [Typecheck](typecheck.log), [local client build](build.log), [bundle evaluation](smoke.log) and [focused lint](lint.log) exited 0. Lint had 23 warnings. The bundle check used the local build with local-play.html as static/index.html. Paths in logs are relative to the checkout. No whole-suite or performance claim.

## Design and remaining evidence

Shared default return logic for all societies. The measured gap is a missing reachable civilian store. No new materials, controls, settings, overlays, save fields or planner rules. A stranded temporary defender can put away the spear and return to the original work assignment without a click. Next test rearming during the return and mature towns after repeated attacks. The other three priority-defense failures from the previous run remain outside this change. Owner observation is pending. Acceptance stays 37/98.
