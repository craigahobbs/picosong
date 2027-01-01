# measure

The pipelines that generate the measured instruments' data in `lib/instruments/` - not part of the library or the
application. They're linted and tested (`test/measure/`, with 100% coverage), as the library is. Each folder downloads
its recordings (`urls.txt`, or its page - `fetch.js`) into a `dl/` folder that isn't kept here, converts them to
44.1 kHz mono float WAVs, measures them, and writes its instrument's data. The intermediate measurements (`*.json`) are
kept, so that the data can be written again without the recordings.

Every instrument's data is written again, byte for byte, from what's here, and the tests check that it is - so after
changing a pipeline, run it, and check what changed in its module.

A script that measures more than one instrument is here, and is given the instrument's folder. What differs between the
instruments is in the script's tables, by folder. The steps before an instrument's data are:

- The plucked instruments - `fetch.js <folder>` downloads the recordings that the folder's `urls.txt` lists into
  its `dl/`, and they're converted into its `ref/`: by `convert.js <folder>` (the electric guitar's, the electric
  bass's, the harp's, and the harpsichord's), or by `afconvert.js <folder>` (the others' - macOS's afconvert, which
  reads Iowa's AIFFs). The viola's pizzicato recordings are 96 kHz audio in 44.1 kHz files: `afconvert.js pizz/viola
  dl` converts them in `dl/`, and `rate.js pizz/viola 96000` writes them at their own speed. From an empty folder,
  these steps give each instrument's kept measurements again, byte for byte (the piano has no pp or mf A0, nor an mf
  Bb0 - Iowa has none). `pluckedAnalyze.js <folder>` then measures them - each from its pluck, each partial's two
  fades fitted to its level weighted by its loudness, and a run's take that's mostly not its note is left out - into
  `raw.json` (`raw.mf.json`, if they're at one dynamic - `dynamics.js <folder>` makes `raw.json` from it; the
  pizzicato's bad plucks are left out by `pizz/filter.js`), `gmodel.js <folder>` writes `model.json` - of each note's
  take on its string, but for the weak takes (far quieter than their neighbors'), whose notes are between the notes
  around them - and `knocks.js <folder>` fits `knocks.json`, the knock, to the recordings: each third-octave band's
  level, slope, and fade, so that the model's notes measure as their recordings do between their partials (the
  recordings that are at one dynamic have their other dynamics' knocks from the electric guitar's, so it's fitted
  first). `plucked.js` does all of these, for every plucked instrument, and writes their data - about a minute
  (`plucked.js knocks` from the knocks' fit, and `plucked.js write` only the data). `pluckedScore.js <folder>` compares the library's
  notes with their recordings, by the ear model's distance - what judges a change - and `pluckedScore.js <folder> listen
  mf.60` writes the two, to hear. `runs.js <folder> notes` prints the notes that are found in the recordings of runs. The
  piano's recordings are measured by its own script, `piano/measure.js` - a high note at its own fundamental (its
  tuning can't be fitted, and it's tuned sharp), and not the recordings that are another's under a second name.
- The held instruments - `runs.js <folder> pitches` (or `segments`) prints a run's notes, and `heldSurvey.js <folder>`
  measures them into `notes.json` (`heldRuns.js` does both, for the bowed strings, the winds, and the brass, from their
  download - it measures the instruments together). A bowed string's run is up to twelve notes in its name's range, at uneven pitches - not each of its
  semitones - so each note is what its pitch is (a pitch far from its neighbors' is misread, and it's found again near
  them). A note that wasn't recorded at a dynamic is between the notes around it (`heldData.js`): of the ways to make a
  recorded note from its neighbors, it's the nearest to the note's recording, by the ear model's distance. It's as loud
  as is between them, too. A wind's or a brass's run is its name's notes, each of them, so its notes' pitches are looked
  for near those (a strong third or fifth harmonic is easily read as the pitch).
  `heldTakes.js <folder>` measures recordings that are each one note (the harmonica's, the whistle's, and the pan
  flute's), and `porgan/takes.js` the pipe organ's. `heldCheck.js` and `heldListen.js` compare a recorded note with its synthesized one.
- The hits - `drums/mix.js` and `drums/run.js` measure the drum kit into `measured.json`, and `hitSurvey.js` and
  `percussion.js` the percussion (`perc` and `latin`). `hitNormalize.js` levels them (`shifts.json`), and
  `drums/synth.js` compares the kit's synthesized hits with their recordings. `mallets/analyze.js` measures the mallets.

The scripts share `dsp.js` (the signal processing), `wav.js`, `ear.js` (the ear model), `pluckedNote.js`, `fades.js`,
`heldNote.js`, and `drums/analyze.js` (the measuring of a note, and of a hit), and `pluckedNotes.js`, `heldData.js`,
and `hitData.js` (the data's rows). A script's work is its `main` function, which is given its arguments and its
context (its folders, its environment, and how it prints, downloads, and runs another program), so that a test can run
it in a folder of its own, with no network and no other program - see `script.js`.

An instrument's module (`lib/instruments/piano.js`) is written by hand, but for its data - a function between the
markers `// <generated pianoData>` and `// </generated pianoData>`, which its pipeline replaces (`splice.js`'s
`spliceData`). The scripts that synthesize a note to check it against its recording import the library through
`lib.js`, which loads every instrument.

- `piano/` and `guitar/` (`glib.js`), `bass/` (`glib.js` - the upright bass), `banjo/` (`blib.js`),
  `ebass/` (the electric bass, the library's `bass`), `harpsi/`, and `harp/` (`pluckedModel.js <folder>`), `eguitar/`
  (`glib2.js`), `pizz/` (`pdata.js`), `sitar/` (`sdata.js`) - the plucked and struck strings (partials and their fades,
  and the knock)
- `pluckedModel.js` - writes a plucked instrument's model, for the instruments that are recorded every few notes or at
  one dynamic (`ebass`, `harp`, and `harpsi`): the library computes each note's measurements from it when the instrument
  is loaded, so the module has only what's recorded
- `cello/`, `viola/` (the string section's violas), `violin/` (`cdata.js`), `sax/` (`sdata.js`), `winds/`
  (`wdata.js` - the winds and the brass), `harmonica/` (`hdata.js`), `whistle/` (`wdata.js`), `panFlute/` (`pdata.js` -
  its vibrato is measured by `vib.js`), `mutedTrumpet/` (`mdata.js`),
  `porgan/` (`pdata.js`) - the held instruments (harmonics, attacks, waver, and noise)
- `drums/`, `perc/`, `latin/` (`latin/dlib.js` writes the drum kit - all three's hits), `mallets/` (`mlib.js`) - the
  hits (tones and noise bands); `hitfix/` - their checks (`check.js` - a hit's lasting noise against its recording's,
  `ghosts.js` - a tone too near a louder one); `guiro/` and
  `timbale/` - their recordings' URLs (`percussion.js latin` measures them), and the guiro's grain check (`grain.js` - its
  scrape's fine envelope, which the measured hit matches without a grain of its own)
- `epiano/` - the electric piano's prototypes (it's computed)
- `steelDrum/` - the steel drum's data, computed (`pdata.js` writes `lib/instruments/steelDrum.js`)
- `bars/` - an experiment: instruments of struck bars built from their physics and voiced from published measurements
  of the sound - the modeled glockenspiel and celesta. No recording is an input - recordings only score a model
  (`score.js`). An instrument's voicing (`bars/data/<instrument>-voicing.json` - its controls' values, each from
  its source, said in `constants.js`; the voicing page, `bars/page/voicing.html`, is a tool to hear them - it was a
  hidden view of the Plunk application's, and is a page of its own: serve the repository's root, `python3 -m
  http.server`, and open `/measure/bars/page/voicing.html`) is its source of truth: `voice.js`
  reads it and the instrument's structure (`bars/data/<instrument>.json`), through the page's own model
  (`bars/voiced.js`), and writes `lib/instruments/<instrument>Model.js` - in a second, byte for byte, without the
  solvers. `structure.js` computes both instruments' structures (the physics - each note's bar's modes, the strike's
  pulses, the radiation, the noise, and the resonator's coupling - with the boundary element method's cache,
  `bem.json`), and prints their voicings' starting values, from physics. It uses `bar.js` (a bar's modes - `eigen.js`, here,
  solves them, and the guitar's neck's - and a mallet's or a felt hammer's contact), `bem.js` (the radiation, by a boundary element method), and `parts.js` (the
  steel's thermoelastic loss, the mallets, and the resonator's walls' losses).
  `constants.js` - every constant, its source, and its status (published, published-sound, derived, or estimated).
  `score.js` - the score: a model's perceptual distance (the ear model's, `ear.js` - the attack, the balance of tones,
  and the decay) from real instruments' takes, note by note and dynamic by dynamic, against the distance between two
  real instruments; it judges, and nothing it finds is fed back into a control
- `strat/` - an experiment: a solid-body electric guitar simulated from its parts and joints, judged by exact cases,
  by published laboratory experiments reproduced like for like, and by published measurements of whole Strats (as tests
  only), every error in hearing's units. Its inputs are properties of parts in isolation (`instruments/strat.json` -
  every part, each constant's value, status, uncertainty, and source); the simulation is the library's engine
  (`lib/instruments/stringModel.js`), and `node workbench.js` runs everything - the exact cases, the benchmarks
  (`benchmarks/`), and the importance and uncertainty tables, each regime's - and logs each run (`runs/`). Its
  pipelines: `plainloss.js` (the plain strings' loss, from an isolated wire's partials), `limits.js` (each string's
  contact limit at each fret, cached - a stronger pluck is refused), and `module.js`, which writes
  `lib/instruments/electricGuitarModel.js` - see `strat/README.md`, and, to resume the work, `strat/PLAN.md`
- `evenness.js` - how evenly the library's instruments play: each note's loudness against the notes around it, by both of a
  sound level meter's measures (its loudest moment, and its whole sound), and the notes that stand out by more than 3 dB
- `render/` - the calibration tools: songs that walk an instrument's range (`calSongs.js`), rendered in headless Chrome
  (`render.js <build>` - with each stream's times, its first block's too; an older build is given its checkout),
  and compared (`aweight.js` - the A-weighted loudness against the old sound, `pops.js` - clicks, `rough.js` -
  flutter); `setgain.js` (here) scales an instrument's or a drum's gain in `lib/synth.js`, and `partTimes.js` times each
  built-in song's parts

The recordings are the University of Iowa Electronic Music Studios' Musical Instrument Samples (unrestricted), and the
Versilian Community Sample Library's, Karoryfer Samples', VSCO 2 Community Edition's, and Sassaby's timbales, a music box, Macsat-Rd's celesta, and timohanes' pan pipe on Freesound (CC0). Only measurements of them are in `lib/instruments/`.
The modeled electric guitar (`strat/`) was once scored against EGFxSet's clean notes (Hegel Pedroza, Gerardo Meza, and
Iran R. Roman, ISMIR 2022 - https://zenodo.org/records/7044411 - CC BY 4.0, https://creativecommons.org/licenses/by/4.0/) - no longer. A preset
is fitted to them (`strat/fit/` - their measurements, `strat/fit/egfxset*.json`, and the preset,
`strat/instruments/presets/egfxset.json`), and nothing of them is in `lib/instruments/`. Another is learned from Karoryfer Samples'
Growlybass, a Jazz bass (CC0 - https://github.com/sfzinstruments/karoryfer.growlybass; `strat/fit/growlybass.json`, and the preset,
`strat/instruments/presets/growlybass.json`), another from Karoryfer Samples' Black And Green Guitars' Gretsch (CC0 -
https://github.com/sfzinstruments/karoryfer.black-and-green-guitars; `strat/fit/gretsch.json`, and the preset,
`strat/instruments/presets/gretsch.json`), another from Karoryfer Samples' Shinyguitar, an archtop, by its microphone and by its pickup (CC0
- https://github.com/sfzinstruments/karoryfer.shinyguitar; `strat/fit/archtop*.json`, and the presets,
`strat/instruments/presets/archtop.json` and `archtopPickup.json`), another from Iowa's guitar, as the library's is
(`strat/fit/splitRuns.js` parts its runs into notes; `strat/fit/classical*.json`, and the preset,
`strat/instruments/presets/classical.json`), and another from EGFxSet's clean notes again (CC BY 4.0, as above: the
notes were measured, and a guitar's losses and response were fitted to them - `strat/fit/heldOut.json`, and the preset,
`strat/instruments/presets/stratocaster.json`). Beside each preset but the two of EGFxSet's notes, what it leaves of each of its
recording's notes (its partials, and its start) is `strat/instruments/presets/*Own.json`. None of them is in `lib/instruments/`.

The bars' scoring references (`bars/references.json` - measured auditory-spectrum profiles, for scoring only; nothing of
them is in `lib/instruments/`) include eleven notes of pjcohen's "Celesta" pack on Freesound
(https://freesound.org/people/pjcohen/packs/23108/ - Celesta_A#3, A#4, C#4, F#4, F#5, F#6, F3, F4, F5, G#3, and G#4),
licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/): their MP3 previews, high-passed and measured
(`bars/score.js`) - its takes whose "source" is "pjcohen". The recordings themselves aren't here.
