// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/sounds */

import {Synth, synthLoad, synthTail} from '../plunk/lib/synth.js';
import {drums, instruments, instrumentsByName, instrumentsExperimental, pitchNumbers} from '../plunk/lib/music.js';
import {buttonElements} from './elements.js';


/** The session storage key of the sound check's instrument */
export const storageInstrument = 'plunk.instrument';


/** The sound check's first instrument */
export const soundsInstrument = 'acousticGuitar';


// The tests, by name - each test's title, and what it should sound like
const tests = {
    'note': ['One note', 'A single note, held for two seconds. A plucked or struck instrument starts sharply and fades; the others ' +
        'hold steady.'],
    'scale': ['Scale', 'Eight notes, up a major scale - each note should start cleanly, at the same loudness.'],
    'chord': ['Chord, together', 'Six notes of a chord that start at the same instant - a block chord, as a keyboard plays it.'],
    'strum': ['Chord, strummed', 'The same chord with its notes a few hundredths of a second apart, low to high - one downstroke of ' +
        'a strum.'],
    'strumming': ['Strumming', 'Two bars each of three chords - down, down-up, up-down-up - as a rhythm guitar strums a song.'],
    'picking': ['Fingerpicking', "A chord's notes picked one at a time in a rolling pattern, each ringing over the next."],
    'chug': ['Chug', "Eight short, two-note power chords and then one that's held - the chug of a rock rhythm guitar."],
    'walk': ['Walking line', 'A bass line that walks up a chord and back down, a note on each beat.'],
    'melody': ['Melody', 'A slow phrase of five long notes - each should sing, and join smoothly to the next.']
};


// The names of the tests of each group of instruments
const groupTests = {
    'Keyboards': ['note', 'scale', 'chord', 'picking'],
    'Guitars and plucked strings': ['note', 'scale', 'chord', 'strum', 'strumming', 'picking', 'chug'],
    'Basses': ['note', 'scale', 'walk'],
    'Mallets and bells': ['note', 'scale', 'picking']
};
const groupTestsDefault = ['note', 'scale', 'chord', 'melody'];


// The instruments that have the "chug" test - the electric guitars, which are palm-muted
const chugs = new Set(['electricGuitar', 'mutedGuitar', 'overdriveGuitar', 'distortionGuitar']);


// The semitones of a chord's six notes above its root (as a guitar's strings play a chord), of a major scale, of a
// walking bass line, and of a melody (each note's semitones and its length, in beats)
const chordSemitones = [0, 7, 12, 16, 19, 24];
const scaleSemitones = [0, 2, 4, 5, 7, 9, 11, 12];
const walkSemitones = [0, 4, 7, 9, 10, 9, 7, 4, 0];
const melodyNotes = [[12, 2], [14, 1], [16, 3], [19, 2], [16, 4]];


// A strumming pattern's strokes - each stroke's eighth note, and whether it's a downstroke
const strokes = [[0, true], [2, true], [3, false], [5, false], [6, true], [7, false]];


// A fingerpicking pattern - the chord's notes, in the order they're picked
const picking = [0, 3, 2, 4, 1, 3, 2, 4];


// The time of an eighth note, the time between a strum's notes, and the volume of the tests' notes
const eighthMs = 280;
const strumMs = 16;
const testVolume = 0.8;


// The volumes of a note of a chord of six notes, of an upstroke's four notes, and of a power chord's two notes - a
// chord is about as loud as one note is (a note's volume is one over the square root of the number of notes), so that
// a chord is heard as it is, and not as the synthesizer's limiter turns it down
const volumeChord = 0.41;
const volumeUp = 0.35;
const volumePower = 0.71;


/**
 * Get the names of an instrument's tests
 *
 * @param {Object} instrument - The instrument (see lib/music.js)
 * @returns {string[]}
 */
export function soundsTests(instrument) {
    return (groupTests[instrument.group] ?? groupTestsDefault).filter((testName) => testName !== 'chug' || chugs.has(instrument.name));
}


