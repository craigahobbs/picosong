// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {
    measuredDrums, measuredDynamic, measuredHeldInstruments, measuredHitDynamic, measuredHitSamples, measuredHitSeconds,
    measuredInstruments, measuredLoad, measuredNames, measuredSamples, measuredStruckInstruments
} from '../../lib/measured.js';
import {strict as assert} from 'node:assert';
import {banjoData} from '../../lib/banjoData.js';
import {bassData} from '../../lib/bassData.js';
import {bassoonData} from '../../lib/bassoonData.js';
import {bellData} from '../../lib/bellData.js';
import {celloData} from '../../lib/celloData.js';
import {choirData} from '../../lib/choirData.js';
import {clarinetData} from '../../lib/clarinetData.js';
import {drumData} from '../../lib/drumData.js';
import {electricBassData} from '../../lib/electricBassData.js';
import {electricGuitarData} from '../../lib/electricGuitarData.js';
import {fluteData} from '../../lib/fluteData.js';
import {frenchHornData} from '../../lib/frenchHornData.js';
import {glockenspielData} from '../../lib/glockenspielData.js';
import {guitarData} from '../../lib/guitarData.js';
import {harmonicaData} from '../../lib/harmonicaData.js';
import {harpData} from '../../lib/harpData.js';
import {harpsichordData} from '../../lib/harpsichordData.js';
import {kalimbaData} from '../../lib/kalimbaData.js';
import {marimbaData} from '../../lib/marimbaData.js';
import {musicBoxData} from '../../lib/musicBoxData.js';
import {mutedTrumpetData} from '../../lib/mutedTrumpetData.js';
import {oboeData} from '../../lib/oboeData.js';
import {pianoData} from '../../lib/pianoData.js';
import {pipeOrganData} from '../../lib/pipeOrganData.js';
import {pizzicatoData} from '../../lib/pizzicatoData.js';
import {saxophoneData} from '../../lib/saxophoneData.js';
import {sitarData} from '../../lib/sitarData.js';
import {steelDrumData} from '../../lib/steelDrumData.js';
import test from 'node:test';
import {timpaniData} from '../../lib/timpaniData.js';
import {tromboneData} from '../../lib/tromboneData.js';
import {trumpetData} from '../../lib/trumpetData.js';
import {tubaData} from '../../lib/tubaData.js';
import {vibraphoneData} from '../../lib/vibraphoneData.js';
import {violaData} from '../../lib/violaData.js';
import {violinData} from '../../lib/violinData.js';
import {whistleData} from '../../lib/whistleData.js';
import {xylophoneData} from '../../lib/xylophoneData.js';


// The instruments' data is loaded - see testMeasuredLoad.js
await measuredLoad();


// The mallets' data, by name
const malletData = {
    'marimba': marimbaData, 'xylophone': xylophoneData, 'vibraphone': vibraphoneData, 'glockenspiel': glockenspielData, 'bell': bellData,
    'kalimba': kalimbaData, 'timpani': timpaniData, 'musicBox': musicBoxData
};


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


test('measuredDynamic', () => {
    // A song's typical volume is mf, and each doubling of the volume is a dynamic louder - in quarter steps
    assert.equal(measuredDynamic(0.4), 1);
    assert.equal(measuredDynamic(0.8), 2);
    assert.equal(measuredDynamic(1), 2);
    assert.equal(measuredDynamic(0.2), 0.25);
    assert.equal(measuredDynamic(0.5), 1.25);
    assert.equal(measuredDynamic(0.3), 0.5);

    // The softest dynamic is above pp - a song's quietest notes are its mix, not pianissimo
    assert.equal(measuredDynamic(0.05), 0.25);
    assert.equal(measuredDynamic(0), 0.25);
});


test('measuredNames', () => {
    // All that's loaded - the plucked instruments, the held, the struck, and the drums, and the computed instruments
    assert.deepEqual(measuredNames, [
        ...Object.keys(measuredInstruments), ...Object.keys(measuredHeldInstruments), ...measuredStruckInstruments,
        'drums', 'electricPiano', 'organ'
    ]);
    assert.equal(measuredNames.length, new Set(measuredNames).size);
});


