// Stage 2: the laboratory benchmarks - the first half of the proof. Each states, before it runs, what the model is
// compared with and what counts as agreement; every one is reported, failing or not. A benchmark whose measurement is
// one of the model's inputs is marked so (a consistency check, not evidence).
//
// usage: node bench.mjs [name ...]  -> its report (and bench.json); names: string, coupling, fret, deadspots, squier,
//        circuit, nonlinear, aperture, magnet, dynamics, inharmonicity, pluck

import {PARTS, partValue} from './parts.mjs';
import {SR, circuitAnalog, circuitResponse, noteModes, renderNote, stringConstants} from './engine.mjs';
import {dB, peakNear, spectrum} from '../dsp.mjs';
import {writeFileSync} from 'node:fs';

const only = process.argv.slice(2);
const report = [];
const NAMES = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
function bench(name, statement, run) {
    if (only.length && !only.includes(name)) { return; }
    console.log(`\n== ${name}: ${statement.compare}\n   agreement: ${statement.agreement}`);
    const result = run();
    console.log(`   ${result.pass === null ? 'INFORMATION' : result.pass ? 'AGREES' : 'DISAGREES'} - ${result.summary}`);
    for (const line of result.lines ?? []) { console.log(`     ${line}`); }
    report.push({name, ...statement, ...result});
}

// Isolated-string Q from the model's loss terms: Q = pi f / sigma
function isolatedQ({mu, EI, tension, d}, f) {
    const eta = partValue('airViscosity'), rho = partValue('airDensity');
    const R = 2 * Math.PI * eta + 2 * Math.PI * d * Math.sqrt(Math.PI * eta * rho * f);
    const sigma = R / (2 * mu) + Math.PI * f * (4 * Math.PI ** 2 * mu * EI * partValue('plainLossAngle') * f * f / tension ** 2 + 1 / partValue('plainDislocationQ'));
    return Math.PI * f / sigma;
}

bench('string', {
    'compare': 'the plain strings\' loss model (air friction, Pate\'s delta = 1e-3 and Q_disl = 5500) against (a) Pate 2014\'s isolated EXL110 G3 (Fig. 5) - an input, a consistency check; (b) Issanchou et al. 2017\'s isolated D\'Addario .017 at 1.002 m, 180.5 N (Fig. 11) - independent; (c) Zollner\'s Stratocaster with new 10-46 strings, open, the plain strings\' T30 per partial (Fig. 7.66) - the model\'s whole guitar, independent',
    'agreement': '(a) within Pate\'s 95% interval, +-250; (b) within Issanchou\'s stated Q error, 25%; (c) T30 within a factor of 1.5 (read from a figure; brand unknown; two makers\' new strings differ 1.75 times on one Strat)'
}, () => {
    const lines = [];
    let pass = true;
    const g3 = {'mu': 1.1e-3, 'EI': 2e11 * 1.71e-15, 'tension': 69.43, 'd': 4.32e-4};
    const pate = [[196, 2100], [300, 2400], [400, 2600], [500, 2800], [600, 3000], [750, 3200], [950, 3400]];
    const a = pate.map(([f, q]) => [f, q, isolatedQ(g3, f)]);
    const passA = a.every(([, q, m]) => Math.abs(m - q) <= 250);
    lines.push(`(a) Pate G3 - f: measured / model Q: ${a.map(([f, q, m]) => `${f}: ${q}/${m.toFixed(0)}`).join(', ')} -> ${passA ? 'agrees' : 'disagrees'}`);
    const iss = {'mu': 1.17e-3, 'tension': 180.5, 'd': 0.43e-3, 'EI': 1.78e-5 * 180.5 * 1.002 ** 2 / Math.PI ** 2};
    const issanchou = [[196, 1850], [392, 1650], [600, 2600], [1200, 3300], [3250, 3900], [7000, 2800]];
    const b = issanchou.map(([f, q]) => [f, q, isolatedQ(iss, f)]);
    const passB = b.every(([, q, m]) => Math.abs(m / q - 1) <= 0.25);
    lines.push(`(b) Issanchou - f: measured / model Q: ${b.map(([f, q, m]) => `${f}: ${q}/${m.toFixed(0)} (${((m / q - 1) * 100).toFixed(0)}%)`).join(', ')} -> ${passB ? 'agrees' : 'disagrees'}`);
    const zollner = {'E4': [6.5, 5, 5, 3, 2.3, 1.7, 1.0], 'B3': [10, 7, 6, 3.5, 2.8, 1.8, 1.0], 'G3': [13, 10, 8, 5, 3.5, 2.3, 1.2]};
    const freqs = [null, 500, 1000, 2000, 3000, 5000, 8000];
    let passC = true;
    for (const [name, t30s] of Object.entries(zollner)) {
        const ix = NAMES.indexOf(name);
        const {modes} = noteModes(ix, 0);
        const z = modes.filter((m) => m.direction === 'z');
        const parts = freqs.map((f, k) => {
            const m = f === null ? z[0] : z.reduce((best, mm) => (Math.abs(mm.frequency - f) < Math.abs(best.frequency - f) ? mm : best));
            const t30 = 30 / (m.sigma * 20 / Math.LN10);
            const ok = t30 / t30s[k] <= 1.5 && t30s[k] / t30 <= 1.5;
            passC &&= ok;
            return `${f ?? 'f0'}: ${t30s[k]}/${t30.toFixed(1)}${ok ? '' : '*'}`;
        });
        lines.push(`(c) Zollner Strat ${name} T30 measured/model (s): ${parts.join(', ')}`);
    }
    pass = passA && passB && passC;
    return {pass, 'summary': `(a) ${passA ? 'agrees' : 'disagrees'}, (b) ${passB ? 'agrees' : 'disagrees'}, (c) ${passC ? 'agrees' : 'disagrees'} (* outside a factor of 1.5)`, lines};
});

