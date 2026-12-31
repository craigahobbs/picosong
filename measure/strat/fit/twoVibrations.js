// A guitar's partials, each as the two vibrations that it is - toward the body, and in the strings' plane - and what sets them
// apart: a string is a little longer in its plane, so the two are a few tenths of a hertz apart, and they beat. This measures how
// much longer (a fretted string's in its diameters, and each open string's), and how the two compare - which fit/closedFit.js is
// given (fit/<name>.json's inPlaneDiameters, inPlaneNut, and bridgeInPlaneRatio).
//
// A partial is moved to 0 Hz and sampled every 10 ms, and its two poles are found by ESPRIT: a sum of two decaying exponentials,
// written as a matrix of its shifted copies, has only two independent columns, and a step in time turns them by its poles.
//
// usage: node fit/twoVibrations.js [name]   (its recordings: node ../fetch.js strat/<name>)

import {SR, hannWindow} from '../../dsp.js';
import {instrumentPath, readInstrument} from '../instrument.js';
import {parseTake, placeOf} from '../takes.js';
import {readFileSync, readdirSync} from 'node:fs';
import {runScript, scriptContext} from '../../script.js';
import {CACHE_ROOT} from '../pool.js';
import {describeOwn} from './inharmonicity.js';
import {median} from './search.js';
import {recordingNote} from './recording.js';

const HOP = 441, WINDOW = 2646, STEP = HOP / SR, START = 0.03, SECONDS = 1.6;

// Complex numbers, [re, im], and vectors of them
const add = ([re1, im1], [re2, im2]) => [re1 + re2, im1 + im2];
const sub = ([re1, im1], [re2, im2]) => [re1 - re2, im1 - im2];
const mul = ([re1, im1], [re2, im2]) => [re1 * re2 - im1 * im2, re1 * im2 + im1 * re2];
const div = ([re1, im1], [re2, im2]) => {
    const size = re2 * re2 + im2 * im2;
    return [(re1 * re2 + im1 * im2) / size, (im1 * re2 - re1 * im2) / size];
};
const root = ([re, im]) => {
    const size = Math.hypot(re, im);
    return [Math.sqrt((size + re) / 2), (im < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (size - re) / 2))];
};
const dot = (one, other) => one.reduce((sum, [re, im], ix) => add(sum, mul([re, -im], other[ix])), [0, 0]);

// The two unknowns of two equations
function solve([[aa, ab], [ba, bb]], [one, other]) {
    const size = sub(mul(aa, bb), mul(ab, ba));
    return [div(sub(mul(one, bb), mul(other, ab)), size), div(sub(mul(other, aa), mul(one, ba)), size)];
}

// A partial's complex amplitude, every HOP - what's within its window's 60 Hz of its frequency
export function envelopeOf(samples, frequency) {
    const window = hannWindow(WINDOW), turn = 2 * Math.PI * frequency / SR, envelope = [];
    const last = Math.min(samples.length - WINDOW, Math.round((START + SECONDS) * SR));
    for (let from = Math.round(START * SR); from < last; from += HOP) {
        let re = 0, im = 0;
        for (let ix = 0; ix < WINDOW; ix++) {
            const value = samples[from + ix] * window[ix], phase = turn * (from + ix);
            re += value * Math.cos(phase);
            im -= value * Math.sin(phase);
        }
        envelope.push([4 * re / WINDOW, 4 * im / WINDOW]);
    }
    return envelope;
}

// How much of an envelope some vibrations (their poles, and their amplitudes) leave out - a share of it
function leftOut(envelope, poles, amplitudes) {
    let left = 0, all = 0, now = amplitudes;
    for (const value of envelope) {
        left += Math.hypot(...sub(value, now.reduce(add))) ** 2;
        all += Math.hypot(...value) ** 2;
        now = now.map((each, ix) => mul(each, poles[ix]));
    }
    return Math.sqrt(left / all);
}
const powersOf = (pole, count) => {
    const powers = [[1, 0]];
    while (powers.length < count) { powers.push(mul(powers.at(-1), pole)); }
    return powers;
};

