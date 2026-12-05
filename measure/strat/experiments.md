# Construction experiments

Each changes one thing of the instrument (instruments/experiments/), its expected direction written first; its notes (E2 fret 0, E2 fret 5, G3 fret 0, E4 fret 0, E4 fret 7; mf, ff) against the instrument's.

## action-raised - the action 0.4 mm higher at the 17th fret (2.0 mm for 1.6)

Audible: the largest change 41.9 thresholds (spectrum, E2 fret 5 mf).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| contacts down | the string has further to go to reach the frets | 5 of 10 (3 unchanged) | E2 0 mf: 0 -> 0; E2 0 ff: 1308 -> 1458; E2 5 mf: 366 -> 20; E2 5 ff: 7422 -> 7160; G3 0 mf: 0 -> 0; G3 0 ff: 802 -> 807; E4 0 mf: 0 -> 0; E4 0 ff: 515 -> 282; E4 7 mf: 152 -> 0; E4 7 ff: 1936 -> 1709 |

Found: Raising the action at the 17th fret keeps the nut's height (actionNut): the string's line pivots at the nut. On the open notes at ff the contacts move toward frets 1 - 3, whose gaps don't change (0.50 mm at the first fret), and beyond the 4th fret they fall (E2: 271 -> 175 samples) or hold (G3: 82 -> 82). Less contact where the gap grew; a raised nut too would be the whole string higher.

## heavier-strings - a set one gauge heavier (.011 for .010: every gauge x1.1 - the mass and the axial stiffness x1.21, the tension to the same pitch)

Audible: the largest change 33.9 thresholds (spectrum, E4 fret 7 mf).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| inharmonicity up | EI grows as d^4, the tension as d^2: B as d^2 | 10 of 10 | E2 0 mf: 1.73e-4 -> 2.09e-4; E2 0 ff: 1.73e-4 -> 2.09e-4; E2 5 mf: 3.09e-4 -> 3.74e-4; E2 5 ff: 3.09e-4 -> 3.74e-4; G3 0 mf: 9.44e-5 -> 1.14e-4; G3 0 ff: 9.44e-5 -> 1.14e-4; E4 0 mf: 1.18e-5 -> 1.43e-5; E4 0 ff: 1.18e-5 -> 1.43e-5; E4 7 mf: 2.67e-5 -> 3.23e-5; E4 7 ff: 2.67e-5 -> 3.23e-5 |
| glide down | the same force moves a tighter string less | 9 of 10 | E2 0 mf: 10.0 -> 7.4 cents; E2 0 ff: 40.2 -> 41.4 cents; E2 5 mf: 20.7 -> 15.2 cents; E2 5 ff: 81.1 -> 57.7 cents; G3 0 mf: 13.9 -> 9.5 cents; G3 0 ff: 48.4 -> 41.2 cents; E4 0 mf: 5.9 -> 4.1 cents; E4 0 ff: 73.8 -> 14.5 cents; E4 7 mf: 8.8 -> 6.0 cents; E4 7 ff: 24.8 -> 23.1 cents |
| level unchanged | Zollner 3.2: at the same force, the displacement falls as the tension rises (as the area), and the pickup's voltage rises as the area - no dependence on the diameter (added after the first run, with the pickup's sensitivity to the string, before its run) | 7 of 10 | E2 0 mf: -22.4 -> -22.5 dB; E2 0 ff: -14.1 -> -14.3 dB; E2 5 mf: -21.3 -> -21.2 dB; E2 5 ff: -14.0 -> -13.0 dB; G3 0 mf: -22.6 -> -22.6 dB; G3 0 ff: -13.7 -> -12.1 dB; E4 0 mf: -29.0 -> -29.0 dB; E4 0 ff: -23.2 -> -23.1 dB; E4 7 mf: -26.2 -> -27.1 dB; E4 7 ff: -20.3 -> -16.8 dB |

Found: The level is unchanged at mf (within 1 dB on every note), as Zollner says. The ff notes that are louder (E4 fret 7, G3 open, E2 fret 5) strike the frets - the heavier strings' contacts differ (their gaps and their swing). E2 open ff's glide is the frets' too: with the frets off, every note's glide falls (10 of 10 - E2 open ff 35.7 -> 27.6 cents).

## pick-nearer-bridge - the pluck 60 mm from the bridge, for 90

Audible: the largest change 31.6 thresholds (spectrum, G3 fret 0 ff).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| brightness up | a pluck nearer the end excites the high partials more | 5 of 10 | E2 0 mf: 345.0 -> 408.6 Hz; E2 0 ff: 619.2 -> 444.3 Hz; E2 5 mf: 336.3 -> 395.3 Hz; E2 5 ff: 722.3 -> 591.4 Hz; G3 0 mf: 720.3 -> 869.6 Hz; G3 0 ff: 1800.7 -> 920.3 Hz; E4 0 mf: 1079.4 -> 1372.1 Hz; E4 0 ff: 2433.5 -> 2242.9 Hz; E4 7 mf: 2187.0 -> 1382.3 Hz; E4 7 ff: 2958.5 -> 2961.1 Hz |
| level down | the same force deflects the string less there | 6 of 10 | E2 0 mf: -22.4 -> -22.4 dB; E2 0 ff: -14.1 -> -15.5 dB; E2 5 mf: -21.3 -> -21.1 dB; E2 5 ff: -14.0 -> -12.6 dB; G3 0 mf: -22.6 -> -22.8 dB; G3 0 ff: -13.7 -> -15.7 dB; E4 0 mf: -29.0 -> -29.3 dB; E4 0 ff: -23.2 -> -22.1 dB; E4 7 mf: -26.2 -> -27.4 dB; E4 7 ff: -20.3 -> -18.9 dB |

