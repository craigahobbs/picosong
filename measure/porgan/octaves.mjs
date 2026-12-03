// Each take's level (dB) at its named pitch's octaves - from an octave below the name to two above - in its sustain
import {readdirSync} from 'node:fs';
import {readWav, spectrum, peakNear, SR, dB} from './dsp.mjs';
const NAMES = {'C': 0, 'D#': 3, 'F#': 6, 'A': 9};
for (const file of readdirSync('mono').sort()) {
    const m = file.match(/_([A-G]#?)(\d)(_rr1)?\.wav$/); if (!m) continue;
    const named = 12 * (Number(m[2]) + 1) + NAMES[m[1]];
    const x = readWav(`mono/${file}`), size = 32768, mag = spectrum(x, Math.round(3 * SR), size), binHz = SR / size;
    const level = (note) => { const p = peakNear(mag, binHz, 440 * 2 ** ((note - 69) / 12), 3 * binHz); return p === null ? '  .' : dB(p.amplitude).toFixed(0).padStart(4); };
    console.log(file.replace('.wav', '').padEnd(24), [-12, 0, 12, 19, 24, 31, 36].map((o) => `${o >= 0 ? '+' : ''}${o}:${level(named + o)}`).join(' '));
}
