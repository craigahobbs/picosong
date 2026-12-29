// The sign of contact's reliability (contact.js, and screen.js's rule): how much of the model's contact it sees, how
// often it's wrong on a note without contact, and what the recording's notes show.
//
// The model's side: strings and frets across the neck, at the bridge and the neck pickups, plucked at the default
// gesture from below the first contact upward in 12% steps of force - each with the frets on (its strikes counted) and,
// where it strikes, off (the same pluck, no contact). Each note is edited as the recording's are, and noise is added at
// the recording's floor (seeded), so the sign is measured as it is on the recording.
//
// The recording's side: the gaps' excess over time, and whether it grows with the pluck's strength (the glide) - a
// contact's would, steeply; an accompaniment of the pluck that's linear in it wouldn't.
//
// usage: node fit/contactCalibration.js [fit/egfxset.json] -> fit/<name>-contact.json, and the summary

import {SIGN_DB, SIGN_FROM} from './screenRule.js';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {editNote, recordingNote, recordingNotes} from './recording.js';
import {Instrument, instrumentPath, readInstrument} from '../instrument.js';
import {noteModes, renderNote} from '../../../lib/instruments/stringModel.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {CACHE_ROOT, poolSize} from '../pool.js';
import {contactSign} from './contact.js';
import {describe} from '../describe.js';
import {runScript, scriptContext} from '../../script.js';

const FLOOR = -97;
// The model's side's strings, frets, and pickup settings - each a worker's job
const JOBS = [0, 1, 2, 3, 4, 5].flatMap((ix) => [0, 2, 5, 9, 14, 19].flatMap((fret) => ['bridge', 'neck'].map((setting) => ({ix, fret, setting}))));
// (screenWorker.js's glideOf - that module is the screen's worker, and isn't imported in this one's)
const glideOf = (description) => (description.glide[0] + description.glide[1]) / 2;
const sustained = (sign) => Math.max(...sign.frames.filter(([t]) => t >= SIGN_FROM && t <= 2).map(([, level]) => level - sign.floor));

// The model's side, of a string and a fret at a pickup setting: a row for each pluck, its noise at the floor (dB)
export function modelRows({ix, fret, setting}, floor) {
    const base = readInstrument(instrumentPath('strat'));
    const on = new Instrument(base.spec, {'pickupSelection': setting}, [], ['frets']);
    const off = new Instrument(base.spec, {'pickupSelection': setting});
    const limit = base.value('contactLimit')[ix][fret];
    const f1 = noteModes(base, ix, fret).modes.find((m) => m.direction === 'z').frequency;
    let seed = 12345 + 100 * ix + fret;
    const rand = () => {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const noise = Float32Array.from({'length': Math.round(2.95 * 44100)}, () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand()));
    const scale = 10 ** ((floor - contactSign(noise, f1).floor) / 20);
    const measure = (samples) => sustained(contactSign(editNote(samples).map((v, i) => v + scale * noise[i]), f1));
    const rows = [];
    for (let mult = 1.4; mult < 6.1 && rows.filter((row) => row.contacts > 0).length < 8; mult *= 1.12) {
        const force = limit * mult;
        const note = renderNote(on, ix, fret, null, {force, 'seconds': 3.2, 'contactEvery': 441});
        const contacts = note.contacts.reduce((a, b) => a + b, 0);
        let last = -1;
        note.contactTimeline.forEach((count, k) => { if (count > 0) { last = k; } });
        // (only the strongest pluck without contact is kept)
        if (contacts === 0) { const k = rows.findIndex((row) => row.contacts === 0); if (k >= 0) { rows.splice(k, 1); } }
        const row = {ix, fret, setting, 'force': Math.round(force * 1000) / 1000, contacts, 'lastMs': (last + 1) * 10, 'on': Math.round(measure(note.samples) * 10) / 10};
        if (contacts > 0) { row.off = Math.round(measure(renderNote(off, ix, fret, null, {force, 'seconds': 3.2, 'refuse': false}).samples) * 10) / 10; }
        rows.push(row);
    }
    return rows;
}

// The model's side's summary: how much of its contact the sign sees
export function modelSummary(rows) {
    const hit = rows.filter((row) => row.contacts > 0), clean = rows.filter((row) => row.contacts === 0);
    const seen = (group) => `${group.filter((row) => row.on > SIGN_DB).length} of ${group.length}`;
    const firsts = Object.values(Object.groupBy(hit, (row) => `${row.ix}-${row.fret}-${row.setting}`)).map((group) => group[0]);
    return {
        'renders': rows.length, 'withContact': hit.length,
        'seenByStrikes': {'under 30': seen(hit.filter((row) => row.contacts < 30)), '30 - 300': seen(hit.filter((row) => row.contacts >= 30 && row.contacts < 300)),
            '300 and over': seen(hit.filter((row) => row.contacts >= 300))},
        'seenAtTheFirstStepWithContact': seen(firsts),
        'seenWhereContactEndsBefore': {[`${SIGN_FROM} s`]: seen(hit.filter((row) => row.lastMs < SIGN_FROM * 1000)), 'later': seen(hit.filter((row) => row.lastMs >= SIGN_FROM * 1000))},
        'falseSigns': `${clean.filter((row) => row.on > SIGN_DB).length + hit.filter((row) => row.off > SIGN_DB).length} of ${clean.length + hit.length} notes without contact`
    };
}

