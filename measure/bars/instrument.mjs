// A research tool (see measure/README.md - the voiced instruments' pipeline is voice.mjs, which doesn't need it):
// structure.mjs uses its pieces to compute an instrument's structure. Its round-4 additions - the finite resonator box
// and its walls' losses, the hammer that's caught, the microphones' envelopes - have not been run for a score against a
// recording.
//
// A modeled instrument of struck steel bars - each note's bar, its supports, its strike, its radiation, and (for an
// instrument that has them) its resonator, from the constants (constants.mjs) and the instrument's own (bdata.mjs). Its
// result is each note's model (its modes, their losses, and its hits - each hit's tones and noise), in the mallets' form.
// Nothing here is measured from a recording, or fitted to one.
import {bendingModes, forceSpectrum, longitudinalModes, radiatedPower, strike, torsionalModes, tunedLength} from './bar.mjs';
import {cachedImpedances, parity} from './bem.mjs';

const ELEMENTS = 50;
const dB = (x) => 10 * Math.log10(x);
const DB_PER_NEPER = 20 * Math.log10(Math.E);
const bandCenter = (band) => 25 * 2 ** (band / 3);
const noteFrequency = (note) => 440 * 2 ** ((note - 69) / 12);
// a boundary element solve's panels - 4 mm, or a sixth of a wavelength
const panelSize = (frequency, c0) => Math.min(0.004, c0 / frequency / 6);

/**
 * The microphones - for scoring only (each tone's level there, beside its radiated power's): a close one, 29 cm from
 * the bar's center (15 cm along it, 15 cm toward the player, 20 cm above), and one a meter off in the same direction, at
 * 45 degrees up - both off the bar's symmetry planes, in a free field. Fixed before any score, and never moved for one.
 */
export const MICROPHONES = {'close': (L) => [L / 2 + 0.15, 0.15, 0.2], 'far': (L) => [L / 2 + 0.5, 0.5, 0.7071]};
const micPoints = (L) => Object.values(MICROPHONES).map((at) => at(L));
const amplitude2 = ([re, im]) => re * re + im * im;


/** A bar mode's radiation, at a modal velocity of 1 - its power (W), and its pressure at each microphone */
function modeRadiation(geometry, shape, frequency, size) {
    const symmetry = {'x': parity(shape, geometry.length), 'y': 1};
    const {impedances: [[z]], fields: [pressures]} = cachedImpedances(geometry, frequency, size, symmetry, [{'bar': shape}], micPoints(geometry.length));
    return {'power': z[0] / 2, pressures};
}


// A mode's thermoelastic loss factor (Zener) - its relaxation across the bar's depth
export function thermoelasticLoss(material, thermal, thickness, frequency) {
    const {alpha, conductivity, heat, temperature} = thermal;
    const strength = material.E * alpha * alpha * temperature / (material.rho * heat);
    const relaxation = thickness ** 2 / (Math.PI ** 2 * conductivity / (material.rho * heat));
    const wt = 2 * Math.PI * frequency * relaxation;
    return strength * wt / (1 + wt * wt);
}


// The zero of a function between low and high, by bisection
export function bisect(fn, low, high) {
    for (let iteration = 0; iteration < 60; iteration++) {
        const middle = (low + high) / 2;
        [low, high] = Math.sign(fn(middle)) === Math.sign(fn(low)) ? [middle, high] : [low, middle];
    }
    return (low + high) / 2;
}


// The felt supports' springs - a strip under each of the fundamental's nodes, its stiffness spread over its breadth
function supportSprings(spec, bar, nodes) {
    const {support} = spec;
    const weight = bar.rho * bar.width * bar.thickness * bar.length * 9.81;
    const stiffness = support.stiffness(weight / nodes.length, bar.width);
    const points = 5;
    return nodes.flatMap((node) => Array.from({'length': points}, (_, i) => ({
        'x': node + (i - (points - 1) / 2) * support.breadth / points,
        'k': stiffness / points
    })));
}


// The bar's modes on its supports - its length cut so that its fundamental, free, is its note (the felt moves it by
// hundredths of a cent), and its modes free (for their radiation - the felt changes their shapes by less) and mounted
function mountedBar(spec, note) {
    const frequency = noteFrequency(note);
    const bar = {...spec.material, ...spec.section(note), 'length': 0};
    bar.length = tunedLength(bar, frequency, ELEMENTS);
    const free = bendingModes(bar, ELEMENTS);
    const fundamental = free.filter((mode) => mode.frequency > 0)[0].shape;
    const nodes = [bisect(fundamental, 0, bar.length / 2), bisect(fundamental, bar.length / 2, bar.length)];
    const springs = supportSprings(spec, bar, nodes);
    const modes = bendingModes(bar, ELEMENTS, springs);
    return {frequency, bar, nodes, springs, modes, free};
}


