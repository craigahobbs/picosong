# measure

The pipelines that generate the measured instruments' data in `lib/instruments/` - not part of the library or the
application, and not linted or tested. Each folder downloads its recordings (`urls.txt`, with `fetchall.py`, or its own
script) into a `dl/` folder that isn't kept here, converts them to 44.1 kHz mono float WAVs, measures them, and writes
its instrument's data. The intermediate measurements (`*.json`) are kept, so that the data can be written again without
the recordings.

Every instrument's data is written again, byte for byte, from what's here - a folder has one script that writes its
instrument's data (or a `gen.sh` that runs it). The steps before it are the folder's, too: the plucked instruments'
recordings are measured (`analyzeAll.js`, or `analyze.js`) into `raw.json` and fitted (`gmodel.js build`) into
`model.json`, and the winds' are found and surveyed into each one's `notes.json` (`winds/all.sh`). A step that reads its
folder's files is a copy in each folder that has it; the DSP helpers (`dsp.js`) and the ear model (`ear.js`) are
shared. After changing a pipeline, run it, and check what changed in its module.

An instrument's module (`lib/instruments/piano.js`) is written by hand, but for its data - a function between the
markers `// <generated pianoData>` and `// </generated pianoData>`, which its pipeline replaces (`splice.js`'s
`spliceData`). The scripts that synthesize a note to check it against its recording import the library through
`lib.js`, which loads every instrument.

