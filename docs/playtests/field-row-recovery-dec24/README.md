# Harvest row recovery · December 24

The general worker timeout canceled farm gathering after four seconds. The farm executor tries a different station in the same lane after six. A routing fault fixture reproduced both premature cancellations on `a700960f` ([output](field-before.log)). The same fixture reproduced the stale six-second timer when an entirely blocked farm released a worker on `90c495af` with the first repair ([output](stale-before.log)).

Active farm gathering now reaches the row fallback. A worker who can reach another row delivers its four ripe tubers once. When all rows fail, the worker clears the row's timer and delivers the two tubers already carried. The first two fixtures inject the routing fault at steering; movement on the successful row, harvest, store delivery and receipt recording use the real executor. The normal worker path still handles carriers whose return route stalls. These shared rules apply to every society and require no new save fields or player controls.

On `d28b742b`, the two new cases and all five existing delivery checks passed, including a strict save/reload with physical sheaves in transit ([focused output](focused-tip.log)). Node 24 TypeScript, development build and [12 bundle evaluations](bundle-tip.log) passed. Local Play publication, mature browser FPS and owner acceptance require separate evidence.

Next investigate a building gap and a hill pass with opposite-direction carriers. Measure stalled walkers and clearance time before changing movement and coordinate company movement through [issue #4](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4#issuecomment-8038134539).
