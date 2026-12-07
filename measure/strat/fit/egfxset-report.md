# EGFxSet - clean notes - the fitted preset's report

Fitted by `fit/fit.mjs` to EGFxSet - clean notes (H. Pedroza, G. Meza, and I. R. Roman, "EGFxSet: Electric guitar tones processed through real effects of distortion, modulation, delay and reverb", Extended Abstracts for the Late-Breaking Demo Session of the 23rd ISMIR Conference, Bengaluru, 2022; CC BY 4.0).
690 notes: 4 excluded by the screen, 203 fitted, 483 held out. Each cell: the median / the 90th percentile of the notes' differences, in thresholds (1 is the threshold of hearing), and the share of the notes within the threshold.

## The fitted values, each against its range

| stage | value | fitted | the default guitar's | its range | at an edge | identified by the fitting notes |
|---|---|---|---|---|---|---|
| 2 | pickupL (specimen) | 2.19 | 2.19 | 2.18 - 2.8 |  | no - it stays |
| 2 | pickupC (specimen) | 200 pF | 133 pF | 100 pF - 200 pF | high edge | from one side |
| 2 | cable (chain) | 715 pF | 390 pF | 100 pF - 1000 pF |  | yes |
| 2 | pickupR (specimen) | 5.88 k | 5.88 k | 5.7 k - 6.3 k |  | no - it stays |
| 2 | pickupRq (specimen) | 2000 k | 1000 k | 500 k - 2000 k | high edge | from one side |
| 2 | volumePot (build) | 300 k | 250 k | 100 k - 300 k | high edge | from one side |
| 2 | inputR (chain) | 1000 k | 1000 k | 500 k - 1000 k |  | no - it stays |
| 2 | inputC (chain) | 0 pF | 0 pF | 0 pF - 100 pF |  | no - it stays |
| 3 | stoppedEndAbsorption (gesture) | 2 | 1 | 0.5 - 2 | high edge | from one side |
| 3 | saddleSeating (build) | 2 | 1 | 0.5 - 2 | high edge | from one side |
| 3 | nutFit (build) | 1 | 1 | 0.5 - 2 |  | no - it stays |
| 3 | neckDamping (specimen) | 1.393 | 1 | 0.6 - 1.4 | high edge | from one side |
| 3 | neckPeak (specimen) | 1.5 | 1 | 0.5 - 1.5 | high edge | from one side |
| 3 | neckFrequency (specimen) | 0.91 | 1 | 0.91 - 1.09 | low edge | from one side |
| 3 | handScale (gesture) | 1.6 | 1 | 0.4 - 1.6 | high edge | from one side |
| 3 | woundLossAngle (D3) (state) | 0.0025 | 0.0025 | 0.0002 - 0.01 |  | no - it stays |
| 3 | woundLossAngle (E2) (state) | 0.0025 | 0.0025 | 0.0002 - 0.01 |  | no - it stays |
| 3 | woundQ (D3) (state) | 5400 | 30000 | 5400 - 167000 | low edge | from one side |
| 3 | woundQ (E2) (state) | 5942 | 30000 | 5400 - 167000 |  | from one side |

The tuning (cents, range +-10): E4 2.2, B3 2.5*, G3 2.8, D3 4.5, A2 4.8*, E2 5.2 (* a held-out string - its neighbours' mean).
The pickups' positions, re the default guitar's (mm, range +-5; E4 first, * as above): bridge 3.0 -0.5* -4.0 -3.8 -2.7* -1.6; middle -1.3 -2.5* -3.6 -2.0 -1.0* 0.0; neck -0.5 -0.6* -0.7 -0.8 0.6* 2.0.
At an edge of its range: pickupC (high edge), pickupRq (high edge), volumePot (high edge), stoppedEndAbsorption (high edge), saddleSeating (high edge), neckDamping (high edge), neckPeak (high edge), neckFrequency (low edge), handScale (high edge), woundQ (D3) (low edge).
The circuit's resonance: 3556 Hz (the default guitar's 4703 Hz); its load 231 k.
The setup (not identified by the recording - bounded below by the screen): the strings 1.6 / 1.6 / 1.6 / 2.0 / 1.6 / 2.0 mm at the 17th fret, the relief 0.25 mm, 22 frets.

## The gesture - each note's own, fitted

| | the default player's | its range | the fitting notes: 10% / median / 90% | at an edge | the held-out notes: 10% / median / 90% |
|---|---|---|---|---|---|
| pluckAt (cm) | 9.0 | 6.0 - 12.0 | 6.4 / 9.0 / 11.3 | 16 of 203 | 6.4 / 8.7 / 11.7 |
| releaseTime (us) | 350 | 85 - 500 | 132 / 267 / 380 | 10 of 203 | 92 / 235 / 422 |
| angle (degrees) | 25 | 7 - 43 | 7 / 25 / 43 | 71 of 203 | 7 / 27 / 43 |
| force (N) | 1.5 / 3.5 / 7.5 (pp / mf / ff) | 0.20 - 10.00 | 1.00 / 1.76 / 2.99 | 3 of 203 | 1.05 / 1.82 / 2.77 |

