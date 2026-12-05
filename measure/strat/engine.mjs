// The modeled solid-body electric guitar - a machine of parts and joints, rendered offline. An instrument (instrument.mjs:
// instruments/<name>.json, or a benchmark's setup) gives every value, and which parts are on.
//
// - The string: its modes (a stiff string's, pinned at the bridge and at the nut or the fret), in its two directions -
//   z, normal to the fretboard, and y, in its plane - each mode a damped oscillator. Its tension is modulated by its
//   motion (Kirchhoff-Carrier: the tension's increase is the string's stretch, EA/2L times the integral of its slope
//   squared), which couples every mode, and the two directions.
// - Its losses: air friction, its internal loss (Valette's form: a loss angle and a constant Q - the plain steel's, and
//   the wound strings' own), or a string's loss measured on rigid supports (a benchmark's) - and the
//   joints': each end's admittance (the bridge's, and the neck's at the nut or the fret, a sum of the neck's modes) damps
//   each mode (its conductance) and moves its frequency (its susceptance) - Pate, Le Carrou & Fabre 2014, eqs. 19-20.
// - The pick: a force at the pluck point, in a direction (its angle from the fretboard plane), held until the note
//   starts and then released over the release time.
// - The pickup: the string's displacement and velocity under its pole, seen through its aperture; its flux law (its
//   voltage is the velocity times ((Delta + d) / (Delta + d - z))^2); a tenth of the in-plane velocity; and its circuit
//   (its equivalent circuit, loaded by the pot, the cable, and the input).
// The output is the input's voltage - the guitar's direct signal, dry and mono (no room, no stereo placement).


export const SR = 44100;
const FMAX = 18000;

const pinnedFreeBeta = [3.92660231, 7.06858275, 10.21017612];
function beamShape(shape, x, length) {
    const beta = pinnedFreeBeta[shape - 1] / length;
    const ratio = Math.sin(beta * length) / Math.sinh(beta * length);
    return Math.sin(beta * x) + ratio * Math.sinh(beta * x);
}

// A string's constants (string index 0 is E4 ... 5 is E2 on the guitar; a benchmark's single string is 0)
export function stringConstants(inst, ix) {
    const value = (name) => inst.value(name);
    const mu = value('unitWeight')[ix];
    const length = value('length')[ix];
    const f0 = inst.has('openFrequency') ? value('openFrequency')[ix] : 440 * 2 ** ((value('openNote')[ix] - 69) / 12);
    const tension = mu * (2 * length * f0) ** 2;
    const outer = value('gauge')[ix];
    const wound = value('wound')[ix];
    const core = wound ? value('woundCoreRatio')[ix] * outer : outer;
    const E = wound ? value('steelModulus') : value('plainModulus')[ix];
    const EI = E * Math.PI * core ** 4 / 64;
    const EA = value('axialStiffness')[ix];
    return {ix, mu, length, f0, tension, outer, core, wound, E, EI, EA, 'Zc': Math.sqrt(tension * mu), 'B': Math.PI ** 2 * EI / (tension * length ** 2)};
}