test('measuredInstruments', () => {
    // The piano's data has a note for each key, A0 to C8, the guitar's a note for each from D2 to C6, the double bass's
    // a note for each from C1 to C4, the electric bass's a note for each from B0 to C4, the electric guitar's a note
    // for each from D2 to E6, the banjo's a note for each from C3 to D6, the harpsichord's a note for each from F1 to
    // F6, the harp's a note for each from C1 to G7, the pizzicato strings' a note for each from C2 to C6, and the
    // sitar's one note (F3 - each of its notes is it, transposed)
    assert.deepEqual(
        Object.keys(measuredInstruments),
        ['piano', 'guitar', 'bass', 'electricBass', 'electricGuitar', 'banjo', 'harpsichord', 'harp', 'pizzicato', 'sitar']
    );
    assert.equal(measuredInstruments.piano.data, pianoData);
    assert.equal(measuredInstruments.guitar.data, guitarData);
    assert.equal(measuredInstruments.bass.data, bassData);
    assert.equal(measuredInstruments.electricBass.data, electricBassData);
    assert.equal(measuredInstruments.electricGuitar.data, electricGuitarData);
    assert.equal(measuredInstruments.banjo.data, banjoData);
    assert.equal(measuredInstruments.harpsichord.data, harpsichordData);
    assert.equal(measuredInstruments.harp.data, harpData);
    assert.equal(measuredInstruments.pizzicato.data, pizzicatoData);
    assert.equal(measuredInstruments.sitar.data, sitarData);
    assert.equal(pianoData.notes.length, 88);
    assert.equal(guitarData.notes.length, 47);
    assert.equal(bassData.notes.length, 37);
    assert.equal(electricBassData.notes.length, 38);
    assert.equal(electricGuitarData.notes.length, 51);
    assert.equal(banjoData.notes.length, 86 - 48 + 1);
    assert.equal(harpsichordData.notes.length, 89 - 29 + 1);
    assert.equal(harpData.notes.length, 103 - 24 + 1);
    assert.equal(pizzicatoData.notes.length, 84 - 36 + 1);
    assert.equal(sitarData.notes.length, 1);

    // Each note has its tuning, its inharmonicity, and its partials
    for (const {data} of Object.values(measuredInstruments)) {
        for (const [cents, inharmonicity, mf, ff, pp] of data.notes) {
            assert.equal(Math.abs(cents) < 50, true);
            assert.equal(inharmonicity > 0 && inharmonicity < 0.1, true);
            assert.equal(mf.length % 5, 0);
            assert.equal(ff.length % 5, 0);
            assert.equal(pp.length % 2, 0);
            assert.equal(mf.length > 0 && ff.length > 0, true);
        }
        assert.equal(data.knocks.length, 3);
        assert.equal(data.knockOffsets.length, 25);
    }
});


test('measuredSamples', () => {
    // A note's samples - finite, and as loud at any dynamic
    const mf = measuredSamples('piano', 60, 1, 44100);
    const pp = measuredSamples('piano', 60, 0, 44100);
    const ff = measuredSamples('piano', 60, 2, 44100);
    for (const samples of [mf, pp, ff]) {
        assert.equal(samples.every((value) => Number.isFinite(value)), true);
        assert.equal(Math.abs(levelDB(samples, 0, 44100) - levelDB(mf, 0, 44100)) < 3, true);
    }

    // It fades - its last samples are silent, and it's quieter after a second than at its start
    assert.equal(mf.at(-1), 0);
    assert.equal(levelDB(mf, 44100, 4410) < levelDB(mf, 0, 4410) - 6, true);

    // A note is the same each time - its knock's noise is its own
    assert.deepEqual(measuredSamples('piano', 60, 1, 44100), mf);

    // A low note rings longer than a high one
    const low = measuredSamples('piano', 28, 1, 44100);
    const high = measuredSamples('piano', 100, 1, 44100);
    assert.equal(low.length > high.length, true);
    assert.equal(low.length <= 8 * 44100, true);

    // Only the start of a note may be synthesized - it's the same as the whole note's, until its end fades
    const start = measuredSamples('piano', 60, 1, 44100, {'seconds': 1});
    assert.equal(start.length, 44100);
    assert.deepEqual(start.slice(0, 22050), mf.slice(0, 22050));
    assert.equal(start.at(-1) === 0, true);
    assert.equal(measuredSamples('piano', 100, 1, 44100, {'seconds': 30}).length, high.length);

    // Its strings may be detuned (a honky-tonk piano's)
    const detuned = measuredSamples('piano', 60, 1, 44100, {'detune': 14});
    assert.notDeepEqual(detuned.slice(0, 4410), mf.slice(0, 4410));

    // A pizzicato note is short - a cello's low note rings for seconds, and a violin's high note is gone in a moment
    const cello = measuredSamples('pizzicato', 40, 1, 44100);
    const violin = measuredSamples('pizzicato', 84, 1, 44100);
    assert.equal(cello.length > 4 * 44100, true);
    assert.equal(violin.length < 2 * 44100, true);
    assert.equal(levelDB(violin, 22050, 4410) < levelDB(violin, 0, 4410) - 40, true);
    assert.equal(violin.every((value) => Number.isFinite(value)), true);
});


