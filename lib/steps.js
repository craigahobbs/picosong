// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/steps */

import {
    chordQualities, drums, drumsTime, instrumentsBass, instrumentsByName, instrumentsStrummed, levels, pitchClassSemitones, pitchNames,
    pitchNumbers
} from './music.js';


// A strummed chord - the most milliseconds between its notes' starts, and how loud an up-stroke is
const strumMs = 12;
const strumUp = 0.85;


// How loud a time-keeping drum sound is between the beats - at the middle of a beat (or a triplet's last step), and at
// a beat's other steps
const accentMiddle = 0.8;
const accentOther = 0.65;


// The stereo mix - a song's voices are placed across the stereo field, as a band is mixed. The basses and the drums are
// in the middle, and the other voices are spread evenly, in their order - wider the more there are, to the widest. The
// drum kit is spread as the drummer sits (the hi-hat on the left, the ride on the right), and so is the percussion.
const panWidthBase = 0.15;
const panWidthVoice = 0.1;
const panWidthMax = 0.6;
const drumPans = {
    'hihat': -0.3, 'openHihat': -0.3, 'ride': 0.35, 'rideBell': 0.35, 'crash': 0.3,
    'highTom': -0.25, 'midTom': 0.05, 'lowTom': 0.35,
    'shaker': 0.45, 'tambourine': -0.45, 'cowbell': 0.3, 'claves': -0.3, 'woodblock': 0.3, 'guiro': -0.4, 'triangle': 0.45,
    'highConga': -0.2, 'lowConga': 0.2, 'highBongo': -0.3, 'lowBongo': 0.15, 'timbale': 0.35
};


/**
 * Get a valid song's instrument voices' places in the stereo mix - each voice's pan, from -1 (left) to 1 (right), by
 * voice name. The basses are in the middle, and the other voices are spread evenly across the middle of the stereo
 * field, in their order. (The drum voices are in the middle - their drums are placed as a drum kit's.)
 *
 * @param {Object} song - The song model
 * @returns {Object} The voices' pans, by voice name
 */
export function songPans(song) {
    const pans = {};
    const spread = [];
    for (const [voiceName, {instrument}] of Object.entries(song.voices)) {
        pans[voiceName] = 0;
        if (instrumentsByName[instrument].group !== instrumentsBass) {
            spread.push(voiceName);
        }
    }
    const width = Math.min(panWidthBase + panWidthVoice * spread.length, panWidthMax);
    for (const [ixVoice, voiceName] of spread.entries()) {
        pans[voiceName] = spread.length === 1 ? 0 : -width + 2 * width * ixVoice / (spread.length - 1);
    }
    return pans;
}


/**
 * A sound event - a note or a drum sound
 *
 * @typedef {Object} SoundEvent
 * @property {string} sound - The note's pitch (e.g. "C4"), or the drum sound's name (e.g. "drumKick")
 * @property {number} volume - The volume, from 0 to 1
 * @property {?string} instrument - The note's instrument - null for a drum sound
 * @property {number} steps - The length, in steps - a note that's held is one event
 * @property {number} offset - How long after its step it starts, in milliseconds (the notes of a strummed chord start
 *     one after another)
 * @property {number} pan - Its place in the stereo mix, from -1 (left) to 1 (right) - its voice's (see
 *     [songPans]{@link module:lib/steps.songPans}), and a drum's place in the drum kit
 * @property {string} voice - Its voice's name (a player of a string instrument fingers the notes that its voice starts
 *     together - see [synthVoicing]{@link module:lib/synth.synthVoicing})
 */


/**
 * Get the duration of a song's step, in milliseconds
 *
 * @param {Object} song - The song model
 * @returns {number}
 */
export function stepMs(song) {
    return 60000 / (song.bpm * song.stepsPerBeat);
}


/**
 * Get a song with some of its voices played as other instruments - an experiment's way to hear an instrument in a song
 * (e.g. the modeled guitar) without changing the song. A voice is played as its name's instrument, or else as its
 * instrument's. A name that isn't an instrument's (or a drum voice's) changes nothing. The song isn't changed - its
 * copy is returned, or the song itself if no voice is played otherwise.
 *
 * @param {Object} song - The song model
 * @param {Object} playAs - Each voice's name, or instrument's name, to the instrument it's played as
 * @returns {Object} The song played so
 */
export function songPlayedAs(song, playAs) {
    let voices = null;
    for (const [voiceName, voice] of Object.entries(song.voices)) {
        const instrument = Object.hasOwn(playAs, voiceName) ? playAs[voiceName] : (playAs[voice.instrument] ?? null);
        if (typeof instrument === 'string' && Object.hasOwn(instrumentsByName, instrument) && instrument !== voice.instrument) {
            voices ??= {...song.voices};
            voices[voiceName] = {...voice, instrument};
        }
    }
    return voices === null ? song : {...song, voices};
}