// The neck's modes for a string - each mode's frequency, damping, beam shape, and its peak conductance at the nut, per
// direction (the in-plane modes at 1.9 times the frequency, with half the conductance)
export function neckModes(inst, ix) {
    const modes = inst.value('neckModes');
    const spacing = inst.value('stringSpacingNut');
    const offsets = [0, 1, 2, 3, 4, 5].map((k) => spacing * (2.5 - k) / 5);
    const beamLength = inst.value('neckBeamLength');
    const nutX = inst.value('length')[ix];
    const out = [];
    // Each measured mode's peak at the nut, for each string - a bending part plus a torsion part, (a + b offset)^2,
    // through its two measured strings (or a torsion alone, (b offset)^2)
    const split = (nut) => {
        const known = nut.map((value, k) => [value, k]).filter(([value]) => value !== null);
        if (known.length === 1) {
            const [[value, k]] = known;
            const b = Math.sqrt(value) / Math.abs(offsets[k]);
            return offsets.map((o) => (b * o) ** 2);
        }
        const [[v1, k1], [v2, k2]] = known;
        const b = (Math.sqrt(v1) - Math.sqrt(v2)) / (offsets[k1] - offsets[k2]);
        const a = Math.sqrt(v1) - b * offsets[k1];
        return offsets.map((o) => (a + b * o) ** 2);
    };
    const bending2 = modes.find((m) => m.shape === 2 && !m.torsion);
    const bending2Peaks = split(bending2.nut);
    for (const mode of modes) {
        let peak;
        if (mode.nut === null) {
            // A mode whose nut peak isn't measured: the second bending mode's modal mass (a uniform beam's modes have one
            // modal mass), so its peak scales with its shape squared over its damping and frequency
            const ratio = (beamShape(mode.shape, nutX, beamLength) / beamShape(2, nutX, beamLength)) ** 2;
            peak = bending2Peaks[ix] * ratio * (bending2.damping * bending2.frequency) / (mode.damping * mode.frequency);
        } else {
            peak = split(mode.nut)[ix];
        }
        const inPlane = inst.value('neckInPlane');
        out.push({...mode, 'direction': 'z', 'peak': peak, beamLength, nutX});
        out.push({...mode, 'direction': 'y', 'frequency': mode.frequency * inPlane.frequencyRatio, 'peak': peak * inPlane.conductanceRatio, beamLength, nutX});
    }
    return out;
}

// The neck's admittance at a point (its distance from the bridge), in a direction, at a frequency - [conductance, susceptance]
export function neckAdmittance(modes, direction, x, frequency) {
    let re = 0, im = 0;
    const w = 2 * Math.PI * frequency;
    for (const m of modes.filter((mode) => mode.direction === direction)) {
        const shape = (beamShape(m.shape, x, m.beamLength) / beamShape(m.shape, m.nutX, m.beamLength)) ** 2;
        const wm = 2 * Math.PI * m.frequency;
        // peak * (2 xi wm i w) / (wm^2 - w^2 + 2 i xi wm w)
        const nRe = 0, nIm = 2 * m.damping * wm * w;
        const dRe = wm * wm - w * w, dIm = 2 * m.damping * wm * w;
        const den = dRe * dRe + dIm * dIm;
        re += m.peak * shape * (nRe * dRe + nIm * dIm) / den;
        im += m.peak * shape * (nIm * dRe - nRe * dIm) / den;
    }
    return [re, im];
}

// The bridge's admittance - its conductance, and a spring's susceptance
export function bridgeAdmittance(inst, frequency) {
    return [inst.value('bridgeConductance'), 2 * Math.PI * frequency / inst.value('bridgeStiffness')];
}

// A string's internal loss in Valette's form (an amplitude decay rate, 1/s): its bending loss (a loss angle, delta)
// and its frequency-independent loss (1 / Q) - sigma = pi f (4 pi^2 mu E I delta f^2 / T^2 + 1 / Q)
function valetteRate(s, f, delta, q) {
    return Math.PI * f * (4 * Math.PI ** 2 * s.mu * s.EI * delta * f * f / s.tension ** 2 + 1 / q);
}
// A table's admittance at a frequency - [[f, G, B], ...] in order of frequency, interpolated linearly in log f
function tableAdmittance(rows, frequency) {
    if (frequency <= rows[0][0]) { return [rows[0][1], rows[0][2] ?? 0]; }
    const last = rows[rows.length - 1];
    if (frequency >= last[0]) { return [last[1], last[2] ?? 0]; }
    let k = 1;
    while (rows[k][0] < frequency) { k += 1; }
    const t = Math.log(frequency / rows[k - 1][0]) / Math.log(rows[k][0] / rows[k - 1][0]);
    return [rows[k - 1][1] + t * (rows[k][1] - rows[k - 1][1]), (rows[k - 1][2] ?? 0) + t * ((rows[k][2] ?? 0) - (rows[k - 1][2] ?? 0))];
}

