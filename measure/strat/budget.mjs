// The plain strings' loss budget - a diagnosis, not a part. For each plain string's partials:
//
// 1. Its own loss, derived: the air's (the engine's - Stokes's drag on a cylinder) and its bending's - the share of the
//    partial's energy in bending (EI k^2 / T) times the steel's loss angle in bending: Zener's thermoelastic angle (a
//    round wire's bending relaxes by heat flowing across it - one relaxation, tau = d^2 / (13.56 D), the first root of
//    J1', and its strength E alpha^2 T0 / (rho c)) and the steel's other internal friction (the materials literature's
//    range, as Zollner quotes it).
// 2. Zollner's assembled Strats' per-partial decays (zollner-strat-decays) against the model without the terminations'
//    measured tables above 1 kHz (the saddle's, bridgeTable; the nut's, nutTable): what each partial loses beyond the
//    string and Fleischer's joints - the unexplained loss - and what the two tables supply of it, and what remains, by
//    band; and the remainder's shape (its slope against frequency, log - log).
//
// usage: node budget.mjs   -> the tables, printed

import {noteModes, stringConstants, zenerAngle} from '../../lib/instruments/stringModel.js';
import {instrumentPath, readInstrument} from './instrument.mjs';
import {readFileSync} from 'node:fs';

const HERE = new URL('.', import.meta.url).pathname;
const NAMES = ['E4', 'B3', 'G3'];


const inst = readInstrument(instrumentPath('strat'));
const bench = JSON.parse(readFileSync(`${HERE}benchmarks/zollner-strat-decays.json`, 'utf8'));
const setup = inst.with({'off': bench.off ?? []});
const noConstant = setup;
// Steel's internal friction other than the thermoelastic: the instrument's range's ends and its centre
const FRICTION = [inst.spec.parts.plainLoss.constants.plainLossAngle.uncertainty.range[0], inst.value('plainLossAngle'), inst.spec.parts.plainLoss.constants.plainLossAngle.uncertainty.range[1]];

// Zener's thermoelastic angle (the engine's), its strength, and its relaxation frequency
function zener(ix, frequency) {
    const str = stringConstants(inst, ix);
    const density = str.mu / (Math.PI * str.core * str.core / 4);
    const strength = str.E * inst.value('steelExpansion') ** 2 * inst.value('temperature') / (density * inst.value('steelHeatCapacity'));
    const relaxation = 13.56 * inst.value('steelConductivity') / (density * inst.value('steelHeatCapacity')) / (2 * Math.PI * str.core * str.core);
    return {'angle': zenerAngle(inst, str, frequency), strength, relaxation};
}

// ---- 1. The string's own loss, derived, against the air's (the open plain strings, each partial)
console.log('# The plain strings\' loss budget\n');
console.log('## 1. The string\'s own loss: air, and bending (Zener\'s thermoelastic angle, and steel\'s internal friction)\n');
for (const [ix, name] of NAMES.entries()) {
    const str = stringConstants(inst, ix);
    const {strength, relaxation} = zener(ix, 1);
    console.log(`### ${name} (${(inst.value('gauge')[ix] * 1000).toFixed(3)} mm): the thermoelastic relaxation at ${relaxation.toFixed(0)} Hz, its strength ${strength.toExponential(2)}\n`);
    console.log('| f (Hz) | air (1/s) | bending\'s share of the energy | thermoelastic (1/s) | internal friction - its range\'s low / centre / high (1/s) | bending / air |');
    console.log('|---|---|---|---|---|---|');
    const {modes} = noteModes(noConstant, ix, 0, {'lossOnly': 'air'});
    for (const f of [250, 500, 1000, 2000, 4000, 8000]) {
        const mode = modes.filter((m) => m.direction === 'z').reduce((best, m) => (Math.abs(m.frequency - f) < Math.abs(best.frequency - f) ? m : best));
        const share = str.EI * mode.k * mode.k / str.tension;
        const air = mode.losses.air;
        const te = Math.PI * mode.frequency * share * zener(ix, mode.frequency).angle;
        const friction = FRICTION.map((angle) => Math.PI * mode.frequency * share * angle);
        console.log(`| ${mode.frequency.toFixed(0)} | ${air.toFixed(3)} | ${share.toExponential(2)} | ${te.toFixed(4)} | ${friction.map((x) => x.toFixed(4)).join(' / ')} | ${((te + friction[1]) / air * 100).toFixed(1)}% (${((te + friction[2]) / air * 100).toFixed(1)}% at the high end) |`);
    }
    console.log('');
}

