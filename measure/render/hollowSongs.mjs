import {readFileSync, writeFileSync} from 'node:fs';
import {validateSong} from '/Users/craighobbs/src/plunk/lib/model.js';
const album = JSON.parse(readFileSync(`${process.env.HOME}/tmp/hollow-wood-low-tide.json`, 'utf-8'));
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
const moth = get('Moth in the Porch Light'), dry = get('Dry Socket');
const soloVoice = (song, voice) => {
    const s = structuredClone(song);
    const others = [...Object.keys(s.voices).filter((name) => name !== voice), ...Object.keys(s.drums ?? {})];
    s.form = s.form.map((entry) => ({...entry, 'rest': others}));
    return s;
};
const songs = {'moth': moth, 'mothBass': soloAll(moth, 'uprightBass'), 'dryLead': soloVoice(dry, 'lead'), 'dry': dry};
writeFileSync(new URL('page/carnation.json', import.meta.url).pathname, JSON.stringify(songs));
console.log(Object.keys(songs).join(' '));
