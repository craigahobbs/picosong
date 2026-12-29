// A plucked instrument's model (or a struck one's - the piano's) - tables built from its measured recordings, and a note's
// synthesis from them, for any note and dynamic.
//
// usage: node gmodel.js <folder> build                 -> model.json (from raw.json - see pluckedAnalyze.js)
//        node gmodel.js <folder> score [self]          -> the ear model's distance of each recording's note from the model's
//                                                         (leave-one-out, or with the note itself)
//        node gmodel.js <folder> listen mf.60 ...      -> out/mf.60.model.wav (the recording, then the model's note)
//
// A synthesized note is changed by the environment: KNOCK=0 (without its knock), KNOCKDB (its knock, moved by decibels),
// and ATTACK (milliseconds)

import {KNOCK_BANDS, MID_BANDS, knockLater, knockLaterSeconds, knockLevel, measureKnock, pluckOnset} from './pluckedNote.js';
import {SR, mean, median, peakOf} from './dsp.js';
import {distance, profile} from './ear.js';
import {joinSamples, readWav, writeWav} from './wav.js';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from './script.js';
import {stringsOf} from './runs.js';

export const DYNS = ['pp', 'mf', 'ff'];
const LN = Math.log(10) / 20;


//
// Build
//

// The string that a note is played on - in the first position: the highest string whose open note is at or below it (the
// lowest string, below them all)
export function stringOf(note, strings) {
    const names = Object.keys(strings).sort((a, b) => strings[a] - strings[b]);
    return names.findLast((name) => strings[name] <= note) ?? names[0];
}

// The electric bass's ff knock is its mf's, louder (dB) - its ff recordings' is too bright to measure (its pluck's click,
// measured as noise)
const FF_KNOCKS = {'ebass': 6};

// A weak take - a misread note, or a pluck that's softer than its dynamic's - is far quieter than its neighbors': its
// strongest partial is more than WEAK dB below the median of its dynamic's other notes' within WEAK_NEAR semitones (two, at
// least)
const WEAK = 12;
const WEAK_NEAR = 5;
const strongest = (row) => Math.max(...row.partials.map(([, level]) => level));
function isWeak(row, rows) {
    const near = rows.filter((other) => other !== row && other.dyn === row.dyn && Math.abs(other.note - row.note) <= WEAK_NEAR);
    return near.length >= 2 && strongest(row) < median(near.map(strongest)) - WEAK;
}

// A model's rows, of an instrument's measured notes - a note's row at each dynamic (on its string, in the first position),
// with its knock, if it fades. A weak take is left out - its note is between the notes around it (see noteTable): a note is
// played as loud as its neighbors, so a weak take's knock, and its recording's noise, were far too loud.
export function modelRows(raw, folder) {
    const strings = stringsOf(folder);
    const notes = [];
    for (const dyn of DYNS) {
        const noteNumbers = [...new Set(raw.filter((r) => r.dyn === dyn).map((r) => r.note))].sort((a, b) => a - b);
        for (const note of noteNumbers) {
            const candidates = raw.filter((r) => r.dyn === dyn && r.note === note).sort((a, b) => a.fret - b.fret);
            const row = candidates.find((r) => strings !== null && r.string === stringOf(note, strings)) ?? candidates[0];
            notes.push({...row, 'B': Math.max(row.B, 1e-6), 'knock': row.knock !== null && row.knock.decay < -40 ? row.knock : null});
        }
    }
    return notes.filter((row) => !isWeak(row, notes));
}

export function build(raw, folder, log) {
    const model = buildModel(modelRows(raw, folder), log);
    if (folder in FF_KNOCKS) {
        const {'level': [level, slope], ...knock} = model.knocks.mf;
        model.knocks.ff = {'level': [Math.round((level + FF_KNOCKS[folder]) * 10) / 10, slope], ...knock};
    }
    return model;
}

