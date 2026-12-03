import {readFileSync, writeFileSync} from 'node:fs';
import {validateSong} from '/Users/craighobbs/src/plunk/lib/model.js';
const album = JSON.parse(readFileSync(`${process.env.HOME}/tmp/small-room.json`, 'utf-8'));
const get = (title) => album.songs.find((song) => song.title === title);
const solo = (song, voice) => {
    const s = structuredClone(song);
    const others = [...Object.keys(s.voices).filter((name) => name !== voice), ...Object.keys(s.drums ?? {})];
    s.form = s.form.map((entry) => ({...entry, 'rest': others}));
    const errors = validateSong(s);
    if (errors.length) { console.log(errors); }
    return s;
};
const voiceOf = (song) => Object.keys(song.voices).find((name) => song.voices[name].instrument === 'harmonica');
const lamps = get('Two Lamps, One Window'), comet = get('Dime-Store Comet');
const songs = {'lamps': lamps, 'lampsHarp': solo(lamps, voiceOf(lamps)), 'comet': comet, 'cometHarp': solo(comet, voiceOf(comet))};
writeFileSync(new URL('page/carnation.json', import.meta.url).pathname, JSON.stringify(songs));
console.log(Object.keys(songs).join(' '));
