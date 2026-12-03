// A held (bowed) note's measurements: its pitch track (vibrato), each harmonic's level, attack, and movement with the
// vibrato, its noise between the harmonics, and its release.
import {SR, dB, noteFrequency, peakNear, spectrum} from '../dsp.mjs';

export const HOP = 256;
const NOISE_BANDS = 30; // third-octave bands from 50 Hz
export const bandCenter = (band) => 50 * 2 ** (band / 3);

function frameSize(f0) {
    let size = 2048;
    while (size / SR < 6 / f0 && size < 8192) { size *= 2; }
    return size;
}

// The harmonics' track - for each frame, its f0 and each harmonic's amplitude
export function track(samples, start, end, note) {
    const nominal = noteFrequency(note);
    const size = frameSize(nominal), binHz = SR / size;
    // the pipe organ's harmonics are of half its note's frequency (its 16' tones are the odd ones) - twice as many
    const count = Math.max(1, Math.min(96, Math.floor(12000 / nominal)));
    const frames = [];
    let f0 = nominal;
    for (let center = start; center < end; center += HOP) {
        const mag = spectrum(samples, center - size / 2, size);
        // f0 from the first harmonics - weighted by their amplitude
        let sumF = 0, sumW = 0;
        for (let n = 1; n <= Math.min(6, count); n++) {
            const peak = peakNear(mag, binHz, n * f0, Math.max(0.25 * f0, 2 * binHz) / 2);
            if (peak !== null) { sumF += peak.amplitude * peak.frequency / n; sumW += peak.amplitude; }
        }
        const measured = sumW > 0 ? sumF / sumW : f0;
        if (Math.abs(1200 * Math.log2(measured / nominal)) < 80) { f0 = measured; }
        const amps = new Float64Array(count);
        for (let n = 1; n <= count; n++) {
            const peak = peakNear(mag, binHz, n * f0, Math.max(0.2 * f0, 1.5 * binHz));
            amps[n - 1] = peak === null ? 0 : peak.amplitude;
        }
        // the noise between the harmonics - each third-octave band's median magnitude away from the harmonics
        frames.push({'time': (center - start) / SR, f0, amps, mag, size});
    }
    return {frames, count, nominal};
}

const median = (values) => {
    const sorted = values.toSorted((a, b) => a - b);
    return sorted.length === 0 ? NaN : sorted[Math.floor(sorted.length / 2)];
};

