// A plucked (or a struck) instrument's model (see gmodel.js), compacted for the library - every note, and its mf, ff, and
// pp tables: the partials more than "floor" dB below the note's strongest are dropped, the values are rounded, and the
// notes' loudness is evened out. A note is [its tuning (cents), its inharmonicity, its partials at mf, and at ff - for each,
// its number, its level, its first fade, its knee, and its second fade - and at pp, each partial's number and its level (its
// fades are mf's)].
import {aWeight, mean, median, noteFrequency} from './dsp.js';
import {linesText, objectText, spliceData, valueText} from './splice.js';
import {readFileSync} from 'node:fs';
import {soundsOf} from './fades.js';


// The notes of a model - "tableOf" is a note's table at a dynamic's position (see gmodel.js's tableAt)
export function compactNotes(tableOf, low, high, floor) {
    const notes = [];
    for (let note = low; note <= high; note++) {
        const tables = [0, 1, 2].map((position) => tableOf(note, position));
        const [pp, mf, ff] = tables.map(({partials}) => {
            const top = Math.max(...partials.map((partial) => partial[1]));
            return partials.filter((partial) => partial[1] >= top - floor);
        });
        const round = (value, scale) => Math.round(value * scale) / scale;
        const full = (ps) => ps.flatMap(
            ([number, level, s1, knee, s2]) => [number, Math.round(level), round(s1, 10), round(knee, 100), round(s2, 10)]
        );
        // A pp partial fades as its mf (or ff) partial does - it's kept only if there's one
        const faded = new Set([...mf, ...ff].map(([number]) => number));
        const ppKept = pp.filter(([number]) => faded.has(number));
        notes.push([
            round(tables[1].cents, 10), Number(tables[1].B.toPrecision(3)), full(mf), full(ff),
            ppKept.flatMap(([number, level]) => [number, Math.round(level)])
        ]);
    }
    return notes;
}


// The shifts (dB) that even out the notes' loudness - each note's (its mf partials' A-weighted energy over their first
// half second - each partial's two sounds', its prompt sound and its aftersound, as the library synthesizes them: they
// start together, nearly in tune) is moved to a smooth curve of the notes' loudness (a running median, then a running mean)
export function loudnessShifts(notes, low) {
    const rateOf = (fade) => -fade * Math.LN10 / 20;
    // (the integral of two fading sounds' product over the half second)
    const together = (rateA, rateB) => (1 - Math.exp(-(rateA + rateB) * 0.5)) / (rateA + rateB);
    const loudness = notes.map(([cents, inharmonicity, mf], ix) => {
        const f0 = noteFrequency(ix + low, cents);
        let energy = 0;
        for (let start = 0; start < mf.length; start += 5) {
            const [number, level, s1, knee, s2] = mf.slice(start, start + 5);
            const [first, second] = [Math.min(s1, -0.5), Math.min(s2, -0.3)];
            const [prompt, after] = soundsOf([number, level, first, knee, second]);
            const [rate1, rate2] = [rateOf(first), rateOf(second)];
            const frequency = number * f0 * Math.sqrt(1 + inharmonicity * number * number);
            energy += aWeight(frequency) ** 2 * (
                prompt * prompt * together(rate1, rate1) + 2 * prompt * after * together(rate1, rate2) +
                after * after * together(rate2, rate2)
            );
        }
        return 10 * Math.log10(energy);
    });
    const windowed = (values, half, reduce) => values.map((unused, ix) => reduce(values.slice(Math.max(0, ix - half), ix + half + 1)));
    const curve = windowed(windowed(loudness, 4, median), 4, mean);
    return loudness.map((value, ix) => Math.round(curve[ix] - value));
}

// Even out the notes' loudness - at each dynamic
export function evenNotes(notes, low, log) {
    const shifts = loudnessShifts(notes, low);
    notes.forEach((note, ix) => {
        for (const field of [2, 3]) {
            for (let ixLevel = 1; ixLevel < note[field].length; ixLevel += 5) { note[field][ixLevel] += shifts[ix]; }
        }
        for (let ixLevel = 1; ixLevel < note[4].length; ixLevel += 2) { note[4][ixLevel] += shifts[ix]; }
    });
    log('shifts', shifts.join(' '));
}

// The reference level - the mf middle C's strongest partial
export const referenceLevel = (notes, low) => Math.max(...notes[60 - low][2].filter((value, ix) => ix % 5 === 1));

// The documentation of a data's knocks, and of its reference - what its knocks are (e.g. "the pluck's noise")
export const knocksDoc = (what) => `- "knocks" - ${what} at pp, mf, and ff: each has the "notes" that it's measured from (the lowest and the
  highest), and its third-octave bands' (from 50 Hz) "levels" at middle C (dB), their "slopes" (dB per semitone
  higher), and their "fades" (dB per second)
- "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it`;

// A folder's knocks at pp, mf, and ff (see knocks.js)
export function folderKnocks(root, folder) {
    const knocks = JSON.parse(readFileSync(`${root}/${folder}/knocks.json`, 'utf-8'));
    return ['pp', 'mf', 'ff'].map((dyn) => knocks[dyn]);
}


/**
 * Write a plucked instrument's notes into its module
 *
 * @param {string} instrument - The instrument's module's name
 * @param {string} doc - The data's documentation
 * @param {Object} data - "low", "reference", "knocks", and "notes"
 * @param {Object} context - The script's context
 */
export function writePlucked(instrument, doc, {low, reference, knocks, notes}, {lib, log}) {
    const text = objectText({
        low, reference, 'knocks': linesText(knocks.map(valueText), '    '), 'notes': linesText(notes.map(valueText), '    ')
    });
    const bytes = spliceData(instrument, {'name': `${instrument}Data`, doc, 'type': 'Object', text}, lib);
    log('reference', reference, 'bytes', bytes, 'partials mf', notes.reduce((sum, [, , mf]) => sum + mf.length / 5, 0));
}
