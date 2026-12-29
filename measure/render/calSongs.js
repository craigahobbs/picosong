// Calibration songs - one per instrument: quarter notes, held notes, and stabs, walking a scale across the middle of its
// range, at mf and at ff -> page/carnation.json. An experimental instrument's song isn't valid (it's not in the song model),
// but it's rendered all the same.
// usage: node calSongs.js <instrument> ...
//
// In the environment, EXTRA adds built-in songs' instruments, alone: "<a song's title>:<instrument>,..."
import {noteName, pitchNumber} from '../dsp.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {instrumentsByName} from '../../lib/music.js';
import {parseSongMarkdown} from '../../lib/songMarkdownParser.js';

const MAJOR = [0, 2, 4, 5, 7, 9, 11];


// An instrument's calibration song
export function calibrationSong({name, low, high}, base) {
    const [lowNote, highNote] = [low, high].map(pitchNumber);
    const margin = Math.round((highNote - lowNote) * 0.2);
    const scale = [];
    for (let note = lowNote + margin; note <= highNote - margin; note++) { if (MAJOR.includes(note % 12)) { scale.push(note); } }
    const bars = [];
    for (let ix = 0; ix < 8; ix++) {
        const noteAt = (step) => [noteName(scale[(ix * 3 + step) % scale.length])];
        bars.push([
            [[noteAt(0), ['-']], [noteAt(1), ['-']], [noteAt(2), ['-']], [noteAt(3), ['-']]],
            [[noteAt(0), ['-']], [['-'], ['-']], [['-'], ['-']], [['-'], []]],
            [[noteAt(0), []], [[], noteAt(2)], [[], []], [noteAt(4), ['-']]]
        ][ix % 3]);
    }
    const chords = bars.map(() => [{'quality': 'major', 'root': 'C'}]);
    return {
        ...structuredClone(base), 'title': `Calibration ${name}`, 'bpm': 100, 'beatsPerBar': 4, 'stepsPerBeat': 2,
        'voices': {'lead': {'instrument': name, 'volume': 0.7}, 'loud': {'instrument': name, 'volume': 1}},
        'drums': {},
        'sections': {
            'A': {chords, 'drums': {}, 'parts': {'lead': {bars}}},
            'B': {chords, 'drums': {}, 'parts': {'loud': {bars}}}
        },
        'form': [{'section': 'A'}, {'section': 'B'}]
    };
}

// A song with its instrument's voices alone - its others rest
export function soloSong(original, instrument) {
    const song = structuredClone(original);
    const otherVoices = Object.keys(song.voices).filter((voice) => song.voices[voice].instrument !== instrument);
    const others = [...otherVoices, ...Object.keys(song.drums)];
    song.form = song.form.map((entry) => ({...entry, 'rest': others}));
    return song;
}


export function main(names, context) {
    const {root, env, log} = scriptContext(context);
    const path = new URL('../../test/data/jukebox-originals.md', import.meta.url);
    const originals = parseSongMarkdown(readFileSync(path, 'utf-8'), {'validate': false}).album.songs;
    const songs = {};
    for (const name of names) {
        songs[`cal-${name}`] = calibrationSong(instrumentsByName[name], originals[0]);
    }
    for (const spec of env.EXTRA?.split(',') ?? []) {
        const [title, instrument] = spec.split(':');
        songs[`${instrument}-${title.replace(/\W/g, '')}`] = soloSong(originals.find((song) => song.title === title), instrument);
    }
    writeFileSync(`${root}/render/page/carnation.json`, JSON.stringify(songs));
    log(Object.keys(songs).join(' '));
}
runScript(import.meta, main);
