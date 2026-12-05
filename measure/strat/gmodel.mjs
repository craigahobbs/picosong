// A plucked instrument's model - tables built from its analyzed recordings (compile/raw.json - the modeled guitar's
// notes, rendered: see compile.mjs), and a note's synthesis from them, for any note and dynamic. A copy of the electric
// guitar's (../eguitar/gmodel.mjs), but for its files' places.
//
// usage: node gmodel.mjs build   -> compile/model.json (from the notes)
//        node gmodel.mjs score   -> the ear model's distance of each recording's note from the model's (leave-one-out)

import {SR, dB, findOnset, readWav, writeWav} from '../dsp.mjs';
import {readFileSync, writeFileSync} from 'node:fs';
import {KNOCK_BANDS, measureKnock} from './knock.mjs';
import {distance, profile} from '../ear.mjs';

const NAMES = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11};
const DYNS = ['pp', 'mf', 'ff'];
const LN = Math.log(10) / 20;
const MODEL = new URL('compile/model.json', import.meta.url).pathname;


//
// Build
//

// The string that a note is played on - in the first position: the highest string whose open note is at or below it
const STRINGS = {'sulE': 28, 'sulA': 33, 'sulD': 38, 'sulG': 43};
export function stringOf(note) {
    let best = 'sulE';
    for (const [name, open] of Object.entries(STRINGS)) {
        if (open <= note && open >= STRINGS[best]) { best = name; }
    }
    return best;
}

function build() {
    const raw = JSON.parse(readFileSync(new URL('compile/raw.json', import.meta.url).pathname, 'utf-8'));
    const notes = [];
    for (const dyn of DYNS) {
        const noteNumbers = [...new Set(raw.filter((r) => r.dyn === dyn).map((r) => r.note))].sort((a, b) => a - b);
        for (const note of noteNumbers) {
            const candidates = raw.filter((r) => r.dyn === dyn && r.note === note);
            const row = candidates.find((r) => r.string === stringOf(note)) ?? candidates.sort((a, b) => a.fret - b.fret)[0];
            notes.push({...row, 'B': Math.max(row.B, 1e-6), 'knock': row.knock !== null && row.knock.decay < -40 ? row.knock : null});
        }
    }

    // The knock, per dynamic - its level (the mean of its 300-1000 Hz bands) as a line in the note number, its shape (each
    // band's median level relative to the 300-1000 Hz level), and its decay (the median, dB/s)
    const knocks = {};
    for (const dyn of DYNS) {
        const rows = notes.filter((n) => n.dyn === dyn && n.knock !== null);
        const xs = [], ys = [];
        const relative = KNOCK_BANDS.map(() => []);
        for (const {note, knock} of rows) {
            const mids = [8, 9, 10, 11, 12].map((ix) => knock.bands[ix]).filter((x) => x !== null);
            const level = mids.reduce((a, b) => a + b) / mids.length;
            xs.push(note); ys.push(level);
            knock.bands.forEach((value, ix) => { if (value !== null && value > -95) { relative[ix].push(value - level); } });
        }
        const n = xs.length;
        const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
        let sxy = 0, sxx = 0;
        for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
        const slope = sxy / sxx;
        const median = (values) => { const v = [...values].sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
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
        const decays = rows.map((r) => r.knock.decay);
        knocks[dyn] = {'level': [Math.round((my - slope * 60) * 10) / 10, Math.round(slope * 100) / 100], shape, 'decay': Math.round(median(decays))};
        console.log(dyn, 'knock', JSON.stringify(knocks[dyn]));
    }
    // A pp recording's fades are lost in the recording's hiss - its partials fade as the mf note's do (a piano's fades hardly
    // change with its dynamic)
    const draft = {'notes': notes.map(({note, dyn, cents, B, partials, file, from, to, string, tuning}) => ({note, dyn, cents, B, partials, file, from, to, string, tuning})), knocks};
    for (const row of draft.notes.filter((n) => n.dyn === 'pp')) {
        const mf = noteTable(draft, row.note, 'mf', false);
        const byN = new Map(mf.partials.map((p) => [p[0], p]));
        row.partials = row.partials.map(([n, level0, ...fade]) => {
            const other = byN.get(n) ?? null;
            const r1 = (x) => Math.round(x * 10) / 10;
            return other === null ? [n, level0, ...fade] : [n, level0, r1(other[2]), Math.round(other[3] * 100) / 100, r1(other[4])];
        });
    }
    writeFileSync(MODEL, JSON.stringify(draft));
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

// A note's table at a dynamic position (0 pp, 1 mf, 2 ff)
export function tableAt(model, note, position, exclude = false) {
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
        const level = k.level[0] + k.level[1] * (note - 60);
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
function knockCalibration() {
    if (calibration === null) {
        calibration = KNOCK_BANDS.map(() => 0);
        const measured = KNOCK_BANDS.map((center, ix) => {
            const table = {'cents': 0, 'B': 0, 'partials': [], 'knock': {'bands': KNOCK_BANDS.map((c, k) => (k === ix ? 0 : -200)), 'decay': -0.01}};
            const samples = synthesize(table, 60, 0.4);
            const frames = measureKnock(samples, {'partials': []}, 0, 4096, 1024, 0.3);
            const values = frames.slice(1, -1).map((f) => f.bands[ix]).filter((v) => v !== null && Number.isFinite(v));
            return values.length ? values.reduce((a, b) => a + b) / values.length : 0;
        });
        calibration = measured.map((m) => -m);
    }
    return calibration;
}


// Synthesize a note from its table - its partials, each two decaying components (the strings' prompt sound and their
// aftersound, a little detuned from each other, so they beat), and the hammer's knock (noise, shaped by third-octave
// bands, fading)
export function synthesize(table, note, seconds, {detune = 0.8, knock = process.env.KNOCK !== '0'} = {}) {
    const out = new Float32Array(Math.round(seconds * SR));
    const knockGain = 10 ** (Number(process.env.KNOCKDB ?? 0) / 20);
    const attack = Number(process.env.ATTACK ?? 0) * SR / 1000;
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
            const f = frequency * 2 ** (sign * detune / 2 / 1200);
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
                out[i] += knockGain * gain * y / (1 - r) * Math.exp(-rate * i / SR) * Math.min(1, i / 44);
            }
        });
    }
    return out;
}


