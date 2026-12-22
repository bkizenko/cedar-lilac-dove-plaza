# Navigation and spatial queries

Hearthwild research • 21 December 2026 • ten repository reviews • no dependency changes

**Keep the terrain-aware solver. Prototype resumable long trips before changing libraries.** The player should see a scout check the first pass, a caravan wait for a verified crossing and a blocked trader choose a different landing. An empty search budget can never be the reason a captain says “There is no route.”

## What is already paid for

- [Navigation](../../src/game/navigation.ts) uses typed scratch arrays, per-search stamps and a parallel-array heap for eight-way bounded A*. Walkable cells contain 1. Both adjacent orthogonal cells must permit a diagonal. The normal search budget is 24,000 heap iterations.
- [Movement](../../src/game/sim.ts) resets a navigation budget to four per active step. This counts selected requests and retries, not every expanded cell. Retries in some paths can use 96,000 iterations and up to 192,000 for a trade-needs journey. Cart costs can bypass the shared field. A one-tick time spike remains possible. Instrument it before claiming an improvement.
- [Shared fields](../../src/game/flowFields.ts) use reverse weighted search. Current constants are eight requests to become hot, eight retained fields and a 140,000 expansion limit. Treat its historical per-call allocation comment as stale against the reused A* buffers. Do not use old timings as a current benchmark.
- [Local corridors](../../src/game/localCorridor.ts) test narrow approaches with actor radius. [Route checks](../../src/game/routeCheck.ts) distinguish network connectivity from a tolerable walking detour. [Water navigation](../../src/game/waterNavigation.ts) already models preparation as pending or ready, with deterministic steps per simulated second for shared routes. Keep those distinct meanings.
- [Resource buckets](../../src/game/resourceGrid.ts) depend on stable node positions and list identity and length. Search results still require exact checks. A better spatial index would reduce candidates only. It could never tell a worker which resource they have discovered or can legally reach.

## Decisions at a glance

| Gameplay problem | Strongest reference | Decision |
|---|---|---|
| Search stalls during evacuations | DetourCrowd and TinyQueue | Prototype staged requests and test fairness |
| Traders choose between routes | ngraph.path and Graphology | Use directed legs and an independent cost oracle |
| Unclear gates or crossing previews | Yuka | Expose real portals on known routes |
| Repeated storehouse journeys | ROT.js and PathFinding.js | Retain current fields and expand test coverage |
| Editable footprints | RBush | Compare only if measured overlap queries dominate |
| Static shoreline or resource sets | Flatbush and KDBush | Measure separately against current water index and buckets |

## Evidence

Source, test and license links below point to sampled Git commits. The reported date is the commit timestamp returned by GitHub, not a release date or maintenance promise. The full files were inspected and their blob IDs matched at those revisions. Issue links are questions or reports, not confirmed current defects. Downstream links indicate imports, manifests or examples as specifically stated. No external libraries were installed, vendored, benchmarked or run. Their test files were read, not executed. Recheck notices and dependencies at any actual adoption revision.

### 1. Route previews through gates