// A note's modes, with every loss and shift, by mechanism - the string (ix), the fret (0, open). The instrument's parts
// decide what's in it (air, plainLoss, woundLoss, bridge, neck - or a support's measured admittance, support); options
// are the exact cases' (noLoss, noShift, noStiffness, lossOnly, uniformLoss)
export function noteModes(inst, ix, fret, options = {}) {
    const s = stringConstants(inst, ix);
    const L = s.length * 2 ** (-fret / 12);
    const nModes = [];
    const neck = inst.on('neck') ? neckModes(inst, ix) : null;
    const air = inst.on('air') ? {'eta': inst.value('airViscosity'), 'rho': inst.value('airDensity')} : null;
    for (let n = 1; ; n++) {
        const k = n * Math.PI / L;
        const w0 = Math.sqrt((s.tension / s.mu) * k * k + (options.noStiffness ? 0 : s.EI / s.mu) * k ** 4);
        const f = w0 / (2 * Math.PI);
        if (f > FMAX) { break; }
        for (const direction of ['z', 'y']) {
            const losses = {'air': 0, 'internal': 0, 'bridge': 0, 'neck': 0};
            // Air friction: sigma = R / (2 mu)
            if (air) {
                const R = 2 * Math.PI * air.eta + 2 * Math.PI * s.outer * Math.sqrt(Math.PI * air.eta * air.rho * f);
                losses.air = R / (2 * s.mu);
            }
            // A string's measured loss on rigid supports (its air friction included) - Q at frequencies, per string
            if (inst.on('measuredLoss') && inst.value('isolatedQ')[ix] !== null) {
                const [, q] = tableAdmittance(inst.value('isolatedQ')[ix].map(([fq, value]) => [fq, 0, value]), f);
                losses.air = 0;
                losses.internal = Math.PI * f / q;
            } else if (!s.wound && inst.on('plainLoss')) {
                losses.internal = valetteRate(s, f, inst.value('plainLossAngle'), inst.value('plainDislocationQ'));
            } else if (s.wound && inst.on('woundLoss')) {
                losses.internal = valetteRate(s, f, inst.value('woundLossAngle')[ix], inst.value('woundQ')[ix]);
            }
            // The joints: sigma = T G / L (each end); the frequency shift df/f = Zc Im(Y) / (n pi)
            let gB = 0, bB = 0, gN = 0, bN = 0;
            if (inst.on('bridge')) { [gB, bB] = bridgeAdmittance(inst, f); }
            if (neck) { [gN, bN] = neckAdmittance(neck, direction, L, f); }
            if (inst.on('support')) { [gN, bN] = tableAdmittance(inst.value('supportAdmittance')[direction], f); }
            losses.bridge = s.tension * gB / L;
            losses.neck = s.tension * Math.max(gN, 0) / L;
            const shift = options.noShift ? 0 : s.Zc * (bB + bN) / (n * Math.PI);
            nModes.push({n, direction, k, 'omega': w0 * (1 + shift), 'frequency': f * (1 + shift), losses});
        }
    }
    for (const mode of nModes) {
        if (options.noLoss) {
            for (const name of Object.keys(mode.losses)) { mode.losses[name] = 0; }
        }
        if (options.lossOnly) {
            for (const name of Object.keys(mode.losses)) { if (name !== options.lossOnly) { mode.losses[name] = 0; } }
        }
        mode.sigma = Object.values(mode.losses).reduce((a, b) => a + b, 0);
        // A control's single decay rate (nepers per second) for every mode
        if (options.uniformLoss !== undefined) { mode.sigma = options.uniformLoss; }
    }
    return {s, L, 'modes': nModes};
}

