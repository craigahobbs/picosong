// A plucked or struck note's measurements - its pitch and its inharmonicity, each partial's level and its two fades, and
// its knock's noise (a piano's hammer's, a string's pluck's)
import {SR, dB, findOnset, lineFit, noteFrequency, peakNear, spectrum} from './dsp.js';

const MAXF = 16000;


//
// The note's segment, and its pitch
//

// A high-pass filter (two poles) - it removes the room's rumble
export function highPass(samples, cutoff = 20) {
    const out = new Float32Array(samples.length);
    const w = Math.tan(Math.PI * cutoff / SR);
    const q = Math.SQRT1_2;
    const norm = 1 / (1 + w / q + w * w);
    const b0 = norm, b1 = -2 * norm, b2 = norm, a1 = 2 * (w * w - 1) * norm, a2 = (1 - w / q + w * w) * norm;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let ix = 0; ix < samples.length; ix++) {
        const x = samples[ix];
        const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        out[ix] = y; x2 = x1; x1 = x; y2 = y1; y1 = y;
    }
    return out;
}

// The pitch - the fractional note, within 80 cents of the nominal, whose first eight harmonics are strongest
export function truePitch(samples, note, start) {
    const size = 65536;
    const mag = spectrum(samples, start, Math.min(size, 2 ** Math.floor(Math.log2(samples.length - start))), 2);
    const binHz = SR / (mag.length * 2);
    let best = null;
    for (let cents = -80; cents <= 80; cents += 1) {
        const f0 = 440 * 2 ** ((note + cents / 100 - 69) / 12);
        let score = 0;
        for (let n = 1; n <= 8; n++) {
            const bin = n * f0 * Math.sqrt(1 + 1e-4 * n * n) / binHz;
            let peak = 0;
            for (let b = Math.floor(bin - 1); b <= Math.ceil(bin + 1); b++) { peak = Math.max(peak, mag[b] ?? 0); }
            score += Math.log(peak + 1e-12);
        }
        if (best === null || score > best.score) { best = {cents, score}; }
    }
    return note + best.cents / 100;
}

// The tuning and the inharmonicity - the first twelve harmonics' peaks near the pitch's, fitted: (f_n / n)^2 = f0^2 (1 + B n^2)
export function fitPitch(samples, pitch, start) {
    const size = 32768;
    const mag = spectrum(samples, start, Math.min(size, 2 ** Math.floor(Math.log2(samples.length - start))), 2);
    const binHz = SR / (mag.length * 2);
    const nominal = 440 * 2 ** ((pitch - 69) / 12);
    const found = [];
    for (let n = 1; n <= 12; n++) {
        const peak = peakNear(mag, binHz, n * nominal, Math.max(2, 0.015 * n * nominal));
        // (a high note's highest harmonics are above the recording's)
        if (peak !== null) { found.push({n, 'frequency': peak.frequency}); }
    }
    const [intercept, slope] = lineFit(found.map(({n}) => n * n), found.map(({n, frequency}) => (frequency / n) ** 2));
    if (found.length >= 4 && intercept > 0 && Math.abs(Math.sqrt(intercept) / nominal - 1) < 0.01) {
        return {'f0': Math.sqrt(intercept), 'B': Math.min(Math.max(slope / intercept, 0), 3e-4)};
    }
    return {'f0': nominal, 'B': 0};
}


//
// The partials
//

// A plucked note's onset - its pluck's: where its level first rises to a good part of its peak's. A quiet note's recording
// has sounds before its pluck (a finger on the string, the last note's end, the recording's gate opening) that are louder
// than a few hundredths of it.
const PLUCK_LEAST = 0.25;
export const pluckOnset = (samples) => findOnset(samples, PLUCK_LEAST);

// A line fitted to weighted points (at more than one time) - its intercept, its slope, and its weighted RMS residual
const FIT_WEIGHT = 30;
function weightedLineFit(xs, ys, ws) {
    let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < xs.length; i++) { sw += ws[i]; sx += ws[i] * xs[i]; sy += ws[i] * ys[i]; sxx += ws[i] * xs[i] * xs[i]; sxy += ws[i] * xs[i] * ys[i]; }
    const slope = (sw * sxy - sx * sy) / (sw * sxx - sx * sx);
    const intercept = (sy - slope * sx) / sw;
    let res = 0;
    for (let i = 0; i < xs.length; i++) { res += ws[i] * (ys[i] - intercept - slope * xs[i]) ** 2; }
    return [intercept, slope, Math.sqrt(res / sw)];
}

