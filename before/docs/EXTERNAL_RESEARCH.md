# External research · field guide for Hearthwild

21 December 2026. [Repository evidence](REPOSITORY_REFERENCE_LIBRARY.md) links six source investigations, including code, tests, licenses, issues and maturity signals. [Reuse decisions](REUSE_AND_INTEGRATION_PLAN.md) records the tradeoffs. [Audio and asset sourcing](research/audio.md) includes candidate free collections. [Third-party notices](THIRD_PARTY_LICENSES.md) separates shipped material from possible imports.

## Player motivation and difficulty

| Evidence | What we took from it | Outcome to check |
| --- | --- | --- |
| Ryan, Rigby and Przybylski, [The Motivational Pull of Video Games](https://selfdeterminationtheory.org/SDT/documents/2006_RyanRigbyPrzybylski_MandE.pdf) | Agency, learning and connection are useful design lenses. Give a scout a name, let the player decide whether to commit labor and show what came back. | After one expedition, can the player describe their decision and its cost? |
| [Modeling and Designing for Key Elements of Curiosity](https://todigra.org/index.php/todigra/article/view/1765) and [Outer Wilds talk overview](https://gdconf.com/article/attend-gdc-and-learn-how-outer-wilds-nailed-curiosity-driven-game-design/) | Leave an answer for the player to pursue. Prototype the question before making the spectacle. Field notes show a place and an opportunity. | Do players return to an older lead without a reminder? Can they explain why a promising site failed? |
| [Into the Breach postmortem](https://media.gdcvault.com/gdc2019/presentations/Into%20the%20Breach%20Postmortem%20Final.pdf#page=14) | Telegraph consequences while there is time to act. In Hearthwild a named convoy and its departure window should precede an embargo. | A second observer should be able to identify a cheaper response than reopening the border by force. |
| [Old World postmortem overview](https://www.gamespress.com/en-US/Soren-Johnson-GDC-2022-Talk) and [source analysis of Clans, Unciv and Freeciv](research/societies.md) | Mix character-scale decisions with administrative costs. Let civic and personal promises expire separately. The announcement is a lead, not a transcript of the talk. | Same heir, two relationship histories, different willingness to send an escort. |

## Systems worth studying at the source

- [Factorio dispatch interruptions](https://www.factorio.com/blog/post/fff-389) and [generic conditions](https://www.factorio.com/blog/post/fff-395) suggest a bounded rule for routine exceptions. Keep the ship's primary destination and cargo reservation intact when a berth closes. A steward may try a reachable alternative and then report a blockage. Compare the number of manual interventions, missed deliveries and lost reserved goods.
- [Market Interventions in a Large-Scale Virtual Economy](https://arxiv.org/abs/2210.07970) found different reactions to a transaction tax and item removal in a virtual market. Treat these as cautions about predicting player behavior. Track fulfilled quantities, reserves, travel time and spoilage separately before tuning prices in a physical barter economy. Avoid transplanting another economy's coefficients.
- [Analyzing the Expressive Range of a Level Generator](https://www.pcgworkshop.com/archive/smith2010analyzing.pdf) motivates the nine-seed survey. Bin maps by accessible first food, times to first fuel and stone, climate and water separation. Radial counts are a first filter. Add path distance and worker survival before claiming balance.
- [ODD guidance](https://www.jasss.org/23/2/7/S1-ODD.pdf) and [experiment descriptions](https://www.jasss.org/23/2/7/S7-ODD.pdf) guide the distinction between a yearly ruler probe and a real village. Each new agent model needs entities, scheduling, input data, decisions and a reproduced behavior. [Political probes](PLAYTEST_JOURNAL.md) keep their fixed inputs visible.
- [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/full-list/) and [Xbox Accessibility Guidelines](https://learn.microsoft.com/gaming/accessibility/guidelines) informed focus handling, persistent notes, low-motion options and separate visual cues. Test focus order, real-time pressure and unfamiliar controls with players. Compliance remains unassessed.

## Community signals

A [Dawn of Man discussion](https://www.reddit.com/r/patientgamers/comments/1r5kfq7/dawn_of_man_fun_game_with_disappointing_gameplay/) raises loss of interesting decisions once routine production works. A [Manor Lords stall report](https://steamcommunity.com/app/1363080/discussions/5/590690697298875122/) illustrates how a physically simulated market can feel arbitrary when a player cannot see the haul. These are individual reports. They motivate tests for a second meaningful decision and a traceable failed shipment. They do not measure how common either problem is.

The [Common Sense workshop mod](https://steamcommunity.com/sharedfiles/filedetails/?id=1561769193) and [DFHack's automation](research/societies.md) point toward optional, bounded errands with predictable overrides. Test a worker gathering nearby supplies on a return trip only if capacity, home destination and next task agree. Count the interruptions it saves and the jobs it delays.

## Using evidence

Separate source inspection, reports, hypotheses, local trials and player reception. Health and conflict in the campaign are abstract simulation mechanics. Follow [the historical notes](DISASTERS_AND_COLLAPSE.md) for the limits of evidence on large historical collapses. Keep a record of failed experiments. Before copying or shipping anything, resolve license, credit, file origin and compatibility against the exact version.

### Copper tools vs. stone (December 21)
Bebber et al. (2019), [controlled copper-tool experiments](https://doi.org/10.1016/j.jasrep.2019.101917), find copper awls can outperform bone, stone knives start sharper and copper knives withstand blunting better; copper projectile penetration is not generally superior. Mathieu and Meyer (1997), [stone, bronze and steel axe comparisons](https://os.pennds.org/archaeobib_filestore/pdf_articles/JFieldArchaeol/1997_24_3_MathieuMeyer.pdf), find bronze highly effective at felling but this does not establish a universal pure-copper multiplier. [Ötzi's copper axe](https://www.iceman.it/en/oetzi/equipment) was work-hardened and re-sharpened. Retain Hearthwild's existing balance: stone vs copper axe 1.35 vs 1.70 (+26% rate), pick 2.10 vs 2.80 (+33%), life 420 vs 640 working seconds (+52%). These are design values, not measured experimental ratios. Bronze remains a further improvement.