**[Mugen87/yuka](https://github.com/Mugen87/yuka)** · [10591304](https://github.com/Mugen87/yuka/commit/10591304811222d6856020d5de129b39ef43b58d), 2023-01-16

[Source](https://github.com/Mugen87/yuka/blob/10591304811222d6856020d5de129b39ef43b58d/src/navigation/navmesh/NavMesh.js) · [Related source](https://github.com/Mugen87/yuka/blob/10591304811222d6856020d5de129b39ef43b58d/src/graph/search/AStar.js) · [Tests](https://github.com/Mugen87/yuka/blob/10591304811222d6856020d5de129b39ef43b58d/test/unit_test/navigation/navmesh/NavMesh.tests.js) · [MIT](https://github.com/Mugen87/yuka/blob/10591304811222d6856020d5de129b39ef43b58d/LICENSE) · [Issue 85 on runtime navmesh request](https://github.com/Mugen87/yuka/issues/85)

Yuka finds regions for both endpoints, falls back to nearest regions by centroid when outside the mesh, and runs A* through region adjacency. A chain of shared portal edges becomes a corridor before path extraction. In one region it returns a direct pair of endpoints. Its tests exercise convex merging, adjacency and portal extraction. [Kickoff](https://github.com/Mugen87/kickoff/blob/master/README.md) is the author’s own AI demo, weak evidence for large editable maps.

**Adapt the portal idea for presentation.** A caravan order should highlight a gate, a ford and the landing between towns. Use real crossing IDs from route geometry. Keep the existing collision-tested route for physical movement. Snapping to a centroid near the opposite shore could imply a crossing. Reject an endpoint with no reachable approach instead. Close one gate while a cart is halfway there and verify the marker vanishes when news reaches its owner.

### 2. Choosing a road or a ferry

**[anvaka/ngraph.path](https://github.com/anvaka/ngraph.path)** · [3dba5d04](https://github.com/anvaka/ngraph.path/commit/3dba5d04ace3317b487bee1f6e0e614ae57cd4f5), 2026-07-27

[Source](https://github.com/anvaka/ngraph.path/blob/3dba5d04ace3317b487bee1f6e0e614ae57cd4f5/a-star/a-star.js) · [Tests](https://github.com/anvaka/ngraph.path/blob/3dba5d04ace3317b487bee1f6e0e614ae57cd4f5/test/a-star.js) · [MIT](https://github.com/anvaka/ngraph.path/blob/3dba5d04ace3317b487bee1f6e0e614ae57cd4f5/LICENSE) · [Issue 44 on reported path order in aGreedy](https://github.com/anvaka/ngraph.path/issues/44)

The A* search pools temporary state across calls, allocates a fresh open heap and node map, and supports directed traversal, distance and blocked-link callbacks. Reconstruction follows parents from destination back to source. Tests explicitly expect this order and check one blocked route with a usable alternative. At this revision the neighbor enters the heap before the blocked predicate. The pop loop checks for the goal before checking for a finite path. Treat a destination reachable only through a closed edge as a required adversarial test. That observation is source review, not a reproduced defect. [Visibility Graph’s manifest](https://github.com/rowanwins/visibility-graph/blob/master/package.json) declares an older dependency.

**Adapt for sparse settlement choices only.** Score known legs between storehouses, harbors and passes in delivery time. Distinguish outgoing from return travel. Derive direction from the edge identity because the cost callback receives neighbor first. Filter forbidden edges upstream. Verify ordered endpoints, continuity, finite cost and each link’s accessibility. A route search does not grant a boat, transport capacity or unloading rights. Test a one-way current, no surviving path and two opposing ferries.

### 3. Independent route-cost checks

**[graphology/graphology](https://github.com/graphology/graphology)** · [86a1ceb1](https://github.com/graphology/graphology/commit/86a1ceb14bb621a764f04495870b59b6c8c1fe8a), 2026-12-07

[Source](https://github.com/graphology/graphology/blob/86a1ceb14bb621a764f04495870b59b6c8c1fe8a/src/shortest-path/dijkstra.js) · [Tests](https://github.com/graphology/graphology/blob/86a1ceb14bb621a764f04495870b59b6c8c1fe8a/src/shortest-path/test/dijkstra.js) · [MIT for graphology-shortest-path](https://github.com/graphology/graphology/blob/86a1ceb14bb621a764f04495870b59b6c8c1fe8a/src/shortest-path/LICENSE.txt) · [Issue 318 on node identifiers versus edge identities](https://github.com/graphology/graphology/issues/318)

Graphology’s bidirectional Dijkstra alternates two heaps, visits outbound and inbound edges by search direction and detects contradictory settled costs. The code stores complete path arrays as it relaxes a candidate. Tests cover zero weights, missing weight defaults and shortest paths from a single source. [Sigma](https://github.com/jacomyal/sigma.js/blob/main/packages/sigma/package.json) uses parts of this ecosystem. That does not establish adoption of this routing package.

**Evaluate only as a development oracle.** Make a small reference graph from a fixed set of witnessed links. Model parallel boat and road edges explicitly, for example with an intermediate vertex per carrier leg. A list of town IDs alone does not identify which crossing was purchased. Compare minimum attainable cost against Hearthwild on 30–100-node fixtures. Preserve distinct costs for waiting and transit. Keep sale revenue out of the distance weight so no negative cycle creates a profitable imaginary journey.

### 4. Editable structures and road obstructions

**[mourner/rbush](https://github.com/mourner/rbush)** · [e5971271](https://github.com/mourner/rbush/commit/e59712716a84dda2e31f9b471b32faa178d8056f), 2026-04-03

[Source](https://github.com/mourner/rbush/blob/e59712716a84dda2e31f9b471b32faa178d8056f/index.js) · [Tests](https://github.com/mourner/rbush/blob/e59712716a84dda2e31f9b471b32faa178d8056f/test/test.js) · [MIT](https://github.com/mourner/rbush/blob/e59712716a84dda2e31f9b471b32faa178d8056f/LICENSE) · [Issue 95 on removal needs bounds even with custom equality](https://github.com/mourner/rbush/issues/95)

RBush bulk-builds a hierarchy of bounding rectangles. Later insertion can split nodes. Removal looks up the old bounding box before using item equality inside a leaf and then condenses the search path. Tests exercise bulk formation and user-defined equality. [OpenLayers imports RBush](https://github.com/openlayers/openlayers/blob/main/src/ol/structs/RBush.js) in its spatial index wrapper.

**Benchmark before reuse.** Only consider for sparse, varying-size footprints such as elongated walls, fields, quays and bridge approaches. Index the old immutable bounds plus object ID. Remove those before publishing a moved footprint, then insert the replacement. A hit is a candidate for the existing exact actor-radius or slope test. Compare against a linear reference during 500 builds, rotations, losses and repairs. Reject any false negative, stale ID or regression in edit-time p95. Keep moving units out of this test.

### 5. Static shoreline and island queries

**[mourner/flatbush](https://github.com/mourner/flatbush)** · [5c7d774b](https://github.com/mourner/flatbush/commit/5c7d774b271d28f039662c6ce030c101401eda90), 2026-12-17

[Source](https://github.com/mourner/flatbush/blob/5c7d774b271d28f039662c6ce030c101401eda90/index.js) · [Tests](https://github.com/mourner/flatbush/blob/5c7d774b271d28f039662c6ce030c101401eda90/test.js) · [ISC](https://github.com/mourner/flatbush/blob/5c7d774b271d28f039662c6ce030c101401eda90/LICENSE) · [Issue 66 on saving an unfinished index](https://github.com/mourner/flatbush/issues/66)

Flatbush stores rectangles and identifiers in a packed buffer, places centers into Hilbert order during finalization, and supports filtered range and nearest-neighbor queries. Search checks that indexing has finished. Tests cover reconstructed buffers, filters and order for matching Hilbert keys. [Spatialmerge](https://github.com/chrispahm/spatialmerge/blob/main/package.json) declares Flatbush 3.x. This is modest evidence for spatial joining only.

**Candidate for an immutable per-chunk benchmark.** Try it on large banks and stable terrain extents only after measuring current local-water lookups. Keep dynamic flood, tide, canal and bridge information in the authoritative terrain checks. On excavation or map expansion, mark the affected chunk stale, fall back to the exact query, then publish a complete replacement under the matching revision. Discard stale worker returns. Compare construction cost, temporary memory and query time with existing indexes. Persist geometry, never this redundant index.

### 6. Ordering expensive route jobs

**[mourner/tinyqueue](https://github.com/mourner/tinyqueue)** · [6f4349d4](https://github.com/mourner/tinyqueue/commit/6f4349d466d79c6ccd3d243f26356efd65ac5b05), 2026-04-05

[Source](https://github.com/mourner/tinyqueue/blob/6f4349d466d79c6ccd3d243f26356efd65ac5b05/index.js) · [Tests](https://github.com/mourner/tinyqueue/blob/6f4349d466d79c6ccd3d243f26356efd65ac5b05/test.js) · [ISC](https://github.com/mourner/tinyqueue/blob/6f4349d466d79c6ccd3d243f26356efd65ac5b05/LICENSE) · [Issue 20 on equal-priority stability question](https://github.com/mourner/tinyqueue/issues/20)

TinyQueue heapifies the supplied array from the bottom up. Push sifts upward, pop replaces the root with the last element and sifts downward. It exposes no explicit decrease-key or stable sequence number. Tests cover construction, ordering, small heaps and empty input. [Mapbox Polylabel](https://github.com/mapbox/polylabel/blob/master/polylabel.js) imports the queue for geometric search.

**Adapt for a small work queue.** Leave the existing typed frontier inside A* alone. For deferred requests use a total order over deadline, priority, request time, actor ID and sequence. Re-score aging waiters at deterministic review points. Drop stale versions and rebuild from live requests when stale entries dominate. Test a hundred identical deadlines, cancelled journeys, save and reload midway, and one ordinary carrier amid continuous emergencies. Verify bounded waits. Do not pass a live roster array into an in-place heap.

### 7. Twenty gatherers and one storehouse

**[ondras/rot.js](https://github.com/ondras/rot.js)** · [46782e24](https://github.com/ondras/rot.js/commit/46782e248c2db9d379a5e4f13bb8323f18dff04b), 2024-11-13

[Source](https://github.com/ondras/rot.js/blob/46782e248c2db9d379a5e4f13bb8323f18dff04b/src/path/dijkstra.ts) · [Related source](https://github.com/ondras/rot.js/blob/46782e248c2db9d379a5e4f13bb8323f18dff04b/src/path/astar.ts) · [Tests](https://github.com/ondras/rot.js/blob/46782e248c2db9d379a5e4f13bb8323f18dff04b/tests/spec/path.js) · [BSD-3-Clause](https://github.com/ondras/rot.js/blob/46782e248c2db9d379a5e4f13bb8323f18dff04b/license.txt) · [Issue 196 on requests for callback-defined destinations](https://github.com/ondras/rot.js/issues/196)

ROT.js Dijkstra seeds a queue at a destination, retains predecessors between requests and grows the explored area as sources ask for routes. It assumes unit edge costs. Its A* implementation uses ordered array insertion and topology-specific heuristics. Shared path tests check 4-, 6- and 8-neighbor grids and unreachable targets. [A TypeScript tutorial](https://github.com/Mizar999/rotjs-typescript-basics/blob/master/package.json) lists rot-js, weak adoption evidence.

**Retain weighted reverse fields.** Take the demand-driven expansion idea only if telemetry shows full-field work wasted. A partially explored cell must be pending until settled. One impassable side cell blocks a diagonal here. An uphill cart and an unburdened walker must not inherit identical costs. Compare route length, traversal cost and first legal edge against the existing weighted oracle. Include repeated starts at one mill, six alternating destinations and a mid-route bridge collapse.

### 8. Crowds at a siege gate

**[recastnavigation/recastnavigation](https://github.com/recastnavigation/recastnavigation)** · [9f4ce644](https://github.com/recastnavigation/recastnavigation/commit/9f4ce64458dfae86e1239c525ddc219c4e9e06f1), 2026-02-27

[Source](https://github.com/recastnavigation/recastnavigation/blob/9f4ce64458dfae86e1239c525ddc219c4e9e06f1/DetourCrowd/Source/DetourCrowd.cpp) · [Related source](https://github.com/recastnavigation/recastnavigation/blob/9f4ce64458dfae86e1239c525ddc219c4e9e06f1/Detour/Source/DetourNavMeshQuery.cpp) · [Tests](https://github.com/recastnavigation/recastnavigation/blob/9f4ce64458dfae86e1239c525ddc219c4e9e06f1/Tests/DetourCrowd/Tests_DetourPathCorridor.cpp) · [zlib](https://github.com/recastnavigation/recastnavigation/blob/9f4ce64458dfae86e1239c525ddc219c4e9e06f1/License.txt) · [Issue 347 on detail-mesh triangulation concern](https://github.com/recastnavigation/recastnavigation/issues/347)

DetourCrowd runs a short sliced path search, may keep part of an existing corridor, queues remaining work and checks completed results on later updates. The reviewed quick pass allows 20 iterations, and the queue gets 100 per update. Its local corridor has a documented 256-polygon bound. The linked test exercises empty paths, intersections and capacity when merging visited polygons. [Godot’s vendor manifest](https://github.com/godotengine/godot/blob/master/thirdparty/README.md#recastnavigation) identifies extracted Recast geometry. It does not establish Godot uses this crowd component.

**Adapt request scheduling. Defer native integration.** Prototype a short bounded first leg and resumable continuation with explicit cancellation when tiles or owners change. Check the path up to the next gate before releasing the actor. Never walk toward an unchecked destination. Keep strategic routing separate. Test 100 evacuees sharing two exits, block one mid-flight and compare the slowest civilian’s time to safety. A native or WebAssembly port would need its own coordinate conversion, obstacle synchronization, allocation budget and save compatibility work.

### 9. Small-grid movement rules

**[qiao/PathFinding.js](https://github.com/qiao/PathFinding.js)** · [2904a9af](https://github.com/qiao/PathFinding.js/commit/2904a9afba483c02b5a61eb60fefd63e9b2db78c), 2023-07-17

[Source](https://github.com/qiao/PathFinding.js/blob/2904a9afba483c02b5a61eb60fefd63e9b2db78c/src/core/Grid.js) · [Related source](https://github.com/qiao/PathFinding.js/blob/2904a9afba483c02b5a61eb60fefd63e9b2db78c/src/finders/AStarFinder.js) · [Tests](https://github.com/qiao/PathFinding.js/blob/2904a9afba483c02b5a61eb60fefd63e9b2db78c/test/PathTest.js) · [MIT stated in README](https://github.com/qiao/PathFinding.js/blob/2904a9afba483c02b5a61eb60fefd63e9b2db78c/README.md) · [Issue 205 on water traversal request](https://github.com/qiao/PathFinding.js/issues/205)

PathFinding.js encodes walkable cells as falsy matrix entries. The A* finder writes parent, scores, opened and closed flags into graph nodes. Unit steps cost one and diagonal steps cost the square root of two. The grid exposes multiple corner policies. Its maze suite checks expected path lengths for selected optimal algorithms and endpoints otherwise. Its [package manifest](https://github.com/qiao/PathFinding.js/blob/master/package.json) references a legacy heap and Gulp test toolchain. Independent production adoption was not verified.

**Use as a fixture reference only.** Invert Hearthwild’s walk mask explicitly and choose OnlyWhenNoObstacles. Use fresh nodes per search. Compare geometric cost and reachability over unweighted 3×3 neighborhoods with all diagonal obstruction combinations. Do not compare arbitrary equal-cost path sequences or equate a cell count with travel time. Introduce slope and cart penalties only in the separate Hearthwild oracle. Replacing typed scratch buffers with mutable per-node objects would undo local work.

### 10. Finding nearby resources

**[mourner/kdbush](https://github.com/mourner/kdbush)** · [a54aba99](https://github.com/mourner/kdbush/commit/a54aba994dd208665e71875e083407959c5d4617), 2026-12-07

[Source](https://github.com/mourner/kdbush/blob/a54aba994dd208665e71875e083407959c5d4617/index.js) · [Tests](https://github.com/mourner/kdbush/blob/a54aba994dd208665e71875e083407959c5d4617/test.js) · [ISC](https://github.com/mourner/kdbush/blob/a54aba994dd208665e71875e083407959c5d4617/LICENSE) · [Issue 51 on nearest point versus radius search](https://github.com/mourner/kdbush/issues/51)

KDBush sorts a fixed point set by alternating axes, retaining source indices in a compact buffer. Its range and radius methods prune branches, then scan small leaves. The returned indices are candidates without a distance ranking. Tests verify sorting, searches and buffer reconstruction. [Mapbox Supercluster](https://github.com/mapbox/supercluster/blob/main/index.js) imports KDBush for spatial clustering.

**Benchmark against resourceGrid.ts on skewed maps.** Start with immobile resource points only. A discovered outcrop can be depleted or unreachable. Apply knownness, remaining stock, worker access and actual travel checks before selecting it. Break equal scores by persistent node ID. Rebuild per chunk on structural change, keeping the insertion-index-to-ID permutation. Compare cluster-heavy forests with sparse islands and 90% depletion. A nearby outcrop across a gorge must lose to an accessible local face.

## First implementation experiment

1. Instrument the real route request path. Distinguish a valid path, a budget exhausted before proof, a fully explored disconnected target and invalidated terrain. Preserve the old caller contract until callers handle all four. Add counters for request age, expanded nodes, retry cause and completed trips.
2. Give a pending job its actor, goal, travel profile, observed network revision, enqueue time and stable sequence. The current finder reuses module-level scratch memory. Never suspend one invocation and let a second overwrite it. Use isolated pooled contexts with an explicit byte ceiling. Start with a single continued job and measure memory before increasing concurrency. Cancelled jobs return their buffers.
3. Spend bounded simulation work each tick. Do not decide outcomes from wall time. Keep pending work distinct from route failure. Give a previously verified prefix only until its revision changes. Recheck ownership, supplies, vehicle occupancy and destination capacity on continuation. Release a claim exactly once on cancellation. A caravan may already be carrying paid cargo.
4. Show one unobtrusive status in the current order detail. On a confirmed blockage, highlight the known failed crossing and offer an actionable detour or wait. Suppress duplicate alerts and never reveal an unexplored alternative. Persist intent, queue order and deadlines. If scratch work is discarded on load, prove equivalent deadline behavior or preserve the continuation.
5. Start with the stalled grain boat fixture. Compare 1, 20 and 100 concurrent departures, an unvisited second settlement, and a route changed halfway. Record median and p95 CPU, peak scratch bytes, oldest wait, simulation progress per wall second and delivery failures per completed leg. Require zero illegal traversals, silent order losses, duplicated reservations or unexplained inventory changes. Do not accept a faster median that starves one actor.

### Existing regression entry points

Run from the project root on Node 22.15. These are suggested local suites for the future experiment.

```bash
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{flow-fields,local-corridor,navigation-rebuild,bridge-real-path,water-navigation-fixed-budget}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{caravan-routes,trade-needs-native-route,observed-water-route,steer-target-bounds,terrain-spatial-instrument}.test.mjs
```

**Exit decision.** If stalls are dominated by global job selection, stop work on replacing the heap. If they are dominated by rendering, take a separate render trace. Only introduce an index or a path library after the same-world experiment demonstrates a repeatable gain without altering the adventure the player sees.
