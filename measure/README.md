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
- `render/` - the calibration tools: songs that walk an instrument's range (`calSongs.js`), rendered in headless Chrome
  (`render.sh`, `timing.sh` - a stream's first block, served by `server.js` with the builds to compare laid out beside
  it), and compared (`aweight.js` - the A-weighted loudness against the old sound, `pops.js` - clicks, `rough.js` -
  flutter); `setgain.py` and `drumgain.py` (here) set a gain in `lib/synth.js`, and `partTimes.js` times each built-in
  song's parts

The recordings are the University of Iowa Electronic Music Studios' Musical Instrument Samples (unrestricted), and the
Versilian Community Sample Library's, Karoryfer Samples', VSCO 2 Community Edition's, and Sassaby's timbales, a music box, Macsat-Rd's celesta, and timohanes' pan pipe on Freesound (CC0). Only measurements of them are in `lib/instruments/`.
