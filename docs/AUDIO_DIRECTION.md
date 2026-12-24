# Hearthwild sound direction

## Rules since December 24, 2026 (owner's ears)
1. The tune lives low: cello, viola, trombone, horn, bass and tenor recorder. Middle of the tune around D4, almost never above D5, nothing thin on top. Smoke on the Ridge is the measure.
2. Only real recordings, bent by three semitones at most. Never the same take twice running. Bow noise and breath stay in.
3. Players sit in one hall with their own seats. No synthetic notes in the score.
4. No running piano arpeggio under a sweet tune: that is what made pieces sound like a lullaby. Each piece has its own groove.
5. A fight is recorded blows, chosen by weapon and target (`src/game/fightSounds.ts`). Many at once merge into a scuffle, and all of it together stays about as loud as the music.
6. Measure every new piece with `tools/score/analyse.py` and `spectrum.py`, find clashes with `clash.py`, then let Boris listen. Measurement does not say whether it is good.

Tools: `python3 tools/score/pieces3.py OUT [names]` renders one piece per process in under 700 MB. `python3 tools/sfx/build.py` makes the fighting sounds. Sources and licences: THIRD_PARTY_ASSETS.md.

Everything below is older; where it differs, the rules above win.

21 December 2026 · first playable pass from 1b4cb7d

## The sound of a place
A scout finds something. A short rising three-note call sounds once, with a visible location and action. A historic moment adds a fourth, higher answer. A crowd of minor reports stays quiet behind it. An urgent double beat can cut through immediately. Opening history should never replay alarms. The location, urgency and action must remain understandable with the device muted.

The effect is an original Web Audio phrase called *Far bank*. The first three pitches are A4, D5 and E5. Historical milestones reach A5. The attack evokes struck wood, a second resonant partial joins at age 2 and a low A enters at age 4. These are stylized interface sounds, not claims of historical instrumentation. The instrument colors are provisional until heard against each recording. The UI calls GameAudio.playMoment(kind, age) once on admission, outside the render loop. The sound effects slider and mute control all four kinds. A suspended, hidden, locked or silent device drops the event.

## The tune you bring home

The default soundtrack in [hearthSong.ts](../src/game/hearthSong.ts) is an original arrangement. Fourteen original traditions assign each people a pentatonic pitch collection, pulse, register, preferred lead voice and timing of off-beats. Skoldar sailors favor a low bowed melody over a slow rowing pulse. Quillan terrace builders favor a higher, spacious reed call. A generated people without a known identifier gets a stable choice by name. The world seed and people together choose the register, pulse and intervals of a six-note call. Two neighboring campaigns can share a title or some musical features. A fixed seed and people reproduce the same tune after reloading. Playback returns to the beginning rather than storing a playback position in the village.

The soloist sings a short call with space for an answer. Three slightly detuned string voices per bow sample swell through the moving harmony. Reed, lyre, bowed strings and drum occupy separate spots in the stereo field. Longer rests leave room for birds and village work. Growing villages add a drum and answer figures. The weather quiets the group in winter. Trade sustained for five seconds requests a fuller arrangement at the next verse boundary. A real attack immediately interrupts with a faster drum pattern. Skip advances the arrangement. Music pause, mute, hidden tabs and the volume sliders use the existing controls. A planning pause leaves music on.

The mixer builds four mono PCM instruments locally in short batches after activation. The total cached sample payload is 1,216,000 bytes. The score uses up to fourteen scheduled voices and looks ahead 0.95 audio seconds to absorb ordinary draw stalls. After a longer stall, missed notes are discarded. Initial synthesis, Web Audio nodes and browser overhead have costs beyond PCM storage. The design requires no downloads, Spotify, additional packages, media redistribution or village migrations. This is a synthesized instrumental sketch, with final timbre and listening fatigue still subject to human evaluation.

The older streamed [recordings](../src/game/music.ts) remain archived and credited. The retired experimental oscillator preference no longer adds a second score. The old woodcutting effects remain archived. No axe files are loaded and no chopping sound is played. Nearby gatherings influence the next verse of the campaign tune. They do not play independently. See [asset inventory](THIRD_PARTY_LICENSES.md) for provenance.

The notice sounds enter the existing sfx gain node through proceduralAudio.ts. They are short effect recipes, independent of the campaign score. The duck follower briefly lowers background music on prominent events. The gate limits repeated ordinary, discovery, major and urgent events to one per 9, 4, 5 and 3 audio seconds respectively. Higher priority can break through. No simulation time or game RNG is consumed.

