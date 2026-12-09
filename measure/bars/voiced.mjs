// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// A voiced bar instrument's model - its controls, and its data from its structure and its voicing. It's the pipeline's
// (voice.mjs, score.mjs) and the voicing page's (page/voicing.js), so that what's heard as a control is moved is what's
// written. Its test is voiced.test.mjs (node --test measure/bars/voiced.test.mjs).


/**
 * A voiced bar instrument's controls, in order - each control's name, its label, its unit, its range, its step, and what
 * it does to the sound. A voicing is an object of the controls' values, by name. The resonator's controls are only a
 * resonated instrument's (the celesta's).
 *
 * @type {Object[]}
 */
export const barsControls = [
    {'name': 'ring', 'label': 'Ring', 'unit': 's', 'min': 0.2, 'max': 60, 'step': 0.1, 'log': true,
        'about': "How long the fundamental rings - its ring time (to 60 dB down) at the middle of the range, the bar's own " +
            '(without its resonator)'},
    {'name': 'ringOctave', 'label': 'Ring across the range', 'unit': '× per octave', 'min': 0.2, 'max': 1.5, 'step': 0.01,
        'about': 'How the ring time changes from one octave to the next, up the range - 0.5 halves it each octave up (and doubles ' +
            'it each octave down)'},
    {'name': 'upperDamping', 'label': 'Upper-tone damping', 'unit': 'exponent', 'min': 0, 'max': 3, 'step': 0.01,
        'about': "How much faster the upper tones die than the fundamental - a tone's fade is the fundamental's times its " +
            'frequency ratio to this power: 0 dies with the fundamental (a long shimmer), 1 dies in proportion to its ' +
            'frequency, 2 and more leave only the fundamental ringing'},
    {'name': 'hardness', 'label': 'Hardness', 'unit': 'ms contact', 'min': 0.02, 'max': 5, 'step': 0.01, 'log': true,
        'about': "The mallet's (or the hammer's) hardness - how long it touches the bar at mf, at the middle of the range. " +
            'Shorter is harder: it excites more of the upper tones, and the noise is brighter. A softer and a harder strike ' +
            'change it as the physics does.'},
    {'name': 'balance', 'label': 'Tone balance', 'unit': 'dB', 'min': -40, 'max': 40, 'step': 0.5,
        'about': 'The upper tones\' level against the fundamental, at the middle of the range - 0 is as the bar radiates them; ' +
            'below 0 the fundamental is stronger'},
    {'name': 'balanceOctave', 'label': 'Tone balance across the range', 'unit': 'dB per octave', 'min': -20, 'max': 20, 'step': 0.5,
        'about': "How the tone balance changes from one octave to the next, up the range - below 0, the low notes' upper tones " +
            "are louder against their fundamental than the high notes' are"},
    {'name': 'noise', 'label': 'Strike noise', 'unit': 'dB', 'min': -40, 'max': 40, 'step': 0.5,
        'about': "The strike's noise - its tick or its thump - against its level as the physics radiates it (0)"},
    {'name': 'noiseLength', 'label': 'Strike noise length', 'unit': 'ms', 'min': 1, 'max': 1000, 'step': 1, 'log': true,
        'about': "How long the strike's noise lasts - its time to fade 60 dB"},
    {'name': 'resonatorStrength', 'label': 'Resonator strength', 'unit': '×', 'min': 0.05, 'max': 3, 'step': 0.01, 'resonator': true,
        'about': "How strongly the resonator's air couples to the bar - 1 is the physics' (its mouth 5 mm under the bar), more is " +
            'closer: the fundamental is louder, and rings shorter'},
    {'name': 'resonatorTuning', 'label': 'Resonator tuning', 'unit': 'cents', 'min': -300, 'max': 300, 'step': 1, 'resonator': true,
        'about': "The resonator's pitch against the bar's fundamental - near 0 it drinks the bar's ring; above it (sharp) the " +
            'note is louder and shorter, below it (flat) longer'}
];


/**
 * Get a voiced instrument's controls - its structure's (a resonated instrument has the resonator's)
 *
 * @param {Object} structure - The instrument's structure
 * @returns {Object[]}
 */
export function barsInstrumentControls(structure) {
    return barsControls.filter((control) => !control.resonator || structure.resonator);
}


