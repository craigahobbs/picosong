// Find the notes of a run by pitch - the run's notes are known (its file's name: a string, and a range of notes). Each
// 50 ms frame that's loud enough is the expected note whose harmonics are strongest; a note's onset is the first frame of
// its longest stretch of frames, moved back to where its level rises.
import {SR, dB, readWav, spectrum} from '../../dsp.mjs';

const NAMES = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11};
export const STRINGS = {'sulG': 55, 'sulD': 62, 'sulA': 69, 'sulE': 76};
const parseNote = (text) => {
    const [, pitch, octave] = text.match(/^([A-G]b?)(\d)$/);
    return 12 * (Number(octave) + 1) + NAMES[pitch];
};

// The run of a file's name - its dynamic, its string, and its notes
export function runOf(name) {
    const m = name.match(/^Violin\.pizz\.(?:(pp|mf|ff)\.(sul[A-Z])|(sul[A-Z])\.(pp|mf|ff))\.([A-G]b?\d(?:[A-G]b?\d)?)\./);
    const [dynamic, string, range] = [m[1] ?? m[4], m[2] ?? m[3], m[5]];
    const [first, last = first] = range.match(/[A-G]b?\d/g).map(parseNote);
    return {dynamic, string, 'open': STRINGS[string], 'notes': Array.from({'length': last - first + 1}, (unused, ix) => first + ix)};
}

export function findNotes(samples, expected) {
    const hop = Math.round(0.05 * SR);
    const size = 16384;
    const binHz = SR / size;
    const frames = [];
    let loudest = -Infinity;
    for (let start = 0; start + size <= samples.length; start += hop) {
        let power = 0;
        for (let ix = start; ix < start + hop; ix++) { power += samples[ix] * samples[ix]; }
        const level = dB(Math.sqrt(power / hop));
        loudest = Math.max(loudest, level);
        frames.push({start, level});
    }
    for (const frame of frames) {
        if (frame.level < loudest - 40) { frame.note = null; continue; }
        const mag = spectrum(samples, frame.start, size);
        let best = null;
        for (const note of expected) {
            const f0 = 440 * 2 ** ((note - 69) / 12);
            let score = 0;
            for (let n = 1; n <= 5; n++) {
                const bin = n * f0 / binHz;
                let peak = 0;
                for (let b = Math.floor(bin - 1); b <= Math.ceil(bin + 1); b++) { peak = Math.max(peak, mag[b] ?? 0); }
                score += Math.log(peak + 1e-9);
            }
            if (best === null || score > best.score) { best = {note, score}; }
        }
        frame.note = best.note;
    }

    // Each note's longest stretch of frames
    const found = [];
    for (const note of expected) {
        let bestRun = null;
        let runStart = null;
        frames.forEach((frame, ix) => {
            const isNote = frame.note === note;
            if (isNote && runStart === null) { runStart = ix; }
            if ((!isNote || ix === frames.length - 1) && runStart !== null) {
                const runEnd = isNote ? ix : ix - 1;
                if (bestRun === null || runEnd - runStart > bestRun[1] - bestRun[0]) { bestRun = [runStart, runEnd]; }
                runStart = null;
            }
        });
        if (bestRun === null || bestRun[1] - bestRun[0] < 10) { continue; }

        // The onset - the sharpest rise in level (10 ms frames) in the 300 ms around the stretch's start
        const around = frames[bestRun[0]].start;
        const fine = Math.round(0.005 * SR);
        let onset = around;
        let bestRise = -Infinity;
        let previous = null;
        for (let start = Math.max(0, around - Math.round(0.3 * SR)); start < around + Math.round(0.15 * SR); start += fine) {
            let power = 0;
            for (let ix = start; ix < start + fine; ix++) { power += samples[ix] * samples[ix]; }
            const level = dB(Math.sqrt(power / fine));
            if (previous !== null && level - previous > bestRise) { bestRise = level - previous; onset = start; }
            previous = level;
        }
        found.push({note, 'start': onset, 'end': frames[bestRun[1]].start + hop, 'seconds': (frames[bestRun[1]].start + hop - onset) / SR, 'rise': bestRise});
    }
    return found;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    for (const path of process.argv.slice(2)) {
        const name = path.split('/').pop();
        const run = runOf(name);
        const found = findNotes(readWav(path), run.notes);
        console.log(name.replace('.mono.wav', ''), `${found.length}/${run.notes.length}:`, found.map((f) => `${f.note}@${(f.start / SR).toFixed(1)}s+${f.seconds.toFixed(1)}`).join(' '));
    }
}
