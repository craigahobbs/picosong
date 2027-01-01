// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The modeled electric guitar's fast fit (measure/strat/fit/closed.js, closedFit.js, twoVibrations.js): a known guitar's rendered
// notes are fitted, and the fitted guitar plays a note that it wasn't given as the known guitar does

import {COUNT, noteCost, partialsAt, pluckPlace, pluckedPlaces, startValues, targetOf, valuesOf} from '../../measure/strat/fit/closed.js';
import {addNoise, addTone, measureFolder, projectRoot, sampleRate, silence} from './util.js';
import {agreed, describeOwn, noteStretches} from '../../measure/strat/fit/inharmonicity.js';
import {bandOf, momentsOf, spectraOf} from '../../measure/ear.js';
import {beatLevel, beatsOf, coursesOf, frameOf} from '../../measure/strat/fit/beats.js';
import {cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {envelopeOf, glideOf, isPair, twoVibrations, withoutGlide} from '../../measure/strat/fit/twoVibrations.js';
import {leftOf, likelyLeft, withOwn} from '../../measure/strat/fit/own.js';
import {noteModes, renderNote} from '../../lib/instruments/stringModel.js';
import {pluckOf, readPreset} from '../../measure/strat/fit/preset.js';
import {recordingSpec, writePcm24, writeRecording} from './stratFitUtil.js';
import test, {after} from 'node:test';
import {aWeight} from '../../measure/dsp.js';
import {strict as assert} from 'node:assert';
import {editNote} from '../../measure/strat/fit/recording.js';
import {join} from 'node:path';
import process from 'node:process';
import {startOf} from '../../measure/strat/fit/start.js';
import {tmpdir} from 'node:os';
import {variedNote} from '../../measure/strat/fit/variation.js';
import {yardstick} from '../../measure/strat/yardstick.js';


const cache = mkdtempSync(join(tmpdir(), 'picosong-strat-'));
after(() => rmSync(cache, {'recursive': true}));
process.env.STRAT_CACHE = cache;
const {betweenStrings, 'main': fitMain} = await import('../../measure/strat/fit/closedFit.js');
const {'main': bodyMain} = await import('../../measure/strat/fit/body.js');
const {'main': measuredMain} = await import('../../measure/strat/fit/measuredGuitar.js');
const {'main': takesMain} = await import('../../measure/strat/takes.js');
const {'main': forceMain} = await import('../../measure/strat/fit/pluckForce.js');
const {'main': heldOutMain} = await import('../../measure/strat/fit/heldOut.js');
const {'main': vibrationsMain} = await import('../../measure/strat/fit/twoVibrations.js');
const {'main': waverMain, waverOf} = await import('../../measure/strat/fit/waver.js');

// The known guitar - the learned Gretsch
const gretsch = readPreset('gretsch'), {'instrument': known} = gretsch;
const played = (instrument, ix, fret, pluck) => (
    editNote(renderNote(instrument, ix, fret, null, {...pluck, 'seconds': 3.2, 'refuse': false}).samples)
);
const FILES = ['strat/instruments/strat.json', 'strat/materials.json', 'strat/fit/gretsch.json'];


test('noteCost', () => {
    // A note's cost is less at the place where it was plucked, and its gradient is what a small change of each value does
    const samples = played(known, 3, 5, {'force': 1.8, 'pluckAt': 0.1});
    const vibrating = 0.625 * 2 ** (-5 / 12), place = {
        vibrating, 'tension': 75, 'pickups': [0.046], 'internal': Array.from({'length': 40}, (unused, ix) => 0.1 * ix)
    };
    const target = targetOf({
        samples, place, 'description': describeOwn(samples, 55), 'dynamic': 1, 'force': 1.8, 'ix': 3,
        'body': [[[170, 210]], [[1000, 190], [1030, 190]]], 'knock': [[[2000, 700]]]
    });
    const values = startValues().map((value, ix) => value + 0.2 * Math.sin(ix)), gradient = new Float64Array(COUNT);
    const {cost, ...errors} = noteCost(target, values, 0.1, gradient);
    assert.deepEqual(Object.keys(errors), ['heard', 'attack', 'levels', 'decay', 'profile']);
    const step = 1e-4, slopes = Array.from({'length': COUNT}, (unused, ix) => {
        const [more, less] = [step, -step].map((change) => (
            noteCost(target, values.map((value, vx) => (vx === ix ? value + change : value)), 0.1).cost
        ));
        return (more - less) / (2 * step);
    });
    // (an error is eased through zero, so it's a little less than that where a band or a partial is within half a decibel)
    const sizeOf = (all) => all.reduce((sum, value) => sum + Math.abs(value), 0);
    assert.equal(sizeOf(slopes) > 10, true);
    assert.equal(sizeOf(slopes.map((slope, ix) => slope - gradient[ix])) < 0.06 * sizeOf(slopes), true);
    // (the body's two groups, and the knock's one - and how much louder it is at a harder pluck)
    const isRinging = slopes.map((slope, ix) => (ix < COUNT - 65 ? 0 : slope));
    assert.equal(isRinging.filter((slope) => slope !== 0).length, 4);
    assert.equal(noteCost(target, startValues(), pluckPlace(target, startValues())).cost <= cost, true);

    // Notes that were plucked together were plucked where their costs are least together - with one note, that's its own place, on its
    // string and on the others. And a string with notes enough has a place of its own
    const own = pluckPlace(target, startValues()), others = Array.from({'length': 40}, (unused, ox) => (
        {...target, 'ix': 5, 'vibrating': target.vibrating + 1e-6 * ox}
    ));
    const isOwn = (at) => Math.abs(at - own) < 1e-9;
    assert.equal(pluckedPlaces([target], startValues(), 6).every(isOwn), true);
    const odd = {...target, 'heard': target.heard.map((row) => row.toReversed())}, oddPlaces = pluckedPlaces([odd], startValues(), 6);
    assert.equal(isOwn(oddPlaces[5]), false);
    assert.equal(isOwn(pluckedPlaces([odd, ...others], startValues(), 6)[5]), true);

    // A resonance is as loud at each moment as the ear model hears it, played
    const ringing = silence(3.2).map((unused, tx) => (
        10 ** (-210 * tx / sampleRate / 20) * Math.sin(2 * Math.PI * 170 * tx / sampleRate)
    ));
    const heard = spectraOf(ringing, momentsOf(samples)), levelOf = (powers) => 10 * Math.log10(Math.max(...powers));
    for (const mx of [0, 1, 2]) {
        const expected = levelOf(target.rings[0].powers[mx].map(([, power]) => power));
        assert.equal(Math.abs(levelOf(heard[mx]) - expected) < 0.5, true, `${mx}: ${expected} dB, and played, ${levelOf(heard[mx])}`);
    }

    // A partial that's gone at once (the bridge takes all of it) has a rate that's as good as gone
    const gone = startValues();
    gone.fill(20, 110, 145);
    assert.equal(partialsAt(target, gone, 0.1).every(({rate}) => rate === 400), true);
    assert.equal(Number.isFinite(noteCost(target, gone, 0.1, gradient).cost), true);
    assert.equal(valuesOf(gone, 'tilt').length, 1);
});


test('closedFit', (context) => {
    // The known guitar's notes, at two frets of each string
    const folder = measureFolder(context, FILES), names = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'];
    mkdirSync(join(folder.root, 'strat/instruments/presets'));
    mkdirSync(join(folder.root, 'strat/takes/dl'), {'recursive': true});
    const nameOf = (note) => `${names[note % 12]}${Math.floor(note / 12)}`;
    for (const [ix, open] of known.value('openNote').entries()) {
        for (const [fret, dynamic] of [[1, 'mf'], [4, 'p'], [4, 'f']]) {
            const {samples} = renderNote(known, ix, fret, null, {...pluckOf(gretsch, ix, fret, dynamic), 'seconds': 3.4, 'refuse': false});
            const peak = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
            const path = join(folder.root, `strat/gretsch/dl/twang_${nameOf(open + fret)}_${dynamic}_rr1.wav`);
            writePcm24(path, samples.map((value) => 0.9 * value / peak), sampleRate);
        }
    }
    fitMain([], folder);
    assert.match(folder.lines[0], /^18 notes /);
    assert.equal(Number(folder.lines[1].match(/^heard: (\S+) /)[1]) < 2, true, folder.lines[1]);

    // The fitted guitar, played by the engine - at a fret that it wasn't given
    const fitted = readPreset('gretsch', join(folder.root, 'strat/instruments/presets/gretsch.json')), {instrument, preset} = fitted;
    assert.match(preset.label, /^LEARNED from a recording - /);
    assert.equal(instrument.on('response') && instrument.on('measuredLoss') && !instrument.on('neck'), true);
    for (const ix of [1, 4]) {
        const notes = [gretsch, fitted].map((guitar) => {
            const samples = played(guitar.instrument, ix, 2, pluckOf(guitar, ix, 2, 'mf'));
            return {samples, 'description': describeOwn(samples, known.value('openNote')[ix] + 2)};
        });
        const {heard, pitch} = yardstick(...notes);
        assert.equal(heard < 2.5 && pitch < 3, true, `${heard} dB, ${pitch} cents`);
    }

    // The two vibrations of its notes' partials are heard apart, and the fretted strings are as much longer as it says
    folder.lines.length = 0;
    vibrationsMain([], folder);
    assert.match(folder.lines[0], /^f notes start \d\.\d cents sharp$/);
    assert.match(folder.lines[3], /^\d+ partials whose two vibrations are heard apart$/);
    assert.match(folder.lines[6], /^\| 1 \| - \| \d/);
    const [diameters] = folder.lines.find((line) => line.startsWith('fretted, all strings')).match(/\d\.\d\d/);
    assert.equal(Math.abs(diameters - 0.9) < 0.15, true, diameters);

    // ... and they were plucked as hard as they start sharp
    folder.lines.length = 0;
    forceMain([], folder);
    const loud = folder.lines.find((line) => line.startsWith('| f |')).split(' | ');
    assert.equal(loud[1], '6');
    assert.equal(Math.abs(Number.parseFloat(loud[5]) - 1) < 0.15, true, loud[5]);

    // ... and their partials waver as unevenly as the known guitar's
    folder.lines.length = 0;
    waverMain([], folder);
    assert.equal(folder.lines.length, 6);
    const [real, modeled] = folder.lines[4].split(' | ').slice(1).map((all) => all.split(' / ').map(Number.parseFloat));
    assert.equal(real[2] > 5 * real[0] && Math.abs(Math.log(modeled[1] / real[1])) < 0.5, true, folder.lines[4]);
});


test('closedFit, a guitar with a body', async (context) => {
    // The known guitar is the learned archtop, by its microphone - some of its notes, at its four dynamics
    const guitar = readPreset('archtop'), {'instrument': archtop} = guitar;
    const {places} = JSON.parse(readFileSync(join(projectRoot, 'measure/strat/fit/archtop.json')));
    const folder = measureFolder(context, [...FILES.slice(0, 2), 'strat/fit/archtop.json']);
    const names = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'], open = archtop.value('openNote');
    mkdirSync(join(folder.root, 'strat/instruments/presets'));
    const write = (source, note, dynamic, take, scale = 1) => {
        const ix = places[note], fret = note - open[ix], pluck = pluckOf(guitar, ix, fret, dynamic);
        const options = {...pluck, 'force': scale * pluck.force, 'seconds': 3.4, 'refuse': false};
        const {samples} = renderNote(archtop, ix, fret, null, options);
        const peak = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
        const path = `strat/${source}/dl/${names[note % 12]}${Math.floor(note / 12) - 1}_${dynamic}_rr${take}_1.wav`;
        writePcm24(join(folder.root, path), samples.map((value) => 0.9 * value / peak), sampleRate);
    };
    for (const note of [45, 54, 63, 72, 75, 81, 84]) {
        for (const dynamic of Object.keys(guitar.preset.plucks)) { write('archtop', note, dynamic, 1); }
    }
    for (const [take, scale] of [[1, 1], [2, 1.03]]) { write('archtopTakes', 78, 'vl3', take, scale); }

    // Its body's loudest resonance is found, and how fast it fades
    bodyMain(['archtop'], folder);
    assert.match(folder.lines[0], /^8 notes, \d+ resonances: /);
    const found = JSON.parse(readFileSync(join(folder.root, 'strat/fit/archtopBody.json')));
    const [[, fade]] = found.map(([resonance]) => resonance).filter(([frequency]) => Math.abs(frequency - 168) <= 3);
    assert.equal(Math.abs(fade - 210) < 40, true, `${fade}`);
    assert.equal(found.at(-1).length > 10, true);

    // It's learned, and nearer than the same guitar as the library measures one is, on a note that neither has
    fitMain(['archtop'], folder);
    measuredMain(['archtop'], folder);
    await takesMain(['archtop'], folder);
    const {preset} = readPreset('archtop', join(folder.root, 'strat/instruments/presets/archtop.json'));
    assert.equal(preset.parts.body.constants.bodyResonances.value.length, found.flat().length);
    const {rows} = JSON.parse(readFileSync(join(folder.root, 'strat/archtopTakes/takes.json')));
    assert.equal(rows['the measured guitar'], undefined);
    const [given, learned, measured] = [
        'the learned guitar, given the note\'s other takes', 'the learned guitar', 'the measured guitar without these notes'
    ].map((row) => rows[row].heard[0]);
    assert.equal(given < learned && learned < measured, true, `${given} dB, ${learned} dB, ${measured} dB`);

    // What its laws leave of each recording is kept - and the goal's are said to be
    const {'recordings': left, beats} = JSON.parse(readFileSync(join(folder.root, 'strat/instruments/presets/archtopOwn.json')));
    assert.deepEqual([false, true].map((isGoal) => left.filter(({goal}) => goal === isGoal).length), [28, 2]);

    // (and so are its notes' beats, each from all of its takes)
    assert.deepEqual([false, true].map((isGoal) => beats.filter(({goal}) => goal === isGoal).length), [28, 1]);
});


test('startOf', () => {
    // Two partials' levels, 10 dB apart as they're heard - and what's between them, which is louder when there's a noise there
    const samples = addTone(addTone(silence(0.1), 441, -10), 1323, -20), description = {'f1': 441, 'partials': [{'f': 441}, {'f': 1323}]};
    const {levels, between} = startOf(samples, description), weightOf = (frequency) => 20 * Math.log10(aWeight(frequency));
    assert.equal(Math.abs(levels[0] - levels[1] - 10 - weightOf(441) + weightOf(1323)) < 0.5, true, String(levels));
    const noisy = startOf(addTone(samples, 3000, -30), description), most = (powers) => 10 * Math.log10(Math.max(...powers));
    assert.equal(most(noisy.between) > most(between) + 20, true);
    assert.equal(noisy.between.indexOf(Math.max(...noisy.between)), bandOf(3000));
    assert.equal(Math.abs(noisy.levels[0] - levels[0]) < 0.5 && Math.abs(noisy.loudest - levels[0]) < 3, true);
});


test('leftOf', () => {
    // A partial that's 6 dB louder than the other's, re the rest, and fades twice as fast - one that's at its noise by 0.3 s has no fade,
    // one that's at its noise by 1 s has its first moments', one that neither has loud is not heard, and one that only one has isn't either
    const partial = (number, level, rate, floor = -200) => ({
        'n': number, 'decay1': -rate, 'levels': [0.02, 0.1, 0.3, 1, 2].map((time) => Math.max(floor, level - rate * (time - 0.1)))
    });
    const noteOf = (partials, levels, between) => ({'description': {partials}, 'start': {levels, between, 'loudest': 0}});
    const others = [1, 2, 3, 4, 5, 6].map((number) => partial(number, number === 6 ? -50 : 0, 10));
    const modeled = {...noteOf(others, [0, 0, 0, 0, 0, -70], [1, 1, 1, 1e-9, 2]), 'rings': [1, 1, 0.5, 1e-9, 1e-9]};
    const partials = [
        partial(1, 20, 10), partial(2, 26, 20), partial(3, 20, 200, 18), partial(4, 20, 50, -10), partial(5, 20, 10), partial(6, -40, 10),
        partial(7, 20, 10)
    ];
    partials[2].decay1 = 0;
    partials[3].decay1 = -20;
    // (the recording is 20 dB louder than the modeled note. Its starts are as they're recorded, and so is what's between its partials: as
    // loud, 10 dB louder, its background's, not heard, and louder than the string's own where nothing rings)
    const recorded = {
        ...noteOf(partials, [20, 23, 20, 60, 20, -60, 20], [100, 1000, 100, 1e-7, 400]), 'background': [0, 0, 200, 0, 0]
    };
    const {levels, fades, starts, rings} = leftOf(recorded, modeled);
    assert.deepEqual(levels, [0, 6, 0, 0, 0]);
    assert.deepEqual(fades, [0, 0.69, null, 1.5, 0]);
    assert.deepEqual(starts, [0, 3, 0, 20, 0]);
    assert.deepEqual(rings, [0, 10, -20, null, 20]);
});


test('likelyLeft', () => {
    // A note has most of what its recording has, more of what two have, some of another dynamic's, and a little of the next fret's -
    // and nothing of another string's, or of a fret that's far from it
    const dynamics = ['p', 'mf', 'f'], place = {'ix': 2, 'fret': 5, 'dynamic': 'mf'};
    const leftBy = (...places) => {
        const recordings = places.map((other) => ({...place, ...other, 'levels': [null, 10], 'fades': [1], 'starts': [10], 'rings': [10]}));
        return Object.values(likelyLeft(recordings, dynamics, place)).map((values) => values.map((value) => +value.toFixed(2)));
    };
    assert.deepEqual(leftBy({}), [[0, 7.7], [0.66], [7.7], [8.2]]);
    assert.deepEqual(leftBy({}, {}), [[0, 8.7], [0.8], [8.7], [9.01]]);
    assert.deepEqual(leftBy({'dynamic': 'f'}), [[0, 4.62], [0.46], [3.46], [4.92]]);
    assert.deepEqual(leftBy({'fret': 6}), [[0, 2.31], [0.13], [1.92], [4.76]]);
    assert.deepEqual(leftBy({'fret': 3}, {'fret': 7}), [[0, 2.31], [0.13], [1.54], [6.8]]);
    assert.deepEqual(leftBy({'ix': 3}, {'fret': 9}), [[], [], [], []]);
    assert.deepEqual(leftBy(), [[], [], [], []]);
});


test('beatsOf', () => {
    // Two takes of a note's three partials. The first's two vibrations are 1.2 Hz apart, the second's second is the stronger one, and the
    // third doesn't beat - and a fourth is too weak to say
    const partials = [[220, 1.2, 0.6, 0.5, 1], [440, 0.8, 0.5, 2, -2], [660, 0.5, 0, 0, 0]], faint = 900, sigma = 1.5;
    const noteOf = (turn) => {
        const samples = addNoise(silence(3.2), -90);
        for (let ix = 0; ix < samples.length; ix++) {
            const time = ix / sampleRate;
            for (const [frequency, split, faster, size, phase] of partials) {
                const wave = 2 * Math.PI * frequency * time, other = wave - 2 * Math.PI * split * time + phase + turn;
                samples[ix] += 0.05 * Math.exp(-sigma * time) * (Math.cos(wave) + size * Math.exp(-faster * time) * Math.cos(other));
            }
        }
        return addTone(samples, faint, -90);
    };
    const description = {'f1': 220, 'partials': [...partials.map(([frequency]) => frequency), faint].map((frequency, ix) => (
        {'n': ix + 1, 'f': frequency, 'levels': [0, frequency === faint ? -60 : 0]}
    ))};
    const takes = [-0.1, 0.1].map((turn) => coursesOf(noteOf(turn), description)), found = beatsOf(takes);
    const near = (actual, expected, most) => assert.equal(Math.abs(actual - expected) < most, true, `${actual} isn't ${expected}`);
    assert.deepEqual(found.map(([number]) => number), [1, 2, 3]);
    const [[, split, faster, re, im, fade], [, otherSplit, slower, otherRe, otherIm, otherFade], [, , , none, nothing]] = found;
    near(split, 1.2, 0.1);
    near(faster, 0.6, 0.3);
    near(Math.hypot(re, im), 0.5, 0.15);
    near(fade, sigma, 0.2);

    // (the stronger vibration is said to be the first - so its fade is the faster one, and the other's is half as strong)
    near(otherSplit, 0.8, 0.1);
    near(slower, -0.5, 0.3);
    near(Math.hypot(otherRe, otherIm), 0.5, 0.15);
    near(otherFade, sigma + 0.5, 0.3);
    assert.equal(Math.hypot(none, nothing) < 0.1, true);

    // A note that's too low has no early levels, and one partial that only one take has is that take's
    const [first] = takes, alone = [first[0]];
    assert.equal(beatsOf([first, alone]).length, 3);
    const low = coursesOf(addTone(silence(3.2), 30, -20, -10), {'f1': 30, 'partials': [{'n': 1, 'f': 30, 'levels': [0, 0]}]});
    assert.equal(low[0].times[0], 0.06);

    // A beat's level, through a description's frame: none is its vibration's fade, and two that start in step are louder
    near(beatLevel([0, 0, 0, 0], 2, 0.1, frameOf(220)), beatLevel([0, 0, 0, 0], 2, 0.2, frameOf(220)) + 0.2 * 20 / Math.LN10, 1e-6);
    near(beatLevel([0.1, 0, 1, 0], 0, 0.05, frameOf(220)), 20 * Math.log10(2), 0.05);
});


test('withOwn', () => {
    // Its second partial is louder than the laws have it, its third fades faster, and its fourth starts louder than it goes on - and the
    // others are as they were
    const recording = {
        'ix': 2, 'fret': 5, 'dynamic': 'mf', 'levels': [0, 10, 0], 'fades': [0, 0, 1], 'starts': [0, 10, 0, 10], 'rings': []
    };
    const guitar = {...gretsch, 'own': [recording], 'beats': []}, pluck = pluckOf(gretsch, 2, 5, 'mf');
    const own = withOwn(guitar, 2, 5, 'mf'), plain = withOwn({...guitar, 'own': [{...recording, 'fret': 20}]}, 2, 5, 'mf');
    const notes = [plain, own].map((instrument) => {
        const samples = played(instrument, 2, 5, pluck), description = describeOwn(samples, 60);
        return {'partials': description.partials.slice(0, 5), 'starts': startOf(samples, description).levels};
    });
    const [laws, its] = notes, changes = laws.partials.map(({levels, decay1}, ix) => (
        [its.partials[ix].levels[1] - levels[1], its.partials[ix].decay1 / decay1, its.starts[ix] - laws.starts[ix]]
    ));
    const near = (actual, expected, most) => assert.equal(Math.abs(actual - expected) < most, true, `${actual} isn't ${expected}`);
    const [[common, , commonStart]] = changes;
    [0, 7.7, 0, 0, 0].forEach((expected, ix) => near(changes[ix][0] - common, expected, 0.5));
    [1, 1, Math.exp(0.66), 1, 1].forEach((expected, ix) => near(changes[ix][1], expected, 0.15));
    [0, 7.7, 0, 7.7, 0].forEach((expected, ix) => near(changes[ix][2] - commonStart, expected, 1));

    // Its knock is as loud as the note's, in each of the ear's bands
    const loud = withOwn({...gretsch, 'own': [{...recording, 'rings': Array.from({'length': 36}, () => 10)}]}, 2, 5, 'mf');
    known.value('knockResonances').forEach(([frequency, , level], ix) => {
        const [same, , louder] = loud.value('knockResonances')[ix];
        assert.equal(same, frequency);
        near(louder - level, 8.2, 1e-6);
    });

    // Its second partial beats as its recordings' does - and is as loud at the level's own time, and starts as loud
    const beats = [{'ix': 2, 'fret': 5, 'dynamic': 'mf', 'beats': [[2, 1, 0.5, 0.5, 0, 1]]}];
    const beating = withOwn({...guitar, beats}, 2, 5, 'mf');
    const [[, still], [, swung]] = [own, beating].map((instrument) => {
        const samples = played(instrument, 2, 5, pluck), description = describeOwn(samples, 60);
        return coursesOf(samples, description);
    });
    const levelAt = ({times, levels}, time) => levels[times.findIndex((at) => at >= time)];
    near(levelAt(swung, 0.1), levelAt(still, 0.1), 0.6);
    assert.equal(levelAt(swung, 1) - levelAt(swung, 0.5) > levelAt(still, 1) - levelAt(still, 0.5) + 3, true);

    // A guitar that has no recordings' notes of their own plays as its laws say
    assert.equal(withOwn({...guitar, 'own': []}, 2, 5, 'mf'), known);
});


test('variedNote', () => {
    // A seed's pluck is the same each time, and another's isn't - and with no spread, it's the dynamic's own
    const options = {'seconds': 0.1, 'refuse': false};
    const still = {'force': 0, 'pluckAt': 0, 'angle': 0, 'cents': 0, 'bright': 0, 'beat': 0, 'beatTurn': 0};
    const pluck = (seed, spread, guitar = gretsch) => (
        variedNote({...guitar, 'preset': {...gretsch.preset, spread}}, 2, 5, 'mf', seed, options).samples
    );
    const {spread} = gretsch.preset;
    assert.deepEqual(pluck(1, spread), pluck(1, spread));
    assert.notDeepEqual(pluck(1, spread), pluck(2, spread));
    const unbeaten = {...gretsch, 'beats': []}, own = withOwn(unbeaten, 2, 5, 'mf');
    assert.deepEqual(pluck(1, still, unbeaten), renderNote(own, 2, 5, null, {...pluckOf(gretsch, 2, 5, 'mf'), ...options}).samples);

    // A partial that no recording has the beat of beats as the guitar's others near it do - the same each time, as far as the pluck's do
    const unheard = {...gretsch, 'beats': gretsch.beats.filter(({ix}) => ix !== 2)};
    assert.notDeepEqual(pluck(1, still, unheard), pluck(1, still, unbeaten));
    assert.deepEqual(pluck(1, still, unheard), pluck(2, still, unheard));
    assert.notDeepEqual(pluck(1, {...still, 'beatTurn': 30}, unheard), pluck(2, {...still, 'beatTurn': 30}, unheard));

    // One that a recording has the beat of beats as it does, as strong and as far around as the pluck's do. (Each of its partials has one
    // here, so with no spread, it's the note's own)
    const {modes} = noteModes(known, 2, 5), each = modes.filter(({direction}) => direction === 'z').map(({'n': number}) => number);
    const heard = {...gretsch, 'beats': [
        ...unheard.beats, {'ix': 2, 'fret': 5, 'dynamic': 'mf', 'beats': each.map((number) => [number, 1, 0.2, 0.3, 0.4, 2])}
    ]};
    const its = renderNote(withOwn(heard, 2, 5, 'mf'), 2, 5, null, {...pluckOf(gretsch, 2, 5, 'mf'), ...options}).samples;
    assert.deepEqual(pluck(1, still, heard), its);
    assert.notDeepEqual(pluck(1, {...still, 'beat': 3}, heard), its);

    // Each has a brightness of its own
    assert.notDeepEqual(pluck(1, {...still, 'bright': 2}), pluck(2, {...still, 'bright': 2}));

    // However far it's spread, a string isn't plucked beyond its saddle
    for (const seed of [1, 2, 3, 4]) {
        assert.equal(pluck(seed, {...still, 'pluckAt': 10}).every(Number.isFinite), true);
    }
});


test('closedFit, a recording with a split', (context) => {
    // Two strings' notes, at two pickups - the other strings are between them
    const folder = measureFolder(context, FILES.slice(0, 2));
    mkdirSync(join(folder.root, 'strat/instruments/presets'));
    const spec = recordingSpec(
        {'fitting': ['Bridge', 'Middle'], 'heldOut': []}, {'fitting': [1, 6], 'heldOut': [2, 3, 4, 5]}, {'fitting': [3, 7], 'heldOut': [5]}
    );
    writeRecording(folder.root, 'egfxset', spec, ['Bridge', 'Middle'].flatMap((config) => (
        [[0, 3], [0, 7], [5, 3], [5, 7]].map(([ix, fret]) => [`${config}/${ix + 1}-${fret}.wav`, ix, fret, 1.8, []])
    )));
    cpSync(join(projectRoot, 'measure/strat/fit/stratocaster.json'), join(folder.root, 'strat/fit/stratocaster.json'));
    fitMain(['stratocaster'], folder);
    assert.match(folder.lines[0], /^8 notes /);
    const path = join(folder.root, 'strat/instruments/presets/stratocaster.json');
    const {'overrides': {openFrequency}, parts} = JSON.parse(readFileSync(path));
    openFrequency.forEach((frequency, ix) => {
        assert.equal(Math.abs(1200 * Math.log2(frequency / known.value('openFrequency')[ix])) < 20, true);
    });
    assert.deepEqual(parts.response.constants.responseComb.value.length, 1);
});


test('betweenStrings', () => {
    assert.deepEqual(betweenStrings([null, 1, null, 3, 0, null]), [1, 1, 2, 3, 0, 0]);
});


test('heldOut', async (context) => {
    // Six notes are held out, and every fourth is judged - the first, beside two fitting notes, and the fifth, whose string has none
    const folder = measureFolder(context, FILES.slice(0, 1));
    const spec = recordingSpec(
        {'fitting': ['Bridge'], 'heldOut': []}, {'fitting': [1], 'heldOut': [2]}, {'fitting': [18, 19], 'heldOut': [20, 21]}
    );
    writeRecording(folder.root, 'egfxset', spec, [[0, 18], [0, 19], [0, 20], [1, 20]].map(([ix, fret]) => (
        [`Bridge/${ix + 1}-${fret}.wav`, ix, fret, 1.8, []]
    )));
    await heldOutMain([], folder);
    const {notes, rows} = JSON.parse(readFileSync(join(folder.root, 'strat/fit/heldOut.json')));
    assert.equal(notes, 2);

    // The recording is the modeled guitar's, so that's the nearest
    const others = ['the next real note', 'the measured guitar', 'the learned guitar', 'the preset of the first fit'];
    assert.equal(others.every((name) => rows[name].heard[0] > rows['the modeled guitar'].heard[0]), true);
    assert.equal(folder.lines.length, 8);
});


test('describeOwn', () => {
    // A sound with too few partials to measure an inharmonicity is described all the same
    const {f1, partials} = describeOwn(addTone(addTone(silence(3), 441, -6, -5), 882, -12, -8), 69);
    assert.equal(Math.abs(f1 - 441) < 0.1, true);
    assert.equal(Math.abs(partials[0].levels[1] - partials[1].levels[1] - 6) < 1, true);
});


test('noteStretches', (context) => {
    // Most of the values agree, and the others are misses
    assert.equal(agreed([0.55, 0.9, 0.54, 1e-3, 0.56, 1.1]), 0.55);
    assert.equal(agreed([]), null);

    // A string's notes have one stretch, twice as much six frets up - and a string whose notes have too few partials has none
    const folder = measureFolder(context), at = (file) => ({'path': join(folder.root, file), 'cache': join(folder.root, 'cache')});
    const stiff = (note, stretch) => Array.from({'length': 12}, (unused, ix) => ix + 1).reduce((samples, number) => (
        addTone(samples, 440 * 2 ** ((note - 69) / 12) * number * Math.sqrt((1 + stretch * number ** 2) / (1 + stretch)), -24 - number)
    ), silence(3));
    const notes = [['open', 50, 0, 0, stiff(50, 1e-4)], ['sixth', 56, 0, 6, stiff(56, 2e-4)], ['missed', 53, 0, 3, stiff(53, 9e-4)],
        ['tone', 69, 1, 0, addTone(silence(3), 440, -6)]].map(([file, note, ix, fret, samples]) => {
        writePcm24(at(file).path, samples, sampleRate);
        return {...at(file), note, ix, fret};
    });
    const stretches = noteStretches(notes);
    [1, 2, Math.SQRT2].forEach((share, ix) => assert.equal(Math.abs(stretches[ix] / share / 1e-4 - 1) < 0.05, true, String(stretches)));
    assert.equal(stretches[3], null);
});


test('waverOf', () => {
    assert.equal(waverOf([0, -1, -2, -3]) < 1e-9, true);
    assert.equal(Math.abs(waverOf(Array.from({'length': 200}, (unused, ix) => -ix + Math.sin(ix))) - Math.SQRT1_2) < 0.02, true);
});


test('twoVibrations', () => {
    // Two vibrations 0.6 Hz apart, the weaker fading more slowly
    const samples = addTone(addTone(silence(2), 440, -10, -12), 440.6, -16, -5);
    const pair = twoVibrations(envelopeOf(samples, 440)), [one, other] = pair.vibrations;
    const near = (actual, expected, most) => assert.equal(Math.abs(actual - expected) < most, true, `${actual} isn't ${expected}`);
    near(one.frequency, 0, 0.01);
    near(other.frequency, 0.6, 0.01);
    near(one.fade, 12, 0.1);
    near(other.fade, 5, 0.1);
    // (at the first window's middle, 0.06 s, by when the first has faded 0.42 dB more)
    near(one.level - other.level, 6 - 0.42, 0.02);
    assert.equal(isPair(pair), true);

    // One vibration isn't a pair
    assert.equal(isPair(twoVibrations(envelopeOf(addTone(silence(2), 440, -10, -12), 440))), false);
});


test('glideOf', () => {
    // A note that starts 6 cents sharp, and settles at 4 / s - its partials share it, and are steady without it
    const cents = (time) => 6 * Math.exp(-4 * time), frequencies = [440, 880, 1320], samples = silence(2);
    for (const frequency of frequencies) {
        for (let ix = 0, phase = 0; ix < samples.length; ix++) {
            const time = ix / sampleRate;
            samples[ix] += 0.1 * 10 ** (-10 * time / 20) * Math.sin(phase);
            phase += 2 * Math.PI * frequency * 2 ** (cents(time) / 1200) / sampleRate;
        }
    }
    const envelopes = frequencies.map((frequency) => envelopeOf(samples, frequency)), glide = glideOf(envelopes, frequencies);
    assert.equal(Math.abs(glide.depth - cents(0.06)) < 0.3, true, `${glide.depth}`);
    assert.equal(Math.abs(glide.rate - 4) < 0.5, true, `${glide.rate}`);
    const alone = (envelope) => twoVibrations(envelope).leftByOne;
    assert.equal(alone(envelopes[2]) > 0.2, true);
    assert.equal(alone(withoutGlide(envelopes[2], frequencies[2], glide)) < 0.05, true);
});
