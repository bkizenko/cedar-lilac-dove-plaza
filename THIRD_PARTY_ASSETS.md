# Hearthwild original score and fighting sounds (updated 2026-12-24)

Original compositions by Claude in `public/audio/score/`, played with the CC0 instrument recordings below. Source: `tools/score/` (`pieces3.py` and `room.py` for pieces made or remade on December 24, `pieces.py` and `pieces2.py` for the earlier ones). Pieces taken out of the game are kept in `docs/archive/score/` as small copies, in full in git.
Fighting sounds are `public/audio/sfx/fight.ogg` and `fight.mp3`, work and water `world.ogg` and `world.mp3` (each pair holds the same sounds; the mp3 is for browsers that cannot read the first), built by `tools/sfx/build.py` from the recordings below: cut, pitch-shifted by a few semitones, filtered and laid over each other.

All of these are CC0 1.0 (public domain dedication): free for commercial use, no credit required. Credit is given here with thanks.

| Recordings | By | Source | Used for |
|---|---|---|---|
| Versilian Community Sample Library | Versilian Studios and contributors | https://github.com/sgossner/VCSL | score; frame drum, claves and woodblock in fighting sounds; ocean drum for the surf |
| VSCO 2 Community Edition | Versilian Studios, Sam Gossner, Simon Dalzell and others | https://github.com/sgossner/VSCO-2-CE | score; French horn in the war horn |
| Karoryfer x bigcat cello | Karoryfer Samples, bigcat instruments; cello Kamila Borowiak | https://github.com/sfzinstruments/karoryfer-bigcat.cello | score |
| Horse Pulse (bass tagelharpa) | Karoryfer Samples; instrument by Bragi's Workshop | https://github.com/sfzinstruments/Karoryfer.HorsePulse | score; bowstring |
| Cithara Barbarica (ten-string lyre) | Karoryfer Samples | https://github.com/sfzinstruments/cithara-barbarica | score |
| Double bass | D. Smolken | https://github.com/sfzinstruments/dsmolken.double-bass | score |
| War Tuba | Karoryfer Samples | https://github.com/sfzinstruments/karoryfer.war-tuba | war horn |
| Gogodze Phu Vol I (bobobo drums of Ghana) | Karoryfer Samples | https://github.com/sfzinstruments/karoryfer.gogodze-phu-vol-i | score |
| Body percussion | sfzinstruments | https://github.com/sfzinstruments/body_percussion | score; blows, falls, feet |
| 272 Merry Orks (voices) | Karoryfer Samples | https://github.com/sfzinstruments/karoryfer.272-merry-orks | not used for people any more |
| Male Grunt/Yelling sounds | HaelDB | https://opengameart.org/content/male-gruntyelling-sounds | cries, grunts and shouts of people in a fight (CC0) |
| Medieval Sound Effects, Weapon Textures and Weapon Impacts | Ben Jaszczak and Brian Nelson, Still North Media | https://opengameart.org/content/medieval-sound-effects-weapon-textures via https://github.com/blkpanfa/sidekick-sounds | swings, blades, arrows in flight |
| Impact Sounds, RPG Audio | Kenney | https://kenney.nl via https://github.com/Boyquotes/kenney-impact-sounds-for-godot and kenney-rpg-audio-for-godot | blows, feet, leather, cloth |
| 100 CC0 wood and metal SFX, 75 CC0 breaking, falling and hit SFX, 25 CC0 mud SFX, 80 CC0 creature SFX 1 and 2, 40 CC0 water, splash and slime SFX, 100 CC0 SFX 2, 30 CC0 SFX loops | rubberduck (OpenGameArt) | https://opengameart.org/users/rubberduck via the CC0 collection https://github.com/Robj1925/free-sfx-library | wood, metal, stone, people hurt, water, oars |
| Japanese Pull Saw | Ben Burnes | via https://github.com/Robj1925/free-sfx-library | saw |

# Third-party assets

Verified 2026-09-26 from the composer’s current attribution template and catalog, preserved in public/licenses/. Imported music is free for commercial game redistribution under CC BY 4.0. Retain the in-game credits and this file. No purchases.

| Name | Creator | Source / original URL | License | Required attribution | Used in | Modified |
|---|---|---|---|---|---|---|
| Five Armies | Kevin MacLeod | [Incompetech](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Five%20Armies.mp3), ISRC USUAN1100875 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Title, Kevin MacLeod (incompetech.com), license link | public/audio/five-armies.mp3; adaptive score | File unchanged; looped/crossfaded at playback |
| Folk Round | Kevin MacLeod | [Incompetech](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Folk%20Round.mp3), ISRC USUAN1100357 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Title, Kevin MacLeod (incompetech.com), license link | public/audio/folk-round.mp3; Iron and later peaceful era score | File unchanged; looped/crossfaded at playback |
| Celtic Impulse | Kevin MacLeod | [Incompetech](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Celtic%20Impulse.mp3), ISRC USUAN1100297 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Title, Kevin MacLeod (incompetech.com), license link | public/audio/celtic-impulse.mp3; later-era score when calm mode is disabled | File unchanged; looped/crossfaded at playback |

