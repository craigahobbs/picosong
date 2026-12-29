// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {dirname, join} from 'node:path';
import {instrumentPath, readInstrument} from '../../measure/strat/instrument.js';
import {mkdirSync, writeFileSync} from 'node:fs';
import {Buffer} from 'node:buffer';
import {SR} from '../../measure/dsp.js';
import {addNoise} from './util.js';
import {renderNote} from '../../lib/instruments/stringModel.js';


/**
 * Write a mono 24-bit WAV, as the fit's recording's are
 *
 * @param {string} path - The file's path
 * @param {Float32Array} samples - The samples
 * @param {number} rate - The sample rate, in Hz
 */
export function writePcm24(path, samples, rate) {
    const data = Buffer.alloc(44 + 3 * samples.length);
    data.write('RIFF', 0);
    data.writeUInt32LE(36 + 3 * samples.length, 4);
    data.write('WAVEfmt ', 8);
    data.writeUInt32LE(16, 16);
    data.writeUInt16LE(1, 20);
    data.writeUInt16LE(1, 22);
    data.writeUInt32LE(rate, 24);
    data.writeUInt32LE(3 * rate, 28);
    data.writeUInt16LE(3, 32);
    data.writeUInt16LE(24, 34);
    data.write('data', 36);
    data.writeUInt32LE(3 * samples.length, 40);
    samples.forEach((value, ix) => data.writeIntLE(Math.round(8388607 * value), 44 + 3 * ix, 3));
    mkdirSync(dirname(path), {'recursive': true});
    writeFileSync(path, data);
}


/**
 * Create a recording's spec
 *
 * @param {Object} pickupSettings - Its pickup settings, "fitting" and "heldOut"
 * @param {Object} strings - Its strings
 * @param {Object} frets - Its frets
 * @returns {Object}
 */
export const recordingSpec = (pickupSettings, strings, frets) => ({
    'recording': {'name': 'Test guitar', 'citation': 'nobody', 'license': 'CC0', 'url': 'https://example.com'},
    'split': {pickupSettings, strings, frets}
});


/**
 * Write a recording's spec and its notes - the model's notes at the bridge pickup, each peaking near full scale, with a
 * recording's noise
 *
 * @param {string} root - The measuring folders' directory
 * @param {string} name - The recording's name
 * @param {Object} spec - The recording's spec
 * @param {Array[]} notes - Each note's file, string's index, fret, force (N), and parts to switch on - and its burst of noise's
 *     level (dB), half a second in, if it has one
 */
export function writeRecording(root, name, spec, notes) {
    mkdirSync(join(root, 'strat/fit'), {'recursive': true});
    writeFileSync(join(root, `strat/fit/${name}.json`), JSON.stringify(spec));
    for (const [file, ix, fret, force, on, burst = -200] of notes) {
        const inst = readInstrument(instrumentPath('strat')).with({'overrides': {'fretCount': 22, 'pickupSelection': 'bridge'}, on});
        const {samples} = renderNote(inst, ix, fret, null, {force, 'seconds': 3.2, 'refuse': false});
        const gain = 0.9 / samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
        const noisy = addNoise(addNoise(samples.map((value) => value * gain), -80), burst, -60, 0.5);
        writePcm24(join(root, 'strat/dl', name, 'Clean', file), noisy, SR);
    }
}
