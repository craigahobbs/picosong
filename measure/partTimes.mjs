// For each built-in song: each 8-second part's scheduling time (ms, the main thread blocked) - its worst and its total
import {readFileSync} from 'node:fs';
const root = process.argv[2] ?? new URL('..', import.meta.url).pathname;
const {MockAudioContext} = await import(`${root}/test/lib/audioMock.js`);
const {Synth} = await import(`${root}/lib/synth.js`);
const {songSteps, stepMs} = await import(`${root}/lib/steps.js`);
const {pitchNumbers} = await import(`${root}/lib/music.js`);
const album = JSON.parse(readFileSync(`${root}/static/data/originals.json`, 'utf8'));
let grandWorst = 0, grandTotal = 0;
for (const song of album.songs) {
    const context = new MockAudioContext({sampleRate: 44100});
    const synth = new Synth(context, null);
    const steps = songSteps(song), stepSeconds = stepMs(song) / 1000;
    const parts = [];
    let ix = 0;
    for (let end = 2; ix < steps.length; end = (Math.floor(end / 8) + 1) * 8) {
        const t0 = performance.now();
        while (ix < steps.length && 0.05 + ix * stepSeconds < end + 1) {
            for (const e of steps[ix]) {
                const start = 0.05 + ix * stepSeconds + e.offset / 1000;
                if (e.instrument !== null) { synth.playNote(pitchNumbers[e.sound], e.instrument, start, e.steps * stepSeconds, e.volume, e.pan); }
                else { synth.playSound(e.sound, start, e.volume, e.pan); }
            }
            ix += 1;
        }
        parts.push(performance.now() - t0);
    }
    const worst = Math.max(...parts), total = parts.reduce((a, b) => a + b, 0);
    grandWorst = Math.max(grandWorst, worst); grandTotal += total;
    const instruments = [...new Set(Object.values(song.voices ?? {}).map((v) => v.instrument))].join(',');
    console.log(`${song.title.padEnd(28)} first ${parts[0].toFixed(0).padStart(5)} worst ${worst.toFixed(0).padStart(5)} total ${total.toFixed(0).padStart(6)} ms  ${instruments}`);
}
console.log(`ALL worst ${grandWorst.toFixed(0)} total ${grandTotal.toFixed(0)} ms`);
