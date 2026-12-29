// A preset of a specific guitar, fitted to its recording (fit/README.md): the modeled guitar's build values and its
// player's gesture, each within the range a real guitar or player could have, fitted in stages - each stage a few values
// against the features they control - to the fitting set's notes; then judged on the held-out set, which no instrument
// value saw. No law, material property, or validated part's constant moves.
//
// usage: node fit/fit.js [fit/egfxset.json]
//   -> fit/<name>-fit.json (the fitted values, each against its range; each note's gesture and its differences; the
//      report's tables), fit/<name>-report.md (the report), instruments/presets/<name>.json (the preset, labelled
//      fitted, its recording named), and runs/fit-<name>-<time>/log.txt
// Every render is cached (cache/fit/notes/ - by the engine's files, the instrument's spec, and the job), so a run
// repeats from its cache, and an interrupted one resumes.

import {CACHE_ROOT} from '../pool.js';
import {SIGN_DB, SIGN_FROM} from './screenRule.js';
import {bandErrors, combLoss, decayLoss, envelopeLoss, onsetLoss} from './loss.js';
import {BANDS} from '../../ear.js';
import {golden, gridThenGolden, median, quantile} from './search.js';
import {inharmonicityThreshold, noteDistance, readThresholds} from '../audibility.js';
import {instrumentPath, readInstrument} from '../instrument.js';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {notePool} from './pool.js';
import {recordingNotes} from './recording.js';
import {runScript, scriptContext} from '../../script.js';

const sig = (x, digits = 4) => +x.toPrecision(digits);
const STRINGS = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];

// ---- The instrument: the default guitar's spec, with the strings' tuning as a constant (a setup's value)
const base = readInstrument(instrumentPath('strat'));
const spec = structuredClone(base.spec);
const nominal = base.value('openNote').map((note) => 440 * 2 ** ((note - 69) / 12));
spec.parts.strings.constants.openFrequency = {'value': nominal, 'unit': 'Hz', 'status': 'chosen', 'source': 'the strings\' tuning - a setup\'s value (fit.js)'};
const constant = (id) => Object.values(base.spec.parts).map((part) => part.constants?.[id]).find((c) => c !== undefined);
const rangeOf = (id) => constant(id).uncertainty.range;

// ---- The values that the fit may tune, each with its range and the range's basis. A value's class: "build" (a
// construction or build choice, or a setup's), "specimen" (a validated part's value that describes one specimen - a
// build value for a preset of another guitar), "chain" (the recording chain's), or "state" (the strings' state).
const PICKUPS = ['bridge', 'middle', 'neck'];
const pickupConstant = {'bridge': 'pickupPosition', 'middle': 'pickupPositionMiddle', 'neck': 'pickupPositionNeck'};
const SCALARS = {
    // stage 1 - geometry (each string's own: ids "tuning.<ix>", "pickup.<name>.<ix>")
    'tuning': {'stage': 1, 'range': [-10, 10], 'unit': 'cents', 'class': 'build',
        'basis': 'a guitar tuned by a tuner or by ear - within 10 cents (an assumption; no tuning tolerance is published for the recording)'},
    'pickup': {'stage': 1, 'range': [-0.005, 0.005], 'unit': 'm from the default guitar\'s (Zollner\'s Stratocaster\'s table)', 'class': 'build',
        'basis': 'a Stratocaster\'s pickups are routed to one drawing; the saddle moves a few millimetres with its intonation, and the table is one guitar\'s - 5 mm either way (an assumption)'},
    // stage 2 - the circuit
    'pickupR': {'stage': 2, 'range': [5700, 6300], 'log': true, 'unit': 'ohm', 'class': 'specimen',
        'basis': 'Fender\'s published vintage-style Stratocaster single-coil sets (Vintera \'60s 5.7 k to Fat \'50s 6.3 k); Zollner\'s 1972 pickup 5.88 k'},
    'pickupL': {'stage': 2, 'range': [2.18, 2.8], 'log': true, 'unit': 'H', 'class': 'specimen',
        'basis': 'the same sets (2.32 - 2.8 H), Zollner\'s 2.19 H, and a measured Mexico Alnico set (2.18 - 2.20 H)'},
    'pickupC': {'stage': 2, 'range': [1.0e-10, 2.0e-10], 'log': true, 'unit': 'F', 'class': 'specimen',
        'basis': 'Zollner\'s 133 pF and a measured set\'s 174 - 184 pF, widened to 100 - 200 pF (an assumption - makers publish none)'},
    'pickupRq': {'stage': 2, 'range': [5e5, 2e6], 'log': true, 'unit': 'ohm', 'class': 'specimen',
        'basis': 'Zollner\'s fitted eddy-current loss, 1 Mohm - half to twice it (an assumption; no other Stratocaster pickup\'s is published)'},
    'cable': {'stage': 2, 'range': [1.0e-10, 1.0e-9], 'log': true, 'unit': 'F', 'class': 'chain',
        'basis': 'a guitar cable of 50 - 200 pF/m and 1.5 - 6 m (the recording\'s cable isn\'t stated)'},
    'volumePot': {'stage': 2, 'range': [1.0e5, 3.0e5], 'log': true, 'unit': 'ohm', 'class': 'build',
        'basis': 'the pots\' load at their maximum: a 250 k volume pot alone (to 300 k, its tolerance) down to it with a 250 k tone pot in parallel (125 k, to 100 k) - the model\'s one load resistance stands for both'},
    'inputR': {'stage': 2, 'range': [5.0e5, 1.0e6], 'log': true, 'unit': 'ohm', 'class': 'chain',
        'basis': 'the Audient iD14\'s instrument input, published as over 500 kohm; 1 Mohm a JFET input\'s usual top (an assumption)'},
    'inputC': {'stage': 2, 'range': [0, 1.0e-10], 'unit': 'F', 'class': 'chain', 'basis': 'unpublished - none to 100 pF (an assumption)'},
    // stage 3 - decay
    'stoppedEndAbsorption': {'stage': 3, 'range': rangeOf('stoppedEndAbsorption'), 'log': true, 'unit': 'x what a string continuing past the fret would take (the fretting finger\'s)',
        'class': 'gesture', 'basis': constant('stoppedEndAbsorption').uncertainty.basis},
    'saddleSeating': {'stage': 3, 'range': rangeOf('saddleSeating'), 'log': true, 'unit': 'x the measured saddle\'s conductance', 'class': 'build', 'basis': constant('saddleSeating').uncertainty.basis},
    'nutFit': {'stage': 3, 'range': rangeOf('nutFit'), 'log': true, 'unit': 'x the measured nut\'s conductance', 'class': 'build', 'basis': constant('nutFit').uncertainty.basis},
    'neckFrequency': {'stage': 3, 'range': [0.91, 1.09], 'unit': 'x the measured neck\'s modes\' frequencies', 'class': 'specimen', 'basis': 'the neck\'s modes\' stated spread between Strat-like guitars, 9%'},
    'neckDamping': {'stage': 3, 'range': [0.6, 1.4], 'unit': 'x the measured neck\'s modes\' dampings', 'class': 'specimen', 'basis': 'their stated spread, 40%'},
    'neckPeak': {'stage': 3, 'range': [0.5, 1.5], 'unit': 'x the measured nut\'s peaks', 'class': 'specimen', 'basis': 'their stated spread, 50%'},
    'handScale': {'stage': 3, 'range': constant('handDamping').uncertainty.scale, 'unit': 'x the hand\'s measured damping', 'class': 'gesture',
        'basis': 'the hand\'s damping\'s stated spread between methods and grips'},
    'woundLossAngle': {'stage': 3, 'range': [0.0002, 0.01], 'log': true, 'unit': 'rad (each wound string\'s - it stands in for the string\'s age)', 'class': 'state',
        'basis': 'the wound strings\' loss angle\'s stated range (new strings to old)'},
    'woundQ': {'stage': 3, 'range': [5400, 167000], 'log': true, 'unit': '(each wound string\'s)', 'class': 'state', 'basis': 'the wound strings\' quality\'s stated range'}
};
const GESTURE = {
    'pluckAt': {'range': rangeOf('pluckPosition'), 'default': constant('pluckPosition').value, 'unit': 'm from the bridge'},
    'releaseTime': {'range': rangeOf('releaseTime'), 'default': constant('releaseTime').value, 'unit': 's', 'log': true},
    'angle': {'range': rangeOf('releaseAngle'), 'default': constant('releaseAngle').value, 'unit': 'degrees from the fretboard\'s plane'},
    'force': {'range': [0.2, 10], 'default': null, 'unit': 'N', 'log': true}
};

