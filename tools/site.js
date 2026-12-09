// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// Generate the site's documentation that's made from the library - "make site" runs it: "node tools/site.js <directory>".
// The pages that show it are "static/"'s (a MarkdownUp page each):
//
// - "song-markdown/README.md" - Song Markdown's guide: how a song file is written, and how it plays. It's the
//   song-writing skill's own text of it (the skill's file, "SKILL.md" - its sections of the song file, the artwork, the
//   instruments, and the drums), so the two say the same thing.
// - "model/model.json" - the song and album models (Schema Markdown's type model, as JSON), which the Schema Markdown
//   documentation viewer shows

import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {argv} from 'node:process';
import {songTypes} from '../lib/model.js';


// The skill's lines
const skillLines = readFileSync(new URL('../SKILL.md', import.meta.url), 'utf-8').trimEnd().split('\n');


// Get the lines of a section of the skill - its heading's line, and its lines up to the next heading of its level or
// above (a line of a code block isn't a heading) - or, of its introduction only, up to its first subsection's heading
function sectionLines(heading, isIntroduction) {
    const level = isIntroduction ? 6 : heading.indexOf(' ');
    const lines = [];
    let isSection = false;
    let isCode = false;
    for (const line of skillLines) {
        if (line.startsWith('```')) {
            isCode = !isCode;
        } else if (!isCode && line === heading) {
            isSection = true;
        } else if (!isCode && isSection && /^#+ /.test(line) && line.indexOf(' ') <= level) {
            break;
        }
        if (isSection) {
            lines.push(line);
        }
    }
    if (!lines.length) {
        throw new Error(`SKILL.md has no section "${heading}"`);
    }
    while (lines[lines.length - 1] === '') {
        lines.pop();
    }
    return lines;
}


// Get a section's lines as a section of the guide - its heading the guide's, and its code blocks (they're Song Markdown,
// and the skill's have no language) highlighted as Markdown
function guideLines(heading, {guideHeading = heading, isIntroduction = false} = {}) {
    let isCode = false;
    return sectionLines(heading, isIntroduction).map((line, ixLine) => {
        if (line.startsWith('```')) {
            isCode = !isCode;
            return isCode && line === '```' ? '``` markdown' : line;
        }
        return ixLine === 0 ? guideHeading : line;
    });
}


// Song Markdown's guide
const modelURL = (typeName) => `../model/#var.vName='${typeName}'`;
const guide = [
    '# Song Markdown',
    '',
    '[picosong](https://github.com/craigahobbs/picosong#readme) plays songs that are written in Song Markdown - a song\'s',
    'chords bar by bar, the parts that its instruments and its drums play, and its arrangement, as a songwriter thinks of',
    'it. It\'s what an AI model writes with the [song-writing skill](../SKILL.md), and what the library reads',
    '(`parseSongMarkdown`) and writes (`songMarkdownString`, `albumMarkdownString`).',
    '',
    `Song Markdown is a text of the song model ([Song](${modelURL('Song')}) - see [the models](#the-models) below) - a`,
    'song\'s JSON is another, of the same song.',
    '',
    ...guideLines('# The song file', {'guideHeading': '## The song file', 'isIntroduction': true}),
    '',
    ...guideLines('## How a song plays'),
    '',
    ...guideLines('## An example song'),
    '',
    ...guideLines('## An album'),
    '',
    ...guideLines('## The artwork'),
    '',
    ...guideLines('## The instruments'),
    '',
    ...guideLines('## The drums'),
    '',
    '## The models',
    '',
    'A song file is read as a song model, and an album file as an album model - a JSON song file is one:',
    '',
    `- [Song](${modelURL('Song')}) - a song`,
    `- [Album](${modelURL('Album')}) - an album of songs`,
    `- [Artwork](${modelURL('Artwork')}) - a song's or an album's artwork`,
    '- [All of the models\' types](../model/)'
];


// Write the files
const [directory = null] = argv.slice(2);
if (directory === null) {
    throw new Error('usage: node tools/site.js <directory>');
}
mkdirSync(`${directory}/song-markdown`, {'recursive': true});
mkdirSync(`${directory}/model`, {'recursive': true});
writeFileSync(`${directory}/song-markdown/README.md`, `${guide.join('\n')}\n`);
writeFileSync(`${directory}/model/model.json`, `${JSON.stringify(songTypes)}\n`);
