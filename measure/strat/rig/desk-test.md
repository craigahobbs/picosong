# A desk test of a whole guitar - measurement procedure

The simplest first-party measurement: an inexpensive Strat-type guitar with new strings of a stated make, on a table,
recorded direct through an audio interface, and plucked by a wire that breaks under a known force. One person, at a
desk, in an afternoon. This is a procedure, not a record of a measurement. Nothing in the workbench depends on it yet.

Under the rules of evidence (`../README.md`), a whole-instrument recording is never an input. These recordings only
judge, as Zollner's do. They differ from Zollner's in three ways:

- the guitar's construction is measured, so only its neck's modes are left to the spread between builds;
- every condition is repeated, so the measurement's own scatter is known;
- the pluck's force is known, so the glide can be tested against it.

Values marked **est.** are my estimates. The workbench's numbers come from `../instruments/strat.json`.

## What to buy

| Item | Why | Approx. cost |
|---|---|---|
| A hardtail Strat-type guitar, e.g. a Squier Sonic Stratocaster HT | Hardtail, like the model's bridge (no vibrato springs, which add maxima at 500 - 800 Hz on a trem Strat - Zollner Fig. 7.124). A Squier, like the guitar whose pickup positions the model uses (Mohamad, Dixon & Harte) | $200 - 250 est. |
| Two sets of D'Addario EXL110 (10 - 46) | The model's gauges (.010, .013, .017 plain). A spare set covers a broken string | $8 each est. |
| An audio interface with a Hi-Z instrument input of at least 1 MΩ, e.g. a Focusrite Scarlett Solo | The model's load is 1 MΩ (`inputR`). Record at 24-bit, 44.1 kHz, as the model renders | $120 est. |
| A 3 m instrument cable of known capacitance, e.g. Mogami W2524 at 130 pF/m | The model's cable (`cable`, 390 pF) | $25 est. |
| Enamelled copper magnet wire, 44, 42, and 40 AWG (pickup-winding wire, small spools) | The wire-break pluck: 44 AWG breaks at about 0.4 N, 42 AWG at about 0.7 N, 40 AWG at about 1.1 N **est.** (copper's tensile strength times the area - the calibration below measures it) | $15 - 25 a spool est. |
| A kitchen scale with 0.1 g resolution, a small paper cup, a syringe or dropper, and a hook | Calibrating the wire's breaking force | $15 est. |
| A Shubb C1 capo | The fretted notes (Zollner's Fig. 7.82 used a Shubb). Weigh it: a capo is a mass on the neck (as in Paté's setup) | $45 est. |
| A digital caliper (0.01 mm), a steel rule (0.5 mm), feeler gauges, and a multimeter | The construction measurements | $40 est. (often at hand) |
| Two blocks of soft foam, about 5 cm thick; felt or cloth strips; low-tack tape | The support, and damping the strings that aren't plucked | at hand |

Total: about $500 est., the guitar about half of it.

## Setting up (about 45 minutes)

1. String the guitar with a new EXL110 set. Stretch each string by hand, tune it to standard pitch (E4 329.63, B3
   246.94, G3 196.00 Hz) with a tuner, and let it settle for 30 minutes. Retune before each block of plucks.
2. Measure and write down the construction (the model's `construction` values, set to this guitar's for the
   comparison - never fitted):
   - each plain string's length, saddle to nut (the steel rule);
   - the action at the 17th fret, from the string's bottom to the fret's top (feeler gauges);
   - the clearance over the first fret;
   - the bridge pickup's distance from each plain string's saddle, and its height under the 1st and the 6th string
     (the caliper's depth rod);
   - each plain string's gauge (the caliper, three places, mean);
   - the capo's mass (the kitchen scale);
   - the pickup's DC resistance at the output jack with the bridge pickup selected, volume full (the multimeter).
3. Lay the guitar on its back on the two foam blocks, one under each bout of the body, with the neck and the headstock
   unsupported. That leaves the neck free, as the model's beam is (pinned at the bridge, free at the head). Photograph
   it; the support is a stated condition of the test.
4. Damp the five strings that aren't being plucked with a felt strip woven under them between the nut and the first
   fret, clear of the plucked string. Move it for each string.
5. Select the bridge pickup and set volume and tone full. Connect the 3 m cable to the interface's instrument input.
   Turn off any processing (direct monitoring is fine). Set the gain so that a 40 AWG pluck of the open G3 peaks near
   -12 dBFS, and leave it there for the whole session.
6. Mark the pluck point on a strip of low-tack tape on the pickguard: 9.0 cm from the saddle's witness point, the
   model's `pluckPosition`.
7. Record 10 s of silence, with everything connected and the guitar damped: the noise floor.

## Calibrating the wire (about 30 minutes)

The pluck's force is the force at which the wire breaks. Calibrate it with the same kind of bend as on the string:

1. Clamp a spare .013" string (from the second set) taut between two fixed points.
2. Loop a 15 cm piece of wire once around it and twist the loop's tail three turns. Use this same loop for every
   pluck.
3. Hang the cup from the wire's free end. Add water slowly with the syringe until the wire breaks.
4. Weigh the cup and the water. The force is the mass times 9.81 m/s².
5. Ten breaks per gauge. Write down each gauge's mean and standard deviation.

Each force must stay under the contact limit of every note it's used on (the model's `contactLimit` - about 1.8 N
for the open plain strings, and 1.0 - 1.5 N fretted), so the frets stay out of it (regime (a)/(b)). If 40 AWG's
calibrated mean comes out above 1.5 N, use 41 AWG instead.

## Recording (about 2 hours)

One pluck at a time:

1. Loop the wire around the string at the mark.
2. Pull it slowly and steadily straight up from the fretboard (fretboard-normal), until it breaks.
3. Record 12 s, enough for the decay to reach the noise floor.
4. Name the file `<string>-<fret>-<gauge>-<direction>-<repeat>.wav`, and write down the room's temperature once an
   hour.

| Block | Notes | Wire | Direction | Repeats | Plucks |
|---|---|---|---|---|---|
| 1 | E4, B3, G3 open | 44, 42, 40 AWG | normal | 5 | 45 |
| 2 | E4 fret 7, B3 fret 5, G3 fret 12 (the capo) | 42 AWG | normal | 5 | 15 |
| 3 | B3 open | 42 AWG | parallel to the fretboard (pull sideways, toward the bass strings) | 5 | 5 |
| | | | | | **65** |

The fretted notes are the construction experiments' regime (a) notes. Keep the recordings out of the repository: the
folder goes in `.gitignore`, as `dl/` and `cache/` do. Only the measured values (each partial's T30, the glides, B)
would be committed, with the procedure's notes.

## What each recording would test

- **The whole-guitar decays (block 1 at 42 AWG, block 2).** Each partial's T30, banded as in `zollner-strat-decays`,
  for the plain strings open and fretted. This is an assembled-guitar test independent of Zollner's: a different
  guitar, a known setup, and a known pluck.
  - Its construction is measured, so only the neck's modes take the spread between builds, with one scaling for the
    guitar.
  - The five repeats give the scatter to judge a band against.
  - It is still a whole guitar. It can't separate the string's own loss from the neck's coupling or the bridge, so it
    doesn't close rows 5 and 6. It's a second judge, not a part-level test.
  - The decays don't depend on the circuit (a partial's T30 isn't changed by a linear filter). The pickup's own
    inductance and capacitance needn't be known for them.
- **The glide against the pluck's strength (block 1).** The fundamental's pitch over the first 0.3 s against its
  steady pitch, at three known forces.
  - The tension's modulation predicts a glide that grows with the amplitude squared, so with the force squared: about
    eight times from 44 to 40 AWG **est.**
  - Regime (a)'s glides are under 2 cents (the `heavier-strings` experiment). A glide below the measurement's
    resolution at every force still bounds the model.
  - The glide depends on the string alone (its steel, its gauge, its length, its tension), so it's nearly a
    part-level test of the stretch.
- **The inharmonicity (every recording).** B from the partials' frequencies, per string, with its gauge measured. This
  is the stiffness part's test on the strings in hand. Today it rests on one case (`issanchou2017-stiffness`).
- **The level against the force (block 1).** Each pluck's level should rise by 20 log10 of the force ratio. A larger
  or smaller rise would mean something isn't linear in this regime. A pluck that strikes a fret shows clicks across
  the band in its first 100 ms. None should, under the contact limits. That checks the no-contact side of `contactLimit`.
- **The attack's spectrum (block 1).** The partials' levels in the first 50 ms, against the model's. The comb of the
  pluck point (9 cm) and of the pickup's measured position checks the pickup's position in `pickupTransfer`. The
  pickup's sensitivity profile and the circuit's resonance shape this spectrum too, so it's a check of the geometry's
  notches, not of the levels.
- **The in-plane pluck (block 3, against block 1's B3 at 42 AWG).** The fretboard-parallel polarization's decays, and
  its level against the normal pluck's at the same force.
  - The decays test the in-plane conductance rule (Fleischer 2001's, used in the ledger's entry 10).
  - The level gives this pickup's in-plane sensitivity (`pickupInPlaneRatio`), for this guitar's pickup. It isn't a
    measurement of the model's pickup.
- **The silence.** The noise floor. A partial's decay is measured only where it's 10 dB or more above it.

## What it doesn't test

- The plain strings' own loss in isolation (`README.md`'s rig row 5).
- The bridge's conductance (row 6).
- The neck's coupling in isolation.
- The wound strings.
- Anything with the frets on (regime (c)).
