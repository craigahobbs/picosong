# fit - a preset of a specific guitar, fitted to its recording

The physics, the materials, and the validated parts stay free of recordings. A **preset** of a specific instrument -
one guitar and its player - may be fitted to a recording of that instrument:

- Only values classed as construction or build choices, and the player's gesture, may be tuned - each within the
  range a real guitar or player could have (its constant's stated range).
- No law, material property, or validated part's constant moves.
- A fitted preset is labelled as fitted, with its recording named.

The question a fit answers is how close the model gets: what's left after the fit, on notes the fit used and on notes
it never saw, is what the model's physics doesn't explain.

## The recording, and what its maker decided

`egfxset.json` - EGFxSet's clean notes (CC BY 4.0): a 2004 American Stratocaster, 22 frets, all 138 notes at each of
its five pickup settings, plucked with a 2.0 mm pick, recorded through an Audient iD14's instrument input. Why this
set: it's one documented guitar, every string and fret at every pickup setting, one player and one pick - so the
guitar's values are one set and the gesture is one player's. No other free recording found has all of that.

The maker's edits, measured on the files, decide three things, which are excluded (`egfxset.json`'s `edits`):

- each file is normalized to its own peak - a note's level, and every level compared between notes, is the editor's;
- each file fades out from 3 s - nothing after 2.95 s is used;
- each file is cut at the note's attack - the release's lead-in, and the attack's first 2 ms, are the cut's.

The model's note is edited the same way before it's described (like for like).

## The split - fixed before the fit

`egfxset.json`'s `split`, committed before any fitting:

| | fitting | held out |
|---|---|---|
| pickup settings | Bridge, Middle, Neck | Bridge-Middle, Middle-Neck (the parallel settings - predicted from the fitted single pickups and the circuit's law) |
| strings | E4, G3, D3, E2 | B3 (plain), A2 (wound) - each between fitted strings |
| frets | the other 17 (0 - 22) | 2, 5, 9, 12, 16, 19 |

A note is fitted only if all three are fitting ones: 204 notes fit, 486 are held out (136 by their pickup setting
alone, 102 by their string alone, 72 by their fret alone, and 176 by more than one). A string's own values (its
saddle, its pickup height, its tuning) for a held-out string are its neighbours' mean, decided here.

## Honesty - the main model's regimes

The main model plays only notes whose pluck reaches no fret (frets off - see `../README.md`). A recorded note is within
its regimes if both hold (`screen.mjs`; the owner's definition, 2026-12-07 - the first screen judged the recording by
the default guitar's setup and gesture, which the fit may tune):

1. **The recording shows no sign of fret contact** (`contact.mjs`, `screenRule.mjs`): no broadband energy between its
   partials, sustained - the gaps' level over 8 dB above the note's noise floor in a frame centred from 0.45 s to 2 s.
2. **Some gesture and setup within the allowed ranges plays it at its measured glide without contact**: the glide is
   the string's stretch - its total swing - so it sets the pluck's force (the model's glide hardly depends on the
   release angle: 5 - 10% from 7 to 43 degrees); the release angle - how much of the pluck is toward the fretboard,
   F sin(angle) - the pluck's position, and the setup (the string height, the relief; 22 frets) decide the contact.
   Each trial is a render with the frets on.

A note is excluded only if it fails one. The release angle is a fitted gesture value, and the string height, the
relief, and the fret count (22) are fitted build values - one set for the guitar.

### The sign of contact - what's detectable, and how reliably

`node fit/contactCalibration.mjs` -> `egfxset-contact.json`. The model's contact, the same pluck with the frets on and
off: a string that strikes a fret fills the gaps between its partials with broadband energy, 30 - 60 dB above a clean
note's, usually for seconds (the last strike's median 2 s after the pluck). The other candidates - the high band's
level over time, irregular partial levels - don't separate the model's contact from none.

- On the model's notes at the recording's noise floor (642 renders, 570 with contact): the rule sees 465 of 490 notes
  with 300 strikes or more, 34 of 64 with 30 - 300, 7 of 16 with fewer, and 34 of 72 at the first 12% step of force
  with any contact; none of 24 whose contact ends before 0.45 s; and it's never wrong on a note without contact (0 of
  642). So: sustained contact is seen (95% when it's heavy, about half when it's marginal); a brief contact in the
  first half second is not.
