import {readFileSync, writeFileSync} from 'node:fs';
import {validateSong} from '/Users/craighobbs/src/plunk/lib/model.js';
const album = {'songs': [
    ...JSON.parse(readFileSync('/Users/craighobbs/src/plunk/static/data/originals.json', 'utf-8')).songs,
    ...JSON.parse(readFileSync(`${process.env.HOME}/tmp/pornbread.json`, 'utf-8')).songs
]};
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
const midnight = get('Midnight Porch Blues'), slow = get('Slow Tide'), pocket = get('Pocket Change'), twist = get('The Twerkey Twist');
const incoming = get('Incoming Transmission');
const songs = {
    'egMidnight': soloAll(midnight, 'electricGuitar'), 'egTwist': soloAll(twist, 'electricGuitar'),
    'egIncoming': soloAll(incoming, 'electricGuitar'), 'mgSlow': soloAll(slow, 'mutedGuitar'), 'mgPocket': soloAll(pocket, 'mutedGuitar'),
    'midnight': midnight, 'pocket': pocket
};
writeFileSync(new URL('page/carnation.json', import.meta.url).pathname, JSON.stringify(songs));
console.log(Object.keys(songs).join(' '));