test('measuredSamples, guitar', () => {
    // A guitar's note - finite, as loud at any dynamic, and fading
    const mf = measuredSamples('guitar', 60, 1, 44100);
    const ff = measuredSamples('guitar', 60, 2, 44100);
    for (const samples of [mf, ff]) {
        assert.equal(samples.every((value) => Number.isFinite(value)), true);
        assert.equal(Math.abs(levelDB(samples, 0, 44100) - levelDB(mf, 0, 44100)) < 3, true);
    }
    assert.equal(mf.at(-1), 0);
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
    assert.equal(measuredSamples('guitar', 84, 1, 44100).length < measuredSamples('piano', 84, 1, 44100).length, true);

    // A tilted note is brighter (a steel-string guitar's), and as loud
    const tilted = measuredSamples('guitar', 60, 1, 44100, {'tilt': 4});
    assert.equal(brightnessDB(tilted, 4410) > brightnessDB(mf, 4410) + 1, true);
    assert.equal(Math.abs(levelDB(tilted, 0, 44100) - levelDB(mf, 0, 44100)) < 3, true);

    // A note that decays faster (a mandolin's - a shorter string's) is as loud at its start, and fades sooner
    const shorter = measuredSamples('guitar', 60, 1, 44100, {'decay': 2.5});
    assert.equal(Math.abs(levelDB(shorter, 0, 441) - levelDB(mf, 0, 441)) < 1, true);
    assert.equal(levelDB(shorter, 22050, 4410) < levelDB(mf, 22050, 4410) - 10, true);
    assert.equal(levelDB(shorter, 88200, 4410) < levelDB(mf, 88200, 4410) - 20, true);
});


test('measuredSamples, every note and dynamic', () => {
    // Every note, at every dynamic step, at a low sample rate (the partials and knock bands above it are left out)
    for (const [instrumentName, low, high] of [['piano', 21, 108], ['guitar', 38, 84], ['bass', 24, 60]]) {
        for (let noteNumber = low; noteNumber <= high; noteNumber += 1) {
            for (const dynamic of [0.25, 0.5, 1.25, 1.75]) {
                const samples = measuredSamples(instrumentName, noteNumber, dynamic, 8000);
                assert.equal(samples.length > 0, true);
                assert.equal(samples.every((value) => Number.isFinite(value)), true);
            }
        }

        // A note outside the instrument's is the nearest's, transposed
        const below = measuredSamples(instrumentName, low - 9, 1, 8000);
        const above = measuredSamples(instrumentName, high + 10, 1, 8000);
        assert.equal(below.length, measuredSamples(instrumentName, low, 1, 8000).length);
        assert.equal(above.length > 0, true);
    }
});