// The model of an instrument's notes (one for each note and dynamic) - each a measured note, with its knock, if it's clean
export function buildModel(notes, log) {
    // The recordings' knock, per dynamic - its level (the mean of its 300-1000 Hz bands) as a line in the note number, its
    // shape (each band's median level relative to the 300-1000 Hz level), and its decay (the median, dB/s). The line's level
    // is its value at note 60, as its readers use it (tableAt, and the library's plucked.js).
    const knocks = {};
    for (const dyn of DYNS) {
        const rows = notes.filter((n) => n.dyn === dyn && n.knock !== null);
        const xs = [], ys = [];
        const relative = KNOCK_BANDS.map(() => []);
        // (a note's level is the level that the knock's decay - the notes' median - fades to the note's a tenth of a second
        // in from, where a knock is measured with nothing of the note's start)
        const decay = Math.round(median(rows.map((r) => r.knock.decay)));
        for (const {note, knock, tuning} of rows) {
            const level = knockLevel(knock.bands);
            const later = knockLaterSeconds(440 * 2 ** ((note + (tuning ?? 0) / 100 - 69) / 12));
            xs.push(note); ys.push(level + (knock.decay - decay) * later);
            knock.bands.forEach((value, ix) => { if (value !== null && value > -95) { relative[ix].push(value - level); } });
        }
        const n = xs.length;
        const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
        let sxy = 0, sxx = 0;
        for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
        const slope = sxy / sxx;
        let shape = relative.map((values) => (values.length >= 3 ? median(values) : null));
        // Fill the missing bands, and roll off the highest
        for (let ix = 0; ix < shape.length; ix++) {
            if (shape[ix] === null) {
                const before = shape.slice(0, ix).reverse().find((v) => v !== null) ?? null;
                const after = shape.slice(ix + 1).find((v) => v !== null) ?? null;
                shape[ix] = before !== null && after !== null ? (before + after) / 2 : (before ?? after) - (before !== null ? 6 : 0);
            }
        }
        shape = shape.map((v) => Math.round(v * 10) / 10);
        knocks[dyn] = {'level': [my + slope * (60 - mx), Math.round(slope * 100) / 100], shape, decay};
    }

    // A pp recording's fades are lost in the recording's hiss - its partials fade as the mf note's do (a piano's fades hardly
    // change with its dynamic)
    const model = {'notes': notes.map(({note, dyn, cents, B, partials, file, from, to, string, tuning}) => ({note, dyn, cents, B, partials, file, from, to, string, tuning})), knocks};
    for (const row of model.notes.filter((n) => n.dyn === 'pp')) {
        const mf = noteTable(model, row.note, 'mf', false);
        const byN = new Map(mf.partials.map((p) => [p[0], p]));
        row.partials = row.partials.map(([n, level0, ...fade]) => {
            const other = byN.get(n) ?? null;
            const r1 = (x) => Math.round(x * 10) / 10;
            return other === null ? [n, level0, ...fade] : [n, level0, r1(other[2]), Math.round(other[3] * 100) / 100, r1(other[4])];
        });
    }

    // The knock is the noise that's added to a note's partials - its level is moved until the model's notes' knocks measure
    // as their recordings' do
    for (const dyn of DYNS) {
        const {level, ...knock} = knocks[dyn];
        const move = knockMove(model, dyn, notes.filter((n) => n.dyn === dyn && n.knock !== null));
        knocks[dyn] = {'level': [Math.round((level[0] + move) * 10) / 10, level[1]], ...knock};
        log(dyn, 'knock', JSON.stringify(knocks[dyn]));
    }
    return model;
}

