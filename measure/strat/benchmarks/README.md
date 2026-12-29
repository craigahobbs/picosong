# Benchmarks

Each file is a published laboratory experiment, reproduced like for like: its paper's own parts and setup (`setup`, an
instrument of its own), what it measured (`measured`), and how (`how`). `tests` names the constants of the instrument
under test that the experiment measures - the same kind of part (a plain steel string's loss, its modulus, the
pickup's circuit): the setup takes those from the instrument (a number: that string's value), and everything else
from the paper. `kind` is the evaluator (`../workbench.js`).

Every error is expressed in hearing's units (`../thresholds.json`): a benchmark agrees where its error is within the
threshold. Where the measurement's own spread (its interval) is wider than the threshold, it can't tell - that's said.

A benchmark whose experiment is one guitar changed in one way only (`zollner-dynamics`: plucked lightly, then
strongly) has no setup of its own: its setup is the instrument under test, set as the paper's (`overrides`), and what
it compares is the change - the instrument's linear parts divide out of it. What the paper didn't measure (the
forces) is its `setupUncertain`, whose ends the run reports. A part that the model doesn't have is no reason to leave
an experiment out - its error is the next job (rule 9).

A benchmark whose measurement is a signal that the run must describe as it describes the model's (`issanchou2018-frets`:
a string's displacement as it strikes frets) has a folder of its own: `node ../fetch.js strat/benchmarks/issanchou2018` fetches the published signals into
its `dl/` (checked by their SHA-256, in its `urls.txt` - they aren't committed), and `measured.js` describes them (`../strike.js`)
into the benchmark's `measured.analysis` - the run reads only that. Where the paper's own simulation is published, it's
described too (`analysisSimulated`) - the model class's reference, which tells an error of the class from an error of
the engine.

A benchmark of a part that's in the instrument file but off (`brauchler2020-plectrum`: the plectrum's mechanics) tests
the part alone, on its paper's setup - its unknowns (the paper's pick's material, length, edge, friction, and speed)
are its setup's constants with ranges, and what the paper measured of the mechanism's own settings (its detachment's
force and direction) fits the settings it didn't give, for every setup the run tries (`../plectrum.js`). A part
is switched on in the guitar only once its benchmark passes. So with a derivation that the main model doesn't use
yet (`fleischer2001-srv-neck`: the neck's modes from its construction, `../neck.js`): its setup has the derived
constant, and its construction's constants with their ranges - the measured guitar's own, as far as the paper states
them - and the measured neck stays the main model's until it passes.

The frets' friction (the fretFriction part - experimental, with the frets) has one, `issanchou2017-friction`: a
string over a point obstacle that touches it at rest, plucked toward the open side and along the obstacle, its
in-plane displacement read from the paper's figure (the curve's own points - the figure isn't here). It's the
coefficient's input check - the coefficient came from it - and the law's test: Coulomb's law has one number, and the
measurement is a decay's whole shape.

The magnets' pull (the magnet part - experimental, `../magnet.js`) has three, from Zollner 4.11. Its magnitude is
one measured value - Fig. 4.49's Alnico-5 single coil's pull on the 0.7 mm reference wire at 2 mm (42 mN) - a
construction choice (`magnetStrength`: magnets differ by grade, size, and age); its shape is the flux law's. The rest of
Fig. 4.49 is labelled both ways: `zollner-magnet-force` (an input check - the measurement the magnitude came from) and
`zollner-magnet-stiffness` (Zollner's differentiation of it - the shape's benchmark). `zollner-magnet-beat` is the
test: the split between the string's two directions (the beat Zollner read from a partial's level) on his own E2 and
Ovation, at 2.5 mm. Each is judged as a partial's frequency's error, in pitch thresholds - `../thresholds.json` has no
threshold for a beat's rate. A case outside the flux law's validated range (2.0 - 3.5 mm - Fig. 4.56's 1 mm) is
recorded as out of range, not judged; one whose distance isn't stated (Fig. 4.54) is recorded with the distance at
which the model gives it.

## Not reproducible like for like

- Pate 2014, the decay per fret (Fig. 12, Fig. 11 but at frets 9 and 12): the per-fret conductance isn't published (Fig. 7
  is a waterfall; Annexe H of his thesis has the replicas' modal frequencies and damping, but not their masses).
- Fleischer & Zwicker 1996, a Stratocaster SRV's dead spots: its admittance is a normalized |Y| measured on a foam table,
  the 2001 conductances are 3.16 times too large in every figure, and its strings are unnamed.
- Zollner 7.7, Fig. 7.66, a Stratocaster's open strings' decays: that guitar's neck and bridge admittances aren't
  published. (It was the wound strings' loss, an input - an assembled instrument's outcome; it's neither now.)
- Barbancho et al. 2012, electric guitars' B: strings and guitars unnamed.
- Zollner 4.11, the magnet's damping (an E2 fundamental 0.70 dB/s without a magnet, 0.78 at 2.5 mm): on a guitar whose
  other losses aren't published - a difference that could be a part's input, not a test.
- Zollner 4.11, the beat's partials' ratio: at 2.5 mm his first partial beats 5.1 times as fast as his third (0.595 and
  0.117 Hz, Figs. 4.53 and 4.56), the model's 3.0 times - a ratio that no magnet's strength changes. Each is within
  the threshold, so it isn't a failure; the ratio has no threshold of its own.
