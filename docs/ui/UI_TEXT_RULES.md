# Fewer words, richer screens

**BLUF:** Hearthwild's interface holds about 14,400 words in 3,468 pieces of text. The target is under 15 words on screen while playing and none in a panel that a picture, number or bar can replace. Icons and pictures carry the meaning; one short line appears only when the player hovers. The target look is `docs/ui/target-build.jpg`, `target-stores.jpg` and `target-ages.jpg`.

Counted with `node tools/ui/text-audit.mjs` on main `78dbb678`. It reads `.tsx` files only, so text built in `.ts` files adds more.

## The ten rules

1. **Show it, don't say it.** If the world can show it (thin animals, empty racks, smoke, coats), no text.
2. **Picture, number, bar, then word.** Use the first one that works.
3. **Names are one or two words.** Granary. Hide Tent. Never "Air-drying rack for hides".
4. **Hover gets one line, six words at most.** Click never opens a paragraph.
5. **A warning is an icon.** Hover says what is wrong and what fixes it: "3 need coats".
6. **A locked thing shows its missing piece.** Dim picture, lock, the icon and number still needed. No sentence.
7. **Never explain the rules of the simulation.** No formulas, percentages of percentages, exceptions or "this does not".
8. **Say each thing in one place.** If the top bar shows food, no panel repeats it.
9. **Words belong to people.** Leaders, elders and traders may speak, two short sentences at most. The interface never talks.
10. **Fit the age.** Stone Age people have a hearth and an elder, not workflow, logistics or a representative.

## Word budget

| Place | Most words |
|---|---|
| Whole screen while playing | 15 |
| Button | 0 (icon, name on hover) |
| Panel title | 2 |
| Building or item name | 2 |
| Hover line | 6 |
| Alert | 6, on hover |
| Leader or trader speech | 20 |
| Event card | 12, plus two choices of 3 words |
| Help page | 40 per topic, with a picture |

Settings, saving and first-time setup may use plain labels, still six words at most.

## What makes text sound machine-written

Cut these on sight:

- Semicolons, and sentences joined to avoid stopping.
- "Real", "actual", "physical", "ordinary", "available", "current".
- Correcting a mistake nobody made: "does not", "not a", "never", "they do not create extra harvest".
- Naming the system in place of the thing: "paid inputs", "ready receipts", "staffed dock work", "serviceable garments".
- Three things in a row for rhythm. Neat pairs. A wise-sounding last line.
- Disclaimers about accuracy or how the game was made.
- Any line a villager would not understand.

Read it aloud. If you would not say it to a friend sitting beside you, delete it.

## Before and after, from the game

| Now | New |
|---|---|
| "Timber homes grow from a hut: build a finished hut first, then choose Upgrade to timber home on it" | Dim picture, lock, hut icon. Hover: "Upgrade a hut" |
| "Births require spare housing, eight minutes of reserves and adults to support children." and four more sentences | Child icon with three small icons lit or dim: bed, food, adult |
| "One worker can maintain each storehouse, using one timber per eight seconds of preparation." | Condition bar on the granary |
| "Make a sled at a hearth or crafting shelter. Its owner carries twice as much." and one more sentence | Sled picture, `x2` beside a basket icon |
| "Goods kept at this workplace: paid inputs staged at the bench and finished goods waiting for a carrier." | Goods drawn at the bench. Icon and number on the card |
| "Wind drives the sail fastest on a reach, well running, slowly close-hauled…" and three more sentences | Wind arrow on the water, speed bar on the boat |
| "Their warriors may raid your village or camp. You can send a messenger to offer peace…" | Leader portrait and flag. Two buttons: "Offer peace", "Sound the horn" |
| "scrupulous with oaths, worldly, gentle. keeps his word until it costs a province" | Three trait icons. Hover: "Keeps his word" |
| "Illness risk ×1.2 · Crowded homes" | Sick icon over the crowded hut. Hover: "Too crowded" |
| "Tradition grows where many skilled hands work with local resources and fades when nobody keeps it up." | Skill icon with a growing ring |