// Measure a note's partials - its tuning and its inharmonicity are fitted to them, unless they're known ("fixed")
const START_MOST = 6;
export function analyzeNote(samples, note, fixed = null) {
    const onset = pluckOnset(samples);
    const nominal = noteFrequency(note);

    // The tuning and the inharmonicity, from a long frame shortly after the attack
    const size = note < 48 ? 65536 : note < 72 ? 32768 : 16384;
    const pad = 2;
    const mag = spectrum(samples, onset + Math.round(0.02 * SR), size, pad);
    const binHz = SR / (size * pad);
    let peakAll = 0;
    for (const value of mag) { peakAll = Math.max(peakAll, value); }
    let f0 = nominal, B = note < 40 ? 3e-4 : note < 70 ? 2e-4 : 1e-3;
    let found = [];
    for (let pass = 0; pass < 4; pass++) {
        found = [];
        const nMax = Math.min([12, 30, 60, 120][pass], Math.floor(MAXF / f0));
        for (let n = 1; n <= nMax; n++) {
            const predicted = n * f0 * Math.sqrt(1 + B * n * n);
            if (predicted > MAXF) { break; }
            const peak = peakNear(mag, binHz, predicted, Math.min(0.25 * f0, 4 + predicted * 0.004));
            if (peak.amplitude > peakAll * 10 ** (-60 / 20)) {
                found.push({n, 'frequency': peak.frequency, 'amplitude': peak.amplitude});
            }
        }
        // (f_n / n)^2 = f0^2 + f0^2 B n^2
        const usable = found.filter(({n}) => n >= (note < 36 ? 2 : 1));
        if (usable.length >= 3) {
            const [intercept, slope] = lineFit(usable.map(({n}) => n * n), usable.map(({n, frequency}) => (frequency / n) ** 2));
            if (intercept > 0) {
                f0 = Math.sqrt(intercept);
                B = Math.max(slope / intercept, 1e-6);
            }
        }
    }

    if (fixed !== null) {
        ({f0, B} = fixed);
    }

    // Track each partial: its amplitude in frames over time
    const partials = [];
    for (let n = 1; n <= 250; n++) {
        const frequency = n * f0 * Math.sqrt(1 + B * n * n);
        if (frequency > MAXF) { break; }
        partials.push({n, frequency});
    }
    const frameSize = Math.max(2048, 2 ** Math.ceil(Math.log2(5 * SR / f0)));
    const hop = 512;
    const tPad = 2;
    const tBinHz = SR / (frameSize * tPad);
    const seconds = Math.min((samples.length - onset) / SR - frameSize / SR, 30);
    const times = [];
    const tracks = partials.map(() => []);
    const floorTrack = [];
    for (let start = onset; (start - onset) / SR < seconds; start += hop * ((start - onset) / SR > 1.5 ? 4 : 1)) {
        const frame = spectrum(samples, start, frameSize, tPad);
        times.push((start - onset + frameSize / 2) / SR);
        partials.forEach(({frequency}, ix) => {
            const peak = peakNear(frame, tBinHz, frequency, Math.min(0.3 * f0, 1.5 * SR / frameSize));
            tracks[ix].push(peak.amplitude);
        });
        // A noise floor - the median magnitude between 2 and 8 kHz, between partials
        const values = [];
        for (let bin = Math.floor(2000 / tBinHz); bin < Math.floor(8000 / tBinHz); bin += 7) { values.push(frame[bin]); }
        values.sort((a, b) => a - b);
        floorTrack.push(values[Math.floor(values.length / 2)]);
    }

    // Fit each partial's envelope with two straight lines in dB (a two-stage decay), from its peak to where it nears the floor
    const result = [];
    partials.forEach(({n, frequency}, ix) => {
        const levels = tracks[ix].map((value) => dB(value));
        let ixPeak = 0;
        for (let i = 0; i < Math.min(levels.length, 40); i++) { if (levels[i] > levels[ixPeak]) { ixPeak = i; } }
        const peakLevel = levels[ixPeak];
        if (peakLevel < dB(floorTrack[ixPeak]) + 10) { return; }

        // The usable range - until the level is within 8 dB of the floor (smoothed)
        let ixEnd = ixPeak + 1;
        for (; ixEnd < levels.length; ixEnd++) {
            const floor = dB(floorTrack[ixEnd]) + 8;
            const smooth = (levels[ixEnd] + levels[ixEnd - 1] + (levels[ixEnd + 1] ?? levels[ixEnd])) / 3;
            if (smooth < floor || smooth < peakLevel - 70) { break; }
        }
        const xs = times.slice(ixPeak, ixEnd), ys = levels.slice(ixPeak, ixEnd);
        if (xs.length < 4) {
            result.push({n, frequency, 'level': peakLevel, 'level0': peakLevel, 'slope1': -200, 'knee': 0, 'slope2': -200, 'end': times[ixEnd] ?? 0});
            return;
        }
        // Single line, and the best two-line fit (by its knee). A frame's weight is its level's - a tenth for each FIT_WEIGHT
        // dB below the partial's peak: a partial is heard while it's loud, and a fit that weighs its long, quiet end as much
        // misses a quick fall at its start.
        const ws = ys.map((y) => 10 ** ((y - peakLevel) / FIT_WEIGHT));
        const [i0, s0, r0] = weightedLineFit(xs, ys, ws);
        let best = {'level0': i0, 'slope1': s0, 'knee': xs[xs.length - 1], 'slope2': s0, 'rms': r0};
        for (let k = 3; k < xs.length - 3; k += Math.max(1, Math.floor(xs.length / 60))) {
            const ws1 = ws.slice(0, k + 1);
            const [a1, b1, r1] = weightedLineFit(xs.slice(0, k + 1), ys.slice(0, k + 1), ws1);
            const kneeLevel = a1 + b1 * xs[k];
            // The second line starts at the knee level
            const xs2 = xs.slice(k).map((x) => x - xs[k]), ys2 = ys.slice(k).map((y) => y - kneeLevel), ws2 = ws.slice(k);
            let sxy = 0, sxx = 0;
            for (let i = 0; i < xs2.length; i++) { sxy += ws2[i] * xs2[i] * ys2[i]; sxx += ws2[i] * xs2[i] * xs2[i]; }
            const b2 = sxy / sxx;
            let r2 = 0;
            for (let i = 0; i < xs2.length; i++) { r2 += ws2[i] * (ys2[i] - b2 * xs2[i]) ** 2; }
            const sum1 = ws1.reduce((a, b) => a + b);
            const rms = Math.sqrt((r1 * r1 * sum1 + r2) / (sum1 + ws2.reduce((a, b) => a + b)));
            if (rms < best.rms - 0.05 && b2 > b1) {
                best = {'level0': a1, 'slope1': b1, 'knee': xs[k], 'slope2': b2, rms};
            }
        }
        // A partial that rises at first (its strings' beating) starts at its peak - not above it. One that fades from the
        // first frame did start above the frame's level, which is its level at the frame's middle - by its first fade's, but
        // no more than START_MOST: a few frames' fade, at a pluck, isn't measured well enough to follow it further.
        best.level0 = Math.min(best.level0, peakLevel + 1 + (ixPeak === 0 ? Math.min(-Math.min(best.slope1, 0) * xs[0], START_MOST) : 0));
        result.push({n, frequency, 'level': peakLevel, ...best, 'end': xs[xs.length - 1]});
    });
    return {f0, B, 'cents': 1200 * Math.log2(f0 / nominal), 'peak': dB(peakAll), 'partials': result, times, tracks, 'trackN': partials.map(({n}) => n)};
}