- Why nothing is judged before 0.45 s: every recorded note has broadband energy between its partials early - a median
  4 dB over its floor at 0.1 s (13 dB at the 90th percentile), gone by 0.5 s - at levels like the model's contact's.
  It isn't contact's: within a string, and within a fret's five takes, it doesn't grow with the pluck's strength (rank
  correlations with the glide -0.3 to 0.4, where a contact's would be a threshold). The model's clean notes have none.
  It's an accompaniment of the pluck that the model lacks - not diagnosed (its largest lines are mains hum, which the
  measure ignores; the other open strings' partials don't explain it).
- The calibration is the model's contact, and the frets part isn't validated in the assembled guitar (a hard pluck
  buzzes for seconds): a real string's contact may be briefer than the model's, and so less visible than these rates.

### The screen's result (2026-12-07, before any fitting)

`node fit/screen.mjs` -> `egfxset-screen.json` (125,552 renders with the frets on; 57 minutes on 16 cores, cached).

- The plucks' forces, from the glides: a median 1.9 N (10% - 90%: 1.0 - 3.0, the hardest 5.0) - between the default
  player's pp (1.5) and mf (3.5).
- **Excluded: 4 of 690** (1 fitting, 3 held out), all by the sign - Bridge B3 fret 12, D3 fret 15, A2 fret 18, and E2
  fret 19. No note fails the second condition: each is played without contact by some gesture and setup in range.
- **One setup:** none within the ranges plays every note. At a relief of 0.25 mm with each string as low as its notes
  allow - E4 1.2, B3 1.4, G3 1.4, D3 2.0, A2 1.4, E2 2.0 mm at the 17th fret - 685 of the 686 notes without the sign
  play; the one left is the set's hardest pluck (E2 fret 1, Bridge-Middle, 5.0 N), which plays only at a relief of
  0.40 mm, where D3 fret 19 (Neck) then doesn't. D3 and E2 are at the top of the string height's range (2.0 mm), which
  is the maker's specification's - a wound string set higher than that is common: the edge is the range's, or those
  two notes touched a fret briefly, which the sign can't see.
- The contact bounds the setup and the gesture from one side only - the strings no lower than those, each note's
  angle no steeper than its own - so it doesn't identify either. Nothing else in the main model does: with the frets
  off, the string height and the relief change no note's sound. (A real guitar's string height shows in its fretted
  notes' pitch - pressing a higher string to its fret stretches it more - but the model has no fretting stretch: a
  fretted note's pitch is its open string's, equal-tempered. That's a missing part, not a value to tune.) So the
  preset's setup is the maker's, raised to the screen's bound where a string's notes need it, and labelled not
  identified.
- **The release angles the notes need** (each note's steepest angle without contact, at its best position): at the
  maker's setup (1.6 mm, relief 0.25 mm), 43 degrees plays 282 of 686, and the other 400's steepest angles are a
  median 27 degrees (10% - 90%: 16 - 39); one angle for every note plays 541 at 25 degrees (79%), 659 at 15, and 682
  at 7. With the strings at 2.0 mm: 636 at 25 degrees (93%), 678 at 15. The low frets need the flattest (frets 1 - 4:
  a median 23 degrees). This player's release isn't much flatter than the default's 25 degrees.
- What the first screen got wrong: the stored contact limits are the worst case over the gesture's whole range (43
  degrees, every position), less a margin. At the default gesture alone (25 degrees, 9 cm), the default guitar's first
  contact is at 1.8 - 3.1 times its stored limit (a median 2.0; 1.5 - 4.9 N, 36 notes of the calibration).

## The stages

Each stage tunes a few values against the features they physically control, so each value is identifiable. The
instrument's values are one set for the whole guitar; the gesture is fitted per note, or as a distribution.

| stage | values | features | class |
|---|---|---|---|
| 1. geometry | the pick's position (per note); the three pickups' positions (each string's); each string's tuning; the fret count (22). Not fitted: the string height and the relief (not identified - above); each string's saddle (the model's frets follow its length, so it sets no pitch); the string set (the model is validated at 10-46's plain gauges only - the recording's inharmonicity is reported against it) | the pattern of weak partials (the pluck's and the pickups' combs); each string's notes' pitch | gesture; construction; setup |
| 2. the circuit | the pickup's inductance, resistance, capacitance, and eddy-current loss; the cable's capacitance, the volume pot, the input's resistance and capacitance | the spectral envelope (the pickup's resonance) | build (one specimen's values - below); the recording chain |
| 3. decay | the saddles' seating, the nut's fit, the neck's modes (their damping, peaks, and frequencies, each one factor), the hand's damping, the wound strings' loss (it stands in for their age) | each partial's decay | construction; gesture; the strings' state |
| 4. the attack | the release's time and angle (per note; the angle flattened until the fitted pluck clears the setup's frets), the pluck's force (per note, from its glide) | the onset's spectrum; the glide | gesture |
| 5. beating | the magnets' strength - only if the magnets' pull is used; it isn't (experimental, undecided on its test) | the beat | construction |