// How far a model's knock's level at a dynamic is moved (dB), so that its notes' knocks measure as their recordings' do. A
// recording's knock is measured between its partials - as the note starts, and a tenth of a second later, for its decay. As
// the note starts, it's measured with the note's start, and a synthesized note's partials, which start together, are
// measured as a knock there themselves - so it's the later measurement, which has only what's between the partials, that's
// matched. Each of the model's notes that has a knock is synthesized (see synthesize) - its partials alone, and its knock
// alone - and measured there as its recording was, and the knock is moved until the two together are as loud as the
// recordings' (the median of the notes'). A knock that the partials alone are as loud as is KNOCK_LEAST dB below the
// recordings'.
const KNOCK_LEAST = -40;
const KNOCK_MOST = 10;
const KNOCK_SECONDS = 0.2;
const KNOCK_LEAD = Math.round(0.05 * SR);
function knockMove(model, dyn, rows) {
    const {'level': [level, slope], shape, decay} = model.knocks[dyn];
    const withLead = (samples) => {
        const all = new Float32Array(KNOCK_LEAD + samples.length);
        all.set(samples, KNOCK_LEAD);
        return all;
    };
    const power = (bandLevel) => 10 ** (bandLevel / 10);

    // Each note's recording's level in the later frame, and its partials' and its knock's in the frame's bands that both
    // are measured in
    const notes = rows.map((row) => {
        const table = noteTable(model, row.note, dyn, false);
        const pitch = row.note + (row.tuning ?? 0) / 100;
        const f0 = 440 * 2 ** ((pitch - 69) / 12 + table.cents / 1200);
        const analysis = {'partials': table.partials.map(([n]) => ({'frequency': n * f0 * Math.sqrt(1 + table.B * n * n)}))};
        const partials = withLead(synthesize(table, pitch, KNOCK_SECONDS, {'knock': false}));
        const bands = shape.map((value) => value + level + slope * (row.note - 60));
        const knock = withLead(synthesize({...table, 'partials': [], 'knock': {bands, decay}}, pitch, KNOCK_SECONDS));
        const onset = pluckOnset(partials);
        const [partialsBands, knockBands] = [partials, knock].map((samples) => knockLater(samples, analysis, f0, onset));
        return {
            'recorded': knockLevel(row.knock.bands) + row.knock.decay * knockLaterSeconds(f0),
            'bands': MID_BANDS.map((ix) => [partialsBands[ix], knockBands[ix]]).filter((pair) => !pair.includes(null))
        };
    }).filter(({bands}) => bands.length);

    // How much louder than the recordings the notes are, with the knock moved
    const over = (move) => median(notes.map(({recorded, bands}) => (
        mean(bands.map(([partials, knock]) => 10 * Math.log10(power(partials) + power(knock + move)))) - recorded
    )));
    let [least, most] = [KNOCK_LEAST, KNOCK_MOST];
    if (over(least) < 0 && over(most) > 0) {
        for (let step = 0; step < 20; step++) {
            const middle = (least + most) / 2;
            [least, most] = over(middle) < 0 ? [middle, most] : [least, middle];
        }
    }
    return over(least) < 0 ? most : least;
}


//
// Synthesis
//

// A note's table for one dynamic - interpolated (in dB, by partial number) between the nearest measured notes
function noteTable(model, note, dyn, exclude) {
    const rows = model.notes.filter((n) => n.dyn === dyn && !(exclude && n.note === note)).sort((a, b) => a.note - b.note);
    let below = null, above = null;
    for (const row of rows) {
        if (row.note <= note) { below = row; }
        if (row.note >= note && above === null) { above = row; }
    }
    below ??= above; above ??= below;
    const span = above.note - below.note;
    const t = span ? (note - below.note) / span : 0;
    const lerp = (a, b) => a + (b - a) * t;
    const mapB = new Map(below.partials.map((p) => [p[0], p]));
    const mapA = new Map(above.partials.map((p) => [p[0], p]));
    const partials = [];
    const ns = new Set([...mapB.keys(), ...mapA.keys()]);
    for (const n of [...ns].sort((a, b) => a - b)) {
        const pb = mapB.get(n) ?? null, pa = mapA.get(n) ?? null;
        // A partial that one of the two hasn't - it fades toward that note
        const missing = (p) => [n, p[1] - 15, p[2], p[3], p[4]];
        const [b, a] = [pb ?? missing(pa), pa ?? missing(pb)];
        partials.push([n, lerp(b[1], a[1]), lerp(b[2], a[2]), lerp(b[3], a[3]), lerp(b[4], a[4])]);
    }
    return {'cents': lerp(below.cents, above.cents), 'B': Math.exp(lerp(Math.log(below.B), Math.log(above.B))), partials};
}