export function analyzeNote(samples, start, end, note) {
    const {frames, count, nominal} = track(samples, start, end, note);
    const total = frames.map((frame) => dB(Math.hypot(...frame.amps)));
    const sustainLevel = median(total.slice(Math.floor(frames.length * 0.3), Math.floor(frames.length * 0.8)));

    // The attack - when the total first reaches 3 dB below the sustain's; the sustain is from then to 0.2 s before the end
    const attackIx = Math.max(1, total.findIndex((level) => level > sustainLevel - 3));
    const releaseIx = Math.max(attackIx + 10, frames.length - Math.round(0.2 * SR / HOP));
    const sustain = frames.slice(attackIx + Math.round(0.1 * SR / HOP), releaseIx);

    // The pitch - its mean, its vibrato's rate and depth (cents), from the sustain's cents track
    const cents = sustain.map((frame) => 1200 * Math.log2(frame.f0 / nominal));
    const meanCents = cents.reduce((a, b) => a + b, 0) / cents.length;
    const dev = cents.map((c) => c - meanCents);
    const frameRate = SR / HOP;
    let vibrato = {'rate': 0, 'depth': 0, 'phase': 0};
    for (let rate = 3; rate <= 8; rate += 0.05) {
        let re = 0, im = 0;
        dev.forEach((d, ix) => { const a = 2 * Math.PI * rate * ix / frameRate; re += d * Math.cos(a); im += d * Math.sin(a); });
        const depth = 2 * Math.hypot(re, im) / dev.length;
        if (depth > vibrato.depth) { vibrato = {rate, depth, 'phase': Math.atan2(im, re)}; }
    }
    const devRms = Math.sqrt(dev.reduce((a, d) => a + d * d, 0) / dev.length);

    // Each harmonic's level (dB, of the sustain's median), its attack (seconds to 3 dB below), its movement with the vibrato
    // (dB per cent of the vibrato - a body resonance's slope), and its other fluctuation (dB RMS)
    const harmonics = [];
    for (let n = 1; n <= count; n++) {
        const levels = sustain.map((frame) => dB(frame.amps[n - 1]));
        const level = median(levels);
        const all = frames.map((frame) => dB(frame.amps[n - 1]));
        const attack = Math.max(0, all.findIndex((l) => l > level - 3)) * HOP / SR;
        // regression of the level on the cents deviation
        let sxy = 0, sxx = 0;
        const meanLevel = levels.reduce((a, b) => a + b, 0) / levels.length;
        levels.forEach((l, ix) => { sxy += (l - meanLevel) * dev[ix]; sxx += dev[ix] * dev[ix]; });
        const slope = sxx > 0 ? sxy / sxx : 0;
        let res = 0;
        levels.forEach((l, ix) => { res += (l - meanLevel - slope * dev[ix]) ** 2; });
        // the fast fluctuation - the level less its 0.3 s moving average
        const half = Math.round(0.15 * SR / HOP);
        let fastSum = 0, fastCount = 0;
        for (let ix = half; ix < levels.length - half; ix++) {
            let avg = 0;
            for (let k = ix - half; k <= ix + half; k++) { avg += levels[k]; }
            avg /= 2 * half + 1;
            fastSum += (levels[ix] - avg) ** 2; fastCount++;
        }
        const fast = fastCount > 0 ? Math.sqrt(fastSum / fastCount) : 0;
        harmonics.push({n, level, attack, slope, 'jitter': Math.sqrt(res / levels.length), fast});
    }

    // The noise between the harmonics, in third-octave bands, in the sustain and in the attack's first 80 ms (dB, of a
    // band's RMS)
    const noiseOf = (picked) => {
        const bands = new Array(NOISE_BANDS).fill(0).map(() => []);
        for (const frame of picked) {
            const binHz = SR / frame.size;
            for (let bin = 2; bin < frame.mag.length; bin++) {
                const f = bin * binHz;
                const nearest = Math.round(f / frame.f0);
                if (nearest >= 1 && Math.abs(f - nearest * frame.f0) < Math.max(0.25 * frame.f0, 3 * binHz)) { continue; }
                const band = Math.round(3 * Math.log2(f / 50));
                if (band < 0 || band >= NOISE_BANDS) { continue; }
                bands[band].push(frame.mag[bin]);
            }
        }
        return bands.map((values, band) => {
            if (values.length === 0) { return null; }
            // a band's RMS: its median bin's magnitude (a Hann window's noise bandwidth) times its bins' count
            const binHz = SR / picked[0].size;
            const bandwidth = bandCenter(band) * (2 ** (1 / 6) - 2 ** (-1 / 6));
            const perBin = median(values) / Math.sqrt(2) / Math.sqrt(1.5) * 0.5;
            return dB(perBin * Math.sqrt(bandwidth / binHz) * 1.2);
        });
    };
    const attackFrames = frames.filter((frame) => frame.time < 0.08);
    const noise = noiseOf(sustain.filter((unused, ix) => ix % 4 === 0));
    const attackNoise = noiseOf(attackFrames);

    // The release - the total's fade (dB per second) after the bow stops: the last 0.6 s's steepest 150 ms
    const tail = total.slice(Math.max(0, frames.length - Math.round(0.6 * SR / HOP)));
    let fade = 0;
    const span = Math.round(0.15 * SR / HOP);
    for (let ix = 0; ix + span < tail.length; ix++) { fade = Math.min(fade, (tail[ix + span] - tail[ix]) / 0.15); }

    return {
        note, 'cents': meanCents, 'level': sustainLevel, 'attack': attackIx * HOP / SR, vibrato, devRms,
        harmonics, noise, attackNoise, fade, 'seconds': (end - start) / SR
    };
}
