// Find a run's short plucked notes by their onsets - each is a rise of the level (5 ms frames) at least 20 dB above its
// last 150 ms's quietest, within 30 dB of the run's loudest, at least 150 ms after the last; its note is the expected
// note whose first five harmonics are strongest just after it. A note found at more than one onset keeps its loudest.
import {SR, dB, spectrum} from './violin/dsp.mjs';

export function findOnsetNotes(samples, expected) {
    const hop = Math.round(0.005 * SR);
    const levels = [];
    for (let start = 0; start + hop <= samples.length; start += hop) {
        let power = 0;
        for (let ix = start; ix < start + hop; ix++) { power += samples[ix] * samples[ix]; }
        levels.push(dB(Math.sqrt(power / hop) + 1e-9));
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
    const lowest = 440 * 2 ** ((Math.min(...expected) - 69) / 12);
    const size = lowest < 100 ? 16384 : 8192;
    const binHz = SR / size;
    // each onset's score for each expected note (its harmonics' log magnitude, less the onset's best note's)
    const scores = onsets.map((onset) => {
        const mag = spectrum(samples, onset.start + Math.round(0.02 * SR), size);
        const raw = expected.map((note) => {
            const f0 = 440 * 2 ** ((note - 69) / 12);
            let score = 0;
            for (let n = 1; n <= 5; n++) {
                const bin = n * f0 / binHz;
                let peak = 0;
                for (let b = Math.floor(bin - 1); b <= Math.ceil(bin + 1); b++) { peak = Math.max(peak, mag[b] ?? 0); }
                score += Math.log(peak + 1e-9);
            }
            return score;
        });
        const top = Math.max(...raw);
        return raw.map((score) => score - top);
    });

    // The onsets (in time) aligned to the notes (ascending) - each note at most one onset, in order, an onset's match
    // worth BONUS plus its score (a note far from the onset's best scores below zero), and the best alignment's matches
    // within TOLERANCE of their onset's best
    const BONUS = 6, TOLERANCE = 0.5;
    const [m, n] = [onsets.length, expected.length];
    const best = Array.from({'length': m + 1}, () => new Float64Array(n + 1));
    const move = Array.from({'length': m + 1}, () => new Int8Array(n + 1));
    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            const options = [best[i - 1][j], best[i][j - 1], best[i - 1][j - 1] + BONUS + scores[i - 1][j - 1]];
            const k = options.indexOf(Math.max(...options));
            best[i][j] = options[k];
            move[i][j] = k;
        }
    }
    const found = [];
    for (let [i, j] = [m, n]; i > 0 && j > 0;) {
        const k = move[i][j];
        if (k === 2) {
            if (scores[i - 1][j - 1] > -TOLERANCE) {
                found.push({'note': expected[j - 1], 'start': onsets[i - 1].start, 'peak': onsets[i - 1].peak});
            }
            i--; j--;
        } else if (k === 0) { i--; } else { j--; }
    }
    found.reverse();
    return {found, 'onsets': onsets.length};
}