// The recording's side: a spec's notes in a folder (each converted once, into the cache)
export function recordingSummary(spec, source, cache) {
    const base = readInstrument(instrumentPath('strat'));
    const notes = recordingNotes(spec).map((note) => {
        const samples = recordingNote(`${source}/${note.file}`, cache);
        const description = describe(samples, noteModes(base, note.ix, note.fret).modes);
        const sign = contactSign(samples, description.f1);
        const at = (time) => sign.frames.reduce((best, frame) => (Math.abs(frame[0] - time) < Math.abs(best[0] - time) ? frame : best))[1] - sign.floor;
        return {...note, 'glide': glideOf(description), 'floor': sign.floor, 'sustained': sustained(sign), 'at': [0.1, 0.2, 0.3, 0.45, 0.6, 1.2].map(at)};
    });
    const quantile = (values, p) => { const s = [...values].sort((a, b) => a - b); return Math.round(s[Math.floor(p * (s.length - 1))] * 10) / 10; };
    const rank = (values) => { const order = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const ranks = []; order.forEach(([, i], k) => { ranks[i] = k; }); return ranks; };
    const correlation = (a, b) => {
        const ra = rank(a), rb = rank(b), mean = (a.length - 1) / 2;
        let sab = 0, saa = 0, sbb = 0;
        for (let i = 0; i < a.length; i++) { sab += (ra[i] - mean) * (rb[i] - mean); saa += (ra[i] - mean) ** 2; sbb += (rb[i] - mean) ** 2; }
        return Math.round(100 * sab / Math.sqrt(saa * sbb)) / 100;
    };
    return {
        'floor': quantile(notes.map((note) => note.floor), 0.5),
        'excessOverTime': Object.fromEntries([0.1, 0.2, 0.3, 0.45, 0.6, 1.2].map((time, k) =>
            [`${time} s`, {'median': quantile(notes.map((n) => n.at[k]), 0.5), 'p90': quantile(notes.map((n) => n.at[k]), 0.9), 'p99': quantile(notes.map((n) => n.at[k]), 0.99)}])),
        // (the early excess's and the sustained excess's rank correlation with the glide, within each string)
        'correlationWithTheGlideByString': {'at 0.1 s': [0, 1, 2, 3, 4, 5].map((ix) => { const g = notes.filter((n) => n.ix === ix); return correlation(g.map((n) => n.glide), g.map((n) => n.at[0])); }),
            'sustained': [0, 1, 2, 3, 4, 5].map((ix) => { const g = notes.filter((n) => n.ix === ix); return correlation(g.map((n) => n.glide), g.map((n) => n.sustained)); })},
        'signed': notes.filter((note) => note.sustained > SIGN_DB).map((note) => `${note.file} (${quantile([note.sustained], 0)} dB)`)
    };
}

// (a context's "jobs" are the model's side's, instead of all of them)
export async function main([path = null], context) {
    const {root, log, 'jobs': asked} = {'jobs': JOBS, ...scriptContext(context)};
    const here = `${root}/strat/fit/`;
    const specPath = path ?? `${here}egfxset.json`;
    const spec = JSON.parse(readFileSync(specPath, 'utf8'));
    const name = specPath.split('/').pop().replace(/\.json$/, '');

    const jobs = [...asked], rows = [];
    await Promise.all(Array.from({'length': Math.min(poolSize(), jobs.length)}, () => new Promise((resolve) => {
        const worker = new Worker(new URL(import.meta.url), {'workerData': {'floor': FLOOR}});
        const next = () => { if (jobs.length) { worker.postMessage(jobs.shift()); } else { worker.terminate(); resolve(); } };
        worker.on('message', (result) => { rows.push(...result); next(); });
        next();
    })));
    rows.sort((a, b) => a.ix - b.ix || a.fret - b.fret || a.setting.localeCompare(b.setting) || a.force - b.force);
    const model = modelSummary(rows);
    const recording = recordingSummary(spec, `${here}../dl/${name}/Clean`, `${CACHE_ROOT}fit/${name}`);
    writeFileSync(`${here}${name}-contact.json`, `${JSON.stringify({
        'about': `The sign of contact's calibration (fit/contactCalibration.js): the rule - the gaps' excess over ${SIGN_DB} dB in a frame centred from ${SIGN_FROM} to 2 s - on the model's notes with and without contact at the recording's noise floor (${FLOOR} dB), and on ${spec.recording.name}.`,
        model, recording, 'renders': rows
    }, null, 1)}\n`);
    log(JSON.stringify({model, recording}, null, 1));
}

if (isMainThread) {
    runScript(import.meta, main);
} else {
    parentPort.on('message', (job) => parentPort.postMessage(modelRows(job, workerData.floor)));
}
