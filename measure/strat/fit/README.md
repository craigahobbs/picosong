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
its regimes if both hold (`screen.js`; the owner's definition, 2026-12-07 - the first screen judged the recording by
the default guitar's setup and gesture, which the fit may tune):

1. **The recording shows no sign of fret contact** (`contact.js`, `screenRule.js`): no broadband energy between its
   partials, sustained - the gaps' level over 8 dB above the note's noise floor in a frame centred from 0.45 s to 2 s.
2. **Some gesture and setup within the allowed ranges plays it at its measured glide without contact**: the glide is
   the string's stretch - its total swing - so it sets the pluck's force (the model's glide hardly depends on the
   release angle: 5 - 10% from 7 to 43 degrees); the release angle - how much of the pluck is toward the fretboard,
   F sin(angle) - the pluck's position, and the setup (the string height, the relief; 22 frets) decide the contact.
   Each trial is a render with the frets on.

A note is excluded only if it fails one. The release angle is a fitted gesture value, and the string height, the
relief, and the fret count (22) are fitted build values - one set for the guitar.

### The sign of contact - what's detectable, and how reliably

`node fit/contactCalibration.js` -> `egfxset-contact.json`. The model's contact, the same pluck with the frets on and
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

`node fit/screen.js` -> `egfxset-screen.json` (125,552 renders with the frets on; 57 minutes on 16 cores, cached).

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
| 3. decay | the stopped end's absorption (the fretting finger's - first, the fretted notes' largest loss), the saddles' seating, the nut's fit, the neck's modes (their damping, peaks, and frequencies, each one factor), the hand's damping, the wound strings' loss (it stands in for their age) | each partial's decay | construction; gesture; the strings' state |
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

The objective is the workbench's audibility measure (`../audibility.js`'s `noteDistance`), in thresholds - pitch,
glide, inharmonicity, decay, the spectrum, the onset; not the level (excluded) - over the fitting set, with ensembles
where the gesture varies. An optimizer is allowed here.

## The report

Each fitted value against its allowed range (one that ends at an edge signals missing physics, not a setting); the
remaining difference on the fitting set and on the held-out set, by attribute (pitch, levels, decay, attack) and by
string, in thresholds; what the fit couldn't remove, described physically and matched to the catalogue of missing
parts (rule 9) - no parts are added; and the same comparison for Plunk's measured electric guitar, as a reference.
`egfxset-report.md` is the tool's own report - every table; `egfxset-fit.json` has every note's gesture and
differences.

## The result (2026-12-07, refitted with the stopped end)

**The first fit found a missing part - a fretted note's stopped end - and it's built (`../README.md`, ledger entry
22). Refitted with it, the preset is a third closer in spectrum and decay, and the fretted notes' gap no longer grows
up the neck. No note is within hearing's thresholds yet: the decay's values are still at their lossy ends - the
stopped end's absorption among them - and what's left of the decay is a loss that this recording can't place: its
plain strings' partials at 0.5 - 2 kHz decay nearly twice as fast as the model's, which decays as the laboratory's
Stratocasters do. The largest error left is the pick's.** 690 notes: 4 excluded by the screen (0.6%), 203 fitted,
483 held out.

### What remains (the median of the notes' differences, in thresholds; 1 is the threshold of hearing)

| | notes | pitch | spectrum | decay (to 1 s) | decay (1 - 2.5 s) | onset | glide |
|---|---|---|---|---|---|---|---|
| the fitted preset, the fitting set | 203 | 0.70 | 7.8 | 1.61 | 1.42 | 4.3 | 0.05 |
| the fitted preset, held out | 483 | 0.67 | 7.5 | 1.58 | 1.20 | 4.8 | 0.05 |
| the first fit (without the stopped end), the fitting set | 203 | 0.76 | 11.4 | 2.25 | 1.98 | 5.2 | 0.06 |
| the first fit, held out | 483 | 0.67 | 12.9 | 2.26 | 1.88 | 6.1 | 0.05 |
| the default guitar, unfitted, the fitting set | 203 | 0.89 | 11.7 | 2.51 | 2.20 | 10.2 | 0.07 |
| the default guitar, unfitted, held out | 483 | 0.66 | 13.3 | 2.37 | 2.14 | 12.7 | 0.06 |
| Plunk's measured electric guitar, the fitting set | 203 | 1.16 | 15.8 | 1.45 | 1.19 | 9.5 | 0.18 |
| Plunk's measured electric guitar, held out | 483 | 0.91 | 14.9 | 1.34 | 1.04 | 10.4 | 0.18 |

- Within the threshold: the glide on every note (it set the force), the pitch on 65%; the spectrum and the onset on
  none, the decay on 19 - 23% to 1 s and 30 - 40% after.
- The part alone, with nothing fitted: the default guitar's spectrum 14.7 -> 11.7 on the fitting set (16.2 -> 13.3
  held out), its decay 3.1 -> 2.5.
- The held-out notes are as close as the fitting ones, whichever way they're held out (the spectrum: by the pickup
  setting alone 7.3, by the string alone 7.6, by the fret alone 7.8) - the fitted values are the guitar's, not the
  notes'.
- By string (the spectrum / the decay): E4 7.3 / 2.2, B3 6.9 / 1.5, G3 7.1 / 2.2, D3 7.0 / 1.5, A2 8.1 / 1.4, E2
  8.8 / 1.1. G3 was the worst (13.0 / 3.1) - the stiffest plain string, whose stopped end loses the most.
- The measured electric guitar is another guitar (a hollow-body's samples): still a little closer in decay than the
  fitted preset (1.3 - 1.5 against 1.6), and twice as far in spectrum and onset.
- At one typical gesture for every note (the fitting notes' medians) instead of each note's own: the spectrum 11.4,
  the onset 8.9 - the note-to-note gesture is worth about 3.6 and 4.7 thresholds.

### The fitted values

A value moves from the default guitar's only if its stage's loss falls by more than 0.5% - so one at an edge was
pushed there. Ten are at an edge (`egfxset-report.md`'s table):

- **The decay** (stage 3): the stopped end's absorption (2 - the fretting finger's, a gesture's value: the capo's,
  tested, is 1), the saddles' seating (2; 1.33 in the first fit), the neck's damping (1.39), its peaks (1.5), and its
  modes' frequencies (0.91 - the other end from the first fit's 1.09), the hand's damping (1.6), and D3's Q (5400) -
  every one at an end, each identified from one side only. The nut's fit stays (few of the fitting notes are open).
  The stage lowers its loss from 9.0 to 4.1 (thresholds squared; 13.5 to 7.2 in the first fit).
  - **What the part took off its edge**: the wound strings' loss angle - 0.01 (its lossy end, an old string's) in the
    first fit, the default's 0.0025 now, unmoved; E2's Q is just inside (5942). The first fit had aged the strings to
    stand in for the stopped end.
  - **What it didn't**: the neck's, the hand's, and the saddles' values. And its own value went to its range's top: on
    the plain strings the recording still decays faster than the model with it at 2, but on the wound strings above
    2 kHz the model now decays faster than the recording (below) - so the 2 stands in for a loss of another shape, and
    isn't a measurement of a finger. The range is an assumption; rig row 10 would measure it.
- **The circuit** (stage 2): the pickup's capacitance (200 pF), its eddy-current loss's resistance (2 Mohm), and the
  volume pot's load (300 kohm) at their tops; the cable 715 pF (100 - 1000), identified from both sides; the
  inductance unmoved (2.19 H). The resonance moves from 4.7 to 3.6 kHz. The stage lowers its loss by a quarter in the
  first pass (4% in the first fit - with the decays nearer, the circuit's shape shows) and nothing in the second.
- **The geometry** (stage 1): the tuning 2.2 - 5.2 cents sharp; the pickups within 4.0 mm of the default's (range 5).
  The setup isn't identified (above).
- **The gesture**, each note's own (the fitting notes' 10% / median / 90%): the pick 6.4 / 9.0 / 11.3 cm from the
  saddle (16 of 203 at an end of 6 - 12), the release's time 132 / 267 / 380 us (10 at an end), the force 1.0 / 1.8 /
  3.0 N. The release's angle isn't identified by the sound: 71 of 203 at an end, a median of 25 degrees (it moves only
  for a 2% gain, and is flattened where the fitted pluck would strike a fret of the setup). No fitted pluck strikes a
  fret (3 did in the first fit).

**The release angle against the default's 25 degrees** (the screen's step 4, run before the stopped end was built -
its figures are that model's): this player's isn't much flatter. The sound doesn't decide it; the contact does, from
one side - at the maker's setup each note's steepest angle without contact is a median 27 degrees, and one angle of 25
plays 79% of the notes (93% with the strings at 2.0 mm). So the default gesture stands, and the default guitar's
limits at it are the played limits (`../README.md`): 1.4 - 2.6 times the range's - the soft dynamic is its own on 131
of 132 notes, the medium on 12, the loud on 6. The loud regime still needs the frets.

### What the fit couldn't remove (rule 9: first an existing part that could be wrong, then a missing one)

No part is added here. In the order of their size:

