// Per song: buffer requests, syntheses, distinct notes, and synthesis time (by instrument)
import {readFileSync} from 'node:fs';
const root = '/Users/craighobbs/src/plunk';
const {MockAudioContext} = await import(`${root}/test/lib/audioMock.js`);
const {Synth} = await import(`${root}/lib/synth.js`);
const {songSteps, stepMs} = await import(`${root}/lib/steps.js`);
const {pitchNumbers} = await import(`${root}/lib/music.js`);
const album = JSON.parse(readFileSync(`${root}/static/data/originals.json`, 'utf8'));
for (const song of album.songs) {
    const context = new MockAudioContext({sampleRate: 44100});
    const synth = new Synth(context, null);
    const original = synth.measuredBuffer.bind(synth);
    const stats = {}; const keys = new Set(); let requests = 0, syntheses = 0;
    synth.measuredBuffer = (name, measured, note, volume, seconds) => {
        requests += 1;
        const before = synth.measured.size, map = synth.measured;
        const t0 = performance.now(); const buffer = original(name, measured, note, volume, seconds); const ms = performance.now() - t0;
        if (ms > 0.05) { syntheses += 1; stats[name] = (stats[name] ?? 0) + ms; }
        keys.add(`${name}:${note}:${volume}`);
        return buffer;
    };
    const steps = songSteps(song), stepSeconds = stepMs(song) / 1000;
    steps.forEach((events, ix) => { for (const e of events) {
        const start = 0.05 + ix * stepSeconds + e.offset / 1000;
        if (e.instrument !== null) { synth.playNote(pitchNumbers[e.sound], e.instrument, start, e.steps * stepSeconds, e.volume, e.pan); }
    } });
    console.log(`${song.title.padEnd(24)} requests ${requests} syntheses ${syntheses} keys ${keys.size} | ${Object.entries(stats).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')}`);
}