test('measuredHeldInstruments', () => {
    // The bassoon's data has every note from Bb1 to D5, the cello's from C2 to A5, the choir's from E2 to C6, the
    // clarinet's from D3 to G6, the flute's from B3 to Db7, the French horn's from Bb1 to F5, the harmonica's from C3
    // to C7, the oboe's from Bb3 to Ab6, the pipe organ's from C2 to C7, the saxophone's from Db3 to Ab5, the
    // trombone's from E2 to C5, the trumpet's from E3 to Eb6, the tuba's from C1 to C4, the viola's from C3 to C6, and
    // the violin's from G3 to E7, at pp, mf, and ff - a note's three dynamics have the same harmonics
    assert.deepEqual(Object.keys(measuredHeldInstruments), [
        'accordion', 'bassoon', 'brass', 'cello', 'choir', 'clarinet', 'flute', 'frenchHorn', 'harmonica', 'mutedTrumpet', 'oboe',
        'pipeOrgan', 'saxophone', 'strings', 'trombone', 'trumpet', 'tuba', 'violin', 'whistle'
    ]);
    assert.equal(measuredHeldInstruments.mutedTrumpet.data, mutedTrumpetData);
    assert.equal(measuredHeldInstruments.whistle.data, whistleData);
    assert.equal(measuredHeldInstruments.cello.data, celloData);
    assert.equal(measuredHeldInstruments.choir.data, choirData);
    assert.equal(measuredHeldInstruments.bassoon.data, bassoonData);
    assert.equal(measuredHeldInstruments.clarinet.data, clarinetData);
    assert.equal(measuredHeldInstruments.flute.data, fluteData);
    assert.equal(measuredHeldInstruments.frenchHorn.data, frenchHornData);
    assert.equal(measuredHeldInstruments.oboe.data, oboeData);
    assert.equal(measuredHeldInstruments.harmonica.data, harmonicaData);
    assert.equal(measuredHeldInstruments.accordion.data, harmonicaData);
    assert.equal(measuredHeldInstruments.pipeOrgan.data, pipeOrganData);
    assert.equal(measuredHeldInstruments.saxophone.data, saxophoneData);
    assert.equal(measuredHeldInstruments.trombone.data, tromboneData);
    assert.equal(measuredHeldInstruments.trumpet.data, trumpetData);
    assert.equal(measuredHeldInstruments.tuba.data, tubaData);
    assert.equal(measuredHeldInstruments.violin.data, violinData);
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
    const {'data': brassData} = measuredHeldInstruments.brass;
    assert.deepEqual([brassData.low, brassData.notes.length], [40, 87 - 40 + 1]);
    assert.equal(brassData.notes[57 - 40], tromboneData.notes[57 - 40]);
    assert.equal(brassData.notes[58 - 40], trumpetData.notes[58 - 52]);
    assert.equal(brassData.notes[87 - 40], trumpetData.notes[87 - 52]);
    assert.deepEqual([violaData.low, violaData.notes.length], [48, 84 - 48 + 1]);
    assert.deepEqual([violinData.low, violinData.notes.length], [55, 100 - 55 + 1]);

    // The string section's notes are its cellos' below G3, its violas' below G4, and its violins' from G4 to C7
    const {'data': stringsData} = measuredHeldInstruments.strings;
    assert.deepEqual([stringsData.low, stringsData.notes.length], [36, 96 - 36 + 1]);
    assert.equal(stringsData.notes[54 - 36], celloData.notes[54 - 36]);
    assert.equal(stringsData.notes[55 - 36], violaData.notes[55 - 48]);
    assert.equal(stringsData.notes[66 - 36], violaData.notes[66 - 48]);
    assert.equal(stringsData.notes[67 - 36], violinData.notes[67 - 55]);
    assert.equal(stringsData.notes[96 - 36], violinData.notes[96 - 55]);
    const heldData = [
        bassoonData, celloData, choirData, clarinetData, fluteData, frenchHornData, harmonicaData, oboeData, pipeOrganData,
        saxophoneData, tromboneData, trumpetData, tubaData, violaData, violinData
    ];

    // Every instrument's harmonics are of its note's frequency, but the pipe organ's - of half its note's, as its 16'
    // pipes sound an octave below its notes
    for (const [name, {ratio}] of Object.entries(measuredHeldInstruments)) {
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


test('measuredSamples, held', () => {
    // A held note is as long as it's asked to be (eight seconds, if it isn't), and the same each time
    const samples = measuredSamples('cello', 57, 1, 44100, {'seconds': 1.5});
    assert.equal(samples.length, Math.ceil(1.5 * 44100));
    assert.deepEqual(measuredSamples('cello', 57, 1, 44100, {'seconds': 1.5}), samples);
    assert.equal(measuredSamples('cello', 57, 1, 8000).length, 8 * 8000);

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
    const pp = measuredSamples('cello', 48, 0, 44100, {'seconds': 1});
    const ff = measuredSamples('cello', 48, 2, 44100, {'seconds': 1});
    assert.equal(brightnessDB(ff, 44100) > brightnessDB(pp, 44100) + 3, true);
    assert.equal(Math.abs(levelDB(ff, 22050, 22050) - levelDB(pp, 22050, 22050)) < 6, true);

    // A note outside the data is its nearest note's, transposed - a short note, and a low sample rate's
    for (const noteNumber of [30, 90]) {
        const outside = measuredSamples('cello', noteNumber, 1.5, 8000, {'seconds': 0.5});
        assert.equal(outside.length, 4000);
        assert.equal(outside.every((value) => Number.isFinite(value)), true);
    }
    assert.equal(measuredSamples('cello', 60, 1, 44100, {'seconds': 0.001}).length, 45);

    // A harmonica's vibrato pulses its level - a held note wavers more once its vibrato starts
    const harmonica = measuredSamples('harmonica', 72, 1, 44100, {'seconds': 3});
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
    const organPP = measuredSamples('pipeOrgan', 60, 0, 44100, {'seconds': 1});
    const organFF = measuredSamples('pipeOrgan', 60, 2, 44100, {'seconds': 1});
    const organC3 = (organ) => magnitudeDB(organ, 130.81, 22050, 22050) - magnitudeDB(organ, 261.63, 22050, 22050);
    assert.equal(organC3(organPP) < -40, true);
    assert.equal(organC3(organFF) > -40, true);
    assert.equal(organC3(organFF) < -10, true);

    // An accordion's note is three of the harmonica's reeds, musette-tuned - they beat, so its level swings
    const accordion = measuredSamples('accordion', 69, 1, 44100, {'seconds': 2});
    const accordionLevels = [];
    for (let start = 22050; start < 88200; start += 2205) {
        accordionLevels.push(levelDB(accordion, start, 2205));
    }
    assert.equal(Math.max(...accordionLevels) - Math.min(...accordionLevels) > 2, true);
    assert.equal(Math.abs(levelDB(accordion, 22050, 66150) - levelDB(samples, 22050, 22050)) < 6, true);

    // A choir's note is its singers', each starting a little later - the same each time, and louder brighter
    const choir = measuredSamples('choir', 57, 1, 44100, {'seconds': 1});
    assert.deepEqual(measuredSamples('choir', 57, 1, 44100, {'seconds': 1}), choir);
    assert.equal(Math.abs(levelDB(choir, 22050, 22050) - levelDB(samples, 22050, 22050)) < 6, true);
    const choirPP = measuredSamples('choir', 48, 0, 44100, {'seconds': 1});
    const choirFF = measuredSamples('choir', 48, 2, 44100, {'seconds': 1});
    assert.equal(brightnessDB(choirFF, 44100) > brightnessDB(choirPP, 44100) + 2, true);
    assert.equal(measuredSamples('choir', 57, 1, 44100, {'seconds': 0.01}).length, 441);

    // Every note of every held instrument, at every dynamic
    for (const [instrumentName, {data}] of Object.entries(measuredHeldInstruments)) {
        for (let noteNumber = data.low; noteNumber < data.low + data.notes.length; noteNumber++) {
            for (const dynamic of [0, 1, 2]) {
                const note = measuredSamples(instrumentName, noteNumber, dynamic, 22050, {'seconds': 0.2});
                assert.equal(note.every((value) => Number.isFinite(value) && Math.abs(value) < 2), true, `${instrumentName} ${noteNumber}`);
            }
        }
    }
});


test('measuredHitDynamic', () => {
    // A drum hit's dynamic is soft, medium, or hard - a song's typical volume is medium
    assert.equal(measuredHitDynamic(0.4), 1);
    assert.equal(measuredHitDynamic(0.25), 0);
    assert.equal(measuredHitDynamic(0), 0);
    assert.equal(measuredHitDynamic(0.6), 2);
    assert.equal(measuredHitDynamic(1), 2);
});


test('measuredHitSamples', () => {
    // The measured drums are the drum data's - each has three hits, each its tones and its noise bands
    assert.deepEqual(measuredDrums, Object.keys(drumData));
    assert.equal(measuredDrums.length, 25);
    assert.equal(measuredHitSeconds, 2);
    for (const drumName of measuredDrums) {
        assert.equal(drumData[drumName].length, 3);
        const levels = [];
        for (const dynamic of [0, 1, 2]) {
            const [tones, bands] = drumData[drumName][dynamic];
            assert.equal(tones.length % 5, 0);
            assert.equal(bands.length % 6, 0);

            // A hit's samples - finite, starting near silence, at most two seconds, and fading to silence
            const samples = measuredHitSamples(drumName, dynamic, 44100);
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
    assert.deepEqual(measuredHitSamples('snare', 1, 44100), measuredHitSamples('snare', 1, 44100));
    assert.notDeepEqual(measuredHitSamples('snare', 2, 44100).slice(0, 441), measuredHitSamples('snare', 1, 44100).slice(0, 441));

    // A cymbal rings longer than a closed hi-hat, and a hit's components above the Nyquist frequency are left out
    assert.equal(measuredHitSamples('crash', 1, 44100).length > measuredHitSamples('hihat', 1, 44100).length, true);
    const low = measuredHitSamples('hihat', 1, 8000);
    assert.equal(low.every((value) => Number.isFinite(value)), true);
});


test('measuredStruckInstruments', () => {
    // The struck instruments are the mallets' data's and the steel drum's (computed) - each recorded note is its note, its
    // dynamic, its tones, and its noise bands
    assert.deepEqual(measuredStruckInstruments, [...Object.keys(malletData), 'steelDrum']);
    assert.deepEqual(measuredStruckInstruments, [
        'marimba', 'xylophone', 'vibraphone', 'glockenspiel', 'bell', 'kalimba', 'timpani', 'musicBox', 'steelDrum'
    ]);
    const struckData = {...malletData, 'steelDrum': steelDrumData};
    for (const instrumentName of measuredStruckInstruments) {
        for (const [noteNumber, dynamic, tones, bands] of struckData[instrumentName]) {
            assert.equal(Number.isInteger(noteNumber), true);
            assert.equal([0, 1, 2].includes(dynamic), true);
            assert.notEqual(tones.length, 0);
            assert.equal(tones.length % 5, 0);
            assert.equal(bands.length % 6, 0);
        }

        // A note's samples - finite, sounding, and no longer than asked
        for (const dynamic of [0, 1, 2]) {
            const samples = measuredSamples(instrumentName, 60, dynamic, 44100, {'seconds': 1});
            assert.equal(samples.length <= 44100, true);
            assert.equal(samples.every((sample) => Number.isFinite(sample)), true);
            assert.equal(samples.some((sample) => Math.abs(sample) > 1e-3), true);
        }
    }

    // A note is its nearest recorded note's, transposed - a soft vibraphone note is nearly a sine, at the note's frequency
    const samples = measuredSamples('vibraphone', 69, 0, 44100, {'seconds': 1});
    let crossings = 0;
    for (let ix = 4410; ix < 4410 + 22050; ix++) {
        if (samples[ix - 1] < 0 && samples[ix] >= 0) {
            crossings += 1;
        }
    }
    assert.equal(Math.abs(crossings / 0.5 - 440) <= 4, true);

    // A dynamic that an instrument wasn't recorded at is its nearest's - the kalimba was recorded at one
    const short = {'seconds': 0.5};
    assert.deepEqual(measuredSamples('kalimba', 60, 0, 44100, short), measuredSamples('kalimba', 60, 1, 44100, short));
    assert.notDeepEqual(measuredSamples('bell', 60, 0, 44100, short), measuredSamples('bell', 60, 2, 44100, short));

    // A note rings until it fades, for eight seconds at the most
    assert.equal(measuredSamples('xylophone', 90, 2, 44100).length <= 8 * 44100, true);
    assert.equal(measuredSamples('bell', 60, 2, 44100).length, 8 * 44100);
});
