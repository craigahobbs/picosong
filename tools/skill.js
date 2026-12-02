// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

// Write the song-writing skill's file - "node tools/skill.js <file>". It's generated from the song-writing skill's
// steps, the styles, and the song and album models, and it's published with the application ("make app").

import {readFileSync, writeFileSync} from 'node:fs';
import {Genres} from '../static/app/genres.js';
import {argv} from 'node:process';
import {skillText} from '../static/app/prompt.js';


const styles = JSON.parse(readFileSync(new URL('../static/data/styles.json', import.meta.url), 'utf-8'));
writeFileSync(argv[2], skillText(new Genres(styles)));