## One conductor

A live engine owns one audio context and [one campaign player](../src/game/hearthSong.ts). The old gathering player could schedule three songs while the campaign theme continued. Its meter, key and progression were independent. Removing that call and the alternate oscillator scheduler also removes their delay line and unused layer filters. The [effects mixer](../src/game/proceduralAudio.ts) now exposes just ambience and effects. A nearby evening gathering can invite a fuller verse at the next musical boundary. Combat still takes precedence. The title screen and new world generation hold audio until the village is ready. Changing worlds, skipping or muting disconnects scheduled notes immediately. A remounted canvas retires the previous audio context.

## Silence is a player command

The upper speaker and M both mute the entire output. O and the Sound effects menu row change effects only and never override master mute. Music, nature and effects keep independent sliders. The final gain cuts to zero immediately on mute, hidden tab or lost window focus. Changes propagate through storage events between tabs on the same origin. Each port has its own preferences. A background tab remains silent even when a visible tab unmutes.

Placement, construction work and completion are silent. The build picker, hammer, automatic building milestones and completion banner make no sound. Unrelated clicks, delivery events and discoveries retain their own cues.

The mixer no longer plays surf or running water loops. A sampled wet tile did not establish that waves or a current existed. Modulation now precedes the final level of each environmental bed so a silent layer cannot pulse.

## Verify in the release
1. Start with a fresh browser profile, allow playback with a gesture and issue a scout order. Verify the call coincides with a new witnessed discovery. Reopen history and verify silence.
2. Toggle the effects switch, music pause and master mute separately. Play a discovery and alarm during each state. The first and last controls silence both. Music pause alone allows effects. Hide and resume without stale alarms.
3. Compare a village before trade, a real caravan, winter and visible combat. Skip to another arrangement and listen for the motif returning. Listen on laptop speakers and headphones at 1× and 8×. Check attack clarity, clipping, fatigue and whether the reports are identifiable without reading text.
4. Watch a tree being felled at normal speed and 8×. Verify silence for each chop, then pan from a shoreline to a dry hillside. Listen for any spurious wave sound or work impacts. Mute with another game tab open and verify that switching tabs cannot produce stale audio.

Regression command from the game root with Node 22

    node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{moment-audio,music,audio-routing,audio-mix,audio-sfx-bus,audio-state,gathering-music,ui-fixes-playtest}.test.mjs

The original audio-mix and audio-sfx-bus suites reproduced four failures in an isolated archive of 1b4cb7d (15/19). Their old expectations predated the two-voice axe limit, real OGG files, decoded sample playback and GatheringPlayer's AudioContext type. Updated coverage checks the two-voice limit, exact local fetch and OGG headers, license file, decoded routing and output creation. Pure recipe tests remain seeded. The new cases check notice gating, bus isolation, the trade signal, the piano interlude and combat priority.

## Next recording session
Write an original acoustic variation that can be recognized at the campfire and again at a coronation. Record separate breath, plucked string, bowed response and low percussion stems with documented rights. Match key, tempo and loudness by ear before switching between arrangements at phrase boundaries. Use the existing community song identity for local variants and distance. Let an imported instrument enter through teaching, craft and trade. Do not infer culture from latitude alone. Prototype one pair of settlements before commissioning a large library.

## Research applied
- [Winifred Phillips on themes and variation, GDC](https://gdcvault.com/play/1026747/From-Assassin-s-Creed-to) informed the recurring rising figure and its longer answer.
- [Audiokinetic, Wwise fundamentals, triggers](https://www.audiokinetic.com/download/documents/Wwise_Fundamental_Approach_en.pdf#page=43) informed the separation between event phrases and the continuous score. The game uses its own Web Audio graph.
- [Xbox Accessibility Guideline 103](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103) informed paired visual and audible signals.
- [MDN, BaseAudioContext.currentTime](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/currentTime) supports scheduling the phrase on the audio clock.

### December 21, 2026 — recorded campaign soundtrack
The local play client streams one of seven existing Kevin MacLeod recordings, with world/culture-seeded rotation, shared master mute and track skipping. No concurrent synthesized score. Audio probes already position work/animal/footstep emitters; unpleasant axe/hammer effects remain suppressed. Direct retrieval of additional licensed recordings timed out in this environment. Verified candidates for future import (CC BY 4.0): [Eastern Thought](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100682), [Desert City](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100564), [Ritual](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100466). OpenGameArt access was blocked. No unverified mirrors used.
