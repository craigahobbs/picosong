// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// Convert a song or an album between Song Markdown and JSON - "node tools/songmd.js <in> [<out>]". A ".md" file is
// parsed and validated, and written as the model's JSON; a ".json" file is written as Song Markdown. With no "<out>",
// the result is printed. A Song Markdown file that has errors prints them, each with its line, and exits with 1.

import {albumMarkdownString, songMarkdownString} from '../lib/songMarkdownString.js';
import {findSongMarkdown, parseSongMarkdown} from '../lib/songMarkdownParser.js';
import process, {argv, stderr, stdout} from 'node:process';
import {readFileSync, writeFileSync} from 'node:fs';
import {songTypes, typeJSON} from '../lib/model.js';


/**
 * Convert a file
 *
 * @param {string[]} args - The command line's arguments
 * @param {Object} streams - "stdout" and "stderr"
 * @returns {number} The exit code
 */
export function main([inPath = null, outPath = null], {'stdout': output, 'stderr': errorOutput}) {
    if (inPath === null) {
        errorOutput.write('usage: node tools/songmd.js <song.md|song.json> [<out>]\n');
        return 2;
    }
    const text = readFileSync(inPath, 'utf-8');
    let outText;
    if (inPath.endsWith('.json')) {
        const value = JSON.parse(text);
        outText = 'songs' in value ? albumMarkdownString(value) : songMarkdownString(value);
    } else {
        const {song, album, errors} = parseSongMarkdown(findSongMarkdown(text) ?? text);
        if (errors.length) {
            errorOutput.write(`${errors.join('\n')}\n`);
            return 1;
        }
        outText = `${album !== null ? typeJSON(songTypes, 'Album', album) : typeJSON(songTypes, 'Song', song)}\n`;
    }
    if (outPath !== null) {
        writeFileSync(outPath, outText);
    } else {
        output.write(outText);
    }
    return 0;
}


if (import.meta.main) {
    process.exitCode = main(argv.slice(2), {stdout, stderr});
}
