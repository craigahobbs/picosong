# EGFxSet - clean notes - the fitted preset's report

Fitted by `fit/fit.mjs` to EGFxSet - clean notes (H. Pedroza, G. Meza, and I. R. Roman, "EGFxSet: Electric guitar tones processed through real effects of distortion, modulation, delay and reverb", Extended Abstracts for the Late-Breaking Demo Session of the 23rd ISMIR Conference, Bengaluru, 2022; CC BY 4.0).
690 notes: 4 excluded by the screen, 203 fitted, 483 held out. Each cell: the median / the 90th percentile of the notes' differences, in thresholds (1 is the threshold of hearing), and the share of the notes within the threshold.

## The fitted values, each against its range

| stage | value | fitted | the default guitar's | its range | at an edge | identified by the fitting notes |
|---|---|---|---|---|---|---|
| 2 | pickupL (specimen) | 2.434 | 2.19 | 2.18 - 2.8 |  | from one side |
| 2 | pickupC (specimen) | 200 pF | 133 pF | 100 pF - 200 pF | high edge | from one side |
| 2 | cable (chain) | 443 pF | 390 pF | 100 pF - 1000 pF |  | yes |
| 2 | pickupR (specimen) | 5.88 k | 5.88 k | 5.7 k - 6.3 k |  | no - it stays |
| 2 | pickupRq (specimen) | 1630 k | 1000 k | 500 k - 2000 k |  | no |
| 2 | volumePot (build) | 300 k | 250 k | 100 k - 300 k | high edge | from one side |
| 2 | inputR (chain) | 1000 k | 1000 k | 500 k - 1000 k |  | no - it stays |
| 2 | inputC (chain) | 0 pF | 0 pF | 0 pF - 100 pF |  | no - it stays |
| 3 | saddleSeating (build) | 1.329 | 1 | 0.5 - 2 |  | yes |
| 3 | nutFit (build) | 1 | 1 | 0.5 - 2 |  | no - it stays |
| 3 | neckDamping (specimen) | 1.4 | 1 | 0.6 - 1.4 | high edge | from one side |
| 3 | neckPeak (specimen) | 1.5 | 1 | 0.5 - 1.5 | high edge | from one side |
| 3 | neckFrequency (specimen) | 1.09 | 1 | 0.91 - 1.09 | high edge | from one side |
| 3 | handScale (gesture) | 1.6 | 1 | 0.4 - 1.6 | high edge | from one side |
| 3 | woundLossAngle (D3) (state) | 0.01 | 0.0025 | 0.0002 - 0.01 | high edge | no |
| 3 | woundLossAngle (E2) (state) | 0.01 | 0.0025 | 0.0002 - 0.01 | high edge | from one side |
| 3 | woundQ (D3) (state) | 5400 | 30000 | 5400 - 167000 | low edge | from one side |
| 3 | woundQ (E2) (state) | 5400 | 30000 | 5400 - 167000 | low edge | from one side |

The tuning (cents, range +-10): E4 2.2, B3 2.0*, G3 1.7, D3 4.7, A2 4.2*, E2 3.7 (* a held-out string - its neighbours' mean).
The pickups' positions, re the default guitar's (mm, range +-5; E4 first, * as above): bridge 3.1 -0.5* -4.1 -3.7 -2.8* -1.9; middle -2.1 -1.9* -1.6 -1.3 -0.8* -0.3; neck 0.1 -0.1* -0.4 -1.0 0.3* 1.5.
At an edge of its range: pickupC (high edge), volumePot (high edge), neckDamping (high edge), neckPeak (high edge), neckFrequency (high edge), handScale (high edge), woundLossAngle (D3) (high edge), woundLossAngle (E2) (high edge), woundQ (D3) (low edge), woundQ (E2) (low edge).
The circuit's resonance: 4025 Hz (the default guitar's 4703 Hz); its load 231 k.
The setup (not identified by the recording - bounded below by the screen): the strings 1.6 / 1.6 / 1.6 / 2.0 / 1.6 / 2.0 mm at the 17th fret, the relief 0.25 mm, 22 frets.

## The gesture - each note's own, fitted

| | the default player's | its range | the fitting notes: 10% / median / 90% | at an edge | the held-out notes: 10% / median / 90% |
|---|---|---|---|---|---|
| pluckAt (cm) | 9.0 | 6.0 - 12.0 | 6.2 / 8.6 / 11.2 | 21 of 203 | 6.4 / 8.3 / 11.6 |
| releaseTime (us) | 350 | 85 - 500 | 198 / 324 / 450 | 12 of 203 | 182 / 301 / 469 |
| angle (degrees) | 25 | 7 - 43 | 7 / 25 / 43 | 84 of 203 | 7 / 25 / 43 |
| force (N) | 1.5 / 3.5 / 7.5 (pp / mf / ff) | 0.20 - 10.00 | 1.01 / 1.88 / 3.09 | 2 of 203 | 1.00 / 1.88 / 2.83 |

