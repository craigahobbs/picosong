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
| level up (fretted notes) | a fretted string pivots on its fret's top toward the pickup's pole (the open string's height over it is the setup's); with a higher action the fret is further below the open string's line, so the fretted string is nearer the pole | 3 of 3 | E4 7: -43.8 -> -43.7 dB; B3 5: -40.7 -> -40.7 dB; G3 12: -35.9 -> -35.8 dB |
| level unchanged (open notes) | the open string's height over the pickup is the setup's, whatever the action | 3 of 3 | E4 0: -45.8 -> -45.8 dB; B3 0: -42.2 -> -42.2 dB; G3 0: -39.5 -> -39.5 dB |

Found: As expected on every note (contacts none; the fretted notes 0.1 dB louder, the open ones unchanged) - and inaudible (0.1 thresholds): in this regime the action only moves a fretted string's height over the pickup, by a few hundredths of a millimetre.

### Regime (c)

Audible: the largest change 41.9 thresholds (spectrum, E2 fret 5 mf).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| contacts down | the string has further to go to reach the frets | 4 of 10 (3 unchanged) | E2 0 mf: 0 -> 0; E2 0 ff: 1308 -> 1458; E2 5 mf: 366 -> 20; E2 5 ff: 7422 -> 7160; G3 0 mf: 0 -> 0; G3 0 ff: 926 -> 1104; E4 0 mf: 0 -> 0; E4 0 ff: 830 -> 288; E4 7 mf: 208 -> 234; E4 7 ff: 3934 -> 2176 |

Found: Raising the action at the 17th fret keeps the nut's height (actionNut): the string's line pivots at the nut. On the open notes at ff the contacts move toward frets 1 - 3, whose gaps don't change (0.50 mm at the first fret), and beyond the 4th fret they fall (E2: 271 -> 175 samples) or hold (G3: 82 -> 82). Less contact where the gap grew; a raised nut too would be the whole string higher.