// A note's table at a dynamic position (0 pp, 1 mf, 2 ff) - "exclude" is for a table from the other notes, and "knockLow"
// is the note below which its knock is no quieter
export function tableAt(model, note, position, {exclude = false, knockLow = 0} = {}) {
    const ix = Math.min(Math.floor(position), 1);
    const t = position - ix;
    const lo = noteTable(model, note, DYNS[ix], exclude), hi = noteTable(model, note, DYNS[ix + 1], exclude);
    const mapLo = new Map(lo.partials.map((p) => [p[0], p])), mapHi = new Map(hi.partials.map((p) => [p[0], p]));
    const partials = [];
    for (const n of [...new Set([...mapLo.keys(), ...mapHi.keys()])].sort((a, b) => a - b)) {
        const a = mapLo.get(n) ?? [n, (mapHi.get(n)[1]) - 20, ...mapHi.get(n).slice(2)];
        const b = mapHi.get(n) ?? [n, a[1] - 3, ...a.slice(2)];
        partials.push(a.map((v, k) => (k === 0 ? n : v + (b[k] - v) * t)));
    }
    const knockAt = (dyn) => {
        const k = model.knocks[dyn];
        const level = k.level[0] + k.level[1] * (Math.max(note, knockLow) - 60);
        return {'bands': k.shape.map((s) => s + level), 'decay': k.decay};
    };
    const kLo = knockAt(DYNS[ix]), kHi = knockAt(DYNS[ix + 1]);
    return {
        'cents': lo.cents + (hi.cents - lo.cents) * t, 'B': lo.B + (hi.B - lo.B) * t, partials,
        'knock': {'bands': kLo.bands.map((v, k) => v + (kHi.bands[k] - v) * t), 'decay': kLo.decay + (kHi.decay - kLo.decay) * t}
    };
}

// Deterministic noise
function noise(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296 * 2 - 1;
    };
}

// The knock's bands' calibration (dB) - each band's noise, at 0 dB, measured as the knock is
let calibration = null;
export function knockCalibration() {
    if (calibration === null) {
        calibration = KNOCK_BANDS.map(() => 0);
        const measured = KNOCK_BANDS.map((center, ix) => {
            const table = {'cents': 0, 'B': 0, 'partials': [], 'knock': {'bands': KNOCK_BANDS.map((c, k) => (k === ix ? 0 : -200)), 'decay': -0.01}};
            const samples = synthesize(table, 60, 0.4);
            const frames = measureKnock(samples, {'partials': []}, 0, 4096, 1024, 0.3);
            const values = frames.slice(1, -1).map((f) => f.bands[ix]).filter((v) => v !== null && Number.isFinite(v));
            return mean(values);
        });
        calibration = measured.map((m) => -m);
    }
    return calibration;
}


// Synthesize a note from its table - its partials, each two decaying components (the strings' prompt sound and their
// aftersound, a little detuned from each other, so they beat), and the hammer's knock (noise, shaped by third-octave
// bands, fading). It's to be listened to with its knock moved ("knockDb"), or without it, or with an attack.
const DETUNE = 0.8;
export function synthesize(table, note, seconds, {knock = true, knockDb = 0, attackMs = 0} = {}) {
    const out = new Float32Array(Math.round(seconds * SR));
    const knockGain = 10 ** (knockDb / 20);
    const attack = attackMs * SR / 1000;
    const f0 = 440 * 2 ** ((note - 69) / 12 + table.cents / 1200);
    for (const [n, level0, s1, knee, s2] of table.partials) {
        const frequency = n * f0 * Math.sqrt(1 + table.B * n * n);
        if (frequency >= SR / 2 - 500) { continue; }
        const slope1 = Math.min(s1, -0.5), slope2 = Math.min(s2, -0.3);
        const total = 10 ** (level0 / 20);
        let slow = Math.min(total, 10 ** ((level0 + slope1 * knee - slope2 * knee) / 20));
        if (knee <= 0 || slope2 <= slope1 + 0.01) { slow = 0; }
        const comps = [[total - slow, -slope1 * LN, -1], [slow, -slope2 * LN, 1]];
        for (const [amplitude, rate, sign] of comps) {
            if (amplitude <= total * 1e-3) { continue; }
            const f = frequency * 2 ** (sign * DETUNE / 2 / 1200);
            const decay = Math.exp(-rate / SR);
            const w = 2 * Math.PI * f / SR;
            const cr = Math.cos(w) * decay, ci = Math.sin(w) * decay;
            let zr = 0, zi = amplitude;
            const end = Math.min(out.length, Math.ceil(Math.log(1e4) / Math.max(rate, 1e-3) * SR));
            for (let i = 0; i < end; i++) {
                out[i] += attack > 0 && i < attack ? zi * (i / attack) : zi;
                const nr = zr * cr - zi * ci;
                zi = zr * ci + zi * cr; zr = nr;
            }
        }
    }
    if (knock) {
        // Third-octave band-filtered noise - each band a two-pole resonator's noise, scaled to the band's level
        const rand = noise(note * 7 + 1);
        const length = Math.min(out.length, Math.round(0.4 * SR));
        const rate = -table.knock.decay * LN;
        const fade = Float64Array.from({length}, (unused, i) => Math.exp(-rate * i / SR));
        table.knock.bands.forEach((level, ix) => {
            const center = KNOCK_BANDS[ix];
            if (center >= SR / 2 - 1000 || level < -100) { return; }
            const bw = center * (2 ** (1 / 6) - 2 ** (-1 / 6));
            const r = Math.exp(-Math.PI * bw / SR);
            const a1 = 2 * r * Math.cos(2 * Math.PI * center / SR), a2 = -r * r;
            // The resonator's noise gain, so the band measures its level (see knockCalibration)
            const gain = 10 ** ((level + knockCalibration()[ix]) / 20);
            let y1 = 0, y2 = 0;
            for (let i = 0; i < length; i++) {
                const y = (1 - r) * rand() + a1 * y1 + a2 * y2;
                y2 = y1; y1 = y;
                out[i] += knockGain * gain * y / (1 - r) * fade[i] * Math.min(1, i / 44);
            }
        });
    }
    return out;
}