**Values that describe one specimen.** A validated part's law stays; where its values are one specimen's, they're
build values for a preset of another guitar - fitted, each within the published range for that kind of part, and
labelled fitted:

- the pickup's circuit (`pickupR`, `pickupL`, `pickupC`, `pickupRq` - Zollner's one 1972 Stratocaster pickup): fitted
  in stage 2, within the published range of Stratocaster single-coil pickups. The recording's guitar has three
  pickups; a preset has one circuit for all three (their measured differences aren't known), said with the result.
- the input: the Audient iD14's instrument input is published as ">500 kOhm, unbalanced" (its mark I's specification
  - the interface of the recording's time); its range is 500 kOhm to 1 MOhm (1 MOhm a JFET input's usual top - an
  assumption, said so), and its capacitance 0 - 100 pF (unpublished).
- the bridge's and the nut's measured admittances (`bridgeTable`, `nutTable` - one bridge's, one nut's): already
  construction, each scaled by its fit's factor (`saddleSeating`, `nutFit`) within its range - stage 3.
- the neck's measured modes (`neckModes`, `neckInPlane` - one neck's): their frequencies and dampings, within their
  stated uncertainties, in stage 3 - only where a note's decay identifies one (a dead spot).
- one pickup's other measured values - its flux law (`pickupFluxLaw`), its aperture (`pickupAperture`), its winding's
  efficiency, its in-plane ratio, its transfer: one specimen's, but not identifiable from this recording (the
  aperture's roll-off and the circuit's resonance shape the same envelope; the rest set levels, which the normalization
  removed) - kept at their values, and named if the residual points at them.
- not one specimen's, and fixed: the laws, the materials (the strings' moduli and densities, the air), and the
  strings' loss on rigid supports.

Stages run in order, each with the previous stages' values fixed, and the whole is repeated once if a later stage
moves an earlier stage's features by more than a threshold.

The objective is the workbench's audibility measure (`../audibility.mjs`'s `noteDistance`), in thresholds - pitch,
glide, inharmonicity, decay, the spectrum, the onset; not the level (excluded) - over the fitting set, with ensembles
where the gesture varies. An optimizer is allowed here.

## The report

Each fitted value against its allowed range (one that ends at an edge signals missing physics, not a setting); the
remaining difference on the fitting set and on the held-out set, by attribute (pitch, levels, decay, attack) and by
string, in thresholds; what the fit couldn't remove, described physically and matched to the catalogue of missing
parts (rule 9) - no parts are added; and the same comparison for Plunk's measured electric guitar, as a reference.
`egfxset-report.md` is the tool's own report - every table; `egfxset-fit.json` has every note's gesture and
differences.

## The result (2026-12-07)

**The fit helps, and it holds on the notes it never saw - but no note is within hearing's thresholds, and the values
that set the decay ran to the lossy ends of their ranges: the model is missing a loss, most of it at a fretted note's
stopped end.** 690 notes: 4 excluded by the screen (0.6%), 203 fitted, 483 held out.

### What remains (the median of the notes' differences, in thresholds; 1 is the threshold of hearing)

| | notes | pitch | spectrum | decay (to 1 s) | decay (1 - 2.5 s) | onset | glide |
|---|---|---|---|---|---|---|---|
| the fitted preset, the fitting set | 203 | 0.76 | 11.4 | 2.25 | 1.98 | 5.2 | 0.06 |
| the fitted preset, held out | 483 | 0.67 | 12.9 | 2.26 | 1.88 | 6.1 | 0.05 |
| the default guitar, unfitted, the fitting set | 203 | 0.80 | 14.7 | 3.09 | 2.71 | 9.8 | 0.07 |
| the default guitar, unfitted, held out | 483 | 0.63 | 16.2 | 2.82 | 2.64 | 11.8 | 0.06 |
| Plunk's measured electric guitar, the fitting set | 203 | 1.16 | 15.8 | 1.45 | 1.19 | 9.5 | 0.18 |
| Plunk's measured electric guitar, held out | 483 | 0.91 | 14.9 | 1.34 | 1.04 | 10.4 | 0.18 |