bench('coupling', {
    'compare': 'the joints\' coupling (Pate eq. 20 - the engine\'s sigma = T G / L) with Pate 2014\'s own measured conductances at the G3 string\'s 9th and 12th frets (Fig. 8: Re Y_zz 8.83e-4, Re Y_yy 1.83e-2 at the 9th; Re Y_zz 1.78e-2, Re Y_yy 2.71e-4 at the 12th) and the isolated string\'s Q there (Fig. 9: 1900, 2200), against Pate\'s measured Q per direction with a capo (Fig. 9: 9th z 1650, y 450; 12th z 500, y 2000)',
    'agreement': 'within 25% (Pate\'s figure, read approximately; their identification error)'
}, () => {
    const T = 69.43, mu = 1.1e-3, L0 = 0.629;
    const cases = [[9, 'z', 8.83e-4, 1900, 1650], [9, 'y', 1.83e-2, 1900, 450], [12, 'z', 1.78e-2, 2200, 500], [12, 'y', 2.71e-4, 2200, 2000]];
    const lines = [];
    let pass = true;
    for (const [fret, dir, G, q0, measured] of cases) {
        const L = L0 * 2 ** (-fret / 12), f = 196 * 2 ** (fret / 12);
        const sigma = Math.PI * f / q0 + T * G / L;
        const q = Math.PI * f / sigma;
        const ok = Math.abs(q / measured - 1) <= 0.25;
        pass &&= ok;
        lines.push(`fret ${fret} ${dir}: measured Q ${measured}, model ${q.toFixed(0)} (${((q / measured - 1) * 100).toFixed(0)}%)`);
    }
    lines.push('Pate\'s Eq. (20), from its text: 1/Q = 1/Q0 + c^2 rho_L Re Y / (pi L f_n) - the engine\'s sigma = T G / L exactly (c^2 rho_L = T), and the perturbation of an end with an admittance gives it too. Pate reports that Eq. (20) with these data agrees with his measured Q\'s, so a common factor of about 1.8 is most likely in the values read from his Figs. 8 and 9, not in the formula');
    return {pass, 'summary': 'the coupling formula with Pate\'s measured conductances (as read from his figures)', lines};
});

