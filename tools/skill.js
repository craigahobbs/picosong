// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// Generate the song-writing skill's module's text ("lib/skill.js") from the skill's file ("SKILL.md") - run it after
// changing the file: "node tools/skill.js". The file is the skill - it's written by hand, and it's published - and
// the module's function between the markers "// <generated skillLines>" and "// </generated skillLines>" is its
// Markdown text lines, without its front matter. ("node tools/skill.js <directory>" is for another checkout.)

import {readFileSync, writeFileSync} from 'node:fs';
import {argv} from 'node:process';
import {fileURLToPath} from 'node:url';


// Get a text line's JavaScript string - single-quoted, unless that would escape a quote that double quotes wouldn't
function lineString(line) {
    const text = line.replace(/\\/g, '\\\\');
    return text.includes("'") && !text.includes('"') ? `"${text}"` : `'${text.replace(/'/g, "\\'")}'`;
}


/**
 * Get the skill's module's text, with the lines of the skill's file spliced in
 *
 * @param {string} fileText - The text of the skill's file
 * @param {string} moduleText - The module's text
 * @returns {string}
 */
export function skillModule(fileText, moduleText) {
    // The skill's lines - its file's, after its front matter and the blank line that follows it
    const fileLines = fileText.trimEnd().split('\n');
    const ixFrontEnd = fileLines.indexOf('---', 1);
    if (fileLines[0] !== '---' || ixFrontEnd === -1 || fileLines[ixFrontEnd + 1] !== '') {
        throw new Error('SKILL.md has no front matter');
    }
    const lines = fileLines.slice(ixFrontEnd + 2);

    // Splice the lines into the module
    const [start, end] = ['// <generated skillLines>', '// </generated skillLines>'];
    const block = `${start}
/* simple-lint-disable max-len */
function skillLines() {
    return [
${lines.map((line) => `        ${lineString(line)}`).join(',\n')}
    ];
}
/* simple-lint-enable max-len */
${end}`;
    const [ixStart, ixEnd] = [moduleText.indexOf(start), moduleText.indexOf(end)];
    if (ixStart === -1 || ixEnd === -1) {
        throw new Error(`lib/skill.js has no "${start}" and "${end}"`);
    }
    return moduleText.slice(0, ixStart) + block + moduleText.slice(ixEnd + end.length);
}


/**
 * Write the skill's module
 *
 * @param {string[]} args - The command line's arguments
 */
export function main([directory = fileURLToPath(new URL('..', import.meta.url))]) {
    const path = `${directory}/lib/skill.js`;
    writeFileSync(path, skillModule(readFileSync(`${directory}/SKILL.md`, 'utf-8'), readFileSync(path, 'utf-8')));
}


if (import.meta.main) {
    main(argv.slice(2));
}
