# Hearthwild playtest journal

Read [browser observations and performance](PLAYTEST_FINDINGS.md) alongside [simulation architecture](SIMULATION_ARCHITECTURE.md). Record the build, seed, clock, inputs, observation and limitation for each new run. Keep private village files out of this directory.

## 21 December 2026 · Succession and political recovery

Local game revision `decefa0`, Node 22.15.0 on macOS. All worlds below were generated in memory. No player save was opened. These checks measure behavior and continuity. They leave the question of whether a succession feels consequential to a player open.

### Regression run

| Harness under scripts/ | What happened | Limit of the evidence |
|---|---|---|
| realm-autopilot.test.mjs | Three checks passed. Finished halls acquired policies and orders once, deleted orders stayed deleted and a repair survived reload. | Fixtures create halls. No proof that a distant town can feed itself. |
| rulers-facts.test.mjs | Five checks passed on 60 seeds. Succession frequency, great people, claimant use, expansion pressure and variety fell within the project's test bounds. | Abstract dynasty model with fixed population and crisis assumptions. Test bounds have no historical calibration here. |
| rulers-long-save.test.mjs | Generation 10, seed 123456. Ruler state matched the selected fields after jumping to dynastic years 10, 25 and 50. An older shape loaded. | Direct time jumps and selected-field comparisons. No continuous 50-year game. |
| rulers-longrun-pop.test.mjs | Same seed and generation. A live unattended Game.step loop passed yearly checks on supplies, unique IDs, population bands, unrest, simulation errors and ruler state. Headcount survived a checkpoint reload. | The test can end after year 5 and caps at year 10. It prints no exact stopping year. This is 450–900 simulation seconds, at most half a Classic calendar year. |
| settlements-charters.test.mjs | Six checks passed for charter incentives, levy caps, administrative load, outposts and independent cities. | Pure rule evaluation. |
| settlements-player-secession.test.mjs | Six passed separately in 56.4 seconds. Recognition, expiry, failed coercion, language transfer, capital protection and hall creation. | Scripted transitions, no live siege. |

**Twenty-two checks passed.** The first combined job stopped after sixteen. The remaining six passed in a separate run. Reproduce in two parts from the repository root.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 \
  scripts/realm-autopilot.test.mjs scripts/rulers-facts.test.mjs \
  scripts/rulers-long-save.test.mjs scripts/rulers-longrun-pop.test.mjs \
  scripts/settlements-charters.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test \
  scripts/settlements-player-secession.test.mjs
```

### How often did governments change hands?

A second probe counted generation changes across 240 societies over 150 dynastic years each. **1,492 successions** in total, ranging from 3 to 16 per society with an upper median of 6. The cast contained seven government forms and nine succession laws. There were 107 great-person outcomes. Population was fixed at 120 per society and crisis input at 0.3, the defaults of [stepRulersYear](../src/game/rulersState.ts). A JSON round trip checked the validity of the isolated state every 25 years. The full save decoder is exercised separately above.

### Can the same distant hall recover from repeated political shocks?

At 520 route metres, each cycle alternated five high-levy reviews with five reviews combining relief, kinship, a strong link, a leader visit and high legitimacy. Over nine cycles both charters regained loyalty every time. These are 90 evaluations of [the allegiance rules](../src/game/settlements/terms.ts), equivalent to 120 dynastic years of review intervals. No calendar, production, hauling or actual secession ran in this probe.

| Charter | Loyal reviews | Restive | Autonomous |
|---|---:|---:|---:|
| Colony | 36 | 18 | 36 |
| Chartered town | 45 | 45 | 0 |

The town caps the levy, so requesting the same rate does not mean collecting the same amount. The recovery combines several remedies. The next comparison should change one at a time and track what each costs the capital.

### Replay both probes

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --input-type=module <<'NODE'
import assert from 'node:assert/strict'
import {initRulers,stepRulersYear,validRulersState} from './src/game/rulersState.ts'
import {baseView} from './scripts/settlements-fixture.mjs'
import {evaluateHall,stageFor} from './src/game/settlements/terms.ts'
import {BREAKAWAY_RULES} from './src/game/breakaways.ts'
import {RULERS_YEAR_SECONDS} from './src/game/rulersRuntime.ts'

const generations=[], forms=new Set(), laws=new Set()
let great=0
for(let s=1;s<=60;s++){
  let w=initRulers(s*7919,['a','b','c','d'])
  const initial=Object.values(w.societies).map(t=>t.dynasty.generation)
  for(let year=1;year<=150;year++){
    w=stepRulersYear(w)
    if(year%25===0){
      w=JSON.parse(JSON.stringify(w))
      assert(validRulersState(w))
    }
  }
  for(const [i,t] of Object.values(w.societies).entries()){
    generations.push(t.dynasty.generation-initial[i])
    forms.add(t.civ.polity.form)
    laws.add(t.civ.polity.succession)
    great+=t.greatEmerged
  }
}
generations.sort((a,b)=>a-b)
console.log({count:generations.length,total:generations.reduce((a,b)=>a+b,0),
  min:generations[0],median:generations[generations.length>>1],max:generations.at(-1),
  forms:forms.size,laws:laws.size,great})

const reviews=120*RULERS_YEAR_SECONDS/BREAKAWAY_RULES.reviewSeconds
for(const charter of ['colony','town']){
  let stage='loyal'
  const counts={}
  for(let i=0;i<reviews;i++){
    const terms=i%10<5 ? {levy:3} : {
      levy:0,kinSeat:true,linkScore:1,leaderAge:0,legitimacy:95
    }
    const view=baseView({routeMetres:520,charter,...terms})
    stage=stageFor(stage,evaluateHall(view,{load:1,capacity:2}).allegiance)
    counts[stage]=(counts[stage]??0)+1
    if(i%10===9) assert.equal(stage,'loyal')
  }
  console.log({charter,counts,reviews})
}
NODE
```

Next observation in a playable build — Can a player name the hall that stopped paying, find it from its notice, explain the new local authority and reverse the grievance without reopening a guide? Repeat with the same population and route but no player orders. Track rival and player actions separately.
