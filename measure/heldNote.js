// A held (bowed) note's measurements: its pitch track (vibrato), each harmonic's level, attack, and movement with the
// vibrato, its noise between the harmonics, and its release.
import {SR, dB, mean, median, noteFrequency, peakNear, spectrum} from './dsp.js';

export const HOP = 256;
const NOISE_BANDS = 30; // third-octave bands from 50 Hz
export const bandCenter = (band) => 50 * 2 ** (band / 3);

function frameSize(f0) {
    let size = 2048;
    while (size / SR < 6 / f0 && size < 8192) { size *= 2; }
    return size;
}

// The harmonics' track - for each frame, its f0 and each harmonic's amplitude
export function track(samples, start, end, note, maxHarmonics = 48) {
    const nominal = noteFrequency(note);
    const size = frameSize(nominal), binHz = SR / size;
    const count = Math.max(1, Math.min(maxHarmonics, Math.floor(12000 / nominal)));
    const frames = [];
    let f0 = nominal;
    for (let center = start; center < end; center += HOP) {
        const mag = spectrum(samples, center - size / 2, size);
        // f0 from the first harmonics - weighted by their amplitude
        let sumF = 0, sumW = 0;
        for (let number = 1; number <= Math.min(6, count); number++) {
            const {amplitude, frequency} = peakNear(mag, binHz, number * f0, Math.max(0.25 * f0, 2 * binHz) / 2);
            sumF += amplitude * frequency / number; sumW += amplitude;
        }
        const measured = sumF / sumW;
        if (Math.abs(1200 * Math.log2(measured / nominal)) < 80) { f0 = measured; }
        const amps = new Float64Array(count);
        for (let number = 1; number <= count; number++) {
            amps[number - 1] = peakNear(mag, binHz, number * f0, Math.max(0.2 * f0, 1.5 * binHz)).amplitude;
        }
        frames.push({'time': (center - start) / SR, f0, amps, mag, size});
    }
    return {frames, count, nominal};
}

// The modulation of a value at a rate (Hz) - the values are the track's frames', less their mean: its depth, and its phase
export function modulationAt(values, rate) {
    let re = 0, im = 0;
    values.forEach((value, ix) => {
        const angle = 2 * Math.PI * rate * ix * HOP / SR;
        re += value * Math.cos(angle);
        im += value * Math.sin(angle);
    });
    return {rate, 'depth': 2 * Math.hypot(re, im) / values.length, 'phase': Math.atan2(im, re)};
}

// The values' deepest modulation, from 3 to 8 Hz - a vibrato's
export function modulation(values) {
    let best = {'rate': 0, 'depth': 0, 'phase': 0};
    for (let rate = 3; rate <= 8; rate += 0.05) {
        const fit = modulationAt(values, rate);
        if (fit.depth > best.depth) { best = fit; }
    }
    return best;
}

// A vibrato's modulation of a note's loudness, over the note's middle - its rate (Hz), its depth (dB - the total level's),
// and each harmonic's depth, signed by its phase against the total's (louder with the note, +)
export function loudnessVibrato(samples, start, end, note) {
    const {frames, count} = track(samples, start, end, note);
    const mid = frames.slice(Math.floor(frames.length * 0.25), Math.floor(frames.length * 0.85));
    const lessMean = (values) => { const average = mean(values); return values.map((value) => value - average); };
    const {rate, depth, phase} = modulation(lessMean(mid.map(({amps}) => dB(Math.hypot(...amps)))));
    const harmonics = Array.from({'length': count}, (unused, ix) => {
        const fit = modulationAt(lessMean(mid.map(({amps}) => dB(amps[ix]))), rate);
        return Math.cos(fit.phase - phase) < 0 ? -fit.depth : fit.depth;
    });
    return {rate, depth, harmonics};
}


// Each of a spectrum's bins' third-octave band - each size's are computed once
const sizeBands = new Map();
function binBandsOf(size) {
    if (!sizeBands.has(size)) {
        sizeBands.set(size, Float64Array.from({'length': size / 2}, (unused, bin) => Math.round(3 * Math.log2(bin * (SR / size) / 50))));
    }
    return sizeBands.get(size);
}


