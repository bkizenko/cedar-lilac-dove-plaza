# Towns, allegiance, leagues and peace

**BLUF:** A town belongs to its people because of what passes between them, not because of a number. First come towns that are there for something and depend on each other (built). From what is really carried, eaten, taken and defended follows how far a town feels bound (next), then leagues, then peace terms.

One rule for every people, the player's included. No scripts, no points handed out, no age limit.

## 1. Towns with a purpose (built)

`src/game/settlements/purpose.ts`, `src/game/settlements/townRuns.ts`

- **Why a town is there.** Once a minute each people compares what the ground round each town gives (soil, fish, timber, stone, ore, salt and the like) with the best of its other towns. A town with plenty of something the others lack is there for that. A town much like the others does a bit of everything. The first town never has a purpose. When a seam is dug out, the town looks for other work.
- **The player** names the work when founding, or later on the town's card, or leaves it on Auto. Only what the ground offers is listed.
- **Work.** At most half the grown people go to it before other work, and in a mining town nobody does while the people are short of food or while a heap already waits to be carried off.
- **Goods home, food out.** What miners bring in lies at their town and cannot be used elsewhere until somebody carries it home. That person takes food on the way out and goods on the way back, and can be robbed or die. The town eats from the food carried to it first.
- **A town keeps what lies in it** when it changes hands or leaves.
- **Where.** Rulers may now settle ore country that is poor in food, if home has food to spare.

Limits that remain:
- Food, logs and building stone are still one common store for a people. A town with an empty larder still eats from it, so carried food protects a town but its absence does not starve one.
- Food carried to a town does not spoil there. It is at most one season's meals.
- Towns with no way between them on foot still deliver straight to the common store. Boats do not carry yet.
- Peoples other than the player also get tin, salt and silver from a deposit near a town by the older rule (`ladder/ground.ts`), beside what their miners now dig from it. Both take from the same finite ground.

## 2. Allegiance (next)

Today the player's towns run on 21 terms with fixed points around a base of 60 (`settlements/terms.ts`), and other peoples on a copy with most terms at zero (`settlements/rivals.ts`). That is a point system, and unequal. It should be replaced by a few causes that can all be measured in the world:

| Cause | Read from |
|---|---|
| How far away | travel time on real roads, slopes and water |
| Who feeds and guards whom | food that came (`townHold.fed`), guards sent, raids nobody answered |
| What is taken and what comes back | goods sent home, dues, men called up, against food, goods and help received |
| Shared origin and years together | where the residents were born, language, years since founding |
| Its own leaders | who leads the town, where they come from, what they want |
| Grievances | hunger while the capital had food, force used, promises broken; they fade over years |

Steps a town takes: it keeps back goods and refuses men; then asks for terms; then leaves, alone or with neighbours of the same mind, in peace or in arms. It leaves only when it could live by itself. What the player can answer: send food, send guards, lighter dues, a leader of their own, let go with friendship.

## 3. Leagues (later)

Towns or peoples who trade or fear the same enemy. Duties: safe roads, shared guards, common enemy. A member that breaks them can be shut out of the trade; a league falls apart when the reason for it is gone.

## 4. Peace (later, with the siege lane)

Terms that follow who is winning: tribute, land given or bought, towns given back, grievances remembered.

## What history shows

- A colony honours its mother city if treated well and turns away if wronged; settlers are not sent out as slaves but as equals. Corcyra's envoys say this in a speech, so it is an argument, not a law. [Thucydides 1.34](https://cts.perseids.org/read/greekLit/tlg0003/tlg001/1st1K-eng2/1.34.1-1.34.3)
- Carthage sent an embassy every year to the temple of Melqart in Tyre, and grew independent gradually as it became strong. [Dickinson College Commentaries](https://dcc.dickinson.edu/node/4632)
- The Hansa began with towns guarding a road together (Lübeck and Hamburg, 1241). Its assembly met irregularly and towns had to approve decisions at home. Its hardest penalty was to shut a town out of the trade, as with Cologne 1471 to 1476. Members followed their own interests, rivals grew, and it faded. [Encyclopaedia Britannica 1911](https://en.wikisource.org/wiki/1911_Encyclop%C3%A6dia_Britannica/Hanseatic_League)
- At Laurion workers lived in houses near the workshops, and trades supplying food and water grew up around the mines. [British School at Athens numismatics course, Warwick](https://warwick.ac.uk/fac/arts/classics/intranets/staff/rowan/bsanumismatics/souriza.pdf)
- That Carthage paid Tyre a tenth of its income, and how the Boeotian League shared votes and duties: [UNVERIFIED], to be checked before parts 2 and 3 use them.

All amounts, loads and distances are game units tuned in test worlds, not history.
