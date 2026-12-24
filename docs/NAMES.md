# Names, colours and flags of peoples and towns

**Names.** Real place names are mostly two parts: a *generic* that says what kind of place it is (ford, hill, village) and a *specific* that marks which one (a person, a thing in the land). English puts the generic last; Gaelic puts it first and lets the describing word follow. Some towns are named for the owner or founder, some simply announce themselves as new, and old names wear down with use (Snotingaham became Nottingham).

The game does the same (`src/game/naming/toponyms.ts`):

- The specific is the people's own word (the word list behind the glossary), worn to one or two syllables: river, salt, hill, wood, sea, ore, herd, a founder, or "new" and the mother town.
- The generic is one of that people's own endings, a different one per kind of place. Three peoples put it first as its own word.
- `readPlace` in `society.ts` looks at the land: salt, sea, river, ford, height, ore, wood, stone, soil.
- Peoples of one language stock share roots, so their names sound like cousins. A breakaway keeps its mother people's sounds.
- `screen.ts` drops rude, joke and real modern names, and anything hard to say. No two names in a world are alike.

A name is made once from the seed and the place, then stored. Loading never changes it. Older saves keep every name.

**Colours.** `colours.ts`: anything the game picks is a dulled earth, dye or mineral; lime and purple are held lowest. What the player picks is shown as picked on flags, panels and lists. In the world, cloth, banners and borders show it once the people has the dye (`scene/eraPalette.ts`); until then they fall back to earths.

**Start screen.** `PeopleChoice` in `src/ui/SkinPicker.tsx` stands alone: `value` is a `SkinRequest`, `onChange` returns a new one.

## Sources

- Society for Name Studies in Britain and Ireland, [Introducing the place-names of England](https://www.snsbi.org.uk/exploring-names/place-names-of-england/): generic and specific, landscape and settlement words, owners' names, "new" towns, Nottingham.
- Ordnance Survey, [The Gaelic origins of place names in Britain](https://getoutside.ordnancesurvey.co.uk/guides/the-gaelic-origins-of-place-names-in-britain): generic first, describing word after.
- Australian National University, [Toponymy 101 B](https://openresearch-repository.anu.edu.au/bitstream/1885/186728/4/Toponymy_101_B.pdf): one-word and separate-word names.

Read through a summary tool, not in full. Which sound means what is invented for this game.
