# CLAUDE.md

Notes for coding agents working in this repository.

## javascript-build

This is a [javascript-build](https://github.com/craigahobbs/javascript-build#readme) package. Read the javascript-build
skill before running tests, lint, or coverage, changing the Makefile, adding or upgrading a dependency, optimizing or
simplifying code, or preparing a release:
[`../javascript-build/SKILL.md`](../javascript-build/SKILL.md) if that file exists, otherwise
[the raw source](https://raw.githubusercontent.com/craigahobbs/javascript-build/main/SKILL.md).

Local Makefile overrides:

- `GHPAGES_SRC` - `build/site/`
- `LINT_ARGS` - `tools/` and `measure/` are linted, too
- `COVER_ARGS` - `tools/` and `measure/` are covered, too
- `commit` and `gh-pages` also depend on `site`

Package-specific targets:

- `make site` - assemble the published site into `build/site/` (used by gh-pages): the API documentation, with the
  song-writing skill's file, `SKILL.md`, and the styles' data, `styles.json`, at its root, and the song format's
  documentation - Song Markdown's guide (`song-markdown/`) and the song and album models (`model/`). Each is a
  MarkdownUp page (`static/` - a stub that loads MarkdownUp from where it's published), and what it shows is generated
  (`tools/site.js`): the guide (`song-markdown/README.md`) is the skill's own sections of the song file, the artwork,
  the instruments, and the drums - so change the skill's file, not the guide - and the models (`model/model.json`) are
  `songTypes`, shown by the Schema Markdown documentation viewer (`schemaDocMain`). The song format's documentation was
  Plunk's "Song format" tab, which links to the guide now.

## Responsible Maintenance

This project follows [Responsible Maintenance](https://craigahobbs.github.io/responsible-maintenance/): 100% unit test
coverage, minimal total dependencies, pedantic static analysis, and no unused code. The javascript-build skill says how
each is carried out here. After a meaningful code change, run its profile-guided optimization loop and then its
simplification loop. The library's own checks of a change that isn't meant to change the sound take precedence here:
the hash of every instrument's notes (see "Code architecture"), and a render's comparison (see "Playback" - renders
aren't identical sample for sample).

## What picosong is

picosong is a song playback library, as PicoVox is a speech library: a song model - written as a songwriter thinks
of it - its validation, and its synthesizer, which renders a song to audio with Web Audio and streams it as it renders
(`lib/` - its API is `lib/index.js`: `play`, `stream`, `render`, `toWav`, and the classes that a player is built of).
It has the song-writing skill, too - what an AI model needs to know to write its songs (`SKILL.md`, and `skill()` - see
"The song-writing skill").

The Plunk application (https://craigahobbs.github.io/plunk/ - the `plunk` repository) is built on it: a jukebox that
writes its own songs. Plunk and picosong were one repository - the library was Plunk's - and the application moved out
(commit f66819c is the last that has it, with its notes here). It was first built as a BareScript application, MusicJukebox.
What Plunk needs of the library is a reason for much of it: a song that starts at once, the next song with no gap
(`SongPlayback`), and album files that stay loadable.

There is no bundler and no framework - a browser loads the ES modules as they are, and the library imports its only
runtime dependency by its package name: `bare-script` (its `lib/include.js` has the Schema Markdown and Markdown
functions - the models and their validation). An application that's published without a bundler copies the package and
rewrites the package imports as relative imports (Plunk's `make app` does - any `from '<package>` in a file of `lib/`,
so text that isn't an import mustn't look like one: the skill's text, in `lib/skill.js`, has none). The package's
files are `lib/`, `SKILL.md`, and `styles.json`.

## Code architecture

The library, `lib/`:

- `lib/index.js` - the library's API: `play`, `stream`, `render`, `load`, `toWav`, `instruments`, `drums`, and the
  models' validation, with their options checked (a `TypeError` that says what's wrong) - but not their song, which is
  assumed to be valid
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
  and its stereo mix - each voice's place (`songPans`) - and, for an experiment, a song with some of its voices played
  as other instruments (`songPlayedAs` - an experimental instrument, `instrumentsExperimental` in `lib/music.js`, isn't
  one of a song's, so it's heard in a song this way: the listening page, `measure/listen.html`)
- `lib/synth.js` - the synthesizer: the instruments' and the drums' Web Audio graphs (`Synth`), for any audio context
  and into any node. It began as a port of MarkdownUp's `windowPlayNote` and `windowPlaySound` - MarkdownUp no longer
  has that synthesizer (it plays its songs with picosong - its `song*` functions), so there's no other copy to keep the
  same. What's picosong's own since the port: the instruments whose notes are an instrument module's samples (an instrument's `source` setting -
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
  `lib/instruments/index.js`): `samples(note, dynamic, sampleRate, {seconds, string})`, whether its notes are `held`, how
  a note's volume chooses its `dynamic` (its tone - its loudness is its envelope's), and its `settings` and its `data`;
  and, for a string instrument only, its `voicing(notes, player)` - the strings that a player plays the notes it starts
  together on (a chord's, or one note's). A
  song's instrument that isn't oscillators has a module of its name that exports it (`lib/instruments/mandolin.js`
  exports `mandolin`), however its notes are made - from data, by one of the shared builders (`pluckedInstrument`,
  `heldInstrument`, `struckInstrument`, `drumKit`); from another instrument - its data with settings of its own (the
  mandolin, the ukulele, and the acoustic guitar are the guitar's strings; the muted and the steel guitars the electric
  guitar's; the slap bass the bass's; the honky-tonk piano the piano's), or its notes (the accordion is the harmonica's
  reeds; the string and the brass sections are their instruments' notes); or in code (the organ, the electric piano, and
  the choir, which computes its data). Only the overdriven and the distortion guitars have another's module - the
  electric guitar's, through their amplifiers. The synthesizer knows only the interface, and a note has no options but
  its seconds and, for a string instrument, its string. Which string a note is played on is the player's choice within
  what the instrument allows: the instrument's `voicing` is its default fingering (each of a chord's notes on a string
  of its own - `stringModelVoicing`), and a player definition (`player` - none yet; its `strings`) may supply or
  override it, without another change to the interface. The render fingers each voice's notes that start at a step
  together (`synthVoicing` - a step's event has its `voice`), the synthesizer passes each note's string to `samples`
  (its buffer is its string's), and a voice's new note on a string stops the string's note before it, as the closed
  hi-hat chokes the open one. An instrument without a `voicing` (every instrument but the experimental modeled guitar)
  has no strings, and plays as before.
- The modules' names are the song's instruments' - `bass` is the electric bass and `uprightBass` the double bass, as a
  song names them (`test/testSynth.js` checks that the three parts' names agree). A data's own facts are its data's
  (its lowest note - `low`), an instrument's are its settings (a plucked instrument's `tilt`, `decay`, and `detune`),
  and the library's are its code (the knock's bands, `knockBands`).
- An instrument's module is written by hand - what it is, and its settings - but for its data: a function between the
  markers `// <generated xData>` and `// </generated xData>`, which its pipeline splices in (`measure/splice.js`).
  Don't edit between the markers; change the pipeline, and run it - every instrument's pipeline writes its data again
  byte for byte (`measure/README.md` names each one's script), so a module that changes when its pipeline is run changed
  on purpose. A new instrument is a module, a line of `instrumentModules` (`lib/instruments/index.js`), and a `source`
  in the synthesizer's table. An instrument's module isn't in the API documentation - its module's doc comment has
  `@ignore` (fifty pages of measurements; the interface, the loading, and the builders are documented).
- An instrument is loaded when it's needed (`instrumentsLoad`, `instrumentGet`) - a module is tens of kilobytes (its
  measurements), a song plays a few instruments, and all of them are two megabytes. A module is imported (a dynamic
  `import`) when its instrument is first loaded - nothing but another instrument imports one statically, or the page
  would wait for it. A note of an instrument that isn't loaded can't be synthesized (it throws): a rendering loads its
  song's instruments before it schedules them (`renderLoad`, `synthLoad`), and an application loads what it plays
  live (Plunk's sound check loads its instrument at the click), and may load all of them in the background once its
  page is shown (`load` - Plunk does), so that a song starts at once. The tests' mock audio loads them all (`test/audioMock.js`); the loading's own tests are in
  files of their own (`testInstrumentsLoad.js`, `testLoad.js` - a test file is its own process).
- An instrument's notes are about as loud as each other - a note's loudness is its envelope's. There's one rule for every
  instrument (`evenGain`, in `lib/instruments/util.js`): a note is within a decibel of the notes around it (the middle
  of the three below it and the three above it), as it's heard (A-weighted) over its first eighth of a second (a sound
  level meter's time). It's the library's, as it plays a note, and not the data's: an instrument that's another's
  strings (the mandolin) changes each of its notes its own way. It's only a gain - a note's tone is its data's - and a
  note within the decibel isn't changed: a player's notes vary. `node measure/evenness.js` prints the notes that stand
  out, by two measures of loudness (a change must be better by both, or it's only better by one's), and its test checks
  every instrument's every note - so an uneven note is found there, not by ear, and isn't fixed by hand.
- An instrument's notes are seeded - the same samples each time - so a change that isn't meant to change the sound is
  checked exactly: hash every instrument's notes before and after, and none may differ. The synthesis loops compute
  four sinusoids or noise bands at a time (their recurrences are independent), adding them to each sample in their
  order, rounded between adds as a Float32Array rounds (`Math.fround`), and a band's noise generator jumps ahead to its
  place in the one sequence (`knockJump`) - so the samples are the same as one at a time. The synthesizer keeps its
  notes' buffers up to 32 MB, forgetting the least recently played (`Synth.bufferKeep`).
- `lib/instruments/plucked.js` - the plucked (and struck) strings (`pluckedInstrument`): a note is synthesized from
  measurements of a real instrument's - each partial's level, its two fades, and its inharmonicity, and the knock (a
  piano's hammer's, a guitar's pluck's - noise in third-octave bands), at pp, mf, and ff (`noteDynamic`, in
  `lib/instruments/util.js` - a note's volume chooses its dynamic, its tone; its loudness is its envelope's). An
  instrument's `tilt` brightens its notes - the acoustic (steel-string) guitar is the measured guitar, brighter - and
  its `decay` makes them fade faster: the mandolin is the measured guitar, brighter, fading faster (a shorter
  string's), and its pairs of strings detuned (a note's two sounds, `detune`); the ukulele is the measured guitar, a
  little brighter, fading faster. The mandolin, the ukulele, the acoustic guitar, and the honky-tonk piano have a
  softer attack (the measured partials start together, and a bright note's first milliseconds would click). Each of a
  knock's bands has its own level at middle C, its slope (its rise per semitone), and its fade - a hammer's thump is
  gone in a moment, and its strings' and its board's low ring lasts - fitted so that the library's notes measure as
  their recordings do (`measure/knocks.js`): a recording's noise is measured between its note's partials, frame by
  frame, and what's measured there of a synthesized note is its partials' own (as they start together, they're heard
  between themselves), its knock's, and its recording's background. A knock isn't corrected by hand. A note beyond
  those that its knock is measured from (the knock's `notes` - a low piano note's partials are too near each other to
  hear between) has the nearest's. A muted instrument's knock fades faster with its partials (its `decay`), but no
  faster than a pluck's own noise does (`knockFade`). A note's samples are as loud at any dynamic - the A-weighted
  energy of its first twentieth of a second, its partials' and its knock's, is its mf note's (`startEnergy`): scaled
  by its strongest partial, as it was, a softest top piano note, which is mostly knock, was 16 dB too loud. A note is
  as long as its sounds are - until the last of its partials' two sounds (its prompt sound and its aftersound) has
  faded to 60 dB below its strongest partial, eight seconds at most. The synthesizer keeps a note's buffer for each
  dynamic (`Synth.noteBuffer`), as much of it as is played.
- An instrument that's recorded every few notes (or at one dynamic) keeps its model, not its every note's measurements:
  the electric bass (`bass`), the harp, and the harpsichord are their recorded notes, and each note's measurements are computed
  when the instrument is loaded (`pluckedData` - a note between two recorded notes is between them;
  `measure/pluckedModel.js` writes the model, and leaves out what changes no note). Their modules are half the size,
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
  A held note's harmonics are as loud together at any note and any dynamic (`heldMeasurements`), as a plucked note's are:
  its loudness is its envelope's. The data's levels aren't quite so - a recorded note that swelled was measured as
  louder or softer than it is, and harmonics that are strong at only one of two dynamics are weak between them (the pipe
  organ was 10 dB softer between its registrations than at either).
- `lib/instruments/cello.js`, `lib/instruments/strings.js`, `lib/instruments/violin.js` - the cello's, the viola's, and the violin's measurements
  (generated - the University of Iowa's recordings of a cello, a viola, and a violin, bowed without vibrato, measured on the string of the first position; only
  the measurements are here). The cello's A3 to D#4 are its D string's, as a lyrical line is played (its A string's
  first position there was a buzzy, louder register), each of its harmonics' levels is within 8 dB of its neighbors' at
  its frequency (a take that isn't - D4's ff was 25 dB duller - is the take's, not the cello's), and a note's
  fundamental from E4 is within 4 dB of its strongest harmonic (C#5 to D#5 were hollow and nasal) -
  `measure/cello/cdata.js`. The strings' recordings are runs of up to twelve notes at uneven pitches, not scales, so
  each note is what its pitch is. A note that wasn't recorded at a dynamic - these instruments', the winds', and the
  brass's - is between the notes around it (`recordedTable`, in `measure/heldData.js`): on average, it measures nearer a
  hidden note's recording than either neighbor does. A note that's made - from its neighbors, from another dynamic, or by
  another instrument's difference between the dynamics - has harmonics that are as loud together as those that it's made
  from (`levelsAt`), or it would be louder or softer than the notes around it: a note's loudness is its envelope's.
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
  a diatonic pan pipe's long tones, G4 to C6, at one dynamic, as mf - their MP3 previews, `measure/fetch.js` -
  measured as the whistle's are, by `measure/panFlute/pdata.js`; a note below G4 is G4's, and above C6 is C6's). A pan
  pipe is stopped, so its odd harmonics are its strongest. Its pp and ff are moved by the measured flute's difference
  between the dynamics, as the whistle's are. Its recordings have vibrato - its player's breath's: 4.45 Hz, 8 cents, its
  fundamental 1.4 dB and its odd harmonics 3.8 dB louder at its crest (measured - `measure/panFlute/vib.js`), and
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
  that a song loads only its own (generated - `measure/mallets/mlib.js` writes them all: the Versilian Community Sample
  Library's marimba, xylophone, vibraphone, glockenspiel, tubular bells, Tanzanian kalimba, and timpani, which are CC0,
  a music box's single notes, D5 to G7, on Freesound, CC0 too, at one dynamic - its MP3 previews - and a celesta's, one
  octave, A4 to G#5, on Freesound, CC0, at one dynamic - its MP3 previews, too). Most of the
  recordings are named an octave below their sound; a tubular bell's note is its strike note, an octave below its
  partial; a kalimba's and a music box's tones are its tine's or its tooth's own (the others ring in sympathy); and a
  timpano's note is its principal tone (the five drums are tuned between notes - each is retuned). The celesta's takes
  were cut from a run of notes, so the notes before them ring on in them - only its bar's tones are kept (its
  fundamental, and those from nearly its octave up); its C5 and G5, cut after their hits, and its D5, whose fundamental
  falls 4 dB in its first 40 ms, are left out; its takes' taps (their noise, and their click - the strike's high
  harmonics, gone in milliseconds) are lowered to 30 dB below their tones, as its quietest takes' are, because its loud
  taps sounded like static (`TAP_MAX`, in `mlib.js`); and it was tuned sharp, so its notes are tuned to equal
  temperament (its spec's `tune`) - the other mallets keep their recordings' tuning.
- `lib/instruments/steelDrum.js` - the steel drum's data, which isn't measured but computed (generated -
  `measure/steelDrum/pdata.js`; no steel pan's recording is free), in the mallets' form (a struck
  instrument): a lead pan's note area's modes, tuned to the note, its octave, and its twelfth (the
  lower notes) or its double octave (the higher) - the octave nearly as loud as the note, and fading faster, and a
  harder strike brighter - a little of its neighbors' ringing, and the stick's rubber tip's thump.
- `lib/instruments/piano.js`, `lib/instruments/guitar.js`, `lib/instruments/uprightBass.js` - the piano's, the
  guitar's, and the double bass's measurements (generated - the University of Iowa's recordings of a Steinway model B,
  of a guitar, and of a double bass plucked, measured; only the measurements are here). A guitar's or a bass's note is
  measured on the string that it's played on in the first position, and tuned to equal temperament. A weak take - a
  note's recording whose strongest partial is more than 12 dB below its neighbors' at its dynamic, a misread note or a
  softer pluck - is left out of a plucked instrument's model (`modelRows`, in `measure/gmodel.js`), and its note is
  between the notes around it: a note is played as loud as its neighbors, so a weak take's recording's noise would be
  far too loud (the piano's weak takes are kept - its notes measure nearer their recordings with them). The guitar's
  ff recordings of C3, G3, A#3, and D#4 are such (G3's strongest partial was its seventeenth, a ting), and their ff
  partials are their mf partials, brightened as the ff notes near them are (`measure/guitar/glib.js`). A plucked
  note's recording is measured from its pluck - where its level first rises to a quarter of its peak's (`pluckOnset`,
  in `measure/pluckedNote.js`): a recording's gate opens, and a finger touches the string, as much as half a second
  before a quiet note's pluck, and what's measured from there is the noise before the note. A partial that fades from
  its first frame started above the frame's level (its level at the frame's middle) by its fade's - 6 dB at most
  (`START_MOST`). A partial's two fades are fitted as they're played - two fading sounds that start together, whose
  sum is its level, each measured through its frame's window (`measure/fades.js`; two lines that meet, as they were,
  aren't what's played: at the knee, the sum is 3 to 6 dB louder) - with each moment weighted by its level (a tenth
  for each 30 dB below its peak, `FIT_WEIGHT`) - a partial is heard while it's loud, and a fit that weighs its long,
  quiet end as much misses a quick fall at its start. And a run's take that's mostly not its note - less than half of
  its spectrum's peaks' power is at its partials (`partialsShare`), another note of its run or noise - is misread, and
  is left out (`measure/pluckedAnalyze.js`). Each of the three is measurably nearer the recordings (the ear model's
  distance between a recording and its synthesized note). The piano's highest notes are tuned sharp - its octaves are
  stretched, the top one by as much as half a semitone - and have too few partials to fit a tuning to, so such a note
  is measured at its own fundamental, and its note is the one that it's sharp of (the mf recordings from G7 are each
  named a note high; measured at their names' frequencies, the top octave's partials were missed, and were 20 to 40 dB
  too quiet). Four of its recordings are another's under a second name (the ff "Bb0" and "B0" are one take of C1, the
  pp "C1" is the pp "B0", and the mf "Gb7" is the ff "Gb7") and aren't used, and the softest C8, a thump, isn't
  measured (`measure/piano/measure.js`). A measured note starts at its loudest, so a note's envelope is silent before
  its first event (a source may start a sample before its start time's - it would click).
- `lib/instruments/pizzicato.js` - the pizzicato strings' measurements (generated - the University of Iowa's
  recordings of a cello, a viola, and a violin plucked, measured as the double bass's are: the cello's below G3, the
  viola's below G4, and the violin's from G4, as the string section's). The viola's pizzicato files are 96 kHz audio
  in files that say 44.1 kHz - they play more than an octave low - so they're written at their own speed first
  (`measure/rate.js`). The takes above C6, the library's highest note, aren't used (few are kept, at the top of a
  violin's E string). A pizzicato note is short, so a run's notes are found by their onsets, aligned in order to the
  run's notes by pitch, and a misread note (cut short by a false onset, or far quieter than its neighbors) is left
  out - a note that's missing is between the notes around it. Each instrument's knock is its own (the data's `knocks` are
  the cello's, the viola's, and the violin's - the module plays a note with its instrument's), fitted to the plucks
  that the library plays of it (`PLAYED`, in `measure/knocks.js`) - the cello's knock, on a violin's note, was far too
  loud.
- `lib/instruments/sitar.js` - the sitar's measurements (generated - a Freesound recording, CC0, of a sitar's main string, Ma,
  open - F3 - with some of its sympathetic strings ringing; its MP3 preview, measured as the banjo's notes are). A
  sitar's melody is played on its main string, over its jawari, so its data is one note, and each of its notes is it,
  transposed (its partials are by number). Its pp and ff are moved by the measured electric guitar's difference between
  the dynamics, as the banjo's are, and its knocks are the banjo's.
- `lib/instruments/banjo.js` - the banjo's measurements (generated - itsclipping's guitar banjo, which is CC0: an SX six-string
  banjo - a banjo's head and body, with a guitar's neck - each note from D#2 to B4, at one dynamic, as mf; its pp and ff
  are its mf with each partial moved by the measured electric guitar's difference between the dynamics; the notes above
  B4 are B4's). It's darker than the old synthesized banjo - a real banjo's tone is in its midrange. Its damped
  notes (B3 to G4 fade four times as fast as the notes around them) fade as its typical note does
  (`measure/banjo/blib.js`).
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
  its p, mf, and f takes as pp, mf, and ff; only the measurements are here). The muted guitar (`lib/instruments/mutedGuitar.js`) is the electric guitar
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
  (`test/testStyles.js`).

Tests use `node --test`, and are in `test/`, with `audioMock.js` (Web Audio contexts that record what's scheduled -
an offline context, whose rendering waits for each resume, and `mockStreamWindow`, with a render tap that posts blocks)
and `util.js` (the song, album, and artwork fixtures). The test
files are covered too - a test helper that's never called fails the gate.

The tools' tests are in `test/tools/`, and the measuring pipelines' in `test/measure/`, with its `util.js` (a temporary
measuring folder, and synthesized recordings). All of the project's code is JavaScript and tested, the pipelines' that
download, run other programs, and render in Chrome, too: a script's context has the functions that fetch and that run a
program (`measure/script.js`), and a test gives its own. `testData.js` and `testPluckedModel.js` run each pipeline that writes an
instrument's data, in a temporary folder, and check that it writes the module again byte for byte - so a module that's
edited between its markers fails them. The recordings aren't kept, so the others measure synthesized ones, whose
pitches, levels, and fades are known. A test never writes to `measure/` or `lib/`.

The physical models (the `physical-models` branch) are research: the glockenspiel's and the celesta's bars
(`measure/bars/`) and an electric guitar (`measure/strat/`), each simulated from its parts. **Before working on the guitar,
read `measure/strat/PLAN.md`** - what success is, why the work stalled, and the steps in order; `node takes.js` there
measures how near the goal is. The goal is achievable: a gap in the published research is this project's to work out, not
a reason to stop. Their tests are `test/measure/testBars*.js` and `test/measure/testStrat*.js`: what makes an instrument's data is
tested in full (its module is written again byte for byte), and a research script on a small case, its main answer checked.
A test of the guitar's scripts sets `STRAT_CACHE` before it loads one that has a cache (`pool.js` reads it once).

## Conventions

- The unit tests must pass with 100% coverage - `make commit` fails otherwise.
- Every song is a song model, and every album an album model (`songTypes`). A function that takes a song or an album
  assumes that it's valid, and says so in its documentation - none checks its model (`play`, `stream`, `render`, and
  `load` did, until 1.0.2), and one that isn't valid is the caller's error. What validates is `parseSongMarkdown` (its
  text is from outside) and `validateSong` and `validateAlbum`, which an application calls for a model from outside it
  (a file that's fetched from a URL it was given, a file that's opened) before it's played - validating a song takes
  tens of milliseconds. A valid album file must stay valid: don't change the models in
  ways that make a valid song or album invalid (Plunk's users' albums, and the albums' websites, are files).
- The README is Song Markdown first - a song is text that's parsed and played, and its model (and JSON) is what it's
  parsed to. Its first line of text is the package's description. Its examples are whole: the quick start is a page
  of three files (its `package.json`, its HTML - with the import map that a page without a bundler needs - and its
  code, with a short song in it), which is tested (`test/testReadme.js`), and each usage example is an ES module that
  defines what it uses. They were run in a browser as they're written - run a changed one so, too. Its section titles
  are title case (but the package's name, which is lowercase, and the API's, which are code).
- "Jukebox Originals" (`test/data/jukebox-originals.md`) is MusicJukebox's songs, as Song Markdown - the first of
  the Plunk Originals, and the tests' album.
- `test/testSteps.js` checks that the songs of "Jukebox Originals" play, step for step, as MusicJukebox played them
  (`test/data/originalsSteps.json`) - but for Midnight Porch Blues' organ, which is an octave higher (its 16'
  drawbar doubled each held note in the bass's register, and hummed and beat against the bass). Change how a song plays (`lib/steps.js`) only on purpose - and say so.
- A song is written as a songwriter thinks of it - chords, parts that repeat, a melody, and an arrangement - not as a
  piano roll. The models are fully structured: no string has a format of its own that an application parses.
- Song Markdown is another text of the same models - not another model. It's what a model writes (the published skill,
  and a request's prompt): about half of the JSON's characters, and none of its brackets, so a model writes it more
  reliably. An application loads it (a file, or a reply that's pasted) as it loads JSON, and a song is still stored,
  saved, and played as its model. A song's Song Markdown text reads back as the same song, exactly - "Jukebox
  Originals" is tested so - and there is one way to write each thing: the parser is strict, and its errors say the line
  and what to write instead. `node tools/songmd.js <file>` converts a file either way.

### Playback

- A song is stereo: its rendering, its blocks (each `[left, right]`), and its WAV. Its voices are placed across the
  stereo field as a band is mixed (`songPans`), and it's played in a room (the synthesizer's reverb, whose tail is
  `synthTail`'s - so a song's audio rings out about two and a half seconds past its last step).
- A song's instruments are loaded before it's rendered (see `lib/instruments/`'s loading) - each is fetched once, and
  an application may fetch all of them in the background when it starts (`load` - Plunk does), so only a song that's
  played in the page's first moments waits for its own. A change to what's loaded, or when, is checked in a browser: the page's first
  requests have no instrument's module (only `lib/instruments/index.js` and `util.js`), and a song's first block comes
  as soon as it did.
- A song is rendered to audio and streamed as it's rendered - never synthesized live, a note at a time. Its rendering
  (an `OfflineAudioContext`, at 44,100 Hz) schedules its sounds a part at a time (`renderParts` suspends the context -
  a song has thousands of notes - and its first part is short, so that its first block comes soon; the page has its turn
  after each measured note that's synthesized, `renderYield` - a note takes tens of milliseconds, and a part's notes
  would hold up the page), and the render tap posts its samples a block at a time; the samples that the tap
  hasn't posted when the rendering ends are the last block. A browser that has no audio worklets (or an insecure page)
  renders the song first, as one block. A song starts as soon as its first block is rendered - tens of milliseconds.
  Firefox's offline context has no `suspend` - its rendering has all of the song's parts scheduled first (its progress
  is reported as they're scheduled), so its first block comes later.
- Renders aren't identical sample for sample - the synthesizer's noise is `Math.random`, and so is a player's
  variation (`player`). Compare renders with a seeded
  random, or by their lengths and levels.
- A song's audio (`SongAudio`) is its blocks as they're rendered, to keep and to play again - a song that's played
  again, or sought, starts at once. Seeking plays a new `SongPlayback` from the time; pausing stops it. The playback
  schedules its blocks ten seconds ahead, on the audio clock.
- The next song can start at the playing song's end on the audio clock, with no gap: when the playing song's last
  block is scheduled, its end is known (`SongPlayback.endTime`, `onScheduled`), and the next song's playback is
  created to start then (`when`). A playback that starts later schedules its first ten seconds when they're rendered - its
  second block can't wait for its first block to end, as a playing song's do (it was late, by the playback's lead, when
  the next song's audio was already rendered).
- `play` plays in a context of its own, or the caller's. A page's audio starts only at a click - an application's
  output (its context, its media element, its Media Session) is the application's.
- Not verifiable here: audio in a real browser. A change to the rendering, the tap, or the playback is tried in one -
  Plunk, built with the changed library, is the test.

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
- The file's facts are the library's and the styles', and its test checks them (`test/testSkill.js`): the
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