// An envelope's two vibrations, the stronger first - each its frequency (Hz, re the envelope's), its fade (dB/s), and its level
// (dB) - with the share of the envelope that they leave out, and that one vibration would
const TURNS = 25;
export function twoVibrations(envelope) {
    // The copies' matrix's two strongest columns, by repeated multiplication
    const height = Math.floor(envelope.length / 2), width = envelope.length - height + 1;
    const orthogonal = ([one, other]) => {
        const unit = (vector) => {
            const size = Math.sqrt(dot(vector, vector)[0]);
            return vector.map(([re, im]) => [re / size, im / size]);
        };
        const first = unit(one), along = dot(first, other);
        return [first, unit(other.map((value, ix) => sub(value, mul(along, first[ix]))))];
    };
    let columns = orthogonal([0, 1].map((column) => (
        Array.from({'length': height}, (unused, ix) => [Math.cos(0.3 * column * ix + column), Math.sin(0.7 * column * ix)])
    )));
    for (let time = 0; time < TURNS; time++) {
        columns = orthogonal(columns.map((column) => {
            const across = Array.from({'length': width}, (unused, shift) => dot(envelope.slice(shift, shift + height), column));
            return column.map((unused, ix) => (
                across.reduce((sum, value, shift) => add(sum, mul(envelope[ix + shift], value)), [0, 0])
            ));
        }));
    }

    // A step in time turns the columns by a 2 x 2 matrix, whose eigenvalues are the poles
    const before = columns.map((column) => column.slice(0, -1)), after = columns.map((column) => column.slice(1));
    const square = before.map((one) => before.map((other) => dot(one, other)));
    const [[aa, ba], [ab, bb]] = after.map((column) => solve(square, before.map((one) => dot(one, column))));
    const trace = add(aa, bb), spread = root(sub(mul(trace, trace), mul([4, 0], sub(mul(aa, bb), mul(ab, ba)))));
    const poles = [add(trace, spread), sub(trace, spread)].map((twice) => mul([0.5, 0], twice));

    // Their amplitudes, by least squares
    const powers = poles.map((pole) => powersOf(pole, envelope.length));
    const amplitudes = solve(powers.map((one) => powers.map((other) => dot(one, other))), powers.map((one) => dot(one, envelope)));
    const early = envelope.slice(0, -1), single = div(dot(early, envelope.slice(1)), dot(early, early));
    const alone = powersOf(single, envelope.length), amplitude = div(dot(alone, envelope), dot(alone, alone));
    return {
        'left': leftOut(envelope, poles, amplitudes), 'leftByOne': leftOut(envelope, [single], [amplitude]),
        'vibrations': poles.map(([re, im], ix) => ({
            'frequency': Math.atan2(im, re) / (2 * Math.PI * STEP), 'fade': -20 * Math.log10(Math.hypot(re, im)) / STEP,
            'level': 20 * Math.log10(Math.hypot(...amplitudes[ix]))
        })).sort((one, other) => other.level - one.level)
    };
}

// Two vibrations that are heard apart: they explain what one doesn't, they're near each other, and both ring
const HEARD = -24, LEFT_MOST = 0.12, NEAR = -22, SPLIT = [0.08, 6], FADE_MOST = 60;
export const isPair = ({left, leftByOne, 'vibrations': [one, other]}) => (
    left < 0.5 * leftByOne && left < LEFT_MOST && other.level - one.level > NEAR &&
    Math.abs(one.frequency - other.frequency) > SPLIT[0] && Math.abs(one.frequency - other.frequency) < SPLIT[1] &&
    [one, other].every(({fade}) => fade > 0 && fade < FADE_MOST)
);

export function main([name = 'gretsch'], context) {
    const {root: measureRoot, log} = scriptContext(context);
    const folder = `${measureRoot}/strat/`, guitar = JSON.parse(readFileSync(`${folder}fit/${name}.json`, 'utf8'));
    const openNotes = readInstrument(instrumentPath('strat')).value('openNote'), source = `${folder}${guitar.folder}/dl`, pairs = [];
    for (const take of readdirSync(source).map(parseTake).filter((found) => found !== null)) {
        const [ix, fret] = placeOf(openNotes, take.note), samples = recordingNote(`${source}/${take.file}`, `${CACHE_ROOT}${name}`);
        const {partials} = describeOwn(samples, take.note), strongest = Math.max(...partials.map(({levels}) => levels[1]));
        for (const {'f': frequency} of partials.filter(({levels}) => levels[1] > strongest + HEARD)) {
            const found = twoVibrations(envelopeOf(samples, frequency));
            if (isPair(found)) {
                const [lower, higher] = [...found.vibrations].sort((one, other) => one.frequency - other.frequency);
                const longer = (higher.frequency - lower.frequency) / frequency * guitar.values.length.value[ix] * 2 ** (-fret / 12);
                pairs.push({ix, fret, frequency, lower, higher, longer});
            }
        }
    }

    // How much longer: each string's (m), open, and in its diameters, fretted - its frets' medians'
    const digits = (value, count) => (value === null ? '-' : value.toFixed(count)), {'value': gauge} = guitar.values.gauge;
    log(`${pairs.length} partials whose two vibrations are heard apart`);
    log('| string | open (mm) | fretted (its diameters - its frets\' median) |');
    log('|---|---|---|');
    openNotes.forEach((unused, ix) => {
        const string = pairs.filter((pair) => pair.ix === ix);
        const at = (fret) => median(string.filter((pair) => pair.fret === fret).map(({longer}) => longer));
        const frets = [...new Set(string.map(({fret}) => fret))].filter((fret) => fret > 0).map((fret) => at(fret) / gauge[ix]);
        const open = at(0);
        log(`| ${ix + 1} | ${digits(open && 1000 * open, 2)} | ${digits(median(frets), 2)} (${frets.length} frets) |`);
    });
    const fretted = pairs.filter(({fret}) => fret > 0).map(({longer, ix}) => longer / gauge[ix]);
    log(`fretted, all strings: ${digits(median(fretted), 2)} diameters`);

    // How the two compare: the lower one is the longer string's - the in-plane one
    log('| partials | pairs | the lower\'s fade (dB/s) | the higher\'s | their ratio | the lower\'s level (dB, re the higher\'s) |');
    log('|---|---|---|---|---|---|');
    for (const [low, high] of [[70, 300], [300, 700], [700, 1500], [1500, 4000]]) {
        const band = pairs.filter(({frequency}) => frequency >= low && frequency < high);
        const of = (valueOf) => digits(median(band.map(valueOf)), 2);
        log(`| ${low} - ${high} Hz | ${band.length} | ${of(({lower}) => lower.fade)} | ${of(({higher}) => higher.fade)} | ` +
            `${of(({lower, higher}) => lower.fade / higher.fade)} | ${of(({lower, higher}) => lower.level - higher.level)} |`);
    }
}

runScript(import.meta, main);
