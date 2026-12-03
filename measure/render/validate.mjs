import {validateSong} from '../../lib/model.js';
import {readFileSync} from 'node:fs';
const songs = JSON.parse(readFileSync(new URL('page/songs.json', import.meta.url), 'utf-8'));
for (const [name, song] of Object.entries(songs)) { console.log(name, validateSong(song)); }
