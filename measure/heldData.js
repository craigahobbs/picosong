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

// How far a note that wasn't recorded is from the notes that it's made from, at most (semitones - the nearest first)
const FILL_AWAY = [1, 2, 3];

// A recorded note's pitch, and its string and its tuning, printed
const pitchOf = ({note, cents}) => note + cents / 100;
const tuning = ({string, cents}) => `${string}${cents >= 0 ? '+' : ''}${cents.toFixed(0)}`;

/**
 * The table of an instrument's recorded notes - each the recorded note that's nearest in tune, and long enough. A note
 * that wasn't recorded at a dynamic is between the notes below and above it, by their pitches (the one, if there's only one -
 * each within three semitones), or else its own at another dynamic, its harmonics' levels adjusted by the two dynamics'
 * difference.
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
        const candidates = notes.filter((take) => take.dynamic === dynamic && take.note === note && take.seconds >= 0.7);
        if (candidates.length === 0) { return null; }
        const preferred = candidates.filter((candidate) => openOf === null || candidate.open === openOf(note));
        // (a note that isn't recorded on its string is the recorded one that's nearest its string's open note)
        const pool = preferred.length > 0
            ? preferred
            : [candidates.toSorted((candidate1, candidate2) => candidate2.open - candidate1.open)[0]];
        return pool.toSorted((candidate1, candidate2) => Math.abs(candidate1.cents) - Math.abs(candidate2.cents))[0];
    };

    // A note's measurements at another dynamic, adjusted to a dynamic - by the mean, over the notes recorded at both, of each
    // harmonic's level's difference. Its harmonics together are as loud (a note's loudness is its envelope's).
    const adjusted = (take, to, from) => {
        const differences = [];
        for (let note = low; note <= high; note++) {
            const [toTake, fromTake] = [pick(note, to), pick(note, from)];
            if (toTake === null || fromTake === null) { continue; }
            toTake.harmonics.slice(0, fromTake.harmonics.length).forEach(([level], ix) => {
                (differences[ix] ??= []).push(level - fromTake.harmonics[ix][0]);
            });
        }
        const deltas = differences.map(mean);
        const {levels, ...measures} = measureTake(take);
        const moved = levels.map((level, ix) => level + (deltas[ix] ?? deltas.at(-1) ?? 0));
        return {...measures, 'levels': levelsAt(moved, powerOf(levels))};
    };

    // A note's measurements at a dynamic, and where they're from
    const fill = (note, dynamic) => {
        const own = pick(note, dynamic);
        if (own !== null) { return [measureTake(own), `:${tuning(own)}`]; }
        const nearest = (direction) => (
            FILL_AWAY.map((away) => pick(note + direction * away, dynamic)).find((take) => take !== null) ?? null
        );
        const [below, above] = [nearest(-1), nearest(1)];
        if (below !== null && above !== null) {
            const fraction = (note - pitchOf(below)) / (pitchOf(above) - pitchOf(below));
            return [between(measureTake(below), measureTake(above), fraction), `<${takeNames(below, above)}`];
        }
        const only = below ?? above;
        if (only !== null) { return [measureTake(only), `<${noteName(only.note)}:${tuning(only)}`]; }
        const awayOf = (other) => Math.abs(DYNAMICS.indexOf(other) - DYNAMICS.indexOf(dynamic));
        const from = DYNAMICS.toSorted((dynamic1, dynamic2) => awayOf(dynamic1) - awayOf(dynamic2))
            .find((other) => pick(note, other) !== null);
        const other = pick(note, from);
        return [adjusted(other, dynamic, from), `<${from}:${tuning(other)}`];
    };

    const report = [];
    const table = [];
    for (let note = low; note <= high; note++) {
        const row = DYNAMICS.map((dynamic) => {
            const [take, takenFrom] = fill(note, dynamic);
            report.push(`${noteName(note)}.${dynamic}${takenFrom}`);
            return encodeTake(take);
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
export function measureTake(take, {noiseBias = NOISE_BIAS, fastMax = 8} = {}) {
    const noise = take.noise.map((value) => (value === null ? null : value + noiseBias));
    return {
        'levels': take.harmonics.map(([level]) => level),
        'attacks': take.harmonics.map(([, attack]) => 10 * Math.min(attack, 1.5 * take.attack) / Math.max(take.attack, 0.02)),
        'fasts': take.harmonics.map(([, , , fast]) => Math.min(fast, fastMax)),
        noise, 'attackNoise': take.attackNoise.map((value, ix) => (value === null ? noise[ix] : value + noiseBias))
    };
}

// The level of harmonics together (dB) - and harmonics' levels, moved so that it's "total" (a level of -99 is no harmonic's)
export const powerOf = (levels) => 10 * Math.log10(levels.reduce((sum, level) => sum + 10 ** (level / 10), 0));
function levelsAt(levels, total) {
    const shift = total - powerOf(levels);
    return levels.map((level) => (level <= -99 ? -99 : level + shift));
}

// The measurements between two notes' - a harmonic or a band that one of them hasn't is the other's, or (a harmonic) fades
// away. Its harmonics together are as loud as is between the two notes' - harmonics that are strong in one note or the other are
// weaker between them, so that the note would be quieter than both.
export function between(take1, take2, fraction) {
    const lerp = (value1, value2) => {
        if (value1 === null) { return value2; }
        return value2 === null ? value1 : value1 + (value2 - value1) * fraction;
    };
    const count = Math.max(take1.levels.length, take2.levels.length);
    const harmonicsOf = (take, key, missing) => Array.from({'length': count}, (unused, ix) => take[key][ix] ?? missing);
    const harmonics = (key, missing) => {
        const values2 = harmonicsOf(take2, key, missing);
        return harmonicsOf(take1, key, missing).map((value, ix) => lerp(value, values2[ix]));
    };
    const bands = (key) => Array.from({'length': BANDS}, (unused, ix) => lerp(take1[key][ix], take2[key][ix]));
    const total = lerp(...[take1, take2].map((take) => powerOf(harmonicsOf(take, 'levels', -99))));
    return {
        'levels': levelsAt(harmonics('levels', -99), total), 'attacks': harmonics('attacks', 10), 'fasts': harmonics('fasts', 0),
        'noise': bands('noise'), 'attackNoise': bands('attackNoise')
    };
}

// The recorded notes (in order) around a note, and its measurements - between theirs, by pitch
export function atNote(recorded, note, options) {
    const below = recorded.findLast((take) => take.note <= note) ?? recorded[0];
    const above = recorded.find((take) => take.note >= note) ?? recorded.at(-1);
    const fraction = above.note === below.note ? 0 : (note - below.note) / (above.note - below.note);
    return {'take': between(measureTake(below, options), measureTake(above, options), fraction), below, above};
}

// The note's harmonics - those below 12 kHz, at most "most"
export const harmonicCount = (note, most = 48, frequency = noteFrequency(note)) => (
    Math.max(1, Math.min(most, Math.floor(12000 / frequency)))
);

// Measurements in the data's form - the note's first harmonics, or all of them (a level past a recorded note's harmonics is -99)
export function encodeTake({levels, attacks, fasts, noise, attackNoise}, count = levels.length) {
    const first = noise.findIndex((value, ix) => value !== null || attackNoise[ix] !== null);
    const band = (value) => (value === null ? -99 : Math.round(value));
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
 * averaged over its notes near each note. Its harmonics together are as loud at each dynamic (a note's loudness is its
 * envelope's).
 *
 * @param {Object[]} notes - The measured notes
 * @param {number} low - The lowest note's number
 * @param {number} high - The highest note's number
 * @param {Object} other - The other instrument's data
 * @param {function} log - The function that prints a line
 * @returns {Array[]}
 */
export function oneDynamicTable(notes, low, high, other, log) {
    const recorded = notes.toSorted((take1, take2) => take1.note - take2.note);
    const report = [];
    const table = [];
    for (let note = low; note <= high; note++) {
        const {take, below, above} = atNote(recorded, note);
        const count = Math.min(harmonicCount(note), take.levels.length);
        table.push([0, 1, 2].map((dynamic) => {
            const {levels, noise} = dynamicDifference(other, note, dynamic);
            const moved = (value) => (value === null ? null : value + noise);
            const moves = take.levels.map((level, ix) => (level <= -99 ? -99 : level + (levels[ix] ?? levels.at(-1))));
            return encodeTake({
                ...take, 'levels': levelsAt(moves, powerOf(take.levels)),
                'noise': take.noise.map(moved), 'attackNoise': take.attackNoise.map(moved)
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
        const [, [mfLevels, , , mfFirst, mfBands]] = row;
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