/** The modeled radiation of a sphere moving at velocity U - its power over U^2 / 2 (Morse: an oscillating sphere) */
export function sphereResistance(air, radius, frequency) {
    const ka = 2 * Math.PI * frequency / air.c0 * radius;
    return air.rho0 * air.c0 * (4 * Math.PI * radius * radius / 3) * ka ** 4 / (4 + ka ** 4);
}


// The roots of a real polynomial (its coefficients, highest first) - Durand-Kerner, in complex numbers
function polynomialRoots(coefficients) {
    const n = coefficients.length - 1;
    const a = coefficients.map((c) => c / coefficients[0]);
    const mul = ([ar, ai], [br, bi]) => [ar * br - ai * bi, ar * bi + ai * br];
    const div = ([ar, ai], [br, bi]) => { const d = br * br + bi * bi; return [(ar * br + ai * bi) / d, (ai * br - ar * bi) / d]; };
    const scale = Math.max(...a.slice(1).map((c, i) => Math.abs(c) ** (1 / (i + 1))));
    let roots = Array.from({'length': n}, (_, i) => mul([scale, 0], [Math.cos(0.4 + 2 * Math.PI * i / n), Math.sin(0.4 + 2 * Math.PI * i / n)]));
    for (let iteration = 0; iteration < 2000; iteration++) {
        roots = roots.map((root, i) => {
            let value = [1, 0];
            for (let k = 1; k <= n; k++) { value = mul(value, root); value = [value[0] + a[k], value[1]]; }
            let denominator = [1, 0];
            roots.forEach((other, j) => { if (j !== i) { denominator = mul(denominator, [root[0] - other[0], root[1] - other[1]]); } });
            const step = div(value, denominator);
            return [root[0] - step[0], root[1] - step[1]];
        });
    }
    return roots;
}


// Solve a small dense complex system
function complexSolve(matrix, rhs) {
    const n = rhs.length;
    const a = matrix.map((row, i) => [...row.map((x) => [...x]), [...rhs[i]]]);
    const mul = ([ar, ai], [br, bi]) => [ar * br - ai * bi, ar * bi + ai * br];
    const div = ([ar, ai], [br, bi]) => { const d = br * br + bi * bi; return [(ar * br + ai * bi) / d, (ai * br - ar * bi) / d]; };
    for (let col = 0; col < n; col++) {
        let pivot = col;
        for (let row = col + 1; row < n; row++) { if (Math.hypot(...a[row][col]) > Math.hypot(...a[pivot][col])) { pivot = row; } }
        [a[col], a[pivot]] = [a[pivot], a[col]];
        for (let row = col + 1; row < n; row++) {
            const f = div(a[row][col], a[col][col]);
            for (let k = col; k <= n; k++) { const t = mul(f, a[col][k]); a[row][k] = [a[row][k][0] - t[0], a[row][k][1] - t[1]]; }
        }
    }
    const x = Array(n);
    for (let row = n - 1; row >= 0; row--) {
        let s = a[row][n];
        for (let k = row + 1; k < n; k++) { const t = mul(a[row][k], x[k]); s = [s[0] - t[0], s[1] - t[1]]; }
        x[row] = div(s, a[row][row]);
    }
    return x;
}


/**
 * A box's walls' losses at a frequency, as a resistance on its plug (N s/m) - the power its walls take from its air at a
 * uniform pressure p (the plug's displacement x makes p = rho0 c0^2 S x / V), as P = R |dx/dt|^2 / 2:
 *
 * - the air's boundary layers on the walls - its thermal one (the walls hold their temperature, so the air near them is
 *   compressed isothermally - a compliance's loss factor (gamma - 1) delta_t A / (2 V), delta_t its thermal depth)
 * - the walls' vibration - each wall a thin orthotropic wooden plate (its grain along its longer side), simply supported
 *   at its edges, driven by the box's uniform pressure: its odd-odd modes, each a damped oscillator (its wood's loss
 *   factor), and the power they take, (omega / 2) sum |F_mn|^2 / M_mn eta w_mn^2 / ((w_mn^2 - w^2)^2 + eta^2 w_mn^4)
 *   (the power its vibration radiates outward is a part of it, and a small one, left in)
 *
 * @returns {Object} {thermal, panels - each a resistance}
 */
