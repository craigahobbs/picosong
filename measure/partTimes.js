// For each built-in song: each 8-second part's scheduling time (ms, the main thread blocked) - its first part's, its worst,
// and its total
// usage: node partTimes.js [<another checkout of picosong>]
import {runScript, scriptContext} from './script.js';
import {readFileSync} from 'node:fs';

const LEAD = 0.05;


export async function main([checkout = new URL('..', import.meta.url).pathname.slice(0, -1)], context) {
    const {log} = scriptContext(context);
    const [{MockAudioContext}, {Synth}, {songSteps, stepMs}, {pitchNumbers}, {parseSongMarkdown}] = await Promise.all(
        ['test/audioMock.js', 'lib/synth.js', 'lib/steps.js', 'lib/music.js', 'lib/songMarkdownParser.js'].map(
            (path) => import(`${checkout}/${path}`)
        )
    );
    const {songs} = parseSongMarkdown(readFileSync(`${checkout}/test/data/jukebox-originals.md`, 'utf-8')).album;
    let allWorst = 0, allTotal = 0;
    for (const song of songs) {
        const synth = new Synth(new MockAudioContext({'sampleRate': 44100}), null);
        const steps = songSteps(song), stepSeconds = stepMs(song) / 1000;
        const parts = [];
        let ix = 0;
        for (let end = 2; ix < steps.length; end = (Math.floor(end / 8) + 1) * 8) {
            const started = performance.now();
            for (; ix < steps.length && LEAD + ix * stepSeconds < end + 1; ix++) {
                for (const {sound, instrument, offset, 'steps': length, volume, pan} of steps[ix]) {
                    const start = LEAD + ix * stepSeconds + offset / 1000;
                    if (instrument === null) {
                        synth.playSound(sound, start, volume, pan);
                    } else {
                        synth.playNote(pitchNumbers[sound], instrument, start, length * stepSeconds, volume, pan);
                    }
                }
            }
            parts.push(performance.now() - started);
        }
        const worst = Math.max(...parts), total = parts.reduce((sum, part) => sum + part, 0);
        allWorst = Math.max(allWorst, worst);
        allTotal += total;
        const instruments = [...new Set(Object.values(song.voices).map(({instrument}) => instrument))].join(',');
        const [firstText, worstText, totalText] = [[parts[0], 5], [worst, 5], [total, 6]].map(
            ([ms, width]) => ms.toFixed(0).padStart(width)
        );
        log(`${song.title.padEnd(28)} first ${firstText} worst ${worstText} total ${totalText} ms  ${instruments}`);
    }
    log(`ALL worst ${allWorst.toFixed(0)} total ${allTotal.toFixed(0)} ms`);
}
await runScript(import.meta, main);