## heavier-strings - a set one gauge heavier (.011 for .010: every gauge x1.1 - the mass and the axial stiffness x1.21, the tension to the same pitch)

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Restated: 2026-12-05, after its first run in regime (a) (at the owner's ruling): the glide's expectation was the loud regime's (down - it fell on 5 notes of 6, every glide under 2 cents); in this regime it's unchanged within hearing's threshold

Audible: the largest change 1.4 thresholds (inharmonicity, G3 fret 12).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| inharmonicity up | EI grows as d^4, the tension as d^2: B as d^2 | 6 of 6 | E4 0: 1.18e-5 -> 1.43e-5; E4 7: 2.67e-5 -> 3.23e-5; B3 0: 3.72e-5 -> 4.50e-5; B3 5: 6.63e-5 -> 8.02e-5; G3 0: 9.44e-5 -> 1.14e-4; G3 12: 3.78e-4 -> 4.57e-4 |
| glide unchanged | regime (a) is the soft regime: its stretch, and so its glide, is under a threshold by its definition - a tighter string's smaller glide is still under it | 6 of 6 | E4 0: 0.1 -> 0.1 cents; E4 7: 0.2 -> 0.1 cents; B3 0: 0.9 -> 0.8 cents; B3 5: 0.3 -> 0.2 cents; G3 0: 1.6 -> 1.6 cents; G3 12: 0.6 -> 0.5 cents |
| level unchanged | Zollner 3.2: at the same force, the displacement falls as the tension rises (as the area), and the pickup's voltage rises as the area | 6 of 6 | E4 0: -45.8 -> -45.7 dB; E4 7: -43.8 -> -43.8 dB; B3 0: -42.2 -> -42.2 dB; B3 5: -40.7 -> -40.7 dB; G3 0: -39.5 -> -39.5 dB; G3 12: -35.9 -> -35.9 dB |

Found: As expected (the glide's expectation restated): the inharmonicity rises on every note - the audible change (1.4 thresholds on G3 fret 12); the glide falls a little on 5 notes of 6, every one under 2 cents, so it's unchanged within hearing's threshold; the level is unchanged on every note (within 0.1 dB), as Zollner says.

### Regime (c)

Audible: the largest change 38.5 thresholds (spectrum, E4 fret 7 mf).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| inharmonicity up | EI grows as d^4, the tension as d^2: B as d^2 | 10 of 10 | E2 0 mf: 1.73e-4 -> 2.09e-4; E2 0 ff: 1.73e-4 -> 2.09e-4; E2 5 mf: 3.09e-4 -> 3.74e-4; E2 5 ff: 3.09e-4 -> 3.74e-4; G3 0 mf: 9.44e-5 -> 1.14e-4; G3 0 ff: 9.44e-5 -> 1.14e-4; E4 0 mf: 1.18e-5 -> 1.43e-5; E4 0 ff: 1.18e-5 -> 1.43e-5; E4 7 mf: 2.67e-5 -> 3.23e-5; E4 7 ff: 2.67e-5 -> 3.23e-5 |
| glide down | the same force moves a tighter string less | 8 of 10 | E2 0 mf: 10.0 -> 7.4 cents; E2 0 ff: 40.2 -> 41.4 cents; E2 5 mf: 20.7 -> 15.2 cents; E2 5 ff: 81.1 -> 57.7 cents; G3 0 mf: 12.0 -> 8.1 cents; G3 0 ff: 42.6 -> 38.8 cents; E4 0 mf: 5.8 -> 4.0 cents; E4 0 ff: 72.1 -> 11.2 cents; E4 7 mf: 8.4 -> 5.9 cents; E4 7 ff: 35.2 -> 106.5 cents |
| level unchanged | Zollner 3.2: at the same force, the displacement falls as the tension rises (as the area), and the pickup's voltage rises as the area - no dependence on the diameter (added after the first run, with the pickup's sensitivity to the string, before its run) | 7 of 10 | E2 0 mf: -22.4 -> -22.5 dB; E2 0 ff: -14.1 -> -14.3 dB; E2 5 mf: -21.3 -> -21.2 dB; E2 5 ff: -14.0 -> -13.0 dB; G3 0 mf: -22.2 -> -22.3 dB; G3 0 ff: -12.5 -> -11.5 dB; E4 0 mf: -28.5 -> -28.5 dB; E4 0 ff: -22.3 -> -21.6 dB; E4 7 mf: -22.1 -> -26.6 dB; E4 7 ff: -19.0 -> -15.3 dB |

Found: The level is unchanged at mf (within 1 dB on every note), as Zollner says. The ff notes that are louder (E4 fret 7, G3 open, E2 fret 5) strike the frets - the heavier strings' contacts differ (their gaps and their swing). E2 open ff's glide is the frets' too: with the frets off, every note's glide falls (10 of 10 - E2 open ff 35.7 -> 27.6 cents).

## pick-nearer-bridge - the pluck 60 mm from the bridge, for 90

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Audible: the largest change 14.7 thresholds (spectrum, B3 fret 5).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| brightness up | a pluck nearer the end excites the high partials more | 6 of 6 | E4 0: 1112.1 -> 1394.7 Hz; E4 7: 1121.8 -> 1403.3 Hz; B3 0: 916.7 -> 1105.2 Hz; B3 5: 912.3 -> 1102.7 Hz; G3 0: 749.6 -> 896.1 Hz; G3 12: 738.4 -> 890.4 Hz |
| level down | the same force deflects the string less there | 6 of 6 | E4 0: -45.8 -> -46.1 dB; E4 7: -43.8 -> -44.0 dB; B3 0: -42.2 -> -42.3 dB; B3 5: -40.7 -> -40.8 dB; G3 0: -39.5 -> -39.6 dB; G3 12: -35.9 -> -36.0 dB |

Found: As expected on every note: brighter (by 19 - 25%) and 0.1 - 0.3 dB quieter.

### Regime (c)

Audible: the largest change 29.4 thresholds (onset, E2 fret 0 ff).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| brightness up | a pluck nearer the end excites the high partials more | 4 of 10 | E2 0 mf: 345.0 -> 408.6 Hz; E2 0 ff: 619.2 -> 444.3 Hz; E2 5 mf: 336.3 -> 395.3 Hz; E2 5 ff: 722.3 -> 591.4 Hz; G3 0 mf: 751.6 -> 896.7 Hz; G3 0 ff: 2494.9 -> 950.6 Hz; E4 0 mf: 1120.7 -> 1428.4 Hz; E4 0 ff: 2837.3 -> 2327.9 Hz; E4 7 mf: 1737.8 -> 1436.7 Hz; E4 7 ff: 3411.9 -> 3268.0 Hz |
| level down | the same force deflects the string less there | 7 of 10 | E2 0 mf: -22.4 -> -22.4 dB; E2 0 ff: -14.1 -> -15.5 dB; E2 5 mf: -21.3 -> -21.1 dB; E2 5 ff: -14.0 -> -12.6 dB; G3 0 mf: -22.2 -> -22.4 dB; G3 0 ff: -12.5 -> -15.2 dB; E4 0 mf: -28.5 -> -28.7 dB; E4 0 ff: -22.3 -> -21.3 dB; E4 7 mf: -22.1 -> -26.8 dB; E4 7 ff: -19.0 -> -19.8 dB |

Found: With the frets off, every note is brighter (10 of 10 - E2 open mf 345 -> 409 Hz, E4 open ff 1087 -> 1385 Hz). The notes that are duller are the ones that strike the frets: the same force deflects the string less near the bridge, and less of the buzz's brightness is made - the contacts' brightness outweighs the pluck point's.

## pickup-raised - the pickup 1 mm lower under the strings (its height +1 mm)

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Audible: the largest change 2.6 thresholds (level, E4 fret 7).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| level down | the flux through the coil falls with the distance | 6 of 6 | E4 0: -45.8 -> -48.4 dB; E4 7: -43.8 -> -46.4 dB; B3 0: -42.2 -> -44.7 dB; B3 5: -40.7 -> -43.3 dB; G3 0: -39.5 -> -42.0 dB; G3 12: -35.9 -> -38.5 dB |
| brightness unchanged | a soft pluck's swing is small beside the pole's distance: the flux law's harmonics are too weak to move the centroid either way | 6 of 6 | E4 0: 1112.1 -> 1111.9 Hz; E4 7: 1121.8 -> 1121.5 Hz; B3 0: 916.7 -> 916.8 Hz; B3 5: 912.3 -> 912.3 Hz; G3 0: 749.6 -> 749.7 Hz; G3 12: 738.4 -> 738.4 Hz |

Found: As expected on every note: 2.5 - 2.6 dB quieter, and the brightness unchanged (within 0.03%) - a soft pluck's swing is too small beside the pole's distance for the flux law's harmonics to matter.

### Regime (c)

Audible: the largest change 2.7 thresholds (level, E2 fret 5 ff).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| level down | the flux through the coil falls with the distance | 10 of 10 | E2 0 mf: -22.4 -> -25.0 dB; E2 0 ff: -14.1 -> -16.8 dB; E2 5 mf: -21.3 -> -23.8 dB; E2 5 ff: -14.0 -> -16.7 dB; G3 0 mf: -22.2 -> -24.8 dB; G3 0 ff: -12.5 -> -15.1 dB; E4 0 mf: -28.5 -> -31.1 dB; E4 0 ff: -22.3 -> -24.9 dB; E4 7 mf: -22.1 -> -24.8 dB; E4 7 ff: -19.0 -> -21.7 dB |
| brightness down | less of the pickup nonlinearity's harmonics | 4 of 10 | E2 0 mf: 345.0 -> 345.3 Hz; E2 0 ff: 619.2 -> 619.1 Hz; E2 5 mf: 336.3 -> 336.1 Hz; E2 5 ff: 722.3 -> 725.5 Hz; G3 0 mf: 751.6 -> 750.7 Hz; G3 0 ff: 2494.9 -> 2506.9 Hz; E4 0 mf: 1120.7 -> 1119.1 Hz; E4 0 ff: 2837.3 -> 2839.8 Hz; E4 7 mf: 1737.8 -> 1740.1 Hz; E4 7 ff: 3411.9 -> 3412.9 Hz |

Found: Before the pickup's sensitivity was a part (its first run), the level moved 0.1 dB - the transfer didn't see the height; that run's finding made the part. The brightness's change is under 0.5% either way: the flux law's harmonics are too weak at 1 mm to move the centroid - the expectation's direction was a guess at a change too small to see.

## pickup-toward-neck - the bridge pickup moved 20 mm toward the neck

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Audible: the largest change 26.9 thresholds (onset, G3 fret 12).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| brightness down | the pickup sees less of the short wavelengths - their nodes are nearer the bridge | 6 of 6 | E4 0: 1112.1 -> 1013.1 Hz; E4 7: 1121.8 -> 1023.2 Hz; B3 0: 916.7 -> 784.6 Hz; B3 5: 912.3 -> 780.7 Hz; G3 0: 749.6 -> 645.5 Hz; G3 12: 738.4 -> 634.3 Hz |
| level up | the string swings wider away from the bridge | 6 of 6 | E4 0: -45.8 -> -43.0 dB; E4 7: -43.8 -> -40.8 dB; B3 0: -42.2 -> -39.9 dB; B3 5: -40.7 -> -38.2 dB; G3 0: -39.5 -> -37.5 dB; G3 12: -35.9 -> -33.7 dB |

Found: As expected on every note: darker (by 9 - 14%) and 2.0 - 3.0 dB louder.

### Regime (c)

Audible: the largest change 17.7 thresholds (spectrum, E4 fret 0 mf).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| brightness down | the pickup sees less of the short wavelengths - their nodes are nearer the bridge | 9 of 10 | E2 0 mf: 345.0 -> 294.5 Hz; E2 0 ff: 619.2 -> 549.2 Hz; E2 5 mf: 336.3 -> 299.6 Hz; E2 5 ff: 722.3 -> 620.1 Hz; G3 0 mf: 751.6 -> 662.4 Hz; G3 0 ff: 2494.9 -> 2355.2 Hz; E4 0 mf: 1120.7 -> 1043.2 Hz; E4 0 ff: 2837.3 -> 2639.1 Hz; E4 7 mf: 1737.8 -> 1399.4 Hz; E4 7 ff: 3411.9 -> 3525.3 Hz |
| level up | the string swings wider away from the bridge | 7 of 10 | E2 0 mf: -22.4 -> -20.5 dB; E2 0 ff: -14.1 -> -13.3 dB; E2 5 mf: -21.3 -> -19.2 dB; E2 5 ff: -14.0 -> -14.3 dB; G3 0 mf: -22.2 -> -19.9 dB; G3 0 ff: -12.5 -> -12.0 dB; E4 0 mf: -28.5 -> -25.3 dB; E4 0 ff: -22.3 -> -20.9 dB; E4 7 mf: -22.1 -> -22.2 dB; E4 7 ff: -19.0 -> -19.6 dB |

Found: As expected but one level (E2 fret 5 ff, -0.3 dB - its fret contacts).

## shorter-scale - a 24.75-inch scale for 25.5 (every string x0.971 - the frets with it; the pickups and the pluck kept from the bridge)

### Regime (a) - expected written 2026-12-05, before its first run in regime (a)

Audible: the largest change 11.0 thresholds (spectrum, B3 fret 0).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| inharmonicity up | B = pi^2 EI / (T L^2), and T falls as L^2 at the same pitch: B as L^-4 | 6 of 6 | E4 0: 1.18e-5 -> 1.33e-5; E4 7: 2.67e-5 -> 3.01e-5; B3 0: 3.72e-5 -> 4.19e-5; B3 5: 6.63e-5 -> 7.47e-5; G3 0: 9.44e-5 -> 1.06e-4; G3 12: 3.78e-4 -> 4.26e-4 |
| glide up | a slacker string swings wider for the same force | 6 of 6 | E4 0: 0.1 -> 0.1 cents; E4 7: 0.2 -> 0.2 cents; B3 0: 0.9 -> 0.9 cents; B3 5: 0.3 -> 0.4 cents; G3 0: 1.6 -> 1.6 cents; G3 12: 0.6 -> 0.8 cents |

Found: As expected on every note: the inharmonicity up (by 12 - 13%) and the glide up (or the same, at 0.1 cents on E4 open, rounded).

### Regime (c)

Audible: the largest change 24.3 thresholds (spectrum, E2 fret 5 mf).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| inharmonicity up | B = pi^2 EI / (T L^2), and T falls as L^2 at the same pitch: B as L^-4 | 10 of 10 | E2 0 mf: 1.73e-4 -> 1.95e-4; E2 0 ff: 1.73e-4 -> 1.95e-4; E2 5 mf: 3.09e-4 -> 3.48e-4; E2 5 ff: 3.09e-4 -> 3.48e-4; G3 0 mf: 9.44e-5 -> 1.06e-4; G3 0 ff: 9.44e-5 -> 1.06e-4; E4 0 mf: 1.18e-5 -> 1.33e-5; E4 0 ff: 1.18e-5 -> 1.33e-5; E4 7 mf: 2.67e-5 -> 3.01e-5; E4 7 ff: 2.67e-5 -> 3.01e-5 |
| glide up | a slacker string swings wider for the same force | 8 of 10 | E2 0 mf: 10.0 -> 11.9 cents; E2 0 ff: 40.2 -> 39.8 cents; E2 5 mf: 20.7 -> 25.2 cents; E2 5 ff: 81.1 -> 89.7 cents; G3 0 mf: 12.0 -> 14.7 cents; G3 0 ff: 42.6 -> 49.2 cents; E4 0 mf: 5.8 -> 7.0 cents; E4 0 ff: 72.1 -> 67.3 cents; E4 7 mf: 8.4 -> 10.3 cents; E4 7 ff: 35.2 -> 48.5 cents |

Found: The glide's exceptions are the frets' (E2 open ff, E4 open ff): with the frets off, every note's glide rises (10 of 10 - E2 open ff 35.7 -> 41.6 cents).

