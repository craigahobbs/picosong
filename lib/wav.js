// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/wav */


// Write ASCII text to bytes
function writeASCII(bytes, offset, text) {
    for (let ix = 0; ix < text.length; ix++) {
        bytes[offset + ix] = text.charCodeAt(ix);
    }
}


/**
 * Encode audio as a WAV file - 16-bit PCM, mono
 *
 * @param {Float32Array|number[]} samples - The audio's mono samples, from -1 to 1 (values beyond are clipped)
 * @param {number} sampleRate - The audio's sample rate (Hz)
 * @returns {Uint8Array} The WAV file's bytes
 */
export function encodeWav(samples, sampleRate) {
    const dataBytes = samples.length * 2;
    const bytes = new Uint8Array(44 + dataBytes);
    const view = new DataView(bytes.buffer);
    writeASCII(bytes, 0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeASCII(bytes, 8, 'WAVE');
    writeASCII(bytes, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeASCII(bytes, 36, 'data');
    view.setUint32(40, dataBytes, true);
    for (let ix = 0; ix < samples.length; ix++) {
        view.setInt16(44 + ix * 2, Math.round(Math.max(-1, Math.min(1, samples[ix])) * 32767), true);
    }
    return bytes;
}
