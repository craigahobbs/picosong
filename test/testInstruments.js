// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {evenGain, hitDynamic, hitSecondsMax, noteDynamic, noteSecondsMax, startPower} from '../lib/instruments/util.js';
import {instrumentGet, instrumentHitSeconds, instrumentNames, instrumentsLoad} from '../lib/instruments/index.js';
import {pluckedData, pluckedInstrument} from '../lib/instruments/plucked.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// The instruments are loaded - see testInstrumentsLoad.js
await instrumentsLoad();


// The instruments' names, by kind - the plucked instruments, the held, and the struck
const pluckedNames = [
    'piano', 'honkyTonkPiano', 'guitar', 'acousticGuitar', 'uprightBass', 'bass', 'slapBass', 'electricGuitar',
    'mutedGuitar', 'steelGuitar', 'banjo', 'mandolin', 'ukulele', 'harpsichord', 'harp', 'pizzicato', 'sitar'
];
const modeledNames = ['electricGuitarModel'];
const heldNames = [
    'accordion', 'bassoon', 'brass', 'cello', 'choir', 'clarinet', 'flute', 'frenchHorn', 'harmonica',
    'mutedTrumpet', 'oboe', 'panFlute', 'pipeOrgan', 'saxophone', 'strings', 'trombone', 'trumpet', 'tuba', 'violin', 'whistle'
];
const struckNames = [
    'marimba', 'xylophone', 'vibraphone', 'glockenspiel', 'bell', 'kalimba', 'timpani', 'musicBox', 'steelDrum', 'celesta',
    'glockenspielModel', 'celestaModel'
];


// The instruments, by kind and name
const instrumentsOf = (names) => Object.fromEntries(names.map((name) => [name, instrumentGet(name)]));
const pluckedInstruments = instrumentsOf(pluckedNames);
const heldInstruments = instrumentsOf(heldNames);
const struckInstruments = instrumentsOf(struckNames);


// Synthesize an instrument's note, and a drum's hit
const noteSamples = (name, ...args) => instrumentGet(name).samples(...args);
const hitSamples = (drumName, dynamic, sampleRate) => instrumentGet('drums').samples(drumName, dynamic, sampleRate);


// The instruments' data
const {'data': banjoData} = instrumentGet('banjo');
const {'data': bassData} = instrumentGet('bass');
const {'data': bassoonData} = instrumentGet('bassoon');
const {'data': celloData} = instrumentGet('cello');
const {'data': choirData} = instrumentGet('choir');
const {'data': clarinetData} = instrumentGet('clarinet');
const {'data': electricGuitarData} = instrumentGet('electricGuitar');
const {'data': fluteData} = instrumentGet('flute');
const {'data': frenchHornData} = instrumentGet('frenchHorn');
const {'data': guitarData} = instrumentGet('guitar');
const {'data': harmonicaData} = instrumentGet('harmonica');
const {'data': harpData} = instrumentGet('harp');
const {'data': harpsichordData} = instrumentGet('harpsichord');
const {'data': oboeData} = instrumentGet('oboe');
const {'data': pianoData} = instrumentGet('piano');
const {'data': pipeOrganData} = instrumentGet('pipeOrgan');
const {'data': pizzicatoData} = instrumentGet('pizzicato');
const {'data': saxophoneData} = instrumentGet('saxophone');
const {'data': sitarData} = instrumentGet('sitar');
const {'data': tromboneData} = instrumentGet('trombone');
const {'data': trumpetData} = instrumentGet('trumpet');
const {'data': tubaData} = instrumentGet('tuba');
const {'data': uprightBassData} = instrumentGet('uprightBass');
const {'data': violinData} = instrumentGet('violin');
const {'data': drumData} = instrumentGet('drums');


// The RMS of samples, in dB
function levelDB(samples, start = 0, length = samples.length - start) {
    let power = 0;
    for (let ix = start; ix < start + length; ix++) {
        power += samples[ix] * samples[ix];
    }
    return 10 * Math.log10(power / length);
}


// The level of samples' changes from one sample to the next, relative to their level (dB) - how bright they are
function brightnessDB(samples, length) {
    const changes = samples.slice(1, length).map((value, ix) => value - samples[ix]);
    return levelDB(changes) - levelDB(samples, 0, length);
}


// The level of a frequency in samples (dB - a single-bin DFT's)
function magnitudeDB(samples, frequency, start, length) {
    let [re, im] = [0, 0];
    for (let ix = start; ix < start + length; ix++) {
        const angle = 2 * Math.PI * frequency * ix / 44100;
        re += samples[ix] * Math.cos(angle);
        im += samples[ix] * Math.sin(angle);
    }
    return 20 * Math.log10(2 * Math.hypot(re, im) / length);
}


test('noteDynamic', () => {
    // A song's typical volume is mf, and each doubling of the volume is a dynamic louder - in quarter steps
    assert.equal(noteDynamic(0.4), 1);
    assert.equal(noteDynamic(0.8), 2);
    assert.equal(noteDynamic(1), 2);
    assert.equal(noteDynamic(0.2), 0.25);
    assert.equal(noteDynamic(0.5), 1.25);
    assert.equal(noteDynamic(0.3), 0.5);

    // The softest dynamic is above pp - a song's quietest notes are its mix, not pianissimo
    assert.equal(noteDynamic(0.05), 0.25);
    assert.equal(noteDynamic(0), 0.25);
});