export function wallLosses(air, walls, inner, area, volume, frequency) {
    const omega = 2 * Math.PI * frequency;
    const pressurePerVelocity = air.rho0 * air.c0 ** 2 * area / (omega * volume);
    const innerArea = 2 * (inner.length * inner.width + inner.length * inner.depth + inner.width * inner.depth);
    const deltaT = Math.sqrt(2 * air.conductivity / (air.rho0 * air.heat * omega));
    const thermalLoss = (air.gamma - 1) * deltaT * innerArea / (2 * volume);
    const stiffness = air.rho0 * air.c0 ** 2 * area * area / volume;
    const thermal = stiffness * thermalLoss / omega;
    // each wall - two of each size, the top's less its slot (a small part - left in)
    const {wood, thickness: h} = walls;
    const plate = (a, b) => {
        // a is along the grain
        const [L, W] = a >= b ? [a, b] : [b, a];
        const d = (E) => E * h ** 3 / 12;
        const [D1, D2] = [d(wood.EL) / (1 - wood.nuLR * wood.nuLR * wood.ER / wood.EL), d(wood.ER) / (1 - wood.nuLR * wood.nuLR * wood.ER / wood.EL)];
        const D3 = D1 * wood.nuLR * wood.ER / wood.EL + 2 * wood.GLR * h ** 3 / 12;
        const mass = wood.rho * h * L * W / 4;
        let power = 0;
        for (let m = 1; m <= 41; m += 2) {
            for (let n = 1; n <= 41; n += 2) {
                const [km, kn] = [m * Math.PI / L, n * Math.PI / W];
                const wmn2 = (D1 * km ** 4 + 2 * D3 * km * km * kn * kn + D2 * kn ** 4) / (wood.rho * h);
                const force = L * W * 4 / (Math.PI * Math.PI * m * n);
                power += force * force / mass * wood.loss * wmn2 / ((wmn2 - omega * omega) ** 2 + (wood.loss * wmn2) ** 2);
            }
        }
        // the power at a unit pressure is (omega / 2) power, so the resistance on the plug is 2 P / |v|^2
        return omega * power * pressurePerVelocity ** 2;
    };
    const panels = 2 * plate(inner.length, inner.width) + 2 * plate(inner.length, inner.depth) + 2 * plate(inner.width, inner.depth);
    return {thermal, panels};
}


/**
 * The bar's fundamental coupled to its resonator - a closed wooden box under the bar, its mouth a slot in its top (a
 * Helmholtz resonator): the bar's mode and the slot's air plug, coupled through the air around them (the boundary element
 * method's impedances - the bar and the box's outside, the radiation's, and the air's added mass), with the plug's own
 * mass (its neck's, and its inner end's), the box's air's stiffness, and their losses (the neck's viscous boundary layer,
 * and the box's walls' - see wallLosses). The box's volume is set so that the plug resonates at the resonator's tuning (its
 * maker's - see constants.mjs). The two coupled modes ring after the strike - the bar's velocity, its resonator's still
 * air.
 *
 * @returns {Object} {resonator (its dimensions and losses), modes: [{frequency, fade, power (W at the bar's modal velocity
 *     of 1, at its start)}], envelope (the radiated power, every 10 ms for 3 s), and each microphone's envelope (its
 *     pressure's amplitude squared)}
 */
