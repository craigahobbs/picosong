// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// Convert a song or an album between Song Markdown and JSON - "node tools/songmd.js <in> [<out>]". A ".md" file is
// parsed and validated, and written as the model's JSON; a ".json" file is written as Song Markdown. With no "<out>",
// the result is printed. A Song Markdown file that has errors prints them, each with its line, and exits with 1.

import {albumMarkdownString, songMarkdownString} from '../lib/songMarkdownString.js';
import {argv, exit, stderr, stdout} from 'node:process';
import {findSongMarkdown, parseSongMarkdown} from '../lib/songMarkdownParser.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {songTypes, typeJSON} from '../lib/model.js';


const [,, inPath, outPath = null] = argv;
if (inPath === undefined) {
    stderr.write('usage: node tools/songmd.js <song.md|song.json> [<out>]\n');
    exit(2);
}
const text = readFileSync(inPath, 'utf-8');
let outText;
if (inPath.endsWith('.json')) {
    const value = JSON.parse(text);
    outText = 'songs' in value ? albumMarkdownString(value) : songMarkdownString(value);
} else {
    const {song, album, errors} = parseSongMarkdown(findSongMarkdown(text) ?? text);
    if (errors.length) {
        stderr.write(`${errors.join('\n')}\n`);
        exit(1);
    }
    outText = `${album !== null ? typeJSON(songTypes, 'Album', album) : typeJSON(songTypes, 'Song', song)}\n`;
}
if (outPath !== null) {
    writeFileSync(outPath, outText);
} else {
    stdout.write(outText);
}
