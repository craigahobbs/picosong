// A plucked or struck note's measurements - its pitch and its inharmonicity, and each partial's level and its two fades
import {FIT_WEIGHT, fitFades} from './fades.js';
import {SR, dB, findOnset, lineFit, median, noteFrequency, peakNear, peakOf, spectrum} from './dsp.js';
import {readWav} from './wav.js';

const MAXF = 16000;


//
// The note's segment, and its pitch
//

// A high-pass filter (two poles) - it removes the room's rumble
export function highPass(samples, cutoff = 20) {
    const out = new Float32Array(samples.length);
    const warped = Math.tan(Math.PI * cutoff / SR);
    const quality = Math.SQRT1_2;
    const norm = 1 / (1 + warped / quality + warped * warped);
    const b0 = norm, b1 = -2 * norm, b2 = norm, a1 = 2 * (warped * warped - 1) * norm, a2 = (1 - warped / quality + warped * warped) * norm;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let ix = 0; ix < samples.length; ix++) {
        const input = samples[ix];
        const output = b0 * input + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        out[ix] = output; x2 = x1; x1 = input; y2 = y1; y1 = output;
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
        const f0 = noteFrequency(note + cents / 100);
        let score = 0;
        for (let number = 1; number <= 8; number++) {
            const bin = number * f0 * Math.sqrt(1 + 1e-4 * number * number) / binHz;
            let peak = 0;
            for (let ixBin = Math.floor(bin - 1); ixBin <= Math.ceil(bin + 1); ixBin++) { peak = Math.max(peak, mag[ixBin] ?? 0); }
            score += Math.log(peak + 1e-12);
        }
        if (best === null || score > best.score) { best = {cents, score}; }
    }
    return note + best.cents / 100;
}

// The line that a string's partials' frequencies are on - (f_n / n)^2 = f0^2 + f0^2 B n^2 - its intercept (f0^2), and its slope
const tuningLine = (found) => (
    lineFit(found.map(({number}) => number * number), found.map(({number, frequency}) => (frequency / number) ** 2))
);

// The tuning and the inharmonicity - the first twelve harmonics' peaks near the pitch's, fitted
export function fitPitch(samples, pitch, start) {
    const size = 32768;
    const mag = spectrum(samples, start, Math.min(size, 2 ** Math.floor(Math.log2(samples.length - start))), 2);
    const binHz = SR / (mag.length * 2);
    const nominal = noteFrequency(pitch);
    const found = [];
    for (let number = 1; number <= 12; number++) {
        const peak = peakNear(mag, binHz, number * nominal, Math.max(2, 0.015 * number * nominal));
        // (a high note's highest harmonics are above the recording's)
        if (peak !== null) { found.push({number, 'frequency': peak.frequency}); }
    }
    const [intercept, slope] = tuningLine(found);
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

// A note's tuning and its inharmonicity, fitted to its partials - from a long frame shortly after the attack
const PAD = 2;
function fitTuning(samples, note, onset) {
    const size = note < 48 ? 65536 : note < 72 ? 32768 : 16384;
    const mag = spectrum(samples, onset + Math.round(0.02 * SR), size, PAD);
    const binHz = SR / (size * PAD);
    const peakAll = peakOf(mag);
    let f0 = noteFrequency(note), inharmonicity = note < 40 ? 3e-4 : note < 70 ? 2e-4 : 1e-3;
    for (const most of [12, 30, 60, 120]) {
        const found = [];
        const nMax = Math.min(most, Math.floor(MAXF / f0));
        for (let number = 1; number <= nMax; number++) {
            const predicted = number * f0 * Math.sqrt(1 + inharmonicity * number * number);
            if (predicted > MAXF) { break; }
            const peak = peakNear(mag, binHz, predicted, Math.min(0.25 * f0, 4 + predicted * 0.004));
            // (a low note's tuning is fitted from its second partial)
            if (peak.amplitude > peakAll * 10 ** (-60 / 20) && number >= (note < 36 ? 2 : 1)) {
                found.push({number, 'frequency': peak.frequency});
            }
        }
        if (found.length >= 3) {
            const [intercept, slope] = tuningLine(found);
            if (intercept > 0) {
                f0 = Math.sqrt(intercept);
                inharmonicity = Math.max(slope / intercept, 1e-6);
            }
        }
    }
    return {f0, 'B': inharmonicity};
}

// Measure a note's partials - at its tuning and its inharmonicity, which are fitted to them if they aren't known ("fixed")
const START_MOST = 6;
export function analyzeNote(samples, note, fixed = null) {
    const onset = pluckOnset(samples);
    const {f0, 'B': inharmonicity} = fixed ?? fitTuning(samples, note, onset);

    // Track each partial: its amplitude in frames over time
    const partials = [];
    for (let number = 1; number <= 250; number++) {
        const frequency = number * f0 * Math.sqrt(1 + inharmonicity * number * number);
        if (frequency > MAXF) { break; }
        partials.push({number, frequency});
    }
    const frameSize = Math.max(2048, 2 ** Math.ceil(Math.log2(5 * SR / f0)));
    const hop = 512;
    const tBinHz = SR / (frameSize * PAD);
    const seconds = Math.min((samples.length - onset) / SR - frameSize / SR, 30);
    const times = [];
    const tracks = partials.map(() => []);
    const floorTrack = [];
    for (let start = onset; (start - onset) / SR < seconds; start += hop * ((start - onset) / SR > 1.5 ? 4 : 1)) {
        const frame = spectrum(samples, start, frameSize, PAD);
        times.push((start - onset + frameSize / 2) / SR);
        partials.forEach(({frequency}, ix) => {
            const peak = peakNear(frame, tBinHz, frequency, Math.min(0.3 * f0, 1.5 * SR / frameSize));
            tracks[ix].push(peak.amplitude);
        });
        // A noise floor - the median magnitude between 2 and 8 kHz, between partials
        const values = [];
        for (let bin = Math.floor(2000 / tBinHz); bin < Math.floor(8000 / tBinHz); bin += 7) { values.push(frame[bin]); }
        floorTrack.push(median(values));
    }

    // Fit each partial's two fades to its level, from its peak to where it nears the floor
    const result = [];
    partials.forEach(({number, frequency}, ix) => {
        const levels = tracks[ix].map((value) => dB(value));
        let ixPeak = 0;
        for (let ixLevel = 0; ixLevel < Math.min(levels.length, 40); ixLevel++) {
            if (levels[ixLevel] > levels[ixPeak]) { ixPeak = ixLevel; }
        }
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
            result.push({number, frequency, 'level0': peakLevel, 'slope1': -200, 'knee': 0, 'slope2': -200});
            return;
        }
        // A frame's weight is its level's - a partial is heard while it's loud, and a fit that weighs its long, quiet end as much
        // misses a quick fall at its start. A partial that rises at first (its strings' beating) starts at its peak - not above
        // it. One that fades from the first frame did start above the frame's level, which is its level at the frame's middle -
        // but no more than START_MOST: a few frames' fade, at a pluck, isn't measured well enough to follow it further.
        const ws = ys.map((level) => 10 ** ((level - peakLevel) / FIT_WEIGHT));
        const best = fitFades(xs, ys, ws, frameSize / SR, peakLevel + 1 + (ixPeak === 0 ? START_MOST : 0));
        result.push({number, frequency, ...best});
    });
    return {f0, 'B': inharmonicity, 'partials': result};
}


