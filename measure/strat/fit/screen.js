// The honesty screen (fit/README.md): which of a recording's notes are within the main model's regimes. A recorded
// note is within them if both hold:
//
// 1. The recording shows no sign of fret contact (contact.js): no broadband energy between its partials, sustained -
//    an excess over SIGN_DB in a frame centred from SIGN_FROM to 2 s.
// 2. Some gesture and setup within the allowed ranges plays the note at its measured glide without contact: the pluck's
//    force is the one whose glide (the string's stretch) is the recorded note's, and the release angle - how much of
//    the pluck is toward the fretboard - and the setup (the string height, the relief; 22 frets) decide the contact.
//    Checked by a render with the frets on.
//
// Every note constrains the same guitar's setup, so the screen looks for one setup that plays every note without the
// sign, and reports the release angles the notes then need.
//
// usage: node fit/screen.js [fit/egfxset.json] -> fit/<name>-screen.json, and the report. Its renders are cached
// (cache/fit/screen/, by the engine's files, the instrument, and the job).

import {CACHE_ROOT, poolSize} from '../pool.js';
import {FORCES, glideOf} from './screenWorker.js';
import {SIGN_DB, SIGN_FROM} from './screenRule.js';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {instrumentPath, readInstrument} from '../instrument.js';
import {recordingNote, recordingNotes} from './recording.js';
import {runScript, scriptContext} from '../../script.js';
import {Worker} from 'node:worker_threads';
import {contactSign} from './contact.js';
import {createHash} from 'node:crypto';
import {describe} from '../describe.js';
import {noteModes} from '../../../lib/instruments/stringModel.js';

