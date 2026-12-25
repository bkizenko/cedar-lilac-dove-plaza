# Choose land carriers who can finish both legs

Dec 24, 2026. Base `56395e8d753e2d0365ae144bb2c060c3acca0ceb`.

An inherited land trade asked for 225 food and returned 120 wood. The nearest three workers could not carry it. Two available handcarts farther from the cache could. The old preview incorrectly refused the agreement as too heavy. [Raw reproduction](before.log)

Land admission first tries the existing carrier order. If that group cannot carry both legs or would leave too few adults at home, it checks groups ranked by capacity. Admission and allocation now use the same food ceiling and owned-container allowance. Busy carriers remain ineligible. The old nearby order stays in use for ordinary shipments and the boat crew path is unchanged.

The controlled regression uses two actual handcart-equipped workers, a known route, exact food lots and a strict outbound reload. It checks the dry run reserves nothing, the handcarts bring back 120 wood, the destination receives all 225 food, and eight adults remain home. A small trade still uses one nearby worker. Carts with a prior commitment and a village with too few adults both refuse without reserving any stock. One read-only specialist audited cargo and owner boundaries. The lead ran tests and builds sequentially.

## Results

[Raw regression output](tests.log) passed all ten checks, including both new cargo boundaries, offer-preview behavior, exact food custody, and invalid saved cargo. The three carrier checks passed for the final source. Focused lint, typecheck, the Node 24 development build and all 13 bundle checks passed.

## Next large-deal work

1. Persist delivered and outstanding quantities separately for agreements requiring more than one trip, including interruption after the first delivery.
2. Coordinate public large quotes and worked-food preferences with worldlife. This regression exercises inherited unquoted terms, so it verifies the carrier executor while the current offer UI retains its own caps.
3. The planner compares a bounded set of capacity rankings. A mixed crew with complementary specialized loads needs another targeted feasibility test before claiming all legal combinations are covered.
