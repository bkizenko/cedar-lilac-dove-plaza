# Raiders

**BLUF:** Every raider belongs to a band with a chief, a home, a larder and a memory. The same rules send them against every town of every people. All of it lives in `src/game/bands/`.

| Question | Answer in the game | File |
|---|---|---|
| Who are they? | Hungry people, outlaws, the last of a fallen people, unpaid fighters. A few bands live beyond the map, others in camps on it. | `state.ts`, `life.ts` |
| Why do they come? | Their own herds and nets feed them badly in most years. An empty larder, a payment, or a very soft mark sends them out. No clock does. | `life.ts` |
| Who do they choose? | A raider carries only so much, so a small town with one spear is worth as much as a rich one with thirty. Guards, distance, what they saw last time, who robbed it lately and who paid decide. | `targets.ts` |
| How do they arrive? | Over the edge of the map: along open water, or on foot where land runs to the edge. They are announced when somebody sees them. They leave the same way with loot and captives. | `passage.ts` |
| What can be agreed? | Pay them off for a year, hire them against a people or another band, buy back captives, give them land. A few of them come to the hall, and goods and word change hands there. They may come first and name a price. | `deals.ts` |
| What is a word worth? | The chief decides: some keep it, some take the pay and come anyway. Whoever paid once is asked for more. The victim may learn who hired them. | `deals.ts`, `targets.ts` |
| Roads? | Where two peoples trade on foot, a few raiders wait half way and rob the carriers. | `road.ts` |

Rulers of other peoples use the same bargains by themselves, with each other and against the player (`reviewDealings`). The player finds them in the Council under Neighbours, on a camp's card and on the card of any of the band's people.

Fighting, walls and morale belong to the war lane; hulls and fights on water to the sea lane.

Not built: animals driven off by thieves (only by those who came to burn), raiders taking ships, a band beyond the map growing into a people of its own (camps can).