//
// Score
//

function score(exclude) {
    const model = JSON.parse(readFileSync(MODEL, 'utf-8'));
    const results = [];
    const cache = new Map();
    for (const {note, dyn, file, from} of model.notes) {
        if (!cache.has(file)) { cache.set(file, readWav(new URL(`ref/${file}`, import.meta.url).pathname)); }
        const segment = cache.get(file).subarray(from, from + 6 * SR);
        const onset = findOnset(segment);
        const original = segment.slice(onset, onset + 5 * SR);
        if (original.length < 5 * SR) { continue; }
        const table = tableAt(model, note, DYNS.indexOf(dyn), exclude);
        const synth = synthesize(table, note + (model.notes.find((n) => n.note === note && n.dyn === dyn).tuning ?? 0) / 100, 5);
        const d = distance(profile(synth), profile(original));
        results.push([note, dyn, d]);
    }
    for (const dyn of DYNS) {
        const rows = results.filter((r) => r[1] === dyn);
        console.log(dyn, rows.map(([note, , d]) => `${note}:${d.total.toFixed(1)}`).join(' '));
        console.log('   mean', (rows.reduce((s, r) => s + r[2].total, 0) / rows.length).toFixed(2),
            'by moment', [0, 1, 2, 3, 4, 5, 6].map((m) => (rows.reduce((s, r) => s + r[2].perMoment[m], 0) / rows.length).toFixed(1)).join(' '));
    }
}

// Write listening files - the recording, then the model's note (leave-one-out)
function listen(specs) {
    const model = JSON.parse(readFileSync(MODEL, 'utf-8'));
    for (const spec of specs) {
        const [dyn, noteText] = spec.split('.');
        const note = Number(noteText);
        const row = model.notes.find((n) => n.note === note && n.dyn === dyn);
        const segment = readWav(new URL(`ref/${row.file}`, import.meta.url).pathname).subarray(row.from, row.from + 6 * SR);
        const onset = findOnset(segment);
        const seconds = 4;
        const original = segment.slice(onset, onset + seconds * SR);
        const synth = synthesize(tableAt(model, note, DYNS.indexOf(dyn), true), note + (row.tuning ?? 0) / 100, seconds);
        let peak = 0;
        for (const v of original) { peak = Math.max(peak, Math.abs(v)); }
        const both = new Float32Array(2 * seconds * SR + SR / 2);
        both.set(original.map((v) => v * 0.5 / peak), 0);
        both.set(synth.map((v) => v * 0.5 / peak), seconds * SR + SR / 2);
        writeWav(new URL(`out/${spec}.model.wav`, import.meta.url).pathname, both);
    }
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    const [command, ...rest] = process.argv.slice(2);
    if (command === 'build') { build(); }
    if (command === 'score') { score(rest[0] !== 'self'); }
    if (command === 'listen') { listen(rest); }
    void dB;
}