1. **The partials still decay too slowly - now by the same factor at every fret, and most on the open notes.** The
   recorded partials' decay rate over the preset's, at 0.5 - 3 kHz (the plain / the wound strings; the first fit's in
   brackets): open 2.2 / 1.9 (1.8 / 1.3), frets 1 - 4 1.5 / 1.2 (2.6 / 2.0), 5 - 9 1.7 / 1.3 (2.7 / 2.2), 10 - 14
   1.8 / 1.4 (3.4 / 2.8), 15 - 22 1.6 / 1.2 (4.3 / 3.0). The growth up the neck - the stopped end's signature - is
   gone. The preset's bands above 2.5 kHz, re the recording's: 1.5 dB short in the first 23 ms, level to 0.25 s,
   1.5 dB over at 0.25 - 0.75 s and 3.7 dB over at 0.75 - 1.5 s (7 and 15 dB over in the first fit).
   - By frequency, the fretted plain strings: within 1.1 - 1.35 above 2 kHz, but 2.0 - 2.4 at 0.5 - 1 kHz and
     1.4 - 1.8 at 1 - 1.5 kHz - at every fret, and on the open notes too. The fretted wound strings: 1.4 - 1.7 at
     0.5 - 1 kHz, level at 1.5 - 2 kHz, and 0.5 - 0.8 above 2 kHz (the model too fast). The open notes: about 2 from
     0.5 kHz up, on every string.
   - What's left isn't a stopped end's (which grows with the frequency squared and up the neck). Diagnosed twice from
     the notes in hand (2026-12-08; nothing fitted), and the second look took back the first's conclusion - that
     most of it isn't a loss, but the string's two directions exchanging energy at its ends. What stands:
     - **On the plain strings it's a loss.** Only the strong partials (within 12 dB of the note's strongest, and
       still 35 dB clear of it at 2 s - the first look's two stages were partly the recording's floor under the weak
       ones): at 0.5 - 2 kHz they fall 14 - 15 dB/s over 0.1 - 1 s and 11 - 13 dB/s over 1 - 2.5 s; the preset's
       7 - 9 and 6 - 8. So the recording is 1.7 - 2.0 times the preset's rate early and 1.5 - 1.8 late: both stages,
       on the open notes and at every fret, on each of the three plain strings (4 - 9 dB/s over). The two stages are
       the smaller part (early over late 1.14 - 1.27; the preset's 1.02 - 1.06).
     - **Not the pluck's strength**: a note's excess doesn't go with its fitted force (a correlation of -0.03 over
       647 notes; 0.16 with the string's velocity) - so not the air's drag at a large swing, or any loss that grows
       with the motion.
     - **Not identified by where it is.** An end's loss doubles from the low frets to the 12th (it goes as one over
       the length); the string's own is the same at every fret. The excess does neither cleanly: early, it grows up
       the neck by less than an end's would (as an end's conductance: 5.5, 5.6, 4.8, and 3.2 x 10^-3 s/kg at frets
       1 - 4, 5 - 9, 10 - 14, and 15 - 22); late, it's about the same at every fret (4 - 5 dB/s), but the late span
       keeps only the partials that last, and at the high frets those are the slow ones.
     - **Its size, if it's the bridge's**: an end's conductance of 3 - 5 x 10^-3 s/kg from 0.5 to 4 kHz - ten times
       the preset's bridge (the measured saddle's, at its seating's top: 0.3 - 0.9 x 10^-3), far outside a build's
       range here. A judge only (rule 3 - not read as a value): Zollner's two specimens of the same sheet-metal
       saddle, on one guitar and string, differ by as much (Fig. 7.77 - one decays half as long as the solid saddle
       above 2 kHz, the other as the solid one; "each bridge develops an individual life of its own"). So a real
       Stratocaster's saddle can lose this much; nothing measured at a part says this one does.
     - **The two directions' exchange, tried** (a scratch copy of the engine: each partial's two modes turned and
       split by an end whose axes are tilted - a prototype, not the repository's): it gives the take-to-take spread
       (the same partial's decay at release angles of 7, 25, and 43 degrees: 1.3 - 2.8 apart for a split of 0.05 mm
       of length; the recording's takes 1.5 - 1.8, the preset's 1.0 - 1.4) - but not the two stages (early over late
       1.02 - 1.11, with or without a larger loss in the normal direction; a larger split beats instead), and not
       the excess. So it would explain the scatter between takes, and no more: it isn't the next part.
     - **The wound strings say nothing either way**: their late decay is the preset's (within 1 dB/s), but the fit
       tuned their own loss (the windings' Q and loss angle), which stands in for whatever is missing.
     - Sized from parts' measurements in hand (not built), and small: the vibrato bridge - this guitar has one, the
       model's bridge below 1 kHz is a hardtail's - whose measured saddle's conductance (Zollner Fig. 7.124) adds
       1 - 2 dB/s at 0.5 - 1 kHz; and the neck above its fourth mode (458 Hz), where a fretted note's end has no neck
       at all - a beam's mean conductance there adds 0.7 - 1.6 dB/s. A quarter of the excess together.
     - The open notes' larger gap is the nut's known residual besides (two of three measured Strats need it at its
       lossy end; the fit can't move it - few fitting notes are open).
     - **What it comes to**: the model decays as Zollner's laboratory Stratocasters do (`zollner-strat-decays`: 44 of
       46), and this guitar, played by hand, decays its plain strings' partials at 0.5 - 2 kHz nearly twice as fast.
       One recording of one build can't say which part that is - the saddles' seats, the strings, the hands - and by
       rule 3 it may not be made to. It's left as the preset's stated error (1.6 thresholds of decay), not closed by
       a value outside its range.
   - The wound strings above 2 kHz, where the model is now too fast: the stopped end at twice the capo's absorption,
     or the wound strings' own loss with D3's Q at its lossy end (their stiffness isn't it - the recorded
     inharmonicity is within 0.8 - 1.1 of the model's). Not diagnosed.
2. **The attack** - the onset 4 - 5 thresholds (2 dB each). Every recorded note has broadband energy between its
   partials in its first half second that the model has none of (not diagnosed). Existing part that could be wrong:
   the release - a smooth release of the force, where a 2.0 mm pick slips off. Missing: the pick's own interaction -
   the plectrum part is off.
3. **Note-to-note scatter of the partials' levels** - the largest part of the spectrum's error. Partial by partial,
   20 ms into the note, the preset's level differs from the recording's by 5.7 dB (the standard deviation; 4 - 5 dB
   clear of the combs' nodes, growing with the partial's number: 3 dB at the first two, 5 at the 5th - 16th), and it's
   the take's own: the same partial of the same note at two pickup settings - two plucks - has errors that barely
   agree (a correlation of 0.17). So it's the pluck, beyond the four values a release has here (its position, time,
   angle, and force): the pick. A partial with a node at the pluck is 7 dB louder in the recording than in the preset
   (the model's comb is too deep - a point force, released in place). By 1 s the scatter is 7.7 dB, and the guitar's
   own share has grown (the correlation 0.4 - 0.6: the partials' decays). Missing: the pick's own interaction (the
   plectrum part - off, its benchmark undecided on its pick's unpublished values: rig row 1).
4. **The wound strings' inharmonicity**: A2 3.4 and E2 6.8 thresholds (the plain strings 0.1 - 0.9, D3 1.2). An
   existing part's value: the recording's string set isn't documented, and the model's wound strings are 10-46's -
   the core's and the winding's gauges are a construction choice that this fit didn't tune.
5. **The fretted notes' pitch**: 3 - 6 cents sharp of the model's, re each string's open note, along the whole neck.
   Missing: the fretted notes' intonation (the fretting stretch, the ends' stiffening, the saddles' compensation) -
   the model's fretted note is its open string's, equal-tempered. Within the threshold on 65% of the notes all the
   same.

### What this says about the next part

The stopped end was the largest error, and its signature is gone. What's left, in the order of its size:

- **The pick** (the levels' scatter, and the onset): blocked on a measurement - a pick's release with the pick known
  (rig row 1).
- **The plain strings' decay at 0.5 - 2 kHz** (above): a loss that this recording can't place. What would: a
  part's measurement - a vibrato Strat's saddles' conductance, saddle by saddle, to 8 kHz (rig row 6) - or the
  owner's word that a fitted preset's saddle may range as far as Zollner's specimens differ.
- **The two directions' coupling at the string's ends**: prototyped, and it explains only the scatter between takes
  (above). Recorded, not proposed.
- **Two small losses** (the vibrato bridge as a construction choice, from its measured conductance; the neck's
  conductance at a fret above its modes, derived): half a threshold each.

**The player's forces** (each note's, fitted from its pitch glide): 0.8 - 3.2 N (5% - 95%), a median 1.8 N - one
player's ordinary clean notes with a 2.0 mm pick. The default guitar plays 73% of them within its played limits; the
default player's mf (3.5 N) is beyond this player's 95th percentile, and its ff (7.5 N) beyond every note. The loud
regime - the frets - is a separate gap, which this recording barely reaches (4 notes of 690).

## The tool

`node fit/fit.js [fit/egfxset.json]`: one command, its slow steps cached (`../cache/fit/` - 245,967 notes, an hour
on 16 cores the first time, 15 seconds from the cache), its run logged (`../runs/`), producing the preset in the
instrument layer (`../instruments/presets/egfxset.json`), labelled fitted, with its recording named - and
`egfxset-fit.json` and `egfxset-report.md`. `node fit/preset.js` loads the preset as an instrument and plays a note of
it. Fitting another guitar is the same command with another recording's spec. The preset has no contact limits of its
own: before it plays in a song, its limits are computed (`../limits.js`).

Its parts: `notes.js` (a note of the model, the recording, or the library, described), `pool.js` (the workers and
the cache), `loss.js` (each stage's loss, in thresholds), `search.js` (the bounded searches), `inharmonicity.js`
(a recording's measured inharmonicity).

## The second fit: learned, in closed form

`node fit/closedFit.js [name]` fits a guitar to its recorded notes in 36 seconds on one core, and writes it as a preset
(`../instruments/presets/gretsch.json`). It's another kind of fit than the first, by `../PLAN.md`'s direction: what the engine
doesn't know is **learned**, and is labelled so - it isn't a choice within a published range, and what physics it stands for is
still to be said. The guitar is Karoryfer Samples' Gretsch Anniversary (CC0; `gretsch.json` has what's known of it). It's fitted
to 282 of its plucked notes (`../gretsch/urls.txt`), and judged on the 48 at every third pitch (`../takes.js`), which nothing of
it was fitted to or chosen by.

**How.** A pluck that touches no fret leaves the string ringing in its modes, so a note is known without rendering it
(`closed.js`): each partial's level is the pluck's comb, the pickup's, and a response, and it fades at its own rate. The ear
model's bands are computed from the partials, and the cost is the yardstick's, with its gradient. The bands matter: a fit to the
measured partials alone hears only those that were strong enough to measure, and so its guitar was too bright, and faded too
slowly.

**What's learned**, each in a part of the engine:

| | the engine's part | what it came to |
|---|---|---|
| a response by frequency | `response` (`responseFrequency`) | one curve does for every string, fret, and dynamic: within about 3 dB from 90 Hz to 3 kHz, and falling above 6. A brightness of each string's own didn't help |
| a response by wavenumber | `response` (`responseWavenumber`) | the shorter the wave, the weaker: 9 dB down at 48/m, 17 at 96, and 38 at 192 - why a thick string is darker at the same pitch |
| a tilt by the pluck's force | `response` (`responseTilt`) | about 2 dB an octave for each doubling of the force |
| what's left of a mode that's plucked at its node | `response` (`responseComb`) | little at p and mf, and about half at f. **Not explained** |
| each string's own loss | `measuredLoss` | a drag (as the root of the frequency), and the wound strings' internal loss, with a factor for each string |
| the ends' loss | `bridge` (`bridgeTable`) | a conductance by frequency |

**The two vibrations.** `node fit/twoVibrations.js` measures each partial as two (ESPRIT): one toward the body, and one in the
strings' plane, a few tenths of a hertz lower, which beat. A fretted string is longer in its plane by about its diameter (0.9 on the
Gretsch, and 1.1 on the Stratocaster; its strings' medians are 0.7 to 1.5), and an open one by 0.5 to 1.2 mm: the fret or the nut
holds its underside. That's `inPlaneEnd`. The two fade about as fast as each other.

**Each partial's own directions** (`ownDirections`). Real partials don't beat alike: in one note, some hardly waver, and some all but
vanish and come back. Of how much that varies, nine tenths is between the partials of a note, and a partial that wavers does so
each time that it's plucked. With one vibration toward the body and one in the plane, a modeled guitar's partials all waver
alike. So each partial's two are at an angle of their own - any angle, seeded by its string, fret, and number - and the string is
plucked at 45 degrees to its plane. That's nothing that's fitted to a partial, and it's one pluck's angle for both guitars. How far
the partials are from a straight fade, over the first second (`node fit/waver.js` - dB rms, the 10th / 50th / 90th percentile):

| | the Gretsch, recorded | modeled | the Stratocaster, recorded | modeled |
|---|---|---|---|---|
| to 300 Hz | 0.0 / 0.1 / 0.6 | 0.0 / 0.1 / 0.3 | 0.1 / 0.3 / 1.0 | 0.1 / 0.2 / 1.6 |
| 300 - 700 Hz | 0.1 / 0.3 / 1.5 | 0.0 / 0.3 / 1.4 | 0.2 / 0.6 / 2.4 | 0.1 / 0.7 / 4.3 |
| 700 - 1500 Hz | 0.2 / 0.8 / 3.4 | 0.1 / 0.8 / 4.6 | 0.4 / 1.4 / 4.3 | 0.3 / 1.3 / 5.0 |
| 1500 - 4000 Hz | 0.3 / 1.0 / 3.6 | 0.3 / 0.8 / 4.2 | 0.5 / 1.2 / 3.8 | 0.4 / 0.9 / 2.7 |

(With the two in line with the body and the plane, the last row's modeled ones were 0.6 / 0.7 / 1.0, and 0.8 / 1.1 / 1.3.) The
angle is known from two sides: the waver is nearest at 50 to 60 degrees from the direction toward the body, and how far a partial
starts over or under its fade at 40 to 50. A beat that isn't a take's own is further from the take than none, so this costs the
distance to one: 0.1 dB on the Gretsch, and 0.3 on the Stratocaster. Their attacks are nearer. What sets the angles isn't known.
The fit is of what the two come to on average - one vibration, in the closed form.

A note's glide is taken out first: a loud note of the Gretsch starts 2.7 cents sharp, and the Stratocaster's 5.3. Until it was, a
note's start and its end were taken for two vibrations - the in-plane one seemed to fade a quarter as fast below 700 Hz, and the
Stratocaster's strings seemed to be longer by one length, and not by a share of their diameters. Neither is so.

**A player's variation** (`variation.js`, the preset's `spread`). Two real plucks of a note are 1.8 dB apart as they're heard, and the
modeled guitar's were all alike. Now each is a little harder or softer, nearer the bridge or the neck, at its own angle and its own
pitch, and a little brighter or duller, and its partials beat a little more or less, and sooner or later. Each has its own mark on a
note, so each can be told from the recordings: the beats vary how the partials fade, and nothing else does much; the place varies their
levels, and the force does by less; and the brightness is the one that a note's start has as much as its end. None is further than two
standard deviations. The spreads (the force's share, the place's mm, the angle's degrees, the pitch's cents, the brightness's dB an
octave, and the beats' dB and degrees), and how far apart two plucks of a note are on the goal's notes (the median / the 90th
percentile):

| | spread | heard (dB) | attack (dB) | levels (dB) | decay (dB/s) |
|---|---|---|---|---|---|
| the Gretsch, real | | 1.8 / 3.7 | 1.6 / 3.9 | 1.5 / 4.1 | 1.4 / 4.6 |
| the Gretsch, modeled | 10%, 6, 8, 0.6, 0.7, 1.5, 26 | 2.4 / 4.6 | 2.3 / 4.8 | 1.9 / 3.9 | 1.2 / 2.3 |
| the archtop's microphone, real | | 2.9 / 5.1 | 2.4 / 4.3 | 3.1 / 5.0 | 2.4 / 6.1 |
| the archtop's microphone, modeled | 15%, 7.5, 12, 0.2, 0.5, 1.8, 31 | 2.6 / 4.1 | 2.1 / 5.3 | 1.6 / 3.5 | 2.5 / 4.3 |
| the archtop's pickup, real | | 3.3 / 5.4 | 2.9 / 5.3 | 3.1 / 5.7 | 2.2 / 6.3 |
| the archtop's pickup, modeled | the same, but 1.7 | 2.3 / 3.2 | 2.1 / 3.1 | 1.7 / 3.3 | 2.2 / 3.8 |
| the bass, real | | 4.1 / 7.3 | 3.0 / 6.1 | 2.9 / 5.1 | 7.9 / 14.5 |
| the bass, modeled | 15%, 16, 12, 0.6, 0.95, 2.5, 42 | 3.8 / 7.0 | 3.3 / 7.0 | 2.5 / 3.4 | 2.8 / 4.3 |

- *The beats were what was missing* (2027-01-01). Two plucks' fades were 0.7 to 1.8 dB/s apart, where two real ones' are 1.4 to 7.9, and
  nothing that was varied could mend it. How unlike two takes' beats of a partial are is measured ("A note's own beats"). With that, and
  over every note that was plucked more than once, they're 2.0 dB/s apart on the archtop, where two real ones' are 1.7 and 1.6, and two
  thirds as unlike as real ones' on the Gretsch (1.6, and 2.4) and on the bass (4.3, and 6.8). And the place's and the brightness's
  spreads, which had stood in for it, are about half what they were on the archtop.
- *The spreads are set over every note that was plucked more than once*, and not only the goal's: over all of them, two plucks of the
  Gretsch are 2.1 dB apart as they're heard, and two real ones 2.2; of the archtop, 2.5 and 2.7, and by its pickup, 2.5 and 2.6; and of
  the bass, 3.7 and 4.1. (The Gretsch's goal's notes are more alike than its others, so the table's are further apart than they are.)
- *The angle has two sides.* Before the beats, what the fades said of it alone was 19 degrees. But a pluck that's turned that far is nearly along the fretboard, so it starts softly, and swells. What
  says so is how far apart two plucks are 0.4 s in, by the worst of three bands. At the 90th percentile, two real ones of the
  archtop are 4.8 dB apart, two modeled ones at 12 degrees 4.6, and at 19, 6.4; the Gretsch's are 3.0, and 2.9 at 8 degrees and 6.6 at 19.
- The classical guitar's and the Stratocaster's recordings have one take of each note, so their spreads are the archtop's and the
  Gretsch's.

**How hard the notes were plucked.** A pluck stretches its string by the square of its force, so how sharp a note starts says how hard
it was plucked (`node fit/pluckForce.js` - the modeled notes' glide, against the recorded ones'). The Gretsch's forces had been taken
from another guitar's player, as 1.0, 1.8, and 2.9 N, and its modeled notes started 2.4 times as sharp as they should at f, and 5
times at mf. They're 0.8 N at mf, and 1.8 at f (p's glide is too little to measure - 0.4 is half of mf's), and the Stratocaster's
are 2.2. With them, the Gretsch's held-out notes are 3.8 dB away, from 4.0, and their attack 3.9, from 4.3; the Stratocaster's
are as they were (5.5).

**The second guitar.** `node fit/closedFit.js stratocaster` fits EGFxSet's Stratocaster to its split's 204 fitting notes, at three
pickups, with one response for them all. `node fit/heldOut.js` judges it on held-out ones (`heldOut.json`, and `../PLAN.md`'s
table).

**A bass.** `node fit/closedFit.js growlybass` learns the Squier Jazz bass of Karoryfer Samples' Growlybass from 144 notes at nine
pitches, and `node takes.js growlybass` scores it on the four pitches (at four dynamics, with four takes of each) that it isn't
learned from (the median / the 90th percentile):

| | pitch (cents) | heard (dB) | attack (dB) | levels (dB) | decay (dB/s) | fall (dB) |
|---|---|---|---|---|---|---|
| two plucks of one real note | 0.5 / 1.4 | 4.1 / 7.3 | 3.0 / 6.1 | 2.9 / 5.1 | 7.9 / 14.5 | 0.6 / 2.1 |
| the next real note on its string | 0.4 / 1.8 | 8.8 / 11.6 | 6.8 / 10.4 | 8.2 / 9.8 | 9.9 / 17.1 | 1.6 / 4.2 |
| picosong's measured bass | 2.4 / 9.0 | 6.4 / 8.5 | 5.4 / 8.9 | 4.4 / 5.8 | 9.6 / 23.9 | 1.6 / 3.2 |
| the measured bass without these notes | 1.9 / 3.7 | 8.6 / 11.8 | 6.8 / 10.3 | 6.3 / 8.1 | 16.4 / 25.1 | 1.2 / 2.7 |
| **the learned bass** | 2.4 / 4.7 | 6.4 / 9.6 | 5.1 / 8.0 | 4.7 / 6.5 | 9.5 / 14.5 | 1.8 / 3.8 |
| ... and given the note's other takes ("A note's own partials", its start, and its beats) | 2.4 / 4.5 | 4.8 / 6.8 | 3.5 / 6.0 | 2.5 / 4.5 | 6.9 / 11.8 | 0.8 / 2.1 |
| two plucks of the learned bass | 0.9 / 2.9 | 3.8 / 7.0 | 3.3 / 7.0 | 2.5 / 3.4 | 2.8 / 4.3 | 0.7 / 1.5 |

- *Where it was played* is read from the strings' stretch, which doubles every six frets: the player went up the neck, and not
  across it at the nut.
- *Its pickups' places* are the fit's - 66 and 158 mm from the saddle. They're as far apart as an older Jazz bass's (3.6 in), which
  the fit wasn't told.
- *A string has one stretch* (`noteStretches`). One note's own measurement missed on about a fifth of the Gretsch's notes, half of
  the Stratocaster's, and most of the bass's, and put the note's upper partials in the wrong places. A string's notes agree on
  theirs. It was worth little on the guitars: 0.1 dB as they're heard, or less.
- *Its fretted notes have harmonics that a stiff string doesn't.* On some frets - the 5th and the 8th of the E string at nearly
  any dynamic, and the G string's from the 11th up at most but the softest - a note's upper partials start at exact harmonics,
  often 10 to 30 dB over the string's own stretched places (by 1.8 s they're even), and many such notes start flat, by up to 32
  cents. The open E string's don't. A note's partials' levels have no pluck's comb in them, so the place that it was plucked is
  anyone's guess (6.7 to 7.1 dB, from 3 to 22 cm), its upper partials waver three to six times as much as the modeled ones, and
  two of its plucks are 4.1 dB apart. What makes them isn't known.
- *It isn't the frets ahead of the finger*: with them on, from 2 to 16 N and at two heights, the harmonics are never over the
  string's own places (by the median), and the notes are nearly always further. *Nor is it a finger's press on the string's own
  fret*, which explains the flat start and not the harmonics ("What didn't help").
- *The ff takes are clipped* - up to 255 samples of one are at full scale.

**An acoustic guitar.** Karoryfer Samples' Shinyguitar (CC0) is an archtop, and each of its plucks was recorded twice at once: by a
microphone (`archtop.json`), and by a pickup (`archtopPickup.json`). `node fit/closedFit.js archtop` learns it from 176 notes at 11
pitches, and `node takes.js archtop` scores it on the five (at four dynamics, with four takes of each) that it isn't learned from.
None of the library's instruments was measured from it, so `node fit/measuredGuitar.js archtop` measures one by the library's own
pipeline, from the notes that the learned one is fitted to (the median / the 90th percentile):

| by the microphone | pitch (cents) | heard (dB) | attack (dB) | levels (dB) | decay (dB/s) | fall (dB) |
|---|---|---|---|---|---|---|
| two plucks of one real note | 0.5 / 1.5 | 2.9 / 5.1 | 2.4 / 4.3 | 3.1 / 5.0 | 2.4 / 6.1 | 0.5 / 1.7 |
| the next real note on its string | 0.7 / 3.0 | 9.0 / 11.3 | 7.0 / 9.8 | 7.6 / 10.0 | 7.7 / 11.1 | 2.3 / 5.5 |
| a measured archtop, without these notes | 4.5 / 164 | 10.6 / 12.7 | 7.2 / 9.4 | 7.6 / 9.4 | 19.6 / 28.4 | 3.3 / 8.9 |
| **the learned archtop** | 1.3 / 5.6 | 6.4 / 7.3 | 5.3 / 6.2 | 5.4 / 7.1 | 5.5 / 8.7 | 1.4 / 4.2 |
| ... and given the note's other takes ("A note's own partials", its start, and its beats) | 1.1 / 5.2 | 3.5 / 5.1 | 3.0 / 4.5 | 2.8 / 4.3 | 2.1 / 5.3 | 0.9 / 2.8 |
| ... with its response as coarse as it was | 1.9 / 4.6 | 7.0 / 8.5 | 6.8 / 8.9 | 5.5 / 7.1 | 5.9 / 8.6 | - |
| ... nor its knock | 1.9 / 4.6 | 7.0 / 8.3 | 6.9 / 9.7 | 5.4 / 7.3 | 5.9 / 8.6 | - |
| ... nor its body | 1.9 / 4.7 | 7.4 / 9.1 | 8.1 / 12.2 | 5.7 / 7.4 | 5.9 / 8.3 | - |
| two plucks of the learned archtop | 0.2 / 0.9 | 2.6 / 4.1 | 2.1 / 5.3 | 1.6 / 3.5 | 2.5 / 4.3 | 0.7 / 2.0 |

| by the pickup | pitch (cents) | heard (dB) | attack (dB) | levels (dB) | decay (dB/s) | fall (dB) |
|---|---|---|---|---|---|---|
| two plucks of one real note | 0.3 / 1.0 | 3.3 / 5.4 | 2.9 / 5.3 | 3.1 / 5.7 | 2.2 / 6.3 | 0.5 / 1.9 |
| the next real note on its string | 0.4 / 1.8 | 8.4 / 10.0 | 6.5 / 8.8 | 7.1 / 8.9 | 7.4 / 11.3 | 1.4 / 3.2 |
| a measured archtop, without these notes | 4.4 / 173 | 10.1 / 13.4 | 5.8 / 7.7 | 7.0 / 9.4 | 23.2 / 33 | 3.4 / 6.5 |
| **the learned archtop** | 1.3 / 5.0 | 5.9 / 8.2 | 6.2 / 9.2 | 4.3 / 6.7 | 5.4 / 9.3 | 1.3 / 4.0 |
| ... and given the note's other takes | 1.3 / 4.1 | 3.5 / 5.3 | 3.2 / 4.8 | 2.9 / 4.3 | 2.4 / 5.2 | 0.8 / 2.2 |
| ... with its response as coarse as it was | 1.4 / 4.5 | 6.5 / 9.0 | 7.4 / 10.2 | 5.1 / 8.1 | 5.7 / 10.4 | - |
| ... nor its knock | 1.4 / 4.3 | 6.9 / 9.1 | 7.7 / 12.7 | 5.2 / 7.9 | 5.7 / 10.1 | - |
| two plucks of the learned archtop | 0.3 / 0.9 | 2.3 / 3.2 | 2.1 / 3.1 | 1.7 / 3.3 | 2.2 / 3.8 | 0.4 / 0.9 |

(The rows that start with dots, but for each table's first, are from before the rings were mended - "The knock", below - and the plucks' places, and the notes' starts -
"Where a dynamic is plucked", and "Where a note starts". The measured archtop's pitches are
three to six semitones apart, where the Gretsch's are one or two: a note between two that far apart isn't much like either.)

- *A microphone is a pickup at the saddle*, in the tool: it hears the string's pull on the bridge, which has no comb. The rest of
  what's between the string and the microphone - the body, the air, and the room - is the learned response's.
- *The body rings by itself* (the engine's `body` part). A string that's held pushes on the bridge, and as it's let go, the push
  is gone at once. Under a high note's first partial, that's all that there is to hear, and the same peaks are there whatever the
  note is: the loudest at 168 and 447 Hz, 35 dB under the note, and gone in a third of a second. `node fit/body.js` measures their
  frequencies and fades. Above 868 Hz they're too near each other to be found, so they're put there evenly, each off its place a
  little. How loud they are is learned, and a harder pluck makes them only as much louder as it pushes harder (when the fit could
  choose, the softest notes were 1.2 dB further). Before the knock was learned, they were worth 0.4 dB as a note is heard, and 1.2
  at its attack. (With a pitch left out at a time, the fit was 7.8 dB away with it, and 8.6 without.) The pickup hears some of it,
  too, gone in 30 ms, and it isn't in its guitar.
- *The microphone and the pickup agree* on what's the guitar's, and not theirs: how hard its notes were plucked (0.5, 1.4, 2.1, and
  2.7 N, within a tenth but for the softest), and how much longer its strings are in their plane (0.79 and 0.71 diameters). The low
  strings' stretch is the pickup's: the microphone hardly hears it.
- *The pickup's place* is the fit's, 174 mm from the saddle (5.0 dB there, in closed form, 5.2 to 5.4 at 4 mm off, and 5.5 to 6.1
  at the other places tried, from 40 to 190 mm).
- *Its attack is what it does worst.* By the microphone it's 5.3 dB, where the measured archtop's is 7.2, and by the pickup it's
  no nearer than the measured one's (6.2, and 5.9) - on notes that it wasn't given ("A note's own start"). In closed form, where each note's pluck is where it fits best, it's
  nearer - but its places aren't a player's (from 20 to 190 mm, for one dynamic), so something else is in them.

**The library's classical guitar.** picosong's guitar was measured from the University of Iowa's recordings of a Raimundo 118, a
classical guitar, in an anechoic chamber: each fret of each string, plucked once at each of three dynamics. So here a learned guitar
and the library's own can be judged on one guitar. `node fit/splitRuns.js` parts the runs into notes. `node fit/closedFit.js
classical` learns it from 238 of them, and `node takes.js classical` scores it on 42: every third pitch, which it isn't learned from
on any string (the median / the 90th percentile):

| | pitch (cents) | heard (dB) | attack (dB) | levels (dB) | decay (dB/s) | fall (dB) |
|---|---|---|---|---|---|---|
| the next real note on its string | 3.3 / 66 | 7.7 / 12.3 | 6.9 / 11.5 | 6.5 / 9.8 | 7.6 / 16.2 | 2.1 / 5.4 |
| picosong's guitar, which was measured from these notes | 23.2 / 40 | 5.4 / 7.0 | 4.8 / 8.4 | 1.1 / 6.1 | 5.2 / 10.3 | 1.3 / 3.3 |
| picosong's guitar without these notes | 24.9 / 83 | 8.7 / 12.3 | 6.9 / 9.6 | 6.5 / 9.2 | 13.6 / 28.9 | 3.5 / 10.7 |
| **the learned guitar** | 4.3 / 21.8 | 6.4 / 8.5 | 5.9 / 8.7 | 4.7 / 8.0 | 6.5 / 13.1 | 2.5 / 4.8 |

- *It passes the first test*: on notes that neither has heard, it's nearer than the library's by every median. (Its attack was as near,
  7.0 dB, until a note had its own start - below. The library's is tuned to equal temperament, and the recording isn't, so its pitch
  isn't to be judged.) But the library's has heard every note that it plays, and then it's nearer by all but the pitch. So the
  learned guitar is the better guess, and not yet the better guitar.
- *The second test can't be made*: there's one take of each note. Its plucks vary as the archtop's do.
- *It took no new physics.* Its plain strings are nylon, and the engine's are steel, so its file gives nylon's density and modulus. The
  strings' stretch came to what's published: the high E's is 4.5e-5, and a maker's gauge and tension, with a laboratory's law for nylon's
  modulus, give 4.7e-5. (The B's and the G's are 6.3 and 11.9e-5, where the law says 8.1 and 16.6.)
- *Its body* rings at 105 Hz, its air, and at 225 to 238, its top.
- *The recording's rumble*, up to 65 Hz, is as loud as its softest notes. It's filtered out.
- *Another string has nothing to say of a partial at the same frequency*: of what the laws leave, a correlation of 0.03 in its level,
  and 0.02 in its fade. So what the strings share, the body's response, is learned as finely as it can be. The next fret's same
  partial has 0.3 and 0.5 ("A note's own partials").

**Where a dynamic is plucked.** A dynamic has one place in the preset, and it was its notes' places' median. But a note's own place can
be far from its player's. A string that's plucked 20 cm from one end has the levels of one that's plucked 20 cm from the other, and at
a high fret, the two are both near the hand: at the 18th, a pluck at 146 mm fits as well at 84. So it's the one place that fits the
dynamic's notes best together (`pluckedTogether`). With pitches left out, in closed form (as it's heard, its attack, and its levels, dB):

| | the notes' median | together |
|---|---|---|
| the classical guitar | 7.0, 7.3, 4.8 | 6.9, 7.1, 4.1 |
| the archtop's microphone | 8.5, 7.2, 5.2 | 8.4, 6.9, 5.3 |
| the archtop's pickup | 7.2, 5.5, 3.8 | 7.3, 5.5, 3.6 |
| the bass | 7.1, 5.9, 4.5 | 7.0, 5.6, 4.3 |
| the Gretsch | 3.8, 3.7, 2.5 | 3.8, 3.8, 2.6 |

On the goal's notes it was mixed, by 0.1 to 0.5 dB either way.

*And where they lean least* (2027-01-01). At the classical guitar's place for a hard pluck, 168 mm, its notes were as near as anywhere,
and all of them were dull: a place there takes the third partial from the high string's low frets, where a melody is. A distance
doesn't say that, as it's as far when half of the notes are bright. So the place's cost has how far the notes lean together, too - each
band's errors, with their signs, averaged over the notes (`leanOf`). With pitches left out, in closed form (as it's heard, and its attack):

| | without | with |
|---|---|---|
| the classical guitar | 7.0, 7.3 | 6.9, 7.1 |
| the archtop's microphone | 8.5, 6.6 | 8.4, 6.4 |
| the archtop's pickup | 7.2, 5.3 | 7.2, 5.2 |
| the bass | 7.0, 5.4 | 7.1, 5.5 |
| the Gretsch | 3.7, 3.4 | 3.7, 3.4 |

It moves the classical guitar's hard plucks to 96 mm, and the archtop's to 88 to 92, for all but the softest. On the goal's notes, the
medians are from 0.1 dB nearer (the classical guitar) to 0.2 further (the bass), and note by note, nothing is surely so: the means are
within 0.06 dB as they're heard, and the classical guitar's attack is 0.3 nearer (a standard error of 0.2).

*And each string has a place of its own* (`pluckedPlaces`). The high E string of the classical guitar was dull from 2 to 6 kHz by 8 dB, on its
first eight frets. Its partials that are about 9 cm long there are nearly the loudest in the recording, and a place of 96 mm takes them.
Fitted by itself, with a fifth of the pitches left out, the string was plucked at 140 mm at mf and at ff, and the B at 75 mm at both: a
hand isn't at one place for every string. But two or three pitches hardly say where it was, and a string's own place made the archtop's
pickup 0.2 dB further at its attack. So what a string's notes say counts by how many pitches they are, and what all of the dynamic's say
counts as 12. With pitches left out, in closed form (how much further the notes are, by their means, as they're heard, and at their attack):

| | each by itself | with the others |
|---|---|---|
| the classical guitar | -0.16, -0.20 | -0.24, -0.28 |
| the archtop's microphone | -0.01, 0.00 | -0.02, -0.09 |
| the archtop's pickup | 0.04, 0.24 | 0.01, 0.05 |
| the bass | -0.03, -0.03 | -0.01, 0.01 |
| the Gretsch | -0.05, -0.15 | 0.00, -0.05 |

On the goal's notes, note by note, the classical guitar is 0.31 dB nearer as it's heard (a standard error of 0.09), the archtop's
microphone 0.07 (0.04), its pickup's attack is 0.17 further (0.07), and the bass is 0.13 further (0.06).

**Where a note starts** (2027-01-01). A note was cut at its onset (`findOnset`), which is where it's first louder than what's before its
peak. But these recordings start at their notes, so what's before the peak is the note's own, nothing is louder, and the onset was the
peak: 1.5 ms before it, on 93 to 100% of the archtop's (by its microphone), the bass's, and the classical guitar's notes, and about half to
three quarters of the others'. So the notes were late, by the median, by 9 ms on the classical guitar, 10 on the archtop, 15 on the bass,
and 4 on the Gretsch, and were learned and judged without their plucks' first moments. The archtop says so itself: one pluck's two
recordings started 8.6 ms apart. Now a note starts where it's first as loud as a quarter of its loudest (`findStart`), and they start 0.1
ms apart or less. The goal's notes, by the guitars that were learned before and after, both judged on the right starts (the median, as
they're heard, and their attack):

| | before | after |
|---|---|---|
| the classical guitar | 7.1, 7.7 | 6.9, 7.3 |
| the archtop's microphone | 6.5, 5.8 | 6.3, 5.3 |
| the archtop's pickup | 6.0, 5.9 | 5.9, 5.7 |
| the bass | 6.6, 5.4 | 6.6, 5.2 |
| the Gretsch | 3.9, 3.7 | 4.0, 3.6 |

The library's own instruments' pipelines find their notes' starts as it was (`pluckOnset`), and they haven't been measured again.
Nor have the first fit's records been made again (`egfxset-screen.json`, `egfxset-contact.json`). How hard the notes were plucked is as it
was: on the guitars, all but the softest are within 7% (the pickup's loudest within 15%), by `pluckForce.js`.

**The knock** (the engine's `knock` part). A hard pluck starts with a burst of noise. It's between the partials, where the string has
nothing, and it's gone in a moment. Every instrument has it that was recorded at more than one dynamic, and the archtop's pickup hears
it as its microphone does. From 1.5 to 7 kHz, over a note's first 93 ms, re its strongest partial (each string's median, in dB for
each bin):

| | the softest | | | the hardest |
|---|---|---|---|---|
| the archtop's microphone | -77 to -65 | -65 to -53 | -55 to -44 | -46 to -38 |
| the archtop's pickup | -90 to -78 | -78 to -65 | -64 to -49 | -55 to -37 |
| the Gretsch (p's is its recording's own noise) | | -74 to -66 | | -68 to -58 |
| the bass | -85 to -37 | -48 to -32 | -41 to -29 | -37 to -24 |

- *What's learned of it* is how loud it is, by the third of an octave from 200 Hz to 9.5 kHz, and how much more it is for each
  doubling of the pluck's force: 6 dB on the bass, and as much as it's let (14) on the archtop and the Gretsch. Let be, it's 20 to
  25 there, which is no nearer with a pitch left out (the four instruments' distances, as they're heard, add up to 26.5 dB, and to
  26.3 with the limit). It fades at 700 dB/s, on every instrument. (Measured over its first 16 ms, it's from 460 to 940 dB/s
  on the archtop's two hardest dynamics, and the fits are about as near at any from 300 to 1000.)
- *It was learned far too quiet at first*, and the body's ring was, too. The fit had a moment's start in samples, where it's in
  seconds, so it took them to last 10 ms longer than they do at the second moment, and 50 at the third, and made them quiet, so
  that they wouldn't be heard there. Mended, on the goal's notes, as they're heard and at their attack: the archtop is 6.2 and 6.0
  dB by its microphone, from 6.9 and 6.6, and 6.5 and 6.4 by its pickup, from 6.5 and 7.5; the bass 6.2 and 4.7, from 6.6 and 5.0;
  and the Gretsch and the Stratocaster are within 0.1. It was found by playing what the fit had learned, a part at a time, beside
  what the fit takes it to be: *check a fit's picture of a part against the part, played* (the "noteCost" test does now).
- *What it's worth* (before that was mended), on notes that weren't fitted to, as they're heard and at their attack: 0.4 and 0.1
  dB on the bass, 0.3 and 0.3 by the archtop's pickup, 0.1 and 0.1 on the Stratocaster, 0 and 0.1 by the archtop's microphone, and
  nothing on the Gretsch. With a pitch left out at a time, in closed form, it's 0.6 and 0.8 on the bass, 0.3 and 0.4 by the
  pickup, and 0.1 and 0.7 by the microphone; the Gretsch's are within 0.1, either way.
- *What makes it isn't known.* It grows faster than the string's motion does, so it isn't a share of the pluck: something that a soft
  pluck hardly has - the pick's scrape, or the string on a fret.
- *It isn't the string's mass.* If the pick's or the finger's own noise went straight to the bridge, a heavy string's would be louder
  re the string's motion, by its impedance. With that in it (once, or squared), none is nearer as it's heard by more than
  0.1 dB, and the archtop's pickup is 0.2 to 0.4 further. Nor does it need a level of its own for each dynamic: one law of the force is as
  near.

**What a listener heard** (2026-12-31). A solo of 391 plucks was rendered with the archtop, and beside the library's acoustic guitar it
"needs work". The rows above hadn't said why, so its notes were compared with the recordings as music uses them:

- *About one pair of its plucks in ten was far too different.* Two of its plucks were 3.5 dB apart by the median, 5.3 at the 75th
  percentile, and 8.5 at the 90th, where two real ones are 3.0, 3.9, and 4.8. It was the pluck's angle, which varied by 31 degrees (a
  standard deviation), set by the median alone. At 20 they're 2.7, 3.6, and 5.0. *Judge a spread by its tail, too*: a song has hundreds
  of plucks. (With the knock and the body's ring as loud as they should be, the tail is too wide again, and it isn't mended: 6.2 dB at
  the 90th percentile by the microphone, where two real ones are 5.1, and 6.6 by the pickup, from 5.3. It was mended later - "A player's variation".)
- *Its response was too coarse.* A curve with three knots to the octave can't have a body's peaks. It has ten now (its smoothness was
  chosen with a pitch left out at a time: the archtop is 8.1 dB away by its microphone, from 8.5, and 7.6 by its pickup, from 7.8; the
  bass 6.7, from 6.9; and the Gretsch 3.8, as it was). On the goal's notes it's worth less: 0.1 dB as it's heard by the microphone, and
  0.2 at its attack. The bass is 0.1 further there as it's heard, and the others are within 0.03.
- *It doesn't fall fast enough at first*, and that isn't mended. By the median, a real note of the archtop has fallen 2.2
  dB by 50 ms, 5.6 by 200, and 16.7 by 800, and a learned one 0.9, 3.6, and 13.4. By the pickup it's the same, and the bass has it
  from 300 to 800 Hz (5.5 dB by 200 ms, and 1.6). The Gretsch hardly does (2.7 and 2.6). The yardstick has a row for it now
  (`fall`). With the body's ring and the knock mended, the archtop's microphone is 1.1, 4.1, and 14.2, over all of its notes, but on
  the goal's notes, the row is no better: 1.1 dB, from 1.0, the bass's 1.8, from 1.6, and the others' as they were. It's the fit's,
  and not the engine's: the closed form is as wrong. Tried, with a pitch left out: the string's two vibrations, one that the bridge
  takes more of (from 0.2 dB nearer as it's heard to 0.3 further), and a part of each partial that fades 200 dB/s faster, with the
  note's loudness in the fit's cost (the archtop 0.1 dB nearer as it's heard and at its attack, and its loudness 1.7 dB off, from
  2.0; the bass 0.1 further as it's heard). Neither takes away more than a third of it.

**What a listener heard, again** (2027-01-01) - the same solo, with the classical guitar:

- *Some bad notes.* 18 of its 391 plucks were turned more than 40 degrees, started softly, and swelled, by up to 27 dB. And a high C was 2.4
  and 3 standard deviations from its player's place and angle. So the angle varies less, and no pluck strays further than two
  ("A player's variation"): the furthest is 9 dB from the same note, unvaried. The listener heard no more of them.
- *It was dull.* From 2 to 6 kHz it was 4.8 dB under the same solo of the real recordings' notes, and 3.7 with its plucks where its
  notes lean least, on each string. From 800 to 2000 Hz it was 4.4 under, and then 3.0. With each note's own partials (below), it's 1.0
  over from 2 to 6 kHz, and 1.4 under from 800 to 2000 Hz. As it's heard, the solo is 4.2 dB from the real notes', from 5.5, where the
  library's guitar, which was measured from them, is 3.0. (So is this one now: a solo plays notes that it was given, the goal's, too.)

**A note's own partials** (2027-01-01 - `own.js`, `instruments/presets/<name>Own.json`). Note by note, the learned classical guitar isn't
dull: from 800 to 2000 Hz, its notes are 0.2 to 0.6 dB over the real ones' by their means. But summed, as a solo is, they're 1.4 to 2.3 dB
under, as the real notes are so much more unlike each other, and the bright ones are most of what's heard. What the laws leave of a
partial's level is 7 dB (a standard deviation - 4.5 on the Gretsch, and 8 on the bass), and of its fade, 40 to 60%. And it's the note's:

| what's left of a partial is the same (a correlation, the fitting notes) | the next take | the next dynamic | two away | the next fret | two away |
|---|---|---|---|---|---|
| its level: the classical guitar | - | 0.33 | 0.47 | 0.28 | 0.14 |
| the archtop, by its microphone, and its pickup | 0.76, 0.71 | 0.52, 0.46 | 0.46, 0.26 | - | - |
| the bass | 0.78 | 0.49 | 0.31 | - | - |
| the Gretsch | 0.60 | 0.16 | 0.19 | 0.17 | 0.18 |
| its fade: the classical guitar | - | 0.46 | 0.37 | 0.21 | 0.06 |
| the archtop, by its microphone, and its pickup | 0.66, 0.71 | 0.48, 0.47 | 0.43, 0.34 | - | - |
| the bass | 0.53 | 0.45 | 0.34 | - | - |
| the Gretsch | 0.67 | 0.42 | 0.24 | 0.05 | 0.10 |

So it's learned, as the laws are, and a note has what the recordings near it most likely say (`likelyLeft`). How much nearer that is than
the laws alone, note by note (the mean, and its standard error), on a take that it wasn't given, and on a pitch that it wasn't:

| | heard (dB) | attack (dB) | levels (dB) | decay (dB/s) | fall (dB) |
|---|---|---|---|---|---|
| another take: the archtop's microphone | -1.17 (0.15) | -0.13 (0.17) | -2.53 (0.21) | -2.66 (0.35) | -0.36 (0.12) |
| its pickup | -1.40 (0.20) | -0.77 (0.25) | -1.81 (0.21) | -2.45 (0.31) | -0.11 (0.10) |
| the bass | -0.86 (0.18) | 0.28 (0.28) | -1.95 (0.24) | -1.29 (0.40) | -0.51 (0.16) |
| the Gretsch | -0.55 (0.08) | -0.17 (0.08) | -1.35 (0.11) | -2.13 (0.19) | -0.37 (0.06) |
| another pitch: the classical guitar | -0.34 (0.10) | -0.52 (0.14) | -0.17 (0.11) | 0.02 (0.37) | -0.19 (0.11) |
| the Gretsch | -0.16 (0.06) | -0.19 (0.06) | -0.35 (0.08) | -0.14 (0.18) | -0.03 (0.04) |
| the archtop's microphone, and its pickup | 0.04, 0.02 (0.02) | 0.07, 0.04 | -0.03, 0.00 | -0.02, -0.09 | -0.01, 0.01 |
| the bass | -0.09 (0.06) | -0.06 (0.03) | -0.07 (0.03) | -0.02 (0.03) | 0.05 (0.03) |

- *On a note that it was given, its levels are as near to a take as another real take's are, and its fades nearly are.* What's left is the
  note's start (the archtop's attack is 4.8 dB, and two real takes' 2.6 - next), how its partials beat, and the sound between them.
- *On a pitch that it wasn't given*, the frets beside it say a little. The archtop's and the bass's recorded pitches are three frets
  apart, which says nothing.
- *Levels alone* are most of it as it's heard (-0.91, -1.00, -0.42, and -0.34). The fades are the rest, and nearly all of the decay's.
- *What makes it isn't known.* It isn't the body's, as another string has none of it at the same frequency, and it's nearly unrelated from
  one partial to the next (0.06 to 0.17; the bass's 0.46), so it isn't a smooth curve of its own. It's to be explained, not only kept.
- (How much a fade says of another was measured again with the starts, from what the files keep. It's less than it was first taken to
  be, which was worth 0.1 dB/s of the decay.)
- *Levels at random*, of the same size, aren't it. They make a guitar's notes as unlike as real ones, and mend the classical guitar's
  dullness, but each note is 1 to 1.8 dB further from the real one, the archtop's are too unlike, and the solo is 7.0 dB from the real one.

**A note's own start** (2027-01-01 - `start.js`, and `own.js` and its files, as the partials' are). The ear model's first frame is a note's first
23 ms, and there the learned guitars were furthest from a real take, re how near two real takes are. It isn't where a note is cut, its
partials' phases, or (but on the bass) its loudness. It's how loud each partial starts, re what it is at 0.1 s, and how loud what's
between the partials is, in each of the ear's bands - the knock, and the body's ring. With both taken from a take itself, its attack is
1.8 to 3.4 dB. And both are the note's, as its levels and fades are:

| what's left of a note's start is the same (a correlation, the fitting notes) | the next take | the next dynamic | two away | the next fret | two away |
|---|---|---|---|---|---|
| a partial's: the classical guitar | - | 0.30 | 0.20 | 0.24 | 0.27 |
| the archtop, by its microphone, and its pickup | 0.77, 0.74 | 0.38, 0.23 | 0.26, -0.03 | - | - |
| the bass | 0.80 | 0.60 | 0.40 | - | - |
| the Gretsch | 0.74 | 0.19 | 0.03 | 0.23 | 0.06 |
| a band's ring: the classical guitar | - | 0.43 | 0.32 | 0.52 | 0.44 |
| the archtop, by its microphone, and its pickup | 0.90, 0.83 | 0.70, 0.57 | 0.53, 0.38 | - | - |
| the bass | 0.87 | 0.72 | 0.58 | - | - |
| the Gretsch | 0.86 | 0.39 | 0.29 | 0.66 | 0.57 |

So a recording's file keeps how loud each of its partials starts (`starts`), and how much louder its knock and its body would ring for
what's between them to be as loud as it was recorded (`rings`), each by what the laws leave. A frame that short can't tell a low note's
partials apart, so they're the sinusoids, at their known frequencies, that leave the least of it. A partial's start is a gain that holds for 12 ms,
and is gone by 45 (the response's `responseStart` - a note without one is the same, sample for sample). How long it lasts hardly
matters: gone by 30 or 80 ms, it's within 0.03 dB. What it's worth, beside the note's own levels and fades (as above):

| | heard (dB) | attack (dB) | its median | another real take's | fall (dB) |
|---|---|---|---|---|---|
| another take: the archtop's microphone | -0.41 (0.06) | -1.80 (0.18) | 4.8 -> 3.1 | 2.6 | -0.36 (0.18) |
| its pickup | -0.32 (0.05) | -1.32 (0.18) | 4.4 -> 3.1 | 3.0 | -0.10 (0.11) |
| the bass | -0.56 (0.09) | -2.46 (0.38) | 5.1 -> 3.3 | 3.7 | -0.11 (0.11) |
| the Gretsch | -0.14 (0.01) | -0.64 (0.06) | 3.5 -> 2.8 | 2.1 | -0.15 (0.04) |
| another pitch: the classical guitar | -0.09 (0.05) | -0.47 (0.17) | 7.0 -> 6.0 | - | -0.23 (0.11) |
| the Gretsch | -0.04 (0.01) | -0.18 (0.05) | 3.9 -> 3.8 | - | -0.04 (0.03) |
| the archtop's microphone, and its pickup | 0.01, 0.03 (0.03) | 0.07, 0.20 (0.14) | 5.4 -> 5.3, 6.2 -> 6.2 | - | 0.04, -0.01 |
| the bass | -0.08 (0.05) | -0.51 (0.30) | 5.7 -> 5.7 | - | 0.02 (0.01) |

- *On a note that it was given, it starts about as near to a take as another real take does*, by the median, on the bass and the archtop's
  pickup, 0.4 dB further on its microphone, and 0.7 on the Gretsch. Its levels and its fades don't change.
- *On a pitch that it wasn't given*, it's nearer where the recorded pitches are a fret or two apart, and not shown where they're three.
- *Its plucks are as unlike as they were*, by the median and by the tail: a note's start is each of its plucks'.
- *The solo is no nearer* ("What a listener heard, again" - 4.2 dB from the real notes', as it was), but it's as bright: 0.1 dB under from 2 to
  6 kHz, from 1.0 over, and 1.3 under from 800 to 2000 Hz. Its plucks vary, and each is judged against one take.
- *What makes it isn't known.* Another string has hardly any of it at the same pitch (0.07, and 0.14 of a band's), so it isn't the body's alone.

**A note's own beats** (2027-01-01 - `beats.js`, and `own.js` and its files). A partial is two vibrations, a few tenths of a hertz apart, and
the engine had turned each one's two at an angle of its own, at random: it wavered as much as a real one does, and out of step with it, so
a note was further from its recordings than it is with no beat at all. But how the two start is mostly the note's. Between two takes, one's
strength re the other's varies by 1.7 dB on the guitars (2.5 on the bass), and its place in its turn by 25 to 31 degrees (41). So a partial's beat is learned from all of its note's takes at a dynamic, together: how far apart its two vibrations are,
how much faster the second fades, and how strong it is, a complex number. It's the one that leaves the least of how the partial's level
strays from a straight fade, and the weakest that does. The levels are what's used, and not the phase, which a loud note's glide hides. What
it's worth on a take that it wasn't learned from, re any angle at all (the mean, and its standard error):

| | no beat | the note's other takes' | one other take's | the median: any, none, and the other takes' | another real take |
|---|---|---|---|---|---|
| heard (dB): the archtop's microphone | -0.36 (0.05) | -0.66 (0.07) | -0.61 (0.07) | 4.6, 4.0, 3.7 | 2.9 |
| its pickup | -0.43 (0.06) | -0.54 (0.11) | -0.50 (0.08) | 4.4, 3.9, 3.4 | 3.3 |
| the Gretsch | -0.22 (0.02) | -0.42 (0.04) | -0.40 (0.04) | 3.4, 3.1, 2.9 | 2.3 |
| the bass | -0.15 (0.04) | -0.42 (0.09) | -0.20 (0.12) | 5.5, 5.5, 5.2 | 4.8 |
| decay (dB/s): the archtop's microphone | -1.5 (0.1) | -2.3 (0.3) | -2.1 (0.3) | 3.9, 2.6, 1.9 | 2.1 |
| its pickup | -1.6 (0.2) | -2.5 (0.4) | -2.4 (0.4) | 3.8, 2.5, 2.2 | 2.0 |
| the Gretsch | -1.6 (0.1) | -1.7 (0.2) | -1.8 (0.2) | 3.6, 2.0, 1.6 | 1.8 |
| the bass | -1.0 (0.2) | -1.3 (0.3) | -0.7 (0.4) | 8.2, 7.6, 7.6 | 7.1 |

- *A note's partials fade as another real take's do now*, within 0.3 dB/s on the guitars and 0.6 on the bass, by the median. Its levels and its attack
  are as they were.
- *They waver nearly as much as the recordings' do* on the guitars (by the mean, 0.6 to 1.2 times as much in each of four bands, where
  with no beat it's a third at most), and half as much on the bass above 300 Hz.
- *On a pitch that it wasn't given*, a partial has no beat ("What didn't help"), where it had one at random. By the medians, it's 0 to 0.4 dB
  nearer as it's heard on the five guitars, and its partials' fades are 0.3 to 1.1 dB/s nearer. But its early fall is 0.1 to 0.4 dB further on
  four of them, the bass's most (1.8 dB, from 1.4), and 0.2 nearer on the Gretsch.
- *One take is nearly enough*, so the classical guitar, which has one take of each note, has them.
- *Some aren't beats*: a seventh of them (a quarter of the Gretsch's from the 12th partial up) are a second, weaker vibration at nearly the
  same pitch that fades more slowly, which is a fade in two stages.
- *It's kept in the frame that's measured*: a partial is as loud at 0.1 s as its own level says, and starts as its own start says, whatever
  its beat does between.
- *The solo is hardly nearer for them* ("What a listener heard, again"): 3.8 dB from the real notes', and 3.9 without them, as most of its
  notes are gone in a third of a second. It was 4.2. What's nearer is its plucks' variation, which is less ("A player's variation"): with
  none, it's 3.6, as each pluck is judged against one take. It's 0.4 dB under from 2 to 6 kHz, and 1.0 from 800 to 2000 Hz.
- *A rendered note's start is looked for from its first sample* (`findStart`), and no more than 0.2 s before its loudest only in a recording. A
  note that swells was cut short, and a beat can make one swell.

*A note that isn't recorded can hardly have it.* With each partial's own level, and nothing else of its own, the archtop's fitting notes
are 3.5 dB away, in closed form, from 6.5 (with its own noise, 5.7; with its own fades, 5.0). But what the laws leave of a level is the
same from take to take (a correlation of 0.74), less so at the next dynamic (0.47, and 0.15 on the Gretsch) and from soft to loud (0.28,
and -0.03), and another string has nothing of it at the same frequency (-0.05), as a body's would. On the Gretsch it's 0.42 at the next
fret (0.17 as the guitar plays, with one place for a dynamic's plucks), 0.21 at two, and 0.08 at three - the notes that were recorded one
after the other, with the hand where it was. So a note that isn't recorded has little of it, and its distance to one take has a floor that
isn't two plucks' of one note. What's worth mending is what's wrong the same way on every note, as the fall is.

**Where the rest of the error is** (what was recorded of each note, put in the closed form's place - the fitting notes' median, in dB
as it's heard):

| | the Gretsch | the Stratocaster |
|---|---|---|
| the learned laws | 3.4 | 5.0 |
| ... with the sound that was recorded between the note's partials | 3.0 | 4.6 |
| ... with each partial's own level, and its own fade | 2.8 | 4.5 |
| ... with both | 2.4 | 4.2 |

So the laws take most of what this picture of a note can give - steady noise, and partials that each fade at one rate. **What's
missing is that a partial is two vibrations, each its own**: with its own two, and their beat, for every partial down to 70 dB below the
strongest, the Gretsch's notes are 2.1 dB away, and the Stratocaster's 4.1 (a third of the notes).

*They repeat.* On the goal's 48 notes, with each partial's vibrations taken from one take, and judged on another take of the note:

| | heard | by p, mf, and f |
|---|---|---|
| one fade for each partial | 3.5 / 5.5 | 3.6, 3.1, 4.4 |
| two vibrations for each partial | 3.0 / 5.5 | 2.8, 2.1, 4.0 |
| the measured guitar, which was measured from these takes | 2.9 / 4.6 | 2.8, 2.4, 3.3 |
| two plucks of the note | 1.8 / 3.8 | |

*They're not the guitar's to learn: they're the note's* ("A note's own beats" - this said that they're each pluck's, which is only so of a
little of them). What sets them was looked for in three places:

- *The body, or the neck*: no. What a smooth law leaves of a partial's fade is the same from take to take on the Gretsch (a
  correlation of 0.94, between halves of its takes), and has nothing in common with another string's at the same frequency (-0.09
  within 0.5%, and 0.01 within 2%; on the Stratocaster, 0.06 and 0.04).
- *The fret, or the finger*: hardly. One extra length for a whole note leaves out 9.5% of a partial, one for its string 9.7%, and
  another note's 13.6% (on the Stratocaster, 18.1, 18.9, and 20.4 - and 19.6 for the same note's at another pickup).
- *The pluck*: their frequencies and fades are the string's (on the Gretsch, fixed from soft takes, they fit a medium one nearly as
  well as another medium one's do - 6.5% left out, and 6.1), but how much of each there is, and so how they beat, changes with the
  pluck.

So a partial's course in time hardly carries to a note that's plucked again, when it's taken whole (each take with its own levels, and only its strong partials'
courses replaced - the fretted notes' median, in dB as it's heard):

| the course is from | the Gretsch | the Stratocaster |
|---|---|---|
| the take itself | 2.8 | 3.8 |
| another take at the same dynamic (the Stratocaster's is at another pickup) | 3.2 | 5.3 |
| another take at another dynamic (p and mf) | 3.3 | - |
| the next fret's | 4.0 | 5.0 |
| the learned laws | 3.6 | 4.9 |
| the learned laws, without a beat | 3.4 | 4.5 |

(The Gretsch's takes at another dynamic are of its p and mf notes only: on those, they're nearer than the laws in 49% of them.)
On the Stratocaster, a second real take is further from a take than the laws are. The Gretsch's takes at one dynamic are more alike than a
player's plucks are, and so is its row for two plucks. And a beat that's out of step is further than none, so the distance to one
take prefers a guitar that doesn't beat, which a real one does: judge the beat by how much it ripples, and how much that varies.

What else is known of the rest:

- *The Stratocaster's first 30 ms, from 2 to 8 kHz*, are 7 to 13 dB louder than its partials' later course says. It's at the
  partials, and not the pick's noise between them: they fall at 100 dB/s, and then slow. (Measured again, each partial against its
  own fade from 0.12 to 0.45 s, it's 2 to 3 dB at 1.5 to 3 kHz, and less above. It isn't worth a part of its own - "What didn't
  help".)
- *The sound between the partials* is worth 0.4 dB. By 1.5 s it's half of what's heard; about a quarter of its tones' power is
  within 12 cents of an open string's partial, and on the Stratocaster, an eighth is hum.
- *The loud notes* are the furthest, by every row.

(These were measured once, in closed form, by scripts that aren't kept. The commit that added this section, `f38ee90`, says that
what's left is mostly the sound that isn't a note's own partials. It isn't.)

And the laws carry: in closed form, the Gretsch's held-out notes are 3.5 dB away, where its fitting notes are 3.4.

**What didn't help** - don't try these again without a new reason:

- *Each string's own response*, again, with the response as fine as it is now: with pitches left out, the classical guitar is 0.2 dB nearer
  as it's heard and at its attack, and the four others are 0 to 0.6 further. Nor each string's own loss at its end, or nylon's
  own loss (a loss angle of 0.02), on the classical guitar: within 0.1.

- *A brightness for each string* (a tilt of its response): with pitches left out, the classical guitar was 0.2 dB nearer as it's heard, and
  the archtop's pickup and the bass were 0.1 to 0.5 further. Where each string was plucked was the better reason (above).
- *A note's own brightness, the same each time it's played*: the solo was 6.1 dB from the real notes', from 5.7. It's wrong at random.
- *A response of the string's stopped length* (a high fret's brighter or duller): with pitches left out, a little nearer, and on the
  goal's notes, the classical guitar was 0.3 dB nearer as it's heard, and the archtop 0.5 further.
- *For the attack*: a knock that fades faster (2000 dB/s), one that's brighter at a harder pluck, and a partial that rises slower.
- *For a note's start* (2027-01-01): what every note's start has in common, as a law, for the pitches that weren't recorded (each octave's mean,
  and each dynamic's - with a pitch left out, the archtop's attack was 0.1 to 0.2 dB further, and the bass's 0.1 to 0.9), and a note that's
  played, measured, and mended, twice, before it's heard (0 to 0.3 dB of a recorded note's attack, for three renders in place of one).
- *A beat for a partial that no recording has* (2027-01-01), for the pitches that weren't recorded: one of those that the guitar's partials
  near its frequency have. Drawn at random, they waver as much as the recordings' do, but with a pitch left out, none of five ways (any
  beat, or only those that swing; as strong, or half as; the partial's level kept at 0.1 s, or over its first second) is shown to be
  nearer than none on any but the archtop's pickup, and the classical guitar is 0.3 to 0.7 dB further with each. So a note has none of its own there, and a
  pluck's variation gives it one.
- *For a note's own beats*: two vibrations that may fade more unlike each other (by 15 1/s, and not 4, and one a seventh as fast as the
  other, and not a third), and a beat that's learned from 60 ms on, which can start wrongly.
- *The weaker of a partial's two vibrations fading faster* (2027-01-01), as it does on real guitars (1.2 to 1.8 times as fast, the bass's
  unclear). At 1.25 times, with the two's frequencies split by the bridge, too, partials waver more as real ones do over four draws of the
  partials' angles, but the worst dips stay, and the classical guitar's decay and fall are 0.4 dB/s and dB further.
- *For the missing highs* (2027-01-01): fades fitted only to what's over a recording's noise, weak partials counted by the modeled level, too,
  and a last stage of the fit with the pluck's places shared. On the goal's notes it's -0.26 to 0.20 dB as it's heard by the medians. But it
  fills the pluck's comb in, so two plucks of a note are too alike (the archtop's 2.2 dB, from 2.7, where two real ones are 2.9), and the
  solo is duller from 800 to 2000 Hz (4.1 dB under, from 3.0). With the comb held as it was, neither is so, and nor is the gain.

- *Each string's own curve of its end's loss, and of its response*: nothing on the Gretsch's held-out notes (3.50 to 3.51 dB, and
  3.46), and 0.1 dB on the Stratocaster's.
- *A stronger in-plane vibration, or one that the bridge takes more or less of*, on the Stratocaster: from 5.0 to 6.7 dB. Nor one that's
  weaker at a higher frequency, on either guitar (24 settings: none is nearer by more than 0.1 dB).
- *Dead spots* - a string that fades fast where the neck has a mode. The Stratocaster's strings don't agree at the same fret and
  frequency (a correlation of 0.13 at most). What's left of a fade goes with its string (0.4, between frets and partials beside
  each other).
- *A pick that's still moving as it lets go*: 5.7 dB as it's heard, where a pick that lets go at rest is 3.6.
- *The frets' contact*, for the loud notes' washed-out comb: it helps at 2.9 N with the pluck held at 12 cm, and a harder contact
  is worse. With its curves, it's the learned `responseComb` instead. At the forces that the notes were plucked with, on both
  guitars' loud notes, with and without friction: every distance but the pitch's is larger with the frets on (the Gretsch's is 4.8
  dB as it's heard, and 4.95 with them; the Stratocaster's 5.6, and 6.8 to 6.9), and larger yet as the strings are lower.
- *A quick fall at a note's start*, learned. A loud note's partials from 1500 to 3000 Hz start 2 to 3 dB louder than their later
  fades say, on both guitars, and strong partials do, too, so it's theirs, and not a burst over them; a soft note's hardly do. With one
  added (2 to 6 dB, over 8 to 30 ms, above 1 or 2 kHz - 18 settings), the Gretsch's loud notes' attack is 0.4 dB nearer at most, and the
  Stratocaster's is further. Neither guitar is nearer as it's heard, at any dynamic.
- *A nearer pickup*, for the same (its distortion adds to a stiff string's partials just above their pitch, which is where the
  extra is). It makes most of the Gretsch's, and neither guitar is nearer as it's heard. The engine adds the distortion after the
  learned response, and not before it, as a pickup does; in its order, the Gretsch is 0.1 dB nearer as it's heard, and the
  Stratocaster 0.2 further.
- *A finger's press*, for the bass's exact harmonics, its flat starts, and its plucks' differences (2026-12-31). The string runs on to a
  finger 8 or 18 mm behind its fret, and is pressed onto the fret by a force: its end lifts when the string pulls harder than that, and
  slides in its plane when friction (0.2) doesn't hold it. A string that's free of its fret is as long as from the bridge to the
  finger, so it's flat, and it starts flat as the recordings do: A1 at p by 22, 22, 11, and 2 cents at 50, 100, 200, and 400 ms (0.6 N,
  18 mm), where the recordings are 17, 10, 2, and 1. But its harmonics aren't theirs - at such presses, they're under the string's own
  places, where the recordings' are 14 dB over. And no press is nearer as it's heard: over the 32 fretted notes that the bass was
  fitted to, a press of 0.6 of the pluck's force is 6.83 dB, and none is 6.76 (its pitch is nearer: 2.3 cents, from 2.9). A press for
  each fret, chosen on half of its takes, is 6.63 on the other half, from 6.87 - and a pluck's place chosen so is 6.59, so it's the
  choosing. It does make two plucks as different as real ones are (4.95 dB, at 0.4 and 0.9 of the pluck's force, from 2.6), as
  anything that varies enough would. Without the learned `responseComb`, the press is worth 0.35 dB (7.44 to 7.09), so a part of what
  was learned there may be the press's.
  To try anything that drives a string's modes as they ring, put `responseComb` in the note's start, and `responseFrequency` in a
  filter of its sound: as gains of the modes, they're only right for a string that rings freely (a mode that's plucked at its node is
  silent until something drives it, and its gain is in the thousands).

- *One place for each dynamic's plucks* in the fit, as they're played, and not each note's own. With pitches left out (the median, in
  dB as it's heard): the Gretsch 3.8 with either, the bass 7.1 from 7.5, the archtop's microphone 8.5 from 8.6, and its pickup 8.3 from
  7.9. The levels are nearer on three of the four. A place within 6 or 12 mm of the dynamic's is no better.
  Nor, with the knock, do places that a dynamic's notes share as they're learned from, from several starts: 0.1 to 0.3 dB nearer in the
  levels on three of them, and the Gretsch's attack is further. With the knock, and places within 12 or 30 mm: the archtop's microphone 8.0 from 8.5, and its pickup 7.9 and 8.1 from 7.8; the bass
  6.8 and 6.6 from 6.9, and the Gretsch 3.9 and 3.8 from 3.8.
- *Two speeds of fading*, for the early fall (2026-12-31): a partial's two vibrations, one of which fades faster, by a ratio
  that's learned, with how far a note has fallen in the fit's cost. The closed form falls as it should, but with a pitch left out
  it's no nearer as it's heard (the archtop 8.3 dB by its microphone, from 8.1, and 7.4 by its pickup, with either; the bass 7.3,
  from 7.1; the Gretsch 3.8), and played by the engine, each partial's share of the two is its own, so its fade is, too, and not
  the recording's: 0.1 to 1.1 dB further on all five guitars. *The early fall grows with the pluck*: by 200 ms, the bass's notes
  have fallen 1.6, 3.0, 5.1, and 7.3 dB, from pp to ff, and the learned bass's 1.7 to 3.1. The softest notes fall as they should.
  On the bass it's its upper partials', and not its first one's: by 200 ms, an ff note's first partial has fallen no more than a
  pp note's, its 4th to 6th 7 dB more, and its 11th to 16th 12 dB more.
- *The frets, for the bass's early fall*: with them on, loud notes fall faster, but they're further as they're heard at every
  height (the f notes 6.6 dB, from 6.2, at 1.2 mm, and the ff notes 8.2, from 6.8, at 2 mm). (The learned `responseComb` was put
  in the note's start for this, as is said above.) On the bass, tones at the sums of two partials' frequencies are as loud as its
  own upper partials from p up, which is a pickup's distortion, or the string's stretch. They don't grow from there, so they
  aren't the fall.
- *A harder pluck on the thick strings*, for their dull loud notes: each dynamic's own brightness, or each string's at each
  dynamic. With a pitch left out, none of the four is nearer by more than 0.03 dB as it's heard, and the bass is 0.3 to 0.4
  further.
- *More pitches.* The archtop was learned from 11, and the bass from 9, where the Gretsch has 31 - but the Gretsch learned from 9
  is 4.0 dB from the pitches that it wasn't given, from 3.8, and from 5, 4.4. What the instruments' distances go with is how far
  apart two of their real plucks are: the learned Gretsch is 2.2 times that, the archtop 2.1 and 2.0, and the bass 1.4.
- *A last step of the fit through the engine* (a dozen broad changes of what's learned, each kept if the engine's notes are
  nearer): it was how the rings' fault was found. With a third of the pitches left out, only the changes of the rings carried.
- *A body that rings as the string's speed says* (re the bridge's force, and not the pluck's wave): 8.0 dB as it's heard, from 7.8,
  and its attack 7.5 with either. Both are the same physics but for how a string's tension and mass are in the learned response.

**What's seen, and not modeled**: the Gretsch's loud notes start 4 to 9 cents sharp, on each partial from the first to the seventh,
where the modeled ones start 2, and they lose most of it in 20 ms - as if the string is stretched by more than its later glide
says. The Stratocaster's don't. A loud note makes the open strings ring - below 400 Hz, three quarters of the peaks that aren't a
note's own are within 10 cents of an open string's partial (by chance, 8%). And each fret has its own pitch, which would take the
pitch's error to 1.8 cents.