Credits appear in Controls & music. Music uses recorded/sampled acoustic and orchestral instrument sounds; these are not claimed to be live ensemble recordings. Source catalog: https://incompetech.com/music/royalty-free/pieces.json .

Existing procedural geometry and branding are inherited from the repository; their ownership is not relabeled. Kenney Nature Kit (https://kenney.nl/assets/nature-kit, CC0) is a researched candidate, not imported. Existing libraries retain their package licenses: Three.js MIT, React MIT, TanStack MIT, Lucide ISC. Exact versions are recorded in package-lock.json.

## File checksums
- five-armies.mp3: SHA-256 `f56746c90756db04675a80ebd29e22253177a6fcc16f56602da62af9eae8d733`
- celtic-impulse.mp3: SHA-256 `25db9b02ceb9875234f323cc89d38dcdbff2f0bb232d1dd0f662aa9ca5eddd8f`
- folk-round.mp3: SHA-256 `b4e6aa7d67bb05a269b6f916662355358b6e849d29b81f5185f211a31fdb8051`

## Calm piano score — 2026-10-02

Catalog and free attribution license verified on the composer’s original site; evidence saved in `public/licenses/piano-catalog.json` and `public/licenses/piano-license-evidence.html`. These replace the folk tracks in active playback. Earlier files remain credited above.

| Name | Creator | Source / original URL | License | Attribution requirements | Use | Modified |
|---|---|---|---|---|---|---|
| Meditation Impromptu 01 | Kevin MacLeod | [Incompetech](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Meditation%20Impromptu%2001.mp3) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Title, composer, source and license link in Controls & music | public/audio/meditation-impromptu-01.mp3; seasonal piano soundtrack | Recording unchanged; playback volume, fades and silence between pieces |
| Atlantean Twilight | Kevin MacLeod | [Incompetech](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Atlantean%20Twilight.mp3) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Title, composer, source and license link in Controls & music | public/audio/atlantean-twilight.mp3; seasonal piano soundtrack | Recording unchanged; playback volume, fades and silence between pieces |

SHA-256:
- meditation-impromptu-01.mp3: `ac1332a12fe020cbeee206c7f33a82e29109d5ce63636e3302454e3bdfc36187`
- atlantean-twilight.mp3: `a3ad327aa9661d95ab701860e5583dac2a59b710af6d204316ff6043ee7205d3`

## At Rest — calm soundtrack (2026-10-28)
- Creator: Kevin MacLeod (Incompetech).
- Source / original URL: https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1100748
- Download: https://incompetech.com/music/royalty-free/mp3-royaltyfree/At%20Rest.mp3
- License: Creative Commons Attribution 4.0, https://creativecommons.org/licenses/by/4.0/
- Required attribution: “At Rest” Kevin MacLeod (incompetech.com), licensed CC BY 4.0. Included in Controls & music.
- Used in: public/audio/at-rest.mp3; calm spring/summer score, all ages.
- Modified: no; playback volume and crossfades only.

### Default instrumental playlist — 2026-10-30

Default calm playback now uses Meditation Impromptu 01 (spring/summer) and Folk Round (autumn/winter), reusing the unchanged licensed files above. Composer instrumentation confirms piano only for Meditation and guitar, violin, recorder, piccolo, percussion and accordion for Folk Round. Sources: https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1100163 and https://wwww.incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1100357. Both CC BY 4.0; existing credits retained. Older tracks remain for optional non-calm playback, not the default playlist.

### Winter harp addition — 2026-10-30

| Resource | Creator | Source | Original URLs | License | Attribution | Used in | Modified |
|---|---|---|---|---|---|---|---|
| Evening Fall (Harp) | Kevin MacLeod | Incompetech, ISRC USUAN1100236 | https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100236 ; original download https://incompetech.com/music/royalty-free/mp3-royaltyfree/Evening%20Fall%20-%20Harp.mp3 | CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ | Title, composer, source and license credited in Controls & music | public/audio/evening-fall-harp.mp3; calm winter score | Recording unchanged; playback fades/volume/quiet gaps only |

Downloaded SHA-256: `7899334b322d0b651801c3f2f0c70adb4704871863ca6fa2de1f0d84f593ee65`. Composer instrumentation lists harp only. Current calm playlist: piano in spring/early summers, folk in autumn and developed summers, harp in winter. Earlier playlist notes are historical.

## Local checkpoint compression — 2026-11-02

The storage-only save codec uses fflate0.8.2 by Arjun Barrett, distributed with the installed Three.js examples (`three/examples/jsm/libs/fflate.module.js`). The original module is unchanged and licensed MIT. Full exact-version notice is included at `public/licenses/fflate-0.8.2-LICENSE.txt`, from https://raw.githubusercontent.com/101arrowz/fflate/v0.8.2/LICENSE . Ordinary exported village files remain JSON.
