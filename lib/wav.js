// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/wav */


// Write ASCII text to bytes
function writeASCII(bytes, offset, text) {
    for (let ix = 0; ix < text.length; ix++) {
        bytes[offset + ix] = text.charCodeAt(ix);
    }
}


/**
 * Encode audio as a WAV file - 16-bit PCM, of one channel or more (stereo's are the left and the right)
 *
 * @param {Array<Float32Array|number[]>} channels - The audio's channels' samples, from -1 to 1 (values beyond are
 *     clipped) - as long as each other
 * @param {number} sampleRate - The audio's sample rate (Hz)
 * @returns {Uint8Array} The WAV file's bytes
 */
export function encodeWav(channels, sampleRate) {
    const channelCount = channels.length;
    const [{length}] = channels;
    const dataBytes = length * channelCount * 2;
    const bytes = new Uint8Array(44 + dataBytes);
    const view = new DataView(bytes.buffer);
    writeASCII(bytes, 0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeASCII(bytes, 8, 'WAVE');
    writeASCII(bytes, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channelCount, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * channelCount * 2, true);
    view.setUint16(32, channelCount * 2, true);
    view.setUint16(34, 16, true);
    writeASCII(bytes, 36, 'data');
    view.setUint32(40, dataBytes, true);
    for (let ix = 0; ix < length; ix++) {
        for (const [ixChannel, samples] of channels.entries()) {
            const value = Math.round(Math.max(-1, Math.min(1, samples[ix])) * 32767);
            view.setInt16(44 + (ix * channelCount + ixChannel) * 2, value, true);
        }
    }
    return bytes;
}