// The pickup's circuit: H(s) = Rl (sL + Rq) / [(sL(R+Rq) + R Rq)(1 + s Rl C) + Rl (sL + Rq)] - its analog coefficients
export function circuitAnalog(inst, load = null) {
    const pu = {'R': inst.value('pickupR'), 'L': inst.value('pickupL'), 'Rq': inst.value('pickupRq'), 'C': inst.value('pickupC')};
    const Rl = load ? load.R : 1 / (1 / inst.value('volumePot') + 1 / inst.value('inputR'));
    const C = pu.C + (load ? load.C : inst.value('cable') + inst.value('inputC'));
    const {L, R, Rq} = pu;
    // numerator b1 s + b0; denominator a2 s^2 + a1 s + a0
    return {
        'b': [Rl * Rq, Rl * L], 'a': [R * Rq + Rl * Rq, L * (R + Rq) + R * Rq * Rl * C + Rl * L, L * (R + Rq) * Rl * C],
        'resonance': 1 / (2 * Math.PI * Math.sqrt(L * C))
    };
}
export function circuitResponse(analog, frequency) {
    const w = 2 * Math.PI * frequency;
    const [b0, b1] = analog.b, [a0, a1, a2] = analog.a;
    const nRe = b0, nIm = b1 * w, dRe = a0 - a2 * w * w, dIm = a1 * w;
    const den = dRe * dRe + dIm * dIm;
    return [(nRe * dRe + nIm * dIm) / den, (nIm * dRe - nRe * dIm) / den];
}
// The bilinear transform, prewarped at the circuit's resonance - a biquad [b0, b1, b2, a1, a2]
export function circuitDigital(analog, sampleRate = SR) {
    const w0 = 2 * Math.PI * Math.min(analog.resonance, 0.45 * sampleRate);
    const K = w0 / Math.tan(w0 / (2 * sampleRate));
    const [b0, b1] = analog.b, [a0, a1, a2] = analog.a;
    const B0 = b0 + b1 * K, B1 = 2 * b0, B2 = b0 - b1 * K;
    const A0 = a0 + a1 * K + a2 * K * K, A1 = 2 * a0 - 2 * a2 * K * K, A2 = a0 - a1 * K + a2 * K * K;
    return [B0 / A0, B1 / A0, B2 / A0, A1 / A0, A2 / A0];
}

