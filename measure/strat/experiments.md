# Construction experiments

Each changes one thing of the instrument (instruments/experiments/), its expected direction written first - for each regime it's run in; its notes against the instrument's.

- regime (a): E4 fret 0, E4 fret 7, B3 fret 0, B3 fret 5, G3 fret 0, G3 fret 12; 0.5 N
- regime (c): E2 fret 0, E2 fret 5, G3 fret 0, E4 fret 0, E4 fret 7; mf, ff - the frets on

## action-raised - the action 0.4 mm higher at the 17th fret (2.0 mm for 1.6)

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Audible: the largest change 0.1 thresholds (level, G3 fret 12).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| contacts unchanged | regime (a): the string reaches no fret either way | 6 of 6 | E4 0: 0 -> 0; E4 7: 0 -> 0; B3 0: 0 -> 0; B3 5: 0 -> 0; G3 0: 0 -> 0; G3 12: 0 -> 0 |
| level up (fretted notes) | a fretted string pivots on its fret's top toward the pickup's pole (the open string's height over it is the setup's); with a higher action the fret is further below the open string's line, so the fretted string is nearer the pole | 3 of 3 | E4 7: -43.7 -> -43.7 dB; B3 5: -40.7 -> -40.6 dB; G3 12: -35.9 -> -35.8 dB |
| level unchanged (open notes) | the open string's height over the pickup is the setup's, whatever the action | 3 of 3 | E4 0: -45.8 -> -45.8 dB; B3 0: -42.2 -> -42.2 dB; G3 0: -39.5 -> -39.5 dB |

Found: As expected on every note (contacts none; the fretted notes 0.1 dB louder, the open ones unchanged) - and inaudible (0.1 thresholds): in this regime the action only moves a fretted string's height over the pickup, by a few hundredths of a millimetre.

### Regime (c)

Audible: the largest change 41.4 thresholds (spectrum, E2 fret 5 mf).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| contacts down | the string has further to go to reach the frets | 4 of 10 (3 unchanged) | E2 0 mf: 0 -> 0; E2 0 ff: 1267 -> 1367; E2 5 mf: 347 -> 24; E2 5 ff: 7430 -> 6763; G3 0 mf: 0 -> 0; G3 0 ff: 1082 -> 844; E4 0 mf: 0 -> 0; E4 0 ff: 740 -> 346; E4 7 mf: 202 -> 238; E4 7 ff: 3296 -> 3687 |

Found: Raising the action at the 17th fret keeps the nut's height (actionNut): the string's line pivots at the nut. On the open notes at ff the contacts move toward frets 1 - 3, whose gaps don't change (0.50 mm at the first fret), and beyond the 4th fret they fall (E2: 271 -> 175 samples) or hold (G3: 82 -> 82). Less contact where the gap grew; a raised nut too would be the whole string higher.