Notes whose fitted pluck would strike a fret of the setup: 3 - Bridge-Middle G3 fret 15, Middle G3 fret 15, Neck B3 fret 14.

## What remains - by attribute

pitch; spectrum (the levels - the ear's bands through the note); decay (to 1 s) and decayLate (1 - 2.5 s); onset (the first 23 ms) and glide (the attack); inharmonicity (the recording's measured, against the model's).

### The fitted preset, each note at its own gesture

| | notes | pitch | spectrum | decay | decayLate | onset | glide | inharmonicity |
|---|---|---|---|---|---|---|---|---|
| the fitting set | 203 | 0.76 / 1.79 (65%) | 11.36 / 16.76 (0%) | 2.25 / 4.50 (8%) | 1.98 / 3.51 (13%) | 5.20 / 10.93 (0%) | 0.06 / 0.15 (100%) | 0.77 / 8.26 (55%) |
| held out - all | 483 | 0.67 / 1.85 (65%) | 12.91 / 17.17 (0%) | 2.26 / 4.05 (10%) | 1.88 / 3.41 (17%) | 6.13 / 11.37 (0%) | 0.05 / 0.13 (100%) | 0.51 / 6.51 (62%) |
| held out - the pickup setting only | 136 | 0.83 / 2.26 (55%) | 12.20 / 17.11 (0%) | 2.16 / 4.17 (16%) | 1.79 / 3.44 (20%) | 6.11 / 10.27 (1%) | 0.06 / 0.15 (100%) | 0.51 / 5.53 (61%) |
| held out - the string only | 101 | 0.48 / 1.45 (74%) | 13.27 / 16.82 (0%) | 2.30 / 3.60 (6%) | 1.86 / 3.53 (14%) | 5.77 / 12.82 (0%) | 0.05 / 0.13 (100%) | 0.40 / 4.22 (66%) |
| held out - the fret only | 71 | 0.73 / 1.65 (68%) | 12.11 / 17.26 (0%) | 2.20 / 4.03 (6%) | 2.05 / 3.09 (15%) | 5.62 / 10.78 (0%) | 0.06 / 0.14 (100%) | 0.80 / 6.91 (55%) |
| held out - more than one | 175 | 0.67 / 1.81 (66%) | 13.44 / 17.54 (0%) | 2.25 / 3.98 (8%) | 1.82 / 3.14 (18%) | 6.50 / 12.31 (0%) | 0.05 / 0.12 (100%) | 0.30 / 6.42 (64%) |

### The fitted preset, by string (every judged note; * a held-out string)

| | notes | pitch | spectrum | decay | decayLate | onset | glide | inharmonicity |
|---|---|---|---|---|---|---|---|---|
| E4 | 115 | 0.52 / 1.28 (79%) | 8.73 / 12.44 (0%) | 2.39 / 4.26 (3%) | 2.06 / 2.87 (2%) | 5.38 / 12.46 (1%) | 0.06 / 0.14 (100%) | 0.09 / 0.23 (100%) |
| B3* | 114 | 0.58 / 1.57 (72%) | 12.48 / 16.74 (0%) | 2.33 / 4.26 (5%) | 2.25 / 2.98 (6%) | 7.83 / 14.71 (0%) | 0.06 / 0.14 (100%) | 0.17 / 0.67 (99%) |
| G3 | 115 | 0.56 / 1.55 (76%) | 12.99 / 18.28 (0%) | 3.10 / 6.38 (4%) | 2.85 / 4.33 (4%) | 7.00 / 12.35 (0%) | 0.08 / 0.14 (100%) | 0.85 / 1.73 (58%) |
| D3 | 114 | 1.06 / 2.12 (46%) | 11.05 / 13.99 (0%) | 1.95 / 2.94 (11%) | 1.46 / 2.83 (34%) | 5.08 / 6.87 (0%) | 0.05 / 0.09 (100%) | 1.18 / 3.54 (46%) |
| A2* | 114 | 0.58 / 1.61 (68%) | 13.95 / 16.93 (0%) | 2.21 / 3.04 (7%) | 1.38 / 3.30 (25%) | 5.21 / 8.02 (0%) | 0.03 / 0.10 (100%) | 3.45 / 11.53 (16%) |
| E2 | 114 | 1.08 / 2.45 (47%) | 14.87 / 19.21 (0%) | 1.60 / 2.94 (25%) | 1.55 / 3.02 (25%) | 6.03 / 9.66 (0%) | 0.06 / 0.21 (100%) | 6.94 / 24.67 (8%) |

### The fitted preset, every note at the one typical gesture (the fitting notes' medians)

| | notes | pitch | spectrum | decay | decayLate | onset | glide | inharmonicity |
|---|---|---|---|---|---|---|---|---|
| the fitting set | 203 | 0.76 / 1.74 (64%) | 13.93 / 19.06 (0%) | 2.26 / 4.06 (7%) | 2.05 / 4.11 (14%) | 9.48 / 18.39 (0%) | 0.11 / 0.28 (100%) | 0.77 / 8.26 (55%) |
| held out - all | 483 | 0.63 / 1.76 (68%) | 14.72 / 20.11 (0%) | 2.25 / 4.27 (8%) | 1.96 / 3.43 (17%) | 11.22 / 19.83 (0%) | 0.11 / 0.23 (100%) | 0.51 / 6.51 (62%) |

### The default guitar, unfitted (its own values and gesture; each note's force from its glide)

| | notes | pitch | spectrum | decay | decayLate | onset | glide | inharmonicity |
|---|---|---|---|---|---|---|---|---|
| the fitting set | 203 | 0.80 / 2.35 (57%) | 14.72 / 18.99 (0%) | 3.09 / 5.17 (1%) | 2.71 / 4.92 (4%) | 9.76 / 15.62 (0%) | 0.07 / 0.14 (100%) | 0.76 / 8.23 (55%) |
| held out - all | 483 | 0.63 / 1.85 (67%) | 16.16 / 20.56 (0%) | 2.82 / 5.11 (5%) | 2.64 / 4.69 (4%) | 11.75 / 19.70 (0%) | 0.06 / 0.14 (100%) | 0.49 / 6.46 (62%) |

### Plunk's measured electric guitar (another guitar's notes - a reference; each at its nearest dynamic)

| | notes | pitch | spectrum | decay | decayLate | onset | glide | inharmonicity |
|---|---|---|---|---|---|---|---|---|
| the fitting set | 203 | 1.16 / 2.54 (46%) | 15.83 / 26.36 (0%) | 1.45 / 2.39 (22%) | 1.19 / 3.52 (40%) | 9.52 / 14.22 (0%) | 0.18 / 0.33 (100%) | 0.76 / 8.23 (55%) |
| held out - all | 483 | 0.91 / 2.29 (54%) | 14.94 / 22.41 (0%) | 1.34 / 2.27 (29%) | 1.04 / 2.13 (48%) | 10.40 / 14.40 (0%) | 0.18 / 0.33 (100%) | 0.49 / 6.46 (62%) |

A held-out string's pitch, as played (its tuning predicted from its neighbours') and re its own open note (the intonation alone), median / 90% in thresholds:
- B3: as played 0.58 / 1.57 (72%); re its open note 0.66 / 1.67 (its open note 2.9 cents from the model's)
- A2: as played 0.58 / 1.61 (68%); re its open note 1.93 / 3.06 (its open note 6.9 cents from the model's)

The pitch along the neck (cents, the model's less the recording's, re each string's open note; the median of the strings' notes at the frets): frets 1 - 4: -4.2, frets 5 - 9: -4.4, frets 10 - 14: -3.2, frets 15 - 19: -4.7, frets 20 - 22: -5.9.

## What the fit couldn't remove - the partials' decay by frequency

Each partial's decay rate over 0.1 - 1 s (dB/s), the medians: the recording's / the fitted preset's (partials).

| frequency | the plain strings | the wound strings |
|---|---|---|
| 0 - 250 Hz | 9.43 / 8.42 (30) | 9.62 / 7.23 (284) |
| 250 - 500 Hz | 9.23 / 6.18 (189) | 12.8 / 7.6 (472) |
| 500 - 1000 Hz | 15.9 / 6.25 (416) | 24.1 / 8.71 (690) |
| 1000 - 1500 Hz | 20.6 / 5.67 (374) | 37.6 / 13.1 (363) |
| 1500 - 2000 Hz | 22.6 / 6.17 (328) | 40.1 / 19.3 (194) |
| 2000 - 3000 Hz | 27.9 / 7.04 (504) | 40.7 / 29.9 (149) |
| 3000 - 4000 Hz | 37.4 / 8.25 (344) | 47.8 / 49.2 (33) |
| 4000 - 6000 Hz | 40 / 11.7 (226) | - |

The ear's bands above 2.5 kHz, the preset's level less the recording's (each re its span's total, the mean): 0 - 23 ms -5.4 dB, 10 - 60 ms -3.0 dB, 50 - 250 ms 0.8 dB, 0.25 - 0.75 s 7.2 dB, 0.75 - 1.5 s 14.6 dB.

The passes: pass 1's values against pass 2's - pickupL 2.19 -> 2.43, pickupC 2e-10 -> 2e-10, cable 4.43e-10 -> 4.43e-10, pickupR 5880 -> 5880, pickupRq 1630000 -> 1630000, volumePot 300000 -> 300000, inputR 1000000 -> 1000000, inputC 0 -> 0, saddleSeating 2 -> 1.33, nutFit 1 -> 1, neckDamping 1.4 -> 1.4, neckPeak 1.29 -> 1.5, neckFrequency 1.09 -> 1.09, handScale 1.6 -> 1.6, woundLossAngle.0 0.01 -> 0.01, woundLossAngle.2 0.01 -> 0.01, woundQ.0 5400 -> 5400, woundQ.2 5400 -> 5400.

240648 notes asked of the model (cached).