/**
 * Get a test's notes for an instrument
 *
 * @param {Object} instrument - The instrument (see lib/music.js)
 * @param {string} testName - The test's name
 * @returns {number[][]} The notes - each is the time it starts (milliseconds), its MIDI note number, the time it's held
 *     (milliseconds), and its volume
 */
export function soundsNotes(instrument, testName) {
    // The root of the test's chords - the chord's six notes are in the instrument's range, if they fit
    const low = pitchNumbers[instrument.low];
    const high = pitchNumbers[instrument.high];
    const root = Math.max(low, Math.min(low + 5, high - 24));
    if (testName === 'note') {
        return [[0, root + 12, 2000, 1]];
    } else if (testName === 'scale') {
        return scaleSemitones.map((semitones, ixNote) => [ixNote * eighthMs, root + 12 + semitones, eighthMs - 20, 1]);
    } else if (testName === 'chord' || testName === 'strum') {
        const noteMs = testName === 'strum' ? strumMs : 0;
        return chordSemitones.map((semitones, ixNote) => [ixNote * noteMs, root + semitones, 2000, volumeChord]);
    } else if (testName === 'strumming') {
        // Two bars each of the chords on the root, on the fourth above it, and on the fifth above it. A downstroke is the
        // chord's notes from low to high - an upstroke is its high notes, from high to low.
        return [root, root + 5, root + 7].flatMap((chordRoot, ixChord) => [0, 1].flatMap((ixBar) => strokes.flatMap(([eighth, isDown]) => {
            const strokeMs = ((2 * ixChord + ixBar) * 8 + eighth) * eighthMs;
            return (isDown ? chordSemitones : [24, 19, 16, 12]).map(
                (semitones, ixNote) => [strokeMs + ixNote * strumMs, chordRoot + semitones, 2 * eighthMs, isDown ? volumeChord : volumeUp]
            );
        })));
    } else if (testName === 'picking') {
        return [0, 1, 2, 3].flatMap((ixPick) => picking.map(
            (ixChordNote, ixNote) => [(8 * ixPick + ixNote) * eighthMs, root + chordSemitones[ixChordNote], 4 * eighthMs, 1]
        ));
    } else if (testName === 'chug') {
        return Array.from({'length': 9}, (unused, ixNote) => [0, 7].map(
            (semitones) => [ixNote * eighthMs, root + semitones, ixNote < 8 ? eighthMs - 100 : 2000, volumePower]
        )).flat();
    } else if (testName === 'walk') {
        return walkSemitones.map(
            (semitones, ixNote) => [2 * ixNote * eighthMs, root + semitones, ixNote < 8 ? 2 * eighthMs - 40 : 1500, 1]
        );
    }
    let beats = 0;
    return melodyNotes.map(([semitones, noteBeats]) => {
        const note = [2 * beats * eighthMs, root + semitones, 2 * noteBeats * eighthMs, 1];
        beats += noteBeats;
        return note;
    });
}


/**
 * The sound check's sounds - an instrument's tests' notes and the drum sounds, played as they're asked for (they aren't
 * rendered, as a song is) in the application's audio output
 */
export class Sounds {
    /**
     * Create the sound check's sounds
     *
     * @param {Window} window - The window - its timers
     * @param {module:app/output.Output} output - The audio output
     */
    constructor(window, output) {
        this.window = window;
        this.output = output;
        this.synth = null;
        this.playCount = 0;
    }

    // Start a synthesizer - the sounds that are playing stop, so that a test is heard alone. The output is held (at the
    // click) while the sounds' data is loaded, and while they play. Returns the time that the sounds start at - null if
    // they aren't to be played: another test was started as their data loaded, or it can't be loaded.
    async start(seconds, instrumentNames, soundNames) {
        this.stop();
        this.output.hold('sounds');
        this.playCount += 1;
        const {playCount} = this;
        const release = () => {
            if (this.playCount === playCount) {
                this.output.release('sounds');
            }
        };
        try {
            await synthLoad(instrumentNames, soundNames);
        } catch {
            release();
            return null;
        }
        if (this.playCount !== playCount) {
            return null;
        }
        this.window.setTimeout(release, 1000 * (seconds + synthTail));
        this.synth = new Synth(this.output.context, this.output.main);
        return this.output.context.currentTime + 0.05;
    }

