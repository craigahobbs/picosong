# CLAUDE.md

Notes for coding agents working in this repository.

## javascript-build

This is a [javascript-build](https://github.com/craigahobbs/javascript-build#readme) package. Read the javascript-build
skill before running tests, lint, coverage, or changing the Makefile:
[`../javascript-build/SKILL.md`](../javascript-build/SKILL.md) if that file exists, otherwise
[the raw source](https://raw.githubusercontent.com/craigahobbs/javascript-build/main/SKILL.md).

Local Makefile overrides:

- `GHPAGES_SRC` - `build/app/`
- `USE_JSDOM` - jsdom is a development dependency
- `commit` also depends on `app`
- `ESLINT_ARGS` - `static/` and `tools/` are linted, too
- `C8_ARGS` - `static/` is covered, too

Package-specific targets:

- `make app` - assemble the deployable static application into `build/app/` (used by gh-pages) - with the
  song-writing skill's file, `SKILL.md`, and the styles' data, `styles.json`, at its root
- `make run` - `make app`, then `python3 -m http.server --directory build/app` (for the user, not for a coding agent -
  it starts a server that never returns)

## What picosong and Plunk are

picosong is a song playback library, as PicoVox is a speech library: a song model - written as a songwriter thinks
of it - its validation, and its synthesizer, which renders a song to audio with Web Audio and streams it as it renders
(`lib/` - its API is `lib/index.js`: `play`, `stream`, `render`, `toWav`, and the classes that a player is built of).
It has the song-writing skill, too - what an AI model needs to know to write its songs (`SKILL.md`, and `skill()` - see
"The song-writing skill").

The Plunk application (`static/app/`) is built on it: a jukebox that writes its own songs - a player of albums and songs, a
way to have an AI model write songs and albums (a prompt to copy into a chat with a model, and the model's reply to
paste back - see "Writing songs"), and a way to try out music genres. It was first built as a BareScript application,
MusicJukebox, and rebuilt in JavaScript so that a song plays as the browser's audio (see "Playback").

There is no bundler and no framework - the browser loads the ES modules as they are. The application imports the
library by its package name (`picosong/lib/<module>.js` - `package.json`'s `exports` makes the package import itself),
and the library and the application import their dependencies by package name: `bare-script` (its `lib/include.js` has
the Schema Markdown, Markdown, and URL functions - the models, their validation, their documentation, and the URL
parameters) and, for the application only, `picovox` (speech synthesis - reading aloud). The library has no runtime
dependency but `bare-script`.

`make app` lays out `build/app/` as it's published: `static/`'s files (so the application is `app/`), the dependencies
(`bare-script/`, `picovox/`), the library as a package (`picosong/` - `lib/`, `package.json`, `README.md`, `LICENSE`, `SKILL.md`, and `styles.json`,
which the application fetches), the skill's file and the styles' data at the root (`SKILL.md`, `styles.json` - where
they're published), and the API documentation (`doc/`). It rewrites the package imports as relative imports (any `from '<package>` in a file of
`app/`, `lib/`, or `*/lib/` - so text that isn't an import mustn't look like one: see `siteFiles`, and the test that
checks the application's and the library's files).
The library is moving to a repository of its own, `picosong` (this one, renamed), and the application to a new
`plunk` repository that depends on it and is published where the application is now
(https://craigahobbs.github.io/plunk/). Until the split, they're both here: the library's files (`lib/`, `test/lib/`,
`measure/`, `SKILL.md`, `styles.json`, `tools/songmd.js`, `tools/skill.js`, the Makefile) are licensed as picosong's,
and the application's (`static/`, `test/app/`) as Plunk's.
`static/lib/app.js` is a shim - the application was published at `lib/app.js`, and an album's website that was
downloaded then imports it from there. The package (version 1.0.0) isn't published to npm yet - it's private
until the application has moved out (its `picovox` dependency is the application's).

## Code architecture

The library, `lib/`:

- `lib/index.js` - the library's API: `play`, `stream`, `render`, `load`, `toWav`, `instruments`, `drums`, and the
  models' validation, with their arguments checked (a `TypeError` that says what's wrong)
- `lib/music.js` - the instruments, the drums, the pitches, the chord qualities, and the levels - the song model's
  enumerations
- `lib/model.js` - the song and album models (`songTypes`, Schema Markdown) and their validation (`validateSong`,
  `validateAlbum`, `validateArtwork`), and a model's JSON text in the model's order (`typeJSON`)
- `lib/songMarkdownParser.js` - the Song Markdown parser (`parseSongMarkdown`): Song Markdown text to a song or an
  album, validated - each error has its line (a text that's known to be valid isn't validated, `{'validate': false}` -
  the model's validation is Schema Markdown's, which BareScript's interpreter runs, and takes most of a second for an
  album) - and the Song Markdown of a model's reply (`findSongMarkdown`)
- `lib/songMarkdownString.js` - a song's or an album's Song Markdown text (`songMarkdownString`,
  `albumMarkdownString`) - it reads back as the same model, and it's written to be read: prose is wrapped at 100
  characters (where its lines read back the same), a part's steps are in columns, and a long chord chart is a lead
  sheet's, four bars to a line
- `lib/playability.js` - whether a player could play a song's parts as they're written (`songPlayability`): each
  section's part of each instrument voice is within its instrument's range, has no more notes at a step than its player
  plays, and rests as often as its player breathes. A song that a player couldn't play is still valid - what it finds
  is said when the song is loaded, to revise, not an error.
- `lib/steps.js` - a song's steps: how its parts, its chords, its form, and its expression are played (`songSteps`),
  and its stereo mix - each voice's place (`songPans`)
- `lib/synth.js` - the synthesizer: the instruments' and the drums' Web Audio graphs (`Synth`), for any audio context
  and into any node. It's a port of MarkdownUp's `windowPlayNote` and `windowPlaySound` - keep the two the same, but for
  what's Plunk's own: the instruments whose notes are an instrument module's samples (an instrument's `source` setting -
  see `lib/instruments/`: all but the synthesizers, the clavinet, and the like, whose notes
  are oscillators'), the organ's rotary speaker (`Synth.rotary`, `synthRotaries`), the drum kit's sounds
  (`synthKitSounds` - the drum kit is an instrument module, too), the stereo mix (a note's or a drum sound's pan - its
  panner), the room's reverb (a convolver of a generated impulse response, `reverbImpulse` - one channel's, its width made of it: see `reverbWidth`), the soft clipper after
  the limiter, and a player's variation (an instrument's `player` - the harmonica's, the saxophone's, the flute's, and the
  violin's: each of its notes a little early or
  late, louder or softer, and scooping into its pitch more or less - a note's samples are synthesized once, and played
  for each of its notes, so their variation is the synthesizer's). The synthesizer's table has the sixty-some instruments that a song's voices play - how each is played
  (its envelope, its gain, its vibrato, its width), and its source's name (`synthSources`).
- An instrument is defined once, in three parts, each by its name: what a songwriter knows of it - its group, its range,
  what it's for, how its player plays it (`played` - the skill's "How the instruments are played"), and its player's
  limits (the most `notes` at a step, and how often its player takes a `breath`, in seconds - the skill's instruments'
  table, and the playability check's) (`lib/music.js`, the song model's); how it's played - its envelope, its gain, its vibrato, its place
  (the synthesizer's table); and what it sounds like (`lib/instruments/<name>.js`, or the table's oscillators). That's
  settled - don't add a fourth place, or a part to another's: a brighter guitar is an instrument's module, not an option
  of a note.
- `lib/instruments/` - the instruments: what synthesizes a note's samples. There's one interface (`Instrument`, in
  `lib/instruments/index.js`): `samples(note, dynamic, sampleRate, {seconds})`, whether its notes are `held`, how a
  note's volume chooses its `dynamic` (its tone - its loudness is its envelope's), and its `settings` and its `data`. A
  song's instrument that isn't oscillators has a module of its name that exports it (`lib/instruments/mandolin.js`
  exports `mandolin`), however its notes are made - from data, by one of the shared builders (`pluckedInstrument`,
  `heldInstrument`, `struckInstrument`, `drumKit`); from another instrument - its data with settings of its own (the
  mandolin, the ukulele, and the acoustic guitar are the guitar's strings; the muted and the steel guitars the electric
  guitar's; the slap bass the bass's; the honky-tonk piano the piano's), or its notes (the accordion is the harmonica's
  reeds; the string and the brass sections are their instruments' notes); or in code (the organ, the electric piano, and
  the choir, which computes its data). Only the overdriven and the distortion guitars have another's module - the
  electric guitar's, through their amplifiers. The synthesizer knows only the interface, and a note has no options but
  its seconds.
- The modules' names are the song's instruments' - `bass` is the electric bass and `uprightBass` the double bass, as a
  song names them (`test/lib/testSynth.js` checks that the three parts' names agree). A data's own facts are its data's
  (its lowest note - `low`), an instrument's are its settings (a plucked instrument's `tilt`, `decay`, and `detune`),
  and the library's are its code (the knock's band offsets, `knockOffsets` - they're the synthesizer's noise's, measured
  once).
- An instrument's module is written by hand - what it is, and its settings - but for its data: a function between the
  markers `// <generated xData>` and `// </generated xData>`, which its pipeline splices in (`measure/splice.mjs`).
  Don't edit between the markers; change the pipeline, and run it - every instrument's pipeline writes its data again
  byte for byte (`measure/README.md` names each one's script), so a module that changes when its pipeline is run changed
  on purpose. A new instrument is a module, a line of `instrumentModules` (`lib/instruments/index.js`), and a `source`
  in the synthesizer's table.
- An instrument is loaded when it's needed (`instrumentsLoad`, `instrumentGet`) - a module is tens of kilobytes (its
  measurements), a song plays a few instruments, and all of them are two megabytes. A module is imported (a dynamic
  `import`) when its instrument is first loaded - nothing but another instrument imports one statically, or the page
  would wait for it. A note of an instrument that isn't loaded can't be synthesized (it throws): a rendering loads its
  song's instruments before it schedules them (`renderLoad`, `synthLoad`), the sound check loads its instrument at the
  click, and the application loads all of them in the background once its page is shown (`Plunk.loading`), so that a
  song starts at once. The tests' mock audio loads them all (`test/lib/audioMock.js`); the loading's own tests are in
  files of their own (`testInstrumentsLoad.js`, `testLoad.js` - a test file is its own process).
- An instrument's notes are seeded - the same samples each time - so a change that isn't meant to change the sound is
  checked exactly: hash every instrument's notes before and after, and none may differ. The synthesis loops compute
  four sinusoids or noise bands at a time (their recurrences are independent), adding them to each sample in their
  order, rounded between adds as a Float32Array rounds (`Math.fround`), and a band's noise generator jumps ahead to its
  place in the one sequence (`knockJump`) - so the samples are the same as one at a time. The synthesizer keeps its
  notes' buffers up to 32 MB, forgetting the least recently played (`Synth.bufferKeep`).
- `lib/instruments/plucked.js` - the plucked (and struck) strings (`pluckedInstrument`): a note is synthesized from
  measurements of a real instrument's - each partial's level, its two fades, and its inharmonicity, and the knock (a
  piano's hammer's, a guitar's pluck's), at pp, mf, and ff (`noteDynamic`, in `lib/instruments/util.js` - a note's
  volume chooses its dynamic, its tone; its loudness is its envelope's). An instrument's `tilt` brightens its notes - the acoustic
  (steel-string) guitar is the measured guitar, brighter - and its `decay` makes them fade faster: the mandolin is the
  measured guitar, brighter, fading faster (a shorter string's), and its pairs of strings detuned (a note's two sounds,
  `detune`); the ukulele is the measured guitar, a little brighter, fading faster. The mandolin, the ukulele, the
  acoustic guitar, and the honky-tonk piano have a softer attack (the measured partials start together, and a bright
  note's first milliseconds would click). The synthesizer keeps a note's buffer for each dynamic (`Synth.noteBuffer`),
  as much of it as is played.
- An instrument that's recorded every few notes (or at one dynamic) keeps its model, not its every note's measurements:
  the electric bass (`bass`), the harp, and the harpsichord are their recorded notes, and each note's measurements are computed
  when the instrument is loaded (`pluckedData` - a note between two recorded notes is between them;
  `measure/pluckedModel.mjs` writes the model, and leaves out what changes no note). Their modules are half the size,
  and their notes are the same. The held instruments that are recorded every few notes (the harmonica, the whistle, the pan
  flute, the muted trumpet, and the pipe organ) aren't kept so - their recorded notes, written precisely enough to give the same
  notes, are bigger than their notes' rounded measurements.
- `lib/instruments/hits.js` - the hits: the drum kit (`drumKit`) and the struck instruments (`struckInstrument` - the
  mallets), which `hitComponentsSamples` synthesizes both. A drum's hits are their tones (each a sinusoid with two
  fades) and their noise (each third-octave band's, with its rise and its two fades), at soft, medium, and hard
  (`hitDynamic` - the nearest to a hit's volume, as a sampled drum kit's layers are; its loudness is its gain's). A hit
  is two seconds at most (the synthesizer's tail is it and the reverb's), and a closed hi-hat chokes the open hi-hat's
  ring. A drum sound's gain matches the old synthesized sound's loudness, so the songs' drum mixes are as they were.
- The struck instruments - the mallets - are measured as the drums' hits are, from recordings every few notes: a note is its nearest recorded note's
  hit, its tones transposed (each is a ratio to its note's frequency) and its noise bands moved with it, at the nearest
  of the dynamics it was recorded at. A hit's noise (a drum's, too) is what's left of its recording when its tones are
  subtracted - measured otherwise, a ringing tone leaks into the noise bands, and the hit hisses for as long as it
  rings - and a tone too near a louder one to be measured apart from it is the louder one's. A note rings until it fades (eight seconds at most) - its release is the
  instrument's, longer than the old synthesized one's, as a bar rings on after the mallet leaves it.
- `lib/instruments/held.js` - the held instruments (`heldInstrument`) - the cello, the violin, the string section, the harmonica, the accordion, the saxophone, the
  flute, the whistle, the pan flute, the clarinet, the oboe, the bassoon, the trumpet, the muted trumpet, the trombone, the French horn, the tuba, the brass
  section, the choir, and the pipe organ
  - are held for as long as they're played: each harmonic's level (its body's resonances), its attack, and its fluctuation, and the bow's noise in
  third-octave bands (louder at the attack), at pp, mf, and ff. The strings' recordings have no vibrato and swell
  slowly, so their vibrato is their own (the violin's a fiddler's - moderate, a little late, and drifting: its depth and
  its rate wander through a note, as a hand's do - the vibrato's `drift`, which the violin, the saxophone (less - more
  warbled its slow songs' long notes), the flute, and the harmonica have) (the harmonics' levels move with it each its own way - its "resonance" - as a
  body's resonances move them), and their attack is shorter than their recordings'. The harmonica's vibrato is measured
  (its "pulse" - the throat's: louder and brighter together, with little change of pitch), and it's a player's: late, on
  a held note, swelling slowly, and drifting. A harmonica's note starts flat and rises to its pitch in about a tenth of a
  second, as a reed's does as it's first blown (the vibrato's `scoop` - measured: more at a lower note, and at a harder
  breath, and varied from note to note). The saxophone's and the violin's notes start flat, too - measured from their
  recordings' onsets with a short window (23 ms - a longer one smears them), and set so that a synthesized note measures
  as its recording does: the saxophone's when it's blown hard, the violin's at any bow. The flute's note starts in
  tune, and sags a little flat as its player's breath settles (most at 40 to 80 ms) - its scoop's `rise`. A note's scoop is the same each
  time it's played - a note's buffer is
  shared by its notes of any length, so it can't depend on the note's length. The accordion is a section of the harmonica's reeds -
  three to a note, musette-tuned (one in tune, one sharp, one flat), so they beat; no accordion's recording is free.
  The choir is a section - four
  singers of each note (`section`), each detuned, starting a little late, with its own vibrato and its own color - whose
  harmonics are summed, with one breath's noise. The string section is a section, too - four players of each note: the
  cellos' below G3, the violas' below G4, and the violins' from G4 - seated as an orchestra's (its measured `width` is
  negative: its high notes on the left). A held note's buffer is a quarter longer than the note (`bufferHeldAhead`) - not twice, as a struck
  note's is.
- `lib/instruments/cello.js`, `lib/instruments/strings.js`, `lib/instruments/violin.js` - the cello's, the viola's, and the violin's measurements
  (generated - the University of Iowa's recordings of a cello, a viola, and a violin, bowed without vibrato, measured on the string of the first position; only
  the measurements are here). The cello's A3 to D#4 are its D string's, as a lyrical line is played (its A string's
  first position there was a buzzy, louder register), each of its harmonics' levels is within 8 dB of its neighbors' at
  its frequency (a take that isn't - D4's ff was 25 dB duller - is the take's, not the cello's), and a note's
  fundamental from E4 is within 4 dB of its strongest harmonic (C#5 to D#5 were hollow and nasal) -
  `measure/cello/cdata.mjs`.
- `lib/instruments/saxophone.js` - the saxophone's measurements (generated - the University of Iowa's recordings of an alto
  saxophone without vibrato, at pp, mf, and ff, measured as the strings' are; only the measurements are here). Its
  vibrato is a player's jaw's - its recordings have none.
- `lib/instruments/flute.js` - the flute's measurements (generated - the University of Iowa's recordings of a flute without
  vibrato, measured as the saxophone's are). Its vibrato is its player's breath's.
- `lib/instruments/trumpet.js`, `lib/instruments/trombone.js` - the trumpet's and the trombone's measurements (generated - the
  University of Iowa's recordings of a B-flat trumpet without vibrato and of a tenor trombone, measured as the
  saxophone's are). The brass section is three players to a note (a section, as the strings' is): its trombones' below
  Bb3, and its trumpets' from Bb3.
- `lib/instruments/mutedTrumpet.js` - the muted trumpet's measurements (generated - VSCO 2 Community Edition's trumpet with a
  Harmon mute, which is CC0: its notes from Bb3 to A5, soft and loud, as pp and ff - its mf is between them - measured
  as the harmonica's are; a note beyond them is the nearest's)
- `lib/instruments/clarinet.js`, `lib/instruments/oboe.js`, `lib/instruments/bassoon.js`, `lib/instruments/frenchHorn.js`, `lib/instruments/tuba.js` - the
  clarinet's, the oboe's, the bassoon's, the French horn's, and the tuba's measurements (generated - the University of
  Iowa's recordings, measured as the saxophone's are). The winds' and the brass's measurements are generated by one
  pipeline - an instrument's Iowa runs of notes, found in order or by pitch, and measured. A note that Iowa didn't
  record at a dynamic (the French horn's pp and mf in its middle octave) is the note at another dynamic, its
  harmonics' levels adjusted by the two dynamics' difference.
- `lib/instruments/harmonica.js` - the harmonica's measurements (generated - the Versilian Community Sample Library's recordings
  of Hohner Special 20 diatonic harmonicas in C and F, which are CC0: their blow notes, soft, normal, and accented, as
  pp, mf, and ff, interpolated by pitch between the recorded notes; only the measurements are here). Its notes below
  the Special 20s' lowest (C4 - F4 at ff) are that note changed as the library's Hohner Super 64 (a chromatic
  harmonica, recorded from C3) changes from it to the note, so that the two join. The accordion's low notes are them,
  too.
- `lib/instruments/whistle.js` - the whistle's measurements (generated - the Versilian Community Sample Library's baroque
  soprano recorder, which is CC0 - a fipple flute, as a tin whistle is: its notes from C5 to C7, at one dynamic, as mf,
  measured as the harmonica's are; a note below C5 is C5's). Its pp and ff are its mf with each harmonic's level, and
  its noise, moved by the measured flute's difference between the dynamics.
- `lib/instruments/panFlute.js` - the pan flute's measurements (generated - timohanes' pan pipe on Freesound, which is CC0:
  a diatonic pan pipe's long tones, G4 to C6, at one dynamic, as mf - their MP3 previews, `measure/panFlute/fetch.sh` -
  measured as the whistle's are, by `measure/panFlute/pdata.mjs`; a note below G4 is G4's, and above C6 is C6's). A pan
  pipe is stopped, so its odd harmonics are its strongest. Its pp and ff are moved by the measured flute's difference
  between the dynamics, as the whistle's are. Its recordings have vibrato - its player's breath's: 4.45 Hz, 8 cents, its
  fundamental 1.4 dB and its odd harmonics 3.8 dB louder at its crest (measured - `measure/panFlute/vib.mjs`), and
  its measurements are its notes' averages through it, so its vibrato is the module's, which drifts, as a player's does.
- `lib/instruments/pipeOrgan.js` - the pipe organ's measurements (generated - the Versilian Community Sample Library's pipe
  organ, sampled by Simon Dalzell of Ivy Audio, which is CC0: its third manual's quiet registration, a stopped flute, as
  pp, and its loud, a principal chorus with a 16' from middle C, as mf and ff - every minor third from C2 to C7). Its
  takes are named an octave below their 8' pitch, so a take is measured at its name's pitch: a note's harmonics are of
  half its frequency (the held instrument's `ratio`), its 8' pipes' tones the even ones and its 16' pipes' the odd. Its
  harmonics' waver is at most a decibel - the loud registration's ranks beat together slowly, which the synthesizer's
  fast waver would smear. The pedal takes aren't used.
- `lib/instruments/choir.js` - the choir's data, which isn't measured but computed - no recording is free enough (the free
  choirs' licenses ask for credit): a voice's source (its harmonics' slope, brighter as it's louder) through the
  formants of a voice singing "ah" (the published values - a bass's, a tenor's, an alto's, and a soprano's, between them
  by pitch), and its breath's noise through the same formants. Keep it free of any recording.
- `lib/instruments/drums.js` - the drum kit's measurements (generated - Karoryfer Samples' Big Rusty Drums, which is CC0: each
  hit's close and overhead microphones mixed, and measured), and the shaker's, the tambourine's, the triangle's, the
  clap's, the cowbell's, the claves', the woodblock's, the congas', the bongos', and the guiro's (the Versilian Community
  Sample Library's, which is CC0, too), and the timbale's (Sassaby's LP Matador timbales, on Freesound, CC0 - its MP3
  previews, so nothing above 15 kHz is measured; the high drum, and its rimshot as the hard hit); only the measurements
  are here. A guiro's scrape needs nothing of its own: its ridges' clicks are a tone of its hit (about 300 Hz), and its
  synthesized grain measures as its recording's. Only the 808 kick is synthesized - an oscillator's sweep (the drum
  sounds' tones are oscillators only).
- `lib/instruments/marimba.js`, `lib/instruments/xylophone.js`, `lib/instruments/vibraphone.js`, `lib/instruments/glockenspiel.js`, `lib/instruments/bell.js`,
  `lib/instruments/kalimba.js`, `lib/instruments/timpani.js`, `lib/instruments/musicBox.js`, `lib/instruments/celesta.js` - the mallets' measurements, a module for each, so
  that a song loads only its own (generated - `measure/mallets/mlib.mjs` writes them all: the Versilian Community Sample
  Library's marimba, xylophone, vibraphone, glockenspiel, tubular bells, Tanzanian kalimba, and timpani, which are CC0,
  a music box's single notes, D5 to G7, on Freesound, CC0 too, at one dynamic - its MP3 previews - and a celesta's, one
  octave, A4 to G#5, on Freesound, CC0, at one dynamic - its MP3 previews, too: `measure/mallets/celesta/fetch.sh`). Most of the
  recordings are named an octave below their sound; a tubular bell's note is its strike note, an octave below its
  partial; a kalimba's and a music box's tones are its tine's or its tooth's own (the others ring in sympathy); and a
  timpano's note is its principal tone (the five drums are tuned between notes - each is retuned). The celesta's takes
  were cut from a run of notes, so the notes before them ring on in them - only its bar's tones are kept (its
  fundamental, and those from nearly its octave up); its C5 and G5, cut after their hits, and its D5, whose fundamental
  falls 4 dB in its first 40 ms, are left out; its takes' taps (their noise, and their click - the strike's high
  harmonics, gone in milliseconds) are lowered to 30 dB below their tones, as its quietest takes' are, because its loud
  taps sounded like static (`TAP_MAX`, in `mlib.mjs`); and it was tuned sharp, so its notes are tuned to equal
  temperament (its spec's `tune`) - the other mallets keep their recordings' tuning.
- `lib/instruments/steelDrum.js` - the steel drum's data, which isn't measured but computed (generated -
  `measure/steelDrum/pdata.mjs`; no steel pan's recording is free), in the mallets' form (a struck
  instrument): a lead pan's note area's modes, tuned to the note, its octave, and its twelfth (the
  lower notes) or its double octave (the higher) - the octave nearly as loud as the note, and fading faster, and a
  harder strike brighter - a little of its neighbors' ringing, and the stick's rubber tip's thump.
- `lib/instruments/piano.js`, `lib/instruments/guitar.js`, `lib/instruments/uprightBass.js` - the piano's, the guitar's, and the double bass's
  measurements (generated - the University of Iowa's recordings of a Steinway model B, of a guitar, and of a double bass
  plucked, measured; only the measurements are here). A guitar's or a bass's note is measured on the string that it's
  played on in the first position, and tuned to equal temperament. The guitar's ff recordings of C3, G3, A#3, and D#4
  are misread (far quieter than their mf - G3's strongest partial was its seventeenth, a ting, and its knock was made as
  loud as the note), so their ff partials are their mf partials, brightened as the ff notes near them are
  (`measure/guitar/glib.mjs`). A measured note starts at its loudest, so a note's
  envelope is silent before its first event (a source may start a sample before its start time's - it would click).
- `lib/instruments/pizzicato.js` - the pizzicato strings' measurements (generated - the University of Iowa's recordings of a
  cello, a viola, and a violin plucked, measured as the double bass's are: the cello's below G3, the viola's below G4,
  and the violin's from G4, as the string section's). A pizzicato note is short, so a run's notes are found by their
  onsets, aligned in order to the run's notes by pitch, and a misread note (cut short by a false onset, or far quieter
  than its neighbors) is left out - a note that's missing is between the notes around it. Its knocks are the cello's.
- `lib/instruments/sitar.js` - the sitar's measurements (generated - a Freesound recording, CC0, of a sitar's main string, Ma,
  open - F3 - with some of its sympathetic strings ringing; its MP3 preview, measured as the banjo's notes are). A
  sitar's melody is played on its main string, over its jawari, so its data is one note, and each of its notes is it,
  transposed (its partials are by number). Its pp and ff are moved by the measured electric guitar's difference between
  the dynamics, as the banjo's are, and its knocks are the banjo's.
- `lib/instruments/banjo.js` - the banjo's measurements (generated - itsclipping's guitar banjo, which is CC0: an SX six-string
  banjo - a banjo's head and body, with a guitar's neck - each note from D#2 to B4, at one dynamic, as mf; its pp and ff
  are its mf with each partial moved by the measured electric guitar's difference between the dynamics; the notes above
  B4 are B4's). It's darker than the old synthesized banjo - a real banjo's tone is in its midrange. Its knock is
  16 dB below what's measured (the recording's attack is its head's thump as much as its pick's - as noise, it was
  louder than the note, a door knocked on), and its damped notes (B3 to G4 fade four times as fast as the notes
  around them) fade as its typical note does (`measure/banjo/blib.mjs`).
- `lib/instruments/harpsichord.js` - the harpsichord's measurements (generated - the Versilian Community Sample Library's
  harpsichord, which is CC0: each note from F1 to F6, one register; its files are named an octave low). A harpsichord's
  pluck is the same however its key is pressed, so its pp and ff are its mf. It's darker than the old synthesized one.
- `lib/instruments/harp.js` - the harp's measurements (generated - the Versilian Community Sample Library's concert harp, which
  is CC0: about every third note from E1 to F7, at mf and f, as mf and ff; a note between them is between them; its pp
  is its mf with each partial moved by the measured electric guitar's difference between the dynamics, as the banjo's).
- `lib/instruments/bass.js` - the electric bass's model (generated - Karoryfer Samples' Growlybass, which is CC0:
  a Squier Jazz bass played with the fingers, recorded direct, every minor third from C#1 to D#4 - its pp, p, and ff
  takes as pp, mf, and ff; a note between them is between them; only the measurements are here). Its treble is rolled
  off (its `tilt`) - the recordings are of both pickups, with the tone knob open. The slap bass (`lib/instruments/slapBass.js`) is the electric bass
  with its tone open and brighter still (its `tilt`), fading faster (its `decay`) - no free slapped bass is recorded.
- `lib/instruments/electricGuitar.js` - the electric guitar's measurements (generated - Karoryfer Samples' Black And Green
  Guitars, which is CC0: its Gretsch Anniversary, a hollow-body electric guitar played clean, each note from E2 to D6 -
  its p, mf, and f takes as pp, mf, and ff; only the measurements are here). Its pick's knock is 20 dB below what's
  measured (as loud as the note at ff - as noise, each note clapped - `measure/eguitar/glib2.mjs`). The muted guitar (`lib/instruments/mutedGuitar.js`) is the electric guitar
  palm-muted: its partials fade fifteen times as fast (its `decay`), and it's darker (its `tilt`). The overdriven and
  the distortion guitars are the electric guitar through an amplifier (`Synth.amp`, `synthAmps` - fitted to recordings
  of a real distorted guitar's notes): its notes are distorted together, as a chord is by a real amplifier. The steel
  guitar is the electric guitar under a bar (no free steel guitar is recorded): its partials fade half as fast, and its
  note starts a little flat and slides up to its pitch (its vibrato's `slide`), and wavers with the bar's vibrato. Its
  pick's attack is the guitar's, and it's darker (its `tilt`) - a steel guitar's tone is round, and with a slow attack, a
  slide, and a vibrato, a bright held note sounds like a horn.
- `lib/instruments/electricPiano.js` - the electric piano, a Rhodes's notes, computed (no recording): its tine (its fundamental,
  which rings for seconds in the bass and a second or two in the treble, and its second mode, the attack's bell) swinging
  past its pickup, whose magnetic field isn't even - so a harder strike is brighter, and barks (its swing's harmonics) -
  through its amplifier's speaker. A note's samples are as loud at any dynamic, as a measured note's are.
- `lib/instruments/organ.js` - the organ, a tonewheel organ's notes, computed (no recording): its drawbars' tonewheels (tuned by
  their gears, so a harmonic drawbar is a tempered interval), at the drawbars' registration (888800000), and the key
  click (each drawbar's contact closing, and bouncing, at its own time). Its rotary speaker (a Leslie, turning slowly)
  is the synthesizer's (`Synth.rotary`) - all of the organ's notes share its rotors, as a real one's do.
- `lib/render.js` - a song rendered to audio with an `OfflineAudioContext`: all at once (`renderSong`), or as a stream
  of blocks (`renderStream`)
- `lib/renderTap.js` - the render tap: an audio worklet, the synthesizer's destination in a rendering, that posts the
  rendered samples a block (about a quarter of a second) at a time
- `lib/play.js` - a song's audio as it's rendered (`SongAudio`, `renderAudio`), and its playback in an audio context
  (`SongPlayback`)
- `lib/wav.js` - samples encoded as a WAV file
- `lib/skill.js` - the song-writing skill as text (`skill` - its full and its short versions, and a request's
  prompts), generated from the skill's file, `SKILL.md` (see "The song-writing skill")
- `lib/styles.js` - the styles' functions: the styles that a request names (`stylesNamed`), and a style's guide
  (`styleGuide`). The styles' data is `styles.json`, at the repository's root - its test validates it
  (`test/lib/testStyles.js`).

The application, `static/app/`:

- `static/app/app.js` - the application (`Plunk`): its state, its views, and its event handlers
- `static/app/output.js` - the audio output (`Output`): the audio context that all of the application's sound plays in
- `static/app/player.js` - the player (`Player`): the queue, the songs' audio, and the Media Session
- `static/app/library.js` - the albums (`Library`): the user's, in local storage (and an album's website's album,
  built in)
- `static/app/artwork.js` - a song's or an album's artwork as SVG elements, and as an image for the media controls
- `static/app/voice.js`, `static/app/voiceWorker.js` - reading aloud: PicoVox's speech, streamed from a web worker
- `static/app/site.js` - an album's website: its files, and the tarball of them
- `static/app/genres.js` - the style guides' functions (the guides are picosong's `styles.json`), and a song's genre's
  family (`Genres.family` - a genre is the song's own text, but it has its style's name, as the skill asks, or its
  family's: "Swing Jazz" is Swing's, a Jazz style), and an album's genres by family (`albumGenres` - its primary first).
  There's no genre field but the song's - an album's genres are its songs'.
- `static/app/reply.js` - a model's reply of JSON: its JSON object (`replyParse`), and the error of one that isn't JSON
- `static/app/sounds.js` - the sound check: hear one instrument at a time
- `static/app/docs.js` - the documentation - the "Song format" tab: Song Markdown (`docsMarkdown` - its guide,
  `songMarkdownFormat` and `artworkMarkdownFormat`, which are the text of the song-writing skill's song file, too - the
  skill's file is written by hand, and the documentation's test checks that it has them, so a change to either is made
  to both), the instruments,
  and the models' generated reference, which the guide's words that are the models' types link to (the skill's guide is
  the same text, without the links). Its code blocks are Song Markdown, highlighted as Markdown (bare-script's
  highlighter, whose colors are the stylesheet's `--barescript-color-highlight-*`) - their fences have no language,
  as the skill's don't, and the view gives them one (`markdownCodeBlocks`). An original's Song Markdown is shown so,
  too.
- `static/app/elements.js` - the element model renderer (`renderElements`) - a view is a function that returns element
  models
- `static/app/params.js` - the URL parameters
- `static/app/views.js` - the library view (its tabs - "My Library", the user's albums, and "Plunk Originals"), the
  Plunk Originals' views, the album view (its "Close" is back to the library, as it was shown), the Now Playing view
  ("Playing" - the playing song, its controls, and its description, "Up next" - the queue, whose songs play now, move,
  and are removed - and "Recently played"; the player's bar isn't shown with it, and the bar's artwork and title link
  to it), and the player's elements. The library and the originals are lists of albums
  (`albumListElements`) under a toolbar of one line (on a phone, two): the library's "Play All", "Shuffle", and
  "Load", the layout - cards (the default), or details (each album's genres, its notes' first paragraph, and its songs,
  shown when they're opened, with their descriptions; the notes and the descriptions are read aloud) - the genre family
  (a select - the library's "Play All" plays the family's songs), and the order of the titles (A-Z or Z-A). They're the
  URL's (`layout`, `genre`, and `sort`), and a link from a list, and back to it, keeps them (`listParams`).
- `static/app/viewCreate.js` - the create view: a song or an album is described, its prompt is copied, and the model's
  reply is pasted and loaded

`static/` also has the page (`index.html`), the stylesheet (`app.css`), the data that's fetched (the Plunk Originals,
`data/originals/*.md` - the style guides are fetched from picosong's package, `picosong/styles.json`), and the shim
(`lib/app.js`).

Tests use `node --test`, and are the library's and the application's, as the code is:

- `test/lib/` - the library's tests, with `audioMock.js` (Web Audio contexts that record what's scheduled - an offline
  context, whose rendering waits for each resume, and `mockStreamWindow`, with a render tap that posts blocks) and
  `util.js` (the song, album, and artwork fixtures). They test the library alone - nothing of `test/lib/` imports the
  application, or the application's tests.
- `test/app/` - the application's tests, with `windowMock.js` (the media element, workers, object URLs, intervals,
  and the Media Session), `appMock.js` (a jsdom window with them all, a clipboard, and a running application), and
  `util.js` (the styles' data, a storage, the element model finders, and the library's fixtures). They use the
  library's mocks and fixtures, too.

The test files are covered too - a test helper that's never called fails the gate. The mock offline context has no
audio worklet, so a rendering in the application's tests is one block (the fallback).

## Conventions

- The unit tests must pass with 100% coverage - `make commit` fails otherwise.
- Every song is a song model, and every album an album model (`songTypes`). A song or an album from outside the
  application - a loaded file, a model's reply, an album's website's album - is validated before it's played. The
  user's stored albums aren't validated again when they're loaded, if the library stored them (`storageCheck`, in
  `static/app/library.js`) - validating a song takes tens of milliseconds, and a library has many. Add one to `checkVersion`
  when the models change what's valid. Albums that can't be stored (the browser's storage is full) are the library's
  until the page is closed, and a notice says so for as long as they can't be (`Library.storeError`).
- The Plunk Originals (`static/data/originals/`, listed in order by `originalsFiles` in `static/app/app.js`) are albums
  written by models with the skill - each a Song Markdown file, exactly as `albumMarkdownString` writes it (its test
  checks that each is listed, valid, and written so - regenerate a changed one with the writer, never by hand). They're
  fetched in parallel when the application starts, and parsed without being validated. A player could play each of their
  parts (`songPlayability` - tested), but for Jukebox Originals', which play as MusicJukebox played them. The library is the originals
  until the user has an album, and an original's artwork or title adds a copy of it to the user's albums (one of its
  title isn't added again) and opens it. "Jukebox Originals" is MusicJukebox's songs - its artwork is the Plunk logo
  (a note landing in a pool, its ripples spreading).
- `test/lib/testSteps.js` checks that the songs of "Jukebox Originals" play, step for step, as MusicJukebox played them
  (`test/lib/data/originalsSteps.json`) - but for Midnight Porch Blues' organ, which is an octave higher (its 16'
  drawbar doubled each held note in the bass's register, and hummed and beat against the bass). Change how a song plays (`lib/steps.js`) only on purpose - and say so.
- A song is written as a songwriter thinks of it - chords, parts that repeat, a melody, and an arrangement - not as a
  piano roll. The models are fully structured: no string has a format of its own that the application parses.
- Song Markdown is another text of the same models - not another model. It's what a model writes (the published skill,
  and a request's prompt): about half of the JSON's characters, and none of its brackets, so a model writes it more
  reliably. The application loads it (a file, or a reply that's pasted) as it loads JSON, and a song is still stored,
  saved, and played as its model. A song's Song Markdown text reads back as the same song, exactly - "Jukebox
  Originals" is tested so - and there is one way to write each thing: the parser is strict, and its errors say the line
  and what to write instead. `node tools/songmd.js <file>` converts a file either way.
- Songs and albums are known by their model objects, not by indexes - the player's queue, what the create view
  loaded, and the library's methods all take the objects. Only a URL has indexes.

### Playback

- A song is stereo: its rendering, its blocks (each `[left, right]`), and its WAV. Its voices are placed across the
  stereo field as a band is mixed (`songPans`), and it's played in a room (the synthesizer's reverb, whose tail is
  `synthTail`'s - so a song's audio rings out about two and a half seconds past its last step).
- A song's instruments are loaded before it's rendered (see `lib/instruments/`'s loading) - each is fetched once, and
  the application fetches all of them in the background when it starts, so only a song that's played in the page's
  first moments waits for its own. A change to what's loaded, or when, is checked in a browser: the page's first
  requests have no instrument's module (only `lib/instruments/index.js` and `util.js`), and a song's first block comes
  as soon as it did.
- A song is rendered to audio and streamed as it's rendered - never synthesized live, a note at a time. Its rendering
  (an `OfflineAudioContext`, at 44,100 Hz) schedules its sounds a part at a time (`renderParts` suspends the context -
  a song has thousands of notes - and its first part is short, so that its first block comes soon; the page has its turn
  after each measured note that's synthesized, `renderYield` - a note takes tens of milliseconds, and a part's notes
  would hold up the page), and the render tap posts its samples a block at a time; the samples that the tap
  hasn't posted when the rendering ends are the last block. A browser that has no audio worklets (or an insecure page)
  renders the song first, as one block. A song starts as soon as its first block is rendered - tens of milliseconds.
- Renders aren't identical sample for sample - the synthesizer's noise is `Math.random`, and so is a player's
  variation (`player`). Compare renders with a seeded
  random, or by their lengths and levels.
- All of the application's sound plays in one audio context (`Output`, at the songs' sample rate, created at the first
  click - a browser lets audio start only at one): the music into its `music` node, which is quieter while a voice
  reads (`duck`), the voice into its `voice` node (louder than the speech, and limited - speech is quieter than a
  song), and the sound check into its `main` node. A silent looping media element plays with
  it, so that the browser treats the page as playing media (its Media Session, the media keys, playing on in the
  background). On iOS the context's output plays through the media element (a `MediaStreamDestination`), and the audio
  session is `playback` - so it plays with the ringer switch silent, and with the screen locked. The output is held
  while something plays (`hold` and `release` - the music, the voice, the sound check) - holding it starts it, at a
  click, and when nothing holds it, the element is paused and the context suspended. A context that the browser closed
  or interrupted is created again at the next click.
- A song's audio (`SongAudio`) is kept for the playing song, the next, and the songs played last (`Player.audios`) - a
  song that's played again, or sought, starts at once. Seeking plays a new `SongPlayback` from the time; pausing stops
  it. The playback schedules its blocks ten seconds ahead, on the audio clock.
- The next queued song starts at the playing song's end on the audio clock, with no gap: when the playing song's last
  block is scheduled, its end is known, and the next song's playback (`Player.following`) is created to start then -
  its rendering starts about ten seconds before the end, so a page in the background still has it. The player adopts
  it when the playing song ends.
- The player's state is stored (`Player.store` - local storage's `plunk.player`: its song, its time, its queue, and
  the songs played, each a song's index in the library's songs and its title), as it changes, every few seconds as it
  plays, and as the page is hidden. A page that's loaded again has its song paused at its time - a click plays it (a
  browser starts audio only at one) - and a song that isn't the library's song of its index and its title isn't
  restored.
- The Media Session's position is set by the player (`updatePosition`) - there's no media element of the song's to
  set it.
- The sound check's notes are played live, in the output's context. The voice's speech is PicoVox's `stream`, taken in
  a web worker and played a block at a time.
- Not verifiable here: the lock screen and background play on a phone, and the media keys on a desktop - try them on a
  device, from the published site (https), after changing the output.

### The page

- A view is a function of the application's state that returns element models (`static/app/elements.js`) - it's rendered
  whole when the state changes (`Plunk.render`). What's typed is the application's (`Plunk.inputs`, by the input's ID),
  and the input that has the focus has it again. The playing song's time is updated in place (`Plunk.renderTime`).
- The view is the URL's (`static/app/params.js`) - links are plain links, and the browser's back button works. A view's
  state that isn't the URL's (a delete to confirm, a title being edited, a notice) is `Plunk.state`, and a navigation
  clears it.
- The create view's prompts are written from the styles' guides, which are fetched when the application starts - the
  application has the view (and its tab) only if they're fetched. An album's website doesn't have it.
- The layout is the stylesheet's (`static/app.css`) - the page fits a narrow window (a phone) with media queries and
  wrapping. Look at a changed view at 390 pixels wide, as well as at desktop width.
- An album's website (`static/app/site.js`) is the application with one album (`new Plunk(window, {'albumURL': ...})`),
  read-only - its album (`siteElements`: its notes, "Play" and "Shuffle", and its songs, each with its description) and
  the Now Playing view, which closes to it. It's a small HTML file that loads the application's files from where Plunk
  is published (`siteURL`). Its files are another origin's, so the voice's worker is a module that a small module
  imports (`static/app/voice.js`), and the application's files are served with CORS (GitHub Pages does). An album file
  must stay loadable by later versions of the application - don't change the models in ways that make a valid album
  invalid. The website links back to Plunk (`Plunk.appURL` - where its application's files are), and its "download it"
  saves the album's file, to load in Plunk's library.

### The song-writing skill

- The song-writing skill is picosong's: its file, `SKILL.md`, at the repository's root. The file is the skill - it's
  written by hand, it's published at the gh-pages root (with the styles' data, `styles.json`, which it points a model
  to), and it's a file of the package. Its front matter names it (`picosong-songwriting`).
- `lib/skill.js` has the skill as text: `skill()` returns its `full` version (the file's text, without its front
  matter - for a model that can't read the web) and its `short` version (one line that says where the skill is
  published, `skillURL` - for a model that can). With a request (`skill({request, kind, styles})`), they're the
  request's prompts - what's pasted into a chat with a model: the request, the skill (the short version's line, or all
  of it - for a song, without how an album is written and the album file), and how to reply. The full prompt has the
  guides of the styles that the request names, if it's given the styles' data, and it's unwrapped (`unwrapMarkdown` -
  each paragraph and list item is one line, as the request was typed: it's wrapped where it's pasted, and lines that
  were wrapped before look ragged there). How to reply is said in the skill ("Your reply") and again as a prompt's last
  line: a model does what it's told last, so the two say the same thing. The module's text is generated from the file - the function between
  the markers `// <generated skillLines>` and `// </generated skillLines>`. Don't edit between the markers: change
  `SKILL.md`, and run `node tools/skill.js`. Its test checks that the module is the file's text.
- The file's facts are the library's and the styles', and its test checks them (`test/lib/testSkill.js`): the
  instruments' table, how the instruments are played, and the drums' table are `lib/music.js`'s; the styles' index and
  the families' guides are `styles.json`'s; and its example song and artwork are valid Song Markdown. A change to an
  instrument, a drum, or a style is made to the file, too - the test says which lines.
- The skill's knowledge is data: the style guides (`styles.json` - its families' guides and its styles' index are in
  the skill, and a style's guide is read from where the data is published, or given with the request) and the
  instruments (`lib/music.js`).
- The song-writing skill is a process guide - each step decides one thing, and can't undo what's settled: the concept
  (with the song's style and its length), the instruments, the rough construction, and the writing, and then the
  model reviews and revises its song before it replies. A song has a length that's decided: a style has its typical
  lengths (the guide's "seconds"), the concept chooses the song's length, and the form is written to be that long - a
  form gets longer by playing its sections again, so a longer song has no more notes to write.

### Writing songs

Plunk doesn't write songs itself - a model that the user chats with does (Claude, say), and the songs go between the two
by copy and paste. Plunk once wrote them with a local Ollama, a step at a time (MusicJukebox's skill and create
modules, ported) - that's gone, and what's left of it is the skill's steps, which are now the text of picosong's
song-writing skill (see "The song-writing skill").

- The create view is the flow: describe a song or an album, "Copy Prompt", paste the prompt into a chat with a model,
  copy the model's reply, and "Paste and Load". The prompts are picosong's (`skill({request, kind, styles})` - see "The
  song-writing skill"): "Copy Prompt" copies the short prompt - where the skill is published, and the request - for a
  model that can read the web, which reads its style's guide from the published `styles.json`. "Copy Full Prompt"
  copies the full prompt, which has all that a model needs: the request, the guides of the styles that the request
  names, and all of the song-writing skill.
- A model is asked for a Song Markdown file, if it can create one (a file or an artifact to download or copy), and
  otherwise for the Song Markdown in a code block - an album is a long reply to copy out of a chat. The skill also
  tells a model that can run code to write the notes itself - not with a program that generates them.
- A model's reply is a song file or an album file, and it's loaded as any file is (`Plunk.loadText`): "Paste and Load"
  reads the clipboard (where it can't be read, the reply is pasted into a text box), and "Load" - in the library, and
  in the create view - loads a file, for a model that wrote one. A reply may have text around it (a code fence). Song
  Markdown (it starts at its "# Song:" or "# Album:" heading - `findSongMarkdown`) is parsed strictly, and each error
  has its line. A reply of JSON (a model may still write one - after a Song Markdown heading, even) is parsed leniently
  and validated strictly: brackets
  that don't match are balanced (`replyBalance` - a model writes a song's thousands of brackets by hand, and miscounts
  them), and the last closing braces that are missing are added - the notice says what was repaired. A reply that
  still isn't JSON has an error that says what's wrong, and where (`replyError`) - a model that's told only that its
  reply isn't JSON writes the same reply again.
- A loaded album is one of the user's albums, and a loaded song is added to the album of the user's songs ("My
  Songs" - `Library.addSong` - which is created when there is none that has room), never to another of the user's
  albums. A song that's added to an album adds no card to the library, so the notice of what was loaded says where it
  is, and has its "Play" and "Open album" (`noticeElements`).
- A reply that's valid, but that a player couldn't play (`songPlayability` - a note out of its instrument's range, a
  step of more notes than its player plays, a phrase that never breathes), is loaded, and the notice says how many of
  its parts a player couldn't play - its "Copy Errors" copies them as a request to revise them. It's never an error:
  an album file stays loadable.
- A reply that isn't valid isn't loaded, and all of its errors are said - "Copy Errors" copies them as a request to
  correct them, to paste back into the chat. The correction is a copy and a paste, too.
- An album whose file is published - its `url`, a Song Markdown or JSON file's, set in the album's edit (an original's
  copy has its original's file's) - has a "Share" button, which copies its share link: Plunk's URL with the file's
  (`#url=...`). Opening one loads the file into the library (`Plunk.loadShared` - not again, if the library has an
  album of its URL) and shows its album; the file's host must serve it with CORS (GitHub's raw files and Pages do). An
  album without a URL has no share link - its album would have to be in the link.
- The album model's "unwritten" (the songs that an album whose writing was interrupted has yet to have) is the old
  writing engine's. Nothing reads it or writes it now - it's in the model so that an album file that has it stays
  valid, and an album's website, the documentation's reference, and Song Markdown's guide leave it out.