// T30 of a note's energy decay curve (Schroeder), regressed over a range of the curve - from 'from' seconds, the
// curve's first 'depth' dB
function edcT30(samples, from, depth = 25) {
    const start = Math.round(from * SR);
    const energy = new Float64Array(samples.length - start + 1);
    for (let i = samples.length - 1; i >= start; i--) { energy[i - start] = energy[i - start + 1] + samples[i] * samples[i]; }
    const e0 = energy[0];
    const xs = [], ys = [];
    for (let i = 0; i < energy.length - 1; i += 441) {
        const level = 10 * Math.log10(energy[i] / e0);
        if (level < -depth) { break; }
        xs.push(i / SR); ys.push(level);
    }
    const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
    let sxy = 0, sxx = 0;
    for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
    return -30 / (sxy / sxx);
}
function lowPass(samples, cutoff, order = 4) {
    let out = Float64Array.from(samples);
    for (let stage = 0; stage < order / 2; stage++) {
        const q = 1 / (2 * Math.cos(Math.PI * (2 * stage + 1) / (2 * order)));
        const w = Math.tan(Math.PI * cutoff / SR), norm = 1 / (1 + w / q + w * w);
        const b0 = w * w * norm, b1 = 2 * b0, b2 = b0, a1 = 2 * (w * w - 1) * norm, a2 = (1 - w / q + w * w) * norm;
        const next = new Float64Array(out.length);
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (let i = 0; i < out.length; i++) {
            const x = out[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
            next[i] = y; x2 = x1; x1 = x; y2 = y1; y1 = y;
        }
        out = next;
    }
    return out;
}

bench('fret', {
    'compare': 'our guitar\'s G3 T30 per fret (0-22; the pickup\'s signal low-passed at 1 kHz, its energy decay curve from 2 s, regressed - Pate\'s method) against Pate 2014\'s measured T30 per fret on a Les Paul Junior replica (Fig. 12) - a different guitar: its neck\'s modes, and so its dead spots, are its own',
    'agreement': 'the open string and the frets away from either guitar\'s dead spots within 30% of Pate\'s (one model\'s guitars differ 16-77% in their modes\' damping - Pate thesis Table 10.3); a dead spot (T30 under 0.6 of its neighbours\') wherever our neck\'s modes meet the note - its fret need not be Pate\'s 12th'
}, () => {
    const pate = [7.65, 7.23, 7.16, 6.84, 6.93, 6.28, 6.07, 6.65, 6.0, 5.01, 5.0, 3.91, 2.0, 4.22, 3.30, 2.99, 2.39, 2.46, 2.55, 2.01, 1.99, 2.0, 1.70];
    const ours = [];
    for (let fret = 0; fret <= 22; fret++) {
        const {samples} = renderNote(2, fret, 'mf', 'centre', {'seconds': 12});
        ours.push(edcT30(lowPass(samples, 1000), 2));
    }
    const dead = ours.map((t, k) => {
        const nb = [ours[k - 2], ours[k - 1], ours[k + 1], ours[k + 2]].filter((x) => x !== undefined);
        return t < 0.6 * nb.reduce((a, b) => a + b) / nb.length;
    });
    const pateDead = new Set([12]);
    let within = 0, count = 0;
    for (let k = 0; k <= 22; k++) {
        if (dead[k] || pateDead.has(k)) { continue; }
        count += 1;
        if (Math.abs(ours[k] / pate[k] - 1) <= 0.3) { within += 1; }
    }
    const pass = within / count >= 0.8;
    return {pass, 'summary': `${within} of ${count} frets (away from dead spots) within 30% of Pate's; our dead spots at frets ${dead.map((d, k) => (d ? k : null)).filter((k) => k !== null).join(', ') || 'none'}`,
        'lines': [`fret: Pate / ours (s): ${pate.map((t, k) => `${k}: ${t}/${ours[k].toFixed(2)}${dead[k] ? ' DEAD' : ''}`).join(', ')}`], ours};
});

bench('deadspots', {
    'compare': 'our guitar\'s dead spots (each string, frets 0-21; the neck pickup, the whole signal\'s T30 from its energy decay curve - Fleischer\'s broadband level, fitted from the start) against Fleischer & Zwicker 1996\'s dead spots on a Stratocaster SRV (16 named: E2 8; A2 2 5 10 14; D3 4 6 9; G3 1 5 11; B3 2 10; E4 2 6 13) - our neck\'s mode frequencies are Fleischer\'s Strat\'s (an input), its decays are not',
    'agreement': 'at least half of Fleischer\'s dead spots found within a fret on the same string (a dead spot: T30 under 0.7 of the mean of its two neighbours on each side); and the dead spots\' depth (T30 over the higher neighbour\'s) about 0.4-0.5'
}, () => {
    const fleischer = {'E2': [8], 'A2': [2, 5, 10, 14], 'D3': [4, 6, 9], 'G3': [1, 5, 11], 'B3': [2, 10], 'E4': [2, 6, 13]};
    const neckPickup = [0.157, 0.158, 0.160, 0.159, 0.160, 0.158];
    let hits = 0, total = 0, found = 0;
    const depths = [], lines = [];
    for (let ix = 0; ix < 6; ix++) {
        const t30 = [];
        for (let fret = 0; fret <= 21; fret++) {
            const {samples} = renderNote(ix, fret, 'mf', 'centre', {'seconds': ix >= 3 ? 14 : 9, 'pickupAt': neckPickup[ix]});
            t30.push(edcT30(samples, 0.05, 30));
        }
        const dead = [];
        for (let k = 0; k <= 21; k++) {
            const nb = [t30[k - 2], t30[k - 1], t30[k + 1], t30[k + 2]].filter((x) => x !== undefined);
            if (t30[k] < 0.7 * nb.reduce((a, b) => a + b) / nb.length) {
                dead.push(k);
                depths.push(t30[k] / Math.max(t30[k - 1] ?? 0, t30[k + 1] ?? 0));
            }
        }
        found += dead.length;
        for (const k of fleischer[NAMES[ix]]) {
            total += 1;
            if (dead.some((d) => Math.abs(d - k) <= 1)) { hits += 1; }
        }
        lines.push(`${NAMES[ix]}: Fleischer ${fleischer[NAMES[ix]].join(' ')} | ours ${dead.join(' ') || '-'} | T30 ${t30.map((t) => t.toFixed(1)).join(' ')}`);
    }
    depths.sort((a, b) => a - b);
    const depth = depths.length ? depths[depths.length >> 1] : NaN;
    const pass = hits / total >= 0.5 && depth >= 0.3 && depth <= 0.6;
    return {pass, 'summary': `${hits} of ${total} of Fleischer's dead spots found; ours ${found} in all; median depth ${depth.toFixed(2)}`, lines};
});

bench('squier', {
    'compare': 'the joints\' coupling with Fleischer 2006\'s measured conductance at each fret of a Squier\'s D3 string (Abb. 75; frets 0-10) and our D3\'s own losses, against his measured T30 of its first two partials (an assumed .026 string at our tension: the report names no gauge)',
    'agreement': 'within a factor of 1.5 where the conductance is at least 0.002 s/kg (where the coupling, not the string, sets the decay); the others reported'
}, () => {
    const G1 = [0.0003, 0.0015, 0.0076, 0.010, 0.0036, 0.0055, 0.0065, 0.0055, 0.001, 0.0002, 0.0001];
    const T1 = [12, 9.6, 8.3, 6.0, 8.2, 4.6, 2.8, 6.1, 8.1, 9.0, 7.9];
    const G2 = [0.0007, 0.0007, 0.0007, 0.0007, 0.001, 0.001, 0.003, 0.0154, 0.005, 0.0025, 0.006];
    const T2 = [10.6, 11.1, 10.1, 8.7, 8.5, 7.9, 3.4, 1.6, 2.4, 3.6, 4.4];
    const lines = [];
    let ok = 0, n = 0;
    for (let fret = 0; fret <= 10; fret++) {
        const {s, L, modes} = noteModes(3, fret, 'centre', {'lossOnly': 'none'});
        const own = noteModes(3, fret);
        const out = [];
        for (const [partial, G, T] of [[1, G1[fret], T1[fret]], [2, G2[fret], T2[fret]]]) {
            const m = own.modes.find((mm) => mm.n === partial && mm.direction === 'z');
            const stringOnly = m.losses.air + m.losses.internal + m.losses.bridge;
            const sigma = stringOnly + s.tension * G / L;
            const t30 = 30 / (sigma * 20 / Math.LN10);
            const within = t30 / T <= 1.5 && T / t30 <= 1.5;
            if (G >= 0.002) { n += 1; if (within) { ok += 1; } }
            out.push(`partial ${partial}: G ${G}, measured ${T} s, model ${t30.toFixed(1)} s${G >= 0.002 ? (within ? '' : ' *') : ' (G < 0.002)'}`);
        }
        void modes;
        lines.push(`fret ${fret}: ${out.join('; ')}`);
    }
    return {'pass': ok / n >= 0.8, 'summary': `${ok} of ${n} partials where the conductance is at least 0.002 s/kg within a factor of 1.5`, lines};
});

bench('circuit', {
    'compare': 'the pickup\'s circuit (Zollner\'s Strat \'72 equivalent circuit: 5880 Ohm, 2.19 H || 1 MOhm, 133 pF) under the four loads of Zollner\'s laser-vibrometer measurement (Fig. 5.10.7: 330k/0 pF +5 dB at ~9 kHz, 330k/700 pF +9.5 dB at ~3.8 kHz, 110k/700 pF +4.5 dB at ~3.3 kHz, 110k/330 pF +2.6 dB at ~4.2 kHz); and a Strat under Zollner\'s cable loads (Fig. 9.15, the standard 111.4 kOhm with 150 pF more: 1200 pF +5.5 dB at ~2.5 kHz, 600 +4.5 at ~3.3, 300 +3 at ~4.3, 0 pF -3 dB at ~7-8 kHz)',
    'agreement': 'each peak within 1.5 dB and its frequency within 10% (read from figures; the laser measurement includes the aperture, about 1 dB at 10 kHz, and Fig. 9.15\'s pickup may not be the \'72)'
}, () => {
    const peak = (load) => {
        const a = circuitAnalog('centre', load);
        const h0 = Math.hypot(...circuitResponse(a, 0));
        let best = [0, -Infinity];
        for (let f = 100; f <= 20000; f *= 1.002) {
            const level = dB(Math.hypot(...circuitResponse(a, f)) / h0);
            if (level > best[1]) { best = [f, level]; }
        }
        return {'f': best[0], 'level': best[1], 'at': (f) => dB(Math.hypot(...circuitResponse(a, f)) / h0)};
    };
    const cases = [[330e3, 0, 5, 9000], [330e3, 700e-12, 9.5, 3800], [110e3, 700e-12, 4.5, 3300], [110e3, 330e-12, 2.6, 4200],
        [111.4e3, 1350e-12, 5.5, 2500], [111.4e3, 750e-12, 4.5, 3300], [111.4e3, 450e-12, 3, 4300]];
    const lines = [];
    let pass = true;
    for (const [R, C, level, f] of cases) {
        const p = peak({R, C});
        const ok = Math.abs(p.level - level) <= 1.5 && Math.abs(p.f / f - 1) <= 0.1;
        pass &&= ok;
        lines.push(`${(R / 1e3).toFixed(0)}k / ${(C * 1e12).toFixed(0)} pF: measured +${level} dB at ${f} Hz; model ${p.level >= 0 ? '+' : ''}${p.level.toFixed(1)} dB at ${p.f.toFixed(0)} Hz${ok ? '' : ' *'}`);
    }
    const zero = peak({'R': 111.4e3, 'C': 150e-12});
    const level7 = zero.at(7500);
    lines.push(`111k / 150 pF (no cable): measured -3 dB at ~7-8 kHz; model ${level7.toFixed(1)} dB at 7.5 kHz (its peak ${zero.level.toFixed(1)} dB at ${zero.f.toFixed(0)} Hz)`);
    return {pass, 'summary': pass ? 'every peak within 1.5 dB and 10%' : 'not every peak within 1.5 dB and 10%', lines};
});

bench('nonlinear', {
    'compare': 'the pickup\'s flux law (Zollner\'s, Delta = 4.3 mm: the voltage is the velocity times ((Delta + d) / (Delta + d - x))^2) - its second harmonic re its first, for a sinusoidal string motion toward the pole - against Zollner\'s measured grid (Fig. 5.8.3: at 0.4 mm amplitude, d = 0.5 / 2 / 3.5 / 5 mm: -19 / -25 / -27 / -30 dB; at d = 2 mm, amplitude 0.08 / 0.3 / 0.5 / 1.2 mm: -38 / -26 / -21 / -15 dB)',
    'agreement': 'within 3 dB at each point (read from a figure)'
}, () => {
    const second = (a, d) => {
        const G = 4.3e-3 + d, N = 4096;
        let r1 = 0, i1 = 0, r2 = 0, i2 = 0;
        for (let k = 0; k < N; k++) {
            const ph = 2 * Math.PI * k / N;
            const x = a * Math.sin(ph), v = a * Math.cos(ph);
            const e = v * (G / (G - x)) ** 2;
            r1 += e * Math.cos(ph); i1 += e * Math.sin(ph); r2 += e * Math.cos(2 * ph); i2 += e * Math.sin(2 * ph);
        }
        return dB(Math.hypot(r2, i2) / Math.hypot(r1, i1));
    };
    const cases = [[0.4e-3, 0.5e-3, -19], [0.4e-3, 2e-3, -25], [0.4e-3, 3.5e-3, -27], [0.4e-3, 5e-3, -30], [0.08e-3, 2e-3, -38], [0.3e-3, 2e-3, -26], [0.5e-3, 2e-3, -21], [1.2e-3, 2e-3, -15]];
    const lines = [];
    let pass = true;
    for (const [a, d, m] of cases) {
        const v = second(a, d);
        const ok = Math.abs(v - m) <= 3;
        pass &&= ok;
        lines.push(`amplitude ${(a * 1e3).toFixed(2)} mm, d ${(d * 1e3).toFixed(1)} mm: measured ${m} dB, model ${v.toFixed(1)} dB${ok ? '' : ' *'}`);
    }
    return {pass, 'summary': pass ? 'every point within 3 dB' : 'not every point within 3 dB', lines};
});

bench('aperture', {
    'compare': 'the pickup\'s aperture loss (its curve through Zollner\'s 2-mm points - an input) against Zollner\'s Z60 at 3 mm on E2 (-1 dB at 3 kHz, -2 to -3 dB at 5 kHz, -5 to -6.5 dB at 10 kHz) - the window widens about 1 mm on each side at 4 mm, so 3 mm loses a little more than 2 mm',
    'agreement': 'information only: our pickup sits at 2.0-2.4 mm, and this checks the curve\'s shape between and beyond its two points'
}, () => {
    const s = stringConstants(5);
    const c = 2 * s.length * s.f0;
    const ap = partValue('pickupAperture');
    const at = (f) => dB(Math.exp(-(((2 * Math.PI * f / c) / ap.k0) ** ap.power)));
    return {'pass': null, 'summary': `the 2-mm curve on E2: 3 kHz ${at(3000).toFixed(1)} dB, 5 kHz ${at(5000).toFixed(1)} dB, 10 kHz ${at(10000).toFixed(1)} dB, 15 kHz ${at(15000).toFixed(1)} dB - Z60 at 3 mm: -1, -2 to -3, -5 to -6.5`};
});

bench('magnet', {
    'compare': 'our E2 open string\'s fundamental decay - which leaves out the magnet\'s pull - against Zollner\'s measured E2 fundamental without a magnet (Fig. 4.56: 0.70 dB/s; 0.78 at 2.5 mm, 2.0 at 1 mm)',
    'agreement': 'within 30% of 0.70 dB/s (an E2 on a guitar of Zollner\'s; its strings\' make unknown)'
}, () => {
    const {modes} = noteModes(5, 0);
    const z = modes.find((m) => m.n === 1 && m.direction === 'z');
    const rate = z.sigma * 20 / Math.LN10;
    return {'pass': Math.abs(rate / 0.7 - 1) <= 0.3, 'summary': `model ${rate.toFixed(2)} dB/s (air ${(z.losses.air * 8.686).toFixed(2)}, the string's own ${(z.losses.internal * 8.686).toFixed(2)}, bridge ${(z.losses.bridge * 8.686).toFixed(2)}, nut ${(z.losses.neck * 8.686).toFixed(2)})`};
});

// The partials' levels of a rendered note over a window - each partial's energy within half the fundamental of it (a
// hard pluck's tension glides its pitch; a band's energy is the partial's, wherever it glides). The fundamental is
// found first, within 15% of its nominal frequency.
function partialLevels(samples, f0, B, maxF, t0 = 0.05) {
    const size = 16384;
    const mag = spectrum(samples, Math.round(t0 * SR), size, 2);
    const binHz = SR / (2 * size);
    const f1 = peakNear(mag, binHz, f0, 0.15 * f0).frequency;
    const levels = [];
    for (let n = 1; ; n++) {
        const f = n * f1 * Math.sqrt((1 + B * n * n) / (1 + B));
        if (f > maxF) { break; }
        let e = 0;
        for (let k = Math.ceil((f - f1 / 2) / binHz); k <= Math.floor((f + f1 / 2) / binHz); k++) { e += mag[k] * mag[k]; }
        levels.push({n, f, 'level': 10 * Math.log10(e / 3 + 1e-30)});
    }
    return levels;
}

bench('dynamics', {
    'compare': 'our guitar plucked pp and ff (the forces\' centres, 1.5 and 7.5 N, and their bands\' ends), E2 string at the 5th fret, plucked 13 cm from the bridge, the neck pickup - the partials\' levels over 0.05 - 0.42 s - against Zollner Fig. 1.39 (a Strat, the same note and place: ff over pp +7 dB at the fundamental, +39 dB at 4 kHz); and the open B3\'s 8th harmonic against Mohamad et al. 2017 (mf -3 dB, pp -8 dB re ff; their figures\' normalization unstated)',
    'agreement': 'Zollner: the fundamental\'s rise within 3 dB of 7, the 4-kHz partials\' within 6 dB of 39 (read from a figure; one player). Mohamad: information'
}, () => {
    const s = stringConstants(5);
    const f0 = s.f0 * 2 ** (5 / 12);
    const B = s.B * 2 ** (10 / 12);
    const render = (force) => renderNote(5, 5, 'pp', 'centre', {force, 'pluckAt': 0.13, 'pickupAt': 0.158, 'seconds': 0.6}).samples;
    const lines = [];
    const forces = PARTS.pluckForce;
    let pass = true;
    for (const [pp, ff, label] of [[forces.value.pp, forces.value.ff, 'centres'], [forces.band.pp[0], forces.band.ff[1], 'widest'], [forces.band.pp[1], forces.band.ff[0], 'narrowest']]) {
        const a = partialLevels(render(pp), f0, B, 5000), b = partialLevels(render(ff), f0, B, 5000);
        const fund = b[0].level - a[0].level;
        const high = b.map((p, k) => [p.f, p.level - a[k].level]).filter(([f]) => f >= 3500 && f <= 4500).map(([, d]) => d);
        const at4k = high.reduce((x, y) => x + y, 0) / high.length;
        const ok = Math.abs(fund - 7) <= 3 && Math.abs(at4k - 39) <= 6;
        if (label === 'centres') { pass = ok; }
        lines.push(`${label} (${pp} N, ${ff} N): ff over pp at the fundamental ${fund.toFixed(1)} dB (Zollner +7), at 3.5-4.5 kHz ${at4k.toFixed(1)} dB (Zollner +39)`);
    }
    const sb = stringConstants(1);
    const b3 = {};
    for (const dyn of ['pp', 'mf', 'ff']) {
        const levels = partialLevels(renderNote(1, 0, dyn, 'centre', {'seconds': 0.6}).samples, sb.f0, sb.B, 2200);
        b3[dyn] = levels[7].level;
    }
    lines.push(`Mohamad: the open B3's 8th harmonic re ff - mf ${(b3.mf - b3.ff).toFixed(1)} dB (measured -3), pp ${(b3.pp - b3.ff).toFixed(1)} dB (measured -8)`);
    return {pass, 'summary': pass ? 'the centres agree' : 'the centres disagree', lines};
});

bench('inharmonicity', {
    'compare': 'our strings\' B (their stiffness: Grimes\'s measured moduli; the wound strings\' cores from them) against Barbancho et al. 2012\'s measured averages for electric guitars (Table II: E4 1.50e-5, B3 5.02e-5, G3 8.27e-5, D3 5.30e-5, A2 9.04e-5, E2 1.56e-4; several guitars, strings unnamed)',
    'agreement': 'within 50% (Barbancho: "larger differences can be found among different models of electric guitars"; the sets\' gauges unknown, and B goes as the gauge squared)'
}, () => {
    const barbancho = [1.50e-5, 5.02e-5, 8.27e-5, 5.30e-5, 9.04e-5, 1.56e-4];
    const lines = [];
    let pass = true;
    for (let ix = 0; ix < 6; ix++) {
        const B = stringConstants(ix).B;
        const ok = Math.abs(B / barbancho[ix] - 1) <= 0.5;
        pass &&= ok;
        lines.push(`${NAMES[ix]}: measured ${barbancho[ix].toExponential(2)}, model ${B.toExponential(2)} (${((B / barbancho[ix] - 1) * 100).toFixed(0)}%)`);
    }
    return {pass, 'summary': pass ? 'every string within 50%' : 'not every string within 50%', lines};
});

bench('pluck', {
    'compare': 'the pluck at its centre (9 cm, 3.5 N) against Zollner 1.5.1: "about 6 - 10 cm from the bridge, with a lateral stiffness of about 1000 - 2000 N/m ... a typical displacement of 2 mm, the potential excitation energy will be around 2 - 4 mWs"',
    'agreement': 'information: the string\'s stiffness at the pluck point, and the displacement and the energy at each dynamic\'s force'
}, () => {
    const lines = [];
    for (let ix = 0; ix < 6; ix++) {
        const s = stringConstants(ix), x = partValue('pluckPosition');
        const k = s.tension * s.length / (x * (s.length - x));
        const forces = partValue('pluckForce');
        lines.push(`${NAMES[ix]}: stiffness ${k.toFixed(0)} N/m; ${['pp', 'mf', 'ff'].map((d) => `${d} ${(1e3 * forces[d] / k).toFixed(1)} mm, ${(1e3 * forces[d] ** 2 / (2 * k)).toFixed(1)} mJ`).join('; ')}`);
    }
    return {'pass': null, 'summary': 'the pluck\'s stiffness, displacement, and energy', lines};
});

writeFileSync(new URL('bench.json', import.meta.url), JSON.stringify(report, null, 1));
