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

The main model plays only notes whose pluck reaches no fret (frets off - see `../README.md`). A recorded note plucked
harder than its contact limit can't be played honestly, so it's neither fitted nor judged: one whose initial pitch glide
exceeds the model's at the note's contact limit by more than the glide's threshold. The report says how many notes
that excludes, by string and by set.

### The screen's first run (2026-12-06, before any fitting)

`node fit/screen.mjs` -> `egfxset-screen.json`. As written above, the screen excludes only fret 22 (30 notes, 4%):
the default instrument has 21 frets, so it has no contact limit there (a 22-fret preset's limits are to be computed).
No note is excluded by its glide - but that's because hearing's glide threshold (0.1 ERB) is 30 - 60 cents at these
pitches, and no recorded glide is over 13 cents: by hearing, no glide here is distinguishable, which isn't the same as
a soft pluck.

The glide's size is the pluck's measure. The model's glide grows as the force's square (halving the force divides it
by 3 - 4), so a note's force re its contact limit is the root of its glide's ratio to the model's at the limit. By
that, the recording's median pluck is 1.58 times its limit (10% - 90%: 0.75 - 2.54); 465 of the 660 notes with a limit
were plucked over 1.25 times it, even 15 of the 30 open notes, which no fretting finger raises. On the fitting set, 65
of 204 notes would remain. Most of the recording is regime (c) - the owner decides whether the fit runs on what
remains, or the screen is reconsidered.

## The stages

Each stage tunes a few values against the features they physically control, so each value is identifiable. The
instrument's values are one set for the whole guitar; the gesture is fitted per note, or as a distribution.

| stage | values | features | class |
|---|---|---|---|
| 1. geometry | the pick's position (per note); the three pickups' positions; each string's saddle (its length) and tuning; the string set (10-46 or 9-42) | the pattern of weak partials (the pluck's and the pickups' combs); the fretted notes' pitch (intonation); inharmonicity | gesture; construction; setup |
| 2. the circuit | the pickup's inductance, resistance, capacitance, and eddy-current loss; the cable's capacitance, the volume pot, the input's resistance and capacitance | the spectral envelope (the pickup's resonance) | build (one specimen's values - below); the recording chain |
| 3. decay | the saddles' seating, the nut's fit, the neck's joint, the hand's damping, the wound strings' loss (it stands in for their age) | each partial's decay | construction; gesture; the strings' state |
| 4. the attack | the release's time and angle, the pluck's force (per note) | the onset's spectrum; the glide | gesture |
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
