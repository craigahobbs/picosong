// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/playability */

import {instrumentsByName, pitchNumbers} from './music.js';
import {partBars} from './steps.js';


/**
 * Check whether a player could play a song's parts as they're written - each section's part of each instrument voice:
 * its notes are within its instrument's range, it has no more notes at a step than its instrument's player plays (its
 * "notes"), and its phrases rest at least as often as its player breathes (its "breath", seconds). A song that a player
 * couldn't play is still a valid song - these are what's to revise, not errors.
 *
 * @param {Object} song - The song model (valid)
 * @returns {string[]} What a player couldn't play, a sentence for each section's part - each says what to write instead
 */
export function songPlayability(song) {
    const stepSeconds = 60 / (song.bpm * song.stepsPerBeat);
    const findings = [];
    for (const [sectionName, section] of Object.entries(song.sections)) {
        for (const voiceName of Object.keys(section.parts)) {
            const {instrument} = song.voices[voiceName];
            const {low, high, notes = null, breath = null} = instrumentsByName[instrument];
            const where = `In "${sectionName}", ${voiceName} (${instrument})`;
            const below = new Set();
            const above = new Set();
            let mostNotes = [];
            let phrase = 0;
            let longest = 0;
            for (const bar of partBars(song, sectionName, 'parts', voiceName)) {
                for (const step of bar.flat()) {
                    const pitches = step.filter((note) => note !== '-');
                    for (const pitch of pitches) {
                        if (pitchNumbers[pitch] < pitchNumbers[low]) {
                            below.add(pitch);
                        } else if (pitchNumbers[pitch] > pitchNumbers[high]) {
                            above.add(pitch);
                        }
                    }
                    if (pitches.length > mostNotes.length) {
                        mostNotes = pitches;
                    }
                    phrase = step.length ? phrase + stepSeconds : 0;
                    longest = Math.max(longest, phrase);
                }
            }

            // What a player couldn't play
            if (below.size) {
                findings.push(`${where} plays ${[...below].join(', ')}, below its range (${low} to ${high}) - write them an octave higher`);
            }
            if (above.size) {
                findings.push(`${where} plays ${[...above].join(', ')}, above its range (${low} to ${high}) - write them an octave lower`);
            }
            if (notes !== null && mostNotes.length > notes) {
                findings.push(
                    `${where} plays ${mostNotes.length} notes at a step (${mostNotes.join('+')}) - its player plays at most ` +
                        `${notes === 1 ? 'one note' : `${notes} notes`} at a step`
                );
            }
            if (breath !== null && longest > breath) {
                findings.push(
                    `${where} plays ${Math.round(longest)} seconds without a rest - its player breathes at least every ${breath} ` +
                        'seconds: end a long note a step early, or rest, between its phrases'
                );
            }
        }
    }
    return findings;
}
