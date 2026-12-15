// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// Generate the song-writing skill's module's text ("lib/skill.js") from the skill's file ("SKILL.md") - run it after
// changing the file: "node tools/skill.js". The file is the skill - it's written by hand, and it's published - and
// the module's function between the markers "// <generated skillLines>" and "// </generated skillLines>" is its
// Markdown text lines, without its front matter.

import {readFileSync, writeFileSync} from 'node:fs';


// Get a text line's JavaScript string - single-quoted, unless that would escape a quote that double quotes wouldn't
function lineString(line) {
    const text = line.replace(/\\/g, '\\\\');
    return text.includes("'") && !text.includes('"') ? `"${text}"` : `'${text.replace(/'/g, "\\'")}'`;
}


// The skill's lines - its file's, after its front matter and the blank line that follows it
const fileLines = readFileSync(new URL('../SKILL.md', import.meta.url), 'utf-8').trimEnd().split('\n');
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
const path = new URL('../lib/skill.js', import.meta.url);
const module = readFileSync(path, 'utf-8');
const [ixStart, ixEnd] = [module.indexOf(start), module.indexOf(end)];
if (ixStart === -1 || ixEnd === -1) {
    throw new Error(`lib/skill.js has no "${start}" and "${end}"`);
}
writeFileSync(path, module.slice(0, ixStart) + block + module.slice(ixEnd + end.length));
