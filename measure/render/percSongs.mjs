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
const soloAll = (song, instrument) => {
    const keep = Object.keys(song.voices).filter((name) => song.voices[name].instrument === instrument);
    const s = structuredClone(song);
    const others = [...Object.keys(s.voices).filter((name) => !keep.includes(name)), ...Object.keys(s.drums ?? {})];
    s.form = s.form.map((entry) => ({...entry, 'rest': others}));
    return s;
};
const drumsOnly = (song) => {
    const s = structuredClone(song);
    s.form = s.form.map((entry) => ({...entry, 'rest': Object.keys(s.voices)}));
    return s;
};
const lamps = get('Two Lamps, One Window'), comet = get('Dime-Store Comet'), waltz = get('Kitchen Radio Waltz'), candle = get('Candle for the Last Bus');
const songs = {
    'lamps': lamps, 'lampsDrums': drumsOnly(lamps), 'comet': comet, 'cometDrums': drumsOnly(comet),
    'waltz': waltz, 'waltzDrums': drumsOnly(waltz), 'candleDrums': drumsOnly(candle)
};
writeFileSync(new URL('page/carnation.json', import.meta.url).pathname, JSON.stringify(songs));
console.log(Object.keys(songs).join(' '));
