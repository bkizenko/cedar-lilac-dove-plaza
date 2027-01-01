# NOW: the one Hearthwild list

**BLUF:** The battle page and the whole new game are each on a private link he can play. His copy on 8126 is still the old build. Next: finish the battle page (guns in first person, river, idle army), then join the finished lanes, then speed.

Last updated 2026-12-29, 15:30 ET. Boris never has to remind anyone: anything he asks for is added here, and leaves only when he has seen it in the running game.





## Sixty-second update: down, cover, and the high volley

- `arms/cover.ts`: whoever stands still under fire makes himself small, in every people. Guns that load at the breech are fired lying down, muzzle-loaders from the knee, bows from the knee behind something. Trunks, rocks, wall corners, ditches and tanks take part of the shots from their side only. Shooters under fire step behind what is near. Getting up costs a moment; the enemy close by brings everyone to their feet.
- Massed bows shoot high by themselves at a crowd with none of their own in it: a quarter farther, over friends and cover, little use against one man.
- Army bar: Get down / Get up, Shoot high. First person: C kneels, C again lies down, C again stands; the company does the same. Bowmen only kneel.
- Later starts: bread till near the harvest, full water jars, more fields, known home land, a third of the grown-ups can build timber homes, First steps with Auto work, a camera over the roofs (`settledStart.ts`, `firstHourGoals.ts`). Other peoples keep bread till the harvest before they arm heavy foot.
- Poses: fireProne, fireLongKneel, fireQuickKneel, shootKneel, shootHigh, crouchLow. Test: `scripts/cover.test.mjs`.

## Forty-sixth update (29 Dec)

- Rowing: the beat was counted from the clock, so every small change of speed made the oars leap to another place in the stroke, and all drawing at sea followed the game's steps of five to thirty a second. Now the beat runs on evenly, oars slow at both ends of the pull, are run out and taken in instead of switched, and the rowers follow the oars. All people's work motions run on the same smooth clock.
- Test lab: named so again. Age is the first thing in it: back, choose, next, and build that age's town. It reaches all eleven ages in every village, old ones too.
- Found on the way: the very first world (opened without a save) was the old classic one, which ended with the Renaissance and had no other systems. It is the whole game now. Test: `first-world`.
- Rooms: town hall, inn, temple, barracks, armoury, stores, market, forge, workshop, tailor and all workplaces have the new walls, windows and light, and age by age their own furniture. Test `room-ways`: every room in every age can be walked from the door to the back.
- `allied-hosts` 1: with the old rule its host also fails in 1 of 4 seeds, so the seeded battle turns on chance.

## Forty-fifth update (29 Dec)

- Ships: canoes beat a beam frigate because a ship was out of action once her crew were dead, and canoe crews in the battle page carried the newest rifles. Now a crew carries the arms of its ship's age, bullets and arrows hardly reach people behind iron or steel, a shell hits one part of a big ship, and later ships are 1.6 to 3.5 times as strong. Eight canoes against one frigate: she loses nobody.
- Houses: new insides for all eleven ages, each with its own walls, fire, furniture and light. From the Medieval house on with a bedroom behind.
- Below decks: most were blocked by their own furniture. Every ship can be walked now, and one can sleep, eat, take arms, load and fire the guns, pump, and fight boarders. Captions like "the drum gives the stroke" are gone.
- On deck: feet keep to the clear planks of the drawn ship. One can go below from anywhere on deck except the helm, on Solar ships too.
- Crews stand to their posts: with an enemy near at the rail on his side, at guns and ropes; else lookout, ropes, scrubbing, walking about.
- Wakes: real waves that fan out from the bow, and foam in flakes. The white stripes are gone.
- New tests: `aboard`, and one in `sea-balance`. `allied-hosts` 1 now fails: levies who had work in hand are called too, and in its one seeded battle the host loses. Over four seeds the host fails 2 of 4 now, 1 of 4 before.

### Asked 29 Dec, 12:07 to 13:47
1. (Done) Interiors. The train coach still has its old look.
2. Tunnels.
3. Civil airport, passenger plane, cargo plane. (Cargo ships exist.)
4. Codex plays the ships on foot (asked in docs/AGENT_BRIDGE.md).
5. (Done) 14:21: choppy rowing; the age changer in the test lab.
6. (Done) Below deck, future ships' strength, crews at posts, captions, wakes.

### Asked 29 Dec, 15:45 to 15:55
1. "like i said player can only be easter orthodox this looks muslim": the player's temple and monastery are Orthodox churches in every age and land.
2. Build menu: show only the buildings of your era; older ones parked under older eras.
3. Later versions of old things: the hand cart is still used in the last ages. Trucks and what comes after.
4. The small moon worlds should be curved, and their craters real ground, not a cover on top.
5. Names of new-born children change from age to age, each culture in its own way.
6. It is unclear how to go from one planet to another and back to Earth.
7. Fog of war on other worlds too, unless a satellite has mapped them ahead of time.
8. A moon base that dies must not end the whole civilisation.

## Twenty-ninth update (28 Dec)

- Volcanoes. The maps already had young volcanoes; now they wake, first 2 to 6 years in, then every 5 to 13 years. 75 seconds of smoke as a warning, and people run. Then lava goes down the steepest way: it takes every building it runs over and starts fires. Ash falls downwind: up to 95% of this year's crop is lost, roofs are damaged.
- One to eighteen years later fields on old ash bear up to 40% more. AI peoples count that when they choose where to live.
- Found: a destroyed building was drawn as a whole one, because ruins only grew old over 20 years. Now it is broken and roofless at once, and black if it burnt. Seen on screen.
- New test: `volcano`. Older failures unchanged: farm-depth 1 and 8, ruins 2.
- Only new worlds have the maps with volcanoes marked. Saves from before that have none.

## Twenty-eighth update (28 Dec)

- No early protection: the player can be robbed and fought as early as anyone.
- AI peoples no longer know where others live. Before, they knew any town within 300 to 1000 m by "rumour", and scouts were steered to unfound peoples. Now somebody has to walk within 34 m of the hall, as the player's explorers must. Scouts go farther out, each time another way.
- Burnt buildings look burnt: scorched, then the roof falls in, then black walls. It stays until mended.
- Rocket launches throw fire and stones up to 60 m: buildings lose up to 55%, people are hurt. AI peoples build spaceports apart from their town. A colony ship is seen to rise from its pad.
- Combat: fleeing men swing past foes instead of turning back and forth; pikemen keep their feet between blows; archers stoop once for all arrows near them and two no longer run for the same ones.
- Tests: new `first-meeting`, `burnt-and-launch`. Changed on purpose because the rule changed: rival-growth 9 to 11 (rumour is gone), and setups in rival-invasion, auto-defence, rival-rearm-ages, coastal-trade, wild-years (somebody must first have seen the town). What those tests ask for is otherwise the same.

### Asked 28 Dec 13:01, still to build
1. (Done in the twenty-ninth update) Volcanoes.
2. Sea level that rises and falls very slowly; glaciers; other natural events. (The game already counts burnt coal and oil and warms from it.)
3. Trains: stations, engines, cargo and passenger cars. Today there are only rails that make carts faster: no train at all.
4. Round war harbour with ship sheds; bigger, deeper ports; other great works. (Ports already have jetty, berths, crane, deep quay, drydock, dredging.)
5. AI peoples weigh today's needs against building ahead, in everything and not only armour.
6. Ancient ruins: they have stages of decay, finds to dig up and old knowledge. Not yet: guardians, inscriptions, a story that joins them.

## Twenty-seventh update (28 Dec)

- The beginning is wilder: AI peoples know their neighbours, the hungry rob each other in the first year, and they go to war among themselves from about second 600. The player keeps his early protection.
- A robbing party is called from the fields and goes back to them. After half a party is lost, that people stays home for 900 seconds.
- Bug found: AI towns spent half their food on heavy armour in the first minute and a half, then starved. Now they keep enough to eat first.
- Checked in two new worlds for 1300 seconds: 2 and 4 raids, 2 and 3 war campaigns, and nobody wiped out.
- New test: `wild-years`. Known old failures unchanged: campaign-host 6, rival-development 22, brain 1.
- Still open: archers snapping round while gathering arrows, more strategy in battle, the first ship bargain hitch.

## Twenty-sixth update (28 Dec)

- **No more twitching in battle** (`sim.ts` separate, `battle.ts` ownSpot, `fieldStep.ts`): men who ran all made for one single spot, and the push that keeps bodies apart threw them half a metre to and fro. Reversals for each man in a minute: Ancient 34 -> 9, Gunpowder 31 -> 4, Modern 23 -> 4, Solar 52 -> 2 to 6. A first version with one hard cap made sieges fail (men could not slip past each other at a wall) and was replaced: only being thrown back and forth is held down. Measured with /tmp/lead/jit.mjs. Crowds in villages use the same push.
- **Riders wait for their prisoner** instead of riding to and fro (`captivity.ts`). Gun crews turn smoothly.
- **A save could be refused** when nomads kept sheep: their newborn lambs had no fleece record. Fixed where they are born, and such saves load again. Test: `nomad-lambs`.
- AI peoples in one world over two years: nobody was pushed into hunger by raids or payments; they did not raid each other for pay at all. That is too peaceful: next.
- `standing-order` 3 now has a fixed random seed; its limit is unchanged. Average survivors 12.4 before and 12.2 after.
- Old failures, not touched: sheep-wool 1, 2, 3, 7 and sheep-native 1.

## Twenty-fifth update (28 Dec)

- **Raiders take whatever that people really has** (`lootPlace.ts`): before, a raid could carry off only food, copper, iron, stone or wood, food first. Now gold, coins, cloth and the rest too, from the building they break into. One table for raids and night theft. Test: `loot-place`.
- **Pay or fight is shown before a raid** in the attack window, when the town is in sight or a fresh spy report is at hand.
- The seven oldest builds on the Mac are deleted (Boris said yes, 28 Dec).
- Next: watch battles on screen; do AI peoples starve each other with raids and pay.

## Twenty-fourth update (28 Dec)

- **Paid not to raid** (`payOff.ts`, from `strikeTogether.ts`): when a raiding party has gathered before a town that sees it cannot win, the town gives up to 45% of its food, each raider carries a load home, and nobody dies. The bold hold out longer. Every people except against the player, who is asked by other means. Test: `pay-off`.
- **Seasonal pay goes on** (`eras/society/feared.ts`): judged by what each people could call to arms (fighters who hang up their weapons no longer look harmless), up to three cartloads, for as long as they fear you.
- **Living by raids alone, measured with no farming at all** (24 people, Iron age start, two years): world 5 lasts almost two years, 2984 food brought in, 9 people and 334 food left at 3388 s; world 77 holds all 24 for the first 600 s and is down to 7 by 2152 s, because the test player attacks towns stronger than itself. Before this round both starved in the first year.
- **Leaders dressed for their age** from the Middle Ages to the Solar age (`portraitModel.ts`, `LeaderPortrait.tsx`).
- **Shorter building panel**: no empty inventory, empty store line, slot count or recipe count.
- Checked: grain becomes bread for every people in a running world; the ten failing cereal tests expect old numbers.

## Twenty-third update (28 Dec)

- **Spies** (`spies.ts`, with the ways of `nightRaid.ts`), for every people: one person listens at a hall by night and tells it only when home: how many are armed, how long the food lasts, what the ruler means to do. Caught, he is treated as a thief. The answer shows in the attack window. A ruler who means to raid, take or squeeze a neighbour sends one first and judges by what he hears. Test: `spies`.
- **A sleeping village needs time to wake** (`defense.ts` stillAsleep): before, it went from 3 to 15 armed in five seconds of the night. 6 to 20 seconds without a watch, 1 to 5 with a guard or tower near. Not against the roaring bands of the wild. Every people.
- **Paid to stay away** (`eras/society/feared.ts`): peoples robbed in the open, and not much stronger, send food each season; rob them again and they stop. Test: `feared`.
- Men with loot go straight home instead of fleeing any way (`battle.ts`).
- **Living by raids alone is still not solved.** Measured: 24 people eat about 1570 food a year; one night of theft brings about 100; 16 raiders against a village of 24 lose 6 to 9 men and bring home 0 to 40. With payments one test village (7 people left of 24) lasts over a year, the other starves; the test player raided only one to three times.
- Next for it: more pay from more peoples, beasts driven home, captured food carts; and a better test player.

## Twenty-second update (28 Dec)

- **Newspapers** (`eras/society/press.ts`), for every people with a printing shop and paper: four issues a year with what really happened. Three rules on the shop: print everything (bad news weighs on people), read it first, or only praise (soothes, until nobody believes it; then it is worse than none). Rulers choose by character. Towns that begin in the age of steam or later have a printing shop. Test: `newspaper`.
- **Shorter hitches**: a ruler's last weighing and the shipwrights' bargains are done a part each tick (`brain.ts` weigh, `imagine.ts` purposeParts, `shipChoice.ts`). Electric/Atomic town, 200 s: longest single part 399 -> about 180-226 ms, about 5 above 70 ms.
- **The choice in force is marked in gold** on every town decision card (`EraCard.tsx`).
- Looked into: 30 men beaten by "20 soldiers" in one world were facing more than 40, because the town arms its people. They do arrive together. Not a fault.
- Still open: spies; leader portrait for late ages; the first ship bargain of a game is still one lump (~150 ms).