test('instrumentNames', () => {
    // The instruments - the plucked, the held, and the struck, the modeled, the drum kit, and the computed (the electric
    // piano and the organ) - each is an instrument, however its notes are made
    assert.deepEqual(
        instrumentNames, [...pluckedNames, ...heldNames, ...struckNames, ...modeledNames, 'drums', 'electricPiano', 'organ'].sort()
    );
    assert.equal(instrumentHitSeconds, hitSecondsMax);
    assert.equal(noteSecondsMax, 8);
    for (const name of instrumentNames) {
        const instrument = instrumentGet(name);
        // (a string instrument has its voicing, too - the modeled guitar)
        const keys = ['settings', 'data', 'held', 'dynamic', 'samples', ...(modeledNames.includes(name) ? ['voicing'] : [])];
        assert.deepEqual(Object.keys(instrument), keys, name);
        assert.equal(instrument.held, heldNames.includes(name) || name === 'organ', name);

        // A note's volume chooses its dynamic - an organ's is always mf, and a struck note's is the nearest that it was
        // recorded at (it's that dynamic's hit)
        const dynamics = [0.3, 0.4, 1].map((volume) => instrument.dynamic(volume));
        if (name === 'organ') {
            assert.deepEqual(dynamics, [1, 1, 1], name);
        } else if (struckNames.includes(name)) {
            const recorded = new Set(instrument.data.map(([, recordedDynamic]) => recordedDynamic));
            assert.equal(dynamics.every((dynamic) => recorded.has(dynamic)), true, name);
        } else {
            assert.deepEqual(dynamics, [name === 'drums' ? 1 : 0.5, 1, 2], name);
        }
    }
    assert.deepEqual([0.3, 0.4, 1].map((volume) => instrumentGet('marimba').dynamic(volume)), [0, 1, 2]);
    assert.deepEqual([0.3, 0.4, 1].map((volume) => instrumentGet('kalimba').dynamic(volume)), [1, 1, 1]);
    const marimba = instrumentGet('marimba');
    assert.deepEqual(marimba.samples(60, 0.75, 44100, {'seconds': 0.1}), marimba.samples(60, 1, 44100, {'seconds': 0.1}));
    assert.equal(instrumentGet('drums').settings, null);
    assert.deepEqual(instrumentGet('piano').settings, {'detune': 0.4, 'detuneRange': 0.8, 'tilt': 0, 'decay': 1});
    assert.deepEqual(instrumentGet('marimba').settings, {'seed': 0});
    assert.deepEqual(instrumentGet('cello').settings.attacks, [0.12, 0.08, 0.05]);
});


test('pluckedInstrument, data', () => {
    // The piano's data has a note for each key, A0 to C8, the guitar's a note for each from D2 to C6, the double bass's
    // a note for each from C1 to C4, the electric bass's a note for each from B0 to C4, the electric guitar's a note
    // for each from D2 to E6, the banjo's a note for each from C3 to D6, the harpsichord's a note for each from F1 to
    // F6, the harp's a note for each from C1 to G7, the pizzicato strings' a note for each from C2 to C6, and the
    // sitar's one note (F3 - each of its notes is it, transposed)
    assert.equal(pianoData.notes.length, 88);
    assert.equal(guitarData.notes.length, 47);
    assert.equal(uprightBassData.notes.length, 37);
    assert.equal(bassData.notes.length, 38);
    assert.equal(electricGuitarData.notes.length, 51);
    assert.equal(banjoData.notes.length, 86 - 48 + 1);
    assert.equal(harpsichordData.notes.length, 89 - 29 + 1);
    assert.equal(harpData.notes.length, 103 - 24 + 1);
    assert.equal(pizzicatoData.notes.length, 84 - 36 + 1);
    assert.equal(sitarData.notes.length, 1);

    // Each note has its tuning, its inharmonicity, and its partials (a piano's octaves are stretched - the Steinway's highest
    // notes are half a semitone sharp)
    for (const {data} of Object.values(pluckedInstruments)) {
        for (const [cents, inharmonicity, mf, ff, pp] of data.notes) {
            assert.equal(Math.abs(cents) < 60, true);
            assert.equal(inharmonicity > 0 && inharmonicity < 0.1, true);
            assert.equal(mf.length % 5, 0);
            assert.equal(ff.length % 5, 0);
            assert.equal(pp.length % 2, 0);
            assert.equal(mf.length > 0 && ff.length > 0, true);
        }
        assert.equal(data.knocks.length, 3);
        assert.equal(data.low >= 21 && data.low + data.notes.length - 1 <= 108, true);
    }

    // A harpsichord's pluck is the same however its key is pressed - its pp and ff are its mf
    assert.equal(harpsichordData.knocks[0], harpsichordData.knocks[2]);
    for (const [, , mf, ff, pp] of harpsichordData.notes) {
        assert.deepEqual(ff, mf);
        assert.deepEqual(pp, mf.filter((value, ix) => ix % 5 < 2));
    }

    // The electric bass's notes below its lowest recorded note (C#1) are it - each as loud as its own pitch's is evened to
    // (a decibel's difference, at most)
    const [[, , below], [, , lowest]] = bassData.notes.slice(1);
    const shift = below[1] - lowest[1];
    assert.equal(Math.abs(shift) <= 1, true);
    assert.deepEqual(below, lowest.map((value, ix) => (ix % 5 === 1 ? value + shift : value)));
});