function coupledResonator(spec, bar, mode, modeLoss, frequency) {
    const {air, resonator: res} = spec;
    const omega = 2 * Math.PI * mode.frequency;
    const tuned = res.tuning(frequency);
    const omegaTuned = 2 * Math.PI * tuned;
    const mouth = res.mouth(bar);
    const area = mouth.length * mouth.width;
    const top = -bar.thickness / 2 - res.gap;
    const size = Math.min(panelSize(mode.frequency, air.c0), mouth.width / 4);
    const coarse = Math.min(0.01, air.c0 / mode.frequency / 6);
    // the box's outside - its outer size from its inner volume and its walls; its volume from its tuning, which depends on
    // the plug's outer mass, which depends a little on the box's depth: solved twice, the second time at the first's volume
    const solve = (volume) => {
        const box = res.box(bar, volume);
        const geometry = {'length': bar.length, 'width': bar.width, 'depth': bar.thickness, 'plane': null, mouth,
            'box': {'length': box.outer.length, 'width': box.outer.width, 'depth': box.outer.depth, top, 'panel': coarse}};
        const {impedances, fields} = cachedImpedances(geometry, mode.frequency, size, {'x': 1, 'y': 1},
            [{'bar': mode.shape, 'mouth': 0}, {'bar': () => 0, 'mouth': 1}], micPoints(bar.length));
        return {box, 'z': impedances, fields};
    };
    // the plug's inner end - a piston into the box, as into a half space: its added mass
    const inner = cachedImpedances({'length': bar.length, 'width': bar.width, 'depth': bar.thickness, 'plane': -100, mouth},
        mode.frequency, size, {'x': 1, 'y': 1}, [{'bar': () => 0, 'mouth': 1}]);
    const innerMass = -inner[0][0][1] / omega;
    const neckMass = air.rho0 * area * res.neck;
    const plugMass = neckMass + innerMass;
    const volumeFor = (z) => {
        const outerMass = -z[1][1][1] / omega;
        // the box's air's stiffness, rho0 c0^2 S^2 / V, sets the plug's resonance at its tuning
        return air.rho0 * air.c0 ** 2 * area * area / (omegaTuned * omegaTuned * (plugMass + outerMass));
    };
    const first = solve(res.box(bar, null).volume);
    const volume = volumeFor(first.z);
    const {box, z, fields} = solve(volume);
    const outerMass = -z[1][1][1] / omega;
    const stiffness = air.rho0 * air.c0 ** 2 * area * area / volume;
    // losses: the neck's viscous boundary layer (its walls' shear, sqrt(omega rho0 mu / 2) per unit area), and the box's
    // walls' (wallLosses)
    const perimeter = 2 * (mouth.length + mouth.width);
    const viscous = perimeter * res.neck * Math.sqrt(omega * air.rho0 * air.mu / 2);
    const walls = wallLosses(air, res.walls, box.inner, area, volume, mode.frequency);
    const wall = walls.thermal + walls.panels;
    // the 2x2 system - mass, damping, stiffness - in the bar's modal coordinate and the plug's displacement (up)
    const M = [[1 - z[0][0][1] / omega, -z[0][1][1] / omega], [-z[1][0][1] / omega, plugMass + outerMass]];
    const C = [[omega * modeLoss + z[0][0][0], z[0][1][0]], [z[1][0][0], viscous + wall + z[1][1][0]]];
    const K = [[omega * omega, 0], [0, stiffness]];
    const entry = (i, j) => [M[i][j], C[i][j], K[i][j]];
    const polyMul = (p, q) => { const r = Array(p.length + q.length - 1).fill(0); p.forEach((x, i) => q.forEach((y, j) => { r[i + j] += x * y; })); return r; };
    const det = polyMul(entry(0, 0), entry(1, 1)).map((x, i) => x - polyMul(entry(0, 1), entry(1, 0))[i]);
    const roots = polynomialRoots(det);
    const at = (lambda, [m, c, k]) => {
        const [lr, li] = lambda;
        return [m * (lr * lr - li * li) + c * lr + k, m * 2 * lr * li + c * li];
    };
    const vectors = roots.map((lambda) => {
        const a01 = at(lambda, entry(0, 1));
        const a00 = at(lambda, entry(0, 0));
        return [[-a01[0], -a01[1]], a00];
    });
    const mul = ([ar, ai], [br, bi]) => [ar * br - ai * bi, ar * bi + ai * br];
    // the state after the strike: the bar moving (its modal velocity 1), its resonator's air still
    const matrix = [0, 1, 2, 3].map((row) => roots.map((lambda, k) => (row < 2 ? vectors[k][row] : mul(lambda, vectors[k][row - 2]))));
    const c = complexSolve(matrix, [[0, 0], [0, 0], [1, 0], [0, 0]]);
    const R = [[z[0][0][0], z[0][1][0]], [z[1][0][0], z[1][1][0]]];
    const power = (velocity) => 0.5 * (velocity[0][0] ** 2 + velocity[0][1] ** 2) * R[0][0] +
        0.5 * (velocity[1][0] ** 2 + velocity[1][1] ** 2) * R[1][1] +
        (velocity[0][0] * velocity[1][0] + velocity[0][1] * velocity[1][1]) * R[0][1];
    // a microphone's pressure amplitude squared - the bar's and the plug's pressures there, at their velocities
    const atMic = (m) => (velocity) => amplitude2([0, 1].reduce((sum, i) => {
        const p = mul(fields[i][m], velocity[i]);
        return [sum[0] + p[0], sum[1] + p[1]];
    }, [0, 0]));
    const modes = roots.map((lambda, k) => ({lambda, 'velocity': vectors[k].map((v) => mul(mul(lambda, c[k]), v))}))
        .filter(({lambda}) => lambda[1] > 0)
        .map(({lambda, velocity}) => {
            // the pair's real oscillation's velocity amplitude is twice the root's
            const real = velocity.map(([re, im]) => [2 * re, 2 * im]);
            return {
                'frequency': lambda[1] / (2 * Math.PI), 'fade': DB_PER_NEPER * lambda[0], 'power': power(real),
                'mics': fields[0].map((_, m) => atMic(m)(real)), 'plug': Math.hypot(...real[1]) / Math.hypot(...real[0])
            };
        });
    // the radiated power's envelope, and each microphone's - the two pairs together, with their beating
    const envelope = [];
    const micEnvelopes = fields[0].map(() => []);
    for (let ix = 0; ix < 300; ix++) {
        const t = ix * 0.01;
        // a real signal's mean-square power over a cycle: its positive-frequency part's
        const positive = [[0, 0], [0, 0]];
        roots.forEach((lambda, k) => {
            if (lambda[1] <= 0) { return; }
            const growth = Math.exp(lambda[0] * t);
            const turn = [Math.cos((lambda[1] - omega) * t) * growth, Math.sin((lambda[1] - omega) * t) * growth];
            const v = vectors[k].map((x) => mul(mul(mul(lambda, c[k]), x), turn));
            for (let i = 0; i < 2; i++) { positive[i][0] += 2 * v[i][0]; positive[i][1] += 2 * v[i][1]; }
        });
        envelope.push(power(positive));
        micEnvelopes.forEach((list, m) => list.push(atMic(m)(positive)));
    }
    return {
        'resonator': {
            'mouth': [mouth.length, mouth.width], 'gap': res.gap, 'neck': res.neck, volume, 'tuning': tuned,
            'inner': [box.inner.length, box.inner.width, box.inner.depth], 'massNeck': neckMass, 'massInner': innerMass,
            'massOuter': outerMass, viscous, 'thermal': walls.thermal, 'panels': walls.panels, 'radiation': z[1][1][0], frequency
        },
        modes, envelope, micEnvelopes
    };
}


