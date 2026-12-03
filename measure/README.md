# measure

The pipelines that generate the measured instruments' data in `lib/instruments/` - not part of the library or the
application, and not linted or tested. Each folder downloads its recordings (`urls.txt`, with `fetchall.py`, or its own
script) into a `dl/` folder that isn't kept here, converts them to 44.1 kHz mono float WAVs, measures them, and writes
its instrument's data. The intermediate measurements (`*.json`) are kept, so that the data can be written again without
the recordings.

An instrument's module (`lib/instruments/piano.js`) is written by hand, but for its data - a function between the
markers `// <generated pianoData>` and `// </generated pianoData>`, which its pipeline replaces (`splice.mjs`'s
`spliceData`). The scripts that synthesize a note to check it against its recording import the library through
`lib.mjs`, which loads every instrument.

- `piano/`, `guitar/`, `bass/`, `banjo/`, `ebass/`, `eguitar/`, `harpsi/`, `harp/`, `pizz/`, `sitar/` - the plucked and struck
  strings (partials and their fades, and the knock)
- `pluckedModel.mjs` - writes a plucked instrument's model, for the instruments that are recorded every few notes or at
  one dynamic (`ebass/gen.sh`, `harp/gen.sh`, `harpsi/gen.sh`): the library computes each note's measurements from it
  when the instrument is loaded, so the module has only what's recorded
- `cello/`, `viola/`, `violin/`, `sax/`, `winds/`, `harmonica/`, `whistle/`, `mutedTrumpet/`, `porgan/` - the held instruments (harmonics, attacks,
  waver, and noise)
- `drums/`, `perc/`, `latin/`, `mallets/`, `hitfix/` - the hits (tones and noise bands) and their checks; `guiro/` and
  `timbale/` - their recordings' URLs (`latin/run.mjs` measures them), and the guiro's grain check (`grain.mjs` - its
  scrape's fine envelope, which the measured hit matches without a grain of its own)
- `epiano/` - the electric piano's prototypes (it's computed)
- `steelDrum/` - the steel drum's data, computed (`pdata.mjs` writes `lib/instruments/steelDrum.js`)
- `render/` - the calibration tools: songs that walk an instrument's range (`calSongs.mjs`), rendered in headless Chrome
  (`render.sh`, `timing2.sh`), and compared (`aweight.mjs` - the A-weighted loudness against the old sound, `pops.mjs` -
  clicks); `setgain.py` and `drumgain.py` set a gain in `lib/synth.js`

The recordings are the University of Iowa Electronic Music Studios' Musical Instrument Samples (unrestricted), and the
Versilian Community Sample Library's, Karoryfer Samples', VSCO 2 Community Edition's, and Sassaby's timbales on Freesound (CC0). Only measurements of them are in `lib/instruments/`.