test('pluckedData', () => {
    // A model - its recorded notes at pp, mf, and ff, a few notes apart
    const knocks = [{'notes': [60, 64], 'levels': [-60], 'slopes': [0], 'fades': [-100]}];
    const model = {
        'low': 58,
        'high': 65,
        'floor': 30,
        'reference': -10,
        knocks,
        'shifts': [0, 0, 1, 0, 0, 0, -2, 0],
        'recorded': [
            [[60, 0.0001, [1, -30, -6, 0.5, -3]], [64, 0.0004, [1, -20.4, -8, 0.7, -4, 2, -40, -10, 0.2, -5]]],
            [[60, 0.0001, [1, -20, -6, 0.5, -3, 2, -26, -12, 0.25, -6, 9, -70, -20, 0.1, -9]], [64, 0.0004, [1, -10.4, -8, 0.7, -4]]],
            [[60, 0.0001, [1, -10, -6, 0.5, -3, 2, -16, -12, 0.25, -6]], [64, 0.0004, [1, -5, -8, 0.7, -4, 3, -9, -9, 0.3, -2]]]
        ]
    };
    const data = pluckedData(model);
    assert.deepEqual(Object.keys(data), ['low', 'reference', 'knocks', 'notes']);
    assert.equal(data.low, 58);
    assert.equal(data.reference, -10);
    assert.equal(data.knocks, knocks);
    assert.equal(data.notes.length, 8);

    // A recorded note is its measurements, rounded, moved by its shift - its partials within the floor of its strongest (its
    // ninth isn't). A partial that pp hasn't is 20 dB quieter than mf's.
    assert.deepEqual(
        data.notes[2],
        [0, 0.0001, [1, -19, -6, 0.5, -3, 2, -25, -12, 0.25, -6], [1, -9, -6, 0.5, -3, 2, -15, -12, 0.25, -6], [1, -29, 2, -45]]
    );

    // The notes beyond the recorded notes are the nearest's
    assert.deepEqual(
        data.notes[0],
        [0, 0.0001, [1, -20, -6, 0.5, -3, 2, -26, -12, 0.25, -6], [1, -10, -6, 0.5, -3, 2, -16, -12, 0.25, -6], [1, -30, 2, -46]]
    );
    assert.deepEqual(data.notes[0], data.notes[1]);
    assert.deepEqual(
        data.notes[7],
        [0, 0.0004, [1, -10, -8, 0.7, -4, 3, -29, -9, 0.3, -2], [1, -5, -8, 0.7, -4, 3, -9, -9, 0.3, -2], [1, -20]]
    );

    // A partial that mf hasn't is 20 dB quieter than ff's, and the pp partials are those that fade - mf's or ff's (the
    // second isn't)
    assert.deepEqual(
        data.notes[6],
        [0, 0.0004, [1, -12, -8, 0.7, -4, 3, -31, -9, 0.3, -2], [1, -7, -8, 0.7, -4, 3, -11, -9, 0.3, -2], [1, -22]]
    );

    // A note between two recorded notes is between them - its inharmonicity, too (as its logarithm). A partial that one
    // of the two hasn't is 15 dB quieter in it.
    const [, inharmonicity, mf, ff, pp] = data.notes.at(4);
    assert.equal(inharmonicity, 0.0002);
    assert.deepEqual(mf, [1, -15, -7, 0.6, -3.5, 2, -33, -12, 0.25, -6, 3, -36, -9, 0.3, -2]);
    assert.deepEqual(ff, [1, -7, -7, 0.6, -3.5, 2, -23, -12, 0.25, -6, 3, -16, -9, 0.3, -2]);
    assert.deepEqual(pp, [1, -25, 2, -47]);
    assert.equal(data.notes[3][1], 0.000141);
});


test('pluckedInstrument, samples', () => {
    // A note's samples - finite, and as loud at any dynamic
    const mf = noteSamples('piano', 60, 1, 44100);
    const pp = noteSamples('piano', 60, 0, 44100);
    const ff = noteSamples('piano', 60, 2, 44100);
    for (const samples of [mf, pp, ff]) {
        assert.equal(samples.every((value) => Number.isFinite(value)), true);
        assert.equal(Math.abs(levelDB(samples, 0, 44100) - levelDB(mf, 0, 44100)) < 3, true);
    }

    // It fades - its last sample is silent, and it's quieter after a second than at its start
    assert.equal(Math.abs(mf.at(-1)), 0);
    assert.equal(levelDB(mf, 44100, 4410) < levelDB(mf, 0, 4410) - 6, true);

    // A note is the same each time - its knock's noise is its own
    assert.deepEqual(noteSamples('piano', 60, 1, 44100), mf);

    // A low note rings longer than a high one
    const low = noteSamples('piano', 28, 1, 44100);
    const high = noteSamples('piano', 100, 1, 44100);
    assert.equal(low.length > high.length, true);
    assert.equal(low.length <= 8 * 44100, true);

    // Only the start of a note may be synthesized - it's the same as the whole note's, until its end fades
    const start = noteSamples('piano', 60, 1, 44100, {'seconds': 1});
    assert.equal(start.length, 44100);
    assert.deepEqual(start.slice(0, 22050), mf.slice(0, 22050));
    assert.equal(start.at(-1) === 0, true);
    assert.equal(noteSamples('piano', 100, 1, 44100, {'seconds': 30}).length, high.length);

    // A note's options are its seconds only - what an instrument sounds like is its settings'
    assert.deepEqual(
        noteSamples('piano', 60, 1, 44100, {'seconds': 0.5, 'detune': 14, 'tilt': 4, 'decay': 2}),
        noteSamples('piano', 60, 1, 44100, {'seconds': 0.5})
    );

    // A pizzicato note is short - a cello's low note rings for seconds, and a violin's high note is gone in a moment
    const cello = noteSamples('pizzicato', 40, 1, 44100);
    const violin = noteSamples('pizzicato', 84, 1, 44100);
    assert.equal(cello.length > 2 * 44100, true);
    assert.equal(violin.length <= 1.5 * 44100, true);
    assert.equal(levelDB(violin, 22050, 4410) < levelDB(violin, 0, 4410) - 40, true);
    assert.equal(violin.every((value) => Number.isFinite(value)), true);

    // A pizzicato note's knock is its instrument's - the cello's below G3, the viola's below G4, and the violin's from G4
    const {settings, data} = instrumentGet('pizzicato');
    assert.equal(data.knocks.every((knocks) => knocks.length === 3), true);
    for (const [ix, note] of [[0, 36], [0, 54], [1, 55], [1, 66], [2, 67], [2, 84]]) {
        const {samples} = pluckedInstrument(settings, {...data, 'knocks': data.knocks[ix]});
        assert.deepEqual(noteSamples('pizzicato', note, 2, 44100, {'seconds': 0.1}), samples(note, 2, 44100, {'seconds': 0.1}));
        const other = pluckedInstrument(settings, {...data, 'knocks': data.knocks[(ix + 1) % 3]});
        assert.notDeepEqual(noteSamples('pizzicato', note, 2, 44100, {'seconds': 0.1}), other.samples(note, 2, 44100, {'seconds': 0.1}));
    }
});


