# measure

The pipelines that generate the measured instruments' data in `lib/instruments/` - not part of the library or the
application, and not linted or tested. Each folder downloads its recordings (`urls.txt`, with `fetchall.py`, or its own
script) into a `dl/` folder that isn't kept here, converts them to 44.1 kHz mono float WAVs, measures them, and writes
its instrument's data. The intermediate measurements (`*.json`) are kept, so that the data can be written again without
the recordings.

Every instrument's data is written again, byte for byte, from what's here - a folder has one script that writes its
instrument's data (or a `gen.sh` that runs it), and the copies of other folders' scripts that it was made from are
gone. After changing a pipeline, run it, and check what changed in its module.

An instrument's module (`lib/instruments/piano.js`) is written by hand, but for its data - a function between the
markers `// <generated pianoData>` and `// </generated pianoData>`, which its pipeline replaces (`splice.mjs`'s
`spliceData`). The scripts that synthesize a note to check it against its recording import the library through
`lib.mjs`, which loads every instrument.

- `piano/` (`libwrite.mjs`), `guitar/` (`glib.mjs`), `bass/` (`glib.mjs` - the upright bass), `banjo/` (`blib.mjs`),
  `ebass/` (`gen.sh` - the electric bass, the library's `bass`), `eguitar/` (`glib2.mjs`), `harpsi/` and `harp/`
  (`gen.sh`), `pizz/` (`pdata.mjs`), `sitar/` (`sdata.mjs`) - the plucked and struck strings (partials and their fades,
  and the knock)
- `pluckedModel.mjs` - writes a plucked instrument's model, for the instruments that are recorded every few notes or at
  one dynamic (`ebass/gen.sh`, `harp/gen.sh`, `harpsi/gen.sh`): the library computes each note's measurements from it
  when the instrument is loaded, so the module has only what's recorded
- `cello/`, `viola/` (the string section's violas), `violin/` (`cdata.mjs`), `sax/` (`sdata.mjs`), `winds/` (`gen.sh` -
  the winds and the brass), `harmonica/` (`hdata.mjs`), `whistle/` (`wdata.mjs`), `mutedTrumpet/` (`mdata.mjs`),
  `porgan/` (`pdata.mjs`) - the held instruments (harmonics, attacks, waver, and noise)
- `drums/`, `perc/`, `latin/` (`dlib.mjs` writes the drum kit - all three's hits), `mallets/` (`mlib.mjs`), `hitfix/` -
  the hits (tones and noise bands) and their checks; `guiro/` and
  `timbale/` - their recordings' URLs (`latin/run.mjs` measures them), and the guiro's grain check (`grain.mjs` - its
  scrape's fine envelope, which the measured hit matches without a grain of its own)
- `epiano/` - the electric piano's prototypes (it's computed)
- `steelDrum/` - the steel drum's data, computed (`pdata.mjs` writes `lib/instruments/steelDrum.js`)
- `render/` - the calibration tools: songs that walk an instrument's range (`calSongs.mjs`), rendered in headless Chrome
  (`render.sh`, `timing2.sh`), and compared (`aweight.mjs` - the A-weighted loudness against the old sound, `pops.mjs` -
  clicks); `setgain.py` and `drumgain.py` set a gain in `lib/synth.js`

The recordings are the University of Iowa Electronic Music Studios' Musical Instrument Samples (unrestricted), and the
Versilian Community Sample Library's, Karoryfer Samples', VSCO 2 Community Edition's, and Sassaby's timbales on Freesound (CC0). Only measurements of them are in `lib/instruments/`.