Notes whose fitted pluck would strike a fret of the setup: 0.

## What remains - by attribute

pitch; spectrum (the levels - the ear's bands through the note); decay (to 1 s) and decayLate (1 - 2.5 s); onset (the first 23 ms) and glide (the attack); inharmonicity (the recording's measured, against the model's).

### The fitted preset, each note at its own gesture

| | notes | pitch | spectrum | decay | decayLate | onset | glide | inharmonicity |
|---|---|---|---|---|---|---|---|---|
| the fitting set | 203 | 0.70 / 1.81 (64%) | 7.77 / 12.44 (0%) | 1.61 / 2.78 (23%) | 1.42 / 2.60 (30%) | 4.25 / 8.83 (1%) | 0.05 / 0.13 (100%) | 0.78 / 7.97 (55%) |
| held out - all | 483 | 0.67 / 1.77 (66%) | 7.48 / 11.67 (0%) | 1.58 / 2.93 (19%) | 1.20 / 2.30 (40%) | 4.78 / 9.17 (0%) | 0.05 / 0.12 (100%) | 0.50 / 6.58 (62%) |
| held out - the pickup setting only | 136 | 0.72 / 2.01 (61%) | 7.28 / 11.07 (0%) | 1.92 / 3.31 (23%) | 1.35 / 2.64 (33%) | 4.86 / 8.07 (1%) | 0.06 / 0.14 (100%) | 0.51 / 5.51 (58%) |
| held out - the string only | 101 | 0.55 / 1.47 (75%) | 7.58 / 12.24 (0%) | 1.47 / 2.54 (19%) | 1.15 / 2.28 (40%) | 4.24 / 10.94 (0%) | 0.05 / 0.12 (100%) | 0.40 / 4.31 (66%) |
| held out - the fret only | 71 | 0.62 / 1.77 (69%) | 7.83 / 12.99 (0%) | 1.60 / 3.26 (14%) | 1.44 / 2.22 (37%) | 4.68 / 9.17 (1%) | 0.06 / 0.13 (100%) | 0.79 / 6.70 (55%) |
| held out - more than one | 175 | 0.71 / 1.74 (65%) | 7.45 / 11.24 (0%) | 1.55 / 2.58 (18%) | 1.06 / 2.05 (46%) | 5.01 / 9.67 (0%) | 0.04 / 0.11 (100%) | 0.30 / 6.52 (66%) |

### The fitted preset, by string (every judged note; * a held-out string)

| | notes | pitch | spectrum | decay | decayLate | onset | glide | inharmonicity |
|---|---|---|---|---|---|---|---|---|
| E4 | 115 | 0.52 / 1.26 (79%) | 7.33 / 10.63 (0%) | 2.21 / 3.55 (3%) | 1.73 / 2.46 (5%) | 4.50 / 12.42 (3%) | 0.06 / 0.13 (100%) | 0.09 / 0.23 (100%) |
| B3* | 114 | 0.56 / 1.51 (72%) | 6.94 / 11.42 (0%) | 1.51 / 2.46 (10%) | 1.40 / 2.10 (24%) | 5.18 / 13.14 (0%) | 0.05 / 0.14 (100%) | 0.18 / 0.67 (99%) |
| G3 | 115 | 0.60 / 1.57 (72%) | 7.09 / 10.99 (0%) | 2.15 / 3.31 (10%) | 1.68 / 2.69 (17%) | 4.08 / 7.31 (1%) | 0.07 / 0.12 (100%) | 0.88 / 1.74 (55%) |
| D3 | 114 | 1.05 / 2.17 (47%) | 7.01 / 10.39 (0%) | 1.46 / 2.54 (25%) | 0.92 / 2.37 (53%) | 4.58 / 6.52 (0%) | 0.05 / 0.08 (100%) | 1.18 / 3.50 (46%) |
| A2* | 114 | 0.68 / 1.67 (68%) | 8.10 / 12.20 (0%) | 1.38 / 2.33 (31%) | 0.73 / 1.80 (66%) | 4.31 / 7.12 (0%) | 0.03 / 0.09 (100%) | 3.40 / 11.45 (20%) |
| E2 | 114 | 0.90 / 2.83 (55%) | 8.81 / 49.55 (0%) | 1.12 / 2.37 (43%) | 0.87 / 2.79 (57%) | 5.78 / 8.42 (0%) | 0.05 / 0.17 (100%) | 6.82 / 24.42 (8%) |

### The fitted preset, every note at the one typical gesture (the fitting notes' medians)

| | notes | pitch | spectrum | decay | decayLate | onset | glide | inharmonicity |
|---|---|---|---|---|---|---|---|---|
| the fitting set | 203 | 0.68 / 1.87 (64%) | 11.37 / 23.49 (0%) | 1.73 / 3.12 (20%) | 1.42 / 2.80 (28%) | 8.91 / 17.97 (0%) | 0.12 / 0.24 (100%) | 0.78 / 7.97 (55%) |
| held out - all | 483 | 0.65 / 1.72 (68%) | 11.11 / 18.23 (0%) | 1.67 / 3.32 (19%) | 1.23 / 2.56 (39%) | 10.60 / 18.55 (0%) | 0.10 / 0.23 (100%) | 0.50 / 6.58 (62%) |

### The default guitar, unfitted (its own values and gesture; each note's force from its glide)

| | notes | pitch | spectrum | decay | decayLate | onset | glide | inharmonicity |
|---|---|---|---|---|---|---|---|---|
| the fitting set | 203 | 0.89 / 2.35 (55%) | 11.71 / 15.84 (0%) | 2.51 / 4.29 (6%) | 2.20 / 3.58 (6%) | 10.18 / 17.20 (0%) | 0.07 / 0.14 (100%) | 0.76 / 8.23 (55%) |
| held out - all | 483 | 0.66 / 1.96 (65%) | 13.26 / 18.86 (0%) | 2.37 / 4.48 (8%) | 2.14 / 3.60 (7%) | 12.73 / 21.55 (0%) | 0.06 / 0.14 (100%) | 0.49 / 6.46 (62%) |

### Plunk's measured electric guitar (another guitar's notes - a reference; each at its nearest dynamic)

| | notes | pitch | spectrum | decay | decayLate | onset | glide | inharmonicity |
|---|---|---|---|---|---|---|---|---|
| the fitting set | 203 | 1.16 / 2.54 (46%) | 15.83 / 26.36 (0%) | 1.45 / 2.39 (22%) | 1.19 / 3.52 (40%) | 9.52 / 14.22 (0%) | 0.18 / 0.33 (100%) | 0.76 / 8.23 (55%) |
| held out - all | 483 | 0.91 / 2.29 (54%) | 14.94 / 22.41 (0%) | 1.34 / 2.27 (29%) | 1.04 / 2.13 (48%) | 10.40 / 14.40 (0%) | 0.18 / 0.33 (100%) | 0.49 / 6.46 (62%) |

A held-out string's pitch, as played (its tuning predicted from its neighbours') and re its own open note (the intonation alone), median / 90% in thresholds:
- B3: as played 0.56 / 1.51 (72%); re its open note 0.57 / 1.51 (its open note 2.8 cents from the model's)
- A2: as played 0.68 / 1.67 (68%); re its open note 1.74 / 2.89 (its open note 7.4 cents from the model's)

The pitch along the neck (cents, the model's less the recording's, re each string's open note; the median of the strings' notes at the frets): frets 1 - 4: -4.2, frets 5 - 9: -4.1, frets 10 - 14: -3.3, frets 15 - 19: -5.0, frets 20 - 22: -6.0.

## What the fit couldn't remove - the partials' decay by frequency

Each partial's decay rate over 0.1 - 1 s (dB/s), the medians: the recording's / the fitted preset's (partials).

| frequency | the plain strings | the wound strings |
|---|---|---|
| 0 - 250 Hz | 9.43 / 9.79 (30) | 9.62 / 7.47 (284) |
| 250 - 500 Hz | 9.23 / 6.03 (189) | 12.8 / 9.48 (473) |
| 500 - 1000 Hz | 15.9 / 7.06 (415) | 24.1 / 15 (693) |
| 1000 - 1500 Hz | 20.8 / 10.5 (378) | 36.6 / 24.3 (357) |
| 1500 - 2000 Hz | 22.6 / 14.3 (329) | 40 / 39.3 (182) |
| 2000 - 3000 Hz | 28.1 / 19.3 (524) | 40.3 / 57.8 (153) |
| 3000 - 4000 Hz | 37.4 / 29.4 (391) | 47.8 / 90.2 (31) |
| 4000 - 6000 Hz | 41.2 / 33.5 (257) | - |

The ear's bands above 2.5 kHz, the preset's level less the recording's (each re its span's total, the mean): 0 - 23 ms -1.5 dB, 10 - 60 ms -0.1 dB, 50 - 250 ms 0.3 dB, 0.25 - 0.75 s 1.5 dB, 0.75 - 1.5 s 3.7 dB.

The passes: pass 1's values against pass 2's - pickupL 2.19 -> 2.19, pickupC 2e-10 -> 2e-10, cable 7.15e-10 -> 7.15e-10, pickupR 5880 -> 5880, pickupRq 2000000 -> 2000000, volumePot 300000 -> 300000, inputR 1000000 -> 1000000, inputC 0 -> 0, stoppedEndAbsorption 2 -> 2, saddleSeating 2 -> 2, nutFit 1 -> 1, neckDamping 1.39 -> 1.39, neckPeak 1.5 -> 1.5, neckFrequency 0.91 -> 0.91, handScale 1.6 -> 1.6, woundLossAngle.0 0.0025 -> 0.0025, woundLossAngle.2 0.0025 -> 0.0025, woundQ.0 5400 -> 5400, woundQ.2 5940 -> 5940.

245967 notes asked of the model (cached).