test('pluckedInstrument, knock', () => {
    // An instrument that's all knock but for a quiet tone - at each dynamic, its bands' levels, slopes, and fades
    const knockOf = (level) => ({
        'notes': [50, 70],
        'levels': Array.from({'length': 25}, (unused, ix) => ({'12': level, '20': level - 10}[ix] ?? -150)),
        'slopes': Array.from({'length': 25}, () => 0.5),
        'fades': Array.from({'length': 25}, (unused, ix) => ({'12': -30, '20': -100}[ix] ?? -300))
    });
    const data = {
        'low': 40,
        'reference': 0,
        'knocks': [knockOf(-40), knockOf(-20), knockOf(-20)],
        'notes': Array.from({'length': 41}, () => [0, 1e-4, [1, -60, -20, 0, -20], [1, -60, -20, 0, -20], [1, -60]])
    };
    const settings = {'detune': 0, 'detuneRange': 0, 'tilt': 0, 'decay': 1};
    const samplesOf = (noteNumber, dynamic, decay = 1) => (
        pluckedInstrument({...settings, decay}, data).samples(noteNumber, dynamic, 44100, {})
    );
    const middle = samplesOf(60, 1);

    // The 800 Hz band is at its level, its noise fades 30 dB per second, and it ends at the knock's longest time
    assert.equal(Math.abs(levelDB(middle, 441, 4410) - (-20 - 30 * 0.06)) < 2, true);
    assert.equal(Math.abs(levelDB(middle, 44100, 8820) - levelDB(middle, 4410, 8820) + 27) < 1.5, true);
    assert.equal(middle.length, 3 * 44100);
    assert.equal(levelDB(middle, 1.5 * 44100, 4410) < -80, true);

    // A higher note's knock is louder by its slope - and a note's beyond the measured notes is the nearest's
    assert.equal(Math.abs(levelDB(samplesOf(70, 1), 441, 8820) - levelDB(middle, 441, 8820) - 5) < 1.5, true);
    assert.equal(Math.abs(levelDB(samplesOf(80, 1), 441, 8820) - levelDB(samplesOf(70, 1), 441, 8820)) < 1.5, true);

    // A soft note is as loud as its mf note, though its knock is 20 dB quieter
    assert.equal(Math.abs(levelDB(samplesOf(60, 0), 441, 2205) - levelDB(middle, 441, 2205)) < 1.5, true);

    // A muted instrument's slow noise fades as much faster as its partials - but no faster than a pluck's own does
    for (const [decay, fade] of [[1, 30], [4, 120], [20, 200]]) {
        const decayed = samplesOf(60, 1, decay);
        assert.equal(Math.abs(levelDB(decayed, 441, 2205) - levelDB(decayed, 4410, 2205) - 0.09 * fade) < 2, true, `${decay}`);
    }

    // A sample rate's highest band is below its highest frequency - this one's leaves a band that isn't one of four
    const lowRate = pluckedInstrument(settings, data).samples(60, 1, 4000, {});
    assert.equal(lowRate.length, 3 * 4000);
    assert.equal(lowRate.every((value) => Number.isFinite(value)), true);
    assert.equal(Math.abs(levelDB(lowRate, 40, 400) - levelDB(middle, 441, 4410)) < 2, true);
});


