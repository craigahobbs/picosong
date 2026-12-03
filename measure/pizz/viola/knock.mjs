// Measure the hammer's knock - the energy between the partials early in a note - in third-octave bands over time.
// usage: node knock.mjs Piano.mf.C6 ...

import {SR, dB, findOnset, readWav, spectrum} from '../../dsp.mjs';
import {analyzeNote} from './analyzePiano.mjs';

const NAMES = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11};

// Third-octave bands from 50 Hz to 12.5 kHz
export const KNOCK_BANDS = [];
for (let ix = 0; ix < 25; ix++) { KNOCK_BANDS.push(50 * 2 ** (ix / 3)); }

// The knock's band levels (dB re full scale, per band, as the RMS of a noise in the band) in frames over time - each
// frame's bins near a partial are left out, and the others are scaled up to the band's width
export function measureKnock(samples, analysis, onset, frameSize = 1024, hop = 256, seconds = 0.25) {
    const binHz = SR / frameSize;
    const isPartial = new Uint8Array(frameSize / 2);
    for (const {frequency} of analysis.partials) {
        const center = frequency / binHz;
        for (let bin = Math.floor(center - 2.5); bin <= Math.ceil(center + 2.5); bin++) {
            if (bin >= 0 && bin < isPartial.length) { isPartial[bin] = 1; }
        }
    }
    const frames = [];
    for (let start = onset - frameSize / 4; (start - onset) / SR < seconds; start += hop) {
        const mag = spectrum(samples, Math.round(start), frameSize);
        const bands = KNOCK_BANDS.map((center) => {
            const lo = center * 2 ** (-1 / 6), hi = center * 2 ** (1 / 6);
            let power = 0, count = 0, total = 0;
            for (let bin = Math.max(1, Math.ceil(lo / binHz)); bin < Math.min(mag.length, hi / binHz); bin++) {
                total += 1;
                if (!isPartial[bin]) { power += mag[bin] * mag[bin]; count += 1; }
            }
            // The mean power per bin, of the band's bins - as an RMS amplitude density
            return count >= 1 ? dB(Math.sqrt(power / count * total)) : null;
        });
        frames.push({'time': (start - onset + frameSize / 2) / SR, bands});
    }
    return frames;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    for (const name of process.argv.slice(2)) {
        const [, , noteName] = name.split('.');
        const [, pitch, octave] = noteName.match(/^([A-G]b?)(\d)$/);
        const note = 12 * (Number(octave) + 1) + NAMES[pitch];
        const samples = readWav(`ref/${name}.wav`);
        const onset = findOnset(samples);
        const frames = measureKnock(samples, analyzeNote(samples, note), onset);
        console.log(name, 'bands:', KNOCK_BANDS.map((f) => Math.round(f)).join(' '));
        for (const {time, bands} of frames.filter((f, ix) => ix % 3 === 0).slice(0, 12)) {
            console.log(time.toFixed(3).padStart(6), bands.map((v) => (v === null ? '  .' : v.toFixed(0).padStart(3))).join(' '));
        }
    }
}
