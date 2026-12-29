// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {strict as assert} from 'node:assert';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';


/** The project's directory */
export const projectRoot = fileURLToPath(new URL('../..', import.meta.url));


/** The recordings' sample rate */
export const sampleRate = 44100;


/**
 * Create a temporary folder for a test's measuring scripts, removed after the test - its context's "root" (the measuring
 * folders' directory) has copies of the kept measurements that are named, its "lib" has copies of the instruments' modules,
 * and what the scripts print is in its "lines"
 *
 * @param {Object} test - The test's context
 * @param {string[]} [kept] - The kept measurements (e.g. "bass/raw.json")
 * @returns {Object}
 */
export function measureFolder(test, kept = []) {
    const directory = mkdtempSync(join(tmpdir(), 'picosong-measure-'));
    test.after(() => rmSync(directory, {'recursive': true}));
    const [root, lib] = ['measure', 'instruments'].map((name) => join(directory, name));
    mkdirSync(root);
    for (const path of kept) {
        mkdirSync(join(root, dirname(path)), {'recursive': true});
        cpSync(join(projectRoot, 'measure', path), join(root, path));
    }
    cpSync(join(projectRoot, 'lib/instruments'), lib, {'recursive': true});
    const lines = [];
    return {root, lib, lines, 'env': {}, 'log': (...values) => lines.push(values.join(' '))};
}


/**
 * Get the instruments' modules that a script changed
 *
 * @param {Object} folder - The measuring folder
 * @returns {string[]} The names of the modules that aren't the library's, byte for byte
 */
export function changedModules({lib}) {
    return readdirSync(lib).filter((name) => (
        !readFileSync(join(lib, name)).equals(readFileSync(join(projectRoot, 'lib/instruments', name)))
    ));
}


/**
 * Create a random number generator (from -1 to 1) that's the same each time
 *
 * @param {number} seed - The seed
 * @returns {function}
 */
export function testRandom(seed) {
    let state = seed;
    return () => {
        state = (state * 1103515245 + 12345) % 2147483648;
        return state / 1073741824 - 1;
    };
}


/**
 * Add a ringing tone to samples, from a time
 *
 * @param {Float32Array} samples - The samples
 * @param {number} frequency - The tone's frequency, in Hz
 * @param {number} level - Its level at its start, in dB
 * @param {number} [fade] - Its fade, in dB per second
 * @param {number} [start] - Its start, in seconds
 * @param {number} [end] - Its end, in seconds
 * @returns {Float32Array}
 */
export function addTone(samples, frequency, level, fade = 0, start = 0, end = Infinity) {
    const from = Math.round(start * sampleRate), to = Math.min(samples.length, Math.round(end * sampleRate));
    for (let ix = from; ix < to; ix++) {
        const time = (ix - from) / sampleRate;
        samples[ix] += 10 ** ((level + fade * time) / 20) * Math.sin(2 * Math.PI * frequency * time);
    }
    return samples;
}


/**
 * Add white noise to samples, from a time
 *
 * @param {Float32Array} samples - The samples
 * @param {number} level - The noise's level (RMS) at its start, in dB
 * @param {number} [fade] - Its fade, in dB per second
 * @param {number} [start] - Its start, in seconds
 * @returns {Float32Array}
 */
export function addNoise(samples, level, fade = 0, start = 0) {
    const random = testRandom(1);
    const from = Math.round(start * sampleRate);
    for (let ix = from; ix < samples.length; ix++) {
        samples[ix] += Math.sqrt(3) * 10 ** ((level + fade * (ix - from) / sampleRate) / 20) * random();
    }
    return samples;
}


/**
 * Create silence
 *
 * @param {number} seconds - Its length
 * @returns {Float32Array}
 */
export const silence = (seconds) => new Float32Array(Math.round(seconds * sampleRate));


/**
 * Create a plucked note's recording - its onset at 50 ms, its partials each 3 dB below the one before (the first at -20 dB)
 * and fading faster, its pluck's noise, and a recording's faint noise
 *
 * @param {number} frequency - Its frequency, in Hz
 * @param {number} seconds - Its length
 * @param {Object} [options] - Its "inharmonicity", "count" of partials, and "knock" level (dB)
 * @returns {Float32Array}
 */
export function pluckedRecording(frequency, seconds, {inharmonicity = 1e-4, count = 12, knock = -50} = {}) {
    const samples = addNoise(addNoise(silence(seconds), -90), knock, -200, 0.05);
    for (let number = 1; number <= count; number++) {
        const partial = number * frequency * Math.sqrt(1 + inharmonicity * number * number);
        addTone(samples, partial, -17 - 3 * number, -8 - 2 * number, 0.05);
    }
    return samples;
}


/**
 * Create a held note's recording - harmonics each 4 dB below the one before (the first at -20 dB), and faint noise, between
 * silences
 *
 * @param {number} frequency - Its frequency, in Hz
 * @param {number} seconds - The note's length
 * @param {number} [gap] - The silences' length
 * @returns {Float32Array}
 */
export function heldRecording(frequency, seconds, gap = 0.3) {
    const samples = addNoise(silence(seconds + 2 * gap), -90);
    for (let number = 1; number <= 6; number++) {
        addTone(samples, number * frequency, -16 - 4 * number, 0, gap, gap + seconds);
    }
    return samples;
}


/**
 * Assert that a value is within a tolerance of what it should be
 *
 * @param {number} value - The value
 * @param {number} expected - What it should be
 * @param {number} tolerance - The most that it may differ
 * @param {string} [what] - What the value is, for the error
 */
export function assertNear(value, expected, tolerance, what = '') {
    assert.ok(Math.abs(value - expected) <= tolerance, `${what} ${value} isn't within ${tolerance} of ${expected}`);
}