test('pluckedInstrument, guitar', () => {
    // A guitar's note - finite, as loud at any dynamic, and fading
    const mf = noteSamples('guitar', 60, 1, 44100);
    const ff = noteSamples('guitar', 60, 2, 44100);
    for (const samples of [mf, ff]) {
        assert.equal(samples.every((value) => Number.isFinite(value)), true);
        assert.equal(Math.abs(levelDB(samples, 0, 44100) - levelDB(mf, 0, 44100)) < 3, true);
    }
    assert.equal(Math.abs(mf.at(-1)), 0);
    assert.equal(levelDB(mf, 44100, 4410) < levelDB(mf, 0, 4410) - 6, true);

    // A guitar's note has partials besides its fundamental at every dynamic - none is a pure tone, a beep
    for (const [, , mfPartials, ffPartials] of guitarData.notes) {
        for (const flat of [mfPartials, ffPartials]) {
            let othersPower = 0;
            for (let ix = 5; ix < flat.length; ix += 5) {
                othersPower += 10 ** (flat[ix + 1] / 10);
            }
            assert.equal(flat[0] === 1 && flat[1] - 10 * Math.log10(othersPower) < 25, true);
        }
    }

    // A guitar's high note fades sooner than a piano's
    assert.equal(noteSamples('guitar', 84, 1, 44100).length < noteSamples('piano', 84, 1, 44100).length, true);

    // A tilted note is brighter (the acoustic guitar's - a steel string's), and as loud
    const tilted = noteSamples('acousticGuitar', 60, 1, 44100);
    assert.equal(brightnessDB(tilted, 4410) > brightnessDB(mf, 4410) + 1, true);
    assert.equal(Math.abs(levelDB(tilted, 0, 44100) - levelDB(mf, 0, 44100)) < 3, true);

    // A note that decays faster (the ukulele's - a shorter string's) is as loud at its start, and fades sooner
    const shorter = noteSamples('ukulele', 60, 1, 44100);
    assert.equal(Math.abs(levelDB(shorter, 0, 441) - levelDB(mf, 0, 441)) < 2, true);
    assert.equal(levelDB(shorter, 44100, 4410) < levelDB(mf, 44100, 4410) - 10, true);
    assert.equal(shorter.length < 0.6 * mf.length, true);
});


test('pluckedInstrument, an instrument of another\'s strings', () => {
    // An instrument that's another's strings - played or built otherwise - is the other's data, with its own settings
    const variants = {
        'honkyTonkPiano': ['piano', {'detune': 14, 'detuneRange': 0}],
        'acousticGuitar': ['guitar', {'tilt': 4}],
        'mandolin': ['guitar', {'detune': 4, 'detuneRange': 0, 'tilt': 7, 'decay': 2.5}],
        'ukulele': ['guitar', {'tilt': 3, 'decay': 2}],
        'mutedGuitar': ['electricGuitar', {'tilt': -4, 'decay': 15}],
        'steelGuitar': ['electricGuitar', {'tilt': -3, 'decay': 0.5}],
        'slapBass': ['bass', {'tilt': 4, 'decay': 1.5}]
    };
    for (const [name, [sourceName, settings]] of Object.entries(variants)) {
        const instrument = instrumentGet(name);
        const source = instrumentGet(sourceName);
        assert.equal(instrument.data, source.data, name);
        assert.deepEqual(instrument.settings, {...source.settings, ...settings}, name);
        const note = instrument.samples(55, 1, 44100, {'seconds': 0.5});
        assert.notDeepEqual(note, source.samples(55, 1, 44100, {'seconds': 0.5}), name);
        assert.deepEqual(note, pluckedInstrument(instrument.settings, source.data).samples(55, 1, 44100, {'seconds': 0.5}), name);
    }

    // The electric bass's treble is rolled off - its recordings are of both pickups, with the tone knob open
    assert.equal(instrumentGet('bass').settings.tilt, -8);

    // The honky-tonk piano's strings beat - its note isn't the piano's, and it's as loud
    const piano = noteSamples('piano', 60, 1, 44100, {'seconds': 1});
    const honkyTonk = noteSamples('honkyTonkPiano', 60, 1, 44100, {'seconds': 1});
    assert.notDeepEqual(honkyTonk.slice(0, 4410), piano.slice(0, 4410));
    assert.equal(Math.abs(levelDB(honkyTonk, 0, 4410) - levelDB(piano, 0, 4410)) < 1, true);
});


test('pluckedInstrument, every note and dynamic', () => {
    // Every note, at every dynamic step, at a low sample rate (the partials and knock bands above it are left out)
    for (const [instrumentName, low, high] of [['piano', 21, 108], ['guitar', 38, 84], ['uprightBass', 24, 60]]) {
        for (let noteNumber = low; noteNumber <= high; noteNumber += 1) {
            for (const dynamic of [0.25, 0.5, 1.25, 1.75]) {
                const samples = noteSamples(instrumentName, noteNumber, dynamic, 8000);
                assert.equal(samples.length > 0, true);
                assert.equal(samples.every((value) => Number.isFinite(value)), true);
            }
        }

        // A note outside the instrument's is the nearest's, transposed
        const below = noteSamples(instrumentName, low - 9, 1, 8000);
        const above = noteSamples(instrumentName, high + 10, 1, 8000);
        assert.equal(below.length, noteSamples(instrumentName, low, 1, 8000).length);
        assert.equal(above.length > 0, true);
    }
});