// Measure a held note - from its start to its end (samples)
export function analyzeNote(samples, start, end, note, maxHarmonics = 48) {
    const {frames, count, nominal} = track(samples, start, end, note, maxHarmonics);
    const total = frames.map((frame) => dB(Math.hypot(...frame.amps)));
    const sustainLevel = median(total.slice(Math.floor(frames.length * 0.3), Math.floor(frames.length * 0.8)));

    // The attack - when the total first reaches 3 dB below the sustain's; the sustain is from then to 0.2 s before the end
    const attackIx = Math.max(1, total.findIndex((level) => level > sustainLevel - 3));
    const releaseIx = Math.max(attackIx + 10, frames.length - Math.round(0.2 * SR / HOP));
    const sustain = frames.slice(attackIx + Math.round(0.1 * SR / HOP), releaseIx);

    // The pitch - its mean, its vibrato's rate and depth (cents), from the sustain's cents track
    const cents = sustain.map((frame) => 1200 * Math.log2(frame.f0 / nominal));
    const meanCents = mean(cents);
    const dev = cents.map((value) => value - meanCents);
    const vibrato = modulation(dev);
    const devRms = Math.sqrt(dev.reduce((sum, value) => sum + value * value, 0) / dev.length);

    // Each harmonic's level (dB, of the sustain's median), its attack (seconds to 3 dB below), its movement with the vibrato
    // (dB per cent of the vibrato - a body resonance's slope), and its other fluctuation (dB RMS)
    const harmonics = [];
    for (let number = 1; number <= count; number++) {
        const levels = sustain.map((frame) => dB(frame.amps[number - 1]));
        const level = median(levels);
        const all = frames.map((frame) => dB(frame.amps[number - 1]));
        const attack = Math.max(0, all.findIndex((value) => value > level - 3)) * HOP / SR;
        // regression of the level on the cents deviation
        let sxy = 0, sxx = 0;
        const meanLevel = mean(levels);
        levels.forEach((value, ix) => { sxy += (value - meanLevel) * dev[ix]; sxx += dev[ix] * dev[ix]; });
        const slope = sxx > 0 ? sxy / sxx : 0;
        let res = 0;
        levels.forEach((value, ix) => { res += (value - meanLevel - slope * dev[ix]) ** 2; });
        // the fast fluctuation - the level less its 0.3 s moving average
        const half = Math.round(0.15 * SR / HOP);
        let fastSum = 0, fastCount = 0;
        for (let ix = half; ix < levels.length - half; ix++) {
            let avg = 0;
            for (let ixNear = ix - half; ixNear <= ix + half; ixNear++) { avg += levels[ixNear]; }
            avg /= 2 * half + 1;
            fastSum += (levels[ix] - avg) ** 2; fastCount++;
        }
        const fast = fastCount > 0 ? Math.sqrt(fastSum / fastCount) : 0;
        harmonics.push({level, attack, slope, 'jitter': Math.sqrt(res / levels.length), fast});
    }

    // The noise between the harmonics, in third-octave bands, in the sustain and in the attack's first 80 ms (dB, of a
    // band's RMS)
    const noiseOf = (picked) => {
        const bands = new Array(NOISE_BANDS).fill(0).map(() => []);
        for (const frame of picked) {
            const binHz = SR / frame.size;
            const binBands = binBandsOf(frame.size);
            for (let bin = 2; bin < frame.mag.length; bin++) {
                const band = binBands[bin];
                if (band < 0 || band >= NOISE_BANDS) { continue; }
                const frequency = bin * binHz;
                const nearest = Math.round(frequency / frame.f0);
                if (nearest >= 1 && Math.abs(frequency - nearest * frame.f0) < Math.max(0.25 * frame.f0, 3 * binHz)) { continue; }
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

// A note's measurements as they're kept - its levels relative to the note's, and each harmonic's as
// [its level, its attack, its waver, its fast fluctuation]
export function keptNote(analysis) {
    const relative = (level) => (level === null ? null : level - analysis.level);
    return {
        ...analysis, 'harmonics': analysis.harmonics.map(({level, attack, jitter, fast}) => [relative(level), attack, jitter, fast]),
        'noise': analysis.noise.map(relative), 'attackNoise': analysis.attackNoise.map(relative)
    };
}
