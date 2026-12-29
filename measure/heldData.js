// A held instrument's data, from its measured notes (notes.json - see heldSurvey.js and heldTakes.js) - a table of its notes,
// from its lowest, each at pp, mf, and ff: [its harmonics' levels (dB, of the note's level), their attacks (tenths of the
// note's attack), their fluctuations (dB RMS), its noise's first third-octave band (from 50 Hz), its noise in each band from
// the first (dB RMS, of the note's level), and its noise at the note's attack]
import {linesText, objectText, spliceData, valueText} from './splice.js';
import {mean, noteFrequency, noteName} from './dsp.js';

const DYNAMICS = ['pp', 'mf', 'ff'];
const BANDS = 30;

// The noise's bias (dB) - what's measured between the harmonics is this much quieter than the noise
const NOISE_BIAS = 4;


/**
 * Write a held instrument's data into its module
 *
 * @param {string} instrument - The instrument's module's name
 * @param {string} doc - The data's documentation
 * @param {number} low - The lowest note's number
 * @param {Array[]} table - The notes' measurements
 * @param {Object} context - The script's context
 * @param {string} [name] - The data's function's name
 */
export function writeHeld(instrument, doc, low, table, {lib, log}, name = `${instrument}Data`) {
    const text = objectText({low, 'notes': linesText(table.map(valueText), '    ')});
    log('bytes', spliceData(instrument, {name, doc, 'type': 'Object', text}, lib));
}

// A note's three dynamics have the same harmonics - "count" of them
const trimHarmonics = (row, count) => row.map(([levels, attacks, fasts, ...noise]) => [
    levels.slice(0, count), attacks.slice(0, count), fasts.slice(0, count), ...noise
]);
const fewestHarmonics = (row) => Math.min(...row.map(([levels]) => levels.length));


//
// An instrument that's recorded at (nearly) every note
//

// A recorded note's measurements in the data's form
function encodeNote(m) {
    const first = m.noise.findIndex((v, ix) => v !== null || m.attackNoise[ix] !== null);
    const noise = m.noise.slice(first).map((v) => (v === null ? -99 : Math.round(v + NOISE_BIAS)));
    return [
        m.harmonics.map(([level]) => Math.round(level)),
        m.harmonics.map(([, attack]) => Math.round(10 * Math.min(attack, 1.5 * m.attack) / Math.max(m.attack, 0.02))),
        m.harmonics.map(([, , , fast]) => Math.round(Math.min(fast, 8))),
        first, noise, m.attackNoise.slice(first).map((v, ix) => (v === null ? noise[ix] : Math.round(v + NOISE_BIAS)))
    ];
}

/**
 * The table of an instrument's recorded notes - each the recorded note that's nearest in tune, and long enough. A note
 * that wasn't recorded at a dynamic is its nearest note's (within three semitones), or else its own at another dynamic, its
 * harmonics' levels adjusted by the two dynamics' difference.
 *
 * @param {Object[]} notes - The measured notes
 * @param {number} low - The lowest note's number
 * @param {number} high - The highest note's number
 * @param {function} log - The function that prints a line
 * @param {?function} [openOf] - For a string instrument, the open note's number of the string that a note is played on
 * @returns {Array[]}
 */
