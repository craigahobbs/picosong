// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {drums, instruments} from '../../lib/music.js';
import {skill, skillURL, unwrapMarkdown} from '../../lib/skill.js';
import {strict as assert} from 'node:assert';
import {formatTime} from '../../lib/model.js';
import {markdownEscape} from 'bare-script/lib/include.js';
import {parseSongMarkdown} from '../../lib/songMarkdownParser.js';
import {readFileSync} from 'node:fs';
import test from 'node:test';


// The skill's file, and the styles' data - they're published together
const skillFile = readFileSync(new URL('../../SKILL.md', import.meta.url), 'utf-8');
const styles = JSON.parse(readFileSync(new URL('../../styles.json', import.meta.url), 'utf-8'));


// Get a Markdown text's lines that aren't in a code block
function proseLines(text) {
    let isCode = false;
    return text.split('\n').filter((line) => {
        const isFence = line.startsWith('```');
        isCode = isCode !== isFence;
        return !isCode && !isFence;
    });
}


// Get the code block of a Markdown text that starts with a line
function codeBlock(text, firstLine) {
    const block = text.slice(text.indexOf(`\`\`\`\n${firstLine}\n`) + 4);
    return block.slice(0, block.indexOf('```'));
}


test('skill', () => {
    const {full, short} = skill();
    assert.deepEqual(Object.keys(skill()), ['full', 'short']);

    // The full skill is the skill's file, without its front matter - the module's text is generated from the file
    // ("node tools/skill.js")
    assert.equal(
        skillFile.startsWith('---\nname: picosong-songwriting\ndescription: Write an instrumental song or an album for picosong, '), true
    );
    const frontMatter = skillFile.slice(0, skillFile.indexOf('\n---\n', 4) + 5);
    assert.equal(skillFile, `${frontMatter}\n${full}`);
    assert.equal(
        full.startsWith('# Writing songs and albums for picosong\n\npicosong (https://github.com/craigahobbs/picosong) is a library'), true
    );
    assert.equal(full.endsWith('|\n'), true);
    assert.equal(full.length < 50000, true);

    // The short skill says where the skill is published
    assert.equal(skillURL, 'https://craigahobbs.github.io/picosong/SKILL.md');
    assert.equal(
        short, "Read picosong's song-writing skill at https://craigahobbs.github.io/picosong/SKILL.md - all of it - and follow it."
    );
});


