// Convert the recordings to float WAVs in ref/, and print each one's pitch (from its spectrum's strongest low peak)
import {mkdirSync, readdirSync} from 'node:fs';
import {readMono} from '../perc/survey.mjs';
import {SR, spectrum} from '../dsp.mjs';
import {writeFileSync} from 'node:fs';
// A float WAV (as ../bass/ref's - dsp.mjs's readWav reads them)
const writeWav = (path, samples) => {
    const data = Buffer.alloc(44 + samples.length * 4);
    data.write('RIFF', 0); data.writeUInt32LE(36 + samples.length * 4, 4); data.write('WAVE', 8);
    data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(3, 20); data.writeUInt16LE(1, 22);
    data.writeUInt32LE(SR, 24); data.writeUInt32LE(SR * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(32, 34);
    data.write('data', 36); data.writeUInt32LE(samples.length * 4, 40);
    for (let ix = 0; ix < samples.length; ix++) { data.writeFloatLE(samples[ix], 44 + 4 * ix); }
    writeFileSync(path, data);
};
mkdirSync('ref', {'recursive': true});
for (const file of readdirSync('dl').filter((f) => f.endsWith('.wav')).sort()) {
    const x = readMono(`dl/${file}`);
    writeWav(`ref/${file}`, x);
    if (!file.includes('_mf_')) { continue; }
    const mag = spectrum(x, Math.round(0.1 * SR), 65536);
    // the fundamental - the lowest peak within 20 dB of the strongest below 1 kHz
    let top = 0;
    for (let k = 20; k < 1000 * 65536 / SR; k++) { top = Math.max(top, mag[k]); }
    let f0 = null;
    for (let k = 20; k < 1000 * 65536 / SR && f0 === null; k++) {
        if (mag[k] > top / 10 && mag[k] >= mag[k - 1] && mag[k] >= mag[k + 1]) { f0 = k * SR / 65536; }
    }
    const note = 69 + 12 * Math.log2(f0 / 440);
    console.log(file.padEnd(16), (x.length / SR).toFixed(1) + 's', f0.toFixed(1) + 'Hz', 'note', note.toFixed(2));
}