// A tone's two fades from a power envelope (dB, every "step" seconds) - its first fade over its first 50 ms, its knee
// where a line from there meets its later fade's line, fitted (least squares) - our simulation's, not a recording's
function twoFades(envelope, step) {
    const levels = envelope.map((p) => 10 * Math.log10(p));
    const line = (from, to) => {
        const xs = [];
        const ys = [];
        for (let i = from; i < to; i++) { xs.push(i * step); ys.push(levels[i]); }
        const mx = xs.reduce((a, b) => a + b) / xs.length;
        const my = ys.reduce((a, b) => a + b) / ys.length;
        let [sxy, sxx] = [0, 0];
        xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; });
        const slope = sxy / sxx;
        return {slope, 'intercept': my - slope * mx};
    };
    const first = line(0, 6);
    const last = line(Math.floor(envelope.length / 2), envelope.length);
    const knee = Math.max(0, (last.intercept - first.intercept) / (first.slope - last.slope));
    return {'level': first.intercept, 'fade1': first.slope, knee, 'fade2': last.slope, 'level2': last.intercept};
}


/**
 * Model a note - its bar on its supports, its modes and their losses, its strike at each dynamic, and its hits' tones
 * and noise
 */
export function modelNote(spec, note) {
    const {air, material, thermal} = spec;
    const {frequency, bar, nodes, springs, modes, free} = mountedBar(spec, note);
    // its rigid modes, on their felt - the two whose shapes are most nearly straight (a free bar's rigid motion; a long,
    // thin bar's bounce on its felt can fall near its fundamental, and the two mix)
    const straightness = modes.map((mode) => {
        const xs = Array.from({'length': 41}, (_, i) => i * bar.length / 40);
        const ys = xs.map(mode.shape);
        const mx = xs.reduce((a, b) => a + b) / xs.length;
        const my = ys.reduce((a, b) => a + b) / ys.length;
        let [sxy, sxx, syy] = [0, 0, 0];
        xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; syy += (ys[i] - my) ** 2; });
        const residual = ys.reduce((sum, y, i) => sum + (y - my - sxy / sxx * (xs[i] - mx)) ** 2, 0);
        return 1 - residual / (syy + my * my * xs.length);
    });
    const rigidIndexes = straightness.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).slice(0, 2).map(([, i]) => i).sort((a, b) => a - b);
    const rigid = rigidIndexes.map((i) => modes[i]);
    const elastic = modes.filter((_, i) => !rigidIndexes.includes(i));
    // the order the rest of the model uses - the rigid modes first, then the elastic ones, lowest first (as the free
    // bar's)
    modes.splice(0, modes.length, ...rigid, ...elastic);
    const at = spec.strikeAt * bar.length;
    const geometry = {'length': bar.length, 'width': bar.width, 'depth': bar.thickness, 'plane': null, 'mouth': null};

    // Each mode's radiated power at a modal velocity of 1 - the bar in free air, by the boundary element method
    // (each elastic mode's free mode's - the rigid modes, on their felt, are the free bar's rigid shapes at their own
    // frequencies)
    const radiation = modes.map((mode, ix) => {
        if (mode.frequency >= spec.toneMax) { return {'power': 0, 'pressures': micPoints(bar.length).map(() => [0, 0])}; }
        const shape = ix < 2 ? mode.shape : free[ix].shape;
        const f = ix < 2 ? mode.frequency : free[ix].frequency;
        return modeRadiation(geometry, shape, f, panelSize(f, air.c0));
    });
    const radiated = radiation.map((r) => r.power);

    // Each mode's losses - the steel's, the thermoelastic, the radiation's (its radiated power over its energy, at a
    // modal velocity of 1), and the supports' (the felt's loss factor, times the share of the mode's energy that's the
    // felt's: its springs' energy over the mode's)
    const losses = modes.map((mode, ix) => {
        const omega = 2 * Math.PI * mode.frequency;
        const radiation = radiated[ix] / (omega / 2);
        const feltShare = springs.reduce((sum, {x, k}) => sum + k * mode.shape(x) ** 2, 0) / (omega * omega);
        return {
            'steel': spec.steelLoss, 'thermoelastic': thermoelasticLoss(material, thermal, bar.thickness, mode.frequency),
            radiation, 'support': spec.support.lossRatio(mode.frequency) * feltShare, feltShare
        };
    });
    const loss = (ix) => losses[ix].steel + losses[ix].thermoelastic + losses[ix].radiation + losses[ix].support;

    // The fundamental and its resonator, coupled
    const coupled = spec.resonator ? coupledResonator(spec, bar, free[2], loss(2), frequency) : null;

    // The bar's recoil during the contact - its rigid motion on its felt (well above its felt's resonance, its mass's),
    // per unit of the force's impulse at each frequency: its symmetric part (its bounce) and its antisymmetric (its rock)
    const freeRigid = free.slice(0, 2);
    const translate = (x) => freeRigid.reduce((sum, mode) => sum + (mode.shape(x) + mode.shape(bar.length - x)) / 2 * mode.shape(at), 0);
    const rock = (x) => freeRigid.reduce((sum, mode) => sum + (mode.shape(x) - mode.shape(bar.length - x)) / 2 * mode.shape(at), 0);
    // - its radiation by the boundary element method at every third band from 400 Hz, between them by their logarithms,
    // and below 400 Hz as a compact body's (a bounce is a dipole, its power at a velocity rising as f^4; a rock is a
    // quadrupole's, as f^6)
    const solved = [12, 15, 18, 21, 24, 27, 29].map((band) => {
        const f = bandCenter(band);
        return [band, ...[translate, rock].map((shape, ix) => {
            const [[zz]] = cachedImpedances(geometry, f, panelSize(f, air.c0), {'x': ix === 0 ? 1 : -1, 'y': 1}, [{'bar': shape}]);
            return Math.log(zz[0] / 2);
        })];
    });
    const recoilPower = (band) => {
        if (band <= 12) {
            const [, t, r] = solved[0];
            const octaves = (band - 12) / 3;
            return Math.exp(t + 4 * octaves * Math.LN2) + Math.exp(r + 6 * octaves * Math.LN2);
        }
        const ix = solved.findIndex(([b]) => b >= band);
        const [[b0, t0, r0], [b1, t1, r1]] = [solved[ix - 1], solved[ix]];
        const w = (band - b0) / (b1 - b0);
        return Math.exp(t0 + w * (t1 - t0)) + Math.exp(r0 + w * (r1 - r0));
    };
    const bands = [];
    for (let band = 0; band <= 29; band++) {
        const f = bandCenter(band);
        const [low, high] = [f * 2 ** (-1 / 6), f * 2 ** (1 / 6)];
        bands.push({band, 'width': high - low, 'points': Array.from({'length': 12}, (_, i) => low * (high / low) ** ((i + 0.5) / 12)), 'recoil': recoilPower(band)});
    }

    // The mallet
    const mallet = spec.mallet(note);
    const malletModes = mallet.modes;

    const hits = spec.speeds.map((speed) => {
        const contact = strike(modes, at, mallet.strike(speed), modes.map((_, ix) => loss(ix)), mallet.loss);

        // The tones - each audible mode's radiated power after the contact, as a sinusoid's level at a meter (diffuse)
        const tones = [];
        const toneLevel = (power) => dB(2 * power * air.rho0 * air.c0 / (4 * Math.PI));
        // a tone's level at each microphone - its pressure's amplitude there (dB), for scoring
        const micLevels = (a2) => a2.map((x) => dB(x));
        modes.forEach((mode, ix) => {
            if (mode.frequency >= spec.toneMax) { return; }
            const velocity = contact.velocities[contact.modes.indexOf(mode)];
            const kind = ix < 2 ? 'bar on its felt' : 'bar';
            if (coupled && ix === 2) {
                // the fundamental, with its resonator - its two coupled modes, near each other, as one tone with two
                // fades (their radiated power's envelope), or apart, as two
                const [a, b] = coupled.modes;
                if (Math.abs(Math.log(a.frequency / b.frequency)) < 0.01) {
                    const fit = twoFades(coupled.envelope, 0.01);
                    const strongest = a.power > b.power ? a : b;
                    // a tone starts at its loudest - a resonator that builds up (its first fade a rise) starts at its
                    // later fade's line, its build-up left out
                    const tone = fit.fade1 < 0 ?
                        {'level': fit.level, 'fade': fit.fade1, 'knee': fit.knee, 'fade2': fit.fade2} :
                        {'level': fit.level2, 'fade': fit.fade2, 'knee': 0, 'fade2': fit.fade2};
                    const mics = coupled.micEnvelopes.map((list) => {
                        const micFit = twoFades(list, 0.01);
                        return micFit.fade1 < 0 ? {'level': micFit.level, 'fade': micFit.fade1} : {'level': micFit.level2, 'fade': micFit.fade2};
                    });
                    tones.push({'ratio': strongest.frequency / frequency, ...tone, 'level': toneLevel(velocity ** 2 * 10 ** (tone.level / 10)),
                        'rise': fit.fade1 >= 0 ? fit.knee : 0, 'kind': 'bar and resonator',
                        'mics': mics.map((m) => dB(velocity ** 2) + m.level), 'micFades': mics.map((m) => m.fade)});
                } else {
                    for (const m of coupled.modes) {
                        tones.push({'ratio': m.frequency / frequency, 'level': toneLevel(velocity ** 2 * m.power), 'fade': m.fade, 'knee': 0, 'fade2': m.fade, kind: 'bar and resonator',
                            'mics': micLevels(m.mics.map((x) => velocity ** 2 * x)), 'micFades': m.mics.map(() => m.fade)});
                    }
                }
                return;
            }
            const power = velocity ** 2 * radiated[ix];
            const fade = -DB_PER_NEPER * Math.PI * mode.frequency * loss(ix);
            tones.push({'ratio': mode.frequency / frequency, 'level': toneLevel(power), fade, 'knee': 0, 'fade2': fade, kind,
                'mics': micLevels(radiation[ix].pressures.map((p) => velocity ** 2 * amplitude2(p))), 'micFades': radiation[ix].pressures.map(() => fade)});
        });

        // The mallet's ringing - its shaft's modes (its rod's radiation, and its head's)
        malletModes.forEach((mode, j) => {
            if (mode.frequency === 0 || mode.frequency >= spec.toneMax) { return; }
            const amplitude = contact.mallet[j];
            const power = amplitude ** 2 * (mallet.radiation(mode) + 0.5 * mode.at ** 2 * sphereResistance(air, mallet.headRadius, mode.frequency));
            const fade = -DB_PER_NEPER * Math.PI * mode.frequency * (mallet.loss[j] + mallet.radiation(mode) / (Math.PI * mode.frequency));
            // at a microphone, as a compact source's - its power spread evenly over a sphere (the shaft's directivity left out)
            const mics = micPoints(bar.length).map(([x, y, zz]) => toneLevel(power) - dB(Math.hypot(x - bar.length / 2, y, zz) ** 2));
            tones.push({'ratio': mode.frequency / frequency, 'level': toneLevel(power), fade, 'knee': 0, 'fade2': fade, 'kind': 'mallet', mics, 'micFades': mics.map(() => fade)});
        });

        // The noise - each band's energy of the contact's acceleration noise (the mallet's head - a sphere - and the
        // bar's recoil), as a noise band that lasts as long as the contact, or as its band's resonance, whichever is longer
        const noise = bands.map(({band, width, points, recoil}) => {
            const df = width / points.length;
            let energy = 0;
            points.forEach((f) => {
                const omega = 2 * Math.PI * f;
                const force = forceSpectrum(contact.force, contact.dt, f);
                const headVelocity = forceSpectrum(contact.acceleration, contact.dt, f) / omega;
                const head = 2 * headVelocity ** 2 * sphereResistance(air, mallet.headRadius, f) * df;
                const barRecoil = 2 * recoil * 2 * (force / omega) ** 2 * df;
                energy += head + barRecoil;
            });
            const seconds = Math.max(contact.contact, 1 / width);
            const rate = 1 / (2 * seconds);
            const meanSquare = 2 * rate * energy * air.rho0 * air.c0 / (4 * Math.PI);
            return {band, 'level': dB(meanSquare), 'fade': -DB_PER_NEPER * rate};
        });
        // the fundamental's velocity after any later contacts, over its velocity after the first (dB) - what a mallet
        // that isn't caught does to it
        const restrike = 2 * dB(contact.final[contact.modes.indexOf(modes[2])] / contact.velocities[contact.modes.indexOf(modes[2])]);
        return {speed, 'contact': contact.contact, 'peak': contact.peak, 'bounces': contact.bounces, 'rebound': contact.rebound, restrike, tones, noise};
    });

    // The bar's other modes - not in the model's sound (a strike on the bar's center line, straight down, doesn't excite
    // them), but where the measurements might show them
    const lateral = bendingModes({...bar, 'width': bar.thickness, 'thickness': bar.width}, ELEMENTS).filter((mode) => mode.frequency > 0);
    return {
        note, frequency, 'length': bar.length, 'width': bar.width, 'thickness': bar.thickness, 'nodes': nodes.map((x) => x / bar.length),
        'support': rigid.map((mode) => mode.frequency),
        'bending': elastic.filter((mode) => mode.frequency < 25000).map((mode) => mode.frequency / frequency),
        'lateral': lateral.filter((mode) => mode.frequency < 25000).map((mode) => mode.frequency / frequency),
        'torsional': torsionalModes(bar, 12).filter((f) => f < 25000).map((f) => f / frequency),
        'longitudinal': longitudinalModes(bar, 4).filter((f) => f < 25000).map((f) => f / frequency),
        'losses': losses.slice(2, 10),
        'resonator': coupled?.resonator ?? null,
        'coupled': coupled ? coupled.modes.map((m) => ({...m, 'ratio': m.frequency / frequency})) : null,
        'mallet': malletModes.filter((mode) => mode.frequency > 0).slice(0, 6).map((mode) => mode.frequency),
        hits
    };
}