export function recordedTable(notes, low, high, log, openOf = null) {
    const pick = (note, dynamic) => {
        const candidates = notes.filter((n) => n.dynamic === dynamic && n.note === note && n.seconds >= 0.7);
        if (candidates.length === 0) { return null; }
        const preferred = candidates.filter((n) => openOf === null || n.open === openOf(note));
        // (a note that isn't recorded on its string is the recorded one that's nearest its string's open note)
        const pool = preferred.length > 0 ? preferred : [candidates.toSorted((a, b) => b.open - a.open)[0]];
        return pool.toSorted((a, b) => Math.abs(a.cents) - Math.abs(b.cents))[0];
    };

    // A note at another dynamic, adjusted to a dynamic - by the mean, over the notes recorded at both, of each harmonic's
    // level's difference
    const adjusted = (m, to, from) => {
        const differences = [];
        for (let note = low; note <= high; note++) {
            const [a, b] = [pick(note, to), pick(note, from)];
            if (a === null || b === null) { continue; }
            a.harmonics.slice(0, b.harmonics.length).forEach(([level], ix) => (differences[ix] ??= []).push(level - b.harmonics[ix][0]));
        }
        const deltas = differences.map(mean);
        return {...m, 'harmonics': m.harmonics.map(([level, ...rest], ix) => [level + (deltas[ix] ?? deltas.at(-1) ?? 0), ...rest])};
    };

    const report = [];
    const table = [];
    for (let note = low; note <= high; note++) {
        const row = DYNAMICS.map((dynamic, ixDynamic) => {
            let from = dynamic;
            let m = pick(note, dynamic);
            for (let away = 1; m === null && away < 4; away++) { m = pick(note - away, dynamic) ?? pick(note + away, dynamic); }
            if (m === null) {
                const others = DYNAMICS.toSorted((x, y) => Math.abs(DYNAMICS.indexOf(x) - ixDynamic) - Math.abs(DYNAMICS.indexOf(y) - ixDynamic));
                from = others.find((other) => pick(note, other) !== null);
                m = adjusted(pick(note, from), dynamic, from);
            }
            report.push(`${noteName(note)}.${dynamic}${m.note === note ? '' : `<${noteName(m.note)}`}${from === dynamic ? '' : `<${from}`}:${m.string}${m.cents >= 0 ? '+' : ''}${m.cents.toFixed(0)}`);
            return encodeNote(m);
        });
        table.push(trimHarmonics(row, fewestHarmonics(row)));
    }
    log(report.join(' '));
    return table;
}


//
// An instrument that's recorded every few notes
//

// A recorded note's measurements, unrounded, with all the noise's bands (null for none)
export function measureTake(m, {noiseBias = NOISE_BIAS, fastMax = 8} = {}) {
    const noise = m.noise.map((v) => (v === null ? null : v + noiseBias));
    return {
        'levels': m.harmonics.map(([level]) => level),
        'attacks': m.harmonics.map(([, attack]) => 10 * Math.min(attack, 1.5 * m.attack) / Math.max(m.attack, 0.02)),
        'fasts': m.harmonics.map(([, , , fast]) => Math.min(fast, fastMax)),
        noise, 'attackNoise': m.attackNoise.map((v, ix) => (v === null ? noise[ix] : v + noiseBias))
    };
}

// The measurements between two notes' - a harmonic or a band that one of them hasn't is the other's, or (a harmonic) fades
// away
export function between(a, b, fraction) {
    const lerp = (x, y) => {
        if (x === null) { return y; }
        return y === null ? x : x + (y - x) * fraction;
    };
    const count = Math.max(a.levels.length, b.levels.length);
    const harmonics = (key, missing) => Array.from({'length': count}, (unused, ix) => lerp(a[key][ix] ?? missing, b[key][ix] ?? missing));
    const bands = (key) => Array.from({'length': BANDS}, (unused, ix) => lerp(a[key][ix], b[key][ix]));
    return {
        'levels': harmonics('levels', -99), 'attacks': harmonics('attacks', 10), 'fasts': harmonics('fasts', 0),
        'noise': bands('noise'), 'attackNoise': bands('attackNoise')
    };
}

// The recorded notes (in order) around a note, and its measurements - between theirs, by pitch
export function atNote(recorded, note, options) {
    const below = recorded.findLast((n) => n.note <= note) ?? recorded[0];
    const above = recorded.find((n) => n.note >= note) ?? recorded.at(-1);
    const fraction = above.note === below.note ? 0 : (note - below.note) / (above.note - below.note);
    return {'m': between(measureTake(below, options), measureTake(above, options), fraction), below, above};
}

