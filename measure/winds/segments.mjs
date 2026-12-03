// A run's notes by level - each note is a stretch louder than the run's floor, between silences. The notes are in order,
// so a run whose stretches are as many as its notes has them all.
import {SR, dB, readWav} from '../dsp.mjs';
import {runOf} from './notes.mjs';

export function segments(samples) {
    const hop = Math.round(0.01 * SR);
    const levels = [];
    for (let start = 0; start + hop <= samples.length; start += hop) {
        let power = 0;
        for (let ix = start; ix < start + hop; ix++) { power += samples[ix] * samples[ix]; }
        levels.push(dB(Math.sqrt(power / hop)));
    }
    // the floor is the recording's noise around its notes (between them it's digitally silent)
    const sorted = levels.filter((level) => level > -150).toSorted((a, b) => a - b);
    const floor = sorted[Math.floor(sorted.length * 0.2)];
    const peak = sorted[Math.floor(sorted.length * 0.995)];
    // (a run that's digitally silent between its notes has no floor but its notes')
    const threshold = Math.min(Math.max(floor + 15, peak - 40), peak - 20);
    const found = [];
    let begin = null, quiet = 0;
    levels.forEach((level, ix) => {
        if (level > threshold) {
            if (begin === null) { begin = ix; }
            quiet = 0;
        } else if (begin !== null && ++quiet >= 15) {
            const end = ix - quiet + 1;
            if (end - begin >= 40) { found.push({'start': begin * hop, 'end': end * hop}); }
            begin = null; quiet = 0;
        }
    });
    if (begin !== null && levels.length - begin >= 40) { found.push({'start': begin * hop, 'end': levels.length * hop}); }
    return {found, floor, peak, threshold};
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    for (const path of process.argv.slice(2)) {
        const name = path.split('/').pop();
        const run = runOf(name);
        const {found, floor, peak} = segments(readWav(path));
        const ok = found.length === run.notes.length ? 'ok' : 'MISMATCH';
        console.log(name.replace('.wav', '').padEnd(26), `${found.length}/${run.notes.length} ${ok}`, `floor ${floor.toFixed(0)} peak ${peak.toFixed(0)}`,
            found.map((f) => `${(f.start / SR).toFixed(1)}+${((f.end - f.start) / SR).toFixed(1)}`).join(' '));
    }
}
