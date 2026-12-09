// A full song's render speed with the modeled guitar: an original's electric guitar voice played as it (songPlayedAs),
// and the song rendered - the tests' mock offline context, whose Web Audio does nothing, so the time is the render's
// own and its notes' synthesis - each new note buffer's synthesis timed against when its note is heard.
//
//   node song-speed.mjs [file title [instrument]]   (default: Cranberry Jam Nebula, electricGuitarModel - the file is
//   an album's Song Markdown file's path: by default, the Plunk Original's, in the plunk repository beside this one)
import {readFileSync} from 'node:fs';
const root = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const [file = `${root}/../plunk/static/data/originals/cornbread-an-outer-space-odyssey.md`, title = 'Cranberry Jam Nebula', instrument = 'electricGuitarModel'] =
    process.argv.slice(2);
const {parseSongMarkdown} = await import(`${root}/lib/songMarkdownParser.js`);
const {songPlayedAs, songSeconds} = await import(`${root}/lib/steps.js`);
const {renderSong} = await import(`${root}/lib/render.js`);
const {Synth} = await import(`${root}/lib/synth.js`);
const {MockOfflineAudioContext} = await import(`${root}/test/audioMock.js`);
const {album} = parseSongMarkdown(readFileSync(file, 'utf-8'), {'validate': false});
const song = songPlayedAs(album.songs.find((s) => s.title === title), {'electricGuitar': instrument});

// Each of the instrument's syntheses (a note's buffer is synthesized again when a longer note needs more of it), and
// when its note is heard (its playNote's start time)
const {instrumentGet, instrumentsLoad} = await import(`${root}/lib/instruments/index.js`);
await instrumentsLoad([instrument]);
const model = instrumentGet(instrument);
const synths = [];
let t0 = null, noteTime = null;
const {samples} = model;
model.samples = (noteNumber, dynamic, sampleRate, options = {}) => {
    const start = performance.now();
    const result = samples(noteNumber, dynamic, sampleRate, options);
    synths.push({noteNumber, 'string': options.string ?? null, 'seconds': options.seconds, 'ms': performance.now() - start,
        'at': performance.now() - t0, 'songTime': noteTime});
    return result;
};
const {playNote} = Synth.prototype;
Synth.prototype.playNote = function (...args) {
    noteTime = args[2];
    return playNote.apply(this, args);
};
t0 = performance.now();
await renderSong(song, {'OfflineAudioContext': MockOfflineAudioContext});
const total = performance.now() - t0;
const wound = synths.filter((s) => s.string === null ? s.noteNumber < 55 : s.string >= 3);
const sum = (xs) => xs.reduce((a, s) => a + s.ms, 0);
// The render's lead over the playback: a note is heard at its song time; its buffer is ready at its wall time
const lag = Math.max(...synths.map((s) => s.at / 1000 - (s.songTime ?? 0)));
console.log(JSON.stringify({
    instrument, 'songSeconds': +songSeconds(song).toFixed(1), 'renderSeconds': +(total / 1000).toFixed(2),
    'syntheses': synths.length, 'woundSyntheses': wound.length,
    'synthSeconds': +(sum(synths) / 1000).toFixed(2), 'woundSynthSeconds': +(sum(wound) / 1000).toFixed(2),
    'msPerSynthesis': {'plain': +(sum(synths.filter((s) => !wound.includes(s))) / Math.max(1, synths.length - wound.length)).toFixed(0),
        'wound': +(sum(wound) / Math.max(1, wound.length)).toFixed(0)},
    'slowest': synths.toSorted((a, b) => b.ms - a.ms).slice(0, 3).map((s) => [s.noteNumber, s.string, Math.round(s.ms)]),
    'worstLagSeconds': +lag.toFixed(2), 'firstBufferAtSeconds': +((synths[0]?.at ?? 0) / 1000).toFixed(2)
}));
