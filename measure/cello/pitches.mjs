// Each stretch's note - the note in its string's range whose first harmonics are strongest in the stretch's middle
import {SR, noteName, peakNear, readWav, spectrum} from '../dsp.mjs';
import {runOf} from './notes.mjs';
import {segments} from './segments.mjs';

// A stretch's f0 - YIN's on its middle, refined by its first harmonics' peaks in a long window
export function f0Of(samples, start, end) {
    const mid = Math.round((start + end) / 2);
    const win = 4096, maxLag = Math.round(SR / 55), minLag = Math.round(SR / 1100);
    const diff = new Float64Array(maxLag + 1);
    for (let lag = 1; lag <= maxLag; lag++) {
        let sum = 0;
        for (let ix = mid - win / 2; ix < mid + win / 2; ix++) { const d = samples[ix] - samples[ix + lag]; sum += d * d; }
        diff[lag] = sum;
    }
    let running = 0, lag0 = 0;
    const norm = new Float64Array(maxLag + 1);
    for (let lag = 1; lag <= maxLag; lag++) { running += diff[lag]; norm[lag] = diff[lag] * lag / (running || 1); }
    for (let lag = minLag; lag < maxLag; lag++) {
        if (norm[lag] < 0.15) { while (lag + 1 < maxLag && norm[lag + 1] < norm[lag]) { lag++; } lag0 = lag; break; }
    }
    if (lag0 === 0) { let best = minLag; for (let lag = minLag; lag <= maxLag; lag++) { if (norm[lag] < norm[best]) { best = lag; } } lag0 = best; }
    let f0 = SR / lag0;
    const size = 32768, binHz = SR / size;
    const mag = spectrum(samples, Math.max(start, mid - size / 2), size);
    let sumF = 0, sumW = 0;
    for (let n = 1; n <= 4; n++) {
        const peak = peakNear(mag, binHz, n * f0, n * f0 * 0.02);
        if (peak !== null) { sumF += peak.amplitude * peak.frequency / n; sumW += peak.amplitude; }
    }
    if (sumW > 0) { f0 = sumF / sumW; }
    return f0;
}

export function runNotes(path) {
    const name = path.split('/').pop();
    const run = runOf(name);
    const samples = readWav(path);
    const {found} = segments(samples);
    const notes = found.map((f) => {
        const f0 = f0Of(samples, f.start, f.end);
        const exact = 69 + 12 * Math.log2(f0 / 440);
        return {...f, f0, 'note': Math.round(exact), 'cents': 100 * (exact - Math.round(exact))};
    });
    return {name, run, samples, notes};
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    for (const path of process.argv.slice(2)) {
        const {name, run, notes} = runNotes(path);
        const seq = notes.map((n) => n.note);
        const ascending = seq.every((n, ix) => ix === 0 || n === seq[ix - 1] + 1);
        console.log(name.replace('.wav', '').padEnd(26), ascending ? 'chromatic' : 'IRREGULAR', notes.map((n) => `${noteName(n.note)}${n.cents >= 0 ? '+' : ''}${n.cents.toFixed(0)}`).join(' '));
    }
}