## Twenty-first update (28 Dec)

- **Attack orders on open ground stand** (`standingOrder.ts` standAdvance): men sent into a fight no longer run after one or two deaths, drop their weapons and go to gather food in the middle of it. They fight until nobody is left near, then hold the ground and wait. 30 against 20 in three worlds: before, both sides scattered with 19 of 20 enemies alive; now the enemy is beaten and the ground is held.
- **Posts survive an alarm** (`defense.ts` mobilize): a soldier sent to stand somewhere was turned into a worker after every raid (48 of 48 trials). Now 47 of 48 are back at their post; the last was badly hurt and still sheltering.
- **The same heart in the world as in the battle sim** (`battle.ts`), for every people. Raiders still run early: they come to steal.
- **Buildings already burning are left** (`sim.ts` nextPillage): some attackers stood still in front of a burning house because it was named to them again and again.
- **People in old late-age saves get clothes** (`handDown.ts`).
- New tests: `post-kept`, a third case in `standing-order`.
- Still open: an army of 30 loses against 20 soldiers and an armed town uphill; hitches of up to 0.4 s in late ages; spies and newspapers not begun; leader portrait for late ages.

## Twentieth update (28 Dec)
- **Armies ran after losing two of fifteen men, while winning two to one.** A company in the world broke at a tenth fallen (company/breaking.ts); the battle page had been mended, the world not. Now both fight alike, and those sent to take a town, or before their own hall, hold longest. A general wants 2.2 times the strength he expects to meet (was 1.6) and no longer counts the home guard twice. campaign-host: all nine pass (1 and 6 failed before, and the game was wrong, not the tests).
- Late starts: no mammoths, nothing that attacks people within 190 m of a town, no "learned to weave baskets".
- Rifles in the racks indoors from the Industrial age.
- Found, not mended: about one posted guard in five is left standing idle away from his post after a fight he was hurt in (scratch test over 60 seeds). battle.test 8 may fail by chance for this reason.

## Nineteenth update (28 Dec)
- **The eighteenth update made a later start win at once** ("The Keepers of Craft" counts working crafts, and all were handed down). Only what was learned here counts now (victory.ts).
- Saves begun in a later age before the eighteenth update are mended when loaded (methods/handDown.ts `mendLateStart`): a people that lacks the crafts of three ages it has passed is given them. Checked on six old saves. Their people still have no clothes at first.
- From the Industrial age whoever is called up takes a rifle and powder from the stores before a blade (arms/issueGun.ts); the rifle goes back on the rack. All peoples.
- Rooms of the age of engines: iron stove, sofa, radio or television, a desk where the throne stood. Roof and light were in already.
- Big towns raise a floor on one building for every 35 people at the same time.
- Sickness that spreads is in the game already (eras/sickness.ts); spies and newspapers are not.

## Eighteenth update (28 Dec)
- **Whoever started in a later age knew almost nothing of it: 134 of 148 methods were missing at the Atomic age.** The record of what a people knows was opened on the first day, after `knowing` had run. Now it is opened first (settledStart.ts). Saves begun before this keep the gap.
- **AI scouts were called off to building sites** (`assignBuilders` took anybody under orders), so campaigns waited up to 13 minutes and ended. Seed 12 age 5: the host of 34 now marches after about 11 minutes, most of it the scout's walk (291 m each way, a rhinoceros on the way). A scout within 96 m of a shut town may count it from there.
- AI navies: only the dearest known ship was ever weighed, so nothing was built when it did not pay. Now the best that pays; they build the slipway and deepen the quay first. Late towns by the sea begin with a harbour. Seen: an AI people laid down and launched a submarine on its own (seed 5 age 8, with an enemy port put there by the test). Carrier by an AI: not seen.
- Reviews may now be spread over several pictures (`extensionTickParts`); trade reckoning does a third less. Parts over 25 ms at age 8: 106 before in 200 s, 61 after in 150 s. The longest is still 399 ms.
- Leaders dress for their age: top hat, felt hat, sash.
- Not done: rooms, faster town growth, portrait drawing.

## Seventeenth update (28 Dec)
- **In every later start nearly everybody was without clothes, and the blocky people (the default) had no dress for any age after the Middle Ages.** `clothe` in settledStart.ts gives every people clothes and some coats; `scene/laterDress.ts` cuts doublets, waistcoats and top hats, suits and dresses, shirts and jeans, solar dress, and field dress for soldiers. Each people now wears its own age, not the player's. Stone Age rivals still start without clothes (that would change the default world).
- Rich Auto and AI towns build upward from age 7 (`buildUpward`): seed 5 age 8, all floors set to one: after 1,800 s the best town had 13 buildings of two floors and 2 of three. Slow on purpose.
- A rebuilt house no longer loses floors above six.
- Ships go down by one end, burning; guns and tanks burn after they are lost (`scene/wreckFires.ts`). **Smoke over water was drawn under the water and could not be seen**: guns, planes and burning ships fixed.
- Not done: hitches (357 steps over 120 ms in 15 minutes of age 8), rooms, AI steel ships, long scouting.

## Sixteenth update (28 Dec)
- **Every building was held to the look of the Renaissance (age 5) at most: `Math.min(5, age)` in buildingFabric.ts and sim.ts.** Now each age builds in its own look (LAST_STYLE 10). Models for the later ages existed already.
- Towns that stand at the start of a later age are high in the middle and older and lower at the edge (settledStart.ts growTown). From age 7 steel frames let stone-faced buildings rise to ten floors anywhere.
- Aircraft carrier (sea/carriers.ts): plan 'carrier', planes from the deck, guns of late ships shoot at planes. Bombs and shells now harm ships (guns/atSea.ts). Real planes and fuel in a village. AI peoples build it only if their yard chooses it: not proved.
- AI war watched at ages 5 and 7: guns go with the host, fire, are taken by the enemy; planes fly. One fault fixed (a gun without a crew stopped the step).
- Not done: burning wrecks, rooms.

## Fifteenth update (28 Dec)
- Soldiers and horsemen stood about 5 to 40 m from beaten raiders. Three causes: the pursuit was missing from the build, the alarm told them to hold, and badly hurt runners could not be struck. Now soldiers by trade all go after beaten or lingering raiders, riders up to 150 m; called-up villagers still only a few more than flee (pursuit.ts, defense.ts, conflictIntent.ts). In the same fight 14 raiders were down to 1 in 24 s; before, 10 of 14 were left after 60 s. Test changed on purpose: pursuit 1.
- Torpedoes run through the water, leave a white track and strike later (sea/war.ts). Shells throw up water round a ship.
- Big explosions: fireball, thrown earth, a column of dark smoke; bombs, rockets, warheads and exploding stores are now seen at all (strikes.ts burst).
- Wild camels on open dry ground, one or two herds.
- Cost of the newly built-in systems: 4 to 7 percent of the simulation. About 11 ms a step at the start, 28 ms in the Electric age, longest step 533 ms (measured on the cloud machine).

## Fourteenth update (28 Dec)
- **Build fault found: package.json said "sideEffects": false (since the first export, 26 Sep). Files that only register themselves were cut from every built game.** 20 system hooks never ran in the played game though all tests passed: arriving peoples (civs:review), AI strategy (strategy:think), village minds, safeTown, pursuit, autoPack, arrow jars, powder, rails, wealth, war relief, power grid, atomic, information, solar worlds. The line is gone; scripts/ordnance.test.mjs guards it. Watch balance and frame rate now that they run.
- Heavy arms in the village (src/game/ordnance.ts), for every people: the barracks builds the artillery of its age (paid, crewed by free people, refilled from the stores within 46 m); the airfield sends up planes (fuel each minute); balloon at the barracks; riders are lancers and light horse, chosen at the stables. AI peoples build pieces, take them to war and send up planes.
- First person in the village: G charge, H hold, L line, B back (Q still opens the orders).

## Thirteenth update (28 Dec)
- Nomads (src/game/nomads.ts): peoples without a town. Horse herders and desert herders, all invented. Tents, fire, folds; every season they strike camp and walk with the herd to the next of about four camps. They trade meat, wool and hides with a village near by, drive off beasts at night when their own herd is small, fight, and leave when outnumbered. First clan after about a third of a year, at most two at a time. They do not count for the dominion victory.
- Camels: a full herd species (milk, meat, strongest pack animal). Desert riders sit on them. No wild camels yet: a village can only get them from a clan's herd.
- Tests: scripts/nomads.test.mjs. Known failing before this: civs-landing 1, husbandry-commands 5.

- Boris, 28 Dec 08:54: "Yes. Obviously how much loot u can take on a raid depends on place ur raiding but i think thats common sense" (yes = delete the seven oldest builds on the Mac: done.)
- Boris, 28 Dec 08:54: "I thought that was already in store? U can steal what each civ has why do we need to program that in?"
- Boris, 28 Dec 08:58: "Comtinue"
- Boris, 28 Dec 09:16: "Codex doung the testing?"
- Boris, 28 Dec 13:01: "Indont think we should keep esrly protection. Also do the AIs have same brain as me? If so they shoukdnt rob someone unless they habe explored and know they exist. Are the ancient ruins fleshed out? / Some ppl shoukd be wiped out. Also when buikdings get burned they basically stay the same there is mo change. / Also should have volcanoes in game, soil around should get more fertile afrer eriptions, / Rising and lowering sea levels but this should be very slow. Other natural things. Maybe glaciers as well idk / There has to be this tug btwn immediate priorities and being proactice richt so w heavy armor lime everything else it has to be a balance on investing in infra. / Also is the railcar railway system fully srt up w train stations? And cargo cars and passenger card and stuff too? Bigger and deeper ports? All that. Want to be able to buikd ports like the carthaginian circle port and other cool types of infra. / The space launch pad shoild kick uo debris when rockets go off which is harmful to incentivize ppl to build further away"
- Boris, 27 Dec 19:53: "No auto work should start off. But in ur tests u can turn it on. / Is everything from the battle sim in the game?" Decided: Auto work is off at the start of every game.
- Battle page kinds that the village game cannot make yet: all artillery pieces with crews (guns/), all aircraft (air/), light horse and lancers (horseKinds.ts). placeGun, launchCraft and Unit.horse are only used by battleField.ts (nomad riders apart). Battle page only: nobody idles (fieldStep keepAtIt), first-person company keys (walkMode FIELD_KEYS). Next: bring these in, for every people.

## Twelfth update (27 Dec)
- Weapon bug found: after a punch the hands stayed fists, so a weapon picked up later never came into the hand, and a fresh one was not drawn. Now it is in the hand at once, also with a load (fighterHands.ts armNow). Fighters with a load show their weapon.
- Battle page: "Open sea" (src/game/battleSea.ts). Ships are troops; ten kinds from war canoe to submarine; the rules are those of the village game. Ours are tinted blue, theirs red there.
- Ships keep apart, ships with guns may be ordered to attack without boarders, no ship sails off the field, big guns hit harder.
- Peace of a great power now takes most of a year to settle or fade, and needs a real power (it was announced in the first seconds of a new world).
- Not built: carriers, torpedo tracks, nomads (next).

## Eleventh update (27 Dec)
- Late ships have hulls of their own (they were stretched cogs): ocean ship, gun ship, steamer, freighter. New: ironclad, destroyer, battleship, submarine (src/game/ships/steel.ts, src/scene/lateHulls.ts). Submarines are unseen until close; destroyers hear them.
- Fighting ships burn coal or motor fuel as they go and crawl when it is gone (sea/bunkers.ts). Planes already needed motor fuel. Funnel smoke, gun smoke.
- Pax (src/game/pax.ts): a power far stronger than the rest thins out robber bands and wars among the others; a young land has up to 1.6 times as many bands and quicker quarrels.
- Measured: in a later-age start 3 of 10 of the player's people stand waiting because Auto work is off at the start (design rule 15, his own). Asked him whether to change it.
- Not there yet: aircraft carriers, passenger planes, torpedo tracks in the water.