## Screen rules

- **One bar of seven buttons**, bottom centre: Build, People, Stores, Ages, Council, Map, Menu. Everything else lives inside them or on the thing you click.
- **One panel open at a time.** Opening another swaps it. Escape closes it.
- **No minimise buttons.** Today there are eight on one screen. Click the button again to close.
- **Click a thing, get its card** in the bottom right: portrait, name, people, two bars, three actions.
- **Every building is its own picture**, rendered from its game model. Never a line icon.
- **Panels are objects:** dark hide, lashed timber, carved wood buttons. No rounded web boxes, flat fills or outlines.
- **Materials follow the age.** Hide and timber, then clay and bronze, then carved stone, then parchment and iron, then brass and glass. The layout never moves.
- **Colour means something.** Each good has one colour everywhere. Red is only for trouble. Amber is only for what you picked.
- Every icon keeps an `aria-label` and a hover name, so nothing is lost for screen readers or new players.

## Prompt for any coding model

```
Read docs/ui/UI_TEXT_RULES.md and look at docs/ui/target-build.jpg, target-stores.jpg and target-ages.jpg before you touch anything. docs/ui/prototype.dc.html is the working version of those screens. Art is in assets/ui.

Goal: match that look and cut the words. Do not add a second interface or a toggle. Replace the current one.

Work in this order and show me a screenshot from the running game after each step:
1. The playing screen: goods top left, people, mood, weather and season top right, alerts as icons, round map bottom left, seven-button bar bottom centre. Remove the left rail, the tips bar, every minimise button and the music controls (music goes in Menu).
2. The build menu: five kinds down the side, a picture, cost icons, and one line of name plus what it gives.
3. The card for whatever I click: portrait, name, people, two bars, three actions.
4. Stores and Ages.
5. Every other panel, one at a time, largest word count first: SettlementLedger, Hud, parts, ProductionControls, CraftingAndBuildings.

For every piece of text, ask in this order:
- Can the world show it? Delete the text and show it.
- Can an icon, number or bar say it? Use that.
- Does the player need it to decide something now? If not, delete it.
- Still needed? Six words at most, on hover, in words a villager would use.

Do not move deleted text into a tooltip, help page or tutorial. Deleted means gone. If deleting a line hides something the player truly needs, show it with an icon and tell me.

Never write: semicolons, "real", "actual", "physical", "available", explanations of game rules, disclaimers, or corrections of things nobody said.

Keep every action the player can do today. If an action has no home in the new layout, list it and ask me. Do not change the simulation. Keep aria-labels.

After each step run `node tools/ui/text-audit.mjs` and report the word count before and after. Finish when the playing screen shows 15 words or fewer and `node tools/ui/text-audit.mjs --max 6 --fail` passes. Speech by leaders and traders goes in its own file, capped at 20 words a line, and is the only exception.
```

## Short version, to paste before any new feature

```
Follow docs/ui/UI_TEXT_RULES.md. This feature ships with pictures, numbers and bars. Names two words, hover lines six words, no paragraphs, no explanation of rules, no semicolons. If you think it needs a sentence, change the design so it does not. Show me a screenshot.
```

## Where the look comes from

The design is original. These were studied for how they work, not copied.

- Dawn of Man, a full recorded playthrough: https://www.youtube.com/watch?v=saZ8j5FEbfE. Goods are icon and number pairs. The build menu replaces the bottom bar. The clicked item gets a small corner card.
- Civilization VII, the developers on their building menu and tooltips: https://2k.com/games/civilization/civ-vii/game-guide/gameplay/developing-settlements/. Every building has its own small picture, short tags replace sentences, and dark panels carry fine metal trim.

## Icons

`assets/ui/icons.json` holds icons from https://game-icons.net, licence CC BY 3.0. The game's credits must name the authors: "Icons by Lorc, Delapouite and contributors, game-icons.net, CC BY 3.0". `icon-names.json` lists the original names.