// The A-weighting of a frequency - an amplitude's factor (1 at 1 kHz)
function aWeight(frequency) {
    const f2 = frequency * frequency;
    return (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589;
}


// The loudness of the struck instruments' hits is measured as their data is normalized (measure/mallets/mlib.mjs):
// the first half second's A-weighted spectra (Hann-windowed frames of 2048 samples, every 1024, at 44.1 kHz), summed.
// A component whose mean square is p(t) adds the integral of p(t) times the frames' windows' squares, summed - their
// weight, here each millisecond's average.
const loudnessRate = 44100;
const loudnessFrame = 2048;
const loudnessStep = 0.001;
const loudnessWeights = (() => {
    const length = Math.floor(0.5 * loudnessRate);
    const sums = new Float64Array(length);
    for (let start = 0; start + loudnessFrame <= length; start += loudnessFrame / 2) {
        for (let ix = 0; ix < loudnessFrame; ix++) {
            sums[start + ix] += (0.5 - 0.5 * Math.cos(2 * Math.PI * ix / loudnessFrame)) ** 2;
        }
    }
    const weights = [];
    for (let ixStep = 0; ixStep < 0.5 / loudnessStep; ixStep++) {
        const [from, to] = [Math.round(ixStep * loudnessStep * loudnessRate), Math.round((ixStep + 1) * loudnessStep * loudnessRate)];
        weights.push(sums.slice(from, to).reduce((sum, value) => sum + value) / (to - from) * 8 * loudnessRate / loudnessFrame);
    }
    return weights;
})();


// The loudness of a component whose mean square is 1 at its start, and that fades (dB per second, two fades with a
// knee) - each millisecond's exact integral, by its weight
function fadeLoudness(fade1, knee, fade2) {
    let loudness = 0;
    let power = 1;
    loudnessWeights.forEach((weight, ixStep) => {
        const fade = ixStep * loudnessStep < knee ? fade1 : fade2;
        const rate = -fade * Math.LN10 / 10;
        const shrink = Math.exp(-rate * loudnessStep);
        loudness += weight * power * (1 - shrink) / rate;
        power *= shrink;
    });
    return loudness;
}


const round = (value, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits;
const slope = (fade) => round(Math.min(Math.max(fade, -30000), -0.5));
const bandCenter = (band) => 25 * 2 ** (band / 3);
const dB = (power) => 10 * Math.log10(power);
const dbPerNeper = 20 * Math.log10(Math.E);


// The strike's force spectrum's magnitude at a frequency (N s) - its pulse (its impulse, and its shape's samples over
// its contact) stretched to a contact time
function pulseSpectrum(pulse, contact, frequency) {
    const {impulse, shape} = pulse;
    const step = contact / shape.length;
    const omega = 2 * Math.PI * frequency;
    let [real, imag] = [0, 0];
    shape.forEach((force, ix) => {
        const time = (ix + 0.5) * step;
        real += force * Math.cos(omega * time);
        imag -= force * Math.sin(omega * time);
    });
    return impulse * Math.hypot(real, imag);
}


// Complex numbers - [real, imaginary]
const cAdd = (first, second) => [first[0] + second[0], first[1] + second[1]];
const cSub = (first, second) => [first[0] - second[0], first[1] - second[1]];
const cMul = (first, second) => [first[0] * second[0] - first[1] * second[1], first[0] * second[1] + first[1] * second[0]];
const cDiv = (first, second) => {
    const norm = second[0] * second[0] + second[1] * second[1];
    return [(first[0] * second[0] + first[1] * second[1]) / norm, (first[1] * second[0] - first[0] * second[1]) / norm];
};


// The roots of a real polynomial (its coefficients, highest first) - Durand-Kerner, in complex numbers
function polynomialRoots(coefficients) {
    const degree = coefficients.length - 1;
    const monic = coefficients.map((coefficient) => coefficient / coefficients[0]);
    const scale = Math.max(...monic.slice(1).map((coefficient, ix) => Math.abs(coefficient) ** (1 / (ix + 1))));
    let roots = Array.from({'length': degree}, (unused, ix) => {
        const angle = 0.4 + 2 * Math.PI * ix / degree;
        return [scale * Math.cos(angle), scale * Math.sin(angle)];
    });
    const improve = (current) => current.map((root, ix) => {
        let value = [1, 0];
        for (let power = 1; power <= degree; power++) {
            value = cAdd(cMul(value, root), [monic[power], 0]);
        }
        let denominator = [1, 0];
        current.forEach((other, ixOther) => {
            if (ixOther !== ix) {
                denominator = cMul(denominator, cSub(root, other));
            }
        });
        return cSub(root, cDiv(value, denominator));
    });
    for (let iteration = 0; iteration < 500; iteration++) {
        roots = improve(roots);
    }
    return roots;
}


// Solve a small dense complex system
function complexSolve(matrix, rhs) {
    const size = rhs.length;
    const rows = matrix.map((row, ix) => [...row.map((value) => [...value]), [...rhs[ix]]]);
    for (let col = 0; col < size; col++) {
        let pivot = col;
        for (let row = col + 1; row < size; row++) {
            if (Math.hypot(...rows[row][col]) > Math.hypot(...rows[pivot][col])) {
                pivot = row;
            }
        }
        [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
        for (let row = col + 1; row < size; row++) {
            const factor = cDiv(rows[row][col], rows[col][col]);
            for (let ixCol = col; ixCol <= size; ixCol++) {
                rows[row][ixCol] = cSub(rows[row][ixCol], cMul(factor, rows[col][ixCol]));
            }
        }
    }
    const solution = Array(size);
    for (let row = size - 1; row >= 0; row--) {
        let sum = rows[row][size];
        for (let ixCol = row + 1; ixCol < size; ixCol++) {
            sum = cSub(sum, cMul(rows[row][ixCol], solution[ixCol]));
        }
        solution[row] = cDiv(sum, rows[row][row]);
    }
    return solution;
}


// A level's two fades from its envelope (dB, every "step" seconds) - its first fade over its first 50 ms, its knee where
// a line from there meets its later fade's line (fitted)
function twoFades(levels, step) {
    const line = (from, to) => {
        const times = [];
        const values = [];
        for (let ix = from; ix < to; ix++) {
            times.push(ix * step);
            values.push(levels[ix]);
        }
        const meanTime = times.reduce((sum, time) => sum + time) / times.length;
        const meanValue = values.reduce((sum, value) => sum + value) / values.length;
        let [sumProduct, sumSquares] = [0, 0];
        times.forEach((time, ix) => {
            sumProduct += (time - meanTime) * (values[ix] - meanValue);
            sumSquares += (time - meanTime) ** 2;
        });
        return {'slope': sumProduct / sumSquares, 'intercept': meanValue - sumProduct / sumSquares * meanTime};
    };
    const first = line(0, 6);
    const last = line(Math.floor(levels.length / 2), levels.length);
    const knee = Math.max(0, (last.intercept - first.intercept) / (first.slope - last.slope));
    return {'level': first.intercept, 'fade1': first.slope, knee, 'fade2': last.slope, 'level2': last.intercept};
}


// Polynomials - their coefficients, highest first
const polyMul = (first, second) => {
    const product = Array(first.length + second.length - 1).fill(0);
    first.forEach((one, ix) => second.forEach((other, ixOther) => {
        product[ix + ixOther] += one * other;
    }));
    return product;
};


/**
 * The bar's fundamental coupled to its resonator - the bar's mode and the resonator's air plug (the structure's terms -
 * the boundary element method's impedances, the plug's masses and losses), with the bar's own loss, the resonator's
 * tuning, and its coupling's strength. Returns its tone after the strike (the bar moving, the air still) - its level
 * (the radiated power at the bar's modal velocity of 1, dB), its two fades, and its frequency ratio.
 *
 * @param {Object} resonator - The note's resonator's structure
 * @param {number} frequency - The bar's fundamental's frequency
 * @param {number} barLoss - The bar's own loss factor
 * @param {number} tuningCents - The resonator's tuning, in cents from the fundamental
 * @param {number} strength - The coupling's strength - 1 is the structure's
 * @returns {Object}
 */
export function barsResonated(resonator, frequency, barLoss, tuningCents, strength) {
    const omega = 2 * Math.PI * frequency;
    const {z00, z01, z11, plugMass, viscous, wall, tuned} = resonator;
    // the box's stiffness sets the plug's resonance at its tuning; its walls' losses scale with its volume's square
    const tuning = 2 ** (tuningCents / 1200);
    const outerMass = -z11[1] / omega;
    const stiffness = (omega * tuning) ** 2 * (plugMass + outerMass);
    const coupling = z01.map((part) => part * strength);
    const mass = [[1 - z00[1] / omega, -coupling[1] / omega], [-coupling[1] / omega, plugMass + outerMass]];
    const damping = [[omega * barLoss + z00[0], coupling[0]], [coupling[0], viscous + wall * (tuning / tuned) ** 4 + z11[0]]];
    const springs = [[omega * omega, 0], [0, stiffness]];
    const entry = (row, col) => [mass[row][col], damping[row][col], springs[row][col]];
    const cross = polyMul(entry(0, 1), entry(1, 0));
    const roots = polynomialRoots(polyMul(entry(0, 0), entry(1, 1)).map((value, ix) => value - cross[ix]));
    const at = ([re, im], [mm, cc, kk]) => [mm * (re * re - im * im) + cc * re + kk, mm * 2 * re * im + cc * im];
    const vectors = roots.map((root) => [cMul([-1, 0], at(root, entry(0, 1))), at(root, entry(0, 0))]);
    const matrix = [0, 1, 2, 3].map((row) => roots.map((root, ix) => (row < 2 ? vectors[ix][row] : cMul(root, vectors[ix][row - 2]))));
    const amplitudes = complexSolve(matrix, [[0, 0], [0, 0], [1, 0], [0, 0]]);
    const resistance = [[z00[0], coupling[0]], [coupling[0], z11[0]]];
    const power = (velocity) => 0.5 * (velocity[0][0] ** 2 + velocity[0][1] ** 2) * resistance[0][0] +
        0.5 * (velocity[1][0] ** 2 + velocity[1][1] ** 2) * resistance[1][1] +
        (velocity[0][0] * velocity[1][0] + velocity[0][1] * velocity[1][1]) * resistance[0][1];
    const velocities = (ix) => vectors[ix].map((part) => cMul(cMul(roots[ix], amplitudes[ix]), part));
    const upper = roots.map((root, ix) => ix).filter((ix) => roots[ix][1] > 0);
    const modes = upper.map((ix) => ({
        'ratio': roots[ix][1] / omega, 'fade': dbPerNeper * roots[ix][0],
        // the pair's real oscillation's velocity amplitude is twice the root's
        'level': dB(power(velocities(ix).map(([re, im]) => [2 * re, 2 * im])))
    }));

    // One tone - the two modes' power together, as it's radiated (their pressures add, each with its phase: at the
    // strike the air is still, so the modes' air cancels, and the resonator's sound builds up), with two fades. As two
    // tones, they'd start in phase - the synthesizer's tones have no phase of their own - and the onset would be the
    // resonator's at its loudest.
    const levels = [];
    for (let ixTime = 0; ixTime < 300; ixTime++) {
        const time = ixTime * 0.01;
        const velocity = [[0, 0], [0, 0]];
        for (const ix of upper) {
            const growth = Math.exp(roots[ix][0] * time);
            const turn = [Math.cos((roots[ix][1] - omega) * time) * growth, Math.sin((roots[ix][1] - omega) * time) * growth];
            velocities(ix).forEach((part, ixPart) => {
                const term = cMul(part, turn);
                velocity[ixPart] = cAdd(velocity[ixPart], [2 * term[0], 2 * term[1]]);
            });
        }
        levels.push(dB(power(velocity)));
    }
    const fit = twoFades(levels, 0.01);
    // its pitch is the mode that's heard most - the one of the most energy
    const energy = (mode) => 10 ** (mode.level / 10) / -mode.fade;
    const [{ratio}] = modes.toSorted((mode1, mode2) => energy(mode2) - energy(mode1));
    // a tone starts at its loudest - one that builds up starts at its later fade's line
    return fit.fade1 < 0 ?
        {ratio, 'level': fit.level, 'fade': fit.fade1, 'knee': fit.knee, 'fade2': fit.fade2} :
        {ratio, 'level': fit.level2, 'fade': fit.fade2, 'knee': 0, 'fade2': fit.fade2};
}


/**
 * Compute a voiced bar instrument's data - its notes' hits, in the struck instruments' form (see
 * lib/instruments/hits.js): each note's tones (its bar's bending modes) and its strike's noise, at pp, mf, and ff, from its
 * structure (the physics, computed once - see measure/bars/structure.mjs) and its voicing (the controls' values). Each
 * hit is shifted so that its first half second's A-weighted loudness is -20 dB.
 *
 * @param {Object} structure - The instrument's structure
 * @param {Object} voicing - The voicing - the controls' values, by name
 * @returns {Object} {data (the hits), notes (each note's number, and its fundamental's ring time as it's heard, in
 *     seconds, at mf)}
 */
export function barsData(structure, voicing) {
    // a tone's level is its pressure's mean square at a meter, in a diffuse field - its radiated power times toneScale
    const {middle, notes: noteStructures, resonator, toneScale} = structure;
    const reference = noteStructures.find((noteStructure) => noteStructure.note === middle);
    const hits = [];
    const notes = [];
    for (const dynamic of [0, 1, 2]) {
        for (const noteStructure of noteStructures) {
            const {note, frequency, modes, contacts, pulses, noise} = noteStructure;
            const octaves = (note - middle) / 12;
            const ring = voicing.ring * voicing.ringOctave ** octaves;
            const fundamentalFade = -60 / ring;
            const balance = voicing.balance + voicing.balanceOctave * octaves;
            const contact = contacts[dynamic] * voicing.hardness / 1000 / reference.contacts[1];
            const {[dynamic]: pulse} = pulses;

            // The tones - each mode's velocity (its shape at the strike, by the force's spectrum at its frequency), its
            // radiated power, its fade, and the tone balance
            let tones = modes.map(([ratio, shapeAt, radiation], ix) => {
                const velocity = shapeAt * pulseSpectrum(pulse, contact, ratio * frequency);
                const fade = fundamentalFade * ratio ** voicing.upperDamping;
                const level = dB(velocity * velocity * radiation * toneScale) + (ix > 0 ? balance : 0);
                return {ratio, level, fade, 'knee': 0, 'fade2': fade};
            });
            if (resonator) {
                const [[, shapeAt]] = modes;
                const velocity = shapeAt * pulseSpectrum(pulse, contact, frequency);
                const barLoss = -fundamentalFade / (dbPerNeper * Math.PI * frequency);
                const resonated = barsResonated(
                    noteStructure.resonator, frequency, barLoss, voicing.resonatorTuning, voicing.resonatorStrength
                );
                const strike = dB(velocity * velocity * toneScale);
                tones = [{...resonated, 'level': resonated.level + strike}, ...tones.slice(1)];
            }

            // The noise - each band's energy of the strike's force (by its radiation, the structure's), lasting as
            // long as the noise's length
            const rate = 60 / (dbPerNeper * voicing.noiseLength / 1000);
            const bands = noise.map(([band, ...points]) => {
                const width = bandCenter(band) * (2 ** (1 / 6) - 2 ** (-1 / 6));
                let energy = 0;
                points.forEach((coefficient, ix) => {
                    const pointFrequency = bandCenter(band) * 2 ** ((ix + 0.5) / points.length / 3 - 1 / 6);
                    energy += pulseSpectrum(pulse, contact, pointFrequency) ** 2 * coefficient * width / points.length;
                });
                return {band, 'level': dB(2 * rate * energy) + voicing.noise, 'fade': -dbPerNeper * rate};
            });

            // The A-weighted loudness of the first half second (as the struck instruments' hits are measured), and the
            // shift that makes it -20 dB
            let loudness = 0;
            for (const tone of tones) {
                const fades = fadeLoudness(tone.fade, tone.knee, tone.fade2);
                loudness += aWeight(tone.ratio * frequency) ** 2 * 10 ** (tone.level / 10) / 2 * fades;
            }
            for (const band of bands) {
                loudness += aWeight(bandCenter(band.band)) ** 2 * 10 ** (band.level / 10) * fadeLoudness(band.fade, 0, band.fade);
            }
            const shift = -20 - dB(loudness);
            const top = Math.max(...tones.map((tone) => tone.level), ...bands.map((band) => band.level));
            hits.push([
                note, dynamic,
                tones.filter((tone) => tone.level >= top - 60).flatMap((tone) => [
                    round(tone.ratio, 4), round(tone.level + shift), slope(tone.fade), round(tone.knee, 3), slope(tone.fade2)
                ]),
                bands.filter((band) => band.level >= top - 40).flatMap((band) => [
                    band.band, round(band.level + shift), 0, slope(band.fade), 0, slope(band.fade)
                ])
            ]);
            if (dynamic === 1) {
                // the fundamental's ring as it's heard - its time to fade 60 dB, through its knee
                const [first] = tones;
                const ringHeard = Math.min(60 / -first.fade, first.knee) + Math.max(0, 60 + first.fade * first.knee) / -first.fade2;
                notes.push({note, 'ring': ringHeard, 'contact': contact * 1000});
            }
        }
    }
    return {'data': hits, notes};
}