//
// The note
//

// How much of a take is its note - the share of its spectrum's peaks' power (a long frame just after its onset, from below
// its fundamental to above its twelfth partial) that's at its partials (within half a semitone of one). A take of another
// note - the next one of its run, or its note an octave low - has little of its power there.
const SHARE_PARTIALS = 12;
export function partialsShare(samples, f0, inharmonicity) {
    const start = pluckOnset(samples) + Math.round(0.01 * SR);
    const size = Math.min(16384, 2 ** Math.floor(Math.log2(samples.length - start)));
    const mag = spectrum(samples, start, size);
    const binHz = SR / size;
    let [atPartials, total] = [0, 0];
    for (let bin = Math.max(2, Math.floor(0.4 * f0 / binHz)); bin < Math.min(mag.length - 1, (SHARE_PARTIALS + 0.5) * f0 / binHz); bin++) {
        if (mag[bin] > mag[bin - 1] && mag[bin] >= mag[bin + 1]) {
            const frequency = bin * binHz;
            const number = Math.max(1, Math.round(frequency / f0));
            const partial = number * f0 * Math.sqrt(1 + inharmonicity * number * number);
            total += mag[bin] ** 2;
            if (Math.abs(frequency - partial) < Math.max(2 * binHz, 0.03 * partial)) { atPartials += mag[bin] ** 2; }
        }
    }
    return total > 0 ? atPartials / total : 0;
}

// The partials as they're kept - each [its number, its level (dB), its first fade (dB per second), its knee (seconds), its
// second fade], rounded
const r1 = (value) => Math.round(value * 10) / 10;
export const keptPartials = (partials) => partials.map(
    ({number, level0, slope1, knee, slope2}) => [number, r1(level0), r1(slope1), Math.round(knee * 100) / 100, r1(slope2)]
);

// Measure a plucked note - its inharmonicity, its tuning (cents from its note's), its partials, and how much of it is its note
// (its "share" - see partialsShare) - or null, if it has no partials
export function measurePluck(samples, note, cutoff = 20) {
    const segment = highPass(samples, cutoff);
    const at = Math.round(0.1 * SR);
    const pitch = truePitch(segment, note, at);
    const fixed = fitPitch(segment, pitch, at);
    const analysis = analyzeNote(segment, pitch, fixed);
    if (!analysis.partials.length) { return null; }
    return {
        'cents': 0, 'B': fixed.B, 'tuning': r1(100 * (pitch - note)), 'partials': keptPartials(analysis.partials),
        'share': Math.round(100 * partialsShare(segment, fixed.f0, fixed.B)) / 100
    };
}


// The recordings of a folder's notes - a function that reads a measured note's (its row's "file", from its "from" to its "to") from
// its pluck, "seconds" long at most. A run's notes are the same file's, so the last file that was read is kept.
export function noteRecordings(directory, cutoff) {
    let last = {'file': null};
    return ({file, from, to}, seconds) => {
        if (file !== last.file) { last = {file, 'samples': readWav(`${directory}/ref/${file}`)}; }
        const segment = highPass(last.samples.subarray(from, Math.min(to, from + (seconds + 1) * SR)), cutoff);
        const onset = pluckOnset(segment);
        return segment.subarray(onset, onset + seconds * SR);
    };
}

// The rumble's highest frequency, by folder - the guitar's recordings' is higher
export const cutoffOf = (folder) => (folder === 'guitar' ? 50 : 20);