test('skill, its sections and its steps', () => {
    const lines = proseLines(skill().full);
    assert.deepEqual(lines.filter((line) => (/^##? /).test(line)), [
        '# Writing songs and albums for picosong', '## Your reply', '## How to write a song', '## The styles', '## How to write an album',
        '## The artwork', '# The song file', '## How a song plays', '## An example song', '## An album', '## The instruments',
        '## The drums'
    ]);
    assert.deepEqual(lines.filter((line) => (/^### \d/).test(line)), [
        '### 1. Concept', '### 2. Instruments', '### 3. Rough construction', '### 4. Writing', '### 5. Review, and revise',
        '### 1. Album concept', '### 2. Album construction', '### 3. The songs'
    ]);

    // What's written is a file, if the model can create one - and it writes the notes itself
    const text = lines.join('\n');
    assert.equal(
        text.includes('If you can create a file or\n  an artifact that can be downloaded or copied, write it to one - a ".md" file'), true
    );
    assert.equal(text.includes('If you cannot create a file, reply with only the Song\n  Markdown, in one code block'), true);
    assert.equal(text.includes('- Write the notes yourself, as a composer does - never with a program that generates them.'), true);

    // What an album has yet to have isn't a model's to write - and the skill has no JSON
    assert.equal(skill().full.includes('unwritten'), false);
    assert.equal(skill().full.includes('[["'), false);
    assert.equal(skill().full.includes('~~~'), false);
});


test('skill, the instruments and the drums are the song model\'s', () => {
    const lines = skill().full.split('\n');

    // The instruments' table - a row for each instrument, in order
    const ixInstruments = lines.indexOf('| Instrument | Group | Range | Held notes | Notes | Breath | Sound |');
    assert.deepEqual(
        lines.slice(ixInstruments + 2, ixInstruments + 2 + instruments.length),
        instruments.map((instrument) => `| ${instrument.name} | ${instrument.group} | ${instrument.low} - ${instrument.high} | ` +
            `${instrument.held ? 'sound' : 'fade'} | ${instrument.notes ?? ''} | ` +
            `${'breath' in instrument ? `${instrument.breath}s` : ''} | ${markdownEscape(instrument.about)} |`)
    );
    assert.equal(lines[ixInstruments + 2 + instruments.length], '');

    // How the instruments are played - an item for each instrument whose parts a player shapes
    const played = instruments.filter((instrument) => 'played' in instrument);
    const ixPlayed = lines.indexOf('How the instruments are played:');
    assert.deepEqual(
        lines.slice(ixPlayed + 2, ixPlayed + 2 + played.length),
        played.map((instrument) => `- **${instrument.name}** is played ${instrument.played}`)
    );
    assert.equal(lines[ixPlayed + 2 + played.length], '');

    // The drums' table - a row for each drum sound, in order, and the skill's last lines
    const drumNames = Object.keys(drums);
    const ixDrums = lines.indexOf('| Drum | Sound |');
    assert.deepEqual(
        lines.slice(ixDrums + 2),
        [...drumNames.map((drumName) => `| ${drumName} | ${markdownEscape(drums[drumName].about)} |`), '']
    );
});


test('skill, the styles are the styles\' data', () => {
    const {full} = skill();
    const lines = full.split('\n');

    // The styles' index - a line for each family, of its styles' IDs, each with its tempos, its bar, and its lengths
    const ixIndex = lines.indexOf('and its typical lengths, in minutes and seconds:');
    assert.deepEqual(
        lines.slice(ixIndex + 2, ixIndex + 2 + styles.families.length),
        styles.families.map((family) => {
            const styleTexts = styles.styles.filter((style) => style.family === family.id).map(
                (style) => `${style.id} (${style.bpm[0]}-${style.bpm[1]}, ${style.beats}x${style.steps}, ` +
                    `${formatTime(style.seconds[0])}-${formatTime(style.seconds[1])})`
            );
            return `- ${family.title}: ${styleTexts.join(', ')}`;
        })
    );
    assert.equal(
        lines[ixIndex + 2].startsWith('- Rock: rockAndRoll (140-184, 4x3, 2:00-2:30), classicRock (96-140, 4x2, 3:00-4:00), '), true
    );
    assert.equal(lines[ixIndex + 2 + styles.families.length], '');

    // Where the styles' guides are published - with the skill's file
    assert.equal(full.includes(`The guides are published at ${new URL('styles.json', skillURL).href} - its "styles", by`), true);

    // The families' guides, in order
    const ixFamilies = lines.indexOf(`### ${styles.families[0].title}`);
    assert.deepEqual(
        lines.slice(ixFamilies, ixFamilies + 4 * styles.families.length),
        styles.families.flatMap((family) => [`### ${family.title}`, '', family.guide, ''])
    );
});


test('skill, its examples are Song Markdown', () => {
    const {full} = skill();

    // The example song is valid - with the artwork's example, too
    const example = codeBlock(full, '# Song: First Light');
    const artwork = codeBlock(full, '## Artwork\nbackground #fabe6e');
    const {song, errors} = parseSongMarkdown(`${example}\n${artwork}`);
    assert.deepEqual(errors, []);
    assert.equal(song.title, 'First Light');
    assert.equal(song.artwork.background.red, 250);
    assert.equal(song.artwork.shapes.length > 0, true);
});


test('skill, a request', () => {
    // A request's prompts - the short prompt is where the skill is published, the request, and how to reply
    const {full, short} = skill({'request': ' A happy song\nthat is short ', styles});
    const replyLine = 'Write the song file as a file or an artifact that I can download or copy, if you can create one. Otherwise, ' +
        'reply with only its Song Markdown, in one code block.';
    assert.equal(
        short,
        "Read picosong's song-writing skill at https://craigahobbs.github.io/picosong/SKILL.md - all of it - and follow it.\n\n" +
            `Write a song for picosong, from this request:\n\nA happy song\nthat is short\n\n${replyLine}\n`
    );

    // The full prompt is the request (as it was typed), how to reply, and the skill of a song - unwrapped, to be pasted.
    // A request that names no style has no guides.
    assert.equal(full.startsWith(
        `Write a song for picosong, from this request:\n\nA happy song\nthat is short\n\n${replyLine} ` +
            'Everything that you need to know follows.\n\n' +
            '# Writing songs and albums for picosong\n\npicosong (https://github.com/craigahobbs/picosong) is a library that plays'
    ), true);
    assert.equal(full.endsWith('|\n'), true);

    // The skill of a song has nothing of albums - how an album is written, and the album file - and all else
    const lines = skill().full.split('\n');
    const songLines = [
        ...lines.slice(0, lines.indexOf('## How to write an album')),
        ...lines.slice(lines.indexOf('## The artwork'), lines.indexOf('## An album')),
        ...lines.slice(lines.indexOf('## The instruments'))
    ];
    assert.equal(full.endsWith(`follows.\n\n${unwrapMarkdown(songLines.join('\n'))}`), true);
    assert.equal(full.includes('## How to write an album'), false);
    assert.equal(full.includes('### 1. Album concept'), false);
    assert.equal(full.includes('## An album'), false);
    assert.equal(full.includes('# Album: <title>'), false);
    assert.equal(full.includes('\n```\n\n## The instruments\n'), true);
});


test('skill, a request for an album', () => {
    // An album's prompts - the full prompt has the guides of the styles that the request names, and all of the skill
    const request = "Create a mid-60's surf-rock summer fun album with 5 songs";
    const {full, short} = skill({request, 'kind': 'album', styles});
    const replyLine = 'Write the album file as a file or an artifact that I can download or copy, if you can create one. Otherwise, ' +
        'reply with only its Song Markdown, in one code block.';
    assert.equal(
        short,
        "Read picosong's song-writing skill at https://craigahobbs.github.io/picosong/SKILL.md - all of it - and follow it.\n\n" +
            `Write an album for picosong, from this request:\n\n${request}\n\n${replyLine}\n`
    );
    assert.equal(full.startsWith(
        `Write an album for picosong, from this request:\n\n${request}\n\n${replyLine} Everything that you need to know follows.\n\n` +
            "# The guides of the request's styles\n\nThe guides of the styles that the request names - you need not read them from " +
            'where they are published:\n\n## Surf Rock\n\nRock is guitars, bass, and drums'
    ), true);
    assert.equal(full.includes('- Form (the sections\' bars are in parentheses): Intro (4), an A section (8) twice'), true);
    assert.equal(full.includes('A drum bar of 4 beats of 2 steps: `kick+hihat hihat  snare+hihat hihat  '), true);
    assert.equal(full.endsWith(`\n\n${unwrapMarkdown(skill().full)}`), true);
    assert.equal(full.includes('## How to write an album'), true);

    // Without the styles' data, the prompt has no guides - the skill's families' guides are all that it has
    const noStyles = skill({request, 'kind': 'album'});
    assert.equal(noStyles.short, short);
    assert.equal(noStyles.full.includes("# The guides of the request's styles"), false);
    assert.equal(noStyles.full.endsWith(`follows.\n\n${unwrapMarkdown(skill().full)}`), true);
});


test('skill, options that are not valid', () => {
    assert.throws(() => skill({'request': 7}), {'name': 'TypeError', 'message': 'The request option must be text'});
    assert.throws(() => skill({'request': '  '}), {'name': 'TypeError', 'message': 'The request option must be text'});
    assert.throws(
        () => skill({'request': 'A song', 'kind': 'opera'}),
        {'name': 'TypeError', 'message': 'The kind option must be "song" or "album", not "opera"'}
    );
});


test('unwrapMarkdown', () => {
    // Each paragraph and each list item is one line - code blocks, headings, and tables are as they are
    assert.equal(unwrapMarkdown([
        '# A heading',
        'A paragraph',
        'that was wrapped.',
        '',
        '- A list item',
        '  that was wrapped',
        '  - A nested item',
        '1. A numbered item',
        '> A quote',
        '',
        '| A | table |',
        '|---|---|',
        '',
        '```',
        'code that',
        '  is not unwrapped',
        '```',
        'After code'
    ].join('\n')), [
        '# A heading',
        'A paragraph that was wrapped.',
        '',
        '- A list item that was wrapped',
        '  - A nested item',
        '1. A numbered item',
        '> A quote',
        '',
        '| A | table |',
        '|---|---|',
        '',
        '```',
        'code that',
        '  is not unwrapped',
        '```',
        'After code'
    ].join('\n'));
});
