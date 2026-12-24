# Uses of salt

**BLUF.** Salt used to cure meat and nothing else. Now it keeps fish, cheese and hides, feeds herds, seasons a bread diet and lets marching people eat from their packs. A people wants salt in proportion to its fish, hides, animals and grain eaters, so inland farmers and herders buy it and places with brine or shore pans sell it. Being without salt never hurts anyone. One set of rules serves the player by hand, Auto, rivals and daughter towns.

## What salt was used for

| Use | Where and when | Source | In game |
|---|---|---|---|
| Salted meat | Hallstatt, 13th to 12th century BC: eight timber vats, each big enough for 150 to 200 pigs, far more than the valley could eat | [Natural History Museum Vienna](https://www.nhm-wien.ac.at/hallstatt/en/trading_hub/meat_processing_industry), [the vats](https://www.nhm-wien.ac.at/hallstatt/en/trading_hub/meat_processing_industry/meat_curing_vats) | Was there: crock, rack, saltworks barrel. Now started without being told |
| Salted fish | Baltic herring, 14th and 15th century: whoever held Lüneburg salt held the fish trade | [University of Toronto lecture](https://www.economics.utoronto.ca/munro5/11baltcm.pdf) | **New.** Crock at the hearth, or crude salt on a rack |
| Cheese | Salt ties up the water that spoilage needs | [review in PubMed Central](https://pmc.ncbi.nlm.nih.gov/articles/PMC5932950) | **New.** Milk becomes salted cheese |
| Butter | Cork, 1700s: salted for export by ship | [Ask About Ireland](https://askaboutireland.ie/learning-zone/primary-students/looking-at-places/cork-city/moments-in-cork-city-hist/cork-butter-exchange/making-butter-in-the-1700) | No. The game has no butter |
| Vegetables in brine | Salt draws water out and lets souring bacteria work | [University of Minnesota](https://extension.umn.edu/food/preparing/cooking-at-home/food-preservation/fermentation) (modern practice) | No. The game has no cabbage or the like |
| Hides before tanning | Salted hides last for months; unsalted ones rot | [Journal of the American Leather Chemists Association](https://journals.uc.edu/index.php/JALCA/article/download/3609/2802/4022) (modern trade) | **New.** Hides wait for the tanner |
| Livestock | A 60-cow herd short of salt gave less milk and recovered once it had salt again. Animals look for salt, most of all when nursing | [Penn State](https://extension.psu.edu/salt-smart-preventing-deficiency-and-toxicity-in-livestock), [Cambridge, A. Harding, *Salt*](https://assets.cambridge.org/97810090/17640/excerpt/9781009017640_excerpt.pdf) | **New.** A lick: more milk, young sooner |
| People living on grain | Hunters got enough from meat. Farmers on a plant diet often had to add it | [University of Southampton](https://blog.soton.ac.uk/wonderful/wp-json/wp/v2/posts/353) | **New.** Bread, porridge and roots please more, which draws newcomers |
| Rations | US Army ration, 19th century: salt pork or salt beef every day | [National Park Service](https://home.nps.gov/fosc/learn/education/cookrations.htm) | **New.** Fighters, scouts and explorers pack kept food |
| Ships' rations | Salt meat at sea | [UNVERIFIED] | Partly: scouts and explorers by the same rule. Ships unchanged |
| Dyeing | Salt pushes direct dyes into cotton | [Leeds, White Rose](https://eprints.whiterose.ac.uk/id/eprint/121406/) (modern dyes; use with woad or berries [UNVERIFIED]) | No |
| Salt glaze | Germany, from about 1300: salt thrown into the hottest kiln glazes the pot | [V&A](https://www.vam.ac.uk/articles/ceramics-a-risky-business) | Idea: a better trade pot for a people with kilns and spare salt |
| Parting silver from gold | Sardis, early 6th century BC: electrum heated in layers of salt | [Sardis Expedition](https://sardisexpedition.org/en/essays/latw-greenewalt-gold-silver-refining) | Idea: gold is pure in the game today |
| Medicine | Salt water for sore eyes and throats, heated salt bags for pain (1888) | [medical article in PubMed Central](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9236385/) | No. Weak evidence for a real cure |
| Money | Used as currency, 7th to 14th century | [University of Hawaii](https://manoa.hawaii.edu/exploringourfluidearth/chemical/chemistry-and-seawater/ionic-compounds/compare-contrast-connect-role-salt-human-history) | By barter |
| Pay | Pliny links the word *salary* to salt. That soldiers were handed salt as wages: [UNVERIFIED] | [Pliny 31.88, translated](https://sententiaeantiquae.com/tag/salt/) | No |
| Tax | France: near a quarter of royal income by 1789, and riots against it | [Harvard Business School](https://www.library.hbs.edu/working-knowledge/mapping-the-salt-tax-that-helped-shatter-a-monarchy) | Idea for rulers and tolls |
| State monopoly | China under Emperor Wu, who died in 87 BC; argued over at court in 81 BC | [San José State](https://sjsu.edu/faculty/watkins/ironsalt.htm) | Same idea |

## Rules in the game

Code: `src/game/ladder/saltUses.ts`, recipes in `ladder/salt.ts`. Numbers are game balance, not history.

- **One stock.** Crude salt from pans and licks and boiled loaves count together for trade, hides, herds and the table. The hearth crock needs loaves, the rack needs crude salt.
- **Fish:** 8 fish and 1 salt in a crock, in any weather. Spoils about twelve times slower than fresh.
- **Cheese:** 8 milk, 1 salt and 1 log give 3 cheese, each worth two of plain food.
- **Hides:** when a pile is about to rot, 1 salt to 4 hides saves it for the same time again.
- **Herd:** 1 salt to 6 head a season gives 15% more milk and quicker young.
- **Table:** 1 salt to 10 plant eaters a season makes such food 15% more pleasing.
- **Order when salt is short:** curing and hides first. Herd and table only take what lies above a batch of 4.
- **Road:** a pack holds a quarter more salted, dried or smoked food. Fighters going far take 12, eat that instead of the larder at home and return the rest.
- **Demand:** the sum of the needs above, at most 24. It replaces the old rule, under which only people who already had brine kept any and nobody else wanted it. Bought from the Bronze Age on.
- **Learning:** a people that buys salt can learn curing from the loaf, without boiling brine first.
- **Hands:** none go for salt while food is short, one when there is enough, one in ten grown people once a year's food and a reserve lie in store. Then they also gather to sell. Nobody leaves food work.
- **Land:** founders value a brine spring up to twice as much when their people is short of salt.

## Not done

- Salt as a cause of war is only indirect: rich stores draw raids and land near brine is worth more.
- A saltworks makes a little salt from wood and water anywhere, so a rich inland people can escape the trade at a high price in wood. Tying it to shore or salty ground would make places matter more.
- Raiders without a town are left out: they have no herds, tables or tanners.
