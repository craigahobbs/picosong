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

## The main model and its experimental parts

A part belongs in the main model only when it passes its isolated validation and the assembled instrument still behaves
physically with it on. The frets don't yet (a hard pluck buzzes for seconds), and the plectrum doesn't, so both are off -
experimental parts, worked on beside the main model. With the frets off, the main model plays only what it plays
honestly: a pluck that could reach a fret is refused (`renderNote` throws), not rendered wrong. Each string's limit at
each fret - the largest pluck that reaches no fret, rendered with the frets on at the player's gesture's range - is the
frets part's `contactLimit` (`limits.mjs`, cached). The playing instrument's ff is a note's limit, and its pp and mf are
in their proportions.

## The regimes

The guitar is finished in three regimes, in order, each reported on its own so that one can't obscure another. Every
benchmark, table row, and construction experiment is tagged with the regime it tests (a benchmark's `regime`).

- **(a) soft** - the string stays clear of the frets, and its stretch is negligible
- **(b) medium** - the pitch glides (the tension's modulation is audible), but nothing touches
- **(c) loud** - the string strikes the frets (the frets part on - experimental)

## The definition of done (per regime)

A regime is done when all of these hold for its notes:

1. Every part-level benchmark of the regime is within its threshold. Counted only as a benchmark: one run with its own
   fitted values (`role` `form`) tests the formula's shape only, and one that's the measurement an input came from
   (`role` `input`) is an input check - neither counts.
2. The assembled-guitar tests of the regime (published measurements of a whole Strat - Zollner's open-string decays,
   say) are within their thresholds. They only judge: a failure starts a search for the part that's wrong (rule 9),
   never a tuning of a constant to it.
3. A value is one of three kinds (the instrument file's constant's `kind`), each treated as its kind:
   - a property of a material or a part: its range isn't audible - or, if it is, the measurement that would settle it
     is stated (the constant's `measurement`, a row of `rig/`'s section 9);
   - a choice of the construction (the neck's modes, the pickups' positions and height, the scale, the string's height
     - `construction`): ours to specify for our guitar, so exempt - each a stated value that a real guitar has. A test
     against someone else's guitar allows for the spread between builds;
   - the player's gesture (the pluck's force, angle, and position, the release, the hand - `gesture`, or status
     `player`): a performance's, so exempt.
4. The construction experiments of the regime move the sound in the expected direction - each one's expected direction
   written down before it's run.
5. The exact cases pass, and the playing resolution is within one threshold of the converged reference.
6. What plays is the model: the playing instrument's notes are within one threshold of the engine's exact path
   (`fidelity.mjs`).
7. The regime's boundary is enforced and tested: a note outside it is refused, and a note at the boundary doesn't touch
   the frets with the frets on.
8. The importance table has been read by rule 10 across the regimes the main model plays: a part stays on if it's
   audible in any of them, and one under hearing in all of them is switched off, and the constants it made matter
   revisited.
9. Render speed fits songs: a song's notes render faster than real time on one core.
10. The pipelines are repeatable byte for byte; no existing instrument's sound changed (every instrument's notes hashed
    before and after); the tests, the lint, and the coverage pass.

## The workbench

`node workbench.mjs` runs the main model - the exact cases, every benchmark of regimes (a) and (b), the importance
table (each part switched off in turn) and the uncertainty table (each constant at its range's ends), each in hearing's
units, and regime (a)'s plain strings' summary - and compares the run with the previous one of the same parts. Each
run is logged in `runs/<time>/` (`report.md`, `results.json`, and `manifest.json` - the hashes of the files that
produced it). Notes are rendered in parallel (`worker.mjs`) and cached by what made them (`cache/notes/`, not kept): a
run with nothing changed renders nothing, and takes minutes.

The experimental parts are each opted into by a flag: `--frets` (regime (c) - its notes and their ensembles, its
benchmarks, the frets' exact cases (10 - 12), and the frets' constants in the uncertainty table) and `--plectrum` (the
plectrum's benchmark, `brauchler2020-plectrum`). Their results are cached by what made them (`cache/results/`, not
kept), so a run that opts in again with nothing of theirs changed doesn't wait on them.

- `instruments/strat.json` - the guitar, declared: its parts (each with an on/off switch), and each part's constants -
  value, unit, status, uncertainty, and source
- `benchmarks/*.json` - each a paper's setup (an instrument of its own) and what it measured, and its `role`: none (a
  part-level benchmark), `form` (run with its own fitted values - the formula's shape only), `input` (the measurement
  an input came from - an input check), or `test` (an assembled guitar's - a judge only); `benchmarks/README.md` lists
  the experiments that can't be reproduced like for like, and why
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
- `limits.mjs` - the main model's contact limits (the frets part's `contactLimit`): each string's, at each fret
- `plainloss.mjs` - the plain strings' internal loss, fitted to the nearest isolated measurement of a plain steel string's
  partials (Zollner's wire on a stone table - `benchmarks/zollner-wire.json`). The plain strings' loss so has no independent
  part-level test: the wire is its input (an input check), the IJLRA frame's strings (Paté 2014, Issanchou 2017) test
  only its formula's shape, each with its own fitted values - the frame's own losses were in theirs, which lose more
  than a whole Strat does - and its only check is the assembled Strats' decays (`zollner-strat-decays`). An isolated
  measurement of a plain guitar string's loss would close it (`rig/`, section 9, row 5)
- `rig/` - the specification of a rigid string bench, and the measurements the model needs next (its section 9)
- `retired/compile/` - the old compile path (the model's notes measured by the electric guitar's pipeline as recordings
  are, and built as a measured instrument), retired: the note format couldn't hold what the model does