- `piano/` (`libwrite.js`), `guitar/` (`glib.js`), `bass/` (`glib.js` - the upright bass), `banjo/` (`blib.js`),
  `ebass/` (`gen.sh` - the electric bass, the library's `bass`), `eguitar/` (`glib2.js`), `harpsi/` and `harp/`
  (`gen.sh`), `pizz/` (`pdata.js`), `sitar/` (`sdata.js`) - the plucked and struck strings (partials and their fades,
  and the knock)
- `pluckedModel.js` - writes a plucked instrument's model, for the instruments that are recorded every few notes or at
  one dynamic (`ebass/gen.sh`, `harp/gen.sh`, `harpsi/gen.sh`): the library computes each note's measurements from it
  when the instrument is loaded, so the module has only what's recorded
- `cello/`, `viola/` (the string section's violas), `violin/` (`cdata.js`), `sax/` (`sdata.js`), `winds/` (`gen.sh` -
  the winds and the brass), `harmonica/` (`hdata.js`), `whistle/` (`wdata.js`), `panFlute/` (`pdata.js` -
  its recordings are fetched by `fetch.sh`, and its vibrato measured by `vib.js`), `mutedTrumpet/` (`mdata.js`),
  `porgan/` (`pdata.js`) - the held instruments (harmonics, attacks, waver, and noise)
- `drums/`, `perc/`, `latin/` (`latin/dlib.js` writes the drum kit - all three's hits), `mallets/` (`mlib.js` - the celesta's
  recordings are fetched by `mallets/celesta/fetch.sh`) - the
  hits (tones and noise bands); `hitfix/` - their checks (`check.js` - a hit's lasting noise against its recording's,
  `ghosts.js` - a tone too near a louder one); `guiro/` and
  `timbale/` - their recordings' URLs (`latin/run.js` measures them), and the guiro's grain check (`grain.js` - its
  scrape's fine envelope, which the measured hit matches without a grain of its own)
- `epiano/` - the electric piano's prototypes (it's computed)
- `steelDrum/` - the steel drum's data, computed (`pdata.js` writes `lib/instruments/steelDrum.js`)
- `bars/` - an experiment: instruments of struck bars built from their physics and voiced from published measurements
  of the sound - the modeled glockenspiel and celesta. No recording is an input - recordings only score a model
  (`score.js`). An instrument's voicing (`bars/data/<instrument>-voicing.json` - its controls' values, each from
  its source, said in `constants.js`; the voicing page, `bars/page/voicing.html`, is a tool to hear them - it was a
  hidden view of the Plunk application's, and is a page of its own: serve the repository's root, `python3 -m
  http.server`, and open `/measure/bars/page/voicing.html`) is its source of truth: `voice.js
  <instrument>` reads it and the instrument's structure (`bars/data/<instrument>.json`), through the page's own
  model (`bars/voiced.js` - its test is `node --test measure/bars/voiced.test.js`), and writes `lib/instruments/<instrument>Model.js` - in a second, byte for byte, without
  the solvers. `structure.js <instrument>` computes the structure (the physics - each note's bar's modes, the strike's
  pulses, the radiation, the noise, and the resonator's coupling - minutes, from the boundary element method's cache,
  `bem.json`), and the voicing's starting values, from physics, when there's no voicing (or with `--start`).
  `constants.js` - every constant, its source, and its status (published, published-sound, derived, or estimated).
  `score.js` - the score: a model's perceptual distance (the ear model's, `ear.js` - the attack, the balance of tones,
  and the decay) from real instruments' takes, note by note and dynamic by dynamic, against the distance between two
  real instruments; it judges, and nothing it finds is fed back into a control. The research
  tools, which the pipeline doesn't need: `bar.js` (a bar's modes, and a mallet's or a felt hammer's contact), `bem.js`
  (the radiation, by a boundary element method, and its checks), `instrument.js` (a note's model), `compare.js` (a
  model against the measured instrument's takes - for diagnosis, neither a pass nor a fail), `validate.js` (the
  mallets' measurement pipeline run on a model's synthesized hits, against the data that made them), and `bdata.js`
  (the old, unvoiced pipeline - don't run it: it would overwrite the voiced modules)
- `strat/` - an experiment: a solid-body electric guitar simulated from its parts and joints, judged by exact cases,
  by published laboratory experiments reproduced like for like, and by published measurements of whole Strats (as tests
  only), every error in hearing's units. Its inputs are properties of parts in isolation (`instruments/strat.json` -
  every part, each constant's value, status, uncertainty, and source); the simulation is the library's engine
  (`lib/instruments/stringModel.js`), and `node workbench.js` runs everything - the exact cases, the benchmarks
  (`benchmarks/`), and the importance and uncertainty tables, each regime's - and logs each run (`runs/`). Its
  pipelines: `plainloss.js` (the plain strings' loss, from an isolated wire's partials), `limits.js` (each string's
  contact limit at each fret, cached - a stronger pluck is refused), and `module.js`, which writes
  `lib/instruments/electricGuitarModel.js` - see `strat/README.md`
- `render/` - the calibration tools: songs that walk an instrument's range (`calSongs.js`), rendered in headless Chrome
  (`render.sh`, `timing.sh` - a stream's first block, served by `server.js` with the builds to compare laid out beside
  it), and compared (`aweight.js` - the A-weighted loudness against the old sound, `pops.js` - clicks, `rough.js` -
  flutter); `setgain.py` and `drumgain.py` (here) set a gain in `lib/synth.js`, and `partTimes.js` times each built-in
  song's parts

The recordings are the University of Iowa Electronic Music Studios' Musical Instrument Samples (unrestricted), and the
Versilian Community Sample Library's, Karoryfer Samples', VSCO 2 Community Edition's, and Sassaby's timbales, a music box, Macsat-Rd's celesta, and timohanes' pan pipe on Freesound (CC0). Only measurements of them are in `lib/instruments/`.
The modeled electric guitar (`strat/`) was once scored against EGFxSet's clean notes (Hegel Pedroza, Gerardo Meza, and
Iran R. Roman, ISMIR 2022 - https://zenodo.org/records/7044411 - CC BY 4.0, https://creativecommons.org/licenses/by/4.0/) - no longer: their measurements and scores
are kept in `strat/retired/`, unused, and nothing of them is in `lib/instruments/`.

The bars' scoring references (`bars/references.json` - measured auditory-spectrum profiles, for scoring only; nothing of
them is in `lib/instruments/`) include eleven notes of pjcohen's "Celesta" pack on Freesound
(https://freesound.org/people/pjcohen/packs/23108/ - Celesta_A#3, A#4, C#4, F#4, F#5, F#6, F3, F4, F5, G#3, and G#4),
licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/): their MP3 previews, high-passed and measured
(`bars/score.js`) - its takes whose "source" is "pjcohen". The recordings themselves aren't here.