- Within the threshold: the glide on every note (it set the force), the pitch on 65%; the spectrum and the onset on
  none, the decay on 8 - 17%.
- The held-out notes are as close as the fitting ones, whichever way they're held out (the spectrum: by the pickup
  setting alone 12.2, by the string alone 13.3, by the fret alone 12.1) - the fitted values are the guitar's, not the
  notes'.
- By string (the spectrum / the decay): E4 8.7 / 2.4, B3 12.5 / 2.3, G3 13.0 / 3.1, D3 11.1 / 2.0, A2 14.0 / 2.2, E2
  14.9 / 1.6. G3 decays worst (its partials at 0.5 - 3 kHz 5 times faster than the model's).
- The measured electric guitar is another guitar (a hollow-body's samples): closer in decay than the fitted preset
  (1.3 - 1.5 against 2.3), farther in spectrum, onset, and pitch. The reference says how far a measured instrument
  that isn't this one is - the fitted model is closer to this guitar than that in all but the decay.
- At one typical gesture for every note (the fitting notes' medians) instead of each note's own: the spectrum 13.9,
  the onset 9.5 - the note-to-note gesture is worth about 2.5 and 4 thresholds.

### The fitted values

A value moves from the default guitar's only if its stage's loss falls by more than 0.5% - so one at an edge was
pushed there. Ten are at an edge (`egfxset-report.md`'s table):

- **The circuit** (stage 2): the pickup's capacitance at its top (200 pF) and the volume pot's load at its top
  (300 kOhm); the inductance 2.43 H (2.18 - 2.8) and the cable 443 pF (100 - 1000) inside their ranges - the cable the
  only one identified from both sides. The resonance moves from 4.7 to 4.0 kHz. The resistance, the eddy-current
  loss, and the input aren't identified. The whole stage lowers its loss by 4% in the first pass and 2% in the second:
  the circuit isn't where the spectrum's error is.
- **The decay** (stage 3): the neck's damping (1.4), its peaks (1.5), and its modes' frequencies (1.09), the hand's
  damping (1.6), and the wound strings' loss (the loss angle 0.01, Q 5400) - every one at its lossy end. The saddles'
  seating is inside (1.33, identified), and the nut's fit stays (few of the fitting notes are open). The stage
  lowers its loss from 13.5 to 7.2 (thresholds squared) over the two passes, and no further.
- **The geometry** (stage 1): the tuning 1.7 - 4.7 cents sharp; the pickups within 4.1 mm of the default's (range 5).
  The setup isn't identified (above).
- **The gesture**, each note's own (the fitting notes' 10% / median / 90%): the pick 6.2 / 8.6 / 11.2 cm from the
  saddle (21 of 203 at an end of 6 - 12), the release's time 198 / 324 / 450 us (12 at an end), the force 1.0 / 1.9 /
  3.1 N. The release's angle isn't identified by the sound: 84 of 203 at an end, a median of 25 degrees (it moves only
  for a 2% gain, and is flattened where the fitted pluck would strike a fret of the setup). Three notes' fitted plucks
  strike a fret even at 7 degrees (G3 fret 15 at two settings, B3 fret 14) - at their fitted positions; the screen
  allowed any position.

**The release angle against the default's 25 degrees** (the screen's step 4): this player's isn't much flatter. The
sound doesn't decide it; the contact does, from one side - at the maker's setup each note's steepest angle without
contact is a median 27 degrees, and one angle of 25 plays 79% of the notes (93% with the strings at 2.0 mm). So the
default gesture stands, and the default guitar's limits at it are the played limits (`../README.md`): 1.3 - 2.6 times
the range's - the soft dynamic is its own on 125 of 132 notes, the medium on 11, the loud on 6. The loud regime still
needs the frets.

### What the fit couldn't remove (rule 9: first an existing part that could be wrong, then a missing one)

No part is added here. In the order of their size:

1. **The high partials ring too long, more so up the neck** - the spectrum's error, and the decay's. The preset's bands
   above 2.5 kHz, re the recording's: 5 dB short in the first 23 ms, level by 0.25 s, 7 dB over at 0.25 - 0.75 s, 15 dB
   over at 0.75 - 1.5 s. The recorded partials at 0.5 - 3 kHz decay 16 - 28 dB/s on the plain strings where the
   preset's decay 6 - 7 (the wound: 24 - 41 against 9 - 30) - with every loss already at its top. By the fret, the
   recorded rate over the preset's (plain / wound): open 1.8 / 1.3, frets 1 - 4 2.6 / 2.0, 5 - 9 2.7 / 2.2, 10 - 14
   3.4 / 2.8, 15 - 22 4.3 / 3.0. It's the same at every pickup setting (2.5 - 2.7), so it's the string's, not the
   circuit's.
   - Existing parts that could be wrong: the saddle - its seating's range doesn't cover a sheet-metal saddle, which
     halves the high partials' decay times (`../README.md`'s known residuals; this guitar's saddles aren't
     documented); the nut, for the open notes (the same residuals: two of three measured Strats need it at its lossy
     end); the plain strings' own loss - a new wire's on rigid supports, where this guitar's strings' age isn't known
     (a material's value, not tuned).
   - **Missing: the stopped end's loss.** A fretted note's end is the fret and the fingertip behind it. The model
     gives that end the neck's modes only - the nut's conductance is an open string's, and nothing stands in its place
     at a fret - and its decays are tested on open strings alone (`zollner-strat-decays`; Zollner's capo curves are
     set aside as not modeled). The open notes' gap (1.3 - 1.8) is the saddle's and the nut's known residual; the rest
     of the fretted notes' gap, growing up the neck, is this part's. Its part-level measurement: a fretted string's
     decay with the stopping finger, per partial, against the same string open on the same guitar.
   - Also missing below 1 kHz: the vibrato bridge on its springs (the model's bridge there is a hardtail's).
2. **The attack** - the onset 5 - 6 thresholds (2 dB each). The preset's first 23 ms are short above 2.5 kHz, and
   every recorded note has broadband energy between its partials in its first half second that the model has none of
   (above - not diagnosed). Existing part that could be wrong: the release - a smooth release of the force, where a
   2.0 mm pick slips off. Missing: the pick's own interaction - the plectrum part is off.
3. **Note-to-note scatter of the levels above 1 kHz** in the first quarter second: 5 - 9 dB (the standard deviation
   between notes, band by band) after the pluck's and the pickups' combs are fitted (the comb's residual stays at
   4.7 thresholds squared). Not diagnosed. Existing parts that could be wrong: the pickup's aperture (one specimen's),
   one circuit for three pickups; the pick's width.
4. **The wound strings' inharmonicity**: A2 3.5 and E2 6.9 thresholds (the plain strings 0.1 - 0.9, D3 1.2). An
   existing part's value: the recording's string set isn't documented, and the model's wound strings are 10-46's -
   the core's and the winding's gauges are a construction choice that this fit didn't tune.
5. **The fretted notes' pitch**: 3 - 6 cents sharp of the model's, re each string's open note, along the whole neck.
   Missing: the fretting stretch and the saddles' compensation (above) - the model's fretted note is its open string's,
   equal-tempered. Within the threshold on 65% of the notes all the same.

### What this says about the next part

The largest error is one part's: the loss at a fretted note's stopped end, with the saddle's type behind it. Both are
losses at the string's ends, which the owner treats as a build's; neither has a part-level measurement in hand. The
loud regime - the frets - is a separate gap, which this recording barely reaches (4 notes of 690).

## The tool

`node fit/fit.mjs [fit/egfxset.json]`: one command, its slow steps cached (`../cache/fit/` - 240,648 notes, an hour
on 16 cores the first time, 15 seconds from the cache), its run logged (`../runs/`), producing the preset in the
instrument layer (`../instruments/presets/egfxset.json`), labelled fitted, with its recording named - and
`egfxset-fit.json` and `egfxset-report.md`. `node fit/preset.mjs` loads the preset as an instrument and plays a note of
it. Fitting another guitar is the same command with another recording's spec. The preset has no contact limits of its
own: before it plays in a song, its limits are computed (`../limits.mjs`).

Its parts: `notes.mjs` (a note of the model, the recording, or the library, described), `pool.mjs` (the workers and
the cache), `loss.mjs` (each stage's loss, in thresholds), `search.mjs` (the bounded searches), `inharmonicity.mjs`
(a recording's measured inharmonicity).