test('heldInstrument, data', () => {
    // The bassoon's data has every note from Bb1 to D5, the cello's from C2 to A5, the choir's from E2 to C6, the
    // clarinet's from D3 to G6, the flute's from B3 to Db7, the French horn's from Bb1 to F5, the harmonica's from C3
    // to C7, the oboe's from Bb3 to Ab6, the pipe organ's from C2 to C7, the saxophone's from Db3 to Ab5, the
    // trombone's from E2 to C5, the trumpet's from E3 to Eb6, the tuba's from C1 to C4, the viola's from C3 to C6, and
    // the violin's from G3 to E7, at pp, mf, and ff - a note's three dynamics have the same harmonics
    assert.equal(heldInstruments.accordion.data, harmonicaData);
    assert.deepEqual([celloData.low, celloData.notes.length], [36, 81 - 36 + 1]);
    assert.deepEqual([choirData.low, choirData.notes.length], [40, 84 - 40 + 1]);
    assert.deepEqual([bassoonData.low, bassoonData.notes.length], [34, 74 - 34 + 1]);
    assert.deepEqual([clarinetData.low, clarinetData.notes.length], [50, 91 - 50 + 1]);
    assert.deepEqual([fluteData.low, fluteData.notes.length], [59, 97 - 59 + 1]);
    assert.deepEqual([frenchHornData.low, frenchHornData.notes.length], [34, 77 - 34 + 1]);
    assert.deepEqual([oboeData.low, oboeData.notes.length], [58, 92 - 58 + 1]);
    assert.deepEqual([harmonicaData.low, harmonicaData.notes.length], [48, 96 - 48 + 1]);
    assert.deepEqual([pipeOrganData.low, pipeOrganData.notes.length], [36, 96 - 36 + 1]);
    assert.deepEqual([saxophoneData.low, saxophoneData.notes.length], [49, 80 - 49 + 1]);
    assert.deepEqual([tromboneData.low, tromboneData.notes.length], [40, 72 - 40 + 1]);
    assert.deepEqual([trumpetData.low, trumpetData.notes.length], [52, 87 - 52 + 1]);
    assert.deepEqual([tubaData.low, tubaData.notes.length], [24, 60 - 24 + 1]);

    // The brass section's notes are its trombones' below Bb3, and its trumpets' from Bb3 to Eb6
    const {'data': brassData} = heldInstruments.brass;
    assert.deepEqual([brassData.low, brassData.notes.length], [40, 87 - 40 + 1]);
    assert.equal(brassData.notes[57 - 40], tromboneData.notes[57 - 40]);
    assert.equal(brassData.notes[58 - 40], trumpetData.notes[58 - 52]);
    assert.equal(brassData.notes[87 - 40], trumpetData.notes[87 - 52]);
    assert.deepEqual([violinData.low, violinData.notes.length], [55, 100 - 55 + 1]);

    // The string section's notes are its cellos' below G3, its violas' below G4, and its violins' from G4 to C7
    const {'data': stringsData} = heldInstruments.strings;
    assert.deepEqual([stringsData.low, stringsData.notes.length], [36, 96 - 36 + 1]);
    assert.equal(stringsData.notes[54 - 36], celloData.notes[54 - 36]);
    for (const violaNote of [55, 66]) {
        assert.equal(celloData.notes.includes(stringsData.notes[violaNote - 36]), false);
        assert.equal(violinData.notes.includes(stringsData.notes[violaNote - 36]), false);
    }
    assert.equal(stringsData.notes[67 - 36], violinData.notes[67 - 55]);
    assert.equal(stringsData.notes[96 - 36], violinData.notes[96 - 55]);
    const heldData = [
        bassoonData, celloData, choirData, clarinetData, fluteData, frenchHornData, harmonicaData, oboeData, pipeOrganData,
        saxophoneData, stringsData, tromboneData, trumpetData, tubaData, violinData
    ];

    // Every instrument's harmonics are of its note's frequency, but the pipe organ's - of half its note's, as its 16'
    // pipes sound an octave below its notes
    for (const [name, {'settings': {ratio}}] of Object.entries(heldInstruments)) {
        assert.equal(ratio, name === 'pipeOrgan' ? 0.5 : 1);
    }
    const heldNotes = heldData.flatMap(({notes}) => notes);
    for (const noteData of heldNotes) {
        assert.equal(noteData.length, 3);
        const [count] = noteData.map(([levels]) => levels.length);
        for (const [levels, attacks, fluctuations, bandFirst, noise, attackNoise] of noteData) {
            assert.deepEqual([levels.length, attacks.length, fluctuations.length], [count, count, count]);
            assert.equal(Number.isInteger(bandFirst), true);
            assert.equal(noise.length, attackNoise.length);
        }
    }
});