export async function main([path = null], context) {
    const {root, log} = scriptContext(context);
    const here = `${root}/strat/fit/`;
    const specPath = path ?? `${here}egfxset.json`;
    const spec = JSON.parse(readFileSync(specPath, 'utf8'));
    const name = specPath.split('/').pop().replace(/\.json$/, '');
    const source = `${here}../dl/${name}/Clean`;
    const cache = `${CACHE_ROOT}fit`;
    const sha = (text) => createHash('sha256').update(text).digest('hex');
    const r2 = (value) => Math.round(value * 100) / 100;

    // The allowed ranges - the instrument's and the player's constants' stated ranges
    const base = readInstrument(instrumentPath('strat'));
    const constant = (part, id) => base.spec.parts[part].constants[id];
    const ANGLES = [constant('player', 'releaseAngle').uncertainty.range[0], constant('player', 'releaseAngle').value,
        constant('player', 'releaseAngle').uncertainty.range[1]];
    const POSITIONS = [constant('player', 'pluckPosition').uncertainty.range[0], constant('player', 'pluckPosition').value,
        constant('player', 'pluckPosition').uncertainty.range[1]];
    const [[actionLo, actionHi]] = constant('frets', 'action').uncertainty.ranges;
    const ACTIONS = Array.from({'length': 5}, (unused, ix) => Math.round((actionLo + (actionHi - actionLo) * ix / 4) * 1e6) / 1e6);
    const RELIEFS = [
        constant('frets', 'relief').uncertainty.range[0], constant('frets', 'relief').value,
        constant('frets', 'relief').uncertainty.range[1]
    ];
    const [ACTION_NUT] = constant('frets', 'actionNut').value;
    const MAKER = {'action': constant('frets', 'action').value[0], 'relief': constant('frets', 'relief').value};

    // The recorded notes, measured: each one's glide, and its sign of contact (cached)
    const engine = sha(['../../../lib/instruments/stringModel.js', '../instrument.js', '../describe.js', 'screenWorker.js', 'recording.js',
        'contact.js', '../../dsp.js'].map((file) => (
            readFileSync(new URL(file, import.meta.url), 'utf8')
        )).join('\n') + JSON.stringify(base.spec));

    const recordedPath = `${cache}/${name}-recorded-${sha(engine + JSON.stringify(spec.split)).slice(0, 16)}.json`;
    let notes = existsSync(recordedPath) ? JSON.parse(readFileSync(recordedPath, 'utf8')) : null;
    if (notes === null) {
        notes = recordingNotes(spec).map((note) => {
            const samples = recordingNote(`${source}/${note.file}`, `${cache}/${name}`);
            // (fret 22: the 21-fret instrument's string, stopped a fret further - its modes by the same law)
            const {modes} = noteModes(base, note.ix, note.fret);
            const description = describe(samples, modes);
            const sign = contactSign(samples, description.f1);
            const sustained = Math.max(
                ...sign.frames.filter(([time]) => time >= SIGN_FROM && time <= 2).map(([, level]) => level - sign.floor)
            );
            return {...note, 'f1': r2(description.f1), 'glide': r2(glideOf(description)), 'sign': r2(sustained)};
        });
        mkdirSync(cache, {'recursive': true});
        writeFileSync(recordedPath, JSON.stringify(notes));
    }

    // The workers
    const workers = Array.from({'length': poolSize()}, () => new Worker(new URL('screenWorker.js', import.meta.url),
        {'workerData': {'spec': base.spec, 'cache': `${cache}/screen`}}));
    const queue = [], waiting = new Map(), idle = [...workers];
    const pump = () => { while (idle.length && queue.length) { idle.pop().postMessage(queue.shift()); } };
    for (const worker of workers) {
        worker.on('message', ({key, result}) => { waiting.get(key)(result); waiting.delete(key); idle.push(worker); pump(); });
    }
    const run = (kind, job) => new Promise((resolve) => {
        const key = sha(engine + kind + JSON.stringify(job)).slice(0, 32);
        waiting.set(key, resolve);
        queue.push({key, kind, job});
        pump();
    });

    // Each string's and fret's glide by force, angle, and position
    const started = Date.now();
    const strings = [...new Set(notes.map((note) => note.ix))], frets = [...new Set(notes.map((note) => note.fret))];
    const tables = new Map();
    await Promise.all(strings.flatMap((ix) => frets.flatMap((fret) => POSITIONS.map(async (pluckAt) => {
        tables.set(`${ix}-${fret}-${pluckAt}`, await run('glide', {ix, fret, pluckAt, 'angles': ANGLES}));
    }))));

    // Each note's steepest release angle without contact - at each position, relief, and string height
    let renders = 0;
    await Promise.all(notes.map(async (note) => {
        note.angles = {};
        await Promise.all(POSITIONS.flatMap((pluckAt) => RELIEFS.map(async (relief) => {
            const result = await run('angle', {
                'ix': note.ix, 'fret': note.fret, pluckAt, relief, 'actions': ACTIONS, 'actionNut': ACTION_NUT, 'target': note.glide,
                'table': tables.get(`${note.ix}-${note.fret}-${pluckAt}`), 'angles': ANGLES, 'range': [ANGLES[0], ANGLES[2]]
            });
            renders += result.renders;
            note.angles[`${pluckAt}/${relief}`] = result.actions.map((action) => ({
                'angle': action.angle, 'force': action.force, 'glide': action.glide ?? null
            }));
        })));
    }));
    await Promise.all(workers.map((worker) => worker.terminate()));
    const elapsed = (Date.now() - started) / 1000;

    // A note's steepest angle at a setup: at a position, or the best of the positions (null - none plays it)
    const at = (note, relief, ax, pluckAt) => note.angles[`${pluckAt}/${relief}`][ax].angle;
    const best = (note, relief, ax) => {
        const found = POSITIONS.map((pluckAt) => at(note, relief, ax, pluckAt)).filter((angle) => angle !== null);
        return found.length ? Math.max(...found) : null;
    };
    for (const note of notes) {
        note.signed = note.sign > SIGN_DB;
        note.playable = RELIEFS.some((relief) => ACTIONS.some((unused, ax) => best(note, relief, ax) !== null));
        note.force = note.angles[`${POSITIONS[1]}/${RELIEFS[1]}`].at(-1).force;
    }
    writeFileSync(`${here}${name}-screen.json`, `${JSON.stringify({
        'about': `The honesty screen of ${spec.recording.name} (fit/screen.js). Each note: its glide (cents - the mean of 30 ` +
        `and 100 ms), its sign of contact (the gaps' sustained excess, dB - over ${SIGN_DB} is a sign), the force whose glide ` +
        `is its (N, at the centre position and the default angle's table), and "angles": by "position/relief" (m), at each ` +
        `string height (actions), the steepest release angle (degrees, ${ANGLES[0]} - ${ANGLES[2]}) that plays it with the ` +
        `frets on and no contact (null - none), with the pluck's force and the render's glide.`,
        'ranges': {
            'angles': ANGLES, 'positions': POSITIONS, 'actions': ACTIONS, 'reliefs': RELIEFS, 'actionNut': ACTION_NUT,
            'forces': FORCES, 'frets': 22
        },
        'rule': {'signFrom': SIGN_FROM, 'signDb': SIGN_DB},
        'notes': notes.map((note) => ({
            'config': note.config, 'string': note.string, 'fret': note.fret, 'set': note.set, 'glide': note.glide,
            'sign': note.sign, 'force': note.force, 'angles': Object.fromEntries(
                Object.entries(note.angles).map(([key, rows]) => [key, rows.map((row) => [row.angle, row.force, row.glide])])
            )
        }))
    })}\n`);

    // The report
    const stringNames = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
    const quantile = (values, share) => {
        const sorted = [...values].sort((one, other) => one - other);
        return sorted.length ? sorted[Math.floor(share * (sorted.length - 1))] : null;
    };
    const mm = (value) => (value * 1000).toFixed(2);
    const nameOf = (note) => `${note.config} ${stringNames[note.ix]} fret ${note.fret}`;
    log(`${notes.length} notes; ${renders} renders with the frets on, ${elapsed.toFixed(0)} s on ${workers.length} workers (the ` +
        `cached renders are counted, too)`);
    log(`\n1. The sign of contact (sustained broadband energy between the partials, over ${SIGN_DB} dB from ${SIGN_FROM} s): ` +
        `${notes.filter((note) => note.signed).length} notes - ` +
        `${notes.filter((note) => note.signed).map((note) => `${nameOf(note)} (${note.sign} dB)`).join(', ')}`);
    const unplayable = notes.filter((note) => !note.playable);
    log(`2. No gesture and setup in range plays it without contact: ${unplayable.length} notes` +
        `${unplayable.length ? ` - ${unplayable.map((note) => `${nameOf(note)} (glide ${note.glide} c)`).join(', ')}` : ''}`);
    const excluded = notes.filter((note) => note.signed || !note.playable);
    for (const set of ['fitting', 'heldOut']) {
        const inSet = notes.filter((note) => note.set === set);
        log(`   ${set}: ${inSet.filter((note) => note.signed || !note.playable).length} of ${inSet.length} excluded`);
    }
    log(`   excluded in all: ${excluded.length} of ${notes.length}`);
    log(`\nthe plucks' forces (N, from the glides; centre position): by string, p10 / median / p90 - ${strings.map((ix) => {
        const forces = notes.filter((note) => note.ix === ix).map((note) => note.force ?? 0);
        return `${stringNames[ix]} ${[0.1, 0.5, 0.9].map((share) => quantile(forces, share).toFixed(1)).join('/')}`;
    }).join(', ')}`);

    // One setup: at each relief and string height, the notes without the sign that no angle plays (any position)
    const clean = notes.filter((note) => !note.signed);
    log(`\n3. One setup - the notes without the sign that no release angle (${ANGLES[0]} - ${ANGLES[2]} degrees, any position) ` +
        `plays without contact, of ${clean.length}:`);
    log(`relief (mm) \\ string height at fret 17 (mm) | ${ACTIONS.map(mm).join(' | ')}`);
    for (const relief of RELIEFS) {
        log(`${mm(relief)} | ${ACTIONS.map((unused, ax) => clean.filter((note) => best(note, relief, ax) === null).length).join(' | ')}`);
    }
    log(`\nby string - the notes that no angle plays, at each string height (at relief ${RELIEFS.map(mm).join(' / ')} mm):`);
    for (const ix of strings) {
        log(`${stringNames[ix]}: ${ACTIONS.map((action, ax) => `${mm(action)} mm ${RELIEFS.map((relief) =>
            clean.filter((note) => note.ix === ix && best(note, relief, ax) === null).length).join('/')}`).join(', ')}`);
    }
    log(`the notes that no angle plays at the highest strings (${mm(ACTIONS.at(-1))} mm):`);
    for (const note of clean) {
        const fails = RELIEFS.filter((relief) => best(note, relief, ACTIONS.length - 1) === null);
        if (fails.length) {
            log(`  ${note.config} ${stringNames[note.ix]} fret ${note.fret}: glide ${note.glide} c, ${note.force} N - at relief ` +
                `${fails.map(mm).join(', ')} mm`);
        }
    }
    const forces = notes.map((note) => note.force ?? 0);
    log(`the plucks' forces, all notes (N): p10 ${quantile(forces, 0.1).toFixed(1)}, median ${quantile(forces, 0.5).toFixed(1)}` +
        `, p90 ${quantile(forces, 0.9).toFixed(1)}, max ${quantile(forces, 1).toFixed(1)}`);

    // The release angles the notes need, at the maker's setup and at each relief's highest strings
    const angleReport = (label, relief, ax) => {
        log(`\n${label} (relief ${mm(relief)} mm, string height ${mm(ACTIONS[ax])} mm) - each note's steepest release angle ` +
            `without contact:`);
        for (const [how, pick] of [
            ['the best position', (note) => best(note, relief, ax)],
            [`${POSITIONS[1] * 100} cm from the bridge`, (note) => at(note, relief, ax, POSITIONS[1])]
        ]) {
            const angles = clean.map(pick);
            const some = angles.filter((angle) => angle !== null);
            const constrained = some.filter((angle) => angle < ANGLES[2]);
            const steepest = [0.1, 0.5, 0.9].map((share) => quantile(constrained, share)?.toFixed(0) ?? '-').join(' / ');
            log(`  ${how}: unconstrained (${ANGLES[2]} degrees plays it) ${some.filter((angle) => angle === ANGLES[2]).length}, ` +
                `constrained ${constrained.length} (their steepest angles' p10 / median / p90: ${steepest}), ` +
                `none ${angles.length - some.length}`);
        }
        // one angle for every note: the share of the notes that each angle plays (the best position)
        const played = [7, 10, 15, 20, 25, 30, 35, 43].map((angle) => (
            `${angle} deg ${clean.filter((note) => (best(note, relief, ax) ?? -1) >= angle - 1.2).length}`
        ));
        log(`  one angle for the player - the notes it plays (the best position): ${played.join(', ')} of ${clean.length}`);
        log(`  by string, the constrained notes and their median steepest angle: ${strings.map((ix) => {
            const some = clean
                .filter((note) => note.ix === ix)
                .map((note) => best(note, relief, ax))
                .filter((angle) => angle !== null && angle < ANGLES[2]);
            return `${stringNames[ix]} ${some.length} (${quantile(some, 0.5)?.toFixed(0) ?? '-'})`;
        }).join(', ')}`);
    };
    const makerAx = ACTIONS.findIndex((action) => Math.abs(action - MAKER.action) < 1e-9);
    angleReport('The maker\'s setup', MAKER.relief, makerAx);
    angleReport('The highest strings', MAKER.relief, ACTIONS.length - 1);
    // The check: the found notes' renders' glides, re the recorded notes'
    const errors = [];
    for (const note of notes) {
        const row = note.angles[`${POSITIONS[1]}/${MAKER.relief}`][makerAx];
        if (row.angle !== null && row.glide > 0 && note.glide > 1) { errors.push(Math.abs(Math.log(row.glide / note.glide))); }
    }
    log(`\nthe check - the found notes' renders (the frets on, no contact): their glides are within ` +
        `${(100 * (Math.exp(quantile(errors, 0.5)) - 1)).toFixed(0)}% (median) and ` +
        `${(100 * (Math.exp(quantile(errors, 0.95)) - 1)).toFixed(0)}% (95%) of the recorded notes' (${errors.length} notes ` +
        `with a glide over 1 cent)`);
}
runScript(import.meta, main);