// ---- 3. The loss budget against the assembled Strats: the unexplained loss, and what the terminations' measured
// tables supply of it
const base = setup.with({'off': ['nut'], 'overrides': {'bridgeTable': [[1e9, 0]]}});
console.log('## 3. Zollner\'s assembled Strats: the unexplained loss, and what the saddle\'s and the nut\'s measured tables supply\n');
console.log('Each partial (fretboard-normal modes): its measured decay rate (3 ln 10 / 2 / T30) less the model\'s without the tables above 1 kHz (the derived string, Fleischer\'s flat bridge, the neck\'s modes) - the unexplained loss; what the saddle\'s table changes (its loss less the flat bridge\'s) and the nut\'s table adds; and what remains with both. Each band\'s mean (1/s); the neck\'s modes are the model\'s own (no build spread), so a band under about 600 Hz carries the neck\'s error too.\n');
const BANDS = [[600, 1000], [1000, 2000], [2000, 4000], [4000, 8000]];
console.log(`| curve | ${BANDS.map(([lo, hi]) => `${lo / 1000} - ${hi / 1000} kHz: unexplained / saddle / nut / remaining`).join(' | ')} | remaining's slope (log - log, from 600 Hz) |`);
console.log(`|---|${BANDS.map(() => '---|').join('')}---|`);
const decay = (mode) => Object.values(mode.losses).reduce((sum, x) => sum + x, 0);
for (const curve of bench.measured.curves) {
    const zModes = (inst) => new Map(noteModes(inst, curve.string, curve.fret ?? 0).modes.filter((m) => m.direction === 'z').map((m) => [m.n, m]));
    const before = zModes(base), after = zModes(setup);
    const rows = [];
    curve.points.forEach(([frequency, t30], px) => {
        const b = before.get(px + 1), a = after.get(px + 1);
        if (!b || frequency >= 8000) { return; }
        const measured = 3 * Math.LN10 / 2 / t30;
        rows.push({frequency, 'unexplained': measured - decay(b), 'saddle': a.losses.bridge - b.losses.bridge, 'nut': a.losses.neck - b.losses.neck, 'remaining': measured - decay(a)});
    });
    const cell = (lo, hi) => {
        const inBand = rows.filter((r) => r.frequency >= lo && r.frequency < hi);
        if (!inBand.length) { return '-'; }
        const mean = (key) => inBand.reduce((sum, r) => sum + r[key], 0) / inBand.length;
        return ['unexplained', 'saddle', 'nut', 'remaining'].map((key) => mean(key).toFixed(2)).join(' / ');
    };
    const high = rows.filter((r) => r.frequency >= 600 && r.remaining > 0);
    let slope = '-';
    if (high.length >= 3) {
        const xs = high.map((r) => Math.log(r.frequency)), ys = high.map((r) => Math.log(r.remaining));
        const mx = xs.reduce((x, y) => x + y) / xs.length, my = ys.reduce((x, y) => x + y) / ys.length;
        slope = `${(xs.reduce((sum, x, k) => sum + (x - mx) * (ys[k] - my), 0) / xs.reduce((sum, x) => sum + (x - mx) ** 2, 0)).toFixed(2)} (${high.length} of ${rows.filter((r) => r.frequency >= 600).length} positive)`;
    }
    console.log(`| ${curve.label} | ${BANDS.map(([lo, hi]) => cell(lo, hi)).join(' | ')} | ${slope} |`);
}