## Tenth update (27 Dec)
- Long spears (every second spearman once a people knows the hoplite's trade) and curved swords (steppan, sandrill, vedara peoples): src/game/meleeKinds.ts. Pikemen carry a pike that is seen.
- Phalanx as a shape; every shape is learnt by standing in it (Unit.ranks, formations.ts practiceIn). 14 battles of 42 spears each: line won 0, shields 9, phalanx unpractised 9, practised 11 with nearly twice as many left.
- Louder fights: more voices and blows at once. Tests changed on purpose: sound caps 5 to 8, five shapes instead of four, 'phalanx' is no longer the example of an invalid shape.
- The Mac disk filled up with my old builds; keep only the current one and the one before.

## Eighth and ninth update (27 Dec)
- Orders to attack stand until the town is taken, burnt, given up or empty, or he gives a new one.
- Battle page: an army sent among the enemy goes in fighting (it walked in with its back to the spears before, which is why nobody got over the bridges). An enemy that holds its ground comes out when shot at, when somebody is near, or after 40 seconds. No village horn in open country.
- Loading is seen: ramming a charge, changing a magazine. Bodies turn instead of jumping round.
- Houses can be entered; ring on the ground where he clicks; follow distance 8 m; leading from the front; people use a breach; torch hint; tribute in food.
- Honest numbers, living from raids alone (gathering blocked): one seed of three grew (24 to 47), two shrank to 4 and 2. Untrained villages died out. Not solved.
- Known: battle test 8 (posted fighter back to 'hold') fails in the bare test loop since a merge on 27 Dec; not looked into.

## Master plan, 25 Dec evening

1. **Battle page.** Done: guns and cannon in first person; the enemy at the river. Open: an army without orders still loses about three fights in four; more formations; the four extra grounds (team-siege).
2. **Join the lanes that are built but not in the game.** team-ui (farming found, new ways), team-allegiance, team-build3d, team-build3d-late, team-jams, team-brain2, team-worldlife.
3. **Speed** on an 8 GB Mac: village at 1x and 16x, battle page.
4. **Main game play-through** with neighbours: trade screen seen working with a real partner, wars and trade often enough, hard levels.
5. **Release to 8126** (its server must be restarted on his Mac).
6. **Sea battles and air war.**
7. Later: home screen, contest maps, Earth maps, several players.

### Asked 25 Dec, 20:01 to 20:03

1. `main` Run the realm in first person: I Village, K Council, J Ages, on the same pages as from above. `next`: build and trade from first person.
2. `main` City-states: a settled people on good land under a quiet ruler wants one town; restless ones, herders and seafarers want many. `next`: watch it in long games, and show it (name, look, what they want from you).
3. `main` A specialised town gains more with every age (see 6b). `next`: towns that depend on each other for goods.
4. `main` Quests: one goal at a time for every age, from the first fired pots to another star (src/game/quests/ageGoals.ts). Only work really done closes it. `next`: more places to find in late ages.
5. `main` Every people climbs the ages by itself. Seen 26 Dec on Auto, each town started in the age named and left alone: Iron to Classical (about 6 years), Classical to Medieval (about 8), Renaissance to Industrial (steam engine built from its own coke, steel and bronze), and an Electric town went from no industry to making current and speaking on the radio (2 of the 3 crafts of the Atomic age). A normal new game from the Stone Age has its forge craft in year 12. `next`: Atomic, Information, Solar; one unbroken game from Stone to Solar.
5b. `main` Two faults that made a save unreadable: a carrier called to a fire while loading for a trade; raiders who joined us while still aboard their ship.
5c. `main` Goods parked out of reach no longer block a workshop for good; a rival now builds its ship by its own work and sails.
6. `main` Space as the end of the game: every game has its own solar system (1 to 3 moons, rock near the Sun, gas giants with moons far out), 13 kinds of world. Towns there can be visited. The last deed is a town sent to another star: a win, and the game goes on. A test plays it from raw goods to a living town. `next`: seen on screen, a launch to watch, more that is different to do on each kind of world.
6a. `main` Other worlds look like themselves: craters, lava, salt, ice cracks, cloud decks; sealed domes, space suits, no trees; the clock shows the cold or heat outside, people live at the warmth indoors. Seen drawn: all 13 kinds. Each kind has its own landmarks (mesas, arches, ice spires, volcanoes, salt pillars, geysers, cloud towers) that people walk round, its own sky (stars, the world it circles, rings), ores, drifting dust or snow, and storms that dim the panels. The small map shows it all from the start. Giants have a flat deck and no ground. Open: more building kinds there; supply ships for the cloud towns.
6a2. `main` A rival left alone in the last age builds rockets and a ship, sails and lives on another world (tested with goods supplied; not yet seen in one whole game from the Stone Age).
6a3. `main` A map that fell back to a gentler valley came back as another landscape after a load (some highland seeds, and other worlds). It now comes back the same. Saves made before keep the ground they already load with.
6a4. `main` A worker could wait for ever for goods parked against a new wall (any people, the player too). The goods are now dragged to where a person fits.
6a5. `main` Each kind of world has troubles of its own (docs/eras/solar.md). Before this nobody survived on any of them: the ship brought food for four minutes and there was no growing house. Now all 13 keep their town alive when left alone. `next`: supply ships to the giants; the same troubles for rival colonies, which are still kept by numbers only; more depth from space sources.
6a6. `main` Institutions cost a rival their yearly upkeep every 90 seconds: 9 to 24% of all its wood. Now once a year.
6a7. `main` A growing town plans its later buildings (the food bar was higher than families ever let it get, and one open site stopped everything).
6a8. `next` About 45 older test files fail for reasons older than this week (default worlds changed under them). To be gone through one by one: fix the game where the game is wrong, the test where the rule changed.
### Asked 26 Dec, 11:48
1. `main` **Rich and poor cities you can see** (src/game/wealth/standing.ts, scene/wealthLook.ts, scene/streetLayer.ts). A town's rank is counted from its stores per head, public works, homes, food and order; its dirt from crowding against wells, piped water and drains. Walls fade and stain or stay fresh; mud, refuse and broken boards, or laid stone, planted urns, lamps and figures. A splendid hall gets a paved court. Families buy gold, silver, glass, carved stone, wine and painted pots out of the store, leave them to their children and sell them before their land. A council of hundreds can no longer hold all in common, so great towns grow unequal. The hall's card says how the town stands. Every people alike. `next`: people's clothes by class beyond dyed cloth; rich quarters; raiders who go for the richest house; first-person look inside.
2. `main` Other worlds have different challenges. `next`: deeper.
3. **Pacing stays as it is until the game is done.** Then modes: Short, Normal, Long.
4. Shouting and battle sounds: one system for the battle page and the game (fightSounds.ts). He has not said whether it is strong enough.
5. Old builds on his Mac: deleted 26 Dec with his yes; three newest kept.
### Rule, 26 Dec 10:11: nobody is forced
People trade, build roads, wells, power and stores, and prepare ahead because it pays them, in every age. Never by a script, a quota or an order. Goals and quests are offers: "Not now" always works. Measured in one game left alone (seed 4242, 2 h 40 min of play at 1x, up to early Bronze): 50 trades offered among 7 peoples, 38 agreed, 28 finished, 6 lost on the way; 40 wells, 6 docks, 12 storehouses, no paved road and no bridge yet. `next`: the same count for every later age, and roads.
Pacing measured the same way: Stone to Bronze about 2 h 25 min at 1x (36 min at 4x); later ages about 1 h to 1 h 20 min at 1x each, on Auto. (An earlier table was three times too long: those test games had years of 600 s.)
6b. `main` A specialised town gains by what history shows: workshops several times over from the Industrial Age, farms far less (Adam Smith's pin makers).
6b2. `main` Farm machines free hands: reaper (Industrial, beasts), tractor with thresher (Electric, motor fuel), robots driving them (Information). In a test one tractor and driver brought a harvest home in 15 seconds of work instead of 130. No machine or fuel, no gain. Measured over a year in one town of 40 on Auto: field work took 8.1% of everybody's time by hand, 1.7% with tractors, 1.2% with robots; at the height of harvest 97% of people against 31%. `next`: a tractor to see on the field.
6c. `main` Riding, guns, cannon, bare hands are skills beside bow, spear, blade, shield; pilots get better by flying. Drill stops at half mastery; a real fight teaches about two and a half times more than before.
6d. `main` Own models for 124 of 137 buildings. Without: trench, moat, training ground, vineyard, farm, bridge, pen, ink house, watermill, windmill, aqueduct, fishpond, canal (some are drawn by an older way).
7. `main` From the battle page into the game: ranks that hold together, panic man by man, trampling, faster horses, shouting, small standards. Still only on the battle page: braver soldiers, one-key orders in first person.

## What the night showed

| Measured in 32 worlds, player village on Auto | Start of night | Study finished 07:04 |
|---|---|---|
| Violent deaths per 1,000 people a year | 121 | 15 |
| People at year 15 | 35 | 57 |
| People at year 20 | 31 | 80 (only 4 worlds got that far) |
| Reached Bronze by year 15 | 35% | 42% |
| Hunger deaths per 1,000 a year | 12 | 15 (22 in the study before) |

Faults found and fixed overnight. The study above includes all three:

1. **People stood on guard for years.** A hostile village close by, even its farmers, kept half the people "defending". Fixed 04:48.
2. **The whole world lost its way.** One stranger near a gate made it open and shut on every step, and each change threw away everybody's route. Fixed 06:10. In one saved world, village 2009 was at 30 people with no food in year 6; replayed from year 5 with the fix it had 41 people and every field but the newest sown in year 8.
3. **Miners stopped about 6 m short of ore on slopes**, so iron was never dug. Fixed 02:50.

Auto reached the Iron Age by itself for the first time, in one test town that started in Bronze. It took about 10 game years. Never yet seen: Classical or later reached in a natural game.

## Still open, in order

Every ask from Boris since 2026-12-24 morning, ordered by how much it changes the game. New asks are added here, not chased. Marks: `live` he can see it on 8126, `main` waiting for a release, `now` being built, `next`, `later`.

### A. The world plays well
1. `main` One brain for every people; today about fifteen Auto modules serve only his village (team-brain)
2. `now` Villages do not starve for stupid reasons (study of 09:53 to read; Codex cloud on two seeds)
3. `now` People do not get stuck: gaps between buildings, mountain paths (Codex cloud; right of way is on main)
4. `now` Combat like Age of Empires and Halo Wars, with a playable battle sandbox he can adjust (team-war)
5. `main` Expansion of buildings works; every building can be bigger and taller, with real gains (team-build)
6. (dropped by Boris 11:32 as a separate system; the shared brain weighs surplus like anything else)
4b. `main` People run: to a fight, in flight, in a hurry, with stamina; raiders come in as a roaring mob, not single file; people under attack fight back by default with the tool in hand or a weapon from the store; fighting sounds redone (team-war)
6a. `main` A new world always starts, or says why and offers the file
6b. `now` The mind on hard settings: it must build, quarry and house its way out of hunger, and outlast year 10 on Apocalypse; with thousands of food it must cut wood, quarry, arm and fortify by itself (team-brain)
6c. `now` Winter is not always snow; a farming sandbox he can play with (Codex cloud)
6d. `now` **60 pictures a second in the village, at 1x and 16x, and on the battle page** (measured on his Mac 25 Dec: 37 to 44, 16, 60). Speed on larger maps with few people; nothing unexplored is drawn or worked out (team-speed)
6e. `main` More than two miners at one place, by how much rock face there is (team-build)
6f. `main` Walls that hug the buildings, round the fields, in one stroke (team-build)
6g. `now` Trades of any size, really carried; beasts and carts carry more; roads between peoples warm relations (Codex)
7. `live` Clothes by default on Auto; newcomers dressed for the season; cold hurts more with difficulty
8. `live` No limit on peoples landed by hand; revealing the map introduces everyone

### B. The world has depth
9. `main` The hunter-gatherer age long and full (team-forager)
10. `main` All ages at once, in full: Iron, writing, early steam (team-eras); Classical, Medieval (team-middle); Renaissance, Industrial (team-powder); Electric to Solar (team-future)
11. `main` Who owns what: richer families, inheritance, dyes and fine clothes, showing wealth and becoming a target, towns that specialise, private economy or commune by size and government (team-wealth)
12. `main` Salt matters (team-salt)
13. `now` Travelling deals (Codex; goods work on a test page)
14. `main` Quick deals: one screen with every good deal
15. `next` Civs shaped by their land; random civs mix real styles

### C. It looks and feels right
16. `later` Home screen in the new style (Claude)
17. `live` The new HUD in the real game, dark and pale by people (look approved; test page live)
18. `main` Leaders on the trade screen who move and react
19. `main` Town and people names in each language; your own name, colours, emblem (team-names)
20. `live` Road tool: stone roads you choose to lay (team-build)
21. `main` Achievements with a pop-up, and 100% completion
22. `live` Hold the Wall and Night Watch out of the music; The Long River less often
23. `main` Music: no shrill high parts, the sound of real instruments as in the raiders' piece; new pieces for defence and night; better fight sounds (team-sound)
23b. `main` Flint found by rivers and in chalk (team-forager)
23c. `main` Walls: four gates by default (one a side, one each 90 degrees on a circle), gates turned across the wall, smooth curves, a ring around the buildings only (team-build)
23d. `now` Gates open in peace and shut for enemies; in guard mode, guards stand at gates and towers. Breaking a wall depends on the weapon: sticks and spears barely mark it, fire is slow on stone and brick (team-war)
23e. `main` Raiders think: with a boat and open water into the village they sail in, and they look for the gap before the wall (team-war)
23f. `main` Roads join places people really travel between, look better, and pay: realistic speed on foot, much more for carts and pack animals, trade and closeness between towns. No racing-game boost (team-build, then Codex)
23g. `main` The trouble screen (stability and biggest problems) as pictures instead of text
23i. `main` Horn and call to arms confused: people left standing armed in a field go back to work by themselves (team-war, first)
23j. `main` The horn means everybody rushes to fight; a side that outnumbers the enemy does not run (claude/fix-horn)
23k. `now` **First priority:** on main, being proved with real mouse and keys, then released; ends only when one side is dead or fled. The battle sandbox is the real game with only troops: the same controls, camera, formations and enemy, to fight and enjoy, not a film of a fight
23l. `main` Fighting skills in detail: bow, blade, spear, shield; hunters start as better archers and spearmen, not one to one. Archers reach further
23m. `main` Training grounds, and drilling that goes on until told to stop, with a clear gain
23n. `main` The answer to raiders fits the threat: about two to one by strength and skill, the rest keep working (claude/fix-horn)
23o. `now` Peoples trade with each other, and with Auto on trades are offered: loads worth the walk (worth, weight, distance, risk), worked foods and goods first, standing trade routes, better terms for both the longer you trade (Codex + team-trade)
23p. `main` Every people has the same mind as the player's village: a bit above average by default, with outliers both ways; they wall and fortify when it pays, deal with raiders, hire them, and keep relations with everybody (team-brain, team-raiders)
23q. `now` War means war: a declared war brings marching hosts, battles, sieges; siege weapons for every age, also in the battle page (team-siege)
23r. `main` Peoples rise and fall: newcomers land, colonies, collapse, successors; every map has smaller islands around it (team-worldlife)
23s. `main` Walking and hauling slow down by the steepness of the slope, realistically (team-worldlife)
23zc. `now` First person with the controls of a big first-person RPG, in the village and on the battle page: look, walk, sprint, jump, sneak, swing, power blow, block, bow, pick up, talk, trade, work with the tool in hand, belongings (team-fp)
23t. `main` First person inside the battle page: walk among your troops, fight, give orders (team-battle)
23u. `now` (25 Dec: the blocky Indie people stay, only their motions and cost get better) **3D revamp of everything**, started now because it is the biggest job: buildings to classical (team-build3d), buildings to Solar (team-build3d-late), people, animals, plants, ships (team-life3d)
23v. `now` Farming is found as it really was: wild stands seen, spilled seed sprouts, trials, coming back over the seasons, neighbours copy (team-discovery)
23w. `now` "Trying things" to learn new ways: complete redo, one clear and fun way for all ages (team-discovery)
23x. `now` Children only from a woman and a man (team-herds)
23y. `now` Allegiance: towns with a purpose (mining, farming, harbour), breakaways alone or in groups, leagues, colonies that part as friends; peace with tribute or land by who is winning, grievances (team-allegiance, team-siege)
23z. `main` Arrows as a real good, shields seen and used, whole village trains in winter, discipline as a skill (team-war); sea fights by age: ramming, boarding, bows and engines on deck, oars or sails (team-sea)
23za. `now` The leaders get further ahead, yet peoples rise and fall by rulers, climate, harvest, sickness, war (team-worldlife)
23ze. `now` **Combat the owner plays every day (first priority):** formations that hold, veterans keep ranks, formations hit harder, a charge can strike fear (battle-field); arrows and shots miss, shooters break down hand to hand, hand guns (team-war); artillery (team-siege); tactics of every age read from the sources, docs/TACTICS.md
23zf. `now` Commanders with promotions who pack up an army and unfold it (team-commanders)
23zg. `now` Tutorial for someone who never played; cut the fluff (team-ui)
23zh. `live` Battle page at a private link, rebuilt with every combat fix
23zd. `now` Peoples settle new islands and continents by ship, by their own judgement: explore, choose a shore, send families with food, seed and animals, a harbour that links home; the player too (team-allegiance with team-sea)
23zb. `later` Houses of nobles in later ages
23h. `now` Deals of any size, carried by real people, carts and animals; roads between peoples (Codex)

### D. After that
24. `later` Speed at 1,000 people
26. `later` Huge wonders
28. `later` Contest maps: basics on your own island, the riches on one in the middle; Earth-like maps and parts of Earth (lowest priority)
29. `later` Multiplayer (bottom of the list)

## Saved for later, by Boris

- When the HUD changes, keep today's HUD: players may choose between this indie style and the realistic one. The start screen stays as it is for now; a glass version waits on claude/home-glass.
- Talking to a ruler needs a messenger or a journey, and the meeting shows the real place (DESIGN-ERAS-AND-PEOPLES 7a).
- As the realm grows, the player hands over towns and thinks about bigger things; new continents and worlds bring back the first-day feeling.
- When things stay calm too long: trouble with a real cause, such as plague from crowding. He likes peace, he does not want boredom.
- Huge, rewarding wonders, like Stonehenge in Dawn of Man.
- Lords and centralisation. First person last.

## Rules that stand

Design: `docs/WORLD-DESIGN.md`. Every system applies to every people. No scripts or points for rulers. Few words on screen. Never weaken a test. Never touch his game tab or saves. Plans carry no durations. GitHub issue #4 is the shared inbox; Claude leads and handles releases.

Older requests: `claude/MASTER-LEDGER-2026-12-05.md` and the dated request files.

### Added 2026-12-25 afternoon (combat sim is the top item)
- Battle page: choose armies first (every kind, numbers, skill), field with no village HUD. DONE, on the link.
- Archers stand on walls, attackers climb with ladders. RUNNING (siege).
- Light horse and lancers, charge that frightens, loose order fast and tight order slow, one click = company. RUNNING (battle).
- No circles round people; health bar when chosen or fighting. DONE.
- Low graphics: no detailed trees. DONE.
- Unasked roads only between settlements. DONE, waiting for release.
- Usage is limited: only combat lanes run; ui, speed, first person, commanders, discovery are paused.

## 26 Dec, afternoon: what Boris asked while playing, and where it stands
- Own hand (first person, village and battle page the same): every blow, bullet and arrow counts on whoever stands there; no more victims stuck at 12% health; a stab in the back kills; a horse knocks down; the butt works. Range decides. `scripts/own-hand.test.mjs`.
- Ammunition: magazine and belt on screen, R reloads, pistols (key 2), rounds of the fallen are taken up by walking over them, no bow drawn without arrows. New guns: sniper, submachine gun, shotgun, marksman, assault rifle. A short right click keeps the eye on the sights.
- Drill: hardened troops (rank 4+, drill .7+) never run; rank and drill add to every blow. Bullets kill more and wound less.
- Orders: a click on the ground means go there; riders stay with the leader; orders are heard; speed buttons on the battle page; 500 a side in several lines.
- The enemy that attacks does not stand under fire and finishes a beaten few (`fieldPress.ts`).
- Bar and rail grow with the window.
- Next, asked 26 Dec: weapon switching and pick-up (weapons, flag) in the village; live as raiders; 60 frames in the main game; an annexed town keeps its buildings and only flies the new flag; commanders with real plans (Cannae, Gaugamela, Leuctra, Austerlitz); tanks, rocket launchers and more troops for every era; much more detailed late houses; new-world peoples far ahead or behind.
- Known: scripts/battle-field-retreat.test.mjs 1-3 rest on the exact course of an old fight and need a new fixture; battle.test 8 (posted guard goes back) fails in the full file, passes alone.

## 26 Dec, 16:57: Boris's next asks
- New buildings in an annexed town are in the style of the town that took it (so it is: only what already stood keeps `raisedBy`).
- Building materials and structure should differ by biome. He has asked before; to him it all looks the same now.
- City grandeur after historical examples; later eras build much taller; bigger and deeper works, above all ports deep enough for big ships.
- Information age: a robot uprising as a possible threat to fight.
- Slavery and servitude are not built out: captives, servitude, and their attempts to rebel. For history's sake only; he is firmly against all of it. Show the cost and the resistance, never as a reward without a price.
- Crime a bigger issue; prisons needed.
- In later eras older buildings become obsolete.
- 16:59: the test lab does not really work for ages after the ancient one; one should be able to try to capture people, as in life; the player can forbid slavery and set everybody free.
- 17:00: what other history is missing; more markets and stocks; clothes, goods and food that change with the ages; spices that grow only in some lands and drive world trade; opium and other substances (he does not approve of them, it is for history); ideologies.

**Boris, 26 Dec, 17:08:** "Remember all the mechanics and stufF of SIM, commanding the armoes and all that needs to he in the game w the fixes. Also in fame u should be able to raid storehouses at night of other tribes without declaring war but if caight could be imprisoned, killed, etc"
- Night theft from other peoples' stores: no war declared; seen → chase, prison, death or a grudge. Same rule for every people.
- Everything the battle page can do (orders, formations, commanding whole armies) has to be in the real game.

**Boris, 26 Dec, 17:09:** "Or raiding other thinfs feom village. Want interiors to buildings as well in first person but that can be last. Ive give. U a lot to work on i wamt update in 2 hrs with whats done, left, master plan"
- Night theft is not only food: animals, weapons, goods, coins.
- Interiors in first person: last on the list.
- Update at 19:09 with done / left / master plan.

**Boris, 26 Dec, 17:11:** "Also ppl should he able to light buildings on fire and brung torches" (torches carried, buildings set alight on purpose; from the map and in first person).

**Boris, 26 Dec, 17:58:** "Buildings follow the land. Materials and structure now come from the biome, colors from the people. ^ how robust is this? Also in solar age should have like solar type blades. Want to have a dune style world that will enable interstellar travel and need to harvest the spice there. Dont want to take that copyright but maybe some up w another idea i can use for this. I think goal at zenith when u set off on interstellar mission. Also how much are ppl using all these systems? I bet in global economy some ppl will be more agrarian, others more extraction based, some more industrial, some more financial; all the things."
- Answer with measurements: biome coverage; how much each system is really used by the peoples of long saves.
- Solar: energy blades. A harsh far world with one precious thing needed for the interstellar engine: own idea, own names, nothing of that book.
- Economies differ: farming, extraction, industry, finance peoples, out of land and history, not by script.

**26 Dec, evening, live:** peoples grow again (harvest in early winter), six rich crops with tastes and laws (`eras/society/crops.ts`, `tastes.ts`), what a people lives from (`living.ts`), battle plans (`battlePlans.ts`), tanks on the battle page in three ages, rocket launcher, beam rifle, light blade (`arms/heavy.ts`), a Solar time on the battle page.
- Open: watch the crops being traded over a long game; look at the Plantation on screen; clothes of late ages are still tunics; tanks leave no wreck; rivals still climb walls without ladders.
- Next: rest of the battle page in the main game and raider camp; crime, courts, prisons; markets, newspapers, spies.

**Boris, 26 Dec, 20:59 (with a screenshot of a village at dusk):** "cant pick up weapons in game. also when i punch a raider i walkjed up to it it did nothing and no indication i hti them. also the torch carrying tjing at night needs to look real rn it just liooks like people holding a fire in their hands (maybe something for later. the element bending like in avatar) road rendering terrible"
- Later: power over water, earth, fire and air, as an idea of our own.

26 Dec 21:00 (Boris): "graphics very low quality. are you planning on making buildienrs enterable?" (Yes: first person, near the end of the list.)
26 Dec 21:55 (Boris): "fish and stuff low quality. honestly when you go in first person sm stuff looks worst. the donkeys and wild cattle dont walk properly or run properly their legs dont move"
26 Dec 22:03 (Boris, with a picture of the Wild horse card): "also i think during setup you should choose if you want to go into a new world or an existing one with different civs and then select what level they are at. should also be able to select the age of game you enter and an end era if you so choose / also people shuold be able to invent backpacks or something idk what people carried in ancient world to carry more. and i dont really see anyone ing beasts of burden to help carry tuff. / no soldiers are wearin armor eitherssas / even on super easy mode the other civs should be decent rn they all suck i have 136 ppl and the others ahvesad / way too much text. across game everything has way too much textd / currently animation of people sailing is really choppy and even in row boat people should have to tie it to the land or something so it doesnt float away. alsowhen i hit w to go up on minimap it should go up but rn it goes down that doesnt make sense. / it works for the arrows but not the wasdd"
26 Dec 22:07 (Boris, pictures of the whole screen and of Alerts/News): "the buttons are not evven centered now and look too big" / "and text needs to be readable"
26 Dec 22:08 (Boris, picture of the new game screen): "also these do nothing i selected desert river and archipelago and did not get a desert island"
26 Dec 22:10 (Boris, picture of the brown heap by the camp): "this looks like a plantar wart and shuoldn't automatically bea near ettlement." / "like ur making it too easy buy having all the wild seeds fr them to try right by the settlement"
26 Dec 22:12 (Boris, picture of the bar): "also goal of first person is you should be able to do everything the villagers do but u cant. also cant grab weapons and stuff. / also i told you all the icons here look wiry and spooky and in my last screenshot w the hud they werent appropriately sized and or centered on left and bottom of screen. so many of the controls and stuff in this game have way too much text. u need to DOGE the text and eliminate all the iunnecessary stuff"
26 Dec 22:15 (Boris, picture of the card for two armed people): "theres still no button here to get them to work"
26 Dec 22:18 (Boris, picture of the map): "ppl aren't showing up in neighbors screen. i also feel like your people should never surrender the townhall until the last person dies. / you lowkey should be able to staryt your own camp / if ur village gets attacked ur people should get angier at that group and it raises morale when you attack thems / also you got ridf of button for full autonomy idk if its supposed ot be udner the clipboard but my whole fkin town is burning rn and no one is doing anything about it"
26 Dec 22:19 (Boris): "adn if i button mash fight fire it should help but should be able to drag a box and clik fight fire too if a fire is theresw / ppl shoudl fight fire until it is tstopped" / 22:20 (picture of the small "2" button by the bar, "Pick every soldier"): "this little 2 button shouldnt be here"
26 Dec 22:26 (Boris, picture of the whole island): "probably also need burial sites / this is a super cool map. i am wide in the open and sbould be able to move town hall and that should redirect everyone to pack up recylce the buildings and move everyhjing in a radius around there." / 22:28: "also are all these raider attacks making my people stronger bc they are fighting them? / also does continuous production nmot work antymore? i tried in my townhall for spears and it didnt work"
26 Dec 22:30 (Boris): "raiders despawn right out of sight and peple stop chasing them. default is that people should chase raiders as far as they can until they die. proportional amount" / "should bne able to build towers in neolothic era" / 22:31 "constant raids should be a push factor away froma. settlement"
26 Dec 22:40 (Boris): "SHOULD also be able to plcae moats, booby traps. again proportional responses to raider attacks not like 10-1 lol"
26 Dec 22:46 (Boris): "also all the mechanics from the battle sim arent in game i want the command and all that stuff to feel the same when in combat in the visual style of game but same mechanics i think its clean and intuitive in the sim but not really in teh game. also i think people should be able to hold 24 arrows? idk what it was in reality or with armies if there were jars of them or somthing idk"
26 Dec 23:20 (Boris): "Also ppl go slower uphill richt? Also i think people should be able to go through shallow water. Asking abt uphill bc like in real life on the game my ppl getting bombarde dby raiders but want to move tjem i to the mtns to be safer and raiders shoildnt automatically know where u r but essy from the goast bc they can jsut sailu p attack and saol awya they may not know the way inland and its dofficult to get to even if they do / But game is much improved tbh well done!"
26 Dec 23:22 (Boris): shared https://apropos.substack.com/p/the-invention-of-the-nation-state : "Good nuggets here guiding principles lmk hkq we cojld incroprorate"
26 Dec 23:23 (Boris): wrote notes on the fall of Rome and the first feudal age: a one-man realm without lasting offices breaks up when he dies and raiders come from all sides; people scatter, roads and bridges decay, coin and trade fall away; the church, trading cities and one old empire carry on. "^" (ideas for the game).

**27 Dec, live:** rivals live within their means and gather from day one; raiders chased; hall not given up while one of ours stands; Neighbours screen with faces; weapons made without end; desert islands; seeds a walk away; boats tied up. First person: put out fires, make, mend, tend herds, lead beasts home, fetch water (`handDeeds.ts`). Raiders must find a village (`bands/finding.ts`); raids are remembered: anger, and wish to leave (`raidMemory.ts`). Armour out of hide, bronze, iron, steel (`armorRules.ts`). Move the town (`townMove.ts`). Stake pits and burial ground (`stakePits.ts`).
- Next: small bands that go hungry move to better ground; steady 60 fps; fish and small things up close; weapon grabbing checked on screen; pack animals; raider camp life; people flee to the mountains; interiors last.

27 Dec 08:37 (Boris): "Roads shoukd last muxh likger. Nonot camp ppl should pack ip and move to agokd danger.

When i sakd be a raider i mkre meant as a village you should be able to survive on raiding and comquest alome didnt ssl flr a shole mee system but se can leep ot kg"

27 Dec 08:45 (Boris): "Ig we can keep the raider camp mode u made but i also want player to be able to do it organixally"

27 Dec 12:28 (Boris): "Ur doegetting master plan like maling nuildings enterable and stuff"

27 Dec 12:30 (Boris): "Substack article i sent is really good. Like pax of some nation shoukd bring stability wnd all that.

Beginning of game should be more chaotic"

27 Dec 16:10 (Boris): "how can we visually make the game a lot more epic. analyze the game. missing anything?

did you finish making all the units? we are missing naval units and stuff. sailing, all the types of ships throughout the ages, planes, etc. all these will need fuel"

27 Dec 16:13 (Boris): "also common snse things like breached hewole in the wall, but peopel still climbing on latters. also if u take food u can no longer use ur weapon for some reason"

27 Dec 16:14 (Boris): "also fix this: when u pick up a weapon ur not allowed to use it fr. also in first person unclear how u ligth sokething on fire"

27 Dec 16:14 (Boris): "all my ppl be flitching out in the town likke horsemen just be sitting in the back idk why they arent attacking"

27 Dec 16:15 (Boris): "if i give asn order people should do it until i send a new one"

27 Dec 16:17 (Boris): "like ppl; shoujdl not stop attacking until everyone is slaightered or town is taken/burned/surrendered"

27 Dec 16:27 (Boris): "youj leading people in front lines should give morale and damage boost and icnreas eorder

do the simplest things first. 

want to be able to have things like phalanxes, different formations that you can get better at over time. 

also people get stuck and jammed and gltiching too much. way too many people idle. also we don't have enough cacophany. also i think there shuld be long spears as well that have longer range. you know curved sowrds maybe those are faster. 

the game is missing like middle eastern tribal people. game is missing nomads in general"

27 Dec 16:32 (Boris): "should visually show in game when you click something or somewhere like some radiating circle or seomtuing idkj

when u click follow em they are way too close"

27 Dec 16:34 (Boris): "hurry tf up"

27 Dec 16:37 (Boris): "theres no animation for reloading. combat needs to be a lot smoother and feel like profesisonal game. 

also needs to be more strategy. playing the battle sim rn. people cant een cross over bridges wtf. enemy in battle should never just be idel thats stupid"

**27 Dec, seventh update, live.**
- Cattle raids: a robber opens a pen and leads a beast home on its feet; it joins the herd if a pen has room, else it is slaughtered. Every people. Seen on screen.
- Robbers head for the stores as soon as the party goes in (reach 80 m, was 55). Eight test raids: 148 goods a raid, with the beasts' meat (was about 85).
- Living from raids alone, no farming ordered: a village of 24 with trained fighters grew to 39 on one map and fell to 9 on another (its towns were further off). With untrained farmers it dies out. Some of the food was still gathered by hungry people themselves.
- Raider start: a fire and four tents, and the first steps say "Send a scout", then "Raid a town".
- Stealing from a pen at night brought home nothing; fixed.

**27 Dec, sixth update, live.**
- Roads: a laid road now breaks up only after 30 years without a town near it or a traveller (was 1). Trodden paths last 4 times longer, beaten roads 12 times.
- No more camps in the hills. A town of up to 60 people that is raided again and again packs up: a new hall further from the raiders or higher up, then homes and works follow, and the old place is taken down. Every people. Ours only with Full autonomy; otherwise people ask, and "Move town" at the hall does it.
- Living by raiding and conquest, for any village: a party waits for its stragglers and goes in together; every second one slips past the fight to the least guarded store and takes 20 (was 12). In 7 test raids each: 680 goods home instead of 268, about the same losses.
- A village known for raiding (hours spent) carries more and draws new fighters if it has beds, without the raider start.
- Tribute comes in food when you are short of it, and a bigger conquered town pays more.
- A world begun in a later age could not be saved in its first moments; fixed.
- Not there yet: raids alone feed about ten people. Next: herds driven off, and proof over years that a village can live from this alone.

**27 Dec, fifth update, live.**
- New game, "Live as: Raiders": a camp of 10 spearmen and 5 archers among standing towns. They rob a store through its door while the others fight, and carry the goods home; every 40 goods home brings a new fighter, up to 40.
- Any people's raiding party ("raid" goal) now robs a standing store the same way, instead of having to pull it down first.
- Fighters who reached home with goods in their arms kept holding them for ever; they now set them down.
- After raid upon raid families pitch a camp in the hills, and come home when it is quiet. The player's do so only on Auto.
- Your own tents turned themselves into a town after two minutes; only you decide that now.
- A surfaced road breaks up when no town stands near it and nobody has walked it for a year.

**27 Dec, fourth update, live.**
- Beasts of burden: any people on Auto with a breeding herd (more than 3 of a kind) takes one out now and then to carry; donkeys, cattle and horses need a stable. Settled worlds begin with a herd, farms and a pen.
- A builder called to arms on the way to a house extension stood at its wall for ever; fixed.
- Seen on screen: the new-world form and "Make camp here" in first person. The half-built camp is now called Camp there.

**27 Dec, third update, live.**
- Small bands: their town hall was never built when a tree stood in the middle of the plot, and one or two people waited there for ever. They now burn it out. Bands of 4 to 5 at year 1.5 are now 7 to 15.
- Someone carrying a sapling to a spot that has been built over puts it back instead of walking for ever.
- Fish were still the old blue markers; now the real ones, and they stay in the water. Rivers run into their lakes without a gap.
- First person: E takes the weapon you look at, not the one nearest your feet.

**27 Dec, second update, live.**
- Your own camp: pick people who stand 64 m or more from any hall, "Camp here" (10 wood), or look at the ground in first person. Tent, fire, shelters; they live and work round it. Six who stay can make it a town. Early rivals camp the same way.
- Carrying: after 60 loads on foot a people weaves baskets (food x1.5), from the Bronze Age and 300 loads pack frames (all goods x1.35). Everyone makes their own at night. Rivals too.
- New world: choose the age you begin in (towns stand), how far the other peoples are, and the age the world ends with.
- Arrow jars: bowmen take a sheaf each when they set out, stand the jars behind the line, fill up from them, bring the rest home.
- The battle page's order bar is in the village: it comes up when soldiers are picked; the big card is under More.
- One-man realms: when a ruler dies, far towns without law or governors waver; if raiders keep coming a rival's realm breaks into its towns.
- White patches on people's backs were a colour tag; now a narrow band.
- Building hints, crafts page and ledger cut to a line each.
- 27 Dec 17:50 (Boris): "Yes y can dekete files"

## Thirtieth update, 28 December, evening

**Boris's words, 15:20 to 16:34 (sense kept, abuse left out):** I said attack and most of my men do not move, or go one foot; the AI on "take the hill" all came down; cannot leave the wedge; people low on health do nothing; still cannot aim and shoot together; musketmen fire before they are in range; horses turn on the spot; the AI must be a real strategist, not only hold the hill by rule; with matchlocks one should say when to fire; half the time picked-up weapons do not work; reload animation was forgotten; the walls map has no walls and people on top shoot arrows though they hold guns; naval warfare and ships are bad, no effort; the new trade screen is not in the game; the sparkle icon looks AI-made, find another; the game is not running; figure out why effort is low; people never use side arms, they should close up; a revolver needs one hand; first-person arms are too bulky; lighting a building has no animation and is too easy: a progress bar, more people help; 500 matchlocks always lose to 500 spearmen, why?

**Done and live (links and the Mac build 2026-12-28T22-06):** orders obeyed at once by all; wedge; wounded; hold fire / fire; aim and shoot on a trackpad; first-person reload; walls drawn again (two building batches shared one material and three mixed up their textures), walkable tops, guns fire from walls and decks; a click on one enemy sends the whole company of shooters at the band (500 v 500: before 270 left against 474, now 403 against 47); guns hold until about 29 m; side arms against anyone at arm's length and pistols while the long gun is empty; one-handed pistols; thinner arms; fire takes time and hands (`forces/kindling.ts`); Tent instead of the sparkle.

**Known and open:** the server on the Mac was down (connection refused); `outputs/Start Hearthwild.command` starts it. An army that is given no order at all still loses an even fight (about 66 left against 90), because each man answers alone. Sea battle seen on screen: ships start 210 m apart, tiny, no orders bar until one is picked, the hint says "soldiers". Trade screen: `ui/h/TradeDialog.tsx` was never opened from anywhere. Riders and crews cannot pick up weapons. Tests still failing by chance or age: held-ranks 4, battle-keep-at-it 1, firearms 2, guns 8 (fire now takes time), walk-mode 1, 4, 5.

**Next:** ships and sea battle played from start to end; trade screen; the army without orders fights as one; a commander that weighs its choices.

**28 December 17:11 and 17:13, Boris:** "nope 8126 stull done work. in fps ships should be navigable and have interiors. what else is left in game and how else can we make battles more realistic and better? also idk what caused big batttles irl but i feel like in game thety wouldnt be used idk"; "the bhost button deosnt even work".
Host and every other answer to newcomers: the realm card sent a bare word the game refused; fixed and live in the full game (1798495511-f0d5 replaced). To build: walk on deck and below on ships in first person and steer them; reasons for big battles (what must be defended, armies that cannot stay for ever, allies who gather, a lost battle that costs land).

## Thirty-first update, 28 December, evening: polish

**Boris, 17:18 to 17:45 (sense kept):** the game is almost done, now polish. Progress bars for work in first person; less text and fewer unclear words in the deeper screens (crafting), without throwing out what is good; he likes the current HUD and the living names of the peoples; legitimacy from raids beaten, hunts, harvests, happy villagers, amenities; first person good enough to play the whole game in; tutorial grandma-proof; graphics level must not change by itself; people with baskets bob up and down; the Test Lab button must be back; no personal names on enemies; the army card and the army bar say the same things twice and the bar is not in the game's style; do walls cost real wood; towers, platforms to shoot from behind walls; burn time by material and size; taming fire a big milestone; mammoths and hunting them; a chance of an ice age, and weather patterns that change the climate.

**Done:** all of the above except the craft screens and playing everything in first person. Walls did cost real wood already (measured: with no wood they wait). Mammoths existed already but could be 500 m off: now a herd within a walk of every camp in cool land, told by "Mammoth tracks". `yearClimate.ts` epochs (ice, cold, warm), `walls/watch.ts`, `honour.ts`, `workShown.ts`, `arms/setDown.ts`, `burnTime` in fire.ts.
**Tests changed on purpose:** tutorial, graphics-settings 4, test-lab-button 1, year-climate 1, moment-feed 2.
**Next:** craft and village screens in plain words; ships and sea battles; armies without orders; place buildings from first person.

## Thirty-second update, 28 December, night

**Boris, 18:19:** "Yes y can always delete any okd game files": after each Mac install only the current build and the one before stay; three old game copies in `.play/rc69check` were deleted too.

**Done:** craft screen in plain words (`WhatCanBeMade.tsx` replaces the developer catalogue); sea battles: arrows never struck anybody aboard (crews are left out of the near index; `overDeck` in archery.ts), crews now carry the guns of their age, quicker guns, ships run past each other instead of lying still, stronger boarding, fleets closer, all ships picked and the bar up at the start. Every age now ends: Ancient 57 s, Medieval 82 s, Gunpowder 149 s, Industrial 150 s, Modern 183 s (measured, both sides attacking). The leader scene opens from Village > Trade ("Talk and trade") and from a neighbour's hall.
**Next:** decks, helm and rooms on ships in first person; armies without orders; building and giving work from first person.

## 34th update, 28 December 2026, evening
What Boris wrote:
- 19:06 "need to look at naval battles throughout history and the strategy and the combat and stuff. rams / the ramming automation is terrible … ships should sink not just light on fire and sometimes sink without being lit on fire. and they dont look realistic enough and i feel like rowers should be aon a deck below. / sailors should not cljp between decks. ships still lacking a lot of detail."
- 19:07 (picture of the carrier) "why are all teh creations so low effort? you needd to look online for real pictures of all these ships"
- 19:08 "there is no way these little war canoes should be able to sink air craft carriers"
- 19:29 "the soudns people make are very unnatural and sound like zombies. / all of your vehicles are very low effort fix them / sto[ using at wikipedia"

Done:
- `ships/decks.ts` bulkOf, ramAgainst, shotAgainst, tooHighToBoard: a ship far stouter cannot be rammed, burnt, boarded or shot through; a small boat before a great bow is run down. `scripts/sea-balance.test.mjs`.
- `sea/flood.ts`: rams and shot let water in; the crew stops small leaks, large ones sink her without any fire.
- `sea/war.ts` ramRun: draw off, row in hard for the side, back water, come round again; a miss runs on through the line; two ships take a side each; a ship already sinking is left alone.
- Bug of round 33: ships steered from a high bridge could not move at all (`canStep`). Fixed.
- `scene/shipKit.ts`, `scene/shipyard.ts`: all ships remade in detail. Rowers sit under the fighting deck of the galleys; every crew has clear places to stand (`crewPlaces`).
- `scene/vehicles.ts`: tanks, planes, balloon, lorry, anti-aircraft gun, heavy howitzer, rocket remade.
- The voices were an actor playing orcs. All of them are off; a charge is heard as feet and shields.

Tests changed on purpose: hull budget 6000 to 24000 corners, galleys carry square sails (as the trireme had), no voices in fight-sounds, a lost tank leaves a wreck (future-world).

Rule from him: no Wikipedia or Wikimedia. Pictures and facts from navies, museums, archives, universities.

## 35th update, 28 December 2026, night
What Boris wrote:
- 20:19 "yes u test them and see if its realistic for the sounds. also how come there is no armor in the sim? that should be  checkbox. is the armor different every age?"
- 20:20 (picture) "the ancient ships are sea through on the bottom / also in fleet sthere should be a flagship. in game and in sim do ships actually use sails and each civ's sails depend on the logo for its civ?"
- 20:22 "also need some morea realistic ship physics they cant turn as fast as tehy fo. and all their ors collide / taking control of helm also is very buggy and doesnt really work."
- 20:23 "the planes should actually take off of aircraft carriers so their decks shouldnt be covered w people. all the features need to be completely realistic"
- 20:24 "you shuold be able to go below deck on any ship / and solar era has no new ships?"
- 20:25 "the below decks on any ship should be unique to the class of ship. / ppl's legs be clipping through floors of ships. / for everything in the sim all the vehicles there should be a way to make them and build them right? each age should probably introduce some new simplifiers and new bthings that bring complexity"
- 20:26 "the graphics for the water and sailing need to be a bit better especially on a baot"
- 20:29 "the bridges destruction animations are very bad. / people shuold not be able to click into teach other. / want to set minimum frame rate to 60 how do we do that"
- 20:33 "walls should be upgraded so that you can have a platform but rn it doesnt make sense who to get up or down so there also needs to be a way for them to do that. and some cover on the walls. / want you to research more each era's combat from grand strategy to tactical strategy to how close combat felt to make it realistic. and fun."
- 20:35 "also doesnt make sens for people t be shooting through th ewalls"
- 20:36 "whatever your level of detail is need sto be much higher. the new solar ships suck ass / how do i prompt you bnetter"
- 20:46 "feel like enemeis should try to encircle no? / there shuold be proportiaonlly larger anount of scaling ladders / we are missing alot of stuff from ancienthistoru like siege engines, chariots, etc. knights!!!! what other stuff are we missing. / what else would you say this game is missing … do an in depth analysis after you finish everything in the game. are all the buildings and ships enterable?"
- 20:57 "ppl still tryna scale walls when the gate is broken down"

Done:
- `sea/helm.ts`: ships gather way, turn on a circle, wide for long ones; W/S is a telegraph that stays, A/D the rudder. Rowed ships leave room for oars; ships held by grapnels are not pushed apart.
- `painterWater.ts`: swell, bow wave, wake. Galley closed below. People move with the deck.
- `solarShips.ts`, `shipFine.ts`: beam frigate, rail cruiser, deep hunter. Reactors (fuel rods), beams and rail guns (batteries). Buildable from the methods of robots, joined computers and reactors.
- `air/work.ts` onDeck: planes run down the deck, land from astern, are stowed. The deck is clear.
- `wallStairs.ts`, `wallFace.ts`, `build3d/early/lines.ts`: every wall has a walk, a parapet as tall as a man with gaps, and steps every fourth piece. People walk to the steps, up, along the top and down, one behind the other. Bows load behind the stones.
- No straight shot goes through a wall or house, own or theirs; arrows from the ground go over or strike it.
- One ladder to six men, two to a piece. When a gate or a piece is down all go in there, bows too.
- Bug, old: the besiegers of a town heard its alarm and ran for shelter or went home. Fixed (`fieldStep.ts`, `defense.ts`).
- `fieldCommand.ts`: when the lines meet, those at the back run round both ends (up to four in ten).
- `battleArmour.ts`: "Armor" box for each side; by time bronze scale, mail and plate, breastplates, cuirassiers, vests. New vest (tailor, cloth and steel, age 8). Metal does little against bullets. Helmets are shown.
- Chariots (age 1, stables) and knights (the old lancers: closed helm, plate, horse in cloth). Bolt throwers stand ready in the Ancient army.
- Voices: real recordings (CC0, HaelDB). Measured, not heard.

Tests changed on purpose: wall-top (the way down takes longer), storm-in-game (one ladder to six), on-deck (a ship loses her way slowly), sea-war (archers get arrows and an armed enemy; the pirate waits on the course), late-ships budget.

- Workplace buttons show how far the work has come, on the button itself (his 21:59).
- Far ships are drawn with a tenth of the parts, rowers under a deck only from near by (his 21:59, for the frame rate).

Still to do from him: below decks for every class, flagship, emblems on sails, bridges falling, people not through each other, 60 pictures a second with many ships, every sim vehicle makeable, the analysis of what is missing.

## 36th update, 28 December 2026, late night
What Boris wrote (21:59): "i think if they are rowing to save framerate and underwater maybe / also one of last things for game is that a lot of the buttons like "cook fish" or something don't actually have the progress bar. ideally an animation would be good but may be too much framerate idk"

Done:
- `ships/below.ts`, `scene/shipRoom.ts`: a lower deck of its own for 17 classes (rowing deck, cargo hold, gun deck, engine room, magazine, hangar, torpedo room, reactor). Open boats have none.
- `sea/flagship.ts`: two warships or more have a flagship: the commander's, else the strongest. Great flags. Ships near her load faster; when she is lost they falter for 40 s.
- `scene/shipColours.ts`: each people's sign and colours on sails and flags. The red stripes are gone. On the battle page: blue and red.
- `bridgeFall.ts`, `scene/bridgeFallLayer.ts`: a bridge breaks where it was hit and comes down in pieces. People on it fall in and swim. Stone bridges are of stone. The bridge ground has trestle, arch or truss by age.
- Soldiers who both stand still no longer stay inside each other.
- `scene/steelFine.ts`: destroyer, battleship, carrier, ironclad, submarine and paddle steamer in fine detail, four to five times the parts; far ships stay light.

Looked into: field-area 2 fails by chance on the old version too (huts are placed at random).

Still to do from him: wooden ships in the same detail, 60 pictures a second measured in big fights, every sim vehicle makeable, combat by age (lulls, volleys then charge, creeping barrage, war elephants, horse archers), progress bars watched in the page, the analysis of what is missing.

## 37th update, 29 December 2026
Done:
- `scene/woodFine.ts`: war canoe, longship, galley, great galley, knarr, cog, ocean ship, ship of the line and freighter in fine detail. The limit for the small hulls went from 24000 to 48000 corners on purpose; far ships stay light.
- `game/lull.ts`: two even lines of foot draw off after 8 s of blows, breathe for 4.5 s and go in again (until rifles).
- `game/mountedArms.ts`: horse archers (age 2 to 5) ride up, shoot and ride off; war elephants (age 2 to 4, warm land) trample, frighten horses, and may run wild when badly hurt. At the stables under "Riders"; peoples led by the computer use both; half of all nomad riders carry bows.
- `guns/work.ts` creep(): from age 7 on, high guns lay a wall of shells ahead of their own advancing foot.
- `strike.ts` eachOther, othersThan: soldiers look only through the other side for foes. Same fights to the last number, about 7% less thinking time.
- `scripts/sandbox-in-game.test.mjs`: whatever stands on the battle page can be made in the village. It was so already.
- Progress bars watched in the real page at the hearth and the forge: they move, and say "Waiting for a bench".
- Animals under a tower, in a chariot or before a gun no longer lie down to rest.

Known: a town assault with 400 people takes 16 ms a step here (30 ms at worst); nothing single is left to cut. The frame rate on his Mac is not measured.
Old fault, still open: raider-bands 3 and 4 (a band that sails to a second town brings nothing home) fail since before round 35.

Still to do from him: the analysis of what is missing, with what can be entered.

## 38th update, 29 December 2026
Done:
- `game/workRooms.ts`, `scene/workRoomArt.ts`: 72 more workplaces can be gone into in first person, each with its own inside (mills, schools, hospitals, furnace halls, power station, tank works, reactor, computer hall, spaceport and so on). 93 of 142 kinds now; the other 49 are fields, walls, wells, mines and yards under the sky. Who works in the house is seen at work in it.
- `scene/jetAge.ts`, `air/rules.ts`: jet fighter with rockets that find other planes, flying wing that guns see late, armed helicopter that stands in the air (Atomic on), drone (Solar). The propeller planes now end with the Atomic age. Built at the air base; all peoples use them; carriers launch jets. Same detail as the ships.
- `pursuit.ts`: raiders who had come to talk and been paid were cut down by our own guards on the way home. They may go in peace now.
- `raider-bands` 3: raiders must first have heard of a village (rule of 2e7359c11); the test now says so. All 19 pass.
- Planes of a carrier carry what sinks ships: two carriers beat two ironclads again (they had stopped doing so before this round). Planes no longer stand for ever on a deck without a crew.
- Looked at elephants, horse archers, chariots and all new craft from close by inside a running battle.

Still to do from him: plain words in the deep screens, light animation at the work buttons, 60 pictures a second measured on his Mac.

## 44th update, 29 Dec 2026

**In short:** allies march to war together; a ruler no longer gives up a war because scouts vanish; a third save bug; plainer trade page.

- **Two peoples in one war** (`campaign/allied.ts`, `campaign/cause.ts`): when a host sets out, its allies raise one of their own (three in ten of the grown people, levies too), march to the camp before the town and go in when it goes in; the first host waits for them, at most 170 s. Rulers count on allies when they reckon their chances, men of both hosts take heart from each other. Same rule for all, the player's own people only while his council rules; no coalition against a player with fewer than 22 grown people. Saved as `state.alliedHosts`.
- **A reason to stand together** (`alliances.ts`): peoples who trust each other ally against one who is twice as great as either, has 60 people or more, and takes towns or comes against one of them.
- **Scouts** (`rivalInvasion.ts` withoutScouts): 5 of 23 wars in the two unbroken games ended with "Scout failed to return". A ruler who knows the place from before, or was deeply wronged, now goes by what he knows, reckoned a quarter stronger.
- **Saves** (`movedBuilding.ts`): enlarging a building shifts its middle; armour and farm tools in it and a seed plot beside it kept the old place, and the next opening lost ALL armour. They follow now, also in old saves.
- `/tmp/lead/long.mjs` now checks every 30 s that the game would be accepted as a save.
- Trade page and caravans in plain words.
- Unbroken games: 3911 reached the Bronze Age at year 4.80 (205 people at 4.92).
- Tests: allied-hosts (4), overfull-load (3). raid-stay-and-outcome 1 fails by chance, on the old code as well.

## 43rd update, 29 Dec 2026

**In short:** drive or ride the trains yourself, with sound; two bugs in saves that threw away work or refused the save; ships and herds no longer hop.

- **Trains in person** (`trains.ts` board/drive/walkAboard/stepDown, `walkMode.ts` onRails): by the engine E is "Drive the train" (W go, S brake, Space whistle; at the end of the line she stops by herself), by a carriage "Board the train", walk the aisle, "Step off" when she stands. Leaving first person makes him a passenger like the others.
- **Even motion** (`scene/trainPace.ts`): the picture of a train, of its riders and of the eye in it comes from one clock. Ships and herds were told to the page only three times a second when the world runs in the worker (`worldFeed.ts`): now with every step.
- The line is kept clear of trees within 6.2 m, every minute; the wood goes to the stores (`tidy`).
- **Sound** (`trainSound.ts`): exhaust beats that quicken with the wheels, rolling, rail joints, a motor or hum in later ages, one call before leaving. Only the nearest train, gone at 160 m. All made up, no recordings; measured, not judged by a human ear.
- **Saves:** (1) whoever was called to arms with more sheaves than bare arms hold made a reopened game lose ALL production in hand; the surplus now goes to the stores (`mendMaterialCargo`). (2) Emptied hands with a list of food left in them made the whole save refused (`mendCarriedFood`); nomad caravans did it. Test: overfull-load.
- **Wood** (`logsGone`): a self-run town with bread for a third of a year and hardly a log lets the held hands go to the trees. Same world, 240 s: 216 logs instead of 102, food and people no worse.
- Unbroken game 3901 reached the Iron Age at year 6.74.
- Changed on purpose: audio-sfx-bus lists trainSound.ts among the files that may make sound.

## 42nd update, 29 Dec 2026

**In short:** trains. Until now a line of rail only made carts faster and was not even drawn.

- `game/trains.ts`: a finished line of 80 m or more gets a train (1 steam engine, 8 pig iron, 24 logs, once). It runs between two stations, burns 1 coal for 260 m or 1 log for 70 m, or draws current from the Electric Age on where a power station stands. It waits when there is no fuel, or when the town at the other end is an enemy's. One rule for every people.
- People are the freight: whoever walks that way and saves 8 seconds goes to the platform, waits, rides with his load and gets off at the other end (traders of friendly peoples too). The guard holds the door for late comers. Nobody is run over: people and animals jump aside. Trees and rocks on the line are cleared into the stores. Over water the line stands on a trestle (`railY`).
- `scene/trainModels.ts`, `scene/trainLayer.ts`: steam engine and tender, diesel (Electric, Atomic), high-speed set (from the Information Age); coaches with open windows, goods wagon that shows the load carried, track, buffer stops, stations, turning wheels and rods, soft steam. Built only when the first rail is laid.
- Saves: optional `state.trains` and `unit.ride`; `sanitizeTrains` drops what does not fit.
- Tests: trains (5). 35 files run around it: four old failures (forces-bridges 3, forces-core 6, forces-pace 3, haulage 4), no new one.
- Not yet: raids on trains, freight without a carrier.

## 41st update, 29 Dec 2026

**In short:** left to itself, a village now reaches the Bronze Age (seed 3901, year 5.74; it had stood in the Stone Age for good). A save no longer loses its trades over one trader who put down his load. Craft and Wonders pages are readable.

What kept the village out of the Bronze Age, one after another:
- Walls and a ship took the logs twelve at a time: `mind/runtime.ts` canPay and `ships/yard.ts` wait while the workshop the next age is named for is being saved for (not when raiders are near, nor for a ring 85% closed).
- The trader sold 184 stone meant for the forge: `commerce/worth.ts` floorOf keeps what the craft aim, the savings and the open sites need.
- Nobody built the forge during harvest: `methods/tinker.ts` raiseForAge puts two people to it.
- Seed 3911 knew the forge but not smelting: place() now also goes after the metal, and after the method for it.

Saves: `arms/setDown.ts` no longer lets traders, envoys and tribute bearers put promised goods down to fight; `mendTradeLoads` writes off such a load in an old save. Before, the loader dropped every trade and voyage in the world for it.

Pages: `SettlementProduction.tsx` (names instead of numbers, idle workplaces folded, orders in three groups: can be made now, something is missing, not learnt yet), `wondersPanel.tsx` (possible first, then by age; "From the Iron Age").

Tests: one-shape has a new case for the load rule. 33 files around these systems run: six old failures, the same as before; no new one.

## 40th update, 29 Dec 2026

**In short:** the simulation runs about a third faster, a self-governed village no longer stands still for want of logs, the tutorial has been played to its last card, and the council, food and work pages use plain words.

- `game/shapes.ts`: one object layout for every person and one for every building (230 people had 230 layouts). Step at 227 people: 62 ms -> 39 ms in the same place. Saves leave empty fields out (`lean`). Test: one-shape.
- `autoLabour.ts` timberFirst: with a season of food in the house and next to no logs, a small self-governed village sends nobody to season camps or for ore; a working camp comes home. `foodGuard.ts` lets hands go in that state.
- `methods/tinker.ts`: an ore errand is not saved; after a load the person stood locked to copper for good. Released now.
- `mind/ahead.ts` layingBy: with every bed taken the next home goes before the next piece of wall.
- Small speed-ups: `running.ts` armedNow, `wallTop.ts` inward kept a second, `foragers/camps.ts` campers.
- Sky: the unseen land takes the colour of the sky behind it (`world.ts` setupFow, uSky*), by the edge of the map and by the angle it is seen at. No hard line at dawn.
- Tutorial: strangers are greeted without a window and news cards wait until it is over.
- Words: `civicPanel.tsx`, `WorkloadPanel.tsx`, `NeedsPanel.tsx`, `foodLimit.ts`, `dynasty.ts` (plainDynastyLine turns old lines too). Repeated promises are one line with a count.
- Tests changed on purpose: needs-panel 3 and society-civic 3 (new words), save-always-opens 12 (both sides compared as saved).
- Checked: 113 test files chosen across the game against the code before: the same old failures and no new one.
- Speed-test battles: 320 people draw about 0.5 million triangles, most of it ground; far soldiers are already redone less often. Next step there needs the numbers from the Mac.
- Open: autopilot still in the Stone Age at year 4.75 (seed 3901): 34 people, logs near 0, 2 of 3 crafts, no forge.

## 39th update, 29 December 2026
Unbroken games from the first camp, the Council in charge (`/tmp/lead/long.mjs`, saves kept and gone on with). What they showed:
- One of five people was sent to explore at once and died: fixed (`scouting.ts`: six grown people at least; `journeys.ts`, `explorationParties.ts`: who governs himself turns round when hurt or short of food).
- A camp whose men had all died waited years for a newcomer: fixed (`couples.ts` lacksSex, `sim.ts` landSeaFolk).
- After that four worlds of four grew to 14 to 19 people in 1.6 years. World 3901 has gone on to year 3.5: 10 people, still Stone Age.
- OPEN, next: the Council burns its logs in seven hearths for 11 people (backlog of raw food), never has 60 logs together, and so never builds a storehouse. Rivals in the same world have 24 to 54 people.
Done besides:
- "Learn to play" stands first for who has no save, and starts at once (it asked nine questions before). "Do it for me" also puts the building down. A site that lacks logs or stone says so and shows the button; before, the storehouse waited without a word. Tutorial played in the real page as far as the storehouse, not yet to the end.
- `goalNow.ts`, `GoalLine.tsx`: one line under the clock: the next aim, how near, who of the known peoples is ahead.
- Battle page: "Speed test", three set battles timed, frames a second to read off or copy.
- Small: carried goods are whole numbers; no "cannon" talent in a stone camp; the black ball over the main bar is gone; mist goes over into the sky near the edge of the map (at dawn the corner can still be seen).
Known: scout-provisions 7 fails by chance; scout-return 6 and explore-loaded 2/4 failed before.
Not done: plain words in the deep screens.

## Asked 29 Dec, 17:03 to 17:08

- [x] "why did u get rid fo ability to assign them jobs i.e. food, logs, stone, auto?" The jobs were hidden for soldiers. Everybody of ours has them now; a soldier's arms go home and he goes to work.
- [x] "why this button dont work" (Attack on a raider camp). It was greyed out with nobody under arms. It now arms people from the stores and sends them.
- [x] "planbes in sim dont workl they just circle around same for helicopters". The player's craft waited for a mark given by hand. They now look for their own from the start; an order still names one.
- [ ] "also game not running rn". The server on his Mac had stopped (connection refused). He starts it with Start Hearthwild. Why it stopped is not known.

## Forty-seventh update

- Airports, runways cut into the land, passenger and cargo planes with cabins, for every people.
- The player's temple is an Orthodox church, outside and inside; the monastery too.
- Build menu by era, newest first, everyday buildings always there.
- Names of children change with the age, each people in its own way.
- Buttons to go between Earth and the other worlds; fog of war there; a dead base no longer ends the game.
- The three fixes above.
- Not yet: lorries instead of handcarts, curved small worlds with real craters.

## Asked 29 Dec, 18:59

- [x] "No interiors for churches in game". The way in was looked for on one side only. Every door now opens where it is drawn, whichever way the house was turned; also the houses of enemies, when nobody under arms keeps the door.
- [x] "Also they cant be burned dowm or tampered". Stone houses with timber roofs (churches, monasteries, halls of learning, works) now take a torch, by hand and by raiders, and seldom a spark. Foreign churches can be robbed and entered.

## Forty-eighth update

- Motor lorry, truck, electric truck and hover carrier in place of the handcart from the Electric age on, for every people. Fitted at the stores for an engine set and 3 steel; faster, two and a half times the load, burns motor fuel, pushed when dry.
- Small worlds curve away, and their craters are dug into the ground (new worlds; a world already settled keeps its flat ground but is curved).
- The jobs stand over the army bar as well, where they were hidden.
- Trees no longer grow back on a runway; none is laid over the first camp fire.
- Next: tunnels.

## Forty-ninth update

- Rail goes through hills: cuttings are dug, and where the hill is too high the line runs in a lined tunnel with stone mouths. No smoke inside.
- Mines to walk into: every quarry has a timbered mouth and a gallery behind it, with props, a sledge path, wooden and then iron rails, a tub, candles and then lamps, and those at work at the face.
- The player's temple is called Church; other peoples' keep Temple. The icon over its door is an icon.
- A church set on fire by hand in the real page: it catches, burns and is scorched. One has to stay by it while kindling.
- Lorries are heard, by their age; two that wait do not stand in each other. Two that drive the same way still can.
- The upper floor of the first airport no longer hangs over its roof (missed in the 47th; the building test found it).
- Next: coach interiors, AI peoples and the council laying roads and rail.

## Fiftieth update

- Train carriages have an inside: the old ones oak, plush benches, racks with luggage, curtains, lamps, a stove, a clock and a map; the fast ones shells, wing seats, tables, screens, light lines. Passengers sit on the benches, and the benches face the way the train runs. One sees through the whole train.
- Lorries on one way drive one behind the other, two and a half metres apart at the least when abreast; they never stop for each other.
- Roads and rail by the AI peoples were there already. New: the council of any people that wants a road lays rail on a surfaced one when an engine stands ready.

## Asked 29 Dec, 22:01

- [x] "u can start game at later ages". The long games are started at a late age from now on, not run from the Paleolithic.
- [x] "Mac online now". Round 50 installed there.

## Fifty-first update (all found by starting at the Industrial and Electric age)

- No people but the player's ever laid rail, and the player's Auto left no iron for the train. Rails and trains take pig iron first, then worked iron; rail is not begun without iron for a train to run on it.
- From the Industrial age on a people joins its own towns, and a known neighbour it is at peace with, without waiting for a worn track.
- The road planner gave up when a hall stood in a nook or was shut in by houses and slopes. It now starts from open ground and may end at the edge of the town.
- AI peoples starved with half their adults standing under arms. Hungry and with no enemy about, most idle soldiers go home to work, arms kept; an enemy near the hall brings them back.
- A soldier with a repeating rifle half through his magazine made the save complain and lost that detail. Fixed.

## Fifty-second update (late starts at ages 8, 9 and 10)

- From the Industrial age on a people builds what is newest first. Before, Solar towns laid out salt pans and moot halls and never came to solar fields.
- AI towns starved on full granaries: a storehouse that could not be widened was ordered anew every twenty seconds and took the turn of every kitchen. Asked once now, not repeated for a while, and with nothing to eat a fire or an oven comes before it.
- Sites that wait for trees to be cleared no longer block all others; kitchens and nearly clear ground are cleared first.
- The least army goes by how many live there, not by age alone. Still too large: a third to a half of the AI peoples (37 of 77).
- Quarries have a look for each of the later ages, with the mine mouth in all of them.
- A caravan guard is not sent home as a worker (it made the save complain).
- Open: AI armies, AI peoples slower with new buildings than the player's Auto, no plane seen flying in a long run, late start age 7.

## Fifty-third update (late starts at ages 7, 8 and 9)

- Power stations, machine shops, ironworks, brickworks and telegraph offices are laid out by every people on Auto. Before they came only by way of research, so a game begun late never had engines.
- From the Industrial age on modern works have their own number of sites, apart from huts and pens. The leading AI peoples come to 11 to 14 modern buildings in a year (2 before). One of the two in each run still lags, short of food.
- Peacetime armies: at most a third of the grown people. Still 28 to 33 in some.
- Sites are chosen where no trees stand, if there is such ground near.
- Rails are rolled from worked iron when there is plenty; pig iron is left for engines and dynamos.
- A beast led away by nomads is no longer shorn at the same time (a save lost its record of the beast).
- Open: no plane has flown in a late run, since nobody but the player's people builds an airport.

## Fifty-fourth update (late starts at ages 8 and 9)

- Planes fly by themselves: started in the Information Age, all three peoples built an airport within the first year and owned two planes each. What stood in the way: no airport fits hilly land (more earth is moved now, 6.5 m instead of 4.5), nobody knew where the others live (a people on the wireless is now known to everybody with current), two peoples put their airports side by side (one now asks first whether there is anywhere to fly to), and lorries took every engine.
- The AI peoples that stayed behind: a rule for stone-age larders silently refused every works. With it out of the way for the works of the engine ages they have 10 to 22 modern buildings in a year instead of 1 to 14.
- Rail in war: enemies at a line tear up a rail. The train stops before the gap, her men mend it for two metal, not while the enemy is there. Torn up right before a fast train: she is wrecked. Test: `trains`.
- Peacetime armies count their gun crews and tanks, and the rest go back to work with their arms at home.
- The war demand: two clear choices, fewer words; the strip on top has a frame and a button again.
- Loose stones and plants no longer lie on the runway; no building is left hanging over a bank cut away for it.
- A road guard given a gun was dropped from a save. He is kept.
- Open: no road or rail wish came true in these runs; a spaceport and colonies by AI peoples not seen yet.

## Fifty-fifth update (late starts at ages 8, 9 and 10)

- Work far from the houses was never finished: builders walked home to rest and back, and never laid a stone. They camp there now. Found on an airport that stood at nothing for a third of a year; done within minutes of play after the fix. Counts for every far building in every age.
- Tired people walked to and fro between two houses that filled and emptied in turn, one of them for a whole season. They keep to the roof they set out for. Test: `far-work`.
- A paid late-age site nobody works on for two minutes is given hands again.
- Peacetime armies of the AI peoples: at most a quarter of the grown people (was a third).
- No tree stumps on runways and between rails.
- Correction to the fifty-fourth update: roads and rail were built in those runs (four roads and two rail lines in one, two roads and a rail line in the other). The report looked at the wrong column.
- Solar start: all three peoples have a spaceport, two of the AI peoples and the player an airport. No ship has left yet.
- Open: a host of 24 loses against a town of 12 (allied-hosts test 1, old); second people of the Atomic start stays near 56 people.

## Fifty-sixth update (late starts at ages 8, 9 and 10)

- 08:11 Boris: "Why smaller armies and slower modernization???" Answer: modernization is faster, not slower. Smaller armies was the wrong cure for hunger and is taken back: a third of the grown people in peace again, and a well-fed people always keeps nearly that many. He wants bigger armies: do not cut them again; feed them.
- Fields: clearing trees by hand took most of a year, so a people in the woods starved. With a tractor and fuel in the shed they are pulled in a fraction of it. The second people on seed 4204 has 99 people where it had 56.
- Allies fought each other: one arrow that went astray in the press set them at war in the middle of their assault. A mishap is no longer a declaration of war (the same between the player and his friends). Allies also turn on the defenders before they hack at the hall. `allied-hosts` 4 of 4, broken for a long time.
- Steel: a late start had no way to make any, so planes, lorries and ships stopped when the first store was used up. Steelworks are among the first works now; old iron is melted into steel, and into iron for casting; hands go for iron when it runs low.
- Planes fly from the Atomic start: all three peoples own one. AI peoples founded one and two colonies from the Solar start.
- Open: the iron seams of a world run dry within a year or two of late play; there must be deep mines for iron.

## Fifty-seventh update (late starts at ages 8 and 10)

- Deep mines: a worked-out iron or copper pit within reach of a town with engines gives ore again, faster in later ages (`deepMines.ts`, test `deep-mines`). After a year and more of late play every people has 540 to 760 iron where one had 27, and steel for ships and planes.
- The army of the player's people under Auto grows with the town when there is food: 38 of 174 and 45 of 197 now, where it stood at 8 to 25. The old limit was eight.
- Seen in the page: the peoples' own airports from the ground, in first person.
- Open: test auto-raid-guard 5 fails since the end of December's arms-call work (before this round); one world saw the second people fall from 68 to 22 after its town was taken.

## Fifty-eighth update

- A colony ship that stands ready is told to the player ("Click the spaceport and choose a world"); Auto never sends people off the world by itself. In the Solar run the ship is ready after a year and more.
- What emptied the second people's town in the Atomic start: war. 39 soldiers of the third people burned its hall. When a town falls anywhere it is now told; the endless "weather has laid more bare in a ruined oven" lines are gone.
- Engines: a second machine shop and steelworks from 80 people on, and more hands at the works in the engine ages.
- My own bug from the fifty-first update: a hungry army also sent home people the player had given work himself (test auto-raid-guard 5). Fixed.
- A person of ours aboard a foreign plane saw no plane round him over unseen land. Fixed.
- Speed: the profile of late play is flat, no single thing costs more than 7 in 100. Needs another way (fewer steps for people far off), and his own Speed test numbers.
- Open: a grey stone beside one airport stands on its tip.

## Fifty-ninth update (30 Dec)

- The opening, for the player's Full autonomy and every other people alike: a handful of people used to spend itself on six quarries, a pen, a potter's shed and three fires, and stayed at 4 to 9 hungry people for a year and a half (one test village died out). Now: one fire, then a roof, then food; sheds wait for a full larder, a pen for ten grown people, and one quarry serves a dozen (`firstYears.ts`, test `first-years`). Same seeds after a year and a half: 11 to 16 people, a town hall in every one.
- The first roof no longer waits for levelling stone.
- Stone: drills, crushers and winding engines at the face from the age of steam (`drillPace`); power saws in the woods from age 7 (`sawPace`). Late run 4206: stone 367 and 233 in store in two of three peoples (was 0 to 40), the third still 22; logs run low there now.
- Speed: in a world of 220 people or more, those out of sight, or at work standing still, take every second turn for two (`calmTurns.ts`, test `calm-turns`). 93 to about 80 ms a step in a world of 437 people here.
- First steps card: the fire comes before the hut, for raw food feeds nobody. Shorter words for "nobody is working", newcomers and lighter graphics. No "the ruler is dead" card in a camp of a few families.
- Ruins: a fallen arsenal kept its whole vault; lamps lost their caps. Fixed, `ruins` passes.
- Tests changed on purpose: `auto-raid-guard` 1 to 3 (one sentry only where he is one of ten, a rule since long; one spare spear on the bench), `stone-camp` 4 (fire first; the guide says "Make a fire").
- Known: `stab1-start` 1 and 3 expect Auto work alone to build huts; since 9 December only Full autonomy starts new buildings.

## Sixtieth update (30 Dec)

- Laying a building out is an order: with everybody sent to gather, nobody came to build it. Now the two nearest gatherers build it and go back to the work they were given (`borrowedHands.ts`, test `borrowed-hands`). Played by clicks in the real page: gather, fire, hut; both stand after two minutes and eight people live there by summer.
- After one hearth, hall or shop is laid out the hand is empty; fields, homes and walls go on by the row. (Three clicks used to lay out three fires.)
- A clay digger, fowler, herder or sower who could not get nearer than an arm's length stood there for years. Near enough is near enough now, and he gives up what he cannot reach (`reached.ts`, test `reached`).
- Raiders of another people who broke and rallied were never sent home and starved where they stood. They go home after a quarter of a minute (`takeUpAgain`, same test).
- Few and hungry (under ten grown people, less than 600 s of food): no bows, quivers or shields unless a host is coming, one watchman in five, one hand in four on timber. Big armies are untouched. A small people with two seasons of food has children; the player's families try again after 45 s as the others always did.
- Test worlds at year two: player 19 to 38 where not conquered, the other peoples up to 21 to 46 (one had fallen from 9 to 1).
- One test village still ends at 2 to 5: a neighbour takes its hall. That is war, not hunger.
- Oil: every well needed oil within 170 m of a hall, so nobody pumped any. With rails 230 m, with lorries 320 m. Late run 4206 at year 1.2: wells in two of three peoples, motor fuel 50 to 70 (was 0 to 2). Logs 250 to 340 (was 32) with the power saws.

## Sixty-first update (30 Dec, evening)

- Elephants: they trampled only at a gallop their legs hardly reach, and under the player's own hand not at all. Now they tread people down at a walk, wide, and in battle go on through a line and out behind (`plough`, `TREAD`; test `elephants`). Set spears hurt them, arrows bring them down slowly. Six against sixty swordsmen: about 25 fallen and 20 fled in a minute (was 18 and 11).
- Riders: the eye and the hand sit where the rider is drawn (`seatUp`): over the parapet of the tower, on the car, in the saddle. It was 1.3 m up on every mount, inside an elephant.
- Mounts have a length (`longBodies.ts`, test `long-bodies`): men, horses, chariots and elephants no longer stand inside each other. A chariot is drawn round its middle and comes round at a team's pace.
- Guns: the right button keeps the aim until pressed again, unless one shot with it held. After one shot with both buttons down it never kept again, so a trackpad could not aim and shoot. Over the shoulder, aiming looks along the sights, and looking up no longer sinks the picture to the belt.
- Taking a fleeing man in hand steadies him instead of opening the old walking view.
- First steps, played by clicks: fire, shelter and storehouse are in the hand with one click (no menu to search); "Send a scout" sends somebody even when all are at work; "Camp by far food" is only shown while there is far food. Wonders of ages far ahead are no longer listed under All.
- The dark patch at the foot of a hut is round and close to the wall, not a square (`painterContact.ts`).
- Season line without fields speaks of gathering; the idle count stands once.
- Tanks: taken in hand, a tank was a man with a spear inside the steel, and its troop card was a spear. Now one stands in the hatch (`tankSeat.ts`, test `tank-seat`): W S drive, A D turn the hull, the look turns the turret, click fires, right button zooms; whoever stays before the tracks is run over. Hull and turret are drawn apart for every tank, a shot has flash, smoke and sound, and a shell close by puts people down.
- Armour (`armourers.ts`, `armourWorth.ts`, test `armour-ages`): hardly anybody wore any, though a mail shirt stops a third of a blow for four iron. The peoples were stupid, not the armour: only the five to seven of a big town's watch were ever thought of, one piece at a time. Now every people that leads itself, and the player's on Auto work, has it made for its whole army while it is worth its metal and the bread is safe, best fighters first; whoever lacks it fetches it. Nothing is given away. Worth is reckoned against what neighbours shoot with and what the weight costs, so plate goes out of use by itself once all have guns, and helmets (one steel), vests and in the Solar age shells come in. A better piece is changed for the old one. (For a few hours on 30 Dec armour was handed out free; Boris was right that this hid the fault.)
- Peoples differ (`temper.ts`, test `temper`): the size of an army was one flat rule, so the mildest and the fiercest people of a size kept the same (12 of 34 in most Medieval worlds). Now it follows the people's own nature and its ruler, food to spare, and threat: 4 to 18 of 34. The bold march at worse odds, the careful sow and store more before a bad year has taught them.
- Finished armour whose maker can reach no store is laid down where he stands; he held it for ever.