//
// The knock
//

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

// A note's knock - its bands' levels as the note starts, and their decay (dB per second - of the bands from 300 to 1000 Hz,
// from then to a tenth of a second), or null if it can't be measured (a low note's partials are too near each other)
export const MID_BANDS = [8, 9, 10, 11, 12];
export function knockLevel(bands) {
    const values = MID_BANDS.map((ix) => bands[ix]).filter((value) => value !== null);
    return values.length ? values.reduce((a, b) => a + b) / values.length : null;
}
const knockFrame = (f0) => Math.min(4096, Math.max(1024, 2 ** Math.ceil(Math.log2(8 * SR / f0))));
const KNOCK_HOP = 256;
export function measureNoteKnock(samples, analysis, f0) {
    const frames = measureKnock(samples, analysis, pluckOnset(samples), knockFrame(f0), KNOCK_HOP, 0.2);
    const later = frames.reduce((best, f) => (Math.abs(f.time - 0.1) < Math.abs(best.time - 0.1) ? f : best));
    const [l0, l1] = [knockLevel(frames[1].bands), knockLevel(later.bands)];
    return l0 !== null && l1 !== null ? {'bands': frames[1].bands, 'decay': (l1 - l0) / (later.time - frames[1].time)} : null;
}

// The later frame that measureNoteKnock measures a knock's decay to - the frame's index, and its time after the frame of
// the note's start (seconds)
const knockLaterFrame = (f0) => Math.round((0.1 * SR - knockFrame(f0) / 4) / KNOCK_HOP);
export const knockLaterSeconds = (f0) => (knockLaterFrame(f0) - 1) * KNOCK_HOP / SR;