    /**
     * Stop the sounds that are playing
     */
    stop() {
        if (this.synth !== null) {
            this.synth.output.gain.setTargetAtTime(0, this.output.context.currentTime, 0.01);
            this.synth = null;
        }
    }

    /**
     * Play an instrument's test - when its data is loaded
     *
     * @async
     * @param {string} instrumentName - The instrument's name
     * @param {string} testName - The test's name
     */
    async playTest(instrumentName, testName) {
        const notes = soundsNotes(instrumentsByName[instrumentName], testName);
        const seconds = Math.max(...notes.map(([startMs, , heldMs]) => startMs + heldMs)) / 1000;
        const startTime = await this.start(seconds, [instrumentName], []);
        if (startTime !== null) {
            for (const [startMs, noteNumber, heldMs, volume] of notes) {
                this.synth.playNote(noteNumber, instrumentName, startTime + startMs / 1000, heldMs / 1000, testVolume * volume);
            }
        }
    }

    /**
     * Play a drum sound - when its data is loaded
     *
     * @async
     * @param {string} drumName - The drum's name
     */
    async playDrum(drumName) {
        const startTime = await this.start(0, [], [drums[drumName].sound]);
        if (startTime !== null) {
            this.synth.playSound(drums[drumName].sound, startTime, drums[drumName].volume);
        }
    }
}


/**
 * Create the sound check view's element model - hear one instrument at a time, played as a song plays it
 *
 * @param {module:app/app.Plunk} app - The application
 * @returns {Object[]}
 */
export function soundsElements(app) {
    const instrument = instrumentsByName[app.soundsInstrument];
    return [
        {'html': 'h2', 'attr': {'class': 'heading'}, 'elem': {'text': 'Sound check'}},
        {'html': 'p', 'attr': {'class': 'text'}, 'elem': {
            'text': 'Hear one instrument at a time. Each test says what it should sound like.'
        }},
        {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
            {'html': 'label', 'attr': {'for': 'plunk-instrument'}, 'elem': {'text': 'Instrument'}},
            {
                'html': 'select',
                'attr': {'id': 'plunk-instrument', 'class': 'input'},
                'elem': [...instruments, ...instrumentsExperimental].map((other) => ({
                    'html': 'option',
                    'attr': {'value': other.name, 'selected': other === instrument ? '' : null},
                    'elem': {'text': `${other.name} - ${other.group}`}
                })),
                'on': {'change': (event) => app.onInstrument(event.target.value)}
            }
        ]},
        {'html': 'p', 'attr': {'class': 'sounds-about'}, 'elem': {
            'text': `${instrument.name} is ${instrument.about}. It plays from ${instrument.low} to ${instrument.high}, and its notes ` +
                `${instrument.held ? 'sound for as long as they are held' : 'fade as they are held'}.`
        }},
        soundsTests(instrument).map((testName) => ({'html': 'div', 'attr': {'class': 'sounds-test'}, 'elem': [
            buttonElements(tests[testName][0], 'button sounds-button', () => app.onSoundsTest(testName)),
            {'html': 'span', 'attr': {'class': 'sounds-about'}, 'elem': {'text': tests[testName][1]}}
        ]})),
        {'html': 'h2', 'attr': {'class': 'heading'}, 'elem': {'text': 'Drums'}},
        {'html': 'div', 'attr': {'class': 'row'}, 'elem': Object.entries(drums).map(
            ([drumName, drum]) => buttonElements(drum.about, 'button button-small', () => app.onSoundsDrum(drumName))
        )}
    ];
}
