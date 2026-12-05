# strat - a solid-body electric guitar, simulated from its parts

An experiment, not yet an instrument of the library's: a Stratocaster-type solid-body electric guitar simulated from
its parts and their joints, so that its construction - and so its sound - is ours to control.

## The rules of evidence

- No recording of a whole instrument is an input or a judge. (EGFxSet's notes - set A - and the sealed sets are kept,
  unused: `retired/` has the scoring that used them.)
- The judge is controlled experiment: the exact cases (`exact.mjs`), and published laboratory experiments reproduced
  like for like - each with its paper's own parts and setup, never this guitar's (`benchmarks/`).
- An input is a property of one part in isolation: a material's constant, a string's loss on rigid supports, a pickup's
  measured circuit, a neck's measured modes. A measured outcome of an assembled instrument is a test, never an input.
  Where no isolated measurement exists: a value derived from the part's construction (checked against a measured part
  of its kind), or else the nearest isolated measurement of a similar part, its uncertainty widened to cover the
  difference (status `similar`). Then the uncertainty table decides: a constant whose range moves the output less than
  hearing can detect is settled; one that moves it audibly is a measurement to make.
- Every error and every movement is in hearing's units (`thresholds.json`, `audibility.mjs`): 1 is the threshold of an
  audible difference, and "right" is within it.
- What to do next is whichever is largest - a benchmark's error, or an uncertain constant's effect on the output. For a
  benchmark's error, first which existing part could be wrong, then whether one is missing.

Its output is the pickup's signal - the direct signal, dry and mono, before any amplifier, room, or stereo placement.

## The workbench

`node workbench.mjs` runs everything - the exact cases, every benchmark, the importance table (each part switched off
in turn) and the uncertainty table (each constant at its range's ends), each in hearing's units - and compares the run
with the previous one. Each run is logged in `runs/<time>/` (`report.md`, `results.json`, and `manifest.json` - the
hashes of the files that produced it). Notes are rendered in parallel (`worker.mjs`) and cached by what made them
(`cache/notes/`, not kept): a run with nothing changed renders nothing.

- `instruments/strat.json` - the guitar, declared: its parts (each with an on/off switch), and each part's constants -
  value, unit, status, uncertainty, and source
- `benchmarks/*.json` - each a paper's setup (an instrument of its own) and what it measured; `benchmarks/README.md`
  lists the experiments that can't be reproduced like for like, and why
- `thresholds.json` - the published thresholds of audible differences, each with its source
- `instrument.mjs` - an instrument: a file's spec, its variants (overrides, parts off), and its uncertain constants'
  ends
- `../../lib/instruments/stringModel.js` - the engine, the library's: a stiff string's modes in its two directions
  (their losses - air, the string's own (Valette's form), the bridge's and the neck's admittances (Pate's eq. 20)), the
  pick's force and release, the tension's modulation (Kirchhoff - Carrier) and the stretched string's statics, the
  pickup (its aperture, its flux law, its in-plane sensitivity), and its circuit. The workbench and the playing
  instrument run this one code.
- `module.mjs` - the playing instrument's data: the instrument file's values and switches, resolved, spliced into
  `lib/instruments/electricGuitarModel.js` (whose notes are the engine's renders)
- `describe.mjs` - a rendered note's description: its pitch, its glide, its inharmonicity (its modes'), each partial's
  level and decay, and the ear's spectra (ERB bands) from its onset on
- `audibility.mjs` - two descriptions' differences, and a benchmark's error, in thresholds
- `exact.mjs` - the exact cases: an ideal and a stiff string's modes, energy's conservation, a known loss's decay, the
  circuit, reciprocity, the stretched string's statics, the joints' perturbation against a coupled string's exact
  modes; and the energy audit
- `fidelity.mjs` - what plays against the engine's exact path (rule 8: a fast version is used only where a test shows it
  agrees with the exact one) - each played note against the exact render of it, in hearing's units
- `strike.mjs` - a signal benchmark's description: a recorded displacement (WAV), its fundamental traced over time
  (`glide`), and its analyzer band levels over a span (`bands`) - the same for the model's
- `experiments.mjs` - the construction experiments (`instruments/experiments/*.json` - each one change of the instrument,
  its expected directions written before it's run, and what was found): their notes against the instrument's ->
  `experiments.md`
- `rig/` - the specification of a rigid string bench, and the measurements the model needs next (its section 9)
- `retired/compile/` - the old compile path (the model's notes measured by the electric guitar's pipeline as recordings
  are, and built as a measured instrument), retired: the note format couldn't hold what the model does