// A note's knock's bands' levels in that later frame, a tenth of a second into the note - when the note's start, which is
// measured as a knock itself, isn't in the frame - of a note whose onset is known
export const knockLater = (samples, analysis, f0, onset) => (
    measureKnock(samples, analysis, onset + knockLaterFrame(f0) * KNOCK_HOP, knockFrame(f0), knockFrame(f0), 0)[0].bands
);


//
// The note
//

// How much of a take is its note - the share of its spectrum's peaks' power (a long frame just after its onset, from below
// its fundamental to above its twelfth partial) that's at its partials (within half a semitone of one). A take of another
// note - the next one of its run, or its note an octave low - has little of its power there.
const SHARE_PARTIALS = 12;
export function partialsShare(samples, f0, B) {
    const start = pluckOnset(samples) + Math.round(0.01 * SR);
    const size = Math.min(16384, 2 ** Math.floor(Math.log2(samples.length - start)));
    const mag = spectrum(samples, start, size);
    const binHz = SR / size;
    let [atPartials, total] = [0, 0];
    for (let bin = Math.max(2, Math.floor(0.4 * f0 / binHz)); bin < Math.min(mag.length - 1, (SHARE_PARTIALS + 0.5) * f0 / binHz); bin++) {
        if (mag[bin] > mag[bin - 1] && mag[bin] >= mag[bin + 1]) {
            const frequency = bin * binHz;
            const number = Math.max(1, Math.round(frequency / f0));
            const partial = number * f0 * Math.sqrt(1 + B * number * number);
            total += mag[bin] ** 2;
            if (Math.abs(frequency - partial) < Math.max(2 * binHz, 0.03 * partial)) { atPartials += mag[bin] ** 2; }
        }
    }
    return total > 0 ? atPartials / total : 0;
}

// The partials as they're kept - each [its number, its level (dB), its first fade (dB per second), its knee (seconds), its
// second fade], rounded
const r1 = (x) => Math.round(x * 10) / 10;
export const keptPartials = (partials) => partials.map((p) => [p.n, r1(p.level0), r1(p.slope1), Math.round(p.knee * 100) / 100, r1(p.slope2)]);

// Measure a plucked note - its inharmonicity, its tuning (cents from its note's), its partials, its knock, and how much of it
// is its note (its "share" - see partialsShare) - or null, if it has no partials
export function measurePluck(samples, note, cutoff = 20) {
    const segment = highPass(samples, cutoff);
    const at = Math.round(0.1 * SR);
    const pitch = truePitch(segment, note, at);
    const fixed = fitPitch(segment, pitch, at);
    const analysis = analyzeNote(segment, pitch, fixed);
    if (!analysis.partials.length) { return null; }
    return {
        'cents': 0, 'B': fixed.B, 'tuning': r1(100 * (pitch - note)), 'partials': keptPartials(analysis.partials),
        'knock': measureNoteKnock(segment, analysis, fixed.f0), 'share': Math.round(100 * partialsShare(segment, fixed.f0, fixed.B)) / 100
    };
}
