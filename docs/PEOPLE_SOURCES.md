# How people dressed and moved: sources behind src/scene/human

What was read, and what it changed. Marked [UNVERIFIED] where the shape comes from general knowledge and still needs a source.

## Movement

| Fact | Source | In the game |
|---|---|---|
| A foot is on the ground 62% of the step in walking, 31% in running, 22% in sprinting; hips and knees bend more and the body rides lower as speed rises | Mann and Hagy 1980, [PubMed 7416353](https://pubmed.ncbi.nlm.nih.gov/7416353/) | `gait.ts` DUTY table; the standing foot does not slide (test) |
| Walking with a load on the back leans the trunk about 11 degrees further ahead from 3 kg to 20 kg; a load on the head makes it about 2 degrees more upright | [Leeds Beckett University, eprint 4961](https://eprints.leedsbeckett.ac.uk/id/eprint/4961/) (abstract and text; its figure 5 was not read) | back loads lean 8 to 21 degrees, head loads stay upright |
| Saddle quern: kneeling, both hands push the upper stone to and fro. Rotary quern: kneeling, one hand turns. Test pace 87 strokes and 42 turns a minute | [PMC8407586](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8407586/) | `grind` 57 strokes a minute, `grindRotary` 41 turns a minute |
| Other work (felling, hoeing, reaping, threshing, scraping, spinning, weaving, bow, spear) | [UNVERIFIED] | |

## Dress

| Fact | Source | In the game |
|---|---|---|
| Egypt: labourers in a knee-length kilt or nearly naked, women at work often in a wraparound skirt, sheath dress for the rich, broad collars for nobles, sandals for few, children unclothed or little clothed | [World History Encyclopedia, dress in Egypt](https://www.worldhistory.org/article/1037/fashion--dress-in-ancient-egypt/) (secondary) | Nilemark cuts. Women wear a chest band here by choice |
| Denmark: the Egtved girl wore a woollen blouse and a corded skirt; a chequered skirt was found at Huldremose | [National Museum of Denmark](https://en.natmus.dk/historical-knowledge/denmark/prehistoric-period-until-1050-ad/what-did-they-wear/) | short skirts and checks for northern women [not yet a cut of its own] |
| Andean, steppe, Chinese, West African, medieval and later dress | [UNVERIFIED] | cuts follow the game's own civ bibles |