## heavier-strings - a set one gauge heavier (.011 for .010: every gauge x1.1 - the mass and the stretch follow from the gauge, the tension to the same pitch)

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Restated: 2026-12-05, after its first run in regime (a) (at the owner's ruling): the glide's expectation was the loud regime's (down - it fell on 5 notes of 6, every glide under 2 cents); in this regime it's unchanged within hearing's threshold

Unvalidated: gauge[2] 0.0004752 (validated 0.000254 - 0.000432), gauge[5] 0.001285 (validated 0.00066 - 0.001168) - outside the instrument file's validated ranges, so marked.

Audible: the largest change 1.4 thresholds (inharmonicity, G3 fret 12).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| inharmonicity up | EI grows as d^4, the tension as d^2: B as d^2 | 6 of 6 | E4 0: 1.18e-5 -> 1.45e-5; E4 7: 2.66e-5 -> 3.27e-5; B3 0: 3.70e-5 -> 4.40e-5; B3 5: 6.60e-5 -> 7.84e-5; G3 0: 9.38e-5 -> 1.13e-4; G3 12: 3.75e-4 -> 4.54e-4 |
| glide unchanged | regime (a) is the soft regime: its stretch, and so its glide, is under a threshold by its definition - a tighter string's smaller glide is still under it | 6 of 6 | E4 0: 0.1 -> 0.1 cents; E4 7: 0.2 -> 0.1 cents; B3 0: 0.8 -> 0.8 cents; B3 5: 0.3 -> 0.2 cents; G3 0: 1.6 -> 1.6 cents; G3 12: 0.6 -> 0.4 cents |
| level unchanged | Zollner 3.2: at the same force, the displacement falls as the tension rises (as the area), and the pickup's voltage rises as the area | 6 of 6 | E4 0: -45.8 -> -45.8 dB; E4 7: -43.7 -> -43.7 dB; B3 0: -42.2 -> -42.2 dB; B3 5: -40.7 -> -40.6 dB; G3 0: -39.5 -> -39.5 dB; G3 12: -35.9 -> -35.9 dB |

Found: As expected (the glide's expectation restated): the inharmonicity rises on every note - the audible change (1.4 thresholds on G3 fret 12); the glide falls a little on 5 notes of 6, every one under 2 cents, so it's unchanged within hearing's threshold; the level is unchanged on every note (within 0.1 dB), as Zollner says.

### Regime (c)

Unvalidated: gauge[2] 0.0004752 (validated 0.000254 - 0.000432), gauge[5] 0.001285 (validated 0.00066 - 0.001168) - outside the instrument file's validated ranges, so marked.

Audible: the largest change 38.5 thresholds (spectrum, E4 fret 7 mf).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| inharmonicity up | EI grows as d^4, the tension as d^2: B as d^2 | 10 of 10 | E2 0 mf: 1.73e-4 -> 2.09e-4; E2 0 ff: 1.73e-4 -> 2.09e-4; E2 5 mf: 3.09e-4 -> 3.73e-4; E2 5 ff: 3.09e-4 -> 3.73e-4; G3 0 mf: 9.38e-5 -> 1.13e-4; G3 0 ff: 9.38e-5 -> 1.13e-4; E4 0 mf: 1.18e-5 -> 1.45e-5; E4 0 ff: 1.18e-5 -> 1.45e-5; E4 7 mf: 2.66e-5 -> 3.27e-5; E4 7 ff: 2.66e-5 -> 3.27e-5 |
| glide down | the same force moves a tighter string less | 10 of 10 | E2 0 mf: 10.0 -> 7.4 cents; E2 0 ff: 43.0 -> 40.8 cents; E2 5 mf: 20.7 -> 15.2 cents; E2 5 ff: 80.8 -> 58.7 cents; G3 0 mf: 11.1 -> 7.5 cents; G3 0 ff: 40.7 -> 37.7 cents; E4 0 mf: 5.5 -> 3.9 cents; E4 0 ff: 72.1 -> 10.8 cents; E4 7 mf: 8.1 -> 5.8 cents; E4 7 ff: 68.5 -> 31.0 cents |
| level unchanged | Zollner 3.2: at the same force, the displacement falls as the tension rises (as the area), and the pickup's voltage rises as the area - no dependence on the diameter (added after the first run, with the pickup's sensitivity to the string, before its run) | 7 of 10 | E2 0 mf: -22.4 -> -22.5 dB; E2 0 ff: -14.1 -> -14.3 dB; E2 5 mf: -21.3 -> -21.2 dB; E2 5 ff: -14.0 -> -13.0 dB; G3 0 mf: -22.2 -> -22.3 dB; G3 0 ff: -12.6 -> -11.4 dB; E4 0 mf: -28.5 -> -28.5 dB; E4 0 ff: -19.8 -> -19.5 dB; E4 7 mf: -22.2 -> -26.6 dB; E4 7 ff: -18.7 -> -18.2 dB |

Found: The level is unchanged at mf (within 1 dB on every note), as Zollner says. The ff notes that are louder (E4 fret 7, G3 open, E2 fret 5) strike the frets - the heavier strings' contacts differ (their gaps and their swing). E2 open ff's glide is the frets' too: with the frets off, every note's glide falls (10 of 10 - E2 open ff 35.7 -> 27.6 cents).

## nut-lossier - a lossier nut - its groove cut or seated more loosely (nutFit x2: the nut's own conductance above 1 kHz doubled, the top of the build spread)

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Audible: the largest change 2.4 thresholds (spectrum, E4 fret 0).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| highDecay up (open notes) | an open string's high partials are reflected at the nut: its conductance above 1 kHz is a loss at each reflection (sigma = T G / L), so doubling it adds to their decay - the nut's part supplies 0.2 - 0.4 1/s at its stated value (budget.mjs) | 3 of 3 | E4 0: 9.0 -> 10.7 dB/s; B3 0: 7.1 -> 8.6 dB/s; G3 0: 5.9 -> 7.8 dB/s |
| highDecay unchanged (fretted notes) | a fretted note ends at its fret, not at the nut - the nut's conductance isn't in it (the fret's and the finger's own aren't modelled) | 3 of 3 | E4 7: 7.4 -> 7.4 dB/s; B3 5: 5.8 -> 5.8 dB/s; G3 12: 4.1 -> 4.1 dB/s |
| level unchanged | the conductance takes energy as the note decays, not at the pluck - the level at 0.1 s barely moves | 6 of 6 | E4 0: -45.8 -> -45.9 dB; E4 7: -43.7 -> -43.7 dB; B3 0: -42.2 -> -42.2 dB; B3 5: -40.7 -> -40.7 dB; G3 0: -39.5 -> -39.5 dB; G3 12: -35.9 -> -35.9 dB |

Found: As expected on every note: the open strings' high partials decay faster (E4 9.0 -> 10.7, B3 7.1 -> 8.6, G3 5.9 -> 7.8 dB/s) - audible (2.4 thresholds, spectrum, E4 open); the fretted notes' are exactly unchanged (the nut isn't in them); the level is unchanged (within 0.1 dB).

## pick-nearer-bridge - the pluck 60 mm from the bridge, for 90

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Audible: the largest change 14.7 thresholds (spectrum, B3 fret 5).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| brightness up | a pluck nearer the end excites the high partials more | 6 of 6 | E4 0: 1105.3 -> 1388.4 Hz; E4 7: 1135.8 -> 1420.4 Hz; B3 0: 914.7 -> 1099.0 Hz; B3 5: 924.2 -> 1113.7 Hz; G3 0: 747.7 -> 891.8 Hz; G3 12: 748.8 -> 899.1 Hz |
| level down | the same force deflects the string less there | 6 of 6 | E4 0: -45.8 -> -46.1 dB; E4 7: -43.7 -> -44.0 dB; B3 0: -42.2 -> -42.3 dB; B3 5: -40.7 -> -40.8 dB; G3 0: -39.5 -> -39.6 dB; G3 12: -35.9 -> -36.0 dB |

Found: As expected on every note: brighter (by 19 - 25%) and 0.1 - 0.3 dB quieter.

### Regime (c)

Audible: the largest change 29.4 thresholds (onset, E2 fret 0 ff).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| brightness up | a pluck nearer the end excites the high partials more | 4 of 10 | E2 0 mf: 343.1 -> 406.9 Hz; E2 0 ff: 614.2 -> 441.8 Hz; E2 5 mf: 336.8 -> 396.5 Hz; E2 5 ff: 712.3 -> 580.5 Hz; G3 0 mf: 749.9 -> 892.5 Hz; G3 0 ff: 2503.2 -> 945.3 Hz; E4 0 mf: 1114.5 -> 1422.3 Hz; E4 0 ff: 2855.7 -> 2221.3 Hz; E4 7 mf: 1720.3 -> 1453.7 Hz; E4 7 ff: 3361.8 -> 3304.5 Hz |
| level down | the same force deflects the string less there | 7 of 10 | E2 0 mf: -22.4 -> -22.5 dB; E2 0 ff: -14.1 -> -15.5 dB; E2 5 mf: -21.3 -> -21.1 dB; E2 5 ff: -14.0 -> -12.6 dB; G3 0 mf: -22.2 -> -22.4 dB; G3 0 ff: -12.6 -> -15.2 dB; E4 0 mf: -28.5 -> -28.7 dB; E4 0 ff: -19.8 -> -21.1 dB; E4 7 mf: -22.2 -> -26.7 dB; E4 7 ff: -18.7 -> -17.1 dB |

Found: With the frets off, every note is brighter (10 of 10 - E2 open mf 345 -> 409 Hz, E4 open ff 1087 -> 1385 Hz). The notes that are duller are the ones that strike the frets: the same force deflects the string less near the bridge, and less of the buzz's brightness is made - the contacts' brightness outweighs the pluck point's.

## pickup-raised - the pickup 1 mm lower under the strings (its height +1 mm)

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Audible: the largest change 2.6 thresholds (level, E4 fret 7).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| level down | the flux through the coil falls with the distance | 6 of 6 | E4 0: -45.8 -> -48.4 dB; E4 7: -43.7 -> -46.3 dB; B3 0: -42.2 -> -44.7 dB; B3 5: -40.7 -> -43.2 dB; G3 0: -39.5 -> -42.0 dB; G3 12: -35.9 -> -38.5 dB |
| brightness unchanged | a soft pluck's swing is small beside the pole's distance: the flux law's harmonics are too weak to move the centroid either way | 6 of 6 | E4 0: 1105.3 -> 1105.1 Hz; E4 7: 1135.8 -> 1135.5 Hz; B3 0: 914.7 -> 914.7 Hz; B3 5: 924.2 -> 924.2 Hz; G3 0: 747.7 -> 747.8 Hz; G3 12: 748.8 -> 748.9 Hz |

Found: As expected on every note: 2.5 - 2.6 dB quieter, and the brightness unchanged (within 0.03%) - a soft pluck's swing is too small beside the pole's distance for the flux law's harmonics to matter.

### Regime (c)

Audible: the largest change 2.7 thresholds (level, E2 fret 5 ff).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| level down | the flux through the coil falls with the distance | 10 of 10 | E2 0 mf: -22.4 -> -25.0 dB; E2 0 ff: -14.1 -> -16.8 dB; E2 5 mf: -21.3 -> -23.8 dB; E2 5 ff: -14.0 -> -16.7 dB; G3 0 mf: -22.2 -> -24.8 dB; G3 0 ff: -12.6 -> -15.2 dB; E4 0 mf: -28.5 -> -31.1 dB; E4 0 ff: -19.8 -> -22.4 dB; E4 7 mf: -22.2 -> -24.9 dB; E4 7 ff: -18.7 -> -21.4 dB |
| brightness down | less of the pickup nonlinearity's harmonics | 4 of 10 | E2 0 mf: 343.1 -> 343.4 Hz; E2 0 ff: 614.2 -> 613.9 Hz; E2 5 mf: 336.8 -> 336.6 Hz; E2 5 ff: 712.3 -> 714.5 Hz; G3 0 mf: 749.9 -> 749.1 Hz; G3 0 ff: 2503.2 -> 2517.5 Hz; E4 0 mf: 1114.5 -> 1112.8 Hz; E4 0 ff: 2855.7 -> 2859.9 Hz; E4 7 mf: 1720.3 -> 1722.5 Hz; E4 7 ff: 3361.8 -> 3364.3 Hz |

Found: Before the pickup's sensitivity was a part (its first run), the level moved 0.1 dB - the transfer didn't see the height; that run's finding made the part. The brightness's change is under 0.5% either way: the flux law's harmonics are too weak at 1 mm to move the centroid - the expectation's direction was a guess at a change too small to see.

## pickup-toward-neck - the bridge pickup moved 20 mm toward the neck

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Audible: the largest change 27.0 thresholds (onset, G3 fret 12).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| brightness down | the pickup sees less of the short wavelengths - their nodes are nearer the bridge | 6 of 6 | E4 0: 1105.3 -> 1007.7 Hz; E4 7: 1135.8 -> 1032.9 Hz; B3 0: 914.7 -> 783.5 Hz; B3 5: 924.2 -> 785.5 Hz; G3 0: 747.7 -> 646.5 Hz; G3 12: 748.8 -> 638.9 Hz |
| level up | the string swings wider away from the bridge | 6 of 6 | E4 0: -45.8 -> -43.0 dB; E4 7: -43.7 -> -40.8 dB; B3 0: -42.2 -> -39.8 dB; B3 5: -40.7 -> -38.2 dB; G3 0: -39.5 -> -37.5 dB; G3 12: -35.9 -> -33.7 dB |

Found: As expected on every note: darker (by 9 - 14%) and 2.0 - 3.0 dB louder.

### Regime (c)

Audible: the largest change 17.9 thresholds (spectrum, E4 fret 0 mf).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| brightness down | the pickup sees less of the short wavelengths - their nodes are nearer the bridge | 9 of 10 | E2 0 mf: 343.1 -> 293.2 Hz; E2 0 ff: 614.2 -> 542.3 Hz; E2 5 mf: 336.8 -> 300.0 Hz; E2 5 ff: 712.3 -> 616.5 Hz; G3 0 mf: 749.9 -> 663.2 Hz; G3 0 ff: 2503.2 -> 2388.8 Hz; E4 0 mf: 1114.5 -> 1038.2 Hz; E4 0 ff: 2855.7 -> 2741.2 Hz; E4 7 mf: 1720.3 -> 1394.3 Hz; E4 7 ff: 3361.8 -> 3574.7 Hz |
| level up | the string swings wider away from the bridge | 7 of 10 | E2 0 mf: -22.4 -> -20.5 dB; E2 0 ff: -14.1 -> -13.3 dB; E2 5 mf: -21.3 -> -19.2 dB; E2 5 ff: -14.0 -> -14.3 dB; G3 0 mf: -22.2 -> -19.9 dB; G3 0 ff: -12.6 -> -12.0 dB; E4 0 mf: -28.5 -> -25.4 dB; E4 0 ff: -19.8 -> -20.2 dB; E4 7 mf: -22.2 -> -22.2 dB; E4 7 ff: -18.7 -> -20.0 dB |

Found: As expected but one level (E2 fret 5 ff, -0.3 dB - its fret contacts).

## pickups-nearer - the three pickups raised 0.4 mm toward the strings (1/64 inch - a setup's step), with the magnets' pull on (the magnet part - experimental)

### Regime (a) - expected written 2026-12-06, before its first run (the owner's expectations)

Its notes: E4 fret 0, B3 fret 0, G3 fret 0, D3 fret 0, A2 fret 0, E2 fret 0, E4 fret 7, E2 fret 5 - the magnet on, before and after.

Unvalidated: pickupHeight[0] 0.0016 (validated 0.002 - 0.0035), pickupHeight[1] 0.00168 (validated 0.002 - 0.0035), pickupHeight[2] 0.00176 (validated 0.002 - 0.0035), pickupHeight[3] 0.00184 (validated 0.002 - 0.0035), pickupHeight[4] 0.00192 (validated 0.002 - 0.0035) - outside the instrument file's validated ranges, so marked.

Audible: the largest change 4.3 thresholds (decay, E2 fret 5).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| beat up | the poles nearer the string: the pull's negative stiffness grows (as 1 / (Delta + d)^5), so the motion toward the poles is detuned further from the motion along the fretboard, and the beat between them is faster | 8 of 8 | E4 0: 0.768 -> 1.074 Hz; B3 0: 0.991 -> 1.388 Hz; G3 0: 1.225 -> 1.721 Hz; D3 0: 0.819 -> 1.142 Hz; A2 0: 0.862 -> 1.206 Hz; E2 0: 0.993 -> 1.403 Hz; E4 7: 1.934 -> 2.768 Hz; E2 5: 1.959 -> 2.820 Hz |
| beat up, most on the wound strings | a wound string's magnetic cross-section is larger (its core and part of its wrap), so the pull on it - and its increase - is larger | 8 of 8; most on the wound strings: no - their mean 0.485 Hz (41%), the plain strings' 0.508 Hz (41%) | E4 0: 0.768 -> 1.074 Hz; B3 0: 0.991 -> 1.388 Hz; G3 0: 1.225 -> 1.721 Hz; D3 0: 0.819 -> 1.142 Hz; A2 0: 0.862 -> 1.206 Hz; E2 0: 0.993 -> 1.403 Hz; E4 7: 1.934 -> 2.768 Hz; E2 5: 1.959 -> 2.820 Hz |
| beat up, most from the neck pickup | the neck pickup's poles are nearest the first partial's antinode, where the string moves most - a pole's spring detunes a mode by its shape squared there | 8 of 8; most from the neck pickup's poles on 8 of 8 - the shares' mean changes bridge 0.027 Hz, middle 0.141 Hz, neck 0.319 Hz | E4 0: 0.768 -> 1.074 Hz; B3 0: 0.991 -> 1.388 Hz; G3 0: 1.225 -> 1.721 Hz; D3 0: 0.819 -> 1.142 Hz; A2 0: 0.862 -> 1.206 Hz; E2 0: 0.993 -> 1.403 Hz; E4 7: 1.934 -> 2.768 Hz; E2 5: 1.959 -> 2.820 Hz |

Found: The beat rose on every note (by 41% on average - the poles 0.4 mm nearer, outside the flux law's validated range, so marked), and most from the neck pickup's poles on every note (its share's rise about twice the middle pickup's and twelve times the bridge's - the first partial's shape squared at each). Not most on the wound strings, in the beat's rate: the wound strings' beat rose 0.485 Hz on average, the plain strings' 0.508 Hz - 41% each. A pole detunes a mode by its stiffness over the string's mass and frequency (the shift is k phi^2 / (4 pi^2 mu L f)): a wound string's pull is larger (its magnetic area), but its mass per length is larger too and its frequency lower, and in hertz they cancel - G3, the heaviest plain string, beats fastest of the open strings. In pitch the expectation holds: the wound strings' detuning grew about twice as much (E2 open 21.0 -> 29.7 cents, A2 13.6 -> 19.1, D3 9.7 -> 13.5; G3 10.9 -> 15.3, B3 7.0 -> 9.8, E4 4.0 -> 5.6). The pickups' stagger (the bass side 0.4 mm further) lowers the wound strings' rise a little too.

## saddle-better-seated - a better-seated saddle - its screws and its string's notch firmer (saddleSeating x0.5: the saddle's conductance above 1 kHz halved, the bottom of the build spread)

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Audible: the largest change 0.3 thresholds (spectrum, G3 fret 12).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| highDecay down | every note's string is reflected at the saddle: halving its conductance above 1 kHz halves its loss there, so the high partials decay more slowly - on every note, open or fretted. The saddle's measured conductance is small (its part supplies a few hundredths of 1/s - budget.mjs), so the change may be under hearing | 6 of 6 | E4 0: 9.0 -> 8.8 dB/s; E4 7: 7.4 -> 7.3 dB/s; B3 0: 7.1 -> 7.0 dB/s; B3 5: 5.8 -> 5.6 dB/s; G3 0: 5.9 -> 5.8 dB/s; G3 12: 4.1 -> 3.8 dB/s |
| level unchanged | the conductance takes energy as the note decays, not at the pluck | 6 of 6 | E4 0: -45.8 -> -45.8 dB; E4 7: -43.7 -> -43.7 dB; B3 0: -42.2 -> -42.2 dB; B3 5: -40.7 -> -40.6 dB; G3 0: -39.5 -> -39.5 dB; G3 12: -35.9 -> -35.9 dB |

Found: As expected in direction on every note - the high partials decay 0.1 - 0.2 dB/s more slowly, open and fretted - but under hearing (0.3 thresholds at most): the saddle's stated conductance above 1 kHz (a vibrato Strat's, Zollner) is small beside the nut's and the air's losses, so halving it moves little. The level is unchanged.

## shorter-scale - a 24.75-inch scale for 25.5 (every string x0.971 - the frets with it; the pickups and the pluck kept from the bridge)

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Unvalidated: length[0] 0.6299 (validated 0.645 - 0.656), length[1] 0.6309 (validated 0.645 - 0.656), length[2] 0.6328 (validated 0.645 - 0.656), length[3] 0.6319 (validated 0.645 - 0.656), length[4] 0.6328 (validated 0.645 - 0.656), length[5] 0.6309 (validated 0.645 - 0.656) - outside the instrument file's validated ranges, so marked.

Audible: the largest change 10.5 thresholds (spectrum, B3 fret 0).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| inharmonicity up | B = pi^2 EI / (T L^2), and T falls as L^2 at the same pitch: B as L^-4 | 6 of 6 | E4 0: 1.18e-5 -> 1.33e-5; E4 7: 2.66e-5 -> 2.99e-5; B3 0: 3.70e-5 -> 4.17e-5; B3 5: 6.60e-5 -> 7.44e-5; G3 0: 9.38e-5 -> 1.06e-4; G3 12: 3.75e-4 -> 4.23e-4 |
| glide up | a slacker string swings wider for the same force | 6 of 6 | E4 0: 0.1 -> 0.1 cents; E4 7: 0.2 -> 0.2 cents; B3 0: 0.8 -> 0.9 cents; B3 5: 0.3 -> 0.3 cents; G3 0: 1.6 -> 1.6 cents; G3 12: 0.6 -> 0.7 cents |

Found: As expected on every note: the inharmonicity up (by 12 - 13%) and the glide up (or the same, at 0.1 cents on E4 open, rounded).

### Regime (c)

Unvalidated: length[0] 0.6299 (validated 0.645 - 0.656), length[1] 0.6309 (validated 0.645 - 0.656), length[2] 0.6328 (validated 0.645 - 0.656), length[3] 0.6319 (validated 0.645 - 0.656), length[4] 0.6328 (validated 0.645 - 0.656), length[5] 0.6309 (validated 0.645 - 0.656) - outside the instrument file's validated ranges, so marked.

Audible: the largest change 24.1 thresholds (spectrum, E2 fret 5 mf).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| inharmonicity up | B = pi^2 EI / (T L^2), and T falls as L^2 at the same pitch: B as L^-4 | 10 of 10 | E2 0 mf: 1.73e-4 -> 1.95e-4; E2 0 ff: 1.73e-4 -> 1.95e-4; E2 5 mf: 3.09e-4 -> 3.48e-4; E2 5 ff: 3.09e-4 -> 3.48e-4; G3 0 mf: 9.38e-5 -> 1.06e-4; G3 0 ff: 9.38e-5 -> 1.06e-4; E4 0 mf: 1.18e-5 -> 1.33e-5; E4 0 ff: 1.18e-5 -> 1.33e-5; E4 7 mf: 2.66e-5 -> 2.99e-5; E4 7 ff: 2.66e-5 -> 2.99e-5 |
| glide up | a slacker string swings wider for the same force | 8 of 10 | E2 0 mf: 10.0 -> 11.9 cents; E2 0 ff: 43.0 -> 37.1 cents; E2 5 mf: 20.7 -> 25.2 cents; E2 5 ff: 80.8 -> 90.0 cents; G3 0 mf: 11.1 -> 13.6 cents; G3 0 ff: 40.7 -> 48.4 cents; E4 0 mf: 5.5 -> 6.7 cents; E4 0 ff: 72.1 -> 46.5 cents; E4 7 mf: 8.1 -> 9.9 cents; E4 7 ff: 68.5 -> 69.5 cents |

Found: The glide's exceptions are the frets' (E2 open ff, E4 open ff): with the frets off, every note's glide rises (10 of 10 - E2 open ff 35.7 -> 41.6 cents).

