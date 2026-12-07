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
  angle no steeper than its own - so it doesn't identify either. The string height's own evidence is the fretted
  notes' pitch (pressing a higher string to its fret stretches it more), which is stage 1's.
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
| 1. geometry | the pick's position (per note); the three pickups' positions; each string's saddle (its length) and tuning; the string height, the relief, and the fret count (22); the string set (10-46 or 9-42) | the pattern of weak partials (the pluck's and the pickups' combs); the fretted notes' pitch (intonation); inharmonicity | gesture; construction; setup |
| 2. the circuit | the pickup's inductance, resistance, capacitance, and eddy-current loss; the cable's capacitance, the volume pot, the input's resistance and capacitance | the spectral envelope (the pickup's resonance) | build (one specimen's values - below); the recording chain |
| 3. decay | the saddles' seating, the nut's fit, the neck's joint, the hand's damping, the wound strings' loss (it stands in for their age) | each partial's decay | construction; gesture; the strings' state |
| 4. the attack | the release's time and angle (per note, no steeper than the screen's angle for it), the pluck's force (per note) | the onset's spectrum; the glide | gesture |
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

## The tool

`node fit.mjs <recording spec>` (this folder's `egfxset.json`): one command, its slow steps cached (`../cache/fit/`),
its run logged (`../runs/`), producing a preset in the instrument layer (`../instruments/presets/`), labelled fitted,
with its recording named. Fitting another guitar is the same command with another recording's spec.
