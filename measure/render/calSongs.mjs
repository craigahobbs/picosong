// Calibration songs - one per instrument: quarter notes, held notes, and stabs, walking a scale across the middle of its
// range, at mf and at ff
// usage: node calSongs.mjs <instrument> ...
import {readFileSync, writeFileSync} from 'node:fs';
import {instrumentsByName, instrumentsExperimental} from '../../lib/music.js';
import {validateSong} from '../../lib/model.js';
import {parseSongMarkdown} from '../../lib/songMarkdownParser.js';

const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const LETTERS = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11};
const number = (name) => {
    const [, letter, accidental, octave] = name.match(/^([A-G])(b|#)?(-?\d)$/);
    return 12 * (Number(octave) + 1) + LETTERS[letter] + (accidental === 'b' ? -1 : accidental === '#' ? 1 : 0);
};
const pitch = (n) => `${NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
const major = [0, 2, 4, 5, 7, 9, 11];
const originals = parseSongMarkdown(readFileSync(new URL('../../static/data/originals/jukebox-originals.md', import.meta.url).pathname, 'utf-8'), {'validate': false}).album;
const base = originals.songs[0];

const songs = {};
for (const name of process.argv.slice(2)) {
    const instrument = instrumentsByName[name];
    const [low, high] = [number(instrument.low), number(instrument.high)];
    const from = low + Math.round((high - low) * 0.2), to = high - Math.round((high - low) * 0.2);
    const scale = [];
    for (let n = from; n <= to; n++) { if (major.includes(((n % 12) + 12) % 12)) { scale.push(n); } }
    const bars = [];
    for (let ix = 0; ix < 8; ix++) {
        const n = (k) => [pitch(scale[(ix * 3 + k) % scale.length])];
        if (ix % 3 === 0) {
            bars.push([[n(0), ['-']], [n(1), ['-']], [n(2), ['-']], [n(3), ['-']]]);
        } else if (ix % 3 === 1) {
            bars.push([[n(0), ['-']], [['-'], ['-']], [['-'], ['-']], [['-'], []]]);
        } else {
            bars.push([[n(0), []], [[], n(2)], [[], []], [n(4), ['-']]]);
        }
    }
    const chords = bars.map(() => [{'quality': 'major', 'root': 'C'}]);
    const song = {
        ...structuredClone(base), 'title': `Calibration ${name}`, 'bpm': 100, 'beatsPerBar': 4, 'stepsPerBeat': 2,
        'voices': {'lead': {'instrument': name, 'volume': 0.7}, 'loud': {'instrument': name, 'volume': 1}},
        'drums': {},
        'sections': {
            'A': {'chords': chords, 'drums': {}, 'parts': {'lead': {bars}}},
            'B': {'chords': chords, 'drums': {}, 'parts': {'loud': {bars}}}
        },
        'form': [{'section': 'A'}, {'section': 'B'}]
    };
    // an experimental instrument's song isn't valid (it's not in the song model) - the page renders it all the same
    const errors = instrumentsExperimental.some((i) => i.name === name) ? [] : validateSong(song);
    if (errors.length) { console.log(name, errors.slice(0, 3)); }
    songs[`cal-${name}`] = song;
}
if (process.env.EXTRA) {
    const album = originals;
    for (const spec of process.env.EXTRA.split(',')) {
        const [title, instrument] = spec.split(':');
        const song = structuredClone(album.songs.find((s) => s.title === title));
        const keep = Object.keys(song.voices).filter((v) => song.voices[v].instrument === instrument);
        const others = [...Object.keys(song.voices).filter((v) => !keep.includes(v)), ...Object.keys(song.drums ?? {})];
        song.form = song.form.map((entry) => ({...entry, 'rest': others}));
        songs[`${instrument}-${title.replace(/\W/g, '')}`] = song;
    }
}
writeFileSync(new URL('page/carnation.json', import.meta.url).pathname, JSON.stringify(songs));
console.log(Object.keys(songs).join(' '));
