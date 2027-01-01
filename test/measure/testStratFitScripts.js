// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The command lines of the modeled electric guitar's fit (measure/strat/fit/), each run on a small case, in a folder of
// its own - with their cache, which is where the environment says when they're imported

import {addNoise, measureFolder, sampleRate, silence} from './util.js';
import {instrumentPath, readInstrument} from '../../measure/strat/instrument.js';
import {mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {recordingSpec, writePcm24, writeRecording} from './stratFitUtil.js';
import test, {after} from 'node:test';
import {BANDS} from '../../measure/ear.js';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import process from 'node:process';
import {tmpdir} from 'node:os';


const cache = mkdtempSync(join(tmpdir(), 'picosong-strat-'));
after(() => rmSync(cache, {'recursive': true}));
Object.assign(process.env, {'STRAT_CACHE': cache, 'STRAT_WORKERS': '9'});
const {notePool} = await import('../../measure/strat/fit/pool.js');
const fit = await import('../../measure/strat/fit/fit.js');
const preset = await import('../../measure/strat/fit/preset.js');
const screen = await import('../../measure/strat/fit/screen.js');

const strat = readInstrument(instrumentPath('strat'));
const near = (actual, expected, tolerance) => assert(Math.abs(actual - expected) <= tolerance, `${actual} isn't ${expected}`);
const readJSON = (path) => JSON.parse(readFileSync(path, 'utf8'));


test('notePool', async (context) => {
    const {root} = measureFolder(context);
    writeRecording(root, 'one', {}, [['Bridge/1-19.wav', 0, 19, 1.5, []]]);
    const pool = notePool(strat.spec);
    context.after(() => pool.close());
    const at = {'ix': 0, 'fret': 19};
    const path = join(root, 'strat/dl/one/Clean/Bridge/1-19.wav');
    const jobs = [
        {...at, 'overrides': {}, 'config': 'Bridge', 'gesture': {'force': 1.5}},
        {...at, 'kind': 'recorded', path, 'cache': join(root, 'cache'), 'signFrom': 0.45},
        {...at, 'kind': 'library', 'instrument': 'electricGuitar', 'dynamic': 1}
    ];
    const results = await Promise.all(jobs.map(pool.note));
    for (const {description} of results) {
        near(1200 * Math.log2(description.f1 / (329.628 * 2 ** (19 / 12))), 0, 15);
    }
    near(results[0].description.f1, results[1].description.f1, 0.05);

    // They're cached
    assert.deepEqual(await Promise.all(jobs.map(pool.note)), results);
    assert.equal(pool.count(), 6);
    assert.equal(readdirSync(join(cache, 'fit/notes'), {'recursive': true}).filter((file) => file.endsWith('.json')).length, 3);
});


test('preset', () => {
    const lines = [];
    preset.main([], {'log': (line) => lines.push(line)});
    assert.equal(lines.length, 2);
    assert.match(lines[0], /^FITTED to a recording .*EGFxSet/);
    assert.match(lines[1], /^G3 fret 5 at 1.5 N: 44100 samples, peak \d\.\d\de-\d V$/);
    const {instrument} = preset.readPreset('egfxset');
    assert.deepEqual([instrument.name, instrument.value('fretCount'), instrument.on('frets')], ['egfxset-fitted', 22, false]);
});


test('screen', async (context) => {
    // Four notes at the last two frets - one plucked at 2 N, one plucked so hard that nothing plays it without contact, one
    // with a burst of noise, and one whose pitch rises, as no pluck's does (at the last fret, there's no fret to strike)
    const {root, lines, log} = measureFolder(context);
    const spec = recordingSpec(
        {'fitting': ['Bridge'], 'heldOut': ['Neck']}, {'fitting': [1], 'heldOut': []}, {'fitting': [21], 'heldOut': [22]}
    );
    writeRecording(root, 'egfxset', spec, [
        ['Bridge/1-21.wav', 0, 21, 2, []], ['Neck/1-21.wav', 0, 21, 14, []], ['Bridge/1-22.wav', 0, 22, 1, [], -40]
    ]);
    const rising = silence(3.2).map((unused, ix) => {
        const time = ix / sampleRate, cycles = 329.628 * 2 ** (22 / 12) * (time + 0.0003 * Math.exp(-time / 0.3));
        return Math.exp(-3 * time) * [1, 2, 3, 4].reduce((sum, number) => sum + Math.sin(2 * Math.PI * number * cycles) / (4 * number), 0);
    });
    writePcm24(join(root, 'strat/dl/egfxset/Clean/Neck/1-22.wav'), addNoise(rising, -80), sampleRate);
    await screen.main([], {root, log});

    // The first note's force is found from its glide, and it's played without contact by a flatter release where the
    // strings are lower, or the neck's relief is larger - and by any release where they're highest
    const {ranges, notes: [clean, noisy, hard, soft]} = readJSON(join(root, 'strat/fit/egfxset-screen.json'));
    const {'angles': [, , high], 'reliefs': [flat, relief, bowed]} = ranges;
    near(clean.force, 2, 0.05);
    assert(clean.sign < 8);
    const angles = (note, bow) => note.angles[`${ranges.positions[1]}/${bow}`].map(([angle]) => angle);
    for (const bow of ranges.reliefs) {
        assert(angles(clean, bow).every((angle, ix, all) => ix === 0 || angle > all[ix - 1] || angle === high));
    }
    assert(angles(clean, relief).every((angle, ix) => angle <= angles(clean, flat)[ix] && angle >= angles(clean, bowed)[ix]));
    assert(angles(clean, relief)[2] < high);
    assert.equal(angles(clean, relief).at(-1), high);

    // The second's noise is a sign of contact, though any release plays it
    assert(noisy.sign > 8);
    assert.deepEqual(angles(noisy, relief), ranges.actions.map(() => high));

    // Nothing plays the third, and the last has no force - any release plays it
    assert(hard.sign < 8);
    assert(Object.values(hard.angles).flat().every(([angle]) => angle === null));
    assert(soft.glide < 0);
    assert.deepEqual(soft.angles[`${ranges.positions[1]}/${relief}`], ranges.actions.map(() => [high, null, null]));
    const report = [
        `2. No gesture and setup in range plays it without contact: 1 notes - Neck E4 fret 21 (glide ${hard.glide} c)`,
        '   fitting: 0 of 1 excluded',
        '   heldOut: 2 of 3 excluded',
        '   excluded in all: 2 of 4',
        '0.25 | 1 | 1 | 1 | 1 | 1',
        `  Neck E4 fret 21: glide ${hard.glide} c, ${hard.force} N - at relief 0.10, 0.25, 0.40 mm`
    ];
    assert.deepEqual(lines.filter((line) => report.includes(line)), report);

    // Again, from its cache, it's the same
    const [, ...first] = lines.splice(0);
    await screen.main([], {root, log});
    assert.deepEqual(lines.slice(1), first);
    assert.deepEqual(readJSON(join(root, 'strat/fit/egfxset-screen.json')).notes, [clean, noisy, hard, soft]);

    // Without the held-out pickup's notes, there's none that nothing plays
    lines.length = 0;
    spec.split.pickupSettings.heldOut = [];
    writeRecording(root, 'egfxset', spec, []);
    await screen.main([], {root, log});
    assert.deepEqual(readJSON(join(root, 'strat/fit/egfxset-screen.json')).notes, [clean, noisy]);
    assert(lines.includes('2. No gesture and setup in range plays it without contact: 0 notes'));
});


// A guitar that's simple enough to compute at once, in the fit's notes' form: the pluck's and the pickup's combs, the
// circuit's low pass, the ends' losses, and a glide that the pluck's force sets
function simpleNote({overrides, ix, fret, config, gesture}) {
    const first = overrides.openFrequency[ix] * 2 ** (fret / 12), length = 0.648 * 2 ** (-fret / 12);
    const pickups = {'bridge': 'pickupPosition', 'middle': 'pickupPositionMiddle', 'neck': 'pickupPositionNeck'};
    const places = config.toLowerCase().split('-').map((name) => overrides[pickups[name]][ix]);
    const cutoff = 1 / (2 * Math.PI * Math.sqrt(overrides.pickupL * (overrides.pickupC + overrides.cable + overrides.inputC)));
    const partials = [];
    for (let number = 1; number <= 20 && number * first < 8000; number++) {
        const frequency = number * first, comb = (at) => Math.abs(Math.sin(Math.PI * number * at / length)) + 0.01;
        const level = 20 * Math.log10(comb(gesture.pluckAt) * places.reduce((sum, at) => sum + comb(at), 0) / number) -
            10 * Math.log10(1 + (frequency / cutoff) ** 4) - 5e4 * gesture.releaseTime * (frequency / 8000) ** 2;
        const decay = -3 - 4 * overrides.saddleSeating - (fret > 0 ? 6 * overrides.stoppedEndAbsorption * frequency / 4000 : 0);
        const levels = [0.02, 0.1, 0.3, 1, 2].map((time) => level + decay * time);
        partials.push({'n': number, 'f': frequency, levels, 'decay1': decay, 'decay2': decay});
    }
    const ear = [0.01, 0.035, 0.15, 0.5, 1.1, 2].map((time) => BANDS.map(([low], ixBand) => {
        const high = BANDS[ixBand + 1]?.[0] ?? Infinity;
        const inBand = partials.filter((partial) => partial.f >= low && partial.f < high);
        return 10 * Math.log10(inBand.reduce((sum, {levels, decay1}) => sum + 10 ** ((levels[0] + decay1 * (time - 0.02)) / 10), 1e-9));
    }));
    const glide = gesture.force ** 2;
    // (the lowest string strikes the frets where it's plucked toward them - and at the 17th fret, with two pickups on, however
    // it's plucked)
    const strikes = config === 'Bridge-Middle' && fret === 17 ? 1e-6 : 1e-5 * (gesture.angle - 22);
    const margin = fret === 22 ? null : (ix === 5 ? strikes : -1e-4);
    return {'description': {'f1': first, 'glide': [glide, glide, glide / 2], 'B': 1e-4, partials, 'level': 0, ear}, margin};
}


// The fit's pool, of the simple guitar's notes - a recorded note is "recorded", given its file's config, string, and fret
function simplePool(recorded) {
    let count = 0;
    return () => ({
        'note': (job) => {
            count += 1;
            if (job.kind === 'recorded') {
                const [, config, string, fret] = job.path.match(/([\w-]+)\/(\d)-(\d+)\.wav$/);
                return {'B': 1e-4, 'sign': 1, ...recorded({...job, config}, Number(string), Number(fret))};
            }
            if (job.kind === 'library') {
                const gesture = {'force': 1, 'pluckAt': 0.1, 'releaseTime': 0.0001 * job.dynamic, 'angle': 0};
                return simpleNote({...job, 'overrides': simpleGuitar, 'config': 'Neck', gesture});
            }
            return simpleNote(job);
        },
        'count': () => count,
        'close': () => null
    });
}


// The default guitar's values that the simple guitar has - its strings' frequencies are rounded as the fit's are
const simpleGuitar = {
    ...Object.fromEntries([
        'pickupL', 'pickupC', 'inputC', 'cable', 'saddleSeating', 'stoppedEndAbsorption', 'pickupPosition', 'pickupPositionMiddle',
        'pickupPositionNeck'
    ].map((id) => [id, strat.value(id)])),
    'openFrequency': strat.value('openNote').map((note) => Number((440 * 2 ** ((note - 69) / 12)).toPrecision(8)))
};


// Write a recording's spec, and its screen - every note's force is 1.5 N, and it's played without contact by any setup, but as
// "screened" says, given its config, string, and fret
function writeScreen(root, name, spec, screened = () => ({})) {
    const {pickupSettings, strings, frets} = spec.split;
    const [configs, allStrings, allFrets] = [pickupSettings, strings, frets].map(({fitting, heldOut}) => [...fitting, ...heldOut]);
    mkdirSync(join(root, 'strat/fit'), {'recursive': true});
    writeFileSync(join(root, `strat/fit/${name}.json`), JSON.stringify(spec));
    writeFileSync(join(root, `strat/fit/${name}-screen.json`), JSON.stringify({
        'ranges': {'actions': [0.0014, 0.0016, 0.0018], 'positions': [0.09]},
        'notes': configs.flatMap((config) => allStrings.flatMap((string) => allFrets.map((fret) => {
            const {force = 1.5, angles = [25, 25, 25]} = screened(config, string, fret);
            return {config, string, fret, 'sign': 1, force, 'angles': {
                [`0.09/${strat.value('relief')}`]: angles.map((angle) => [angle, force, 2])
            }};
        })))
    }));
}


test('identifiedBy', () => {
    const search = {'best': 1, 'low': 1.5, 'high': 1.01};
    assert.equal(fit.identifiedBy(search, false), 'no - it stays');
    assert.equal(fit.identifiedBy({...search, 'high': 1.03}, true), 'yes');
    assert.equal(fit.identifiedBy(search, true), 'from one side');
    assert.equal(fit.identifiedBy({...search, 'low': 1.02}, true), 'no');
});


test('fit', async (context) => {
    // A recording of a guitar that's not the default: its strings are 3 cents sharp, its bridge pickup is 2 mm toward the
    // neck, its cable is longer, and its saddles take more - and each of its notes is plucked in its own way
    const {root, lines, log} = measureFolder(context);
    const spec = recordingSpec(
        {'fitting': ['Bridge', 'Middle', 'Neck'], 'heldOut': ['Bridge-Middle']}, {'fitting': [1, 3, 4, 6], 'heldOut': [2, 5]},
        {'fitting': [0, 12], 'heldOut': [2, 7, 17, 22]}
    );
    const guitar = {
        ...simpleGuitar,
        'openFrequency': simpleGuitar.openFrequency.map((frequency) => frequency * 2 ** (3 / 1200)),
        'pickupPosition': simpleGuitar.pickupPosition.map((at) => at + 0.002),
        'cable': 9e-10,
        'saddleSeating': 1.6
    };
    const gestureOf = (string, fret) => ({'force': 1 + string / 5, 'pluckAt': 0.08 + 0.001 * fret, 'releaseTime': 0.0003, 'angle': 25});

    // One note is plucked so softly that it has no glide - its force isn't known, nor its late decay. Two have the
    // sign of contact, and the notes of two pickups have no inharmonicity.
    const isSoft = (config, string, fret) => config === 'Middle' && string === 3 && fret === 12;
    const recorded = (job, string, fret) => {
        const soft = isSoft(job.config, string, fret), gesture = gestureOf(string, fret);
        const {description} = simpleNote({...job, 'overrides': guitar, 'gesture': soft ? {...gesture, 'force': 0.5} : gesture});
        return {
            'description': soft ? {...description, 'partials': description.partials.map((at) => ({...at, 'decay2': null}))} : description,
            ...(job.config === 'Neck' && (string === 1 && fret === 12 || string === 2 && fret === 0) ? {'sign': 20} : {}),
            ...(job.config === 'Bridge-Middle' ? {'B': null} : {})
        };
    };

    // A note of the lowest string is played without contact only where the strings are higher
    writeScreen(root, 'test', spec, (config, string, fret) => ({
        ...(isSoft(config, string, fret) ? {'force': null} : {}),
        ...(string === 6 && fret === 2 ? {'angles': [null, null, 25]} : {})
    }));
    await fit.main([join(root, 'strat/fit/test.json')], {root, log, 'notePool': simplePool(recorded)});

    const {values, notes, groups} = readJSON(join(root, 'strat/fit/test-fit.json'));
    values.tuning.forEach((cents) => near(cents, 3, 0.01));
    values.pickup.bridge.forEach((offset) => near(offset, 0.002, 0.0005));
    [...values.pickup.middle, ...values.pickup.neck].forEach((offset) => near(offset, 0, 0.0005));
    near(values.saddleSeating, 1.6, 0.1);
    assert.deepEqual([values.nutFit, values.action], [1, [0.0016, 0.0016, 0.0016, 0.0016, 0.0016, 0.0018]]);

    // Each note's gesture is its own - but for the two that the screen excludes, and the soft one's force - and none strikes a
    // fret, but the one that does however it's plucked
    assert.equal(notes.length, 142);
    for (const {config, string, fret, gesture, margin} of notes) {
        const own = gestureOf(string, fret);
        near(gesture.force / (isSoft(config, string, fret) ? 1 : own.force), 1, 0.02);
        assert(fret === 22 ? margin === null : margin <= 0 || (config === 'Bridge-Middle' && string === 6 && fret === 17));
        // (at the last fret, a position's comb is its mirror's, too)
        near(fret === 22 ? own.pluckAt : gesture.pluckAt, own.pluckAt, 0.002);
    }

    // The notes that it didn't fit are nearer the recording than the default guitar's
    const {'dFitted': own, dDefault} = groups['held out - all'];
    assert(own.spectrum.median < 1.5 && dDefault.spectrum.median > 5);
    assert(own.decay.median < 0.2 && dDefault.decay.median > 0.5);

    // What isn't measured isn't counted
    assert.equal(groups['the fitting set'].dFitted.decay.notes - groups['the fitting set'].dFitted.decayLate.notes, 1);
    assert.equal(groups['held out - the pickup setting only'].dFitted.inharmonicity, null);

    // The preset is the fitted guitar, and the report is what's printed
    const {name, fitted, overrides} = readJSON(join(root, 'strat/instruments/presets/test.json'));
    assert.deepEqual([name, fitted, overrides.saddleSeating], ['test-fitted', true, values.saddleSeating]);
    const report = readFileSync(join(root, 'strat/fit/test-report.md'), 'utf8');
    assert(report.startsWith('# Test guitar - the fitted preset\'s report\n'));
    assert(report.includes('\nNotes whose fitted pluck would strike a fret of the setup: 1 - Bridge-Middle E2 fret 17.\n'));
    assert(lines.join('\n').includes(report.trimEnd()));
    const [run] = readdirSync(join(root, 'strat/runs'));
    assert.equal(readFileSync(join(root, 'strat/runs', run, 'log.txt'), 'utf8'), `${lines.join('\n')}\n`);
});


test('fit, the default guitar', async (context) => {
    // The fit of the default guitar's own notes, each plucked as the default player plucks, is the default guitar
    const {root, log} = measureFolder(context);
    const spec = recordingSpec(
        {'fitting': ['Bridge', 'Middle', 'Neck'], 'heldOut': []}, {'fitting': [1, 2, 3, 4, 5, 6], 'heldOut': []},
        {'fitting': [0, 12], 'heldOut': [2, 7, 17, 22]}
    );
    const typical = {'force': 1.5, 'pluckAt': 0.09, 'releaseTime': 0.00035, 'angle': 25};
    writeScreen(root, 'egfxset', spec);
    await fit.main([], {root, log, 'notePool': simplePool((job) => simpleNote({...job, 'overrides': simpleGuitar, 'gesture': typical}))});
    const {fitted, notes, groups} = readJSON(join(root, 'strat/fit/egfxset-fit.json'));
    for (const {label, 'value': fittedValue, start, identified} of fitted) {
        assert.equal(fittedValue, start, label);
        assert.match(identified, /^(yes \(.*|no - it stays)$/, label);
    }
    // (at the last fret, the highest string has too few partials to place its pluck by)
    assert(notes.every(({string, fret, 'd': own}) => own.spectrum === 0 || (string === 1 && fret === 22)));
    assert.equal(groups['held out - the string only'].dFitted.pitch, null);
    const report = readFileSync(join(root, 'strat/fit/egfxset-report.md'), 'utf8');
    assert(report.includes('\nAt an edge of its range: none.\n'));
    assert(report.includes('\nNotes whose fitted pluck would strike a fret of the setup: 0.\n'));
});
