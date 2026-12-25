# How battles were fought, and what our generals make of it

Used by `src/game/battleCraft.ts`. A lesson is a judgement ("bows before blades, as long as theirs are fewer"), never a replay of a battle. It applies as far as the field asks for it, to every people that has reached the age. Numbers in the code are design choices.

Read = the page was read for this note. Known = general knowledge, not checked against a source here.

| Age | What the evidence says | What our generals do with it | Status |
|---|---|---|---|
| Stone, Bronze | Tollense valley, about 1250 BC: at least 150 dead found, many hundreds to a few thousand fighters estimated. Clubs, flint and bronze arrowheads, few swords. Arrow wounds, some in the back, so people were shot as they fled. [Antiquity](https://www.cambridge.org/core/journals/antiquity/article/warriors-from-the-south-arrowheads-from-the-tollense-valley-and-central-europe/C4F6ECB759833BFD337D37ADAE564C4B) | `rush`, `ambush`, `arrowsFirst`: shoot, rush, leave early | Read |
| Bronze | Kadesh: an army misled about where the enemy was, struck by hidden chariots, rallied, fought to a draw. The main Egyptian account is the king's own. [National Geographic](https://www.nationalgeographic.com/history/history-magazine/article/hittite-fast-war-chariots-threatened-egypt) | `lateHelp`: keep a body back that can still save the day. That late troops saved the Egyptians is known, the page read does not say it | Read, one point Known |
| Iron | Leuctra, 371 BC: Theban left 50 ranks deep, the right 8 to 12 deep and held back in echelon, cavalry in front; about 7,000 beat about 11,000. [World History Encyclopedia](https://worldhistory.org/Battle_of_Leuctra), after Xenophon | `strongWing` | Read |
| Iron | Marathon: hoplites closing fast on an army of archers | `throughTheArrows` | Known |
| Classical | Cannae, 216 BC: lighter foot in the middle bent forward and gave way, heavier foot closed from both sides, the horse beat the Roman horse and came in from behind. [War on the Rocks](https://warontherocks.com/2025/07/hannibals-double-envelopment-at-cannae/), after Polybius and Livy | `bothArms`, `horseRound` | Read |
| Classical | Roman lines fed the fight with fresh men | `lines` | Known |
| Medieval | Hastings: a shield wall on a hill held for hours against horse; it was lost when men ran down after riders who had broken away. Whether that was planned is disputed. [History](https://www.history.com/articles/william-the-conquerer-battle-of-hastings-england-1066) | Beaten foes are not chased far (`BATTLE_RULES.pursuitOfRouted`); `againstHorse` | Read |
| Medieval | Agincourt: archers were five sixths of the English army, and the men-at-arms fought on foot. [English Heritage](https://www.english-heritage.org.uk/learn/story-of-england/medieval/war/) | `holdTheGround` | Read |
| Renaissance | Breitenfeld, 1631: two hours of cannon first, the Swedish guns firing about three times as fast; two thin lines with a reserve; the left wheeled in about 15 minutes to meet a broken flank; captured guns were turned on the deep blocks. [Warfare History Network](https://warfarehistorynetwork.com/article/king-gustavus-adolphus-breitenfeld-and-the-birthplace-of-modern-war/) | `gunsBegin`, `twoLines` | Read |
| Industrial | Königgrätz, 1866: one army held the enemy in front while a second came in on the flank; breech-loading rifles, accurate to about 300 yards. [Wagner, The Campaign of Königgrätz](https://www.gutenberg.org/files/50554/50554-h/50554-h.htm), first part only | `secondArmy` | Read in part |
| Industrial | That quick-loading rifles broke bayonet columns | `neverCharge` | Known; the part of Wagner that was read stops before it |

## What two other games teach about the feel of a fight

Principles only; nothing is copied.

- **Troops arrange themselves.** Age of Empires II puts the strong in front and those who need cover behind, and keeps them so on the march, where players had been used to a "random horde". A more complicated version was cut back first. [Postmortem](https://gamedeveloper.com/design/postmortem-ensemble-studio-s-age-of-empires-ii-age-of-kings). Ours: companies with shooters 4 m behind, kept on the march.
- **Movement and computer opponents are what players complain of.** The same article says so of the first game. Ours: orders act within about half a second, measured in `scripts/combat-orders.mjs`.
- **Balance with a test bench.** They built a unit comparison simulator. Ours: `scripts/combat-matchups.mjs`, `scripts/arms-gain.mjs`.
- **A counter anyone can say aloud.** Halo Wars: vehicles beat infantry, infantry beat aircraft, aircraft beat vehicles. [Wikipedia](https://en.wikipedia.org/wiki/Halo_Wars). Ours: spears stop horses, horses run down bows, bows wear down foot without shields, shields stop arrows.
- **Few buttons, whole groups.** One press takes everyone on the screen or the whole army, two taps all of one kind. [Kotaku](https://kotaku.com/halo-wars-is-in-control-5027722). Ours: the row of picked kinds, one Attack button.