test('heldInstrument, samples', () => {
    // A held note is as long as it's asked to be (eight seconds, if it isn't), and the same each time
    const samples = noteSamples('cello', 57, 1, 44100, {'seconds': 1.5});
    assert.equal(samples.length, Math.ceil(1.5 * 44100));
    assert.deepEqual(noteSamples('cello', 57, 1, 44100, {'seconds': 1.5}), samples);
    assert.equal(noteSamples('cello', 57, 1, 8000).length, 8 * 8000);

    // It starts at silence, rises at its attack, is held at its level, and its end fades to silence
    assert.equal(samples.every((value) => Number.isFinite(value)), true);
    assert.equal(Math.abs(samples[0]) < 0.01, true);
    assert.equal(samples.at(-1) === 0, true);
    const held = levelDB(samples, 22050, 22050);
    assert.equal(levelDB(samples, 0, 441) < held - 6, true);
    assert.equal(Math.abs(levelDB(samples, 44100, 11025) - held) < 3, true);
    assert.equal(held > -24 && held < -6, true);

    // Its pitch is its note's - A3 (220 Hz) repeats every 200 samples, not half a period later
    const correlation = (lag) => {
        let sum = 0;
        for (let ix = 22050; ix < 33075; ix++) {
            sum += samples[ix] * samples[ix + lag];
        }
        return sum;
    };
    assert.equal(correlation(200) > 0, true);
    assert.equal(correlation(100) < correlation(200), true);

    // A louder dynamic is brighter, and every dynamic's note is about as loud (its volume is its envelope's)
    const pp = noteSamples('cello', 48, 0, 44100, {'seconds': 1});
    const ff = noteSamples('cello', 48, 2, 44100, {'seconds': 1});
    assert.equal(brightnessDB(ff, 44100) > brightnessDB(pp, 44100) + 3, true);
    assert.equal(Math.abs(levelDB(ff, 22050, 22050) - levelDB(pp, 22050, 22050)) < 6, true);

    // Every note is about as loud, at every dynamic, and between them - the recorded ones, too: a clarinet's E5 swelled as it was recorded,
    // softly, and a pipe organ's soft and loud registrations have different harmonics
    for (const [name, noteNumbers] of [['clarinet', [75, 76, 77]], ['pipeOrgan', [54, 60, 66]]]) {
        const levels = noteNumbers.flatMap((noteNumber) => [0, 0.5, 1, 1.5, 2].map((dynamic) => (
            levelDB(noteSamples(name, noteNumber, dynamic, 44100, {'seconds': 1}), 22050, 11025)
        )));
        assert.equal(Math.max(...levels) - Math.min(...levels) < 3, true, `${name} ${levels}`);
    }

    // A note outside the data is its nearest note's, transposed - a short note, and a low sample rate's
    for (const noteNumber of [30, 90]) {
        const outside = noteSamples('cello', noteNumber, 1.5, 8000, {'seconds': 0.5});
        assert.equal(outside.length, 4000);
        assert.equal(outside.every((value) => Number.isFinite(value)), true);
    }
    assert.equal(noteSamples('cello', 60, 1, 44100, {'seconds': 0.001}).length, 45);

    // A harmonica's vibrato pulses its level - a held note wavers more once its vibrato starts
    const harmonica = noteSamples('harmonica', 72, 1, 44100, {'seconds': 3});
    const blockLevels = (from, to) => {
        const levels = [];
        for (let start = Math.round(from * 44100); start < to * 44100; start += 2205) {
            levels.push(levelDB(harmonica, start, 2205));
        }
        return Math.max(...levels) - Math.min(...levels);
    };
    assert.equal(blockLevels(1.5, 2.9) > blockLevels(0.1, 0.3) + 0.5, true);

    // A pipe organ's note is its 8' pipes' (its even harmonics) and, in its loud registration from middle C, its 16'
    // pipes' (its odd) - C4's quiet note has almost nothing at C3, and its loud note has more
    const organPP = noteSamples('pipeOrgan', 60, 0, 44100, {'seconds': 1});
    const organFF = noteSamples('pipeOrgan', 60, 2, 44100, {'seconds': 1});
    const organC3 = (organ) => magnitudeDB(organ, 130.81, 22050, 22050) - magnitudeDB(organ, 261.63, 22050, 22050);
    assert.equal(organC3(organPP) < -40, true);
    assert.equal(organC3(organFF) > -40, true);
    assert.equal(organC3(organFF) < -10, true);

    // An accordion's note is three of the harmonica's reeds, musette-tuned - they beat, so its level swings
    const accordion = noteSamples('accordion', 69, 1, 44100, {'seconds': 2});
    const accordionLevels = [];
    for (let start = 22050; start < 88200; start += 2205) {
        accordionLevels.push(levelDB(accordion, start, 2205));
    }
    assert.equal(Math.max(...accordionLevels) - Math.min(...accordionLevels) > 2, true);
    assert.equal(Math.abs(levelDB(accordion, 22050, 66150) - levelDB(samples, 22050, 22050)) < 6, true);

    // A choir's note is its singers', each starting a little later - the same each time, and louder brighter
    const choir = noteSamples('choir', 57, 1, 44100, {'seconds': 1});
    assert.deepEqual(noteSamples('choir', 57, 1, 44100, {'seconds': 1}), choir);
    assert.equal(Math.abs(levelDB(choir, 22050, 22050) - levelDB(samples, 22050, 22050)) < 6, true);
    const choirPP = noteSamples('choir', 48, 0, 44100, {'seconds': 1});
    const choirFF = noteSamples('choir', 48, 2, 44100, {'seconds': 1});
    assert.equal(brightnessDB(choirFF, 44100) > brightnessDB(choirPP, 44100) + 2, true);
    assert.equal(noteSamples('choir', 57, 1, 44100, {'seconds': 0.01}).length, 441);

    // Every note of every held instrument, at every dynamic
    for (const [instrumentName, {data}] of Object.entries(heldInstruments)) {
        for (let noteNumber = data.low; noteNumber < data.low + data.notes.length; noteNumber++) {
            for (const dynamic of [0, 1, 2]) {
                const note = noteSamples(instrumentName, noteNumber, dynamic, 22050, {'seconds': 0.2});
                assert.equal(note.every((value) => Number.isFinite(value) && Math.abs(value) < 2), true, `${instrumentName} ${noteNumber}`);
            }
        }
    }
});


test('startPower', () => {
    // A sound's power is its amplitude's square, as it's heard - 1 kHz is heard as it is, and 100 Hz 19 dB softer
    const level = (...args) => 10 * Math.log10(startPower(...args));
    assert.ok(Math.abs(level(1000, [[1, 0]], 0.125)) < 0.01);
    assert.ok(Math.abs(level(100, [[1, 0]], 0.125) + 19.1) < 0.1);

    // Two sounds together are one of both their amplitudes, and one that fades by 60 dB is as loud as its power's mean
    assert.ok(Math.abs(level(1000, [[0.25, 0], [0.75, 0]], 0.125)) < 0.01);
    assert.ok(Math.abs(level(1000, [[1, -480]], 0.125) - 10 * Math.log10(1 / (6 * Math.LN10))) < 0.01);
});