// The note's harmonics - those below 12 kHz, at most "most"
export const harmonicCount = (note, most = 48, frequency = noteFrequency(note)) => Math.max(1, Math.min(most, Math.floor(12000 / frequency)));

// Measurements in the data's form - the note's first harmonics (a level past a recorded note's harmonics is -99)
export function encodeTake({levels, attacks, fasts, noise, attackNoise}, count) {
    const first = noise.findIndex((v, ix) => v !== null || attackNoise[ix] !== null);
    const band = (v) => (v === null ? -99 : Math.round(v));
    return [
        levels.slice(0, count).map(Math.round), attacks.slice(0, count).map(Math.round), fasts.slice(0, count).map(Math.round),
        first, noise.slice(first).map(band), attackNoise.slice(first).map(band)
    ];
}

// A note's row of the table - its three dynamics, with the fewest's harmonics, or as many of those as "countOf" says
export const takeRow = (row, countOf = null) => {
    const fewest = trimHarmonics(row, fewestHarmonics(row));
    return countOf === null ? fewest : trimHarmonics(fewest, countOf(fewest));
};

// The recorded notes that a note's between, printed
export const takeNames = (below, above) => `${noteName(below.note)}${below.note === above.note ? '' : `-${noteName(above.note)}`}`;


//
// An instrument that's recorded at one dynamic
//

/**
 * The table of an instrument that's recorded every few notes at one dynamic, as mf - its pp and its ff are its mf with each
 * harmonic's level, and its noise, moved by another instrument's data's difference between the dynamics (the flute's),
 * averaged over its notes near each note
 *
 * @param {Object[]} notes - The measured notes
 * @param {number} low - The lowest note's number
 * @param {number} high - The highest note's number
 * @param {Object} other - The other instrument's data
 * @param {function} log - The function that prints a line
 * @returns {Array[]}
 */
export function oneDynamicTable(notes, low, high, other, log) {
    const recorded = notes.toSorted((a, b) => a.note - b.note);
    const report = [];
    const table = [];
    for (let note = low; note <= high; note++) {
        const {m, below, above} = atNote(recorded, note);
        const count = Math.min(harmonicCount(note), m.levels.length);
        table.push([0, 1, 2].map((dynamic) => {
            const {levels, noise} = dynamicDifference(other, note, dynamic);
            const moved = (v) => (v === null ? null : v + noise);
            return encodeTake({
                ...m, 'levels': m.levels.map((level, ix) => (level <= -99 ? -99 : level + (levels[ix] ?? levels.at(-1)))),
                'noise': m.noise.map(moved), 'attackNoise': m.attackNoise.map(moved)
            }, count);
        }));
        report.push(`${noteName(note)}:${takeNames(below, above)}`);
    }
    log(report.join(' '));
    return table;
}

// An instrument's data's difference between a dynamic and mf, near a note - each harmonic's (dB), and its noise's (dB, all
// bands)
const NEAR = 3;
export function dynamicDifference({low, notes}, note, dynamic) {
    const harmonics = [], noise = [];
    for (let near = note - NEAR; near <= note + NEAR; near++) {
        const row = notes[Math.min(Math.max(near - low, 0), notes.length - 1)];
        const [levels, , , first, bands] = row[dynamic];
        const [mfLevels, , , mfFirst, mfBands] = row[1];
        levels.forEach((level, ix) => {
            harmonics[ix] ??= [];
            if (level > -99 && mfLevels[ix] > -99) { harmonics[ix].push(level - mfLevels[ix]); }
        });
        bands.forEach((level, ix) => {
            const mfLevel = mfBands[ix + first - mfFirst] ?? -99;
            if (level > -99 && mfLevel > -99) { noise.push(level - mfLevel); }
        });
    }
    const meanOf = (values) => (values.length === 0 ? 0 : mean(values));
    return {'levels': harmonics.map(meanOf), 'noise': meanOf(noise)};
}
