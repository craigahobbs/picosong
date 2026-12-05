# Workbench run - strat, 2026-12-05T23:25:19.112Z

The main model (regimes (a) and (b)) only - the experimental parts not run (--frets, --plectrum)

## Exact cases

The contact limits: the record's (its inputs' hash matches) (limits.json)

- PASS 1. ideal string: f_n = n c / 2L, levels = the static deflection, released over the release time (raised cosine), at the pickup
  - largest frequency error 0.040 ppm, largest level error 0.0000 dB (E2 open, G3 7th fret, E4 12th fret; partials 1-13 within 30 dB of the strongest)
- PASS 2. stiff string: f_n = n f0 sqrt(1 + B n^2), B = pi^2 EI / (T L^2)
  - largest error 0.00006 cents (E4, G3, E2 open; partials 1-30)
- PASS 3. energy conserved with the losses off (E2 open, mf, both directions)
  - linear: relative change over 3 s 2.04e-12; with the tension's modulation (its stretch energy included): 2.29e-12
- PASS 4. a known loss gives its known decay (read by the workbench's description)
  - bridge alone, E2: measured fade / known fade, median 1.0001 (1.000 to 1.001, 20 partials); bridge alone, G3: measured fade / known fade, median 1.0000 (0.999 to 1.001, 20 partials); air alone, E4: measured fade / known fade, median 1.0000 (1.000 to 1.000, 20 partials); air alone, E2: measured fade / known fade, median 1.0000 (1.000 to 1.000, 20 partials)
- PASS 5. the circuit: its algebra against its impedances; the rendered partials' gains against H(f) (the modes' exact gains)
  - algebra: largest difference 5.8e-15 dB; rendered partials (E2, to 10 kHz): largest 0.0000 dB; the digital filter (used only on the pickup's nonlinear excess): largest 3.17 dB to 10 kHz; the loaded response re 50 Hz: 50 Hz 0.00, 200 Hz 0.01, 1000 Hz 0.35, 2000 Hz 1.45, 3000 Hz 3.46, 4000 Hz 6.14, 5000 Hz 5.91, 7000 Hz -2.61, 10000 Hz -10.95, 15000 Hz -18.97; resonance 4703 Hz
- PASS 6. reciprocity: the pluck and the pickup points swapped give the same output (point pickup, linear)
  - largest difference 3.68e-10 of the peak (E2 open, G3 5th fret, E4 12th fret)
- PASS 7. the stretched string's statics: a point force's deflection and the tension it adds (exact / engine; the modes' truncation at 18 kHz)
  - largest relative error 1.46e-2; E2 fret 0 7.5 N: 6.292 mm / 6.270 mm, +14.10 N / +14.06 N (linear 7.42 mm); E4 fret 0 7.5 N: 7.498 mm / 7.389 mm, +5.12 N / +5.05 N (linear 8.03 mm); D3 fret 5 3.5 N: 3.005 mm / 2.984 mm, +2.78 N / +2.76 N (linear 3.11 mm); E2 fret 5 10 N: 7.085 mm / 7.061 mm, +25.22 N / +25.15 N (linear 9.37 mm)
- PASS 9. the coupled string, exact against the joints' perturbation (Pate eq. 20) - a string on one resonance, weak (Pate's 9th fret) to strong coupling
  - on the resonance: exact sigma / eq. 20's 1.097 (0.32 decay thresholds), frequency +0.00 cents from the perturbation's (0.00 pitch thresholds); 10 Hz off: exact sigma / eq. 20's 0.957 (0.12 decay thresholds), frequency -2.59 cents from the perturbation's (0.74 pitch thresholds); on, mass / 3: exact sigma / eq. 20's 1.699 (1.84 decay thresholds), frequency +0.14 cents from the perturbation's (0.04 pitch thresholds); on, mass / 10: exact sigma / eq. 20's 0.625 (1.27 decay thresholds), frequency +25.61 cents from the perturbation's (7.32 pitch thresholds) - the perturbation's error at the guitar's coupling (the first two) is inaudible - its decay time's and its pitch's within hearing's thresholds: the exact root's frequency is complex, and a decaying string sees the resonance's admittance a little higher
- PASS 13. the tension's modulation at playback's resolution against its converged render, at the plucks the main model plays (in thresholds)
  - E2 fret 0 (a, 0.5 N): the glide's trace 0.00, its spectrum 0.00; E2 fret 0 (b, 1.94 N): the glide's trace 0.03, its spectrum 0.03; G3 fret 0 (a, 0.5 N): the glide's trace 0.01, its spectrum 0.01; G3 fret 0 (b, 1.94 N): the glide's trace 0.04, its spectrum 0.20; B3 fret 5 (a, 0.5 N): the glide's trace 0.01, its spectrum 0.01; B3 fret 5 (b, 1.47 N): the glide's trace 0.04, its spectrum 0.06; E4 fret 12 (a, 0.5 N): the glide's trace 0.00, its spectrum 0.01; E4 fret 12 (b, 1.41 N): the glide's trace 0.02, its spectrum 0.07
- PASS 14. the main model's boundary: the limits are the pipeline's, a note at its limit reaches no fret, and a stronger one is refused
  - the stored limits are limits.mjs's; E4 fret 0 at 1.86 N: 0 contacts, above it refused; B3 fret 7 at 1.26 N: 0 contacts, above it refused; G3 fret 12 at 1.07 N: 0 contacts, above it refused; G3 fret 16 at 0.956 N: 0 contacts, above it refused; E2 fret 5 at 0.998 N: 0 contacts, above it refused
- (10 - 12, the frets' own cases: --frets)
- PASS what plays: the library's instrument's data is this file's

## Benchmarks (errors in thresholds - 1 is the threshold of hearing)

## Regime (a) - its benchmarks

### brauchler2020-release (input check) - 1 pass, 0 fail, 0 undecided, of 1 (1 within the threshold at the centre); median 0.28, worst 0.28
Brauchler, Ziegler & Eberhard, "Examination of polarization coupling in a plucked musical instrument string via experiments and simulations", Acta Acustica 4, 9 (2020), Figs. 9, 14 - tests releaseTime, plainLossAngle, plainDislocationQ

| case | measured | model | error | thresholds |
|---|---|---|---|---|
| the first free edge (the release's first rise: measured 0.45 ms, model 0.21 ms - with the pick's slip); the release time that matches: 0.34 ms | 2.40e-1 | 2.44e-1 | release 0.35 ms - its edge 0.24 ms against 0.24 ms | 0.28 (its interval 17.3 to 10.8) - pass |

### fleischer2006-squier - 5 pass, 3 fail, 14 undecided, of 22 (16 within the threshold at the centre); median 0.54, worst 2.26
Fleischer, "Dead Spots of Electric Guitars and Basses" (Neubiberg, Beitraege zur Vibro- und Psychoakustik 1/06, 2006), Abb. 74-77, pp. 115-119
- the setup's unitWeight at its ends: worst 2.33 / 2.19

| case | measured | model | error | thresholds |
|---|---|---|---|---|
| fret 0 partial 1 (the setup's string loss dominates; the pickup's signal: the model's 13.4 - 18.2 s over the unknowns) | 12.00 | 15.72 | decay rate x0.76 | 0.73 (over the unknowns 0.29 - 1.12) - undecided |
| fret 0 partial 2 (the setup's string loss dominates; the pickup's signal: the model's 7.4 - 8.9 s over the unknowns) | 10.60 | 7.72 | decay rate x1.37 | 1.10 (over the unknowns 0.61 - 1.26) - undecided |
| fret 1 partial 1 (the coupling dominates; the pickup's signal: the model's 6.6 - 16.9 s over the unknowns) | 9.60 | 8.88 | decay rate x1.08 | 0.27 (over the unknowns 0.05 - 1.51) - undecided |
| fret 1 partial 2 (the setup's string loss dominates; the pickup's signal: the model's 5.8 - 7.4 s over the unknowns) | 11.10 | 6.53 | decay rate x1.70 | 1.84 (over the unknowns 1.41 - 2.27) - fail |
| fret 2 partial 1 (the coupling dominates; the pickup's signal: the model's 2.6 - 15.9 s over the unknowns) | 8.30 | 7.87 | decay rate x1.05 | 0.18 (over the unknowns 0.02 - 4.06) - undecided |
| fret 2 partial 2 (the setup's string loss dominates; the pickup's signal: the model's 4.8 - 6.5 s over the unknowns) | 10.10 | 6.12 | decay rate x1.65 | 1.74 (over the unknowns 1.54 - 2.61) - fail |
| fret 3 partial 1 (the coupling dominates; the pickup's signal: the model's 2.1 - 15.0 s over the unknowns) | 6.10 | 7.43 | decay rate x0.82 | 0.53 (over the unknowns 0.09 - 3.67) - undecided |
| fret 3 partial 2 (the setup's string loss dominates; the pickup's signal: the model's 4.8 - 6.4 s over the unknowns) | 8.70 | 6.07 | decay rate x1.43 | 1.25 (over the unknowns 1.08 - 2.10) - fail |
| fret 4 partial 1 (the coupling dominates; the pickup's signal: the model's 4.2 - 14.2 s over the unknowns) | 8.25 | 7.06 | decay rate x1.17 | 0.54 (over the unknowns 0.02 - 2.34) - undecided |
| fret 4 partial 2 (the setup's string loss dominates; the pickup's signal: the model's 5.1 - 6.6 s over the unknowns) | 8.60 | 6.36 | decay rate x1.35 | 1.05 (over the unknowns 0.93 - 1.79) - undecided |
| fret 5 partial 1 (the coupling dominates; the pickup's signal: the model's 2.8 - 13.4 s over the unknowns) | 4.60 | 6.62 | decay rate x0.69 | 0.98 (over the unknowns 0.22 - 2.87) - undecided |
| fret 5 partial 2 (the setup's string loss dominates; the pickup's signal: the model's 4.8 - 6.2 s over the unknowns) | 7.90 | 6.00 | decay rate x1.32 | 0.95 (over the unknowns 0.84 - 1.74) - undecided |
| fret 6 partial 1 (the coupling dominates; the pickup's signal: the model's 2.3 - 12.6 s over the unknowns) | 2.70 | 6.25 | decay rate x0.43 | 2.26 (its interval 0.9 to 0.2) (over the unknowns 0.03 - 4.15) - undecided |
| fret 6 partial 2 (the coupling dominates; the pickup's signal: the model's 2.4 - 4.2 s over the unknowns) | 3.40 | 2.87 | decay rate x1.18 | 0.58 (over the unknowns 0.08 - 1.19) - undecided |
| fret 7 partial 1 (the coupling dominates; the pickup's signal: the model's 2.5 - 11.9 s over the unknowns) | 6.10 | 5.90 | decay rate x1.03 | 0.12 (over the unknowns 0.04 - 3.10) - undecided |
| fret 7 partial 2 (the coupling dominates; the pickup's signal: the model's 0.9 - 4.2 s over the unknowns) | 1.60 | 1.81 | decay rate x0.89 | 0.32 (over the unknowns 0.15 - 2.57) - undecided |
| fret 8 partial 1 (the setup's string loss dominates; the pickup's signal: the model's 6.1 - 11.3 s over the unknowns) | 8.10 | 7.05 | decay rate x1.15 | 0.48 (over the unknowns 0.01 - 0.96) - pass |
| fret 8 partial 2 (the coupling dominates; the pickup's signal: the model's 2.0 - 5.1 s over the unknowns) | 2.35 | 2.83 | decay rate x0.83 | 0.50 (over the unknowns 0.10 - 2.11) - undecided |
| fret 9 partial 1 (the setup's string loss dominates; the pickup's signal: the model's 8.0 - 10.8 s over the unknowns) | 9.00 | 9.34 | decay rate x0.96 | 0.10 (over the unknowns 0.00 - 0.49) - pass |
| fret 9 partial 2 (the setup's string loss dominates; the pickup's signal: the model's 2.8 - 5.2 s over the unknowns) | 3.60 | 3.37 | decay rate x1.07 | 0.23 (over the unknowns 0.00 - 0.98) - pass |
| fret 10 partial 1 (the setup's string loss dominates; the pickup's signal: the model's 8.2 - 10.4 s over the unknowns) | 8.20 | 9.84 | decay rate x0.83 | 0.49 (its interval 0.1 to 0.1) (over the unknowns 0.00 - 0.63) - pass |
| fret 10 partial 2 (the setup's string loss dominates; the pickup's signal: the model's 4.1 - 5.1 s over the unknowns) | 4.35 | 4.35 | decay rate x1.00 | 0.00 (over the unknowns 0.00 - 0.40) - pass |

### issanchou2017 (form: its own fitted values - the formula's shape only) - 19 pass, 1 fail, 0 undecided, of 20 (19 within the threshold at the centre); median 0.21, worst 1.12
Issanchou, Bilbao, Le Carrou, Touze & Doare, "A modal-based approach to the nonlinear vibration of strings against a unilateral obstacle", JSV 393 (2017) 229-251, Table 1 and Fig. 11

| case | measured | model | error | thresholds |
|---|---|---|---|---|
| fret 0 partial 1 z | 1845 | 2009 | decay rate x0.92 | 0.23 (its interval 0.1 to 0.1) - pass |
| fret 0 partial 2 z | 1665 | 2529 | decay rate x0.66 | 1.12 (its interval 0.2 to 0.1) - fail |
| fret 0 partial 3 z | 2635 | 2819 | decay rate x0.93 | 0.18 (its interval 0.4 to 0.3) - pass |
| fret 0 partial 4 z | 2870 | 3012 | decay rate x0.95 | 0.13 (its interval 0.4 to 0.3) - pass |
| fret 0 partial 5 z | 3295 | 3151 | decay rate x1.05 | 0.16 (its interval 0.4 to 0.3) - pass |
| fret 0 partial 6 z | 3290 | 3255 | decay rate x1.01 | 0.04 (its interval 0.3 to 0.2) - pass |
| fret 0 partial 7 z | 3405 | 3335 | decay rate x1.02 | 0.07 (its interval 0.2 to 0.1) - pass |
| fret 0 partial 8 z | 3610 | 3397 | decay rate x1.06 | 0.21 (its interval 0.2 to 0.1) - pass |
| fret 0 partial 9 z | 3055 | 3445 | decay rate x0.89 | 0.32 (its interval 0.2 to 0.2) - pass |
| fret 0 partial 10 z | 3055 | 3481 | decay rate x0.88 | 0.35 (its interval 0.2 to 0.2) - pass |
| fret 0 partial 11 z | 3365 | 3508 | decay rate x0.96 | 0.11 (its interval 0.1 to 0.1) - pass |
| fret 0 partial 12 z | 3535 | 3527 | decay rate x1.00 | 0.01 (its interval 0.2 to 0.1) - pass |
| fret 0 partial 13 z | 3055 | 3539 | decay rate x0.86 | 0.40 (its interval 0.1 to 0.1) - pass |
| fret 0 partial 14 z | 3830 | 3545 | decay rate x1.08 | 0.27 (its interval 0.2 to 0.1) - pass |
| fret 0 partial 15 z | 3545 | 3545 | decay rate x1.00 | 0.00 (its interval 0.1 to 0.1) - pass |
| fret 0 partial 16 z | 3600 | 3540 | decay rate x1.02 | 0.06 (its interval 0.2 to 0.2) - pass |
| fret 0 partial 17 z | 3910 | 3530 | decay rate x1.11 | 0.36 (its interval 0.2 to 0.1) - pass |
| fret 0 partial 18 z | 4000 | 3516 | decay rate x1.14 | 0.45 (its interval 0.4 to 0.3) - pass |
| fret 0 partial 19 z | 3530 | 3499 | decay rate x1.01 | 0.03 (its interval 0.2 to 0.1) - pass |
| fret 0 partial 20 z | 3945 | 3478 | decay rate x1.13 | 0.44 (its interval 0.3 to 0.2) - pass |

### issanchou2017-stiffness - 1 pass, 0 fail, 0 undecided, of 1 (1 within the threshold at the centre); median 0.07, worst 0.07
Issanchou et al., JSV 393 (2017), Table 1 and Fig. 10 - tests plainModulus

| case | measured | model | error | thresholds |
|---|---|---|---|---|
| B | 1.78e-5 | 1.62e-5 | B -8.8% | 0.07 - pass |

### pate2014-coupled - 2 pass, 0 fail, 4 undecided, of 6 (4 within the threshold at the centre); median 0.78, worst 1.15
Pate, Le Carrou & Fabre, JASA 135(5) 2014, Section IV, Figs. 8, 9 and 11, eq. (20)
- the setup's handDamping at its ends: worst 1.15 / 1.61
- the setup's capoMass at its ends: worst 1.02 / 2.14

| case | measured | model | error | thresholds |
|---|---|---|---|---|
| fret 9 z (Fig. 9) - the model's 1467 - 1471 over the setup's unknowns | 1680 | 1468 | decay rate x1.14 | 0.47 (its interval 0.3 to 0.2) (over the unknowns 0.46 - 0.47) - pass |
| fret 9 y (Fig. 9) - the model's 443 - 947 over the setup's unknowns | 495 | 658 | decay rate x0.75 | 0.77 (its interval 0.2 to 0.1) (over the unknowns 0.38 - 1.75) - undecided |
| fret 12 z (Fig. 9) - the model's 527 - 1175 over the setup's unknowns | 530 | 812 | decay rate x0.65 | 1.15 (its interval 0.1 to 0.2) (over the unknowns 0.02 - 2.14) - undecided |
| fret 12 y (Fig. 9) - the model's 2017 - 2017 over the setup's unknowns | 1945 | 2017 | decay rate x0.96 | 0.10 (its interval 0.2 to 0.1) (over the unknowns 0.10 - 0.10) - pass |
| fret 9 y (Fig. 11, playing) - the model's 441 - 809 over the setup's unknowns | 445 | 651 | decay rate x0.68 | 1.02 (its interval 0.2 to 0.1) (over the unknowns 0.03 - 1.61) - undecided |
| fret 12 z (Fig. 11, playing) - the model's 367 - 631 over the setup's unknowns | 379 | 506 | decay rate x0.75 | 0.78 (its interval 0.2 to 0.1) (over the unknowns 0.11 - 1.37) - undecided |

### pate2014-isolated (form: its own fitted values - the formula's shape only) - 15 pass, 0 fail, 0 undecided, of 15 (15 within the threshold at the centre); median 0.07, worst 0.18
Pate, Le Carrou & Fabre, "Predicting the decay time of solid body electric guitar tones", JASA 135(5) 2014, Section III, Fig. 5 (p. 3049)

| case | measured | model | error | thresholds |
|---|---|---|---|---|
| fret 0 partial 1 z | 2130 | 2063 | decay rate x1.03 | 0.11 (its interval 0.3 to 0.2) - pass |
| fret 1 partial 1 z | 2130 | 2110 | decay rate x1.01 | 0.03 (its interval 0.1 to 0.1) - pass |
| fret 2 partial 1 z | 2200 | 2157 | decay rate x1.02 | 0.07 (its interval 0.2 to 0.1) - pass |
| fret 3 partial 1 z | 2210 | 2205 | decay rate x1.00 | 0.01 (its interval 0.3 to 0.2) - pass |
| fret 4 partial 1 z | 2205 | 2252 | decay rate x0.98 | 0.06 (its interval 0.3 to 0.2) - pass |
| fret 5 partial 1 z | 2210 | 2300 | decay rate x0.96 | 0.11 (its interval 0.2 to 0.1) - pass |
| fret 6 partial 1 z | 2220 | 2348 | decay rate x0.95 | 0.15 (its interval 0.2 to 0.1) - pass |
| fret 7 partial 1 z | 2330 | 2395 | decay rate x0.97 | 0.07 (its interval 0.3 to 0.2) - pass |
| fret 8 partial 1 z | 2445 | 2443 | decay rate x1.00 | 0.00 (its interval 0.2 to 0.2) - pass |
| fret 9 partial 1 z | 2400 | 2491 | decay rate x0.96 | 0.10 (its interval 0.1 to 0.1) - pass |
| fret 10 partial 1 z | 2510 | 2538 | decay rate x0.99 | 0.03 (its interval 0.1 to 0.1) - pass |
| fret 11 partial 1 z | 2535 | 2586 | decay rate x0.98 | 0.05 (its interval 0.2 to 0.1) - pass |
| fret 12 partial 1 z | 2550 | 2633 | decay rate x0.97 | 0.09 (its interval 0.3 to 0.2) - pass |
| fret 13 partial 1 z | 2505 | 2680 | decay rate x0.93 | 0.18 (its interval 0.2 to 0.2) - pass |
| fret 14 partial 1 z | 2625 | 2727 | decay rate x0.96 | 0.10 (its interval 0.4 to 0.2) - pass |

### zollner-circuit - 7 pass, 0 fail, 0 undecided, of 7 (7 within the threshold at the centre); median 0.17, worst 0.31
Zollner, Physics of the Electric Guitar, 5.10 (Fig. 5.10.7) and 9.x (Fig. 9.15) - tests pickupR, pickupL, pickupRq, pickupC

| case | measured | model | error | thresholds |
|---|---|---|---|---|
| 330k / 0 pF (Fig. 5.10.7) | 5.00 | 5.39 | 0.4 dB | 0.19 - pass |
| 330k / 700 pF (Fig. 5.10.7) | 9.50 | 9.80 | 0.3 dB | 0.15 - pass |
| 110k / 700 pF (Fig. 5.10.7) | 4.50 | 4.59 | 0.1 dB | 0.05 - pass |
| 110k / 330 pF (Fig. 5.10.7) | 2.60 | 3.06 | 0.5 dB | 0.23 - pass |
| 111k / 1350 pF (Fig. 9.15) | 5.50 | 5.78 | 0.3 dB | 0.14 - pass |
| 111k / 750 pF (Fig. 9.15) | 4.50 | 4.85 | 0.3 dB | 0.17 - pass |
| 111k / 450 pF (Fig. 9.15) | 3.00 | 3.61 | 0.6 dB | 0.31 - pass |

### zollner-fluxlaw (input check) - 6 pass, 2 fail, 0 undecided, of 8 (6 within the threshold at the centre); median 0.53, worst 1.34
Zollner, Physics of the Electric Guitar, 5.8 (Fig. 5.8.3) - tests pickupFluxLaw

| case | measured | model | error | thresholds |
|---|---|---|---|---|
| 0.40 mm at 0.5 mm | -19.00 | -21.57 | -2.6 dB | 1.28 - fail |
| 0.40 mm at 2.0 mm | -25.00 | -23.94 | 1.1 dB | 0.53 - pass |
| 0.40 mm at 3.5 mm | -27.00 | -25.79 | 1.2 dB | 0.60 - pass |
| 0.40 mm at 5.0 mm | -30.00 | -27.32 | 2.7 dB | 1.34 - fail |
| 0.08 mm at 2.0 mm | -38.00 | -37.92 | 0.1 dB | 0.04 - pass |
| 0.30 mm at 2.0 mm | -26.00 | -26.44 | -0.4 dB | 0.22 - pass |
| 0.50 mm at 2.0 mm | -21.00 | -21.99 | -1.0 dB | 0.50 - pass |
| 1.20 mm at 2.0 mm | -15.00 | -14.32 | 0.7 dB | 0.34 - pass |

### zollner-strat-decays (assembled-guitar test) - 31 pass, 3 fail, 0 undecided, of 34 (28 within the threshold at the centre; each guitar at one neck scaling - the Strat of Fig. 7.81: x0.910, x0.925, x0.940, x0.955, x0.970, x0.985, x1.000, x1.015, x1.030, x1.045, x1.060, x1.075, x1.090; the non-trem Strat of Fig. 7.77: x0.910, x0.925, x0.940, x1.015, x1.030, x1.045; the Strat of Fig. 7.82: x0.910, x0.925); median 0.63, worst 9.79
Zollner, Physics of the Electric Guitar (2010, tr. Eichhorst, Mallory & Zwicker), 7.7.4 Figs. 7.77 and 7.81 (pp. 7-80, 7-83) and 7.7.5 Fig. 7.82 (p. 7-84)

| case | measured | model | error | thresholds |
|---|---|---|---|---|
| E4 (0.010"), fretboard-normal (Fig. 7.81, right, bold): 300 - 600 Hz (partials 1 - 1) | 6.26 | 6.49 | decay rate x0.96 | 0.10 (at its guitar's neck scaling: 0.11, 0.11, 0.11, 0.11, 0.10, 0.10, 0.10, 0.09, 0.09, 0.09, 0.08, 0.07, 0.06) - pass |
| E4 (0.010"), fretboard-normal (Fig. 7.81, right, bold): 600 - 1200 Hz (partials 2 - 3) | 3.35 | 4.68 | decay rate x0.72 | 0.90 (at its guitar's neck scaling: 0.90, 0.90, 0.90, 0.90, 0.90, 0.90, 0.90, 0.90, 0.90, 0.90, 0.90, 0.90, 0.90) - pass |
| E4 (0.010"), fretboard-normal (Fig. 7.81, right, bold): 1200 - 2400 Hz (partials 4 - 7) | 2.25 | 3.29 | decay rate x0.68 | 1.03 (at its guitar's neck scaling: 1.03, 1.03, 1.03, 1.03, 1.03, 1.03, 1.03, 1.03, 1.03, 1.03, 1.03, 1.03, 1.03) - fail |
| E4 (0.010"), fretboard-normal (Fig. 7.81, right, bold): 2400 - 4800 Hz (partials 8 - 14) | 1.71 | 2.30 | decay rate x0.74 | 0.80 (at its guitar's neck scaling: 0.80, 0.80, 0.80, 0.80, 0.80, 0.80, 0.80, 0.80, 0.80, 0.80, 0.80, 0.80, 0.80) - pass |
| E4 (0.010"), fretboard-normal (Fig. 7.81, right, bold): 4800 - 8000 Hz (partials 15 - 24) | 1.30 | 1.66 | decay rate x0.78 | 0.65 (at its guitar's neck scaling: 0.65, 0.65, 0.65, 0.65, 0.65, 0.65, 0.65, 0.65, 0.65, 0.65, 0.65, 0.65, 0.65) - pass |
| E4 (0.010"), two-dimensional (Fig. 7.81, right, thin): 300 - 600 Hz (partials 1 - 1) | 6.42 | 6.49 | decay rate x0.99 | 0.03 (at its guitar's neck scaling: 0.04, 0.04, 0.04, 0.03, 0.03, 0.03, 0.03, 0.02, 0.02, 0.01, 0.01, 0.00, 0.01) - pass |
| E4 (0.010"), two-dimensional (Fig. 7.81, right, thin): 600 - 1200 Hz (partials 2 - 3) | 4.40 | 4.68 | decay rate x0.94 | 0.17 (at its guitar's neck scaling: 0.17, 0.17, 0.17, 0.17, 0.17, 0.17, 0.17, 0.17, 0.17, 0.17, 0.17, 0.17, 0.17) - pass |
| E4 (0.010"), two-dimensional (Fig. 7.81, right, thin): 1200 - 2400 Hz (partials 4 - 7) | 2.93 | 3.29 | decay rate x0.89 | 0.31 (at its guitar's neck scaling: 0.31, 0.31, 0.31, 0.31, 0.31, 0.31, 0.31, 0.31, 0.31, 0.31, 0.31, 0.31, 0.31) - pass |
| E4 (0.010"), two-dimensional (Fig. 7.81, right, thin): 2400 - 4800 Hz (partials 8 - 14) | 1.78 | 2.30 | decay rate x0.77 | 0.69 (at its guitar's neck scaling: 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69) - pass |
| E4 (0.010"), two-dimensional (Fig. 7.81, right, thin): 4800 - 8000 Hz (partials 15 - 24) | 1.31 | 1.66 | decay rate x0.79 | 0.63 (at its guitar's neck scaling: 0.63, 0.63, 0.63, 0.63, 0.63, 0.63, 0.63, 0.63, 0.63, 0.63, 0.63, 0.63, 0.63) - pass |
| B3 (0.013"), a non-trem Strat, solid saddle (Fig. 7.77, left): 150 - 300 Hz (partials 1 - 1) | 8.98 | 5.13 | decay rate x1.75 | 1.95 (at its guitar's neck scaling: 0.00, 0.15, 0.44, 0.83, 0.38, 0.17) - pass |
| B3 (0.013"), a non-trem Strat, solid saddle (Fig. 7.77, left): 300 - 600 Hz (partials 2 - 2) | 6.60 | 7.16 | decay rate x0.92 | 0.22 (at its guitar's neck scaling: 0.33, 0.32, 0.31, 0.15, 0.02, 0.38) - pass |
| B3 (0.013"), a non-trem Strat, solid saddle (Fig. 7.77, left): 600 - 1200 Hz (partials 3 - 4) | 5.32 | 5.94 | decay rate x0.89 | 0.30 (at its guitar's neck scaling: 0.30, 0.30, 0.30, 0.30, 0.30, 0.30) - pass |
| B3 (0.013"), a non-trem Strat, solid saddle (Fig. 7.77, left): 1200 - 2400 Hz (partials 5 - 9) | 3.58 | 4.28 | decay rate x0.84 | 0.48 (at its guitar's neck scaling: 0.48, 0.48, 0.48, 0.48, 0.48, 0.48) - pass |
| B3 (0.013"), a non-trem Strat, solid saddle (Fig. 7.77, left): 2400 - 4800 Hz (partials 10 - 19) | 2.10 | 2.86 | decay rate x0.74 | 0.83 (at its guitar's neck scaling: 0.83, 0.83, 0.83, 0.83, 0.83, 0.83) - pass |
| B3 (0.013"), a non-trem Strat, solid saddle (Fig. 7.77, left): 4800 - 8000 Hz (partials 20 - 31) | 1.36 | 1.98 | decay rate x0.69 | 1.01 (at its guitar's neck scaling: 1.01, 1.01, 1.01, 1.01, 1.01, 1.01) - fail |
| B3 (0.013"), the same, the solid saddle mounted again (Fig. 7.77, right): 150 - 300 Hz (partials 1 - 1) | 8.98 | 5.13 | decay rate x1.75 | 1.95 (at its guitar's neck scaling: 0.00, 0.15, 0.44, 0.83, 0.38, 0.17) - pass |
| B3 (0.013"), the same, the solid saddle mounted again (Fig. 7.77, right): 300 - 600 Hz (partials 2 - 2) | 6.20 | 7.16 | decay rate x0.87 | 0.39 (at its guitar's neck scaling: 0.49, 0.48, 0.48, 0.32, 0.19, 0.17) - pass |
| B3 (0.013"), the same, the solid saddle mounted again (Fig. 7.77, right): 600 - 1200 Hz (partials 3 - 4) | 5.51 | 5.94 | decay rate x0.93 | 0.20 (at its guitar's neck scaling: 0.20, 0.20, 0.20, 0.20, 0.20, 0.20) - pass |
| B3 (0.013"), the same, the solid saddle mounted again (Fig. 7.77, right): 1200 - 2400 Hz (partials 5 - 9) | 3.40 | 4.28 | decay rate x0.80 | 0.62 (at its guitar's neck scaling: 0.62, 0.62, 0.62, 0.62, 0.62, 0.62) - pass |
| B3 (0.013"), the same, the solid saddle mounted again (Fig. 7.77, right): 2400 - 4800 Hz (partials 10 - 19) | 2.04 | 2.86 | decay rate x0.71 | 0.92 (at its guitar's neck scaling: 0.92, 0.92, 0.92, 0.92, 0.92, 0.92) - pass |
| B3 (0.013"), the same, the solid saddle mounted again (Fig. 7.77, right): 4800 - 8000 Hz (partials 20 - 31) | 1.23 | 1.98 | decay rate x0.62 | 1.28 (at its guitar's neck scaling: 1.28, 1.28, 1.28, 1.28, 1.28, 1.28) - fail |
| B3, a Stratocaster, no capo (Fig. 7.82, left, solid): 150 - 300 Hz (partials 1 - 1) | 6.60 | 5.13 | decay rate x1.29 | 0.88 (at its guitar's neck scaling: 0.83, 0.71) - pass |
| B3, a Stratocaster, no capo (Fig. 7.82, left, solid): 300 - 600 Hz (partials 2 - 2) | 5.58 | 7.16 | decay rate x0.78 | 0.67 (at its guitar's neck scaling: 0.78, 0.77) - pass |
| B3, a Stratocaster, no capo (Fig. 7.82, left, solid): 600 - 1200 Hz (partials 3 - 4) | 5.63 | 5.94 | decay rate x0.95 | 0.14 (at its guitar's neck scaling: 0.15, 0.15) - pass |
| B3, a Stratocaster, no capo (Fig. 7.82, left, solid): 1200 - 2400 Hz (partials 5 - 9) | 4.19 | 4.28 | decay rate x0.98 | 0.06 (at its guitar's neck scaling: 0.06, 0.06) - pass |
| B3, a Stratocaster, no capo (Fig. 7.82, left, solid): 2400 - 4800 Hz (partials 10 - 19) | 2.45 | 2.86 | decay rate x0.86 | 0.42 (at its guitar's neck scaling: 0.42, 0.42) - pass |
| B3, a Stratocaster, no capo (Fig. 7.82, left, solid): 4800 - 8000 Hz (partials 20 - 31) | 1.41 | 1.98 | decay rate x0.71 | 0.92 (at its guitar's neck scaling: 0.92, 0.92) - pass |
| G3, a Stratocaster, no capo (Fig. 7.82, right, solid): 150 - 300 Hz (partials 1 - 1) | 13.00 | 7.77e-1 | decay rate x16.73 | 9.79 (at its guitar's neck scaling: 0.49, 0.75) - pass |
| G3, a Stratocaster, no capo (Fig. 7.82, right, solid): 300 - 600 Hz (partials 2 - 3) | 9.59 | 9.54 | decay rate x1.01 | 0.02 (at its guitar's neck scaling: 0.15, 0.09) - pass |
| G3, a Stratocaster, no capo (Fig. 7.82, right, solid): 600 - 1200 Hz (partials 4 - 6) | 6.41 | 7.04 | decay rate x0.91 | 0.25 (at its guitar's neck scaling: 0.25, 0.25) - pass |
| G3, a Stratocaster, no capo (Fig. 7.82, right, solid): 1200 - 2400 Hz (partials 7 - 12) | 4.67 | 5.03 | decay rate x0.93 | 0.20 (at its guitar's neck scaling: 0.20, 0.20) - pass |
| G3, a Stratocaster, no capo (Fig. 7.82, right, solid): 2400 - 4800 Hz (partials 13 - 23) | 2.75 | 3.37 | decay rate x0.82 | 0.54 (at its guitar's neck scaling: 0.54, 0.54) - pass |
| G3, a Stratocaster, no capo (Fig. 7.82, right, solid): 4800 - 8000 Hz (partials 24 - 37) | 1.64 | 2.17 | decay rate x0.76 | 0.75 (at its guitar's neck scaling: 0.75, 0.75) - pass |

### zollner-wire (input check) - 6 pass, 0 fail, 0 undecided, of 6 (6 within the threshold at the centre); median 0.26, worst 0.33
Zollner, Physics of the Electric Guitar (2010, tr. Eichhorst, Mallory & Zwicker), 7.7.2 Fig. 7.64 left (p. 7-68) - the same measurement as Fig. 7.63 right (p. 7-67)

| case | measured | model | error | thresholds |
|---|---|---|---|---|
| 150 - 300 Hz (1 partials) | 32.48 | 32.49 | decay rate x1.00 | 0.00 - pass |
| 300 - 600 Hz (2 partials) | 20.91 | 20.52 | decay rate x1.02 | 0.06 - pass |
| 600 - 1200 Hz (4 partials) | 13.95 | 12.90 | decay rate x1.08 | 0.27 - pass |
| 1200 - 2400 Hz (7 partials) | 8.41 | 7.80 | decay rate x1.08 | 0.26 - pass |
| 2400 - 4800 Hz (13 partials) | 3.40 | 3.84 | decay rate x0.88 | 0.33 - pass |
| 4800 - 8000 Hz (13 partials) | 1.51 | 1.48 | decay rate x1.02 | 0.05 - pass |

## Regime (b) - its benchmarks

### issanchou2017-glide - 10 pass, 0 fail, 0 undecided, of 10 (10 within the threshold at the centre); median 0.00, worst 0.02
Issanchou, Bilbao, Le Carrou, Touze & Doare, "A modal-based approach to the nonlinear vibration of strings against a unilateral obstacle", JSV 393 (2017) 229-251 - its case without the obstacle (Fig. 12), and Issanchou's thesis's companion sound of it (the measured displacement) - tests axialStiffness

| case | measured | model | error | thresholds |
|---|---|---|---|---|
| 10 ms (cents re the fundamental at 0.6 - 0.9 s) | 5.10 | 4.90 | -0.20 cents | 0.00 - pass |
| 20 ms (cents re the fundamental at 0.6 - 0.9 s) | 4.83 | 4.71 | -0.12 cents | 0.00 - pass |
| 50 ms (cents re the fundamental at 0.6 - 0.9 s) | 4.14 | 4.12 | -0.02 cents | 0.00 - pass |
| 100 ms (cents re the fundamental at 0.6 - 0.9 s) | 3.30 | 3.31 | 0.01 cents | 0.00 - pass |
| 200 ms (cents re the fundamental at 0.6 - 0.9 s) | 2.07 | 1.98 | -0.09 cents | 0.00 - pass |
| 400 ms (cents re the fundamental at 0.6 - 0.9 s) | 6.48e-1 | 7.26e-1 | 0.08 cents | 0.00 - pass |
| 1000 ms (cents re the fundamental at 0.6 - 0.9 s) | -2.90e-1 | -2.29e-1 | 0.06 cents | 0.00 - pass |
| 1500 ms (cents re the fundamental at 0.6 - 0.9 s) | -1.11 | -4.14e-1 | 0.69 cents | 0.02 - pass |
| 2000 ms (cents re the fundamental at 0.6 - 0.9 s) | -1.31 | -4.98e-1 | 0.81 cents | 0.02 - pass |
| 2500 ms (cents re the fundamental at 0.6 - 0.9 s) | -6.83e-1 | -5.47e-1 | 0.14 cents | 0.00 - pass |

(not run - their experimental parts' flags: brauchler2020-plectrum --plectrum, issanchou2018-frets --frets, zollner-dynamics --frets)

- PASS the benchmarks run in the reverse order give identical results

## Importance - each part switched off: how far the output moves (thresholds; the largest over frets 0, 5, 12 - each column a regime's: a, b)

| | E4 a | E4 b | B3 a | B3 b | G3 a | G3 b | D3 a | D3 b | A2 a | A2 b | E2 a | E2 b | largest |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| air | 4.6 D | 4.5 D | 3.8 DL | 3.3 D | 3.3 DL | 5.3 DL | 2.1 DL | 3.0 DL | 1.4 D | 1.4 DL | 1.1 DL | 2.3 DL | 5.3 decayLate (G3 fret 12 b) |
| plainLoss | 1.7 S | 1.7 S | 1.6 S | 1.6 S | 2.3 S | 2.3 S | 0 | 0 | 0 | 0 | 0 | 0 | 2.3 spectrum (G3 fret 0 b) |
| woundLoss | 0 | 0 | 0 | 0 | 0 | 0 | 10.8 S | 10.8 S | 26.4 S | 26.4 S | 42.4 S | 39.4 S | 42.4 spectrum (E2 fret 0 a) |
| tensionModulation | 0.2 S | 1.8 S | 0.2 S | 1.9 S | 0.3 S | 1.6 S | 0.1 S | 1.2 S | 0.2 S | 1.8 S | 0.4 S | 2.1 DL | 2.1 decayLate (E2 fret 0 b) |
| bridge | 0.3 DL | 0.3 DL | 0.4 DL | 0.4 DL | 0.7 DL | 1.0 DL | 0.9 D | 0.8 D | 0.9 D | 0.9 DL | 1.1 D | 2.0 DL | 2.0 decayLate (E2 fret 0 b) |
| neck | 0.7 S | 0.6 S | 1.9 S | 1.8 S | 6.4 S | 6.3 S | 7.1 S | 7.2 S | 1.2 S | 2.6 S | 4.6 S | 3.9 S | 7.2 spectrum (D3 fret 5 b) |
| hand | 0.4 S | 0.4 S | 0.1 S | 0.3 S | 2.8 S | 2.7 S | 3.3 S | 3.2 S | 0.6 S | 0.5 S | 1.8 S | 1.1 DL | 3.3 spectrum (D3 fret 5 a) |
| pickupNonlinearity | 0.6 O | 2.0 O | 0.6 S | 1.8 S | 0.5 S | 1.6 S | 0.7 O | 3.4 O | 0.4 S | 2.0 S | 0.5 S | 2.1 S | 3.4 onset (D3 fret 0 b) |
| pickupSensitivity | 17.6 L | 17.6 L | 13.3 L | 13.3 L | 8.8 L | 8.8 L | 8.5 L | 8.5 L | 5.1 L | 5.1 L | 2.1 L | 2.1 L | 17.6 level (E4 fret 0 a) |
| pickupInPlane | 1.7 L | 1.7 L | 1.7 L | 1.7 L | 5.8 S | 5.3 S | 8.6 S | 8.4 S | 1.7 L | 1.7 L | 3.2 S | 2.5 S | 8.6 spectrum (D3 fret 5 a) |
| circuit | 2.7 S | 2.7 S | 1.9 S | 1.9 S | 2.6 S | 2.6 S | 2.5 S | 2.5 S | 2.6 S | 2.6 S | 1.9 S | 1.9 S | 2.7 spectrum (E4 fret 5 b) |

(each cell: the largest attribute's thresholds, and which - P pitch, G glide, B inharmonicity, D decay, DL decayLate, L level, S spectrum, O onset)

## Uncertainty - each constant at its range's ends: how far the output moves, and each benchmark that tests it

The properties of the materials and the parts (an audible range needs a stated measurement):

| | E4 a | E4 b | B3 a | B3 b | G3 a | G3 b | D3 a | D3 b | A2 a | A2 b | E2 a | E2 b | largest |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| unitWeight | 0.2 L | 0.2 L | 0.2 L | 0.2 L | 0.2 L | 0.2 S | 0.2 L | 0.2 L | 0.6 B | 0.6 B | 2.7 B | 2.7 B | 2.7 inharmonicity (E2 fret 0 a) |
| steelModulus | 0 | 0 | 0 | 0 | 0 | 0 | 0.7 B | 0.7 B | 2.9 B | 2.9 B | 13.3 B | 13.2 B | 13.3 inharmonicity (E2 fret 0 a) |
| woundCoreRatio | 0 | 0 | 0 | 0 | 0 | 0 | 0.9 B | 0.8 B | 3.5 B | 3.5 B | 15.7 B | 15.6 B | 15.7 inharmonicity (E2 fret 0 a) |
| plainModulus | 0 | 0.1 S | 0 | 0.1 S | 0.2 B | 0.2 B | 0 | 0 | 0 | 0 | 0 | 0 | 0.2 inharmonicity (G3 fret 12 a) |
| axialStiffness | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.2 DL | 0.2 decayLate (E2 fret 0 b) |
| airViscosity | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.0 spectrum (E4 fret 0 a) |
| airDensity | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.1 spectrum (E4 fret 0 a) |
| plainLossAngle | 0 | 0 | 0 | 0 | 0.4 S | 0.4 S | 0 | 0 | 0 | 0 | 0 | 0 | 0.4 spectrum (G3 fret 0 a) |
| plainDislocationQ | 4.5 S | 4.5 S | 3.7 S | 3.7 S | 2.9 S | 3.0 S | 0 | 0 | 0 | 0 | 0 | 0 | 4.5 spectrum (E4 fret 0 a) |
| woundLossAngle | 0 | 0 | 0 | 0 | 0 | 0 | 4.3 S | 4.2 S | 11.7 S | 11.7 S | 32.3 S | 31.6 S | 32.3 spectrum (E2 fret 0 a) |
| woundQ | 0 | 0 | 0 | 0 | 0 | 0 | 8.1 S | 8.0 S | 6.3 S | 6.3 S | 4.5 S | 4.6 S | 8.1 spectrum (D3 fret 0 a) |
| bridgeStiffness | 0 | 0 | 0 | 0 | 0 | 0.1 S | 0 | 0 | 0 | 0 | 0 | 0 | 0.1 spectrum (G3 fret 12 b) |
| bridgeConductance | 1.2 DL | 1.2 DL | 1.4 DL | 1.4 DL | 2.0 DL | 2.4 DL | 2.4 DL | 2.2 D | 2.4 DL | 2.3 DL | 2.6 D | 3.2 DL | 3.2 decayLate (E2 fret 0 b) |
| nutPeakHandFret | 0 | 0 | 0.3 S | 0.2 S | 0.1 S | 0 | 0.1 S | 0.1 S | 0 | 0.1 S | 0.5 S | 0.4 S | 0.5 spectrum (E2 fret 0 a) |
| pickupTransfer | 1.9 L | 1.9 L | 1.9 L | 1.9 L | 1.9 L | 1.9 L | 1.9 L | 1.9 L | 1.9 L | 1.9 L | 1.9 L | 1.9 L | 1.9 level (G3 fret 12 a) |
| pickupFluxLaw.Delta | 0 | 0.3 O | 0 | 0.2 S | 0 | 0.2 S | 0.1 O | 0.4 O | 0.1 L | 0.3 S | 0.1 L | 0.3 S | 0.4 onset (D3 fret 0 b) |
| windingEfficiency | 0 | 0 | 0 | 0 | 0 | 0 | 1.8 L | 1.8 L | 2.5 L | 2.5 L | 3.0 L | 3.0 L | 3.0 level (E2 fret 0 a) |
| pickupInPlaneRatio | 0.8 L | 0.8 L | 0.8 L | 0.8 L | 1.8 S | 1.7 S | 2.2 S | 2.2 S | 0.8 L | 0.8 L | 1.2 S | 1.0 S | 2.2 spectrum (D3 fret 5 a) |
| pickupR | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.0 onset (G3 fret 0 b) |
| pickupL | 0 | 0 | 0 | 0 | 0.3 O | 0.3 O | 0 | 0 | 0 | 0 | 0 | 0 | 0.3 onset (G3 fret 0 a) |
| pickupRq | 0.1 S | 0.1 S | 0 | 0 | 0.2 O | 0.2 O | 0 | 0 | 0.1 S | 0.1 S | 0 | 0 | 0.2 onset (G3 fret 0 b) |
| pickupC | 0 | 0 | 0 | 0 | 0.1 O | 0.1 O | 0 | 0 | 0 | 0 | 0 | 0 | 0.1 onset (G3 fret 0 a) |

The construction's choices (ours to specify - each a stated value that a real guitar has; exempt):

| | E4 a | E4 b | B3 a | B3 b | G3 a | G3 b | D3 a | D3 b | A2 a | A2 b | E2 a | E2 b | largest |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| length | 0.3 S | 0.2 S | 0.2 S | 0.2 S | 0.2 S | 0.2 S | 0.2 S | 0.2 S | 0.2 S | 0.2 S | 0.8 B | 0.8 B | 0.8 inharmonicity (E2 fret 0 a) |
| neckModes.frequency | 0.5 S | 0.5 S | 5.2 S | 3.8 S | 5.4 S | 6.6 S | 5.4 S | 6.2 S | 10.7 S | 10.0 S | 6.0 S | 6.0 S | 10.7 spectrum (A2 fret 12 a) |
| neckModes.damping | 0.6 S | 0.5 S | 0.4 S | 0.5 S | 0.2 S | 0.3 DL | 0.7 S | 0.5 DL | 1.0 S | 1.2 S | 1.1 S | 1.2 S | 1.2 spectrum (A2 fret 0 b) |
| neckModes.peak | 0.3 S | 0.3 S | 0.9 S | 0.9 S | 2.2 S | 2.2 S | 2.2 S | 2.2 S | 0.7 S | 1.3 S | 1.9 S | 1.7 S | 2.2 spectrum (D3 fret 5 b) |
| neckInPlane.frequencyRatio | 0.1 S | 0.2 S | 0.3 S | 1.0 S | 0.6 S | 1.2 S | 0.3 S | 0.5 S | 0.3 S | 0.3 S | 0.5 S | 0.6 S | 1.2 spectrum (G3 fret 12 b) |
| neckInPlane.conductanceRatio | 0 | 0.1 S | 0 | 0.3 S | 0.1 S | 0.3 D | 0.1 S | 0.2 DL | 0.3 S | 0.4 S | 0.3 S | 0.4 DL | 0.4 decayLate (E2 fret 12 b) |
| neckBeamLength | 0.3 S | 0.1 S | 0 | 0.4 S | 0.2 S | 0.4 S | 1.2 S | 1.2 S | 0.3 S | 0.4 S | 0.5 S | 0.6 S | 1.2 spectrum (D3 fret 5 b) |
| pickupPosition | 0.3 S | 0.2 S | 0.6 S | 0.6 S | 1.1 S | 1.1 S | 1.3 S | 1.3 S | 2.7 S | 2.7 S | 2.5 O | 2.5 O | 2.7 spectrum (A2 fret 0 a) |
| pickupPositionMiddle | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.0  () |
| pickupPositionNeck | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.0  () |
| pickupHeight | 0 | 0 | 0.2 L | 0.2 L | 0.5 L | 0.5 L | 0.7 L | 0.7 L | 0.9 L | 0.9 L | 1.1 L | 1.1 L | 1.1 level (E2 fret 12 b) |
| volumePot | 0.3 S | 0.3 S | 0.2 S | 0.2 O | 0.5 O | 0.5 O | 0.3 S | 0.3 S | 0.3 S | 0.3 S | 0.2 S | 0.2 S | 0.5 onset (G3 fret 0 b) |
| cable | 0.2 S | 0.2 S | 0.2 S | 0.2 S | 0.3 O | 0.3 O | 0.2 S | 0.2 S | 0.2 S | 0.2 S | 0.2 S | 0.2 S | 0.3 onset (G3 fret 0 a) |

The player's gesture (a performance's, not the guitar's - its range is what players do, not an uncertainty to measure away):

| | E4 a | E4 b | B3 a | B3 b | G3 a | G3 b | D3 a | D3 b | A2 a | A2 b | E2 a | E2 b | largest |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| handDamping | 0.4 S | 0.4 S | 0.3 S | 0.5 S | 0.2 S | 0.3 S | 0.3 S | 0.3 DL | 1.1 S | 1.4 S | 1.1 S | 1.3 S | 1.4 spectrum (A2 fret 0 b) |
| pluckPosition | 14.2 O | 13.4 O | 14.7 S | 13.0 S | 12.9 S | 12.7 S | 15.4 S | 13.9 S | 13.6 S | 13.1 S | 14.4 S | 14.3 S | 15.4 spectrum (D3 fret 0 a) |
| pluckForce | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.0  () |
| releaseTime | 15.3 O | 16.5 O | 21.0 S | 18.5 S | 23.6 S | 22.7 S | 17.2 S | 17.1 S | 16.2 O | 16.0 O | 17.7 O | 17.6 S | 23.6 spectrum (G3 fret 5 a) |
| releaseAngle | 7.4 L | 7.6 L | 7.4 L | 7.6 L | 7.4 L | 7.6 L | 7.4 L | 7.6 L | 7.4 L | 7.7 L | 7.4 L | 7.6 L | 7.7 level (A2 fret 0 b) |

Benchmarks that test an uncertain constant - their worst error at its ends (thresholds):

- plainModulus: issanchou2017-stiffness 0.09 (low) / 0.05 (high), centre 0.07
- axialStiffness: issanchou2017-glide 0.02 (low) / 0.02 (high), centre 0.02
- plainLossAngle: brauchler2020-release 0.28 (low) / 0.28 (high), centre 0.28
- plainDislocationQ: brauchler2020-release 0.29 (low) / 0.27 (high), centre 0.28
- pickupFluxLaw.Delta: zollner-fluxlaw 1.76 (low) / 2.00 (high), centre 1.34
- pickupR: zollner-circuit 0.32 (low) / 0.30 (high), centre 0.31
- pickupL: zollner-circuit 0.43 (low) / 0.17 (high), centre 0.31
- pickupRq: zollner-circuit 0.17 (low) / 0.41 (high), centre 0.31
- pickupC: zollner-circuit 0.30 (low) / 0.31 (high), centre 0.31
- releaseTime: brauchler2020-release 18.56 (low) / 10.85 (high), centre 0.28

## The contact limits - the largest pluck that reaches no fret (N; limits.mjs - a stronger one is refused)

| string | open | fret 5 | fret 12 | lowest (its fret) |
|---|---|---|---|---|
| E4 | 1.86 | 1.61 | 1.41 | 1.35 (20) |
| B3 | 1.78 | 1.47 | 1.10 | 1.07 (13) |
| G3 | 1.94 | 1.09 | 1.07 | 0.96 (16) |
| D3 | 2.08 | 1.26 | 1.12 | 1.00 (16) |
| A2 | 2.21 | 1.28 | 0.94 | 0.94 (12) |
| E2 | 1.94 | 1.00 | 0.88 | 0.73 (8) |

## Regime (a), the plain strings (E4, B3, G3)

Item 1 - the part-level benchmarks:

- NO DECIDED CASE fleischer2006-squier: the coupling's cases: 0 pass, 0 fail, 10 undecided, of 10; (not the plain strings': its own string's loss, 5 pass, 3 fail, 4 undecided, of 12); worst at the centre 2.26
- PASS issanchou2017-stiffness: 1 pass, 0 fail, 0 undecided, of 1; worst at the centre 0.07
- PASS pate2014-coupled: 2 pass, 0 fail, 4 undecided, of 6; worst at the centre 1.15
- PASS zollner-circuit: 7 pass, 0 fail, 0 undecided, of 7; worst at the centre 0.31

The neck's coupling (the joints' admittance, Paté's eq. 20) has no decided part-level test: every case where the coupling dominates the string's loss - Fleischer's, and Paté's with the capo or the hand - is undecided over its paper's unstated quantities, and Paté's two decided passes are the cases where the coupling is a small share of the loss (23% and 10% - his measured isolated Q dominates). Exact case 9 checks the formula against the coupled string's exact modes; the assembled Strats' decays (zollner-strat-decays) are its only measured check.

Item 2 - the assembled guitars' tests (judges only - another build's guitar, within the spread between builds: one neck scaling for each measured guitar):

- FAIL zollner-strat-decays: 31 pass, 3 fail, 0 undecided, of 34; worst at the centre 9.79 - failing: E4 1.03, B3 1.01, B3 1.28

Not counted - the formula's shape only (each run with its own fitted values), and input checks (the measurement an input came from):

- PASS brauchler2020-release: 1 pass, 0 fail, 0 undecided, of 1; worst at the centre 0.28 (input check)
- FAIL issanchou2017: 19 pass, 1 fail, 0 undecided, of 20; worst at the centre 1.12 - failing: fret 0 partial 2 z 1.12 (form: its own fitted values - the formula's shape only)
- PASS pate2014-isolated: 15 pass, 0 fail, 0 undecided, of 15; worst at the centre 0.18 (form: its own fitted values - the formula's shape only)
- FAIL zollner-fluxlaw: 6 pass, 2 fail, 0 undecided, of 8; worst at the centre 1.34 - failing: 0.40 mm at 0.5 mm 1.28, 0.40 mm at 5.0 mm 1.34 (input check)
- PASS zollner-wire: 6 pass, 0 fail, 0 undecided, of 6; worst at the centre 0.33 (input check)

The plain strings' own loss (plainLoss) has no independent part-level test: its input is Zollner's wire (an input check), the IJLRA frame's strings test only its formula's shape, and its only check is the assembled Strats' decays (zollner-strat-decays). An isolated measurement of a plain guitar string's loss would close it (rig/README.md section 9, row 5).

Item 8 - rule 10 across the main model's regimes (each part off: its largest movement on any string, in thresholds):

| part | (a) | (b) | the plain strings in (a) | |
|---|---|---|---|---|
| air | 4.6 | 5.3 | 4.6 | stays on - audible in (a) and (b) |
| plainLoss | 2.3 | 2.3 | 2.3 | stays on - audible in (a) and (b) |
| woundLoss | 42.4 | 39.4 | 0.0 | stays on - audible in (a) and (b) |
| tensionModulation | 0.4 | 2.1 | 0.3 | stays on - audible in (b) |
| bridge | 1.1 | 2.0 | 0.7 | stays on - audible in (a) and (b) |
| neck | 7.1 | 7.2 | 6.4 | stays on - audible in (a) and (b) |
| hand | 3.3 | 3.2 | 2.8 | stays on - audible in (a) and (b) |
| pickupNonlinearity | 0.7 | 3.4 | 0.6 | stays on - audible in (b) |
| pickupSensitivity | 17.6 | 17.6 | 17.6 | stays on - audible in (a) and (b) |
| pickupInPlane | 8.6 | 8.4 | 5.8 | stays on - audible in (a) and (b) |
| circuit | 2.7 | 2.7 | 2.7 | stays on - audible in (a) and (b) |

Item 3 - the properties of the materials and the parts whose range is audible on these notes, and the measurement that would settle each:

- stated plainDislocationQ 4.5 - rig/README.md section 9, row 5 - a plain guitar string's partials on rigid supports
- stated bridgeConductance 2.0 - rig/README.md section 9, row 6 - the hardtail bridge's admittance at each saddle, to 8 kHz
- stated pickupTransfer 1.9 - rig/README.md section 9, row 3 - the pickup's output against the string's measured velocity
- stated pickupInPlaneRatio 1.9 - rig/README.md section 9, row 3 - the pickup's output for motion along its face against motion toward it

The construction's choices whose range is audible on these notes (exempt - each a stated value of a real guitar's): neckModes.frequency 5.4, neckModes.peak 2.2, pickupPosition 1.2, pickupHeight 1.1

Importance on these notes (thresholds): pickupSensitivity 17.6, neck 6.4, pickupInPlane 5.8, air 4.6, hand 2.8, circuit 2.7, plainLoss 2.3, bridge 0.7, pickupNonlinearity 0.6, tensionModulation 0.3, woundLoss 0.0

## Since the previous run

Previous: 2026-12-05T23-24-14-888Z. Files changed: workbench.mjs, limits.mjs, limits.json
Nothing moved.

(0 notes rendered, 6588 from the cache; 25 s; 0 unused notes pruned from the cache)