// Render a note of an instrument - the string (ix), the fret, the dynamic ('pp', 'mf', 'ff'). Its parts decide what's
// in it (tensionModulation, aperture, pickupNonlinearity, pickupInPlane, circuit, and noteModes's); options are the
// exact cases' (noLoss, noShift, noTension, noNonlinear, noAperture, noCircuit, pickupAt / pluckAt / force / angle /
// releaseTime overrides, direction 'z' or 'y' only). Returns the output (Float32Array, volts) and the note's diagnostics
export function renderNote(inst, ix, fret, dynamic, options = {}) {
    options = {...options,
        'noTension': options.noTension ?? !inst.on('tensionModulation'),
        'noNonlinear': options.noNonlinear ?? !inst.on('pickupNonlinearity'),
        'noAperture': options.noAperture ?? !inst.on('aperture'),
        'noCircuit': options.noCircuit ?? !inst.on('circuit')};
    const seconds = options.seconds ?? 5;
    const {s, L, modes} = noteModes(inst, ix, fret, options);
    const dt = 1 / SR;
    const xp = options.pluckAt ?? inst.value('pluckPosition');
    const xpu = options.pickupAt ?? inst.value('pickupPosition')[ix];
    const aperturePart = options.noAperture ? null : inst.value('pickupAperture');
    const force = options.force ?? inst.value('pluckForce')[dynamic];
    const angle = (options.angle ?? inst.value('releaseAngle')) * Math.PI / 180;
    const release = options.releaseTime ?? inst.value('releaseTime');
    const inPlane = inst.on('pickupInPlane') ? inst.value('pickupInPlaneRatio') : 0;
    const height = inst.value('pickupHeight')[ix];
    const Delta = options.noNonlinear ? 1 : inst.value('pickupFluxLaw').Delta;
    const transfer = inst.value('pickupTransfer');
    const mass = s.mu * L / 2;
    const count = modes.length;
    // Per mode: recursion coefficients, the force's input gain, the pickup's displacement and velocity gains
    const c1 = new Float64Array(count), r2 = new Float64Array(count), sinT = new Float64Array(count), cosT = new Float64Array(count);
    const tmod = new Float64Array(count), gU = new Float64Array(count), gV = new Float64Array(count);
    const k2 = new Float64Array(count), isZ = new Uint8Array(count), gVre = new Float64Array(count), gQim = new Float64Array(count);
    // The circuit's linear response, exactly, on each mode - its complex gain at the mode's frequency: a sinusoid's
    // velocity v becomes Re(H) v - Im(H) omega q; only the pickup's nonlinear excess goes through the digital filter
    const analog = options.noCircuit ? null : circuitAnalog(inst);
    const dc = analog ? Math.hypot(...circuitResponse(analog, 0)) : 1;
    const q0 = new Float64Array(count), q1 = new Float64Array(count);
    for (let m = 0; m < count; m++) {
        const mode = modes[m];
        const theta = mode.omega * dt, r = Math.exp(-mode.sigma * dt);
        c1[m] = 2 * r * Math.cos(theta); r2[m] = r * r; sinT[m] = Math.sin(theta); cosT[m] = Math.cos(theta);
        // d(theta) per newton of tension: dt k^2 / (2 mu omega)
        tmod[m] = options.noTension ? 0 : 2 * r * Math.sin(theta) * dt * mode.k * mode.k / (2 * s.mu * mode.omega);
        k2[m] = mode.k * mode.k;
        isZ[m] = mode.direction === 'z' ? 1 : 0;
        const shapeP = Math.sin(mode.k * xp);
        const part = mode.direction === 'z' ? Math.sin(angle) : Math.cos(angle);
        if (options.direction && options.direction !== mode.direction) { continue; }
        // The static deflection under the force: F phi / (m omega^2)
        const stat = force * part * shapeP / (mass * mode.omega * mode.omega);
        // Start at rest, deflected: q[0] = q[-1] = the static deflection (held by the force)
        q0[m] = stat; q1[m] = stat;
        const aperture = options.noAperture ? 1 : Math.exp(-((mode.k / aperturePart.k0) ** aperturePart.power));
        const shapeU = Math.sin(mode.k * xpu) * aperture;
        gU[m] = mode.direction === 'z' ? shapeU : 0;
        // The velocity, from the recursion's states: (q[k+1] - r^2 q[k-1]) omega / (2 r sin theta)
        gV[m] = shapeU * mode.omega / (2 * r * Math.sin(theta)) * (mode.direction === 'z' ? 1 : inPlane);
        const [hre, him] = options.noCircuit ? [1, 0] : circuitResponse(analog, mode.frequency).map((x) => x / dc);
        gVre[m] = gV[m] * hre;
        gQim[m] = -him * mode.omega * shapeU * (mode.direction === 'z' ? 1 : inPlane);
    }
    const length = Math.round(seconds * SR);
    const voltage = new Float64Array(length), linear = new Float64Array(length);
    const releaseSamples = Math.max(1, Math.round(release * SR));
    const quarterEA = s.EA / 4;
    // The tension's increase at rest (deflected) - the force holds the string there, so the modulation is its change
    // The static deflection stretches the string, and the stretched string is stiffer (Zollner 1.5: "2 N forms the limit
    // of linear operation"): each mode's static deflection is F phi / (m (omega^2 + k^2 dT / mu)), dT = EA / 4 sum k^2 q^2
    // - solved by iteration (it converges: dT grows with the deflection, and the deflection falls with dT)
    const linearStat = Float64Array.from(q1);
    let dT0 = 0;
    if (!options.noTension) {
        for (let iteration = 0; iteration < 200; iteration++) {
            let stretch = 0;
            for (let m = 0; m < count; m++) {
                const w2 = modes[m].omega ** 2;
                q1[m] = linearStat[m] * w2 / (w2 + k2[m] * dT0 / s.mu);
                stretch += k2[m] * q1[m] * q1[m];
            }
            const next = s.EA / 4 * stretch;
            if (Math.abs(next - dT0) < 1e-9 * (1 + next)) { dT0 = next; break; }
            dT0 = 0.5 * (dT0 + next);
        }
        for (let m = 0; m < count; m++) { q0[m] = q1[m]; }
    }
    let stretch0 = 0, pluckDeflection = 0;
    for (let m = 0; m < count; m++) {
        stretch0 += k2[m] * q1[m] * q1[m];
        if (isZ[m]) { pluckDeflection += q1[m] * Math.sin(modes[m].k * xp); }
    }
    let glideTrack = options.track ? [] : null;
    // The energy, every 'energyEvery' samples: each mode's (its oscillation's invariant, q1^2 + q0^2 - 2 cos(theta) q1 q0
    // = A^2 sin^2(theta), as a free oscillator's) plus the stretch's, EA L S^2 / 32
    const energy = options.energyEvery ? [] : null;
    // The release, exactly: a static deflection released by a raised-cosine force, F (1 + cos(Omega t)) / 2 over
    // [0, tau], Omega = pi / tau, moves each mode as q = stat / 2 [1 + w^2 / (w^2 - Omega^2) cos(Omega t)
    // - Omega^2 / (w^2 - Omega^2) cos(w t)] (an undamped oscillator's; its damping over tau, as a factor; its frequency
    // the stretched string's, at the static deflection's tension - the release is under a millisecond)
    const tau = releaseSamples / SR, Omega = Math.PI / tau;
    const stat0 = Float64Array.from(q1);
    const released = (m, t) => {
        const time = t / SR;
        let w = Math.sqrt(modes[m].omega ** 2 + k2[m] * dT0 / s.mu);
        if (Math.abs(w - Omega) < 1e-6 * Omega) { w = Omega * (1 + 1e-6); }
        const d = w * w - Omega * Omega;
        return stat0[m] / 2 * (1 + w * w / d * Math.cos(Omega * time) - Omega * Omega / d * Math.cos(w * time)) * Math.exp(-modes[m].sigma * time);
    };
    for (let t = 0; t < length; t++) {
        const inRelease = t < releaseSamples && release > 0;
        // The tension's change from its static (deflected) value
        let stretch = 0;
        for (let m = 0; m < count; m++) { stretch += k2[m] * q1[m] * q1[m]; }
        const dT = quarterEA * stretch;
        let u = 0, vz = 0, lin = 0;
        for (let m = 0; m < count; m++) {
            const next = inRelease ? released(m, t + 1) : (c1[m] - tmod[m] * dT) * q1[m] - r2[m] * q0[m];
            const diff = next - r2[m] * q0[m];
            lin += diff * gVre[m] + gQim[m] * q1[m];
            if (isZ[m]) { vz += diff * gV[m]; u += gU[m] * q1[m]; }
            q0[m] = q1[m]; q1[m] = next;
        }
        const gap = Delta + height;
        const nonlinear = options.noNonlinear ? 1 : (gap / Math.max(gap - u, 0.2 * gap)) ** 2;
        linear[t] = lin;
        voltage[t] = vz * (nonlinear - 1);
        if (glideTrack && t % 64 === 0) { glideTrack.push(dT); }
        if (energy && t % options.energyEvery === 0) {
            let total = 0, S = 0;
            for (let m = 0; m < count; m++) {
                const w = modes[m].omega;
                total += 0.5 * mass * w * w * (q1[m] * q1[m] + q0[m] * q0[m] - 2 * cosT[m] * q1[m] * q0[m]) / (sinT[m] * sinT[m]);
                S += k2[m] * q1[m] * q0[m];
            }
            energy.push(total + (options.noTension ? 0 : s.EA * L * S * S / 32));
        }
    }
    // The circuit, on the nonlinear excess (normalized to its gain at 0 Hz, as the modes' gains are)
    let out = voltage;
    if (!options.noCircuit) {
        const [b0, b1, b2, a1, a2] = circuitDigital(analog);
        out = new Float64Array(length);
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (let t = 0; t < length; t++) {
            const x = voltage[t] / dc;
            const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
            out[t] = y; x2 = x1; x1 = x; y2 = y1; y1 = y;
        }
    }
    for (let t = 0; t < length; t++) { out[t] += linear[t]; }
    // Volts: the pickup's measured transfer, 0.21 V s/m (Zollner Fig. 5.10.7), at low frequencies - the level across
    // notes is physical (the circuit's response is relative to its gain at 0 Hz)
    const samples = new Float32Array(length);
    for (let t = 0; t < length; t++) { samples[t] = transfer * out[t]; }
    return {samples, s, L, modes, 'tension': glideTrack, energy, 'static': {'tension': dT0, 'deflection': pluckDeflection}};
}