/**
 * Get a valid song's steps. picosong plays a song with expression that no one writes: a chord of a strummed instrument is
 * strummed - down on the beat, up and softer off it - and a time-keeping drum sound is louder on the beat than between
 * the beats.
 *
 * @param {Object} song - The song model
 * @returns {module:lib/steps~SoundEvent[][]} The song's steps - each step's sound events
 */
export function songSteps(song) {
    // Play the sections in the order of the song's form - a section that's played the same way again has the same steps
    const entrySteps = {};
    const steps = [];
    const pans = songPans(song);
    for (const entry of song.form) {
        const entryKey = JSON.stringify([entry.section, entry.level ?? null, entry.rest ?? null]);
        if (!(entryKey in entrySteps)) {
            entrySteps[entryKey] = sectionSteps(song, entry, pans);
        }
        steps.push(...entrySteps[entryKey]);
    }
    return steps;
}


/**
 * Get a valid song's length, in seconds
 *
 * @param {Object} song - The song model
 * @returns {number}
 */
export function songSeconds(song) {
    const bars = song.form.reduce((sum, entry) => sum + song.sections[entry.section].chords.length, 0);
    return bars * song.beatsPerBar * song.stepsPerBeat * stepMs(song) / 1000;
}


// Get the steps of an entry of a song's form - its section, as loud as the entry's level, without the voices that rest
function sectionSteps(song, entry, pans) {
    const section = song.sections[entry.section];
    const level = levels[entry.level ?? 'loud'];
    const rest = entry.rest ?? [];
    const steps = Array.from({'length': section.chords.length * song.beatsPerBar * song.stepsPerBeat}, () => []);
    for (const partKind of ['parts', 'drums']) {
        const isDrums = partKind === 'drums';
        for (const voiceName of Object.keys(section[partKind])) {
            if (!rest.includes(voiceName)) {
                const voice = (isDrums ? song.drums : song.voices)[voiceName];
                const bars = partBars(song, entry.section, partKind, voiceName);
                const pan = isDrums ? 0 : pans[voiceName];
                partSteps(song, steps, bars, voiceName, isDrums ? null : voice.instrument, voice.volume * level, pan);
            }
        }
    }
    return steps;
}


/**
 * Get the bars that a voice plays in a section - its part's bars, which repeat to fill the section (the section's first
 * and last bar are the part's, if it has them). An instrument voice's bars are bars of pitches - its notes of a chord
 * are the notes of the chord that's played at their beat.
 *
 * @param {Object} song - The song model
 * @param {string} sectionName - The section's name
 * @param {string} partKind - "parts" for an instrument voice, "drums" for a drum voice
 * @param {string} voiceName - The voice's name
 * @returns {string[][][][]}
 */
export function partBars(song, sectionName, partKind, voiceName) {
    const section = song.sections[sectionName];
    const part = section[partKind][voiceName];
    const low = 'low' in part ? pitchNumbers[part.low] : null;
    return section.chords.map((barChords, ixBar) => {
        let bar = part.bars[ixBar % part.bars.length];
        if (ixBar === 0 && 'first' in part) {
            bar = part.first;
        }
        if (ixBar === section.chords.length - 1 && 'last' in part) {
            bar = part.last;
        }
        return partKind === 'parts' ? pitchBar(bar, barChords, low) : bar;
    });
}


/**
 * Get the chord that's played at a beat of a bar - null if the bar has no chords. A bar's chords split it evenly.
 *
 * @param {Object[]} barChords - The bar's chords
 * @param {number} ixBeat - The beat's index
 * @param {number} beatCount - The number of beats in the bar
 * @returns {?Object}
 */
export function beatChord(barChords, ixBeat, beatCount) {
    const chordCount = barChords.length;
    return chordCount ? barChords[Math.min(chordCount - 1, Math.floor(ixBeat * chordCount / beatCount))] : null;
}


// Get an instrument voice's bar as a bar of pitches - a note of a chord is the notes of the chord that's played at its
// beat (it rests if the beat has no chord, or if the part has no low note). "low" is the note number of the part's low
// note.
function pitchBar(bar, barChords, low) {
    return bar.map((beat, ixBeat) => {
        const chord = beatChord(barChords, ixBeat, bar.length);
        return beat.map((step) => {
            const pitchStep = [];
            for (const note of step) {
                if (note === '-' || note in pitchNumbers) {
                    pitchStep.push(note);
                } else if (chord !== null && low !== null) {
                    for (const noteNumber of patternNotes(chord, low, note)) {
                        const pitch = pitchNames[noteNumber] ?? null;
                        if (pitch !== null && !pitchStep.includes(pitch)) {
                            pitchStep.push(pitch);
                        }
                    }
                }
            }
            return pitchStep;
        });
    });
}