// Whether the fitting notes identify a value that a search moved: their loss at both of its range's ends is over 2% above the
// best (or at one of them), in the last pass
export function identifiedBy({best, low, high}, moved) {
    if (!moved) { return 'no - it stays'; }
    return Math.min(low, high) > 1.02 * best ? 'yes' : Math.max(low, high) > 1.02 * best ? 'from one side' : 'no';
}

export async function main([path = null], context) {
    const {root, 'log': print, 'notePool': createPool} = {notePool, ...scriptContext(context)};
    const here = `${root}/strat/fit/`;
    const specPath = path ?? `${here}egfxset.json`;
    const recording = JSON.parse(readFileSync(specPath, 'utf8'));
    const name = specPath.split('/').pop().replace(/\.json$/, '');
    const screen = JSON.parse(readFileSync(`${here}${name}-screen.json`, 'utf8'));
    const thr = readThresholds();
    const started = new Date();
    const runDir = `${here}../runs/fit-${name}-${started.toISOString().replace(/[:.]/g, '-')}`;
    mkdirSync(runDir, {'recursive': true});
    const logLines = [];
    const log = (line = '') => { print(line); logLines.push(line); writeFileSync(`${runDir}/log.txt`, `${logLines.join('\n')}\n`); };

    const FITTING_STRINGS = recording.split.strings.fitting.map((string) => string - 1);
    const neighbours = (ix) => [ix - 1, ix + 1];

    // The setup: the string heights the screen found the notes need (the maker's, raised where no release angle plays a
    // string's notes below it), at the maker's relief - bounded from one side only, not identified (fit/README.md)
    function screenSetup() {
        const {actions, positions} = screen.ranges, relief = constant('relief').value, maker = constant('action').value[0];
        const playable = (note, ax) => positions.some((position) => note.angles[`${position}/${relief}`][ax][0] !== null);
        return {
            relief,
            'action': STRINGS.map((_, ix) => {
                const clean = screen.notes.filter((note) => note.string - 1 === ix && note.sign <= SIGN_DB);
                const counts = actions.map((action, ax) => (action < maker - 1e-9 ? Infinity : clean.filter((note) => !playable(note, ax)).length));
                return actions[counts.indexOf(Math.min(...counts))];
            })
        };
    }

    const values = {
        'tuning': [0, 0, 0, 0, 0, 0],
        'pickup': {'bridge': [0, 0, 0, 0, 0, 0], 'middle': [0, 0, 0, 0, 0, 0], 'neck': [0, 0, 0, 0, 0, 0]},
        ...Object.fromEntries(['pickupR', 'pickupL', 'pickupC', 'pickupRq', 'cable', 'volumePot', 'inputR', 'inputC', 'saddleSeating', 'nutFit', 'stoppedEndAbsorption'].map((id) =>
            [id, base.value(id)])),
        'neckFrequency': 1, 'neckDamping': 1, 'neckPeak': 1, 'handScale': base.value('handDamping').scale,
        'woundLossAngle': base.value('woundLossAngle').slice(3), 'woundQ': base.value('woundQ').slice(3),
        ...screenSetup()
    };
    const startValues = structuredClone(values);

    // The instrument's overrides of the values
    function overridesOf(v) {
        return {
            'openFrequency': nominal.map((f, ix) => sig(f * 2 ** (v.tuning[ix] / 1200), 8)),
            ...Object.fromEntries(PICKUPS.map((pickup) => [pickupConstant[pickup], base.value(pickupConstant[pickup]).map((x, ix) => sig(x + v.pickup[pickup][ix], 5))])),
            'pickupR': v.pickupR, 'pickupL': v.pickupL, 'pickupC': v.pickupC, 'pickupRq': v.pickupRq, 'cable': v.cable, 'volumePot': v.volumePot,
            'inputR': v.inputR, 'inputC': v.inputC, 'saddleSeating': v.saddleSeating, 'nutFit': v.nutFit, 'stoppedEndAbsorption': v.stoppedEndAbsorption,
            'neckModes': base.value('neckModes').map((mode) => ({
                ...mode, 'frequency': sig(mode.frequency * v.neckFrequency, 6), 'damping': sig(mode.damping * v.neckDamping, 6),
                'nut': mode.nut === null ? null : mode.nut.map((peak) => (peak === null ? null : sig(peak * v.neckPeak, 6)))
            })),
            'handDamping': {...base.value('handDamping'), 'scale': v.handScale},
            'woundLossAngle': [null, null, null, ...v.woundLossAngle], 'woundQ': [null, null, null, ...v.woundQ],
            'relief': v.relief, 'action': v.action
        };
    }

    // ---- The notes: the recording's, described (cached), and those the screen excludes
    const pool = createPool(spec);
    const notes = recordingNotes(recording);
    await Promise.all(notes.map(async (note) => {
        const recorded = await pool.note({'kind': 'recorded', 'path': `${here}../dl/${name}/Clean/${note.file}`, 'cache': `${CACHE_ROOT}fit/${name}`,
            'ix': note.ix, 'fret': note.fret, 'signFrom': SIGN_FROM});
        Object.assign(note, {'key': `${note.config}/${note.string}-${note.fret}`, 'a': recorded.description, 'B': recorded.B, 'sign': recorded.sign,
            'excluded': recorded.sign > SIGN_DB});
    }));
    const screened = new Map(screen.notes.map((note) => [`${note.config}/${note.string}-${note.fret}`, note]));
    const judged = notes.filter((note) => !note.excluded);
    const fitting = judged.filter((note) => note.set === 'fitting');
    const heldOut = judged.filter((note) => note.set === 'heldOut');
    log(`# The fit of ${recording.recording.name} - ${started.toISOString()}`);
    log(`${notes.length} notes; ${notes.length - judged.length} excluded by the screen (the sign of contact); ${fitting.length} fitted, ${heldOut.length} held out`);

    // Each note's gesture - at the start: the default player's, with the force that the screen found from the note's glide
    const typical = {'pluckAt': GESTURE.pluckAt.default, 'releaseTime': GESTURE.releaseTime.default, 'angle': GESTURE.angle.default};
    const gestures = new Map(notes.map((note) => [note.key, {...typical, 'force': sig(screened.get(note.key).force ?? 1, 3)}]));
    const glideOf = (description) => (description.glide[0] + description.glide[1]) / 2;

    // A note of the model at values and a gesture
    const model = (v, note, gesture) => pool.note({'overrides': overridesOf(v), 'ix': note.ix, 'fret': note.fret, 'config': note.config, gesture});
    // (a pluck that would strike a fret of the setup isn't a note the main model plays)
    const contactPenalty = (margin) => (margin !== null && margin > 0 ? 100 + 1e5 * margin : 0);
    // The mean of a loss over notes, each at its gesture
    async function meanLoss(v, list, loss) {
        const losses = await Promise.all(list.map(async (note) => loss(note.a, (await model(v, note, gestures.get(note.key))).description, thr)));
        return losses.reduce((sum, x) => sum + x, 0) / losses.length;
    }

    // ---- The stages
    const history = [];
    const record = (stage, what, before, after, more = {}) => {
        history.push({stage, what, before, after, ...more});
        log(`  ${what}: ${before.toFixed(3)} -> ${after.toFixed(3)}${more.note ? ` (${more.note})` : ''}`);
    };

    // Stage 1a - the tuning: each fitting string's, the median of its fitting notes' pitch re the model's
    async function stageTuning() {
        const cents = await Promise.all(fitting.map(async (note) => 1200 * Math.log2(note.a.f1 / (await model(values, note, gestures.get(note.key))).description.f1)));
        for (const ix of FITTING_STRINGS) {
            const offset = median(fitting.map((note, k) => (note.ix === ix ? cents[k] : null)));
            values.tuning[ix] = sig(Math.min(SCALARS.tuning.range[1], Math.max(SCALARS.tuning.range[0], values.tuning[ix] + offset)), 4);
        }
        for (let ix = 0; ix < 6; ix++) {
            if (!FITTING_STRINGS.includes(ix)) { values.tuning[ix] = sig(neighbours(ix).reduce((sum, nx) => sum + values.tuning[nx], 0) / 2, 4); }
        }
        log(`  the tuning (cents): ${values.tuning.map((c, ix) => `${STRINGS[ix]} ${c.toFixed(1)}`).join(', ')}`);
    }

    // Stage 1b - each note's pluck position, from the pattern of its weak partials
    async function stagePluck(list) {
        const before = await meanLoss(values, list, combLoss);
        await Promise.all(list.map(async (note) => {
            const gesture = gestures.get(note.key);
            const [lo, hi] = GESTURE.pluckAt.range;
            const found = await gridThenGolden(async (x) => combLoss(note.a, (await model(values, note, {...gesture, 'pluckAt': sig(x, 4)})).description, thr), lo, hi, 13);
            gestures.set(note.key, {...gesture, 'pluckAt': sig(found.x, 4)});
        }));
        record(1, `the pluck's position, ${list.length} notes - the comb's residual (thresholds^2)`, before, await meanLoss(values, list, combLoss));
    }

    // Stage 1c - the pickups' positions: each pickup's, under each fitting string, from its setting's notes' weak partials
    async function stagePickups() {
        const before = await meanLoss(values, fitting, combLoss);
        await Promise.all(PICKUPS.flatMap((pickup) => FITTING_STRINGS.map(async (ix) => {
            const list = fitting.filter((note) => note.ix === ix && note.config.toLowerCase() === pickup);
            const at = (offset) => {
                const v = structuredClone(values);
                v.pickup[pickup][ix] = sig(offset, 3);
                return meanLoss(v, list, combLoss);
            };
            const [lo, hi] = SCALARS.pickup.range;
            const found = await gridThenGolden(at, lo, hi, 11, {'steps': 4});
            return [pickup, ix, sig(found.x, 3)];
        }))).then((found) => { for (const [pickup, ix, offset] of found) { values.pickup[pickup][ix] = offset; } });
        for (const pickup of PICKUPS) {
            for (let ix = 0; ix < 6; ix++) {
                if (!FITTING_STRINGS.includes(ix)) { values.pickup[pickup][ix] = sig(neighbours(ix).reduce((sum, nx) => sum + values.pickup[pickup][nx], 0) / 2, 3); }
            }
        }
        record(1, 'the pickups\' positions - the comb\'s residual (thresholds^2)', before, await meanLoss(values, fitting, combLoss),
            {'note': PICKUPS.map((pickup) => `${pickup} ${values.pickup[pickup].map((x) => (x * 1000).toFixed(1)).join(' ')}`).join('; ') + ' mm'});
    }

    // A stage's values, one at a time: each a bounded search of the fitting notes' mean loss, the others held. A value
    // moves only if the loss falls by more than MIN_GAIN of it - one that its stage's features don't decide stays at the
    // default guitar's, so that a value at an edge of its range is one that the recording pushed there.
    const MIN_GAIN = 0.005, ANGLE_GAIN = 0.02;
    const sensitivity = {};
    async function coordinate(stage, ids, loss, {releaseTypical = false} = {}) {
        const mean = (v) => meanLoss(v, fitting, loss);
        const before = await mean(values);
        for (const id of ids) {
            const [key, index] = id.split('.');
            const {range, 'log': isLog} = SCALARS[key];
            const get = (v) => (index === undefined ? v[key] : v[key][Number(index)]);
            const set = (v, x) => { if (index === undefined) { v[key] = x; } else { v[key][Number(index)] = x; } };
            const found = await golden((x) => { const v = structuredClone(values); set(v, sig(x, 4)); return mean(v); }, range[0], range[1], get(values), {'log': isLog && range[0] > 0, 'steps': 5, 'gain': MIN_GAIN});
            const at = (x) => found.evaluations.find(([xx]) => Math.abs(xx - x) <= 1e-9 * Math.abs(x) + 1e-18)[1];
            sensitivity[id] = {'best': found.loss, 'low': at(range[0]), 'high': at(range[1]), 'stayed': found.stayed === true};
            set(values, sig(found.x, 4));
            log(`    ${id}: ${sig(found.x, 4)} (loss ${found.loss.toFixed(4)}; at the range's ends ${sensitivity[id].low.toFixed(4)} / ${sensitivity[id].high.toFixed(4)})`);
        }
        // (the wound strings' own values for a held-out string are its neighbours' mean - A2's of D3's and E2's)
        for (const key of ['woundLossAngle', 'woundQ']) { values[key][1] = sig((values[key][0] + values[key][2]) / 2, 4); }
        if (releaseTypical) {
            // the player's typical release time - one for every note, until each note's own is fitted (stage 4)
            const {range} = GESTURE.releaseTime;
            const withRelease = (x) => { for (const note of fitting) { gestures.set(note.key, {...gestures.get(note.key), 'releaseTime': sig(x, 3)}); } };
            const found = await golden(async (x) => { withRelease(x); return mean(values); }, range[0], range[1], typical.releaseTime, {'log': true, 'steps': 5});
            typical.releaseTime = sig(found.x, 3);
            for (const note of notes) { gestures.set(note.key, {...gestures.get(note.key), 'releaseTime': typical.releaseTime}); }
            log(`    the typical release time: ${(typical.releaseTime * 1e6).toFixed(0)} us (loss ${found.loss.toFixed(4)})`);
        }
        record(stage, `stage ${stage}'s loss (thresholds^2)`, before, await mean(values));
    }
    const CIRCUIT = ['pickupL', 'pickupC', 'cable', 'pickupR', 'pickupRq', 'volumePot', 'inputR', 'inputC'];
    // (the decay's values in the order of their losses' sizes on the fretted notes - the largest first, so that a smaller
    // one isn't run to its edge for what a larger one explains)
    const DECAY = ['stoppedEndAbsorption', 'saddleSeating', 'nutFit', 'neckDamping', 'neckPeak', 'neckFrequency', 'handScale', 'woundLossAngle.0', 'woundLossAngle.2', 'woundQ.0', 'woundQ.2'];

    // Stage 4 - a note's gesture: its force from its glide; then its release time, its release angle, and its pluck's
    // position, one at a time, against its onset, its spectrum through the note, and its decays - never a pluck that would
    // strike a fret of the setup
    const attackLoss = (a, b) => onsetLoss(a, b, thr) + envelopeLoss(a, b, thr, [1, 2, 3, 4, 5]) + decayLoss(a, b, thr);
    async function fitForce(note) {
        const target = glideOf(note.a);
        // (a glide under half a cent is within its measurement - the force stays)
        if (!(target > 0.5)) { return; }
        const gesture = gestures.get(note.key);
        const [lo, hi] = GESTURE.force.range;
        const found = await golden(async (x) => (glideOf((await model(values, note, {...gesture, 'force': sig(x, 3)})).description) - target) ** 2, lo, hi, gesture.force, {'log': true, 'steps': 6});
        gestures.set(note.key, {...gesture, 'force': sig(found.x, 3)});
    }
    async function fitGesture(note, cycles = 2) {
        await fitForce(note);
        for (let cycle = 0; cycle < cycles; cycle++) {
            for (const [id, digits] of [['releaseTime', 3], ['pluckAt', 4], ['angle', 3]]) {
                const gesture = gestures.get(note.key);
                const {range, 'log': isLog} = GESTURE[id];
                const found = await golden(async (x) => {
                    const {description, margin} = await model(values, note, {...gesture, [id]: sig(x, digits)});
                    return attackLoss(note.a, description) + contactPenalty(margin);
                }, range[0], range[1], gesture[id], {'log': isLog, 'steps': 4, 'gain': id === 'angle' ? ANGLE_GAIN : 0});
                gestures.set(note.key, {...gesture, [id]: sig(found.x, digits)});
            }
            await fitForce(note);
        }
        // The pluck as fitted strikes no fret of the setup: its force is its glide's, so its release is flattened until it
        // clears (in steps of 3 degrees, to the range's flattest - a note that strikes even there is reported)
        for (;;) {
            const gesture = gestures.get(note.key);
            const {margin} = await model(values, note, gesture);
            if (!(margin > 0) || gesture.angle <= GESTURE.angle.range[0]) { break; }
            gestures.set(note.key, {...gesture, 'angle': Math.max(GESTURE.angle.range[0], gesture.angle - 3)});
        }
    }
    async function stageGestures(list, label) {
        const loss = async () => {
            const losses = await Promise.all(list.map(async (note) => {
                const {description, margin} = await model(values, note, gestures.get(note.key));
                return attackLoss(note.a, description) + contactPenalty(margin);
            }));
            return median(losses);
        };
        const before = await loss();
        await Promise.all(list.map((note) => fitGesture(note)));
        record(4, `each note's gesture, ${label} - the median of the notes' losses (thresholds^2)`, before, await loss());
    }

    const snapshot = () => structuredClone({values, typical});
    log('\n## Pass 1');
    log('Stage 1 - geometry');
    await stageTuning();
    await stagePluck(fitting);
    await stagePickups();
    await stagePluck(fitting);
    await stagePickups();
    log('Stage 2 - the circuit');
    await coordinate(2, CIRCUIT, (a, b) => envelopeLoss(a, b, thr), {'releaseTypical': true});
    log('Stage 3 - decay');
    await coordinate(3, DECAY, (a, b) => decayLoss(a, b, thr));
    log('Stage 4 - the attack');
    await stageGestures(fitting, 'the fitting notes');
    const pass1 = snapshot();
    log(`(${pool.count()} notes asked for so far, ${((Date.now() - started) / 60000).toFixed(1)} minutes)`);

    log('\n## Pass 2 - the stages again, from pass 1\'s values and each note\'s gesture');
    log('Stage 1 - geometry');
    await stageTuning();
    await stagePickups();
    log('Stage 2 - the circuit');
    await coordinate(2, CIRCUIT, (a, b) => envelopeLoss(a, b, thr));
    log('Stage 3 - decay');
    await coordinate(3, DECAY, (a, b) => decayLoss(a, b, thr));
    log('Stage 4 - the attack');
    await stageGestures(fitting, 'the fitting notes');
    log(`(${pool.count()} notes asked for so far, ${((Date.now() - started) / 60000).toFixed(1)} minutes)`);

    // ---- The held-out notes: the instrument's values are fixed; each note's gesture is its own pluck's, fitted as a
    // fitting note's is (its position from its weak partials first)
    log('\n## The held-out notes\' gestures (the instrument fixed)');
    const fittedTypical = Object.fromEntries(['pluckAt', 'releaseTime', 'angle', 'force'].map((id) => [id, sig(median(fitting.map((note) => gestures.get(note.key)[id])), 3)]));
    for (const note of heldOut) { gestures.set(note.key, {...gestures.get(note.key), 'releaseTime': fittedTypical.releaseTime, 'angle': fittedTypical.angle}); }
    await stagePluck(heldOut);
    await stageGestures(heldOut, 'the held-out notes');

    // ---- The differences that remain: each judged note, by the measure - at its own gesture, and at the typical one
    const ATTRIBUTES = ['pitch', 'spectrum', 'decay', 'decayLate', 'onset', 'glide', 'inharmonicity'];
    function difference(note, description) {
        const d = noteDistance(note.a, description, thr);
        d.inharmonicity = note.B === null ? null : Math.abs(description.B - note.B) / inharmonicityThreshold(thr, note.a.f1);
        d.pitchCents = 1200 * Math.log2(description.f1 / note.a.f1);
        return d;
    }
    await Promise.all(judged.map(async (note) => {
        const own = await model(values, note, gestures.get(note.key));
        note.b = own.description;
        note.d = difference(note, own.description);
        note.margin = own.margin;
        note.dTypical = difference(note, (await model(values, note, fittedTypical)).description);
        // the default guitar, unfitted: its own values and gesture, the note's force from its glide (the screen's)
        note.dDefault = difference(note, (await model(startValues, note, {...typical, 'releaseTime': GESTURE.releaseTime.default, 'force': sig(screened.get(note.key).force ?? 1, 3)})).description);
        // Plunk's measured electric guitar (another guitar's notes) - each note at the dynamic that's nearest the recording
        const library = await Promise.all([0, 1, 2].map(async (dynamic) => difference(note, (await pool.note({'kind': 'library', 'instrument': 'electricGuitar', 'ix': note.ix, 'fret': note.fret, dynamic})).description)));
        const total = (d) => ['spectrum', 'decay', 'decayLate', 'onset'].reduce((sum, key) => sum + (d[key] ?? 0) ** 2, 0);
        note.dMeasured = library.reduce((best, d) => (total(d) < total(best) ? d : best));
    }));
    await pool.close();

    // ---- The report
    const settingHeld = (note) => recording.split.pickupSettings.heldOut.includes(note.config);
    const stringHeld = (note) => recording.split.strings.heldOut.includes(note.string);
    const fretHeld = (note) => recording.split.frets.heldOut.includes(note.fret);
    const GROUPS = [
        ['the fitting set', (note) => note.set === 'fitting'],
        ['held out - all', (note) => note.set === 'heldOut'],
        ['held out - the pickup setting only', (note) => settingHeld(note) && !stringHeld(note) && !fretHeld(note)],
        ['held out - the string only', (note) => !settingHeld(note) && stringHeld(note) && !fretHeld(note)],
        ['held out - the fret only', (note) => !settingHeld(note) && !stringHeld(note) && fretHeld(note)],
        ['held out - more than one', (note) => [settingHeld(note), stringHeld(note), fretHeld(note)].filter(Boolean).length > 1]
    ];
    const cell = (list, key, which) => {
        const xs = list.map((note) => note[which][key]).filter((x) => x !== null);
        return xs.length ? `${quantile(xs, 0.5).toFixed(2)} / ${quantile(xs, 0.9).toFixed(2)} (${Math.round(100 * xs.filter((x) => x < 1).length / xs.length)}%)` : '-';
    };
    const stats = (list, key, which) => {
        const xs = list.map((note) => note[which][key]).filter((x) => x !== null);
        return xs.length ? {'median': sig(quantile(xs, 0.5), 3), 'p90': sig(quantile(xs, 0.9), 3), 'within': sig(xs.filter((x) => x < 1).length / xs.length, 3), 'notes': xs.length} : null;
    };
    const md = [];
    const say = (line = '') => md.push(line);
    const table = (title, rows, which) => {
        say(`\n${title}\n`);
        say(`| | notes | ${ATTRIBUTES.join(' | ')} |`);
        say(`|---|---|${ATTRIBUTES.map(() => '---').join('|')}|`);
        for (const [label, list] of rows) { say(`| ${label} | ${list.length} | ${ATTRIBUTES.map((key) => cell(list, key, which)).join(' | ')} |`); }
    };
    say(`# ${recording.recording.name} - the fitted preset's report`);
    say(`\nFitted by \`fit/fit.js\` to ${recording.recording.name} (${recording.recording.citation}; ${recording.recording.license}).`);
    say(`${notes.length} notes: ${notes.length - judged.length} excluded by the screen, ${fitting.length} fitted, ${heldOut.length} held out. Each cell: the median / the 90th percentile of the notes' differences, in thresholds (1 is the threshold of hearing), and the share of the notes within the threshold.`);

    // The fitted values against their ranges
    const edge = (x, [lo, hi], isLog) => {
        const t = isLog && lo > 0 ? Math.log(x / lo) / Math.log(hi / lo) : (x - lo) / (hi - lo);
        return t <= 0.01 ? 'low edge' : t >= 0.99 ? 'high edge' : '';
    };
    const fitted = [];
    const addValue = (id, label, x, start, key, how) => {
        const {range, unit, basis, stage} = SCALARS[key];
        const s = sensitivity[id];
        // (a value that never moved - no pass's search gained MIN_GAIN - is the default guitar's, and an end that's its
        // default's isn't one that the recording pushed it to)
        const moved = x !== start;
        const identified = s ? identifiedBy(s, moved) : how;
        const at = edge(x, range, SCALARS[key].log);
        fitted.push({id, label, stage, 'value': x, start, range, unit, 'class': SCALARS[key].class, 'edge': at && !moved ? '' : at, identified, basis});
    };
    values.tuning.forEach((x, ix) => addValue(`tuning.${ix}`, `${STRINGS[ix]}'s tuning`, x, 0, 'tuning', FITTING_STRINGS.includes(ix) ? 'yes (its notes\' pitch)' : 'its neighbours\' mean'));
    for (const pickup of PICKUPS) {
        values.pickup[pickup].forEach((x, ix) => addValue(`pickup.${pickup}.${ix}`, `the ${pickup} pickup under ${STRINGS[ix]}`, x, 0, 'pickup', FITTING_STRINGS.includes(ix) ? 'yes (the comb)' : 'its neighbours\' mean'));
    }
    for (const id of [...CIRCUIT, ...DECAY]) {
        const [key, index] = id.split('.');
        addValue(id, index === undefined ? key : `${key} (${STRINGS[3 + Number(index)]})`, index === undefined ? values[key] : values[key][Number(index)],
            index === undefined ? startValues[key] : startValues[key][Number(index)], key, null);
    }
    say('\n## The fitted values, each against its range\n');
    say('| stage | value | fitted | the default guitar\'s | its range | at an edge | identified by the fitting notes |');
    say('|---|---|---|---|---|---|---|');
    const show = (x, unit) => (unit === 'F' ? `${(x * 1e12).toFixed(0)} pF` : unit === 'ohm' ? `${sig(x / 1000, 3)} k` : `${sig(x, 4)}`);
    for (const f of fitted.filter((x) => !x.id.startsWith('tuning') && !x.id.startsWith('pickup.'))) {
        say(`| ${f.stage} | ${f.label} (${f.class}) | ${show(f.value, f.unit)} | ${show(f.start, f.unit)} | ${show(f.range[0], f.unit)} - ${show(f.range[1], f.unit)} | ${f.edge} | ${f.identified} |`);
    }
    say(`\nThe tuning (cents, range +-10): ${values.tuning.map((c, ix) => `${STRINGS[ix]} ${c.toFixed(1)}${FITTING_STRINGS.includes(ix) ? '' : '*'}`).join(', ')} (* a held-out string - its neighbours' mean).`);
    say(`The pickups' positions, re the default guitar's (mm, range +-5; E4 first, * as above): ${PICKUPS.map((pickup) => `${pickup} ${values.pickup[pickup].map((x, ix) => `${(x * 1000).toFixed(1)}${FITTING_STRINGS.includes(ix) ? '' : '*'}`).join(' ')}`).join('; ')}.`);
    const atEdge = fitted.filter((f) => f.edge);
    say(`At an edge of its range: ${atEdge.length ? atEdge.map((f) => `${f.label} (${f.edge})`).join(', ') : 'none'}.`);
    const resonance = (v) => 1 / (2 * Math.PI * Math.sqrt(v.pickupL * (v.pickupC + v.cable + v.inputC)));
    say(`The circuit's resonance: ${Math.round(resonance(values))} Hz (the default guitar's ${Math.round(resonance(startValues))} Hz); its load ${(1 / (1 / values.volumePot + 1 / values.inputR) / 1000).toFixed(0)} k.`);
    say(`The setup (not identified by the recording - bounded below by the screen): the strings ${values.action.map((x) => (x * 1000).toFixed(1)).join(' / ')} mm at the 17th fret, the relief ${(values.relief * 1000).toFixed(2)} mm, 22 frets.`);

    // The gesture
    say('\n## The gesture - each note\'s own, fitted\n');
    say('| | the default player\'s | its range | the fitting notes: 10% / median / 90% | at an edge | the held-out notes: 10% / median / 90% |');
    say('|---|---|---|---|---|---|');
    const gestureRow = (id, scale, digits) => {
        const of = (list) => [0.1, 0.5, 0.9].map((p) => (quantile(list.map((note) => gestures.get(note.key)[id]), p) * scale).toFixed(digits)).join(' / ');
        const {range} = GESTURE[id];
        const edges = fitting.filter((note) => edge(gestures.get(note.key)[id], range, GESTURE[id].log)).length;
        say(`| ${id} (${id === 'pluckAt' ? 'cm' : id === 'releaseTime' ? 'us' : GESTURE[id].unit.split(' ')[0]}) | ${GESTURE[id].default === null ? '1.5 / 3.5 / 7.5 (pp / mf / ff)' : (GESTURE[id].default * scale).toFixed(digits)} | ${(range[0] * scale).toFixed(digits)} - ${(range[1] * scale).toFixed(digits)} | ${of(fitting)} | ${edges} of ${fitting.length} | ${of(heldOut)} |`);
    };
    gestureRow('pluckAt', 100, 1);
    gestureRow('releaseTime', 1e6, 0);
    gestureRow('angle', 1, 0);
    gestureRow('force', 1, 2);
    const touching = judged.filter((note) => note.margin !== null && note.margin > 0);
    say(`\nNotes whose fitted pluck would strike a fret of the setup: ${touching.length}${touching.length ? ` - ${touching.map((note) => `${note.config} ${STRINGS[note.ix]} fret ${note.fret}`).join(', ')}` : ''}.`);

    // The differences
    say('\n## What remains - by attribute\n');
    say('pitch; spectrum (the levels - the ear\'s bands through the note); decay (to 1 s) and decayLate (1 - 2.5 s); onset (the first 23 ms) and glide (the attack); inharmonicity (the recording\'s measured, against the model\'s).');
    table('### The fitted preset, each note at its own gesture', GROUPS.map(([label, pick]) => [label, judged.filter(pick)]), 'd');
    table('### The fitted preset, by string (every judged note; * a held-out string)', STRINGS.map((s, ix) => [`${s}${FITTING_STRINGS.includes(ix) ? '' : '*'}`, judged.filter((note) => note.ix === ix)]), 'd');
    table('### The fitted preset, every note at the one typical gesture (the fitting notes\' medians)', GROUPS.slice(0, 2).map(([label, pick]) => [label, judged.filter(pick)]), 'dTypical');
    table('### The default guitar, unfitted (its own values and gesture; each note\'s force from its glide)', GROUPS.slice(0, 2).map(([label, pick]) => [label, judged.filter(pick)]), 'dDefault');
    table('### Plunk\'s measured electric guitar (another guitar\'s notes - a reference; each at its nearest dynamic)', GROUPS.slice(0, 2).map(([label, pick]) => [label, judged.filter(pick)]), 'dMeasured');
    // (a held-out string's pitch, two ways)
    say('\nA held-out string\'s pitch, as played (its tuning predicted from its neighbours\') and re its own open note (the intonation alone), median / 90% in thresholds:');
    for (const string of recording.split.strings.heldOut) {
        const list = judged.filter((note) => note.string === string);
        const open = median(list.filter((note) => note.fret === 0).map((note) => note.d.pitchCents));
        const own = list.map((note) => Math.abs(note.d.pitchCents - open) / thr.pitch.value);
        say(`- ${STRINGS[string - 1]}: as played ${cell(list, 'pitch', 'd')}; re its open note ${quantile(own, 0.5).toFixed(2)} / ${quantile(own, 0.9).toFixed(2)} (its open note ${open.toFixed(1)} cents from the model's)`);
    }
    // (the pitch along the neck - what no value of the model's sets: a fretted note's pitch re its string's open note's)
    say('\nThe pitch along the neck (cents, the model\'s less the recording\'s, re each string\'s open note; the median of the strings\' notes at the frets): ' +
        [[1, 4], [5, 9], [10, 14], [15, 19], [20, 22]].map(([lo, hi]) => {
            const xs = judged.filter((note) => note.fret >= lo && note.fret <= hi).map((note) => {
                const open = judged.find((other) => other.config === note.config && other.ix === note.ix && other.fret === 0);
                return open ? note.d.pitchCents - open.d.pitchCents : null;
            });
            return `frets ${lo} - ${hi}: ${median(xs).toFixed(1)}`;
        }).join(', ') + '.');
    // What the fit couldn't remove, measured: each partial's decay rate by its frequency (0.1 - 1 s; the partials within
    // 30 dB of the note's strongest at 0.1 s in both), and the ear's bands' errors early and late
    say('\n## What the fit couldn\'t remove - the partials\' decay by frequency\n');
    say('Each partial\'s decay rate over 0.1 - 1 s (dB/s), the medians: the recording\'s / the fitted preset\'s (partials).\n');
    say('| frequency | the plain strings | the wound strings |');
    say('|---|---|---|');
    const DECAY_EDGES = [0, 250, 500, 1000, 1500, 2000, 3000, 4000, 6000];
    const decayTable = [];
    for (let e = 0; e < DECAY_EDGES.length - 1; e++) {
        const cells = [(note) => note.ix < 3, (note) => note.ix >= 3].map((group) => {
            const rec = [], mod = [];
            for (const note of judged.filter(group)) {
                const byN = new Map(note.b.partials.map((partial) => [partial.n, partial]));
                const strongA = Math.max(...note.a.partials.map((partial) => partial.levels[1])), strongB = Math.max(...note.b.partials.map((partial) => partial.levels[1]));
                for (const partial of note.a.partials) {
                    const other = byN.get(partial.n);
                    if (other && partial.f >= DECAY_EDGES[e] && partial.f < DECAY_EDGES[e + 1] && partial.levels[1] > strongA - 30 && other.levels[1] > strongB - 30) {
                        rec.push(-partial.decay1);
                        mod.push(-other.decay1);
                    }
                }
            }
            return {'recorded': rec.length >= 20 ? sig(median(rec), 3) : null, 'model': rec.length >= 20 ? sig(median(mod), 3) : null, 'partials': rec.length};
        });
        decayTable.push({'from': DECAY_EDGES[e], 'to': DECAY_EDGES[e + 1], 'plain': cells[0], 'wound': cells[1]});
        say(`| ${DECAY_EDGES[e]} - ${DECAY_EDGES[e + 1]} Hz | ${cells.map((c) => (c.recorded === null ? '-' : `${c.recorded} / ${c.model} (${c.partials})`)).join(' | ')} |`);
    }
    const bandMean = (span, from) => {
        const es = judged.flatMap((note) => bandErrors(note.a, note.b, span, thr).filter(([k]) => BANDS[k][0] >= from).map(([, e]) => e));
        return es.reduce((sum, x) => sum + x, 0) / es.length;
    };
    say(`\nThe ear's bands above 2.5 kHz, the preset's level less the recording's (each re its span's total, the mean): ${[[0, '0 - 23 ms'], [1, '10 - 60 ms'], [2, '50 - 250 ms'], [3, '0.25 - 0.75 s'], [4, '0.75 - 1.5 s']].map(([span, label]) =>
        `${label} ${bandMean(span, 2489).toFixed(1)} dB`).join(', ')}.`);
    say(`\nThe passes: pass 1's values against pass 2's - ${[...CIRCUIT, ...DECAY].map((id) => {
        const [key, index] = id.split('.');
        const a = index === undefined ? pass1.values[key] : pass1.values[key][Number(index)], b = index === undefined ? values[key] : values[key][Number(index)];
        return `${id} ${sig(a, 3)} -> ${sig(b, 3)}`;
    }).join(', ')}.`);
    // (the run's time is the log's - the report, the fit, and the preset are the same bytes on every run)
    say(`\n${pool.count()} notes asked of the model (cached).`);
    log(`${((Date.now() - started) / 60000).toFixed(0)} minutes`);
    writeFileSync(`${here}${name}-report.md`, `${md.join('\n')}\n`);
    for (const line of md) { log(line); }

    // ---- The results, and the preset
    const round = (d) => Object.fromEntries(Object.entries(d).map(([key, x]) => [key, x === null ? null : sig(x, 3)]));
    writeFileSync(`${here}${name}-fit.json`, `${JSON.stringify({
        'about': `The fit of the modeled guitar to ${recording.recording.name} (fit/fit.js): the fitted values, each against its range; each judged note's gesture, its contact margin at the setup (m - negative: clear of the frets), and its differences from the recording in thresholds - "d" (the fitted preset at the note's own gesture), "typical" (at the typical gesture), "default" (the default guitar, unfitted), and "measured" (Plunk's measured electric guitar).`,
        'recording': {'name': recording.recording.name, 'citation': recording.recording.citation, 'license': recording.recording.license, 'url': recording.recording.url},
        fitted, values, 'typicalGesture': fittedTypical, history, sensitivity, 'partialDecays': decayTable,
        'groups': Object.fromEntries(GROUPS.map(([label, pick]) => [label, Object.fromEntries(['d', 'dTypical', 'dDefault', 'dMeasured'].map((which) =>
            [which, Object.fromEntries(ATTRIBUTES.map((key) => [key, stats(judged.filter(pick), key, which)]))]))])),
        'notes': judged.map((note) => ({'config': note.config, 'string': note.string, 'fret': note.fret, 'set': note.set, 'gesture': gestures.get(note.key), 'margin': note.margin,
            'd': round(note.d), 'typical': round(note.dTypical), 'default': round(note.dDefault), 'measured': round(note.dMeasured)}))
    })}\n`);
    const overrides = overridesOf(values);
    mkdirSync(`${here}../instruments/presets`, {'recursive': true});
    writeFileSync(`${here}../instruments/presets/${name}.json`, `${JSON.stringify({
        'name': `${name}-fitted`,
        'fitted': true,
        'label': `FITTED to a recording - not the default guitar's stated values: ${recording.recording.name} (${recording.recording.citation}; ${recording.recording.license}; ${recording.recording.url}), by fit/fit.js. Only build values, one specimen's values, the recording chain's, the strings' state, and the player's gesture were tuned, each within its range (fit/${name}-fit.json has each one's range and its basis; fit/${name}-report.md what remains).`,
        'base': 'strat',
        'overrides': {...overrides, 'fretCount': 22},
        'player': {'pluckPosition': fittedTypical.pluckAt, 'releaseTime': fittedTypical.releaseTime, 'releaseAngle': fittedTypical.angle,
            'about': 'the fitting notes\' gestures\' medians - each recorded note has its own (fit/' + name + '-fit.json)'},
        'notIdentified': 'the setup (the strings\' heights and the relief: bounded below by the screen, not identified); the held-out strings\' own values (their neighbours\' means)',
        'contactLimits': 'not computed - the preset\'s setup and gesture need their own (limits.js) before it plays in a song'
    }, null, 4)}\n`);
    log(`\n-> fit/${name}-fit.json, fit/${name}-report.md, instruments/presets/${name}.json, ${runDir.split('/').slice(-2).join('/')}/log.txt`);
}
runScript(import.meta, main);
