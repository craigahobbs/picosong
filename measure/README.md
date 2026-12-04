# measure

The pipelines that generate the measured instruments' data in `lib/instruments/` - not part of the library or the
application, and not linted or tested. Each folder downloads its recordings (`urls.txt`, with `fetchall.py`, or its own
script) into a `dl/` folder that isn't kept here, converts them to 44.1 kHz mono float WAVs, measures them, and writes
its instrument's data. The intermediate measurements (`*.json`) are kept, so that the data can be written again without
the recordings.

Every instrument's data is written again, byte for byte, from what's here - a folder has one script that writes its
instrument's data (or a `gen.sh` that runs it). The steps before it are the folder's, too: the plucked instruments'
recordings are measured (`analyzeAll.mjs`, or `analyze.mjs`) into `raw.json` and fitted (`gmodel.mjs build`) into
`model.json`, and the winds' are found and surveyed into each one's `notes.json` (`winds/all.sh`). A step that reads its
folder's files is a copy in each folder that has it; the DSP helpers (`dsp.mjs`) and the ear model (`ear.mjs`) are
shared. After changing a pipeline, run it, and check what changed in its module.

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
  the winds and the brass), `harmonica/` (`hdata.mjs`), `whistle/` (`wdata.mjs`), `panFlute/` (`pdata.mjs` -
  its recordings are fetched by `fetch.sh`, and its vibrato measured by `vib.mjs`), `mutedTrumpet/` (`mdata.mjs`),
  `porgan/` (`pdata.mjs`) - the held instruments (harmonics, attacks, waver, and noise)
- `drums/`, `perc/`, `latin/` (`latin/dlib.mjs` writes the drum kit - all three's hits), `mallets/` (`mlib.mjs` - the celesta's
  recordings are fetched by `mallets/celesta/fetch.sh`) - the
  hits (tones and noise bands); `hitfix/` - their checks (`check.mjs` - a hit's lasting noise against its recording's,
  `ghosts.mjs` - a tone too near a louder one); `guiro/` and
  `timbale/` - their recordings' URLs (`latin/run.mjs` measures them), and the guiro's grain check (`grain.mjs` - its
  scrape's fine envelope, which the measured hit matches without a grain of its own)
- `epiano/` - the electric piano's prototypes (it's computed)
- `steelDrum/` - the steel drum's data, computed (`pdata.mjs` writes `lib/instruments/steelDrum.js`)
- `render/` - the calibration tools: songs that walk an instrument's range (`calSongs.mjs`), rendered in headless Chrome
  (`render.sh`, `timing.sh` - a stream's first block, served by `server.mjs` with the builds to compare laid out beside
  it), and compared (`aweight.mjs` - the A-weighted loudness against the old sound, `pops.mjs` - clicks, `rough.mjs` -
  flutter); `setgain.py` and `drumgain.py` (here) set a gain in `lib/synth.js`, and `partTimes.mjs` times each built-in
  song's parts

The recordings are the University of Iowa Electronic Music Studios' Musical Instrument Samples (unrestricted), and the
Versilian Community Sample Library's, Karoryfer Samples', VSCO 2 Community Edition's, and Sassaby's timbales, a music box, Macsat-Rd's celesta, and timohanes' pan pipe on Freesound (CC0). Only measurements of them are in `lib/instruments/`.