/** A round rod's radiation (a mallet's shaft) - as a strip whose added mass is the rod's displaced and added air's */
export function rodRadiation(air, rod, mode) {
    return radiatedPower({'length': rod.length, 'width': 2 * Math.SQRT2 * rod.radius}, air, mode.shape, mode.frequency);
}


/**
 * A mallet - a head (a sphere: {radius, mass}) at the tip of a round shaft ({length, radius, E, rho, nu, loss}), held at
 * its other end ("grip" from that end, a dashpot of "hand" N s/m - the hand's grip), swung about its grip: its modes
 * (the shaft's, with the head a point mass at its tip), each one's shape at the head, its loss factor (the wood's, the
 * hand's), and, for a strike at a speed, each one's velocity before it (the swing's - a rigid rotation about the grip,
 * which only the two rigid modes have)
 */
export function shaftMallet(air, head, shaft, contact, grip, hand) {
    const J = 2 / 5 * head.mass * head.radius ** 2;
    const tip = shaft.length;
    const modes = bendingModes(shaft, 40, [], [{'x': tip, 'm': head.mass, J}]);
    const omega = modes.map((mode) => 2 * Math.PI * mode.frequency);
    const loss = modes.map((mode, j) => (mode.frequency === 0 ? 0 : shaft.loss + hand * mode.shape(grip) ** 2 / omega[j]));
    // the swing - velocity v(s) = speed (s - grip) / (tip - grip), a rigid motion: the two rigid modes' combination
    const [a, b] = modes.slice(0, 2);
    const at0 = [a.shape(0), b.shape(0)];
    const atTip = [a.shape(tip), b.shape(tip)];
    const swing = (speed) => {
        const v0 = speed * (0 - grip) / (tip - grip);
        const det = at0[0] * atTip[1] - at0[1] * atTip[0];
        return [(v0 * atTip[1] - speed * at0[1]) / det, (at0[0] * speed - atTip[0] * v0) / det];
    };
    const radiation = (mode) => rodRadiation(air, shaft, mode);
    return {
        'modes': modes.map((mode) => ({'frequency': mode.frequency, 'at': mode.shape(tip), 'shape': mode.shape})),
        loss, 'headRadius': head.radius, radiation,
        'strike': (speed) => {
            const [va, vb] = swing(speed);
            return {
                'modes': modes.map((mode, j) => ({'frequency': mode.frequency, 'at': mode.shape(tip), 'velocity': j === 0 ? va : j === 1 ? vb : 0})),
                contact
            };
        }
    };
}


/** A rigid mallet's head (a felt hammer's) - one mode: its mass - caught after its first contact, if "caught" */
export function rigidMallet(head, contact, caught = false) {
    const at = 1 / Math.sqrt(head.mass);
    return {
        'modes': [{'frequency': 0, at}], 'loss': [0], 'headRadius': head.radius, 'radiation': () => 0,
        'strike': (speed) => ({'modes': [{'frequency': 0, at, 'velocity': speed * Math.sqrt(head.mass)}], contact, caught})
    };
}
