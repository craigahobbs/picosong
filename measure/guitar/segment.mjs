// Find the notes of a chromatic run - each note's onset and end, from the RMS envelope in 10 ms frames
import {SR, dB, readWav} from './dsp.mjs';

export function segment(samples) {
    const hop = Math.round(0.01 * SR);
    const env = [];
    for (let start = 0; start + hop <= samples.length; start += hop) {
        let power = 0;
        for (let ix = start; ix < start + hop; ix++) { power += samples[ix] * samples[ix]; }
        env.push(dB(Math.sqrt(power / hop)));
    }
    const sorted = [...env].sort((a, b) => a - b);
    const floor = sorted[Math.floor(sorted.length * 0.1)];
    // An onset - the level jumps 15 dB within 30 ms, to within 22 dB of the run's loudest, at least 2 s after the last
    let loudest = -Infinity;
    for (const value of env) { loudest = Math.max(loudest, value); }
    const onsets = [];
    for (let ix = 3; ix < env.length; ix++) {
        const before = Math.min(env[ix - 1], env[ix - 2], env[ix - 3]);
        if (env[ix] - before > 15 && env[ix] > loudest - 22 && (!onsets.length || ix - onsets.at(-1) > 200)) {
            onsets.push(ix);
        }
    }
    return {floor, 'notes': onsets.map((ix, ixNote) => {
        const end = ixNote + 1 < onsets.length ? onsets[ixNote + 1] - 2 : env.length;
        let peak = -Infinity;
        for (let jx = ix; jx < Math.min(end, ix + 10); jx++) { peak = Math.max(peak, env[jx]); }
        // The note's end - where it falls to 6 dB above the floor (or the next note)
        let last = ix;
        for (let jx = ix; jx < end; jx++) { if (env[jx] > floor + 6) { last = jx; } }
        return {'start': ix * hop, 'end': last * hop, peak, 'seconds': (last - ix) / 100};
    })};
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    for (const path of process.argv.slice(2)) {
        const samples = readWav(path);
        const {floor, notes} = segment(samples);
        console.log(path.split('/').pop(), `${(samples.length / SR).toFixed(1)} s, floor ${floor.toFixed(0)} dB, ${notes.length} notes`);
        console.log('  ', notes.map((note) => `${(note.start / SR).toFixed(1)}s ${note.peak.toFixed(0)}dB ${note.seconds.toFixed(1)}s`).join(' | '));
    }
}
