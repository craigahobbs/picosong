# A rigid string bench for wound electric-guitar strings - specification

This is a specification, not a build or purchase record. It describes a bench that measures one string at a time on
rigid supports. For each string it gives the inputs a physical guitar model needs:

- per-partial decay rates σ_n in two polarizations,
- partial frequencies f_n and the inharmonicity B,
- tension T and linear density μ,
- the change of σ_n with amplitude, which tests the hypothesis of friction in the windings.

Strings: the wound strings of a 10-46 nickel-plated-steel set (D'Addario EXL110 or equivalent):

- D3 .026"
- A2 .036"
- E2 .046"

The plain G3 .017" and B3 .013" are the control and cross-check strings. The scale length is L = 0.648 m.

The numbers below come from a script (`calc.mjs`, its output `calc.out` - `node calc.mjs > calc.out`). Each value is marked:

- **[Q]** quoted from a source.
- **[C]** computed here.
- **[E]** an estimate or assumption that the bench itself must check.

Prices are approximate (2025-2026, USD). **est.** means my estimate. A link means I saw the price on that page.

---------------------------------------------------------------------------------------------------

## 0. Summary

- **Frame.**
  - A 24 × 48 × 6 in black-granite surface plate (about 300 kg), bedded on a dry-sand layer in a steel tray, on
    isolators below 10 Hz.
  - The string runs along the plate's long centerline.
  - Each termination sits on the plate's Airy/Bessel line (0.22 × length from each end). That line is also the nodal
    line of the plate's first bending mode.
- **Terminations.**
  - Each is a hardened-steel V-groove clamp. The string leaves the clamp at a ground exit edge, and that edge ends the
    vibrating length.
  - The anchor end holds the ball end. The tension end passes through its open clamp to a fine-screw carriage that
    pulls through an in-line load cell.
  - The tension-end clamp is closed after tensioning.
- **Excitation.** A fine copper-wire loop pulled until it breaks (or burned through, in the better build), 79 mm or
  94 mm from one termination. It is pulled normal to the plate, parallel to it, or at 45°.
- **Sensing.**
  - Two optical shadow sensors, one per polarization, each 11 mm from a termination. Opto-switches in the minimal
    build; laser + bi-cell photodiodes in the better build.
  - Each sensor is calibrated statically on a micrometer stage.
  - No magnetic pickup.
- **Recording.** 24-bit, at least 48 kHz, 90 s per pluck. Tension, temperature, pressure and humidity are logged
  alongside.
- **Analysis.**
  - Per partial: heterodyne, then a two-component multichannel ESPRIT fit giving f, σ and polarization for both
    polarization eigenmodes.
  - B from a fit of f_n / n.
  - δ and Q from a weighted fit of Valette's form, after subtracting Valette's air terms.
  - Amplitude dependence from local decay slopes against each partial's own amplitude, compared across starting
    amplitudes and against the plain-string control.
- **Cost.** Minimal build about **$5,700**; better build about **$24,000**, or about **$27,000** with the optional
  vacuum lid. Both include about 10% contingency (§4).
- **Expected accuracy.**
  - σ_n: ±2-3% (k = 2) for partials up to about 2 kHz; ±4-6% near 5 kHz.
  - B: ±0.3% (k = 2).
  - T: ±0.3% from frequency and μ; the load cell checks it within ±1%.
  - μ: ±0.1%.
  - These beat the hearing-based targets: decay within −25%/+45% (aim ±5%), and B within about 1%.
  - A change of loss with amplitude is detected when it exceeds about 2-3% of σ_n for partials above about 500 Hz. For
    the lowest partials in air, the floor is about 5-10% of σ_1 at 2 mm, set by the non-linear air drag; in vacuum it
    is about 1-2% (§7).

---------------------------------------------------------------------------------------------------

## 1. The strings and what is expected of them

### 1.1 Parameters

Tensions are D'Addario's published EXL110 values at 25.5 in (0.648 m) **[Q, from memory of D'Addario's chart - verify
with [String Tension Pro](https://www.daddario.com/string-tension-pro/)]**. μ follows from them **[C]**. The core
diameters are estimates **[E]**: the bench measures them on an unwound sample (§5.1).

| string | f1 (Hz) | T (N) | μ (kg/m) | outer d | core d [E] | EI core (N m²) [C] | B core-only [C] | ℓ = √(EI/T) | EA_core/T |
|---|---|---|---|---|---|---|---|---|---|
| E2 .046w | 82.41 | 77.8 | 6.82e-3 | 1.17 mm | 0.457 mm | 4.3e-4 | 1.3e-4 | 2.4 mm | 422 |
| A2 .036w | 110.0 | 86.7 | 4.27e-3 | 0.91 mm | 0.406 mm | 2.7e-4 | 7.3e-5 | 1.8 mm | 299 |
| D3 .026w | 146.8 | 81.8 | 2.26e-3 | 0.66 mm | 0.330 mm | 1.2e-4 | 3.4e-5 | 1.2 mm | 209 |
| G3 .017 plain | 196.0 | 73.8 | 1.14e-3 | 0.43 mm | - | 3.4e-4 | 1.1e-4 | 2.2 mm | 397 |
| B3 .013 plain | 246.9 | 68.5 | 6.7e-4 | 0.33 mm | - | 1.2e-4 | 4.0e-5 | 1.3 mm | 250 |

Notes:

- Partials up to 5 kHz: n ≤ 40 for E2 and A2, 34 for D3, 25 for G3, 20 for B3.
- The core-only B is a lower bound. The winding may add bending stiffness, and the expected 1e-4 to 2e-4 for the wound
  strings suggests it does. Measuring that addition is one of the bench's purposes.
- The plain G3's μ (1.14e-3) agrees with Paté's measured 1.143e-3 **[Q, notes §2]**.
- EA_core/T is the geometric non-linearity's strength. The plain G3 (397) matches the E2 (422), and the plain B3 (250)
  sits between the D3 (209) and the A2 (299). The plain strings are therefore matched controls for tension modulation
  (§7).

### 1.2 Expected decay rates - the smallest σ sets the support requirement

Valette's form, as in Issanchou 2017 **[Q, notes §4]**:

    σ_n = σ_air(f_n) + π f_n [ 4π² μ EI δ f_n² / T² + 1/Q ]
    σ_air = R / (2μ),    R = 2π η_air + 2π d √(π η_air ρ_air f)

The figures below use δ = 4.5e-3 and 1/Q = 2.03e-4, Issanchou's fitted values for a plain steel G3 **[Q]**. They also
use η = 1.8e-5 and ρ = 1.2. For the wound strings, 1/Q ranges from 2e-4 (as for plain steel) to 1e-3 (more friction)
**[E]**. Values **[C]**, in 1/s:

| string | n = 1 | n = 2 | n = 5 | n = 10 | n = 20 | n = 40 |
|---|---|---|---|---|---|---|
| E2, 1/Q = 2e-4 | **0.10** (air 0.049) | 0.17 | 0.38 | 0.81 | 2.6 | 15 |
| E2, 1/Q = 1e-3 | 0.31 | 0.58 | 1.4 | 2.9 | 6.8 | 25 |
| A2, 1/Q = 2e-4 | 0.14 (air 0.071) | 0.24 | 0.50 | 1.0 | 2.6 | 12 |
| D3, 1/Q = 2e-4 | 0.21 (air 0.12) | 0.34 | 0.70 | 1.3 | 2.9 | - |
| G3 plain | 0.31 (air 0.19) | 0.49 | 1.0 | 2.0 | 5.8 (n = 20) | - |

**A difference from the brief.** The brief estimated σ_1 at 0.5-1 /s for a wound fundamental, with air damping of
0.3-0.6 /s.

- Valette's air terms give only 0.05-0.12 /s for the wound fundamentals.
- Issanchou's own model reproduces their isolated G3 (Q ≈ 2000 at 196 Hz, σ ≈ 0.31 /s) **[C from Q]**.
- So an isolated E2 may ring with σ_1 ≈ 0.1-0.3 /s (T60 ≈ 23-69 s).
- The higher figures probably include a guitar's support losses.

The bench is therefore designed for **σ_min = 0.1 /s**, five to ten times stricter than the brief. Each record must be
long enough for it: 90 s is 9 time constants of the energy envelope at σ = 0.1.

### 1.3 Hearing-based accuracy targets

These come from `../thresholds.json`:

- **Decay time.** An inaudible range of about 0.70-0.79 to 1.43-1.50 × τ (AES109). Aim for ±5%.
- **B, ICMC99 thresholds.** 1.3e-6 at 82 Hz, about 3.3e-6 at 220 Hz, about 1e-5 at 147 Hz (interpolated).
- **B, stricter ARLO01 fit.** 2.6e-7 at 82 Hz, 5.5e-7 at 110 Hz, about 1.3e-6 at 147 Hz.
- **Relative to the strings' B.** For the E2, ±1% of B ≈ 1.3e-6, which meets ICMC99. ARLO01 asks for about ±0.2%.

---------------------------------------------------------------------------------------------------

## 2. The support requirement, computed

### 2.1 The requirement as a curve, not a number

Paté's Eq. (20) **[Q, notes §1]** is `1/Q_n = 1/Q_0,n + T·Re Y/(π L f_n)`. Since σ = π f/Q:

    σ_support = T · G / L        (G = Re Y summed over the two terminations, in s/kg)

This loss **does not depend on the partial** (for a frequency-independent G). The requirement is that it stays below
2% of the string's own σ at each partial's frequency:

    G_total(f) ≤ 0.02 · L · σ_string(f) / T

Values **[C]**, in s/kg, for the two terminations together:

| f | E2 (1/Q = 2e-4, worst case) | D3 | G3 plain |
|---|---|---|---|
| fundamental | **1.7e-5** (82 Hz) | 3.3e-5 (147 Hz) | 5.4e-5 (196 Hz) |
| ~400 Hz | 6.3e-5 | ~8e-5 | 8.6e-5 |
| ~800 Hz | 1.4e-4 | 1.1e-4 (735 Hz) | 1.8e-4 (1 kHz) |
| ~1.7 kHz | 4.3e-4 | 2.1e-4 (1.5 kHz) | 3.6e-4 (2 kHz) |
| ~3.6-5 kHz | 2.6e-3 | 4.5e-4 (3 kHz) | 1.0e-3 (4 kHz) |

Per termination, half of these. **The binding case is the lowest partials of the E2: G ≲ 8e-6 s/kg per termination at
80-170 Hz, rising to about 7e-5 at 800 Hz.**

For scale:

- An electric guitar's bridge conductance peaks at 1.8e-3 s/kg and its neck at 0.1 s/kg **[Q, Paté]**.
- The bench needs about 200 times less than a guitar's bridge, but only at low frequency, where a large mass on soft
  isolators gives it easily.

### 2.2 What frame achieves it

Three regimes, **[C]**:

1. **Below the frame's first bending mode, the frame moves as a rigid body on its isolators.**
   - The conductance is the damped isolator mode seen far above its frequency:
     `Re Y ≈ 2ζ_iso ω_iso / (m_eff ω²)`, with m_eff ≈ M/4 at a termination, to allow for rocking.
   - For M = 300 kg, f_iso = 10 Hz, ζ_iso = 0.1: **6e-7 s/kg at 82 Hz**, 2e-7 at 147 Hz. That is a margin of 15-50.
   - Requirement: **M ≥ 25 kg** suffices in this regime; heavier is for the next one. Isolator frequency ≤ 10-15 Hz,
     and no rigid-body mode near a string partial.
2. **Above the first bending mode, the frame's modes add conductance peaks.**
   - At a mode, Re Y peaks at `1/(2 ζ ω m_k)`, with modal mass m_k ≈ M/4 at an antinode.
   - Estimates for a 24 × 48 × 6 in granite plate (305 kg, first bending mode about 500 Hz):
     - bare granite (ζ ≈ 0.003): peak 7e-4 s/kg, 10 × over the requirement at 500 Hz;
     - sand-bedded (ζ ≈ 0.03 [E]): 7e-5 s/kg, at the limit.
   - So: (a) damp the plate by bedding it on sand; (b) put each termination on the first bending mode's nodal line,
     0.224 × plate length from each end. On a 1.219 m plate the nodal lines are 0.673 m apart, so the terminations at
     0.648 m sit within 13 mm of them. This removes most of the first mode's coupling. (c) Run the string along the
     centerline, the nodal line of the first twisting mode.
   - Check partial by partial (§2.3). A partial that coincides with a frame mode is detected and moved, by retuning
     ±25 cents or moving one termination a few mm.
   - Above 1 kHz the requirement rises as fast as σ_n, and the modes are damped. Their average conductance approaches
     that of an infinite plate: `1/(8√(Dρh))` = **1.4e-6 s/kg** for 152 mm granite, 3.2e-6 for 102 mm granite
     **[C]**.
3. **Locally, the mounting must not be a thin plate.**
   - An 11 mm I-beam flange has an infinite-plate conductance of 8.6e-5 s/kg; 25 mm of steel 1.7e-5; 50 mm of steel
     4.2e-6 **[C]**.
   - So each termination sits on at least 50 mm of steel, or directly on the granite.
   - The termination block on its bolts must have its first local resonance above 8 kHz. For a 0.5 kg block that means
     a contact stiffness of at least 1.3e9 N/m: four preloaded M8 bolts in steel inserts, faces lapped.

Frames compared **[C/E]**:

| frame | mass | first bending mode | peak Re Y at it, ζ = 0.002-0.003 / 0.03-0.05 | verdict |
|---|---|---|---|---|
| Granite 24×48×6 in on sand, terminations on the nodal lines | 305 kg | ~500 Hz | 7e-4 / 7e-5 (less on the nodal line) | **chosen** - flat, ready for inserts, nodal placement fits L |
| Granite 24×36×6 in | 229 kg | ~880 Hz | 5e-4 / 5e-5 | good, but too short for nodal placement and the tensioner |
| Granite 24×36×4 in | 153 kg | ~590 Hz | 1.2e-3 / 1.2e-4 | cost-down option only |
| Steel W8x31 I-beam, 1.2 m, bedded in sand (Valette/Issanchou style) | 55 kg | 640 Hz (weak axis) | 4.5e-3 / 1.8e-4 | needs 50 mm pads welded over web stiffeners; fabrication-heavy |
| Steel W10x49, 1.2 m, bedded in sand | 87 kg | 1.4 kHz | 1.3e-3 / 5e-5 | a good alternative if a welder is available |

### 2.3 Verifying that the supports are negligible

Run all of these on the plain G3 first, since its loss is known from Paté and Issanchou, then on each wound string.

1. **Two lengths.**
   - Mount the tension-end termination at L1 = 0.648 m and at L2 = 0.432 m, at the same T.
   - Valette's intrinsic σ depends on f, not on L. The support term T·G/L grows by 1.5 times.
   - At equal frequency (interpolate a smooth σ(f) fit), `σ(L2) − σ(L1) = 0.5·σ_support(L1)`.
   - With σ curves known to ±0.5% averaged over partials, this bounds σ_support(L1) to about 1% of σ.
   - It also catches friction in the clamps, which acts as an end loss proportional to 1/L and is not in G.
2. **Mass loading.**
   - Clamp a 5 kg steel block onto each termination in turn, and measure again.
   - A rigid termination doesn't notice. Any partial whose σ shifts by more than its repeatability (about 1-2%)
     marks a support resonance.
3. **Retuning.**
   - Measure at T and at T ± 3% (±25 cents). Partials shift by 1.5%, about 25 Hz at 1.7 kHz, which is more than a
     damped frame mode's bandwidth.
   - The intrinsic σ changes smoothly and predictably (Valette's bending term goes as 1/T²). An outlier at one
     tuning only is a support coincidence.
4. **The two polarizations.**
   - With rigid supports, the y and z polarizations have the same σ_n within repeatability.
   - A difference is a support (or clamp) signature. Paté's mounted string differed 3-4 times between polarizations
     at a dead spot **[Q]**.
5. **The terminations' admittance (better build).**
   - Use a miniature impact hammer and a 0.2 g accelerometer at each exit edge, in y and z, 50 Hz-6 kHz.
   - This finds the frame's modes and their peak conductance, to compare with the curve in §2.1. At resonance,
     Re Y = |Y|, so no phase accuracy is needed.
   - Detectability: a 20 N hit on Y = 1e-5 s/kg gives 0.13 g at 1 kHz, measurable.
   - Minimal build: a tap survey with a MEMS accelerometer finds the mode frequencies, but not their conductance.

---------------------------------------------------------------------------------------------------

## 3. The design

Axes: x runs along the string; z is normal to the plate (the "normal" polarization); y is parallel to the plate (the
"parallel" polarization).

### 3.1 Frame

- **Plate.** A 24 × 48 × 6 in black granite surface plate. Grade B is enough, since flatness isn't the point. It needs
  factory or field-installed threaded steel inserts:
  - two lines of inserts on the centerline for the terminations at L1, and at L2 = 0.432 m;
  - the anchor post;
  - the tensioner rail;
  - the sensor stages.
- **Bedding.**
  - A welded steel tray with 40 mm of kiln-dried sand, with the plate bedded in it. This damps the plate's bending
    modes [E: ζ about 0.02-0.05, to be measured].
  - The tray stands on three elastomer isolators (Sorbothane or rubber, f_iso ≤ 10 Hz under about 400 kg) on a stand
    or a ground-floor slab.
- **Cover.** A draft and dust cover: an acrylic or foam-board box that rests on the tray, not on the plate. It stops
  air currents and slows temperature swings. It has access ports for the excitation wire.

### 3.2 Terminations

- **Block.** Each termination is a hardened (58-62 HRC), ground steel block, about 50 × 40 × 40 mm, with:
  - a 90° V-groove along x;
  - a hardened clamp plate (a V or a ground dowel across the string) held by two M5 screws;
  - an exit face square to x, whose edge is lapped to a radius of about 0.2 mm.
- **Where the vibrating length ends.** At the exit edge.
  - The clamp reaches the exit face, so no free stub is left.
  - If a stub is used (the knife-edge-plus-clamp variant), it must be no longer than 5 mm. Its first mode is then
    above 10 kHz for every string (E2: 10.7 kHz; a 30 mm stub would ring at 1.8 kHz) **[C]**.
- **Boundary condition.** The clamp makes it nearly built-in, which does not bias B:
  - Clamped-clamped stiff-string frequencies, fitted with f_n = n f_1 √(1 + B n²), return B within +0.1% to +0.2% of
    π²EI/(T L²) for all five strings.
  - The clamped ends instead raise all partials by the same factor, (1 + 2√B/π) = 1.004-1.007 **[C]**. That factor
    must be included when tension is computed from frequency (§5.2).
- **Variant to test on the plain string.** A hardened knife-edge with the string clamped 5 mm behind it, as in Paté.
  Measure both with the two-length test, and keep the one with lower end loss. Clamping a wound string can let its
  winding micro-slip at the exit; the two-length test sees this.
- **Ready-made option (minimal build).** Hardened, ground V-blocks with their clamps. The end face of the V-block is
  the exit edge, and a ground dowel pin under the clamp screw presses the string into the V. Bolt them to inserts.
- **Anchor.** A steel post 30 mm beyond termination A holds the ball end.

### 3.3 Tensioning

- **Path.** Beyond termination B, the string runs to a carriage on a short linear rail. The carriage is pulled by a
  fine-thread screw (0.25-0.5 mm/rev with a thrust bearing) through an in-line load cell to a fixed bracket.
- **Coarse and fine.** Coarse take-up uses a guitar tuning machine on the carriage. The fine screw changes T by about
  9 N per revolution on the E2 (EA ≈ 3.3e4 N over about 0.9 m of string), so 1/100 rev ≈ 0.1%.
- **Sequence.**
  1. With clamp B open, tension to the target T on the load cell.
  2. Pluck lightly a few times, and tap near the edges to equalize friction.
  3. Check f1.
  4. Close clamp B.
  5. Check f1 again; it should change by no more than 0.1%.
- **Afterwards.** The vibrating tension is known from f1 and μ (§5.2). The load cell keeps reading the outer segment,
  which shows creep, and checks the frequency-derived tension at the moment of clamping.
- **Load cell.**
  - Range 50 kg (490 N) or 50 lb (222 N). The 50 lb cell is better matched, since the full tension is about 90 N.
  - Calibrate in place against hanging weights (5, 10, 20 kg) on a pulley-free vertical rig.
- **Strain.** The string under tension is 0.24-0.48% longer than at rest **[C]**. μ is therefore measured on the
  segment marked under tension (§5.1), never from the unstretched length.

### 3.4 Excitation

- **Wire-break.**
  - A loop of fine copper magnet wire around the string, pulled slowly by a hook on a micrometer slide until it
    breaks. The string is released as a step, and nothing touches it afterwards (as Issanchou did with 0.05 mm
    copper, about 1.5 mm, at mid-string **[Q]**).
  - After the break, the puller withdraws the loop's remains. A loop left on the string is about 0.1 mg at the pluck
    point.
- **Positions.** x_p = **79 mm and 94 mm** from termination B (0.122 L and 0.145 L).
  - Every partial n ≤ 40 has |sin(nπx_p/L)| ≥ 0.44 at one of the two **[C]**.
  - The obvious 76/112 mm pair fails at n = 17; 79/94 mm was found by search.
  - A third position at 30-40 mm boosts the partials above 3 kHz, if their signal-to-noise ratio (SNR) is short.
- **Direction.**
  - Pull along −z for the z polarization and along y for the y polarization.
  - Pull at 45° to excite both equally. This is the default for the linear measurements: it gives both
    polarizations' σ from one pluck.
- **Amplitude from wire size** **[C, E]**. Estimates use annealed copper (UTS ≈ 220 MPa), a two-strand loop, and a knot
  factor of 0.8. The string's static stiffness at x_p = 79 mm is about 1.1e3 N/m (E2):

  | wire | break force | release displacement at 79 mm (E2) |
  |---|---|---|
  | 0.025 mm (50 AWG) | ~0.17 N | ~0.15 mm |
  | 0.04 mm (46 AWG) | ~0.44 N | ~0.4 mm |
  | 0.05 mm (44 AWG) | ~0.7 N | ~0.6 mm |
  | 0.08 mm (40 AWG) | ~1.8 N | ~1.5 mm |
  | 0.10 mm (38 AWG) | ~2.8 N | ~2.4 mm |
  | 0.127 mm (36 AWG) | ~4.5 N | ~3.8 mm |

  The break force scatters by about ±10-20%. **The amplitude is measured, not assumed** (§7.2).
- **Better build: burn-wire release.**
  - The hook is set to a chosen displacement on a motorized or micrometer slide, read by a dial indicator.
  - An enamelled loop is then fused by a capacitor discharge (about 1-2 A for a few ms through the 44 AWG loop). The
    enamel insulates it from the string.
  - The amplitude is then chosen, not left to the wire's strength.

### 3.5 Sensing - optical, one sensor per polarization

- **Principle.** A shadow sensor. An IR beam crosses the string, and the photocurrent changes with the string's
  position across the beam. It is not sensitive (to first order) to motion along the beam.
- **Precedent.** Le Carrou, Chadefaux, Seydoux & Fabre (JSV 333, 2014) showed that cheap opto-switch sensors, with a
  two-measurement calibration model, beat a high-speed camera for string motion **[Q, abstract]**. This is the Paté /
  Issanchou lab's own method.
- **Placement.**
  - The **y sensor** is 11 mm from termination A, and the **z sensor** 11 mm from termination B.
  - The two have the same mode-shape factor |sin(nπ·11/648)|, so the two channels add directly into a partial's
    energy (§5.5).
  - Their first node is at n ≈ 59, well above 40.
  - The bending boundary layer (ℓ ≤ 2.4 mm) is negligible at 11 mm. It would only change each partial's amplitude
    calibration, not its decay.
- **Range needed.** At x_s = 11 mm, a pluck of A at x_p = 79 mm moves the sensor point by at most A·x_s/x_p = 0.14 A.
  The 0.1-3 mm span becomes 14-420 µm, so **±0.5 mm of calibrated range**. For the largest amplitudes, a second
  mounting at 6 mm halves it.
- **Noise target.** ≤ 1 nm/√Hz above 50 Hz.
  - This comes from a battery or linear-supply constant-current LED and a low-noise transimpedance amplifier.
  - The shot-noise limit for about 100 µA over a 1 mm edge is about 0.06 nm/√Hz **[C]**, so the target is
    realistic but must be verified: record with the string at rest and damped.
  - At 1 nm/√Hz, the partial-by-partial SNR is in §6.1.
- **Minimal build.** Slotted opto-switches with phototransistors (Vishay TCST1103 or similar; its lifecycle is
  inconsistent between distributors - check, or use an equivalent). Each is mounted on its own XYZ micrometer stage,
  with constant-current LED drivers and op-amp transimpedance buffers.
- **Better build.** A laser diode with a slit (or a line generator) on a bi-cell (split) photodiode, with a
  transimpedance amplifier per half. The position signal is the difference over the sum. It is linear over about ±0.6
  times the beam width, and insensitive to source-intensity drift.
- **Calibration** (both builds).
  - With the string tensioned and at rest, traverse each sensor across the string in 10 µm steps over ±0.7 mm on its
    stage. Read the position with a 1 µm digital indicator.
  - Record the DC output, fit a 5th-7th-order polynomial, and invert it. The residual must be ≤ 0.1% of full scale.
  - Repeat along the beam axis to measure cross-sensitivity to the other polarization (expected a few %), and correct
    for it.
  - Recalibrate at the start of each session and whenever a sensor is touched.
- **Why not a magnetic pickup or a vibrometer.**
  - No magnetic pickup: it adds magnetic damping and its own non-linearity, which is what the bench must exclude.
  - Laser triangulation (for example the optoNCDT 1420) samples at only about 4 kHz and handles a round, shiny string
    poorly.
  - A laser Doppler vibrometer would be ideal for the high partials (it measures velocity) but costs $20k+. It's an
    option, not priced.

### 3.6 Recording and logging

- **Fast channels.**
  - Two sensor channels, plus a trigger or spare channel.
  - 24-bit, 48 kHz minimum (96 kHz preferred), recorded as WAV/FLAC with a JSON sidecar. The sidecar holds string ID,
    sample, L, T (load cell), f1 check, temperature, pressure, humidity, pluck position, direction, wire, and the
    measured amplitude.
  - AC coupling is acceptable for decays: the high-pass is far below 82 Hz, and a constant gain doesn't change σ.
  - DC is needed for calibration. It is provided by the slow logger (minimal build) or by the DC-coupled data
    acquisition card (DAQ) (better build).
- **Slow channels, 1 Hz:**
  - load cell;
  - temperature at three points: plate, air at mid-string, termination B;
  - barometric pressure and humidity (for ρ_air and η_air in the air-damping subtraction).
- **Record length.** 90 s per pluck, with a 0.5 s pre-trigger. The trigger is the sensor signal's step, or a
  contact-break on the wire.

---------------------------------------------------------------------------------------------------

## 4. Parts list with prices

Links are given where the price was seen on the page (December 2026). Everything else is **est.**, my estimate. Check
current prices before ordering.

### 4.1 Minimal build

| item | spec | vendor / part | price (USD) |
|---|---|---|---|
| Surface plate | 24×48×6 in black granite, Grade B, no ledge | Standridge via [Judge Tool & Gage](https://www.judgetool.com/products/standridge-black-granite-surface-plates-grades-aa-a-b-1/34335|34354|34355_b0-24x48x6/) | 1,273 |
| Freight | truck delivery, about 300 kg | - | 350 est. |
| Stand | surface-plate stand, or a welded steel table | Judge Tool lists stands from $360 | 360 |
| Sand tray + isolators | steel/plywood tray, 4 bags of kiln-dried sand, 3 isolator pads | hardware store; Sorbothane pads | 150 est. |
| Inserts | about 18 steel threaded inserts, diamond core bit, structural epoxy (DIY) | McMaster-Carr | 150 est. |
| Terminations | 2 pairs of hardened, ground V-blocks with clamps (about 1-5/8 × 2-3/8 × 3 in) + ground dowel pins | Shars / HHIP / Accusize | 150 est. |
| Anchor post, tension carriage | steel stock, MGN12 rail and carriage, fine screw (3/8-40 or M10×0.5) + thrust bearing, shop time | Misumi / McMaster + local shop | 350 est. |
| Tuning machines | 2, coarse take-up | Gotoh / Grover | 40 est. |
| Load cell | S-beam, 50 kg, C3-class | Tacuna Systems or similar | 100 est. |
| Load-cell amplifier and slow logger | HX711 board, Arduino, ADS1115 16-bit ADC (DC sensor calibration), DS18B20 × 3, BME280 | SparkFun / Adafruit | 90 est. |
| Calibration weights | 5 kg + 2 × 10 kg, class M1 | Troemner / Rice Lake | 200 est. |
| Optical sensors | slotted opto-switches, 4 (2 spares) | Vishay TCST1103, [DigiKey](https://www.digikey.at/en/products/detail/vishay-semiconductor-opto-division/TCST1103/2354847) (about €1.17) | 10 |
| Sensor electronics | constant-current LED drivers, low-noise op-amps, battery packs, enclosures | DigiKey / Mouser | 80 est. |
| Sensor stages | 2 manual XYZ stages with micrometers | generic | 240 est. |
| Digital indicator | 0.001 mm, for stage calibration | Mitutoyo 543 series | 300 est. |
| Audio interface | 4 inputs, 24-bit/96 kHz | Focusrite Scarlett 4i4 (4th gen) | 250 est. |
| Tap-survey accelerometer | MEMS accelerometer evaluation board (about 11 kHz) | Analog Devices ADXL1002 eval board | 80 est. |
| Excitation wire | magnet wire 50, 46, 44, 40, 38, 36 AWG; micrometer slide with hook | Remington Industries, generic slide | 140 est. |
| Strings | 8 each of NW046, NW036, NW026, PL017, PL013 singles + 3 EXL110 sets | D'Addario | 140 est. |
| Micrometer | 0-25 mm digital, 0.001 mm | Mitutoyo 293-340-30 | 220 est. |
| Scale | 0.001 g laboratory balance + F1 calibration weights | U.S. Solid / Ohaus Scout | 250 est. |
| Cover | acrylic or foam-board draft box | - | 150 est. |
| Cabling and hardware | shielded cable, BNC/XLR, fasteners | - | 100 est. |
| **Subtotal** | | | **≈ 5,170** |
| Contingency 10% | | | ≈ 520 |
| **Minimal total** | | | **≈ $5,700** |

Cost-down option: a 24×36×4 in plate (Grizzly G9657 class) saves about $1,000-1,300 with freight. It costs the nodal
placement and the L2 length, and its first mode is about 590 Hz with twice the peak conductance (§2.2). It is not
recommended.

### 4.2 Better build

These items replace or add to the minimal build.

| item | spec | vendor / part | price (USD) |
|---|---|---|---|
| Surface plate | 24×48×6 in, Grade A, factory inserts | Mitutoyo via [TestEquity](https://www.testequity.com/product/10148321-517-809-10) ($2,160) + inserts | 2,800 est. |
| Freight + stand + sand tray + isolators | - | - | 1,100 est. |
| Terminations, anchor, carriage | custom D2/A2 tool steel, hardened and ground: 3 termination blocks (A, B at L1, B at L2), knife-edge variant, clamp plates | machine shop | 1,500 est. |
| Load cell | 50 lb in-line, ±0.5% non-linearity (or better grade) | FUTEK LCM300, [FSH04530](https://www.futek.com/store/load-cells/threaded-in-line-load-cells/miniature-threaded-in-line-LCM300/FSH04530) | 800 est. |
| Load-cell interface | USB, 24-bit | FUTEK USB520 | 650 est. |
| Calibration weights | as in the minimal build | - | 250 est. |
| Sensors | 4 bi-cell photodiodes, 2 laser-diode modules + slits, low-noise TIA boards, linear PSU | OSI Optoelectronics / Thorlabs / DigiKey | 1,000 est. |
| Sensor stages | 4 single-axis stages with micrometers (2 per sensor: across and along the beam) | Thorlabs MT1-class | 2,000 est. |
| Digital indicator | as in the minimal build | Mitutoyo | 300 est. |
| DAQ | 4 channels, 24-bit, 102.4 kS/s, AC/DC coupling, IEPE | NI USB-4431, [NI store](https://ni.com/en-us/shop/model/usb-4431.html) (from $4,693 list; used about $1,600-1,800) | 4,693 |
| Impact hammer | miniature, 0-50 lbf | PCB 086E80, [PCB](https://www.pcb.com/products?m=086E80) (no price shown) | 2,000 est. |
| Accelerometer | 0.2 g, IEPE (e.g. PCB 352C23) + cables | PCB | 750 est. |
| Burn-wire release + motorized slide | capacitor-discharge circuit, stepper slide, dial indicator | - | 500 est. |
| Wire, strings, micrometer | as in the minimal build | - | 500 est. |
| Analytical balance | 0.1 mg | Ohaus Pioneer PX224 or Sartorius Entris II | 2,100 est. |
| Temperature | 4-wire PT100 logger, 0.01 K resolution, 3 probes + BME280 | Omega / ThermoWorks | 500 est. |
| Cover + cabling | - | - | 500 est. |
| **Subtotal** | | | **≈ 21,950** |
| Contingency 10% | | | ≈ 2,200 |
| **Better total** | | | **≈ $24,000** |
| *Optional:* vacuum lid | aluminium channel lid with an O-ring sealing on the lapped plate; electrical and rotary feedthroughs (KF16); 2-stage rotary-vane pump to about 0.05 mbar (HVAC class); Pirani gauge | custom + Robinair/Fieldpiece class pump | 2,800 est. |
| **Better total with vacuum** | | | **≈ $27,000** |

Notes on the vacuum lid:

- Atmospheric load on a 0.9 × 0.12 m lid is about 11 kN, so the lid must be ribbed. It must not touch the
  terminations.
- At 0.05 mbar, the air's boundary-layer and quadratic-drag terms (which scale as √ρ and ρ) fall by 50-20,000 times.
- The 2πη term of R remains until the free-molecular regime, which needs about 0.01 mbar.
- It is the clean test of the amplitude hypothesis (§7), as in Christian's vacuum tests of wound strings **[Q]**.

---------------------------------------------------------------------------------------------------

## 5. Procedure

### 5.1 String preparation, μ, and the core

1. Use new strings from one batch. Note the set and batch, and wipe the strings with isopropanol. Use three samples of
   each gauge.
2. **Pre-stretch.** At least 24 h at pitch on a settling jig: a second string station on the plate, or any rigid bar
   with tuners. Wound strings creep and their windings settle. Expect about 1% tension loss in the first hours **[E]**.
3. **Mount.**
   1. Ball end on the anchor.
   2. Through clamp A (closed) and clamp B (open) to the carriage.
   3. Tension (§3.3).
4. **Settle on the bench** until f1 drifts less than 0.02 Hz (0.4 cents at E2) per 10 min, at a stable temperature.
   That is typically at least 2 h. Log f1 every minute from short plucks or from ambient excitation.
5. **μ, after the run.**
   - Before unclamping, mark the string at both exit edges with a fine marker. The marks are exactly L in the
     tensioned state.
   - Cut and weigh the marked segment: μ = m / L.
   - The vibrating length's mass is 4.4 g (E2), 2.8 g (A2), 1.5 g (D3), 0.74 g (G3), 0.43 g (B3) **[C]**. A 1 mg
     balance gives 0.02-0.23%; a 0.1 mg balance 0.002-0.02%.
   - L is measured edge to edge with a 600 mm caliper or a scale, to ±0.1 mm (0.015%).
6. **Diameters.** Outer diameter d (micrometer, 5 places, both orientations) for the air terms.
7. **The core.** On one sample per gauge, unwind the winding and:
   - micrometer the core (±1 µm, so I to ±1%);
   - weigh the core and the winding separately;
   - measure **the bare core on the bench** at the same T. Its B gives E_core.
   - The wound string's EI_eff minus E_core·I_core is the winding's added stiffness. The core's σ_n, compared with the
     wound string's, is the winding's added loss.

### 5.2 Tension

- **From frequency.** This is the primary value, with clamped (built-in) ends **[C]**:

      T = 4 μ L² f1² / [ (1 + B) (1 + 2√B/π + 4B/π²)² ]

  f1 is the fitted fundamental (§5.5), not the measured first partial. The correction is −0.8% (D3) to −1.5% (E2), so
  it must not be dropped. Uncertainty: ±0.1% (μ) + 0.03% (L²) + 0.05% (B and end correction) ≈ **±0.2-0.3%**.
- **From the load cell, at clamping.** ±0.5% (calibrated in place). The two must agree within ±1%. If they don't, look
  for friction at the edge, a wrong μ sample, or a load-cell zero error.
- **Drift.**
  - With a granite frame (α ≈ 6e-6/K) and a steel string (12e-6/K), tension changes by 0.13-0.25% per K: 0.1 Hz/K and
    1-2 cents/K at the fundamentals **[C]**.
  - So hold the room to ±0.5 K during a set, and log temperature.
  - Correct each record's B and Valette terms to its own T, from its own f1.
  - A steel frame would track the string's expansion, but only once both have reached the same temperature.

### 5.3 Measurement plan, per string sample

| set | amplitude | pluck positions | direction | repeats | purpose |
|---|---|---|---|---|---|
| L (linear) | ~0.5 mm (44-46 AWG) | 79, 94 mm | 45° (plus 5 each along y and z) | 10 per position | σ_n, f_n, B in both polarizations |
| H (high partials) | ~1.5 mm | 35 mm | 45° | 5 | SNR for n > 30 |
| A (amplitude) | 0.15, 0.4, 0.6, 1.5, 2.4 (3.8) mm | 79 mm | 45°; then z only | 5 per amplitude | §7 |
| S (support checks) | ~0.5 mm | 79 mm | 45° | 5 per condition | L2 length, mass on A, mass on B, T ± 3% (§2.3) - on one sample per gauge |

That is about 85 plucks per sample at about 2.5 min each, including resetting the wire: about 3.5 h. Each gauge has 3
samples, plus the support set once.

Order the plucks at random across amplitude and position, so that drift doesn't correlate with the variable.

Polarizations come from the 45° plucks (both excited), separated in analysis. The pure-y and pure-z plucks are
cross-checks with one polarization dominant.

### 5.4 Each pluck

1. Check that the string is at rest: sensor RMS no higher than the noise floor.
2. Log T, temperature, pressure and humidity.
3. Fit the wire loop at x_p. Set the direction.
4. Arm the recording. Pull slowly (no more than 0.2 mm/s) until the wire breaks. Withdraw the wire's remains within
   1 s.
5. Record 90 s, with no one touching the bench or the room's air (stay outside the cover; HVAC airflow off if
   possible).

### 5.5 Analysis

1. **Calibrate.** Convert each channel to displacement through its inverse calibration polynomial. Correct for
   cross-sensitivity (a 2×2 matrix).
2. **Find the partials.**
   - Take an FFT of the whole record and peak-pick about n f1 √(1 + B n²), iteratively.
   - For each partial n, heterodyne both channels to baseband, low-pass at ±(0.4 × partial spacing), and decimate
     (for example to 200 Hz).
3. **Per-partial model.** Fit the two channels jointly with **multichannel ESPRIT** (or a matrix pencil), with model
   order 2: the two polarization eigenmodes. Use a window from 0.3 s after release until the partial is 50 dB down
   or 60 s, whichever comes first.
   - The fit gives f_n,1, f_n,2, σ_n,1, σ_n,2, and each mode's complex amplitudes in y and z, hence its polarization
     direction.
   - Check the order with order 3-4 and the residual's whiteness.
   - Splitting: Christian found up to about 0.5 Hz between vertical and lateral modes on a fixture with shallow
     grooves **[Q]**. With 10-60 s windows, ESPRIT resolves splittings down to a few hundredths of a Hz at the
     available SNR.
   - Below that, the two modes merge and the fit reports one σ. Equal polarization σ is then the expected result
     anyway (§2.3).
4. **Cross-check with the log-envelope fit.** Sum the partial's energy over the two calibrated channels:
   E_n = |Y_n|² + |Z_n|². Both sensors have the same mode-shape factor (§3.5), so the beating between the
   polarizations cancels when the eigen-polarizations are orthogonal. Fit a line to ln E_n(t): its slope is −2σ_n.
   It must agree with ESPRIT's energy-weighted σ within the uncertainty.
5. **Small-amplitude value.** The linear σ_n is the value at small amplitude.
   - Use the part of the decay where the fundamental's amplitude at mid-string is below 0.1 mm, or the zero-amplitude
     intercept of the §7 fit.
   - Pitch glide from tension modulation is then below 0.002% (§7.1).
6. **Frequencies and B.**
   - Use f_n from the small-amplitude window: ESPRIT's per-mode frequency, averaged over the two polarizations
     (or each polarization separately).
   - Fit (f_n / n)² = f_0² + f_0² B n² by weighted least squares over n = 1..N. Fit again over n ≤ N/2 and n > N/2.
     The two B values must agree within ±0.3%. A larger difference means the stiff-string form is inadequate for that
     winding (dispersion varying with n), and it must be reported, not averaged away.
   - The frequencies have a Cramér-Rao bound (CRLB) of 1e-5 to 0.05 Hz (§6.1), comfortably better than the 0.01 Hz
     asked for at all but the weakest high partials.
7. **Air subtraction.**
   - Compute σ_air(f_n) from Valette's R with the measured d, and with ρ_air(p, T, RH) and η_air(T) from the slow log.
   - Air is 15-50% of σ at the fundamentals (G3: 60%) and under 10% above about 1.5 kHz **[C]**.
   - The wound winding's surface may raise the effective drag. Fit an air scale factor k_air (expected 1.0 ± 0.2) as
     a third parameter where the data support it. Check it against the vacuum lid if fitted.
8. **Fit δ and Q.**
   - σ_n − σ_air,n = π f_n [ 4π² μ EI δ f_n² / T² + 1/Q ] is linear in (δ, 1/Q). Use weighted least squares with
     weights 1/u(σ_n)².
   - Use EI = B T L²/π², the effective EI from the measured B.
   - δ is set by the partials where bending dominates: above about 1.7 kHz for the E2, above about 3 kHz for the D3.
     The D3's δ will be the least certain.
   - Report the covariance and the residuals against f. Structure in the residuals (single partials off by more than
     their uncertainty) is either a support coincidence (§2.3) or physics the two-parameter form lacks. Both are
     worth recording rather than fitting away.
9. **Outputs per string.**
   - Mean and standard deviation across the 3 samples of: T, μ, L, d, B (and EI_eff, E_core, the winding's EI
     share), δ, 1/Q, k_air.
   - The table of σ_n and f_n (both polarizations, with u(σ_n)).
   - The amplitude-dependence results (§7).

---------------------------------------------------------------------------------------------------

## 6. Expected accuracy

### 6.1 Fit noise

For a decaying sinusoid observed to its end in white noise, the Cramér-Rao bounds per pluck are **[C]**:

    std(σ)/σ = 2 √(σ / SNR₁),    std(f) = √(4σ³/SNR₁) / 2π,    SNR₁ = (a²/2) / N₀  (power in 1 Hz at the start)

| σ (1/s) | 40 dB | 50 dB | 60 dB | 70 dB |
|---|---|---|---|---|
| 0.1 | 0.6% / 1e-4 Hz | 0.2% | 0.06% | 0.02% |
| 1 | 2.0% / 3e-3 Hz | 0.6% | 0.2% | 0.06% |
| 10 | 6% / 0.1 Hz | 2.0% / 0.03 Hz | 0.6% / 0.01 Hz | 0.2% |
| 30 | 11% / 0.5 Hz | 3.5% / 0.17 Hz | 1.1% / 0.05 Hz | 0.35% |

Partial amplitudes at the sensor **[C]**. With an L pluck (A = 0.5 mm, x_p = 79 mm), x_s = 11 mm, and 1 nm/√Hz:

| n | amplitude at the sensor | SNR₁ |
|---|---|---|
| 1 | about 20 µm | about 80 dB |
| 10 | 3 µm | about 66 dB |
| 20 | 2 µm | about 63 dB |
| 30 | 1 µm | about 57 dB |
| 40 | 0.4 µm | about 48 dB |

The H pluck (1.5 mm at 35 mm) adds about 15 dB at n > 30.

So, per pluck:

- Fundamentals: σ to better than 0.1%.
- n ≈ 10-20: 0.3-0.5%.
- n = 40 (σ ≈ 15-25 /s): about 2-3%.
- The mean of 10 plucks gives about 1% at the top.

At 5 nm/√Hz, a plausible worst case for the minimal build's opto-switches, everything is 14 dB worse: n = 40 rises to
about 10% per pluck and about 3% for the mean of 10. The minimal build should then use the H set for all n > 25.

### 6.2 Budget for σ_n

Mean of 10 plucks, one string sample, expanded uncertainty k = 2.

| source | fundamental / low partials | mid (0.5-2 kHz) | top (3-5 kHz) | how it's controlled |
|---|---|---|---|---|
| Fit noise (§6.1) | 0.1% | 0.3% | 1-3% | SNR; the H set |
| Pluck-to-pluck repeatability (polarization mix, wire, small disturbances) | 2% | 2% | 3% | two-mode ESPRIT; 10 repeats. The literature's 95% CIs are ±4-8% (Paté, Q, 8-15 measurements) and ±2-10% (Issanchou, 9) **[Q]** |
| Support loss (one-sided, adds to σ) | ≤ 2% by design, verified to ±1% | ≤ 2% | ≤ 1% | §2; outlier partials re-measured at T ± 3% |
| Sensor non-linearity (calibration residual ≤ 0.1% of full scale; enters as 2k′a²) | 0.3% | 0.3% | 0.3% | calibration; the two sensors give different amplitudes for the same string motion |
| Temperature (±0.5 K in a set) | 0.3% | 0.2% | 0.2% | logged; η_air is 0.25%/K × air share |
| Air-density correction (p, RH) | 0.3% | 0.2% | 0.1% | slow log |
| Residual amplitude effects at A ≈ 0.5 mm | 1% | 0.5% | 0.5% | the small-amplitude window and intercept (§5.5, §7) |
| **Combined (RSS)** | **≈ ±2.5-3%** | **≈ ±2.5-3%** | **≈ ±3.5-4.5%** (5-6% minimal build) | |

Sample-to-sample variation (3 samples) is reported separately. It is a property of the strings, not of the bench.

**Against the targets.**

- ±3-5% is well inside the inaudible range of −25%/+45% for decay time, and meets the ±5% aim.
- With 25-40 partials at ±3%, δ for the E2 and A2 should be known to about ±5% and 1/Q to about ±5-10% **[E]**. The
  split between air and the constant term limits 1/Q.
- The D3's δ will be about ±10-15% **[E]**, since bending is a small share of its loss below 3 kHz.
- Decay times predicted from the fitted (δ, Q) inherit about ±3-5%.

### 6.3 Budget for B

| source | size (relative to B) | how |
|---|---|---|
| Frequency estimation | ≈ 1e-9 absolute from 0.001 Hz at n = 40, i.e. < 0.001% | CRLB (§6.1) |
| Tension drift in a record (< 0.02 K in 90 s) | < 0.005% | log |
| Tension drift between records | 0.25%/K uncorrected; < 0.05% after correcting each record to its own T | B·T = const·EI/L² |
| Tension modulation (pitch glide) | 0 to first order: it shifts all partials by the same ratio. A residual of a few 0.01% at A ≤ 0.5 mm | small-amplitude window |
| End conditions (clamped vs pinned; exit-edge radius) | +0.1 to +0.2% bias [C], known and correctable | the clamped-string model |
| Model adequacy for the wound string (B varying with n: the winding's shear and rotary inertia) | ≤ 0.3% [E]; tested by the split-band fit | §5.5 step 6 |
| Polarization (an anisotropic termination changes the effective L, so f1 shifts, not B) | ≤ 0.1% | B per polarization |
| **Combined (k = 2)** | **≈ ±0.3%** (±0.5% if the split-band test shows structure) | |

**Against the targets.**

- E2: ±0.3% of about 1.3e-4 is ±4e-7, below the 1.3e-6 threshold (ICMC99). It meets the stricter 2.6e-7 (ARLO01)
  only if the end-condition bias is corrected and the split-band test is clean.
- A2: ±0.3% of about 7e-5 to 1e-4 is ±2-3e-7, against 3e-6 (or 5.5e-7). It meets both.
- D3: ±0.3% of about 3e-5 is ±1e-7, against about 1e-5. A large margin.

**The effective bending stiffness.**

- EI_eff = B T L²/π² has u ≈ ±0.5% (B ±0.3%, T ±0.3%).
- The winding's share is EI_eff − E_core I_core. It is uncertain by the core-modulus term: E_core from the bare-core
  measurement is ±0.5%, and I_core from a ±1 µm micrometer reading is ±1%. The share is about ±1-2% of EI_eff, so a
  winding contribution of more than about 3% of EI_eff is detectable.

### 6.4 Tension and density

- μ: ±0.1% (minimal build), ±0.03% (better).
- T: ±0.3% from frequency, checked against the load cell at ±0.5-1%.
- L: ±0.015%.
- These meet the model's needs. T and μ enter B and σ only through quantities that are measured together.

---------------------------------------------------------------------------------------------------

## 7. Amplitude dependence of a wound string's loss

**Hypothesis.** Friction between adjacent winding turns, or between the winding and the core, makes the loss depend on
amplitude, so a partial does not decay as a single exponential.

- Christian (Savart Journal, 2011) tested bronze-wound acoustic strings in a vacuum chamber, on an all-steel fixture
  with a magnetic pickup **[Q]**. A linear-in-time (Coulomb-friction) component appeared only in the wound strings'
  first two partials. The bare core's partials were pure exponentials.
- Friction can act two ways, so the analysis must allow either:
  - **Coulomb friction** (gross slip) gives a decay rate that rises as the amplitude falls: σ ∝ 1/a.
  - **Microslip** (partial slip at contacts) gives σ rising with amplitude: σ ∝ a.

### 7.1 Amplitude effects that are not the string's loss

Each is estimated for E2 at x_p = 79 mm **[C]**:

| pluck amplitude A | 0.1 mm | 0.5 mm | 1 mm | 2 mm | 3 mm |
|---|---|---|---|---|---|
| fundamental's amplitude at mid-string | 0.07 mm | 0.35 | 0.70 | 1.4 | 2.1 |
| pitch glide from tension modulation, Δf/f = (EA/T)·A²/(8 x_p(L − x_p)) | 0.001% (0.02 c) | 0.03% (0.5 c) | 0.12% (2 c) | 0.49% (8 c) | 1.1% (19 c) |
| Keulegan-Carpenter number of the air flow, 2π·a₁/d | 0.4 | 1.9 | 3.8 | 7.6 | 11 |
| non-linear (quadratic) air drag, upper estimate (C_d = 1.5) | 0.002 /s | 0.010 | 0.020 | 0.041 | 0.061 |
| … as a share of σ_1 (0.10-0.31) | ≤ 2% | 3-10% | 6-20% | 13-41% | 20-60% |

For the plain G3, the same estimate gives σ_quad ≈ 0.21 /s at 2 mm, 68% of its σ_1, because its d/μ is 2.2 times the
E2's. This is an **upper bound**: at these low frequency parameters (β = d²f/ν ≈ 2-10), oscillating flow stays more
attached than steady flow at the same Reynolds number, and the true value may be several times smaller **[E]**. The
bench measures it, and does not assume it.

Three confounds, and how each is told from a winding loss:

1. **Tension modulation** (geometric non-linearity).
   - Its pitch glide is measured directly: each partial's instantaneous frequency against amplitude. It must follow
     the formula above with the measured EA. That makes it **an independent check of the amplitude calibration**.
   - Its energy exchange between partials (a partial driven by the others through the 2ω tension) depends on the
     whole spectrum and its phases. It therefore differs between pluck positions 79 and 94 mm at the same a_n. A loss
     depends on the partial's own amplitude only.
   - The plain G3 (EA/T = 397) matches the E2 (422) and has no winding. At matched mid-string amplitude, its
     geometric effects are the same size. The plain B3 (250) brackets the D3 (209) and the A2 (299).
2. **Coupling of the two polarizations.**
   - Beating between the eigen-polarizations, and at large amplitude the non-linear coupling that makes a planar
     motion whirl (it turns elliptical).
   - Cancelled by using the partial's total energy E_n = |Y_n|² + |Z_n|² from the two matched sensors.
   - Checked with z-only plucks against 45° plucks. A loss that depends on amplitude shows in both. An exchange
     between polarizations shows as a time-varying polarization state in the ESPRIT or Hilbert track.
3. **Non-linear air drag.** This is the main confound in air. It is separated by:
   - (a) the plain-string control. It has no winding, so its whole amplitude dependence (after the geometric part
     from step 1) is air. Fit C_d(KC) to it, then predict the wound string's air part by scaling d, μ and the
     velocity field.
   - (b) frequency. Air drag acts on the total velocity field, dominated by the low partials, so it adds roughly the
     same absolute Δσ to all partials. A winding friction driven by curvature (∝ n² a_n) would instead weigh the
     partials differently.
   - (c) the vacuum lid (better build). At a rough vacuum of about 0.05 mbar, air density (and with it the quadratic
     drag) falls about 20,000 times, leaving only geometric and string effects.

Also:

- **Sensor non-linearity** would mimic an amplitude effect. Its signature: the same string motion reads differently at
  the two sensors, which are at mirrored positions. Move one sensor to 6 mm (half the amplitude) for one series, and
  the two estimates must agree.
- **Termination non-linearity.** A string lifting or rattling at an edge at large amplitude would appear as an
  amplitude effect. Use the clamped terminations for set A. A knife edge without a clamp is preloaded by only
  T·(break angle) ≈ 4 N at 3°, while the transverse end force reaches about 2 N at 2 mm.

### 7.2 Excitation and sensing for the amplitude series

- **Amplitudes.**
  - The A set uses 0.15, 0.4, 0.6, 1.5 and 2.4 mm at x_p = 79 mm, which spans a guitar's pp to ff. 3.8 mm is
    optional, only if the sensor range and clamps allow.
  - Wire gauges are listed in §3.4. In the better build, the burn-wire release sets each amplitude to ±0.02 mm.
- **Measuring the actual amplitude of each pluck** (always), three ways:
  - (i) the static pull displacement just before release, from the hook slide's indicator (better build);
  - (ii) the modal amplitudes at t = 0⁺, from the ESPRIT fit, reconstructed with the known mode shapes at the sensor;
  - (iii) the pitch glide (§7.1).
  - Calibration error shows up as disagreement between (ii) and (iii).
- **Sensor range.** Up to 0.42 mm at x_s = 11 mm (0.33 mm at 2.4 mm), within the ±0.5 mm calibrated range (§3.5).
  For 3.8 mm, mount the sensors at 6 mm.
- **Calibration.**
  - As in §3.5, plus a check against the dynamic data. At the largest amplitude, the third harmonic of the
    fundamental's sensor signal should match the string's own 3rd partial in phase and frequency (inharmonic by
    B·n²). A sensor-made 3f component would sit exactly at 3f₁.
  - Inharmonicity separates them: on the E2, f₃ − 3f₁ ≈ 3f₀·4B ≈ 0.13 Hz at 247 Hz, resolvable in a 60 s record.
  - This tests the calibration polynomial's residual.

### 7.3 Analysis - decay rate against the partial's own amplitude

1. For each partial n, track the complex amplitude in both channels. Heterodyne it, following the measured pitch
   glide, with a ±0.4-spacing low-pass. Form E_n(t) and a_n(t) = √E_n (in mm, at mid-string equivalent).
2. Compute local decay rates in sliding windows: σ_n(t) = −½ d ln E_n / dt by a linear fit over a window W. Choose
   W ≈ max(0.5 s, 0.3/σ_n), overlapping by half, and make it an integer number of beat periods if any beating
   remains. Assign each value to the window's mean amplitude a_n.
3. Pool all plucks of one string sample across starting amplitudes. Bin σ_n by a_n (log-spaced bins).
   - **Amplitude dependence:** σ_n agrees at the same a_n regardless of starting amplitude, so it is reached at
     different times.
   - **Time dependence** (post-pluck settling, heating): σ_n agrees at the same t regardless of a_n.
   - Fit both models, σ_n(a, t) = σ_n0 + β_n (a/a_ref)^p + γ_n t, with p free (expected −1 for Coulomb friction, +1 for
     microslip or quadratic drag, 0 for none). Report β_n, p, and γ_n with confidence intervals.
4. Subtract the geometric and air parts:
   - from the plain-string control, fitted the same way;
   - for the frequency-dependence test, using the fundamental's velocity amplitude as a covariate;
   - or measure in vacuum.
   The remainder is the winding's amplitude-dependent loss.
5. As a last check on a single exponential, take the global fit of ln E_n(t) from §5.5 and test its residual for
   curvature (a quadratic term in t). A significant curvature that the bins confirm is the effect. Curvature without
   the bins confirming it is beating or drift.

### 7.4 How small an effect it would detect

- **Statistics** **[C]**.
  - The local slope's standard deviation is √(6/(SNR₁·W³)).
  - For W = 2 s at 60 dB this is 9e-4 /s, which is 0.3-0.9% of the E2's σ_1 per window per pluck.
  - Each amplitude bin pools about 5 plucks × 2-5 windows. The bin's statistical uncertainty is then about 0.1-0.3% of
    σ_1. For n ≈ 10 (σ ≈ 1-3 /s, shorter windows of about 0.3 s, SNR about 55 dB) it is about 0.5-1%.
- **Systematics.**
  - Sensor-calibration residual: ≤ 0.3% of σ at the largest amplitude.
  - Polarization residual after the energy sum: ≤ 0.5%.
  - In air, the uncertainty of the air subtraction: about ±30% of the air drag's amplitude-dependent part **[E]**.
- **Detectable change in σ_n between 0.1 mm and 2 mm** (expanded, k = 2):

| partial range | in air, minimal build | in air, better build (burn-wire, bi-cells) | in vacuum (lid) |
|---|---|---|---|
| fundamental and 2nd (E2, A2) | ~5-10% of σ_1 (limited by the air subtraction, if the upper-bound drag is real; ~2% if the control shows little air non-linearity) | ~4-8% | **~1-2%** |
| n ≈ 5-15 | ~3% | ~2% | ~1% |
| n ≈ 20-40 | ~5% | ~3% | ~2-3% |

An effect that matters for listening must reach about 25% of a decay time (§1.3). The bench resolves effects 5-20 times
smaller. Christian's Coulomb component in bronze-wound strings was visible by eye in vacuum **[Q]**. If nickel-wound
electric strings show anything similar, this bench detects it in air with the plain-string control, and characterizes
it in vacuum.

---------------------------------------------------------------------------------------------------

## 8. Following the reference designs, and where this departs

- **Paté, Le Carrou & Fabre, JASA 2014.**
  - Followed: the heavy, rigid, damped frame; optical sensors in both polarizations; ESPRIT with two components;
    Eq. (20) for support loss.
  - Departures:
    - The bench's G target is computed per partial (§2.1).
    - Their arrows used the open-string L at every fret (notes §1). The bench therefore uses the vibrating length
      throughout, and checks Eq. (20) directly with the two-length test.
    - Their repeated series differed by 10-20% (Fig. 5 vs Fig. 9). Hence the bench's stricter environmental control
      and the randomized order.
- **Issanchou et al., JSV 2017.**
  - Followed: Valette's frame lineage (a massive I-beam in sand), clamped ends, 0.05 mm copper wire-break, optical
    sensors 1-2 cm from the end, ESPRIT, 9 repeats **[Q]**, Valette's loss model.
  - Departures:
    - A guitar's length (0.648 m) instead of 1.002 m, so B and the partials are a guitar's.
    - The mode-2 node problem at mid-string pluck (their mode 2 is off by about 50%) is avoided with off-center
      pluck points chosen so that no partial ≤ 40 is weak in both.
    - Their δ and 1/Q were fitted to the same data they were compared with. Here the fit's residuals and the
      sample-to-sample spread are reported.
- **Le Carrou et al., JSV 2014.** Opto-switch sensors with a sensitivity-model calibration (§3.5). Its full text was
  not accessible to me (HAL refused automated access). Its part numbers and linear range are therefore not taken from
  it, and the specification above sets its own calibration requirement.
- **Woodhouse and Lynch-Aird.**
  - What I could verify: simple test rigs, a string mounted above a baseboard, left to settle for months, with tuning
    monitored over the long term, for harp strings' creep and temperature sensitivity (Materials 2017; Vibration
    2018). There is also the summary of the linear string theory in Acta Acustica 2019.
  - Followed: long settling, continuous pitch and temperature logging, tension inferred from frequency.
  - I found no published Woodhouse/Lynch-Aird rig built for support-loss-free damping measurement of steel strings.
    The rigidity requirements here are therefore derived (§2), not copied.

## 9. The measurements the model needs next

The workbench's uncertainty table names the constants whose ranges move the output most, and its benchmarks name
what no published experiment measures like for like. Each of these is a measurement on this bench, or on a part of
the guitar alone - none is a recording of a whole instrument.

| # | What | Why the model needs it | On this bench |
|---|---|---|---|
| 1 | A plectrum's release, on this bench, like for like | The plectrum part (the pick's mechanics - `plectrumPluck`) makes the release an outcome, and it shortens with force (on the open D string, its fall from 90% to 10% is 140 - 200 µs at 1 - 1.5 N, 35 µs at 3.5 N, 12 µs at 7.5 N), but it doesn't yet pass `brauchler2020-plectrum`: Bräuchler's pick's material, free length, edge, friction, and speed aren't published, and across their ranges the model's first free edge moves 10 - 37 thresholds (its middle, 10.7) - so the part is off in the guitar until it does. A measured release with a known pick, held as known, decides it | A motor-driven pick (a linear stage at 5 - 30 mm/s, and at 0.3 - 1 m/s), clamped and then held in a gripper of known stiffness (item 1b), at the pluck point: the string's velocity 15 mm beside it (the y and z sensors) at 200 kHz or more, through the release, and the force on the pick (a strain gauge at its root). Three picks (0.46, 0.73, and 1.14 mm), three depths, two angles; ten plucks of each. Then ten hand-held plucks at each of three strengths, the same sensors - the player's gesture's range. |
| 1b | The pick's own constants | `brauchler2020-plectrum`'s spread is its pick's unknowns: its modulus and its loss factor at kilohertz (no acetal loss factor was found), its edge's rounding, the string's static and kinetic friction on it, and the grip's stiffness (no grip on a pick is measured - the model's 0.5 N m/rad is estimated from the finger pad's stiffness) | The pick clamped as a cantilever: its tip's static stiffness (a weight, and a dial gauge) and its first two modes and their decays (a tap, and the laser's or a microphone's spectrum) - its modulus and its loss. Its edge's profile under a microscope (a die-cut, a beveled, and a worn edge). The string drawn across the pick's face and its edge under a known normal force (a spring balance, at 1 - 30 mm/s) - its static and kinetic friction. The grip: the pick held by a player as they play, its tip loaded sideways - its rotation against the moment (a dial gauge at the tip, and one at the fingers). |
| 2 | Pitch glide against pluck amplitude, on a steel string | The tension's modulation is the model's (its importance is 14 - 60 thresholds at ff), but no controlled measurement of glide against amplitude on a steel string was found: Issanchou's (1.48 mm, `issanchou2017-glide`) is one amplitude, where the glide is the stiff string's, and Woodhouse's harp (2022, "a little over 2%") is nylon, its amplitude unmeasured | Wire-break plucks at mid-string (§3.4) at 0.5, 1, 2, 3, and 5 mm, on the plain G3 and the wound E2; the fundamental traced from the z sensor (`../strike.mjs`'s `glide`), as `issanchou2017-glide` does. |
| 3 | The pickup's sensitivity to these strings - its transfer, its in-plane ratio, and the winding's magnetic effectiveness - and its magnets' pull on them | `windingEfficiency` (0.17, range 0.08 - 0.33, from one Fender string of Zollner's) moves the wound strings' level by up to 3 thresholds; `pickupTransfer` (0.21 V s/m, read from Zollner's figure, +-20%) and `pickupInPlaneRatio` (about 1/10, Zollner 5.11) each move the plain strings' output in regime (a) by 1.9 thresholds. The magnet part (experimental) is undecided on `zollner-magnet-beat`: its first partial's beat at 2.5 mm passes or fails across the unstated strength of Zollner's lone rod (an Alnico-5's 45 - 70 mT); `magnetStrength` (42 mN, one pickup's - Zollner's Fig. 4.49) is a construction choice with a range of 14 - 57 mN, and its pull on a wound string rests on `windingEfficiency` too | A Stratocaster pickup under the string at 2.0 and 3.0 mm from its pole, its output with the sensors' velocity, on a wire-break pluck's fundamental - the plain G3 and B3 against the wound D3, A2, and E2 (Zollner 3.2's shaker method, with the string at tension): the output per velocity toward the pole is `pickupTransfer`; the same string plucked along the pickup's face (the y sensor's velocity), its output against the z pluck's, is `pickupInPlaneRatio`. With the same pickup, its magnets' pull: the pull on a 0.7 mm steel wire at 2 mm from a pole (a load cell under the pickup, the wire clamped - Zollner's Fig. 4.49), and then on each string at tension, the two directions' first three partials' frequencies at 2.0 and 3.0 mm (the y and z sensors, each a wire-break pluck in its own direction, at the neck pickup's position and at the bridge's) - the split against `magnetSplit`, at two distances, on a pickup whose pull is known. |
| 4 | Fret contact on a guitar's own neck - and how much of a pluck's sideways motion turns toward the frets | `issanchou2018-frets` is a bass's neck, struck normal to it (the model's within its thresholds at the contact's finer resolution - `contactResolution`), and the neck's own setup (relief, fret crowns) is the maker's published one, not measured. And nothing published measures what regime (c) is stuck on: a pluck at a player's angle is mostly sideways, its energy turns toward the frets through the tension's modulation, and the model's string strikes the frets for seconds (the README's regime (c) notes - the frets' friction, validated, takes half of it at most). Zollner saw late contact (7.12.2), in words; `zollner-dynamics` has no forces. A magnitude to judge it by: the strikes through the note, and each direction's motion, at measured plucks | The neck alone, clamped to the plate at its heel, a string tensioned over it at its scale; the z sensor near the bridge end; a wire-break pluck at 1 - 3 mm - Issanchou's experiment on this guitar's neck (her thesis, ch. 5). Then with the y sensor too, the wire pulled at 25 degrees to the fretboard, at an mf and an ff pluck's displacement, for 3 s: each direction's displacement, and the strikes' times (the frets wired together as a contact detector, the string the other pole - Zollner's method) - the strikes' count in each span of the note, and the two directions' energies, against the model's. |
| 5 | A plain guitar string's partials on rigid supports - the plain strings' own loss | The plain strings' own loss is derived (air, and bending - `plainLoss`, off: under hearing on every plain gauge to 0.7 mm - Zener's thermoelastic angle, and steel's internal friction from the materials literature, 2e-5 - 3e-4), and checked against Zollner's 0.7 mm wire on a stone table (`../plainloss.mjs` - its supports' loss fitted to it, the wire's own). No plain guitar string's loss is measured on supports of known loss, so the derivation has no part-level test; the friction angle's range is the materials literature's, capped by the wire (at its top the wire's bending alone loses more than the wire does) | Plain .010, .013, and .017 strings (the instrument's brand - Ernie Ball, tin-plated high-carbon steel) at a guitar's tension and scale: each partial's decay to 8 kHz (§5.5), in two polarizations; and the terminations' own admittance (§2.3), so that what's left is the string's. The same strings at 2.6x the tension (as Issanchou's) would say whether the loss depends on the stress. |
| 6 | The hardtail bridge's conductance at each saddle, under the string's load, to 8 kHz - several saddles of each type | Below 1 kHz `bridgeConductance` (0.00045 s/kg: Fleischer 2001's hardtail Strat, on its saddles with the strings off, to 700 Hz; Paté 2015's 24 Strat-like guitars, to 2 kHz); from 1 kHz `bridgeTable`, a vibrato Strat's E2 saddle with the string off (Zollner Fig. 7.124), by third-octave band - a construction choice, times a build's seating (`saddleSeating`, 0.5 - 2: rule 11's widening - no spread between saddles is measured) - another saddle, another bridge, unloaded. The model's decay is accounted for only conditional on the build: this measurement, on a guitar's own saddles, would test it on that guitar. Zollner found that identical saddles differ (Fig. 7.77: two vintage saddles, one losing as a solid saddle does, one twice as fast at high frequencies), so one saddle isn't enough. In the plane of the fingerboard nothing is measured. A saddle built from its construction (its mass, its screws' and the string's contact stiffness from the geometry and the string's downward force, the contacts' loss from the literature on pressed and screwed joints) is for later: this measurement is what would test it | The guitar assembled, its strings at tension but the one under test slackened and moved aside - or better, a saddle loaded by a dummy string at the same break angle and tension; an impact hammer (or the mini-shaker and an impedance head) on the saddle at the string's contact point, normal to the board and along it, its velocity by the laser vibrometer beside the hammer's point - the admittance's real part from 50 Hz to 8 kHz; each saddle twice (lifted and set again), and at least three saddles of each type (solid, and vintage - bent sheet). |
| 7 | A Strat's nut slot's conductance, under the string's load, to 8 kHz | Above 1 kHz the nut's own conductance is a Les Paul's E4 nut groove's, with the string off (`nutTable` - Zollner Fig. 7.74), by third-octave band - a construction choice, times a build's fit (`nutFit`, 0.5 - 2: rule 11's widening) - another neck (set mahogany, an angled headstock) and another nut. The whole-Strat decays pass with the nut at the top of its range (Fig. 7.77's guitar), so a measured spread could turn them back into failures; and a nut's material isn't a setting until this relates it to the groove's conductance. It's the largest of the terminations' losses above 1 kHz on the open plain strings (0.2 - 0.4 1/s - `../budget.mjs`), and nothing of a Strat's nut is measured above 700 Hz. In the plane of the fingerboard nothing is measured | The guitar assembled; the mini-shaker and an impedance head in the slot of each plain string (the string slackened and moved aside), normal to the board and along it, 50 Hz to 8 kHz; and the same with a loaded dummy string over the slot, at its break angle, so that the load's effect is seen. Bone, plastic, and graphite nuts, if a nut's material is to be a construction choice. |
| 8 | A bolted neck's joint, and the body at its pocket - their static stiffness and their loss | The neck's modes from its construction (`neck.mjs`) fail like for like on Fleischer's Stratocaster SRV (`fleischer2001-srv-neck`: its modes 5 - 23% high, its nodes nearer the nut); the joint's rotational stiffness (`jointStiffness`, derived from the woods across the grain - no joint is measured) and the body as a uniform beam are its weakest assumptions, and the joint's loss (`jointLoss`) is a guess widened. No published measurement of either was found | A neck bolted into a body (or a body's neck end, cut as a block): the neck's rotation at its pocket under a static moment (weights on the neck, a dial gauge or the laser at two points) gives the joint's stiffness; the same with the neck clamped rigid at its heel gives the body's; tapping the neck on its pocket, its first mode's decay gives the joint's loss. The body's own flexural stiffness along its length, by the same static test on the body alone |
| 9 | A wound guitar string's partials on rigid supports - the wound strings' own loss and their stiffness | The wound strings' own loss is borrowed (`woundLossAngle`, `woundQ` - "similar": Christian's bronze-wound guitar string in vacuum and Issanchou's nickel round-wound bass string, their geometric centre): it's the largest part on the wound strings (switched off, 11 - 42 thresholds), its range is audible (up to 32 thresholds on E2), and `fleischer2006-squier` fails where it dominates. Their stiffness rests on `woundCoreRatio` (the core's share of the gauge, from the maker's cores), its range up to 16 thresholds of inharmonicity on E2. No isolated guitar wound string's loss is measured | The instrument's own wound strings (D'Addario nickel-wound NW026, NW036, and NW046 - their unit weights are the model's - new, and the same strings after ten hours' playing, whose spread is the build's) at a guitar's tension and scale on the rigid supports of row 5: each partial's decay to 8 kHz (§5.5), in both directions, and its frequency; the terminations' admittance (§2.3), so that what's left is the string's, and the air's loss computed (it's derived). Each string's decays fitted in Valette's form (1/Q = a + delta B n^2 - `woundQ` from a, `woundLossAngle` from delta), and its partials' frequencies give B - the core's stiffness, `woundCoreRatio`. Three strings of each gauge. |
| 10 | A fretted string's partials' decays, stopped by a finger and by a capo, against the same string open | The stopped end (`stoppedEnd`) is derived - the stiff string's own wave past its fret - but what's behind the fret, which absorbs it, isn't measured: `stoppedEndAbsorption` is the law's reference (1 - a string that continues past the fret and returns nothing), its range (0.5 - 2) an assumption. Zollner's capo curves (`zollner-strat-decays`, Fig. 7.82) pass at 1 on all but one band, but they're one Shubb capo's, on one guitar's two plain strings; no finger's is published (he reports a hand can damp more), nor a wound string's, nor a high fret's - where the model's loss is largest | A plain G3 and a wound E2 on the neck alone (row 4's setup), each open, then stopped at the 3rd, the 7th, and the 12th fret by a capo and by a fingertip (pressed lightly and firmly, near the fret and mid-way to the next); wire-break plucks; each partial's decay in both directions, to 8 kHz. The stopped decay less the open one's, at the same frequencies, is the stopped end's - against `stoppedEndRate` it gives the absorption, by frequency. |

The measurements' order is the uncertainty table's and the benchmarks' (rule 9): 1 is the largest error the model has
(and 1b, the constants that its spread comes from), 2 tests a part that's important and unbenchmarked, 3 is a
constant's range, 4 replaces a setup's specified values with measured ones, 5 settles the plain strings' loss - the
largest audible range left in regime (a) but the neck's specimen spread (the workbench's regime (a) summary) - and 6
the bridge's conductance, and whether a hardtail's saddles absorb where the assembled Strats' decays fail - and 7 the nut's,
which supplies most of what the terminations lose above 1 kHz on the open strings - and 8 decides why the neck's
construction misses Fleischer's measured modes, and 9 replaces the wound strings' borrowed loss - the largest audible
range left on them, and 10 measures what a fretted note's finger absorbs - the one value of the stopped end that isn't derived.

A whole guitar recorded at a desk (`desk-test.md`) is not one of these: it's a second judge of the assembled guitar,
first-party and repeatable, and it adds tests of the glide against a known pluck's force (a part of row 2's question,
at regime (a)'s forces) and of the strings' stiffness - but it can't separate a part's loss from the others'.

### Regime (c) - recorded for when the frets are worked on again (not worked on now)

- Before any new part: the duration of contact benchmarked like for like on Issanchou's bass measurement (its strikes
  ending at 35 and 50 ms - `issanchou2018-frets`'s setup). If the model matches there, a guitar's long buzz is its
  setup's and its gesture's, not the contact's.
- The split between the two directions of motion is the model's missing physics: the saddle, the nut or a fret's crown,
  and the magnet's pull. The magnet's pull follows from the flux law already in the pickup part (no new constant) -
  derive its stiffness, and check it against Zollner's measurements of the magnet's effect (4.11 - a stiffness of -1 to
  -30 N/m, shifts of several hertz, Fig. 4.51).
- The literature search's results (measured splits, contact losses, buzz durations):
  - Issanchou et al., JSV 2017: the lossless penalty contact validated (alpha 1.5, K 1e13); Hunt - Crossley damping
    rejected (beta 0); the in-plane motion damped in 0.025 s by friction only when the string rests on its obstacle
    (a regularized Tresca law; A 0.12 N/m in the preprint, 120 in the thesis); restitution 0 against 1 indistinguishable
    (under 1% of the energy). On the fretted bass the in-plane motion persists for about 1 s (thesis p. 96, A 900 N/m).
  - Issanchou et al., Applied Acoustics 2018: collisions in the attack only; case B's transfer of energy lasts about
    0.09 s.
  - Zollner 1.5.3: 2 N is the limit of linear operation (an Ovation's open E4); 1.5.4: late hits at 200 and 350 ms, the
    plane of vibration rotating; 7.12.2: a Telecaster's bounces - contacts may stop by 0.1 s or go on past 1 s, the
    parallel mode "energy storage"; 4.11: the magnets' stiffness -1 to -30 N/m, shifts of several hertz - and the
    "Stratitis" was the nut's groove, not the magnets.
  - Woodhouse 2004: the split "a few Hz" (about 2 cents), the parallel mode's length about 0.8 mm longer (rolling on the
    fret or the saddle); the body's coupling about 0.1 Hz.
  - Bräuchler, DAGA 2019: about 0.25 Hz (computed; measured slightly smaller). Feinberg & Yang 2018: about 5 Hz near a
    disk magnet.

## Sources

- Paté, Le Carrou & Fabre 2014 and Issanchou et al. 2017: the benchmarks' files (`../benchmarks/pate2014-*.json`, `../benchmarks/issanchou2017*.json` - their setups, with page references).
- Hearing thresholds: `../thresholds.json`.
- Christian, J.W., "Parameter Estimation of Multiple Non-Linear Damping Sources in Guitar Strings," Savart Journal
  (2011). [Article](http://SavartJournal.org/index.php/sj/article/view/14/pdf).
- Le Carrou, Chadefaux, Seydoux & Fabre, "A low-cost high-precision measurement method of string motion," JSV 333(17)
  3881-3888 (2014). [HAL record](https://hal.archives-ouvertes.fr/hal-01461744)
- Lynch-Aird & Woodhouse: [Vibration 2018](https://www.mdpi.com/2571-631X/1/1/2),
  [Materials 2017](https://mdpi.com/1996-1944/10/5/497).
- Prices:
  - [Judge Tool (Standridge 24×48×6 B)](https://www.judgetool.com/products/standridge-black-granite-surface-plates-grades-aa-a-b-1/34335|34354|34355_b0-24x48x6/)
  - [TestEquity (Mitutoyo plate)](https://www.testequity.com/product/10148321-517-809-10)
  - [Starrett 24×36×6 A, $2,732](https://checkout.starrett.com/g-88658-24-x-36-x-6-surface-plate)
  - [NI USB-4431](https://ni.com/en-us/shop/model/usb-4431.html)
  - [DigiKey TCST1103](https://www.digikey.at/en/products/detail/vishay-semiconductor-opto-division/TCST1103/2354847)
  - [FUTEK LCM300](https://www.futek.com/store/load-cells/threaded-in-line-load-cells/miniature-threaded-in-line-LCM300/FSH04530)
  - [PCB 086E80](https://www.pcb.com/products?m=086E80)
  - [Micro-Epsilon optoNCDT 1420](https://www.micro-epsilon.com/distance-sensors/laser-sensors/optoncdt-1420/)
  - [D'Addario String Tension Pro](https://www.daddario.com/string-tension-pro/)
- Woodhouse, "The acoustics of a plucked harp string" (Cambridge repository, 2021): its wire-break plucks, and a
  finger pluck's glide of "a little over 2%". [Repository copy](https://api.repository.cam.ac.uk/server/api/core/bitstreams/79e423bc-9060-4e2e-93e0-f0012f9e623e/content)
- Zollner, *Physics of the Electric Guitar*, 3.2 (the strings' magnetic loudness) and 5.4.5 (the pickup's absolute
  sensitivity).
- Calculations: `calc.mjs` and `pos.mjs`, output in `calc.out`.
