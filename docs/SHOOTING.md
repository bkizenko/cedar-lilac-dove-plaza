# How well people shoot

Used by `src/game/archery.ts` and `src/game/arms/*`. Distances in the game are short (a bow carries about 22 m, in life about 200 m), so hit rates are carried over by share of the range, not by metre. Numbers in the code are design choices that follow these; a claim without a source is marked [UNVERIFIED].

| Weapon | What is known | Source |
|---|---|---|
| War bow | About six arrows a minute, and only for a short time. An estimate for arrows shot at a body of foot: two thirds to three quarters miss everybody; of the rest about three quarters strike shields. Perhaps one arrow in 100 to 200 puts a man out of the fight. | [B. Devereaux, 2025](https://acoup.blog/2025/05/02/collections-why-archers-didnt-volley-fire/) |
| Matchlock | 20 to 30 seconds to load for good soldiers. | the same |
| Muskets, 16th to 18th century, fired from a rest | At 100 m on a target 167 by 30 cm about one shot in two; pistols at 30 m 85 and 99 of 100. | Graz trials 1988-89: [Krenn, Kalaus, Hall](https://journals.lib.unb.ca/index.php/MCR/article/download/17669/22312?inline=1), [summary](https://firearmshistory.blogspot.com/2016/01/effectiveness-of-old-firearms-i.html) |
| Muskets at the drill ground | 60 of 100 at 75 m, 40 at 150 m, 25 at 225 m, 20 at 300 m (Thierbach on 18th century trials; the Graz authors think it too good). Two platoons of grenadiers at a screen 30 feet wide: 46 of 100 at 150 paces, 17 at 200, 10 to 13 at 300. | Graz paper above; [Winterfeldt 1755 in Duffy](https://kabinettskriege.blogspot.com/2016/02/how-accurate-were-regular-soldiers-in.html?m=0) |
| Muskets in battle | Chotusitz 1742: about 650,000 rounds for some 5,000 dead and wounded, so about 130 rounds for each. | the same page, after Mauvillon |
| Flintlock | About 15 seconds to load for an expert; useless in heavy rain. | [Wikipedia](https://en.wikipedia.org/wiki/Flintlock) |
| Misfires | Flintlock one in 6.5, percussion cap one in 165: British trials of 1834, known to us only through a forum post. [UNVERIFIED] | [post](https://civilwartalk.com/threads/misfire-rate.222197/) |
| Muzzle-loading rifle | Three rounds a minute. Four hits in 160 shots on a barrel at 180 yards by untrained soldiers. | [Wikipedia](https://en.wikipedia.org/wiki/Rifles_in_the_American_Civil_War) |
| Breech-loader, repeater | Dreyse about 6 rounds a minute, Spencer up to 21. | [Dreyse](https://en.wikipedia.org/wiki/Dreyse_needle_gun), page above |
| Machine gun (1884) | 550 to 600 rounds a minute, 4 to 6 people to serve it. | [Wikipedia](https://en.wikipedia.org/wiki/Maxim_gun) |

What follows from it here:

- Far off most shots miss, whoever shoots. A practised eye doubles the distance at which half of the shots go home.
- Wind, wet, tired arms, lost breath, fear, and having only just stopped each spoil the aim (`arms/aim.ts`). A foe who runs or rides is harder to hit.
- About half of the arrows that come at a shield from the front stick in it. Shields do not stop a ball.
- An arrow that goes wide hits whoever stands there, a friend too.
- With an enemy upon them shooters slip back behind their own spears, or draw a side arm (`arms/pressed.ts`).
- Hand guns (`arms/firearms.ts`): hand cannon in the Medieval age, matchlock and flintlock with bayonet in the Renaissance, rifled musket and repeating rifle in the Industrial, machine gun and bolt rifle in the Electric, self-loading rifle in the Atomic. The flintlock comes earlier and the machine gun a little later than strict dates would put them, so that each age has something of its own.
- Slow guns fire rank by rank, flintlocks by volley, quick ones at will. Nobody fires while a friend stands in the way: they wait, then step aside.
- Powder makes smoke that hides the enemy until the wind takes it. Rain drowns a match and a flint, not a cartridge.