//
// Score
//

// Score a model's notes against their recordings ("recordingOf" is a model's note's recording's samples from its onset, or
// null - one that's shorter than "shortest" seconds is left out), and print each note's distance
export function scoreNotes(model, recordingOf, synthesizeNote, shortest, log) {
    const results = [];
    for (const row of model.notes) {
        const original = recordingOf(row, 5);
        if (original !== null && original.length >= shortest * SR) { results.push([row.note, row.dyn, distance(profile(synthesizeNote(row, 5)), profile(original))]); }
    }
    for (const dyn of DYNS) {
        const rows = results.filter((r) => r[1] === dyn);
        log(dyn, rows.map(([note, , d]) => `${note}:${d.total.toFixed(1)}`).join(' '));
        log('   mean', mean(rows.map(([, , d]) => d.total)).toFixed(2),
            'by moment', [0, 1, 2, 3, 4, 5, 6].map((m) => mean(rows.map(([, , d]) => d.perMoment[m])).toFixed(1)).join(' '));
    }
}

// Write a listening file - a recording, then the model's note, each scaled as the recording is
export function listenNote(path, original, synth) {
    const peak = peakOf(original);
    const scaled = (samples) => samples.map((v) => v * 0.5 / peak);
    writeWav(path, joinSamples([scaled(original), new Float32Array(SR / 2), scaled(synth)]));
}


export function main([folder, command, ...rest], context) {
    const {root, env, log} = scriptContext(context);
    const directory = `${root}/${folder}`;
    if (command === 'build') {
        writeFileSync(`${directory}/model.json`, JSON.stringify(build(JSON.parse(readFileSync(`${directory}/raw.json`, 'utf-8')), folder, log)));
        return;
    }

    // A note's recording, from its onset, and its synthesized note
    const model = JSON.parse(readFileSync(`${directory}/model.json`, 'utf-8'));
    const files = new Map();
    const recordingOf = ({file, from}, seconds) => {
        if (!files.has(file)) { files.set(file, readWav(`${directory}/ref/${file}`)); }
        const segment = files.get(file).subarray(from, from + 6 * SR);
        const onset = pluckOnset(segment);
        return segment.slice(onset, onset + seconds * SR);
    };
    const options = {'knock': env.KNOCK !== '0', 'knockDb': Number(env.KNOCKDB ?? 0), 'attackMs': Number(env.ATTACK ?? 0)};
    const synthesizeNote = ({note, dyn, tuning}, seconds, exclude) => (
        synthesize(tableAt(model, note, DYNS.indexOf(dyn), {exclude}), note + tuning / 100, seconds, options)
    );
    if (command === 'score') { scoreNotes(model, recordingOf, (row, seconds) => synthesizeNote(row, seconds, rest[0] !== 'self'), 5, log); }
    if (command === 'listen') {
        mkdirSync(`${directory}/out`, {'recursive': true});
        for (const spec of rest) {
            const [dyn, note] = spec.split('.');
            const row = model.notes.find((n) => n.note === Number(note) && n.dyn === dyn);
            listenNote(`${directory}/out/${spec}.model.wav`, recordingOf(row, 4), synthesizeNote(row, 4, true));
        }
    }
}
runScript(import.meta, main);
