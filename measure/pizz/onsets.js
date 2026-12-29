// Find a run's short plucked notes by their onsets - each is a rise of the level (5 ms frames) at least 20 dB above its
// last 150 ms's quietest, within 30 dB of the run's loudest, at least 150 ms after the last; its note is the expected
// note whose first five harmonics are strongest just after it. A note found at more than one onset keeps its loudest.
import {SR, dB, noteFrequency, rmsOf, spectrum} from '../dsp.js';
import {noteScores} from '../runs.js';

export function findOnsetNotes(samples, expected) {
    const hop = Math.round(0.005 * SR);
    const levels = [];
    for (let start = 0; start + hop <= samples.length; start += hop) {
        levels.push(dB(rmsOf(samples, start, start + hop) + 1e-9));
    }
    const loudest = Math.max(...levels);
    const onsets = [];
    for (let ix = 30; ix < levels.length - 4; ix++) {
        const quietest = Math.min(...levels.slice(ix - 30, ix));
        const peak = Math.max(...levels.slice(ix, ix + 4));
        if (levels[ix] > quietest + 12 && peak > quietest + 20 && peak > loudest - 30 && (!onsets.length || ix - onsets.at(-1).ix > 30)) {
            // back to where the level starts to rise
            let first = ix;
            while (first > 0 && levels[first - 1] < levels[first] - 1 && levels[first - 1] > quietest + 3) { first--; }
            onsets.push({ix, 'start': first * hop, peak});
        }
    }
    const size = noteFrequency(Math.min(...expected)) < 100 ? 16384 : 8192;
    // each onset's score for each expected note (its harmonics' log magnitude, less the onset's best note's)
    const scores = onsets.map((onset) => {
        const raw = noteScores(spectrum(samples, onset.start + Math.round(0.02 * SR), size), SR / size, expected);
        const top = Math.max(...raw);
        return raw.map((score) => score - top);
    });

    // The onsets (in time) aligned to the notes (ascending) - each note at most one onset, in order, an onset's match
    // worth BONUS plus its score (a note far from the onset's best scores below zero), and the best alignment's matches
    // within TOLERANCE of their onset's best
    const BONUS = 6, TOLERANCE = 0.5;
    const [onsetCount, noteCount] = [onsets.length, expected.length];
    const best = Array.from({'length': onsetCount + 1}, () => new Float64Array(noteCount + 1));
    const move = Array.from({'length': onsetCount + 1}, () => new Int8Array(noteCount + 1));
    for (let ixOnset = 1; ixOnset <= onsetCount; ixOnset++) {
        for (let ixNote = 1; ixNote <= noteCount; ixNote++) {
            const options = [
                best[ixOnset - 1][ixNote], best[ixOnset][ixNote - 1],
                best[ixOnset - 1][ixNote - 1] + BONUS + scores[ixOnset - 1][ixNote - 1]
            ];
            const choice = options.indexOf(Math.max(...options));
            best[ixOnset][ixNote] = options[choice];
            move[ixOnset][ixNote] = choice;
        }
    }
    const found = [];
    for (let [ixOnset, ixNote] = [onsetCount, noteCount]; ixOnset > 0 && ixNote > 0;) {
        const choice = move[ixOnset][ixNote];
        if (choice === 2) {
            if (scores[ixOnset - 1][ixNote - 1] > -TOLERANCE) {
                found.push({'note': expected[ixNote - 1], 'start': onsets[ixOnset - 1].start, 'peak': onsets[ixOnset - 1].peak});
            }
            ixOnset--; ixNote--;
        } else if (choice === 0) { ixOnset--; } else { ixNote--; }
    }
    found.reverse();
    return {found, 'onsets': onsets.length};
}