Found: With the frets off, every note is brighter (10 of 10 - E2 open mf 345 -> 409 Hz, E4 open ff 1087 -> 1385 Hz). The notes that are duller are the ones that strike the frets: the same force deflects the string less near the bridge, and less of the buzz's brightness is made - the contacts' brightness outweighs the pluck point's.

## pickup-raised - the pickup 1 mm lower under the strings (its height +1 mm)

Audible: the largest change 2.7 thresholds (level, E2 fret 5 ff).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| level down | the flux through the coil falls with the distance | 10 of 10 | E2 0 mf: -22.4 -> -25.0 dB; E2 0 ff: -14.1 -> -16.8 dB; E2 5 mf: -21.3 -> -23.8 dB; E2 5 ff: -14.0 -> -16.7 dB; G3 0 mf: -22.6 -> -25.2 dB; G3 0 ff: -13.7 -> -16.3 dB; E4 0 mf: -29.0 -> -31.6 dB; E4 0 ff: -23.2 -> -25.9 dB; E4 7 mf: -26.2 -> -28.9 dB; E4 7 ff: -20.3 -> -23.0 dB |
| brightness down | less of the pickup nonlinearity's harmonics | 4 of 10 | E2 0 mf: 345.0 -> 345.3 Hz; E2 0 ff: 619.2 -> 619.1 Hz; E2 5 mf: 336.3 -> 336.1 Hz; E2 5 ff: 722.3 -> 725.5 Hz; G3 0 mf: 720.3 -> 719.1 Hz; G3 0 ff: 1800.7 -> 1803.4 Hz; E4 0 mf: 1079.4 -> 1077.3 Hz; E4 0 ff: 2433.5 -> 2439.6 Hz; E4 7 mf: 2187.0 -> 2191.7 Hz; E4 7 ff: 2958.5 -> 2960.9 Hz |

Found: Before the pickup's sensitivity was a part (its first run), the level moved 0.1 dB - the transfer didn't see the height; that run's finding made the part. The brightness's change is under 0.5% either way: the flux law's harmonics are too weak at 1 mm to move the centroid - the expectation's direction was a guess at a change too small to see.

## pickup-toward-neck - the bridge pickup moved 20 mm toward the neck

Audible: the largest change 17.7 thresholds (spectrum, E4 fret 0 mf).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| brightness down | the pickup sees less of the short wavelengths - their nodes are nearer the bridge | 10 of 10 | E2 0 mf: 345.0 -> 294.5 Hz; E2 0 ff: 619.2 -> 549.2 Hz; E2 5 mf: 336.3 -> 299.6 Hz; E2 5 ff: 722.3 -> 620.1 Hz; G3 0 mf: 720.3 -> 644.4 Hz; G3 0 ff: 1800.7 -> 1539.4 Hz; E4 0 mf: 1079.4 -> 1013.4 Hz; E4 0 ff: 2433.5 -> 1963.6 Hz; E4 7 mf: 2187.0 -> 1740.9 Hz; E4 7 ff: 2958.5 -> 2906.2 Hz |
| level up | the string swings wider away from the bridge | 9 of 10 | E2 0 mf: -22.4 -> -20.5 dB; E2 0 ff: -14.1 -> -13.3 dB; E2 5 mf: -21.3 -> -19.2 dB; E2 5 ff: -14.0 -> -14.3 dB; G3 0 mf: -22.6 -> -20.3 dB; G3 0 ff: -13.7 -> -12.9 dB; E4 0 mf: -29.0 -> -25.8 dB; E4 0 ff: -23.2 -> -22.8 dB; E4 7 mf: -26.2 -> -23.6 dB; E4 7 ff: -20.3 -> -19.8 dB |

Found: As expected but one level (E2 fret 5 ff, -0.3 dB - its fret contacts).

## shorter-scale - a 24.75-inch scale for 25.5 (every string x0.971 - the frets with it; the pickups and the pluck kept from the bridge)

Audible: the largest change 24.3 thresholds (spectrum, E2 fret 5 mf).

| expected | why | went that way | the notes (before -> after) |
|---|---|---|---|
| inharmonicity up | B = pi^2 EI / (T L^2), and T falls as L^2 at the same pitch: B as L^-4 | 10 of 10 | E2 0 mf: 1.73e-4 -> 1.95e-4; E2 0 ff: 1.73e-4 -> 1.95e-4; E2 5 mf: 3.09e-4 -> 3.48e-4; E2 5 ff: 3.09e-4 -> 3.48e-4; G3 0 mf: 9.44e-5 -> 1.06e-4; G3 0 ff: 9.44e-5 -> 1.06e-4; E4 0 mf: 1.18e-5 -> 1.33e-5; E4 0 ff: 1.18e-5 -> 1.33e-5; E4 7 mf: 2.67e-5 -> 3.01e-5; E4 7 ff: 2.67e-5 -> 3.01e-5 |
| glide up | a slacker string swings wider for the same force | 8 of 10 | E2 0 mf: 10.0 -> 11.9 cents; E2 0 ff: 40.2 -> 39.8 cents; E2 5 mf: 20.7 -> 25.2 cents; E2 5 ff: 81.1 -> 89.7 cents; G3 0 mf: 13.9 -> 17.0 cents; G3 0 ff: 48.4 -> 54.3 cents; E4 0 mf: 5.9 -> 7.3 cents; E4 0 ff: 73.8 -> 70.7 cents; E4 7 mf: 8.8 -> 10.6 cents; E4 7 ff: 24.8 -> 48.0 cents |

Found: The glide's exceptions are the frets' (E2 open ff, E4 open ff): with the frets off, every note's glide rises (10 of 10 - E2 open ff 35.7 -> 41.6 cents).

