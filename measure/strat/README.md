# strat - a solid-body electric guitar, simulated from its parts

An experiment, not yet an instrument of the library's: a Stratocaster-type solid-body electric guitar simulated from
its parts and their joints, so that its construction - and so its sound - is ours to control.

**Resuming the work? Start with [PLAN.md](PLAN.md)** - what success is (measured, against real guitars), why the work
stalled, the lead to follow first, and the steps in order. This file is the record of what was built and tested.

## The rules of evidence

(As they were while the work below was done. The review of 2026-12-29 found that they had made the published research a
ceiling, and `PLAN.md` changes them for the work to come: real guitars' recordings judge the model, at least two at a time, and
what it doesn't know is learned from them, until derived physics is nearer. The exact cases stand as they are.)

- No recording of a whole instrument is an input or a judge of the physics, the materials, or the validated parts.
  (EGFxSet's notes were a judge once; that scoring is gone.)
- The one exception, a **fitted preset** (`fit/`, since 2026-12-06): a preset of a specific instrument may be fitted to
  a recording of that instrument. Only values classed as construction or build choices, and the player's gesture, may
  be tuned, each within the range a real guitar or player could have; no law, material property, or validated part's
  constant moves. A fitted preset is labelled as fitted, with its recording named, and its split into fitting and
  held-out notes is fixed before it's fitted.
- The judge is controlled experiment: the exact cases (`exact.js`), and published laboratory experiments reproduced
  like for like - each with its paper's own parts and setup, never this guitar's (`benchmarks/`).
- An input is a property of one part in isolation: a material's constant, a string's loss on rigid supports, a pickup's
  measured circuit, a neck's measured modes. A measured outcome of an assembled instrument is a test, never an input.
  Where no isolated measurement exists: a value derived from the part's construction (checked against a measured part
  of its kind), or else the nearest isolated measurement of a similar part, its uncertainty widened to cover the
  difference (status `similar`). Then the uncertainty table decides: a constant whose range moves the output less than
  hearing can detect is settled; one that moves it audibly is a measurement to make.
- Every error and every movement is in hearing's units (`thresholds.json`, `audibility.js`): 1 is the threshold of an
  audible difference, and "right" is within it.
- What to do next is whichever is largest - a benchmark's error, or an uncertain constant's effect on the output. For a
  benchmark's error, first which existing part could be wrong, then whether one is missing.

Its output is the pickup's signal - the direct signal, dry and mono, before any amplifier, room, or stereo placement.

## The main model and its experimental parts

A part belongs in the main model only when it passes its isolated validation and the assembled instrument still behaves
physically with it on. The frets don't yet (a hard pluck buzzes for seconds), the plectrum doesn't, and the magnets'
pull is undecided on its test, so all three are off - experimental parts, worked on beside the main model. With the frets off, the main model plays only what it plays
honestly: a pluck that could reach a fret is refused (`renderNote` throws), not rendered wrong. Each string's limit at
each fret - the largest pluck that reaches no fret, rendered with the frets on at the player's gesture's range - is the
frets part's `contactLimit` (`limits.js`, cached). That's the limit of a pluck at any gesture in range - the worst of
them, the steepest release's. A pluck at the player's own gesture (its release angle and its pluck's position) has
that gesture's own limit, which is higher (`contactLimitPlayed`, of the gesture `contactLimitGesture` - about 1.85 times;
`contactLimitOf` chooses). The playing instrument, whose notes are all plucked at the player's gesture, plucks a note
whose dynamic's force is beyond its played limit at the limit, and makes it louder in the mix by the forces' ratio (its
make-up gain,
`stringModelPluck`) - below the limit the model's level follows its force (exact case 16), so the note is as loud as its
force would make it, with the limit's tone.

## The regimes

The guitar is finished in three regimes, in order, each reported on its own so that one can't obscure another. Every
benchmark, table row, and construction experiment is tagged with the regime it tests (a benchmark's `regime`).

- **(a) soft** - the string stays clear of the frets, and its stretch is negligible
- **(b) medium** - the pitch glides (the tension's modulation is audible), but nothing touches
- **(c) loud** - the string strikes the frets (the frets part on - experimental)

### Regime (c) - its notes (reopened 2026-12-08)

- **The contact's resolution** (2026-12-08; corrected the same day). At the playing resolution - 44.1 kHz, the modes
  to 18 kHz - a strike's energy that would go up the spectrum, far above hearing, where it's lost in milliseconds, is
  held in the audible band by modes that stop at 18 kHz. `issanchou2018-frets`'s bands' rise (re the fundamental's
  band, the mean of the six bands, ensembles of 24), re Issanchou's own simulation of the same experiment, cases
  B / C:

  | The rate, the modes | B (the lighter) | C (every fret struck) |
  |---|---|---|
  | 44.1 kHz, to 18 kHz (the playing resolution) | +4.5 dB | +2.7 dB |
  | twice | +2.7 | +0.5 |
  | four times | +1.8 | +0.1 |
  | eight times | +1.9 | +3.0 |
  | eight times the rate, the modes to 72 kHz | +2.0 | +2.6 |
  | sixteen times the rate, the modes to 72 kHz | +2.2 | +2.7 |
  | eight times, her contact's law (K 1e13) / no tension's modulation | +1.7 / +2.0 | +3.2 / +3.4 |

  - **It's converged from eight times** - so the frets' benchmarks and this regime's notes are rendered at eight
    times the playing resolution, filtered down (the engine's `contactResolution` - an option of `renderNote`, off
    unless it's asked for: the main model, whose notes strike nothing, isn't changed).
  - **What the playing resolution gets wrong: the lighter case, by 2.5 dB (1.2 thresholds); the heavier, nothing in
    the mean** (its bands within 2.5 dB either way). The benchmark at eight times: 5 pass, 11 undecided, none fails,
    of 16 - a median 1.75 and a worst 4.02 (case C's 1 kHz band); at the playing resolution, 4 and 12, 2.48 and 6.78.
  - **A correction.** This note first said four times was converged, and gave the benchmark there: 11 pass, 5
    undecided, a median 0.69. Four times isn't converged for the heavier case - its render sits 2.5 dB under the
    converged one (a dip at two to four times, seen in every run there), which happened to be nearer the
    measurement. The eight-times check that showed it (+2.6) was recorded as "not settled"; sixteen times settles
    it.
  - What's left re her simulation (2 and 3 dB) is a realization's, not the engine's: over the ensemble's 24
    necks (each fret's height moved within its reading step), a neck's six-band mean has a spread of 1.4 dB (B)
    and 3.6 dB (C) - and her simulation, as the measurement, is one neck. Nor is it her contact's law (hers is
    2,500 times stiffer than Hertz's for this string - the same bands), or the tension's modulation (which her
    model hasn't).
  - What it costs: a note with contact renders ten to twenty-five times slower. Before the frets part plays, either
    this is made fast (rule 8) or the playing resolution's error - the lighter case's 2.5 dB - is accepted and said.
- **The long buzz, diagnosed** (2026-12-08 - G3 fret 5, mf and ff, the frets on; nothing built). A pluck that strikes
  nothing as it's released strikes the frets from 0.1 - 0.2 s on, most at 1 - 2 s (twice a period), and its late
  moments are louder with the frets than without (3 - 9 dB at 0.25 - 2.5 s). It isn't the resolution's (four times
  finer: the same strikes). It's the sideways motion's energy - 82% of a pluck's at the default 25 degrees - fed to
  the motion toward the frets by the tension's modulation, once a first strike breaks the plane's symmetry: with the
  normal motion alone, or without the tension's modulation, an ff pluck's strikes die away (their impulse 3.2 mN s in
  the first 20 ms, 0.1 by 0.5 - 1 s, none after); as played they grow (1.9 at first, 7.5 at 0.5 - 1 s).
  - Zollner measured the same mechanism (7.12.2, a Telecaster's frets wired to an analyzer): the fretboard-parallel
    motion "is a kind of energy-storage that only slowly feeds" the normal motion, which "can therefore repeatedly
    generate further string/fret contacts" - contact "may be limited to the first 0.1 s, but may also still occur
    after 1 s", so lightly that it's "merely slight brightening". So late strikes are real; the model's are too
    strong, not wrong in kind.
  - **What the model lacked there: the fret's friction on the sideways motion - built** (2026-12-08; the
    `fretFriction` part, off). A string sliding across a fret it's pressed on loses that motion. Issanchou measured
    it (JSV 2017, Fig. 18 - her string over a point obstacle that touches it at rest, plucked at 45 degrees): the
    sideways motion is gone in 25 ms, falling in steps and nearly linearly - a dry friction's signature - while the
    normal motion goes on for seconds. The part is Coulomb's law on the contact's own normal force (the force that
    stops the string at the fret, where that's less: it sticks) - no force of a rig's, only the pair's coefficient.
    - Exact case 18: the energy the string loses is the friction's work, to 2.5e-12 of it, and the work never rises
      (a point obstacle at an ideal string's middle, and the guitar's frets at three notes - where, with the losses
      off, the friction alone takes all of a pluck's sideways energy within 2 s).
    - `issanchou2017-friction` (like for like; the coefficient's input check, and the law's test - one number, and
      the decay's whole shape): at 0.15 the sideways motion's rms by a period is 100 75 53 37 11% of its first
      (measured 100 70 46 35 12), and its fall to 70 / 50 / 25% is 0.36 / 0.38 / 0.02 decay thresholds from the
      measured. Within the threshold at 0.15 and 0.2; not at 0.12 or 0.25. The same at the playing resolution as at
      eight times it. So the coefficient is 0.15 (`similar` - her string on a metal edge), its range 0.075 to 0.45
      (clean, dry steel on brass).
    - **What it does on the guitar, and doesn't** (frets on, four notes, mf and ff, the contact at four times the
      playing resolution): at ff it takes about half of the late strikes' impulse (G3 fret 5 at 0.5 - 1 s: 5.1 to
      2.6 mN s; E2 fret 5 at 1 - 2 s: 5.4 to 3.0; E4 fret 12 at 0.5 - 1 s: 1.5 to 0.4), and the late moments' level
      over the frets-off note falls 2 - 4 dB on E2 and E4 (8 - 9 to 5 - 6; 9 to 5) but not on G3 (6 - 7 either way).
      At mf, whose strikes are light, it changes almost nothing (G3 fret 5: 1,367 strikes after 0.2 s to 1,226). At
      the range's dry end (0.45) the late impulse is a fifth to a tenth, and the strikes still go on for 2 - 3 s.
      **So the friction is real, and validated, and it is not what ends the long buzz.** It stays off with the
      frets; when regime (c) plays, it plays with it.
    - What's left, then, isn't a loss at the fret. The late strikes are the sideways motion's energy turned toward
      the frets (the tension's modulation, once strikes have taken the pluck out of its plane - with the frets off,
      the motion toward them only decays). The pickup hears the turned motion: on G3 fret 5 mf the motion toward
      the frets has 2.7 times its frets-off energy at 1 s and 7.5 times at 2 s (+4 and +9 dB) - the late moments'
      level's rise (3 - 6 dB) is that, more than the strikes' own sound. How much turns is the existing parts'
      (rule 9): how far apart the two directions' frequencies are (the magnets' split cuts it by half - the
      diagnostic below - and the terminations'), and how much of a pluck is sideways (the player's angle). How much
      should turn needs a magnitude to judge it by: Zollner's 7.12.2 is words, and `zollner-dynamics` is one
      note's bands.
  - `zollner-dynamics` (an assembled guitar's, a judge): 5 of 5 fail still - the model's fundamental rises 10.3 dB
    from the lightest pluck to the strongest (measured 6.5), and its bands at 4 and 6.3 kHz 8 - 12 dB too far. The
    friction moves it under 1.5 dB (4 kHz: 40.7 to 40.3 dB; 6.3 kHz: 40.1 to 39.3; 1 kHz: 13.7 to 12.3) - its error
    isn't the long buzz's. Nor the wound string's contact's stiffness's (a hundredth to ten times: the 4 kHz band 43.2
    to 40.0 dB, the others within 3.4). Its own unknowns move it more than its errors (each alone, the friction on):
    the strongest pluck's force, 5 to 10 N, takes the 4 kHz band from 32.3 to 47.9 dB (measured 32.5) and the
    fundamental's rise from 9.4 to 4.1 (measured 6.5); the release time's low end takes the 4 kHz band to 20.8. What
    no end gives is the 500 Hz band: 6.0 to 13.7, against 16.5. So it judges little until its forces are known - the
    rig's.
- The magnets' pull, as a diagnostic (2026-12-06 - E2 fret 5 mf, its pluck at the player's angle, the frets on; the
  magnet part on and off): it has two effects, opposed.
  - Its split (the motion toward the poles detuned from the motion along the fretboard) cuts the energy fed from the
    sideways motion into the motion toward the frets: by 65% with the frets off and the losses off (the energy
    exchanged between the two directions over 4 s - its swing - 14.3% -> 5.0% of the sideways energy), and by 42% with
    the frets on and the losses off (the energy the motion toward the frets gains above its start, 11.0% -> 6.4%).
  - But the string strikes the frets more (as played: 347 contacts -> 2588 over 4 s; 71 -> 306 after 0.5 s): the
    pull's softening alone - the motion toward the poles, and so toward the frets, larger for the same pluck - raises
    them to 2017, and its static deflection toward the body (tens of micrometres near the pickups, where the high
    frets are) the rest.
  - Without the pull, a pluck's motion in its own plane barely exchanges energy between the directions until the
    frets break its symmetry; with it, the plane turns at the beat and the tension's modulation exchanges energy back
    and forth - smaller, but at once.
- The boundary (the status below): whether regime (b)'s should be no audible contact, rather than no contact - for when
  this regime is reopened.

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
   (`fidelity.js`).
7. The regime's boundary is enforced and tested: a note outside it is refused, and a note at the boundary doesn't touch
   the frets with the frets on.
8. The importance table has been read by rule 10 across the regimes the main model plays: a part stays on if it's
   audible in any of them, and one under hearing in all of them is switched off, and the constants it made matter
   revisited.
9. Render speed fits songs: a song's notes render faster than real time on one core.
10. The pipelines are repeatable byte for byte; no existing instrument's sound changed (every instrument's notes hashed
    before and after); the tests, the lint, and the coverage pass.

## The milestone - the plain strings in regime (a)

As it stands (2026-12-05): the plain strings (G3, B3, E4) in regime (a) are complete to the limit of published evidence.

- Validated:
  - pitch (the exact cases, and `issanchou2017-glide`);
  - stiffness (`issanchou2017-stiffness`);
  - the circuit (`zollner-circuit`);
  - fidelity (what plays is the model - item 6);
  - speed (item 9).
- Accounted for, conditional on the build: the decay (since 2026-12-05 - ledger entries 18 and 19). The string's own
  loss is derived, with no empirical constant: air, and - under hearing on every plain gauge the derivation is checked
  to, so switched off - bending. The terminations are measured parts, each a construction choice with a stated value
  from a real instrument (the neck's modes, Fleischer's; the nut's groove and the saddle, Zollner's), and how a build's
  parts differ is the build spread (the neck's modes' frequencies, the nut's fit, the saddle's seating). The whole-Strat
  decays pass 33 of 34 bands, each guitar at one build within that spread. That isn't an independent validation, and
  can't be for a guitar whose contacts weren't measured: the terminations' values were chosen after the decays showed
  where the model was short, and the spread is where the passes are found. The model's claim is conditional on the
  build - rig rows 6 and 7 (a guitar's own saddles and nut slots, under load) would test it on a specific guitar.
  - The neck's coupling has no decided part-level test: every case where it dominates is undecided over its paper's
    unstated quantities.

Since the milestone (2026-12-06):

- The plain strings' own loss is derived, not fitted: air friction plus a bending loss - Zener's thermoelastic angle,
  by gauge and frequency, plus steel's internal friction from the materials literature, with its range. A string under
  tension strains its material, to first order, only by bending, so it has no loss of its own that's independent of
  frequency: the constant Q once fitted to Zollner's wire (`plainDislocationQ`) was its supports' loss, and it's
  retired (ledger entries 15 and 17). The bending loss is under hearing on every plain gauge to the wire's 0.7 mm (at
  most 0.8 thresholds, a G string of 0.7 mm), so it's off (rule 10 - entry 19), kept for the wire's check.
- A string is its gauge and its material: a plain string's mass and stretch are steel's density and its modulus (a
  table by gauge, Grimes's) times its area; a wound string's are its maker's unit weight and its measured stretch, each
  by gauge over its outer area, and its core a ratio of its gauge. A heavier set is one value (its gauges). Computed
  from the nominal area, the plain .013's stretch is 5% under Grimes's measured EA (his .013's area was larger than its
  nominal), and the plain strings' mass 0.4 - 0.6% over D'Addario's (the handbook's density). A benchmark's string
  keeps its paper's measured mass and stretch.
- A constant declares the range it's validated in (`validated` - one range, or one for each string), from the evidence
  that validates it: the gauges (plain .010 - .017, Grimes's measured moduli; wound .026 - .046, the maker's and Grimes's
  measured strings), the scale (0.645 - 0.656 m - the measured Strat necks'), the action and the relief (Fender's
  specifications, and Zollner's measured Strat), the pickup's height, the nut's fit, and the saddle's seating. The
  instrument file refuses a value outside its range; a variant may mark it unvalidated instead (`unvalidated: 'mark'`)
  - the construction experiments do, and say so (`heavier-strings`, `shorter-scale`).
- The player's values are their own file (`instruments/players/default.json` - the pick's gesture, the release, the
  fretting hand, and how the plectrum is held and moved), named by the instrument file (its `player`) and merged in by
  `instrument.js`. The flat set of values the engine reads is its declared input
  (`lib/instruments/stringModelTypes.js` - Schema Markdown, as the song models are): the module is validated against it
  before it's written, and a test checks that every value the engine reads is declared. A layer above it (a materials
  library, a parts library, presets) resolves to it, without touching the engine.
- The neck's modes from its construction (`neck.js`, `beam.js`) - built, judged like for like, and not adopted: the
  measured neck (`neckModes`, Fleischer's) is still the main model's. The whole guitar as one Timoshenko beam (the
  ash body with its hardware's masses, the bolt-on joint as a rotational spring, the tapered maple neck - a rosewood
  board on a half-elliptical back, its truss rod and frets - and the headstock with its tuners), its woods from the
  materials library and its dimensions and masses construction constants (their `input` is the derivation's, so the
  engine's input is unchanged until a constant is derived). Its benchmark is Fleischer's Stratocaster SRV
  (`fleischer2001-srv-neck`: Fig. 28's operating shapes at 20 points between the bridge and the nut, and the modes'
  frequencies), each mode judged as a string sees it - its frequency by the conductance the model's mode has at the
  measured frequency (a dead spot moved off its note), its shape by the conductance's ratio at each measured point -
  in decay thresholds, over every unstated quantity's ends. 0 pass, 5 fail, 1 undecided: the model's modes are 67,
  241, and 532 Hz against 64, 196.5, and 458, and its nodes sit nearer the nut than the measured ones (the third mode's
  bridge-side node at 43% of the way to the nut, against about 25%). The shear correction (Timoshenko's) was added
  after the first comparison - it lowered the modes by 1 - 4%, not the 20% missing. Diagnosis (rule 9, nothing
  adopted): no unknown at its range's ends, one at a time, closes it. A softer joint (a tenth of the derived stiffness)
  fixes the second mode's shape but drops the first mode to 57 Hz; a body beam at a quarter of its wood's stiffness
  brings the third mode within threshold (460 Hz) but not the second's frequency (224 Hz) - the 1-D body (a uniform
  beam, its width from its mass) is the weakest of the construction's assumptions: a Strat's body has its cutaways
  and its routs (the vibrato's cavity through it, the pickups' under the pickguard) where it meets the neck. Either a
  measurement (the joint's, and the body's stiffness at the pocket - rig row 8) or a body that isn't a beam (asked for
  first - a 3-D body is not to be built without asking) would decide it. Kept as an experimental part that failed its
  benchmark (the owner's choice). For a later attempt (not started): Fleischer's second mode is a coupled pair -
  bending with torsion, at 196.5 and 251.5 Hz - and the beam's one bending mode at 241 Hz falls between them; a beam
  that only bends can't make the pair. The first thing to try is a one-dimensional beam that bends and twists, coupled
  by the headstock's and the body's asymmetry - before any two- or three-dimensional body. The owner lifted the
  restriction on a torsion model for that attempt.
- The magnets' pull (the magnet part, `magnetPulls` - experimental, off; `--magnet`): every pickup's poles pull the
  string toward them, as the square of the flux law's field - F = S a ((Delta + d0) / (Delta + d - z))^4 - deflecting
  it toward the body (under 0.1 mm) and softening its motion toward them, so its two directions split and beat. Its
  shape is the flux law's; its magnitude one measured construction constant (`magnetStrength`, 42 mN - ledger entry
  20). Judged like for like on Zollner's E2 (`zollner-magnet-beat`, at 2.5 mm): the third partial's beat passes (the
  model's 0.171 Hz against 0.117 - 0.11 thresholds), the first partial's is undecided (0.516 Hz against 0.595 - 0.47
  thresholds at the centre, 0.07 - 1.85 over the lone rod's unstated strength); it would pass across the whole range
  if the rod pulled at least 0.83 of Fig. 4.49's pickup (54 mT at 2 mm, within an Alnico-5's 45 - 70). The force and
  the stiffness of Fig. 4.49 pass within the flux law's range (an input check, and the shape's benchmark - the same
  measurement). Not judged: 1 mm (out of range - the model's 2.0 Hz against 4) and Fig. 4.54 (no distance stated -
  the model gives its beat at 0.99 mm). So it stays experimental: the in-range test isn't a pass. Exact case 15 checks
  the rendered splits against the modes' exact shifts (`magnet.js`, within 0.01 cents) and the energy with the pull's
  potential (bounded); `pickups-nearer` (experiments) found the beat rise on every note, most from the neck pickup, but
  not most on the wound strings in hertz (in cents, it is). Rig row 3 has the measurement that would decide it. Its two
  effects on regime (c) are in that regime's notes. The contact limits would fall with the part on. Its importance, switched on (`--magnet`): audible in both regimes - (a) 2.2 (E4) to 11.8 thresholds (E2),
  (b) 3.1 to 11.7 - mostly the pitch (the motion toward the poles detuned), most on the wound strings; so its
  undecided test matters.
- Above 1 kHz the string's terminations are measured parts, each a construction choice with a stated value from a real
  instrument: the saddle's conductance a vibrato Strat's E2 saddle's (Zollner Fig. 7.124, `bridgeTable`), and the
  nut's own a Les Paul's E4 nut groove's (Fig. 7.74, `nutTable` - an open string's; a fretted note's termination is
  the neck's modes at its fret, the hand's damping of them, and its stopped end's own loss - below). A build's are set by two factors on them - the
  saddle's seating (`saddleSeating`) and the nut's fit (`nutFit`), 0.5 - 2 (the spread between builds, and the range
  the instrument file accepts). Below 1 kHz they're as before (Fleischer's hardtail bridge, and the neck's modes).
- The whole-Strat decays pass 44 of 46 bands (33 of 34 before the capo's curves were a test - below), each guitar at
  one build (the neck's modes' frequencies, the nut's fit, and the saddle's seating, each across its spread); at the
  stated values alone (every factor 1) 36 are within the threshold. One that fails - E4's fretboard-normal
  0.6 - 1.2 kHz - fails under every build; its two-dimensional analysis passes, so it's recorded as a question about
  that measurement's analysis. The other is a capo's band (below). The loss budget of the six open curves - what each
  band loses beyond the derived string and Fleischer's joints: 0.15 - 0.7 1/s at 1 - 2 kHz, 0.4 - 0.8 at 2 - 4 kHz, and
  1.1 - 1.6 at 4 - 8 kHz. The nut's table supplies 0.2, 0.3, and 0.4 of it, the saddle's almost none (within 0.04), and
  the rest, up to 1.2 at 4 - 8 kHz, isn't explained at the stated values; it rises with frequency.
- Longitudinal waves aren't a part. If they caused the loss at the high partials, every open plain string would decay
  faster at the same frequencies (3.7 - 4.0 and 7.4 - 8.0 kHz). In Zollner's per-partial decays, 12 of the 22 windows
  predicted have a dip (6.5 by chance), but only 4 of the 12 at the first resonance do, and one of the two saddles on
  the same guitar shows none at either.
- **A fretted note's stopped end** (`stoppedEnd`, 2026-12-07 - ledger entry 22) is derived. A fret pins the string's
  displacement, not its slope: the string goes on past it, and its bending stiffness carries a share of each wave on,
  |t|^2 = k^2 / (k^2 + kappa^2), kappa^2 = k^2 + T / EI - to the finger (or the capo's pad) behind the fret, which
  absorbs it. With the string beyond the fret taking what passes and returning none, each mode's decay follows from
  the stiff string alone - its tension and its bending stiffness, no value of the part's (`stoppedEndRate`; exact
  case 17: within 1.4% of the continued string's exact modes). It grows with the frequency squared, with the string's
  stiffness (G3's is eight times E4's), and up the neck (a shorter string meets its fret more often): on G3 at the 4th
  fret 1.2 1/s at 2 kHz and 4.7 at 4 kHz, where the rest of the note's losses are 0.5 and 0.7. An open note has none
  (its nut's measured conductance is its end's). What isn't derived is the finger: `stoppedEndAbsorption`, the share
  of that reference that what's behind the fret takes - 1, the reference itself (a termination as resistive as the
  string's own wave impedance), its range 0.5 - 2 an assumption (it isn't bounded by 1; rig row 10 would measure it).
  - Its test is Zollner's capo curves (`zollner-strat-decays`, Fig. 7.82: the same Strat's B3 and G3, open and stopped
    by a capo - a test, never an input). Without the part the model's stopped notes decayed 2 - 8.5 times too slowly
    above 1.2 kHz, and slower than its open strings where the measured ones are faster. With it, 11 of the capo's 12
    bands pass, the guitar at one build - whose absorption, anywhere in 0.5 - 2, the data put at 1. The band that
    fails, B3's 0.6 - 1.2 kHz (two partials, 1.8 thresholds), fails under every build: the capo's own doing there
    isn't the stiff string's (not diagnosed).
  - It was found by the first fitted preset (`fit/README.md`): a recorded guitar's fretted notes' partials decayed
    2 - 4 times faster than the model's, more up the neck and most on G3 - which a whole instrument's recording could
    point at, and not judge. Refitted with the part, that preset is a third closer (the spectrum's median 11.4 -> 7.8
    thresholds, the decay's 2.25 -> 1.61), the growth up the neck is gone, and the wound strings' loss angle is off
    its lossy end; the fit runs the absorption to its range's top (2), where it stands in for a loss of another
    shape - not a measurement of a finger.
  - Not modelled: the end's stiffening of the note (its pitch's rise, 1 / (2 kappa L) - 2 to 8 cents - which an open
    string's ends have too, and the saddles' compensation answers); the fretted notes' intonation is a missing part.
  - Its importance: switched off, it moves the fretted notes more than any other part does - up to 41 thresholds
    (G3 at the 12th fret; E4 2.7, B3 9.1, the wound strings 20 - 35). Its absorption's range (0.5 - 2) moves them up to
    9.3 (E2; 7.6 on the plain strings): audible, so the finger's absorption is a measurement to make (rig row 10).
  - The contact limits rose with it (a median 7% - the high partials die sooner, so fewer late contacts).

The milestone's run is kept in `milestones/plain-strings-a/` (`report.md`, `results.json`, `manifest.json`), so its
numbers can be checked without rendering. The ledger below is what the claim is to be read against, and the known
residuals after it are what it doesn't cover. `rig/desk-test.md` is the simplest first-party measurement that would
add a judge.

## The modeled guitar in a song - each string's status

`electricGuitarModel` plays the main model - regimes (a) and (b), the frets part off - so no note is louder than its
contact limit: a note whose dynamic's force is beyond its limit is plucked at the limit and made louder in the mix
(its make-up gain - exact case 16 checks the rule). Its limit is its played one - the player's own gesture's (25
degrees, 9 cm from the bridge), which every note of it is plucked at (2026-12-07; before, the range's worst case).
Each string's status, from the workbench (2026-12-06; the limits 2026-12-07, with the stopped end):

| string | regime (a) - soft | regime (b) - medium, to the contact limit | its own loss | its contact limit, any gesture in range (frets 0 - 20) | its played limit (frets 0 - 20) |
|---|---|---|---|---|---|
| E4 .010 plain | validated - pitch, stiffness, the circuit, fidelity, speed; the decay accounted for, conditional on the build | validated - the glide (`issanchou2017-glide`, 10 of 10) | derived (air; its bending under hearing - off) | 1.35 - 1.86 N | 2.08 - 4.03 N |
| B3 .013 plain | as E4 | as E4 | derived | 1.12 - 1.78 N | 1.72 - 3.82 N |
| G3 .017 plain | as E4 | as E4 | derived | 1.06 - 1.94 N | 1.84 - 4.03 N |
| D3 .026 wound | plays, not validated: its loss is borrowed | plays, not validated: its loss is borrowed | **borrowed** - settled by rig row 9 | 1.09 - 2.08 N | 1.88 - 3.89 N |
| A2 .036 wound | as D3 | as D3 | **borrowed** - rig row 9 | 1.07 - 2.21 N | 2.01 - 4.31 N |
| E2 .046 wound | as D3 | as D3 | **borrowed** - rig row 9 | 0.88 - 1.94 N | 1.45 - 3.38 N |

The wound strings' own loss (`woundLossAngle`, `woundQ` - "similar") is borrowed from the nearest isolated
measurements of other wound strings: Christian's bronze-wound guitar string in vacuum and Issanchou's nickel
round-wound bass string, at their geometric centre. It's the largest part on those strings' open notes (switched off, it moves
them 6 - 37 thresholds; the stopped end is as large on their fretted ones), its range is audible (up to 32 thresholds
on E2), and `fleischer2006-squier`'s cases where it dominates fail (5). Their stiffness rests on `woundCoreRatio` too (its range up to 16 thresholds of inharmonicity
on E2). No isolated guitar wound string's loss is measured; each of the three constants names the measurement that
would settle it - rig row 9: the instrument's own wound strings' partials on rigid supports (each partial's decay, in
both directions, and its frequency), which would replace the borrowed values.

**The limitation.** A soft note is now its own: of the 132 notes (frets 0 - 21), 131 play pp (1.5 N) at its own force
(29 would, by the range's limits; the one that doesn't is E2's 9th fret, at 1.45 N). But nearly every played limit
(1.45 - 4.31 N; a median 2.3 N) is still below the medium pluck's force (mf, 3.5 N): 12 notes play mf at its own force,
and 6 play ff (7.5 N - the 21st fret, which has no fret beyond it). So until regime (c) works, a note's mf and
its ff are both its limit's pluck - about a 2.3 N pluck's tone - raised in the mix. Real players touch the frets briefly at ordinary
strengths without an audible buzz, so "no contact at all" is stricter than real playing - that's why regime (c)
matters for musical use. A question for when it's reopened: whether the boundary should be no audible contact,
rather than no contact.

**In a song.** The modeled guitar plays a whole song: a song's electric guitar voice is played as it
(`songPlayedAs`, in `lib/steps.js` - `{"electricGuitar": "electricGuitarModel"}`; to hear it, the listening page,
`measure/listen.html` - it was a hidden setting of the Plunk application's player), with each voice's notes that
start together fingered on strings of their own (the instrument's voicing - its default fingering) and a new note on a
string stopping the string's note before it. Its render speed (Cranberry Jam Nebula, 234 s,
its guitar voice's 579 notes - 162 on the wound strings; Node, the tests' mock offline context, so the time is the
render's and its notes' synthesis, 2026-12-06):

| | the song's render | its guitar's syntheses | per synthesis - plain strings | per synthesis - wound strings | the slowest | the render's lead over the playback, at its least |
|---|---|---|---|---|---|---|
| `electricGuitarModel` | 4.2 s | 28, 3.8 s | 100 ms | 221 ms | 1.1 s (A3 on the G string, a long note) | 50 s |
| `electricGuitar` (measured) | 0.56 s | 41, 0.09 s | 2 ms | 3 ms | 6 ms | 50 s |

The render keeps far ahead of the playback, and its first note is ready as soon (0.32 s, against 0.27 s). What the
speed costs is the page's responsiveness: the render yields to the page between notes, not within one, so a long
note's synthesis holds the page for up to a second. Not checked here: a browser's own timing (the first block's
arrival, and the page's stalls), which is to be tried with the setting in the published application.

## The ledger of concessions

Every place where a criterion was relaxed, or a classification changed, after a result was seen - each with its
reason, and who decided it (the owner, or Claude - the agent that did the work). A claim that a regime is done is to
be read against this list.

| # | What changed | The result that preceded it | Why | Decided by |
|---|---|---|---|---|
| 1 | The frets part (and the plectrum) switched off; the main model refuses a pluck that would reach a fret (`contactLimit`), and the regimes split (a) / (b) / (c) | A hard pluck buzzed for seconds; the plectrum failed `brauchler2020-plectrum` | A part belongs in the main model only when it passes its isolated validation and the instrument still behaves physically with it on | The owner |
| 2 | Exact case 13 judged at the plucks the main model plays (regime (a)'s 0.5 N and each note's contact limit), not at ff (7.5 N) | It failed at ff (2.26 - 2.63 thresholds) | The main model no longer plays ff - its strongest pluck is the contact limit | Claude, following 1 |
| 3 | `plainLoss`'s source: Zollner's wire on a stone table (`zollner-wire`, an input), not the IJLRA frame's strings | The assembled Strats' decays (`zollner-strat-decays`) were 1.3 - 2.7 times too fast | The IJLRA constant Q (about 5000) alone loses more than a whole Strat's plain strings lose in all - the frame's own losses were in it | Claude (rules 9 and 11); accepted by the owner |
| 4 | `pate2014-isolated` and `issanchou2017` relabelled `form` (run with their own fitted values - the formula's shape only), not counted toward item 1 | With the guitar's constants (after 3) they no longer tested the guitar's loss | They can't separate the string's loss from the frame's | Claude proposed; the owner ruled they're labelled so and not counted |
| 5 | `zollner-wire`, `zollner-fluxlaw`, and `brauchler2020-release` labelled input checks, not counted toward item 1 | The flux law's check failed at 0.5 and 5 mm | Each is the measurement an input came from (the wire's loss; Delta, fitted by Zollner to that grid; the release time) | The owner's rule; applied by Claude |
| 6 | An assembled guitar's test allows for the spread between builds (`zollner-strat-decays`: the neck's modes' frequencies, +-9%) | 28 of 34 within at the model's own neck; the worst, 9.79, G3's fundamental on a neck mode | Zollner's Strats aren't our build - their necks' modes differ. Tightened after the audit: one measured guitar has one neck, so each guitar (a curve's `guitar` - Fig. 7.81's Strat, Fig. 7.77's non-trem Strat, Fig. 7.82's Strat) is judged at one neck scaling for all of its bands, the scaling that most of its bands pass at; a band that passes at some of the tied scalings and fails at others is undecided. The count didn't change (31 pass, 3 fail, 0 undecided) | Claude proposed; the owner adopted it, then tightened it to one scaling per guitar |
| 7 | Three kinds of value; the construction's choices (the neck's modes, the pickups' positions and height, the scale, the action, the relief, the nut's clearance, the volume pot, the cable) exempt from item 3, as the gesture is | Item 3 listed the neck's modes (5.4) and the pickup's position and height as audible ranges | They're ours to specify for our guitar - each a stated value of a real guitar's | The owner |
| 8 | The hand's damping (`handDamping`) classed as the gesture | It was among the constants an audible range would hold to item 3 | It's the player's hand | Claude proposed; the owner agreed |
| 9 | Pate's capo modelled (a mass on the neck at the fret) | `pate2014-coupled` worst 2.28 | Fig. 9 was measured with a capo, which the setup didn't have - like for like | Claude (rule 9) |
| 10 | Fleischer's decays judged as the pickup's signal (both directions of the string's motion, the in-plane conductance Fleischer 2001's rule), over the measurement's unstated quantities; each case labelled by the loss that dominates it (the coupling, or the Squier's own string's loss - not the plain strings') | `fleischer2006-squier` worst 3.92, 11 of 22 within | Fleischer's T30 is the pickup's signal's (Abb. 77); the setup had compared the vertical motion alone, and given the in-plane the vertical's conductance | Claude (rule 9; the owner's "restrict the judgment to what the plain strings need if that separates cleanly") |
| 11 | Undecided cases: a case passes only if it's within the threshold across the whole range of its paper's unstated quantities, fails only if it's beyond it across the whole range, and is otherwise undecided - not evidence | Claude had first counted a case as undecided whenever the measured value was within the model's range over the unknowns (Pate's capo, the hand; Fleischer's pluck direction) - which turned failures into non-failures | Undecided is no evidence either way | Claude extended the rule; the owner tightened it to this |
| 12 | `heavier-strings`'s glide expectation in regime (a) restated (down -> unchanged within hearing's threshold); an "unchanged" expectation is judged by hearing's threshold where the description has one | 5 of 6 notes' glides fell (every glide under 2 cents) | Regime (a) is the soft regime: its glide is under a threshold by definition | The owner ruled the restatement; Claude implemented the threshold |
| 13 | The pickup height the instrument file accepts limited to 2.0 - 3.5 mm (the flux law's validated range); `pickupHeight`'s range's low end raised from 1.6 to 2.0 mm | The flux law's input check failed at 0.5 and 5 mm | The law isn't validated outside that range; a second measurement of the law would be needed to fix it | The owner offered the choice; Claude chose the limit |
| 15 | `plainDislocationQ` (a frequency-independent Q, fitted to Zollner's wire with the loss angle) retired from the string; the plain loss's angle derived (Zener's thermoelastic angle, and steel's friction from the literature); the wire's remaining loss refitted as its supports' - a lossy stiffness, the termination loss's stand-in (`terminationLoss`, rule 11) | The loss budget (`budget.js`): with the constant term off, the whole-Strat decays' unexplained loss rises about as f^1.2 - 1.4 and is the same on every plain string at a frequency - an end conductance's shape, not a stiffness's | No first-order strain of a string under tension but its bending's can give a constant Q; an end of a lossy stiffness does. The stand-in comes from the wire, not from the whole-Strat decays, but its placement (at the terminations) was decided after seeing them: they don't validate it. What would test it: a saddle's and a nut slot's admittance to 8 kHz on a guitar (`rig/`, section 9, row 6), or a plain string's decays on rigid supports of known loss (row 5) | The owner ruled; Claude implemented |
| 16 | The plectrum's test runs at the plectrum's own resolution (32x oversampling), not 8x | After 15, its assertions that a shallower depth plucks with less, and a deeper one harder, failed: at 8x (and 16x) the experimental plectrum's force isn't monotonic in its depth (ff plucked softer than mf at 8x) - before 15 too; they held by chance. (First relaxed - the shallower-depth assertion dropped - then restored at 32x, where both hold.) At 32x no pluck reaches the edge's flat contact (the string leaves over a corner at every pick angle tried, -40 to 25 degrees), so that branch is covered by one 8x pluck whose step overshoots onto it, labelled so | A test of the plectrum at a resolution where it's wrong tests nothing; the plectrum is off, and its own benchmark judges it | Claude |
| 17 | The terminations above 1 kHz: the saddle's conductance a vibrato Strat's E2 saddle's (Zollner Fig. 7.124), the nut's a Les Paul's E4 nut groove's (Fig. 7.74), each by third-octave band, "similar", its range the band's spread widened 2x; the stand-in (`terminationLoss`, 15) removed | The loss budget after 15: the whole-Strat decays' unexplained loss, about an end conductance's shape, at 0.15 - 1.5 1/s | Part-level measurements of the parts the model was short of (rule 9), from other guitars (rule 11). They were chosen after the whole-Strat decays showed where the model was short, so the decays don't independently validate them; rig rows 6 and 7 (each part's admittance under the string's load, to 8 kHz, several specimens) would. The wire's bearings stood in for parts that now have their own measurements, so none of the stand-in is kept: the wire's supports' loss is the wire's alone (`plainloss.js`). In the plane of the fingerboard nothing is measured of either - the normal direction's values (rule 11) | The owner chose the measurements (option 1, and the nut); Claude implemented |
| 18 | The nut's and the saddle's conductances above 1 kHz reclassified as construction choices (stated values from real instruments, as the neck's modes are), with a build's factors on them (`nutFit`, `saddleSeating`: 0.5 - 2 - the spread, and the range the file accepts); the whole-Strat decays judged with the build spread on the nut and the saddle as well as the neck - one build for each measured guitar across all its bands | 30 of 34 bands passed at the stated values; the remainder at high frequencies was much the same on each string, the shape of an end's conductance | Contact losses are a property of the build: how each contact is cut and seated (Zollner: identical saddles differ, p. 7-81; a nut groove's beats came back changed when the string was set in it again, p. 7-72). No part-level spread between specimens is measured - the 2x each way is rule 11's widening. With it 33 of 34 pass, but the decay isn't independently validated, and can't be for a guitar whose contacts weren't measured: the values were chosen after the decays showed the shortfall, and the passes are found within the spread (Fig. 7.77's guitar only with its nut at 2x, the top of the range). The model's claim on the decay is conditional on the build. Rig rows 6 and 7 are the measurements that would test it on a specific guitar | The owner |
| 19 | `plainLoss` (the bending loss) switched off by rule 10, kept for the wire's check | On the instrument's own strings it moved the output 0.4 thresholds at most | Tested at the heaviest plain gauges (E4 to .013", B3 to .018", G3 to .026" and Zollner's wire's 0.7 mm): at most 0.81 thresholds (G3 of 0.7 mm, fret 5) - under hearing across the whole range the derivation is checked to. The instrument file sets no limit on a gauge, so a heavier plain string would need the test again | The owner (the rule); Claude (the test) |
| 20 | The magnets' pull's magnitude a measured construction constant (`magnetStrength`: one Alnico-5 single coil's pull on the reference wire at 2 mm, 42 mN - Zollner's Fig. 4.49; its range 14 - 57 mN, real pickups' magnets' fields at 2 mm, as the field's square), not derived from the flux law alone; the rest of Fig. 4.49 an input check (the force) and the shape's benchmark (its stiffness) - the same measurement, labelled both ways | The pull's shape follows from the flux law (Zollner's B^2 / 2 mu0, its field as 1 / (Delta + d)^2), but its magnitude can't without a new constant | Magnets differ by grade, size, and age: a pickup's pull is a build's choice, as its height is | The owner (option 1) |
| 21 | The magnet's test judged at 2.5 mm only (`zollner-magnet-beat`); Fig. 4.56's 1 mm case recorded as out of range, not judged; Fig. 4.54's beat, whose distance isn't stated, recorded with the distance at which the model gives it; each case as the partial's frequency's error in pitch thresholds | At 1 mm the model's beat is half Zollner's (2.0 Hz against the text's 4 Hz) | The flux law - the pull's shape - is validated only from 2.0 to 3.5 mm (entry 13); no threshold for a beat's rate is in `thresholds.json` | The owner (the range); Claude (the unstated distance, and the units) |
| 22 | A fretted note's stopped end added to the main model (`stoppedEnd`: the stiff string's wave past its fret, absorbed behind it - derived; the absorption, `stoppedEndAbsorption`, 1, its range 0.5 - 2 an assumption), and Zollner's capo curves (Fig. 7.82) moved from "not compared" into `zollner-strat-decays`, the capo's absorption one more of that guitar's build's unknowns (one value for all its bands, across the range); `pate2014-coupled` and `fleischer2006-squier`, whose notes were stopped by a capo or a finger, given the part too (like for like) | The first fitted preset (`fit/README.md`): with every loss at its range's lossy end, a recorded guitar's fretted notes' partials still decayed 2 - 4 times faster than the model's, more up the neck. A whole instrument's recording can't judge the physics, so the part was derived from the string's own law and tested on the capo curves, which were already in hand: 11 of their 12 bands pass, at an absorption of 1 | A fretted note's end had the neck's modes only - nothing stood where an open string has its nut's conductance, and the decays were tested on open strings alone. The capo's curves were set aside when no part could answer them; a derived one now does. The absorption is treated as the build's factors are (one specimen's unknown), which is where the pass is found - not an independent validation of its value. `fleischer2006-squier` goes from 3 failures to 5: its string's estimated loss already decays faster than its measurements (the known residual), and the stopped end's 4 - 5% tips two borderline cases | Claude proposed (rule 9); the owner said to proceed |
| 23 | The frets' benchmarks and regime (c)'s notes rendered at four times the playing resolution (`contactResolution`: 176.4 kHz, the modes to 72 kHz, filtered down); the playing resolution unchanged | `issanchou2018-frets` at the playing resolution: every band's rise above the measurement and above Issanchou's own simulation (4.5 / 2.7 dB, cases B / C); at four times, within 1.8 / 0.1 dB of her simulation | A strike's energy that would leave the audible band can't, with the modes stopped at 18 kHz - a resolution's error, not the contact's law's. Not shown converged for the heavy case (8 times: +2.6 dB again) | Claude (the owner: "do what needs to be done") |
| 24 | The frets' friction on the in-plane motion added as a part (`fretFriction`: Coulomb's law on the contact's own normal force, the coefficient 0.15, 0.075 - 0.45) - off, experimental with the frets | Issanchou 2017, Fig. 18 (a string over a point obstacle, like for like): the in-plane motion gone in 25 ms, in steps, nearly linearly; the model's with the law within 0.4 decay thresholds at 0.15. Exact case 18 | A missing part with a published test of its own (rule 9); it takes half of a hard pluck's late strikes' impulse, and doesn't end them - said in regime (c)'s notes | Claude (the owner: "do what needs to be done") |
| 25 | The contact's converged resolution corrected from four times to eight (`contactResolution`) | Ensembles of 24 at eight and sixteen times the rate, with the modes to 72 and 144 kHz, with Issanchou's contact's law, and without the tension's modulation: all within 0.8 dB of each other; four times 2.5 dB under them in the heavier case | Entry 23 took four times for converged on the lighter case's evidence, and recorded the heavier case's eight-times result as unsettled. `issanchou2018-frets` at eight times: 5 pass, 11 undecided, none fails (entry 23's 11 and 5 were the dip's) | Claude |
| 14 | Rule 10 across the regimes the main model plays (a part stays on if it's audible in any of them) | Three parts were under hearing on the plain strings in (a) | A part is the model's in every regime it plays | The owner |
| 26 | `fleischer2001-srv-neck` (the neck's modes from its construction) opted into by a flag, `--neckBeam`, as the other experimental parts' benchmarks are; a run without it says that it wasn't run | 0 pass, 5 fail, 1 undecided - as before, and unchanged | The part failed the benchmark, and isn't in the guitar (its status since 2026-12-06), and it was 178 of the 201 seconds of a run with every note cached | Claude |

## The known residuals

- `zollner-strat-decays`: since ledger entry 22, 44 of 46 bands pass, each guitar at one build. One that fails is the
  capo's B3 band at 0.6 - 1.2 kHz (1.8 thresholds; under every build at least 1.3): the stopped note's third and
  fourth partials decay faster than the stiff string's wave past the fret explains - something of the capo's own
  (its pad, or its mass on the neck there), not diagnosed. The other,
  E4's fretboard-normal 0.6 - 1.2 kHz (1.17 thresholds), fails under every build of the spread; its two-dimensional
  analysis, of the same pluck, passes (0.44) - a question about that measurement's analysis (Zollner: a beating or a
  bending decay curve makes the fretboard-normal analysis ambiguous, p. 7-82), not a part the model lacks.
- `zollner-strat-decays`: the passes rest on the build spread. Fig. 7.77's non-trem Strat passes all of its bands only
  with its nut at 2x (the top of the nut's fit's range) and its neck at x0.91 - 1.045; Fig. 7.82's Strat - its open and its
  capo's curves together, all but one band - only with its nut at 1.41x - 2x, its neck at x1.06, its saddles at
  0.5 - 0.71x, and its capo's absorption at 1 (4 of the 1,625 builds); Fig. 7.81's at most builds. At the stated values alone (every factor 1),
  B3 at 4.8 - 8 kHz fails on all three of its curves and Fig. 7.82's G3 fundamental fails (on a neck mode). A narrower
  spread - a guitar's nut and saddles measured (rig rows 6 and 7) - could turn them back into failures.
- Two of the three measured guitars pass their decays only with the nut at the lossy end of its range (Fig. 7.77's at
  2x, Fig. 7.82's at 1.41 - 2x): either real nuts are lossier than the one measured value (Zollner's Les Paul's E4
  groove), or a loss at the nut end is still missing. A Strat's nut slots measured under load (rig row 7) would say
  which.
- The saddle's stated conductance is small: across its whole range it moves the decays by a few hundredths of 1/s
  (the `saddle-better-seated` experiment: under hearing). Zollner's vintage saddles halve the high partials' decay
  times (Fig. 7.77) - a saddle that absorbs that much is far beyond 2x of this one's conductance, so the seating's range
  doesn't cover a sheet-metal saddle.
- The neck's coupling has no decided part-level test (11): its formula is checked against the exact modes (exact
  case 9), and the assembled Strats' decays are its only measured check.
- The plain strings' own loss has no independent part-level test (3, 4): the assembled Strats' decays are its only
  check; `rig/`'s row 5 would close it.
- `fleischer2006-squier`'s cases where the Squier's own wound string's loss dominates: 5 fail (3 before the stopped
  end, which adds 4 - 5% to two borderline ones) - Fleischer's estimate of that loss, which his own decays exceed; not
  a part of the plain strings'.
- The stopped end's absorption (`stoppedEndAbsorption`) is the reference's 1, not a measurement: its only test is one
  Shubb capo on one guitar's two plain strings at the 3rd and 4th frets. No finger's is measured, nor a wound
  string's, nor a high fret's - where the part's loss is largest (rig row 10).

## Recorded for later (not built)

- The note synthesis's yielding: a long note's synthesis holds the page for up to a second (the render yields between
  notes, not within one). Before the modeled guitar ships in songs, its synthesis should yield
  within a note, or run off the main thread.

- A fast estimate of the contact limits, checked against the pipeline (`limits.js` - rule 8): required before an
  instrument can be configured inside a song, since the limits are a table that a slow pipeline (minutes on every
  core) computes from every value, and a song's instrument would need its own at load. After the neck and the
  magnet's pull. (A player whose gesture isn't the played limits' has the range's limits - lower, and still honest.
  The engine's "swingAt" is a part of it: a render with the frets off gives the string's swing at each fret, which
  judges contact at any setup - the string height, the relief - without another render; a change of the force, the
  gesture, or the string still needs its own.)
- The saddle's type as a construction choice - sheet metal (vintage) against solid - which the seating factor's range
  doesn't cover (Zollner's vintage saddles halve the high partials' decay times, Fig. 7.77). The measurement that would
  support it: each type's admittance at the string's contact, under the string's load, to 8 kHz, on several saddles of
  each (rig row 6). The saddle built from its construction - its mass, its screws' and the string's contact stiffness,
  the contacts' loss - is for then too, with that measurement as its test.
- Missing parts that the first fitted preset's residual points at (`fit/README.md`, 2026-12-07 - one recording of one
  guitar, so each is a candidate until a part-level measurement says so; none is built):
  - (the stopped end's loss - built 2026-12-07, ledger entry 22);
  - the fretted notes' intonation - the fretting stretch, the ends' stiffening of the note (the stopped end's and the
    saddle's - 1 / (2 kappa L) each), and the saddles' compensation: the model's fretted note is its open string's,
    equal-tempered (the recorded guitar's are 3 - 6 cents sharp of that), so the string height shows in no pitch;
  - the coupling of the string's two directions at its ends (Zollner 7.7.4.1: the nut groove's and the saddle's
    doing, changed by reseating the string - a build's property; the model's two directions don't exchange energy).
    Prototyped against the fitted recording (`fit/README.md`): it explains the scatter of a partial's decay from take
    to take, but not the recording's faster decay - an earlier note here said that it was most of what the refit
    leaves, and that was wrong. Its law is derivable (each end's admittance a 2 x 2 matrix), and a test is in hand
    (Zollner's normal and two-dimensional analyses of one pluck - today `zollner-strat-decays`'s failing open band);
  - the saddles' own loss, saddle by saddle: the fitted recording's plain strings decay nearly twice as fast as the
    model at 0.5 - 2 kHz, on the open notes and at every fret - as an end's conductance, ten times the measured
    saddle's, and outside the seating's range, though Zollner's two specimens of one saddle differ by as much
    (Fig. 7.77 - a judge). One recording can't place it; rig row 6 would;
  - the vibrato bridge as a construction choice (the model's bridge below 1 kHz is a hardtail's; a vibrato Strat's
    saddle's conductance is measured from 100 Hz - `inputs/zollner-saddle.json` - its springs' peaks at 500 - 800 Hz),
    and the neck's conductance at a fret above its fourth mode (a fretted note's end has none above 458 Hz; a beam's
    mean conductance, derived): sized against the recording at 1 - 2 dB/s each at 0.5 - 1 kHz - about half a threshold
    of decay each, so small;
  - the pick's own interaction (the plectrum part, off), and the broadband energy between the partials in a recorded
    note's first half second (not diagnosed).
- Parts with several instances, when the layers are built: the three pickups as three instances of one part (today
  three separately named constants - pickupPosition, pickupPositionMiddle, pickupPositionNeck).

## The workbench

`node workbench.js` runs the main model - the exact cases, every benchmark of regimes (a) and (b), the importance
table (each part switched off in turn) and the uncertainty table (each constant at its range's ends), each in hearing's
units, and regime (a)'s plain strings' summary - and compares the run with the previous one of the same parts. Each
run is logged in `runs/<time>/` (`report.md`, `results.json`, and `manifest.json` - the hashes of the files that
produced it). Notes are rendered in parallel (`worker.js`) and cached by what made them (`cache/notes/`, not kept): a
run with nothing changed renders nothing. A run that completes prunes the cache of every note it
didn't use, so the cache is one run's notes (about 80 MB), not every engine's since. `STRAT_CACHE=<folder>` puts the
caches elsewhere and `STRAT_WORKERS=<n>` sets the workers' count (every core by default - the notes and the contact limits alike;
`STRAT_WORKERS=1` for one core) - a cold run's time is measured so. A cold run (an empty cache,
the contact limits' record verified) takes about a minute and a half on 16 cores (12 performance, 4 efficiency), and one with every note cached 32 s; computing the
contact limits again (`--limits`) adds 184 s on 16 cores (2,290 s of CPU). A
milestone's run is kept with `--milestone=<name>` (`milestones/<name>/`, committed), so that its numbers can be checked
without rendering.

The experimental parts are each opted into by a flag: `--frets` (regime (c) - its notes and their ensembles, its
benchmarks - each rendered at the contact's finer resolution, see the regime's notes - the frets' exact cases
(10 - 12, and the friction's, 18), and the frets' constants in the uncertainty table), `--plectrum` (the
plectrum's benchmark, `brauchler2020-plectrum`), `--magnet` (the magnets' benchmarks), and `--neckBeam` (the neck's modes from
its construction, `fleischer2001-srv-neck`). Their results are cached by what made them (`cache/results/`, not
kept), so a run that opts in again with nothing of theirs changed doesn't wait on them.

- `instruments/strat.json` - the guitar, declared: its parts (each with an on/off switch), and each part's constants -
  value, unit, status, uncertainty, validated range, and source. A status is the value's evidence: `measured`,
  `derived`, `similar`, `player`, `assembled`, or - what was once `specified` - `maker` (a maker's published
  specification), `typical` (typical of the kind of part or material - a handbook's, a standard shape's), or `chosen`
  (our own: a setup's condition, a build's setting, or an estimate where nothing is published, said so). A benchmark's
  setup's unstated or unused values are `chosen`
- `instruments/players/default.json` - the player, merged into the instrument that names it
- `materials.json` - the materials library: each material (steel, nickel silver, acetal, maple) and its properties,
  each with its value, its status, its spread between samples, and its source from the materials literature. An
  instrument's constant refers to a material's property by name (`{"material": "steel", "property": "density"}`), and
  `instrument.js` resolves it - the constant keeps its name, so the engine's input doesn't change
- `benchmarks/*.json` - each a paper's setup (an instrument of its own) and what it measured, and its `role`: none (a
  part-level benchmark), `form` (run with its own fitted values - the formula's shape only), `input` (the measurement
  an input came from - an input check), or `test` (an assembled guitar's - a judge only); `benchmarks/README.md` lists
  the experiments that can't be reproduced like for like, and why
- `thresholds.json` - the published thresholds of audible differences, each with its source
- `instrument.js` - an instrument: a file's spec, its variants (overrides, parts off), and its uncertain constants'
  ends
- `../../lib/instruments/stringModel.js` - the engine, the library's: a stiff string's modes in its two directions
  (their losses - air, the string's own (Valette's form), the bridge's and the neck's admittances (Pate's eq. 20)), the
  pick's force and release, the tension's modulation (Kirchhoff - Carrier) and the stretched string's statics, the
  pickup (its aperture, its flux law, its in-plane sensitivity), and its circuit. The workbench and the playing
  instrument run this one code.
- `module.js` - the playing instrument's data: the instrument file's values and switches, resolved, spliced into
  `lib/instruments/electricGuitarModel.js` (whose notes are the engine's renders)
- `describe.js` - a rendered note's description: its pitch, its glide, its inharmonicity (its modes'), each partial's
  level and decay, and the ear's spectra (ERB bands) from its onset on
- `audibility.js` - two descriptions' differences, and a benchmark's error, in thresholds
- `yardstick.js` - how far a note is from a real guitar's recorded note: as it's heard (the ear model's distance, which judges the
  library's measured instruments, too), its partials' levels and fades, and its loudness in time
- `exact.js` - the exact cases: an ideal and a stiff string's modes, energy's conservation, a known loss's decay, the
  circuit, reciprocity, the stretched string's statics, the joints' perturbation against a coupled string's exact
  modes, the stopped end against a continued string's exact modes
- `audit.js` - the energy audit: each loss mechanism's share of the energy that a note loses, by string
- `fidelity.js` - what plays against the engine's exact path (rule 8: a fast version is used only where a test shows it
  agrees with the exact one) - each played note against the exact render of it, in hearing's units
- `takes.js` - the goal's measure (`PLAN.md`): two plucks of a real note against each other, and the measured and the modeled
  guitars against them, by the yardstick -> `takes/takes.json` (the recordings aren't kept: `node ../fetch.js strat/takes` downloads them) -
  or another instrument's: `node takes.js growlybass`, `archtop`, `archtopPickup`, or `classical`
- `benchmark.js` - the benchmarks' evaluators, one for each kind of experiment, and a case's verdict
- `strike.js` - a signal benchmark's description: a recorded displacement (WAV), its fundamental traced over time
  (`glide`), and its analyzer band levels over a span (`bands`) - the same for the model's
- `experiments.js` - the construction experiments (`instruments/experiments/*.json` - each one change of the instrument,
  its expected directions written before it's run, and what was found): their notes against the instrument's ->
  `experiments.md`
- `rig/desk-test.md` - the simplest first-party measurement: a whole guitar on a desk, plucked by breaking wire
- `limits.js` - the main model's contact limits: each string's, at each fret - at any gesture in range (the frets
  part's `contactLimit`), and at the player's own gesture (`contactLimitPlayed`, `contactLimitGesture` - the playing
  instrument's); kept as committed records, `limits.json`
  and `limitsPlayed.json` (the limits, and the hash of the inputs that produced them - the engine's source, the
  instrument's resolved values but the limits, and the method's constants), verified on each run, and computed again
  only when an input changes or on request (`--limits`)
- `plainloss.js` - the plain strings' own loss (derived: air, and bending - Zener's angle and steel's friction)
  checked against the nearest isolated measurement of a plain steel string's partials (Zollner's wire on a stone
  table - `benchmarks/zollner-wire.json`), and the loss that's left - its supports', a lossy stiffness - fitted (the
  wire's own). The wire caps steel's friction angle: at its range's top
  (3e-4) the wire's bending alone loses more than the wire does. An isolated measurement of a plain guitar string's
  loss on supports of known loss would test the derivation (`rig/`, section 9, row 5)
- `terminations.js` - the saddle's and the nut's conductances above 1 kHz (`bridgeTable`, `nutTable`), by third-octave
  band, from Zollner's measured curves (`inputs/zollner-saddle.json`, `inputs/zollner-nut.json` - each read exactly
  from its figure's vector path)
- `rig/` - the specification of a rigid string bench, and the measurements the model needs next (its section 9)