test('evenGain', () => {
    // A note that's within a decibel of the notes around it is as it is, and one that isn't is a decibel from them
    const gainOf = (levels) => 20 * Math.log10(evenGain(60, (note) => 10 ** ((levels[note] ?? -20) / 10)));
    assert.ok(Math.abs(gainOf({'60': -20.9})) < 1e-9);
    assert.ok(Math.abs(gainOf({'60': -26}) - 5) < 1e-9);
    assert.ok(Math.abs(gainOf({'60': -12}) + 7) < 1e-9);

    // The notes around it are three on each side, and its loudness is compared with the middle of theirs - not with one that's uneven
    assert.ok(Math.abs(gainOf({'59': 0, '61': 0})) < 1e-9);
    assert.ok(Math.abs(gainOf({'57': -26, '58': -25, '59': -24, '60': -20, '61': -22, '62': -21, '63': 0}) + 2) < 1e-9);
});


test('hitDynamic', () => {
    // A drum hit's dynamic is soft, medium, or hard - a song's typical volume is medium
    assert.equal(hitDynamic(0.4), 1);
    assert.equal(hitDynamic(0.25), 0);
    assert.equal(hitDynamic(0), 0);
    assert.equal(hitDynamic(0.6), 2);
    assert.equal(hitDynamic(1), 2);
});


test('drumKit', () => {
    // The measured drums are the drum data's - each has three hits, each its tones and its noise bands
    const drumNames = Object.keys(drumData);
    assert.equal(drumNames.length, 25);
    assert.equal(instrumentHitSeconds, 2);
    for (const drumName of drumNames) {
        assert.equal(drumData[drumName].length, 3);
        const levels = [];
        for (const dynamic of [0, 1, 2]) {
            const [tones, bands] = drumData[drumName][dynamic];
            assert.equal(tones.length % 5, 0);
            assert.equal(bands.length % 6, 0);

            // A hit's samples - finite, starting near silence, at most two seconds, and fading to silence
            const samples = hitSamples(drumName, dynamic, 44100);
            assert.equal(samples.every((value) => Number.isFinite(value)), true, drumName);
            assert.equal(samples.length > 0 && samples.length <= 2 * 44100, true, drumName);
            assert.equal(Math.abs(samples[0]) < 0.15, true, drumName);
            assert.equal(samples.at(-1) === 0, true, drumName);
            levels.push(levelDB(samples, 0, Math.min(samples.length, 4410)));
        }

        // A drum's hits are about as loud as each other
        assert.equal(Math.max(...levels) - Math.min(...levels) < 12, true, drumName);
    }

    // A hit is the same each time - its noise is its own - and another dynamic's is another hit
    assert.deepEqual(hitSamples('snare', 1, 44100), hitSamples('snare', 1, 44100));
    assert.notDeepEqual(hitSamples('snare', 2, 44100).slice(0, 441), hitSamples('snare', 1, 44100).slice(0, 441));

    // A cymbal rings longer than a closed hi-hat, and a hit's components above the Nyquist frequency are left out
    assert.equal(hitSamples('crash', 1, 44100).length > hitSamples('hihat', 1, 44100).length, true);
    const low = hitSamples('hihat', 1, 8000);
    assert.equal(low.every((value) => Number.isFinite(value)), true);
});


test('struckInstrument', () => {
    // The struck instruments are the mallets' data's and the steel drum's (computed) - each recorded note is its note, its
    // dynamic, its tones, and its noise bands
    for (const [instrumentName, {data, settings}] of Object.entries(struckInstruments)) {
        assert.equal(settings.seed, struckNames.indexOf(instrumentName));
        for (const [noteNumber, dynamic, tones, bands] of data) {
            assert.equal(Number.isInteger(noteNumber), true);
            assert.equal([0, 1, 2].includes(dynamic), true);
            assert.notEqual(tones.length, 0);
            assert.equal(tones.length % 5, 0);
            assert.equal(bands.length % 6, 0);
        }

        // A note's samples - finite, sounding, and no longer than asked
        for (const dynamic of [0, 1, 2]) {
            const samples = noteSamples(instrumentName, 60, dynamic, 44100, {'seconds': 1});
            assert.equal(samples.length <= 44100, true);
            assert.equal(samples.every((sample) => Number.isFinite(sample)), true);
            assert.equal(samples.some((sample) => Math.abs(sample) > 1e-3), true);
        }
    }

    // A note is its nearest recorded note's, transposed - a soft vibraphone note is nearly a sine, at the note's frequency
    const samples = noteSamples('vibraphone', 69, 0, 44100, {'seconds': 1});
    let crossings = 0;
    for (let ix = 4410; ix < 4410 + 22050; ix++) {
        if (samples[ix - 1] < 0 && samples[ix] >= 0) {
            crossings += 1;
        }
    }
    assert.equal(Math.abs(crossings / 0.5 - 440) <= 4, true);

    // A dynamic that an instrument wasn't recorded at is its nearest's - the kalimba was recorded at one
    const short = {'seconds': 0.5};
    assert.deepEqual(noteSamples('kalimba', 60, 0, 44100, short), noteSamples('kalimba', 60, 1, 44100, short));
    assert.notDeepEqual(noteSamples('bell', 60, 0, 44100, short), noteSamples('bell', 60, 2, 44100, short));

    // A note rings until it fades, for eight seconds at the most
    assert.equal(noteSamples('xylophone', 90, 2, 44100).length <= 8 * 44100, true);
    assert.equal(noteSamples('bell', 60, 2, 44100).length, 8 * 44100);
});
