# Automatic cargo recovery across disconnected terrain

The focused regression on `362f843a` and updated main `13e32bf8` placed two owner adults 42 m and 48 m from a dropped 20-wood load. The closer adult stood across a water channel. The path graph confirmed that the farther adult could reach the goods on foot. With that adult job-locked, automatic dispatch correctly reported `unreachable`. After the lock cleared, the next dispatch still left the parcel unclaimed on the original code.

Automatic dispatch now checks route connectivity when a candidate would improve the existing rank. In the same fixture, the reachable adult picks up all 20 wood, walks back to the hall and records a physical 20-wood receipt. The stock ledger balances and the inaccessible adult remains unassigned. The existing claim validation, grace period, ranges and worker eligibility still apply.

Run the focused regression with Node 22.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 --test-name-pattern='disconnected nearer' scripts/stolen-cargo.test.mjs
```

The read-only reachability review independently identified the late connectivity check and designed a split-shore fixture. The lead ran verification sequentially.

## Adjacent cases

1. **Paid offer 2467, eligible workforce.** The disposable strict export at 1,347.100s was replayed on `362f843a`. Resident 1878 deposited 15.785796182493085 berries at warehouse 2335 at 1,840.967s. At 2,354.033s, 10.92947887363808 fish and 13.284724943868826 tubers were still on their original dry tile and unclaimed. The nearest eligible worker seen in the follow-up samples was 73.87 m away, outside the existing 70 m radius. This is the higher-priority V01 and M3-04 follow-up. Capture candidate eligibility at the actual dispatch ticks and measure whether an ordinary later work cycle provides a retriever.
2. **Coastal parcel 3112.** Compare the recorded afloat loss of 12 wood with an equivalent reachable shore parcel to distinguish physical access from worker availability. The split-shore regression tests walking connectivity and leaves this open under the existing physical recovery milestone.

The original two-town C00 checkpoint `.play/return25/continued.json` and mature Mac verification remain open. Acceptance stays 37/98.
