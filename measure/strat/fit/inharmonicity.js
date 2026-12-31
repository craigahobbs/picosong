import {LOW_F, describe} from '../describe.js';
import {SR, noteFrequency, peakNear, spectrum} from '../../dsp.js';
import {median} from './search.js';
import {recordingNote} from './recording.js';

// A note's inharmonicity, measured: its partials' frequencies (each the peak near where the last ones put it, in a long
// window after the attack - 0.15 to 1.1 s, by when a pluck's glide has mostly settled), and the fit of
// (f_n / (n f_1))^2 against n^2 - describe.js's, on what's measured. null where under six partials are found.
export function measuredB(samples, f1) {
    const size = 32768, pad = 2, start = Math.round(0.15 * SR), bin = SR / (size * pad);
    const mag = spectrum(samples, start, size, pad);
    const first = peakNear(mag, bin, f1, 0.03 * f1);
    const found = [[1, first.frequency]];
    let inharmonicity = 0;
    for (let number = 2; number <= 30 && number * first.frequency < 8000; number++) {
        const expected = number * first.frequency * Math.sqrt((1 + inharmonicity * number * number) / (1 + inharmonicity));
        const peak = peakNear(mag, bin, expected, 0.25 * first.frequency);
        // (a partial within 50 dB of the fundamental's - a comb's notch is noise)
        if (peak && peak.amplitude > first.amplitude * 10 ** (-50 / 20)) { found.push([number, peak.frequency]); }
        if (found.length >= 4) { inharmonicity = fitB(found); }
    }
    return found.length >= 6 ? fitB(found) : null;
}
function fitB(found) {
    const [[, f1]] = found;
    const xs = found.map(([number]) => number * number), ys = found.map(([number, frequency]) => (frequency / (number * f1)) ** 2);
    const mx = xs.reduce((sum, value) => sum + value, 0) / xs.length, my = ys.reduce((sum, value) => sum + value, 0) / ys.length;
    let sxy = 0, sxx = 0;
    xs.forEach((value, ix) => { sxy += (value - mx) * (ys[ix] - my); sxx += (value - mx) ** 2; });
    const slope = sxy / sxx;
    return Math.max(0, slope / (1 - slope));
}

// A string's partials, by its fundamental and its inharmonicity - as describe.js takes a note's modes
const PARTIALS = 60, INHARMONICITY = 5e-5, INHARMONICITY_MOST = 0.0015;
const partialsOf = (f1, stretch) => Array.from({'length': Math.max(PARTIALS, Math.ceil(LOW_F / f1))}, (unused, ix) => (
    {'n': ix + 1, 'direction': 'z', 'frequency': (ix + 1) * f1 * Math.sqrt((1 + stretch * (ix + 1) ** 2) / (1 + stretch))}
));

// A recorded note's pitch, near its note's
const pitchOf = (samples, note) => describe(samples, partialsOf(noteFrequency(note), INHARMONICITY)).f1;

// A recorded note, described at its own partials - its string's stretch is known (noteStretches), or it's measured
export function describeOwn(samples, note, known = null) {
    const f1 = pitchOf(samples, note), stretch = known ?? measuredB(samples, f1);
    return describe(samples, partialsOf(f1, stretch !== null && stretch < INHARMONICITY_MOST ? stretch : INHARMONICITY));
}

// The value that most of some values agree on - the median of the most of them that are within a tenth of one of them
const ALIKE = 0.1;
export function agreed(values) {
    const groups = values.map((value) => values.filter((other) => Math.abs(Math.log(other / value)) < ALIKE));
    return median(groups.reduce((most, group) => (group.length > most.length ? group : most), []));
}

// Recorded notes' inharmonicities ([{path, cache, note, ix, fret}] -> each one's). A string has one: a fret's is its open string's,
// doubled every six frets. One note's own measurement can miss - a weak partial's peak is another's, or a loud note's partials
// are hidden by its fundamental's harmonics, which a pickup's distortion adds - and most of a string's notes agree.
const LEAST = 1e-6;
export function noteStretches(notes) {
    const rise = ({fret}) => 2 ** (fret / 6);
    const measured = notes.map((each) => {
        const samples = recordingNote(each.path, each.cache);
        return {'ix': each.ix, 'open': measuredB(samples, pitchOf(samples, each.note)) / rise(each)};
    }).filter(({open}) => open > LEAST);
    const strings = new Map(notes.map(({ix}) => [ix, agreed(measured.filter((each) => each.ix === ix).map(({open}) => open))]));
    return notes.map((each) => strings.get(each.ix) && strings.get(each.ix) * rise(each));
}