/**
 * Get the note numbers of a note of a chord (e.g. "root" or "chord"). The root is the first one at or above the low
 * note, and the third, the fifth, the sixth, the seventh, and the octave are above the root. The notes of "chord" are
 * each the first one at or above the low note.
 *
 * @param {Object} chord - The chord model
 * @param {number} low - The note number of the part's low note
 * @param {string} patternNote - The note of the chord
 * @returns {number[]}
 */
export function patternNotes(chord, low, patternNote) {
    const {intervals} = chordQualities[chord.quality];
    const above = (pitchClass) => low + (((pitchClass - low) % 12) + 12) % 12;
    const rootClass = pitchClassSemitones[chord.root];
    const root = above(rootClass);
    if (patternNote === 'root') {
        return [root];
    } else if (patternNote === 'third') {
        return [root + chordInterval(intervals, 2, 5, chordInterval(intervals, 6, 8, 7))];
    } else if (patternNote === 'fifth') {
        return [root + chordInterval(intervals, 6, 8, 7)];
    } else if (patternNote === 'sixth') {
        return [root + 9];
    } else if (patternNote === 'seventh') {
        return [root + chordInterval(intervals, 9, 11, 12)];
    } else if (patternNote === 'octave') {
        return [root + 12];
    } else if (patternNote === 'bass') {
        return [above(pitchClassSemitones[chord.bass ?? chord.root])];
    }

    // The chord's notes, each the first one at or above the low note
    const notes = [...new Set(intervals.map((interval) => above(rootClass + interval)))].sort((note1, note2) => note1 - note2);
    if (patternNote === 'chord') {
        return notes;
    }
    const ixNote = Number.parseInt(patternNote.slice(5), 10) - 1;
    return [notes[ixNote % notes.length] + 12 * Math.floor(ixNote / notes.length)];
}


// Get the first of a chord's intervals (its notes' semitones above its root) that's at least "least" and at most
// "most" - "none" if there's none
function chordInterval(intervals, least, most, none) {
    return intervals.find((interval) => interval >= least && interval <= most) ?? none;
}


// Add a part's bars' sound events to a section's steps - an instrument voice's notes (a note that's held is one event,
// whose length is its steps), or a drum voice's drum sounds (the instrument is null). A chord of a strummed instrument
// is strummed - its notes start one after another, down on the beat and up (and softer) off it - and a time-keeping
// drum sound (e.g. a hi-hat) is louder on the beat than between the beats.
function partSteps(song, steps, bars, voice, instrument, volume, pan) {
    const {stepsPerBeat} = song;
    const isOdd = stepsPerBeat % 2 === 1;
    const isStrummed = instrument !== null && instrumentsByName[instrument].group === instrumentsStrummed;
    const strumOffset = Math.min(strumMs, stepMs(song) / 8);
    let ixStep = 0;
    let held = [];
    for (const bar of bars) {
        for (const beat of bar) {
            for (const [ixBeatStep, step] of beat.entries()) {
                // Off the beat?
                const isMiddle = isOdd ? ixBeatStep === stepsPerBeat - 1 : ixBeatStep * 2 === stepsPerBeat;
                const isOff = (isOdd ? ixBeatStep === stepsPerBeat - 1 : ixBeatStep % 2 === 1) && ixBeatStep !== 0;
                const accent = ixBeatStep === 0 ? 1 : (isMiddle ? accentMiddle : accentOther);

                // The step's notes that are held, its new notes, and its drum sounds
                const events = [];
                let notes = [];
                for (const sound of step) {
                    if (sound === '-') {
                        // The notes of the step before are held for another step - once, however many holds the step has -
                        // but for a note that the step plays again
                        for (const event of (events.length ? [] : held)) {
                            if (!step.includes(event.sound)) {
                                event.steps += 1;
                                events.push(event);
                            }
                        }
                    } else if (instrument !== null) {
                        notes.push(sound);
                    } else {
                        const drum = drums[sound];
                        steps[ixStep].push({
                            'sound': drum.sound,
                            'volume': volume * drum.volume * (drumsTime.has(sound) ? accent : 1),
                            'instrument': null,
                            'steps': 1,
                            'offset': 0,
                            'pan': pan + (drumPans[sound] ?? 0),
                            voice
                        });
                    }
                }

                // A strummed chord's notes start one after another - from its lowest (down), or from its highest (up)
                const isStrum = isStrummed && notes.length >= 3;
                if (isStrum) {
                    notes = notes.toSorted((pitch1, pitch2) => pitchNumbers[pitch1] - pitchNumbers[pitch2]);
                    if (isOff) {
                        notes.reverse();
                    }
                }
                for (const [ixNote, note] of notes.entries()) {
                    const event = {
                        'sound': note,
                        'volume': volume * (isStrum && isOff ? strumUp : 1),
                        instrument,
                        'steps': 1,
                        'offset': isStrum ? ixNote * strumOffset : 0,
                        pan,
                        voice
                    };
                    events.push(event);
                    steps[ixStep].push(event);
                }
                held = events;
                ixStep += 1;
            }
        }
    }
}
