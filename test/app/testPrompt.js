// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {promptLinkText, promptStyles, promptText, skillFile, skillMarkdown, skillText, unwrapMarkdown} from '../../static/app/prompt.js';
import {skillTexts, stylesData} from './util.js';
import {Genres} from '../../static/app/genres.js';
import {artworkExample} from '../../static/app/docs.js';
import {strict as assert} from 'node:assert';
import {parseSongMarkdown} from '../../lib/songMarkdownParser.js';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {validateArtwork} from '../../lib/model.js';


// The genres
const genres = new Genres(stylesData);


test("the skill's texts are the texts that were recorded", () => {
    // The published skill, and the prompts of a song's and an album's request. A text that changed on purpose is
    // recorded again - "node tools/skillTexts.js".
    const recorded = JSON.parse(readFileSync(new URL('data/skill.json', import.meta.url), 'utf-8'));
    assert.deepEqual(skillTexts(), recorded);
});


test('promptStyles', () => {
    // The styles that a request names - by their titles, or by their IDs
    const ids = (description) => promptStyles(genres, description).map((style) => style.id);
    assert.deepEqual(ids("Create a mid-60's surf-rock summer fun album with 5 songs"), ['surfRock']);
    assert.deepEqual(ids('A Bossa Nova, and then some hard rock'), ['bossaNova', 'hardRock']);
    assert.deepEqual(ids('A song in the style "jazzWaltz"'), ['jazzWaltz', 'waltz']);
    assert.deepEqual(ids('A happy song for a rainy day'), []);
    assert.deepEqual(ids(''), []);

    // A word within a word isn't a style - and a request has the guides of 8 styles at most
    assert.deepEqual(ids('Skate park'), []);
    assert.equal(ids(stylesData.styles.map((style) => style.title).join(', ')).length, 8);
});


test('skillMarkdown', () => {
    const lines = skillMarkdown(genres);
    const text = lines.join('\n');
    assert.equal(skillFile, 'SKILL.md');
    let isCode = false;
    const headings = lines.filter((line) => {
        isCode = line.startsWith('```') ? !isCode : isCode;
        return !isCode && (/^##? /).test(line);
    });
    assert.deepEqual(headings, [
        '# Writing songs and albums for Plunk', '## Your reply', '## How to write a song', '## The styles', '## How to write an album',
        '## The artwork', '# The song file', '## How a song plays', '## An example song', '## An album', '## The instruments',
        '## The drums'
    ]);
    assert.equal(lines[2].startsWith('Plunk (https://craigahobbs.github.io/plunk/) is a jukebox'), true);

    // The steps of the song-writing skill, and of the album-writing skill
    assert.deepEqual(lines.filter((line) => (/^### \d/).test(line)), [
        '### 1. Concept', '### 2. Instruments', '### 3. Rough construction', '### 4. Writing', '### 5. Review, and revise',
        '### 1. Album concept', '### 2. Album construction', '### 3. The songs'
    ]);
    assert.equal(text.includes('Decide what the song is. Give it a title and a genre'), true);
    assert.equal(text.includes('Plan the album\'s songs, in order'), true);
    assert.equal(text.includes('a wind, a brass soloist, and a bass play one note at a time'), true);
    assert.equal(text.includes('- **trumpet** is played with a breath - fanfares and riffs'), true);

    // The styles' index, where their guides are published, and their families' guides
    assert.equal(text.includes('- Rock: rockAndRoll (140-184, 4x3, 2:00-2:30), '), true);
    assert.equal(text.includes('The guides are published at https://craigahobbs.github.io/plunk/data/styles.json'), true);
    assert.equal(lines.filter((line) => line.startsWith('### ')).includes('### Reggae and Caribbean'), true);
    assert.equal(text.includes('Rock is guitars, bass, and drums, played loud, simple, and together.'), true);

    // The artwork's instructions are the cover artist's, without the artist
    assert.equal(text.includes('You are the cover artist'), false);
    assert.equal(text.includes('- Choose one strong, simple image that suits the music\'s title, mood, and genre'), true);

    // The artwork's example is an artwork, and it's written in Song Markdown
    assert.deepEqual(validateArtwork(artworkExample), []);
    assert.equal(text.includes('```\n## Artwork\nbackground #fabe6e\ncircle x=50 y=46 radius=20 color=#fff0c8\n'), true);

    // What's written is a file, if the model can create one - and it writes the notes itself
    assert.equal(
        text.includes('If you can create a file or\n  an artifact that can be downloaded or copied, write it to one - a ".md" file'), true
    );
    assert.equal(text.includes('If you cannot create a file, reply with only the Song\n  Markdown, in one code block'), true);
    assert.equal(text.includes('- Write the notes yourself, as a composer does - never with a program that generates them.'), true);

    // A bar's shape is shown, and what a step decides that the file has no place for isn't the file's
    assert.equal(text.includes('A bar of 4 beats of 2 steps is `C4 -  E4 .  G4 -  . .` (8 tokens)'), true);
    assert.equal(text.includes('("seconds", "style", "key", "use", "purpose") is not in the file'), true);

    // The song file's guide is Song Markdown - its example song is valid Song Markdown, in a code block - and it has no
    // JSON
    const example = text.slice(text.indexOf('```\n# Song: First Light') + 4);
    const {song, errors} = parseSongMarkdown(example.slice(0, example.indexOf('```')));
    assert.deepEqual(errors, []);
    assert.equal(song.title, 'First Light');
    assert.equal(lines.some((line) => line.startsWith('~~~') || line === '``` json'), false);
    assert.equal(text.includes('[["'), false);
    assert.equal(text.includes('| acousticGuitar | '), true);

    // What an album has yet to have isn't a model's to write
    assert.equal(text.includes('unwritten'), false);
    assert.equal(text.length < 50000, true);

    // The application's URL
    assert.equal(skillMarkdown(genres)[2].startsWith('Plunk (https://craigahobbs.github.io/plunk/) is a jukebox'), true);

    // The skill of a song has nothing of albums - the skill of an album has all
    const songLines = skillMarkdown(genres, 'song');
    assert.equal(songLines.includes('## How to write an album'), false);
    assert.equal(songLines.includes('## An album'), false);
    assert.equal(songLines.includes('## An example song'), true);
    assert.deepEqual(skillMarkdown(genres, 'album'), skillMarkdown(genres));
});


test('skillText', () => {
    const text = skillText(genres);
    assert.equal(text.startsWith('---\nname: plunk-songwriting\ndescription: Write an instrumental song or an album for Plunk, '), true);
    assert.equal(text.includes('\n---\n\n# Writing songs and albums for Plunk\n'), true);
    assert.equal(text.endsWith('\n'), true);
    assert.equal(text.includes(skillMarkdown(genres).join('\n')), true);
    assert.equal(skillText(genres).includes('Plunk (https://craigahobbs.github.io/plunk/) is a jukebox'), true);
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


test('promptText', () => {
    // A request's prompt - the request, the guides of its styles, and the song-writing skill - unwrapped, to be pasted
    const text = promptText(genres, 'album', " Create a mid-60's surf-rock summer fun album with 5 songs ");
    assert.equal(text.startsWith(
        "Write an album for Plunk, from this request:\n\nCreate a mid-60's surf-rock summer fun album with 5 songs\n\n" +
            'Write the album file as a file or an artifact that I can download or copy, if you can create one. Otherwise, ' +
            'reply with only its Song Markdown, in one code block. Everything that you need to know follows.\n\n' +
            "# The guides of the request's styles\n\nThe guides of the styles that the request names - you need not read them from " +
            'where they are published:\n\n## Surf Rock\n\nRock is guitars, bass, and drums'
    ), true);
    assert.equal(text.includes('- Form (the sections\' bars are in parentheses): Intro (4), an A section (8) twice'), true);
    assert.equal(text.includes('A drum bar of 4 beats of 2 steps: `kick+hihat hihat  snare+hihat hihat  '), true);
    assert.equal(text.endsWith(`${unwrapMarkdown(skillMarkdown(genres).join('\n'))}\n`), true);
    assert.equal(text.includes('## How to write an album'), true);

    // A request that names no style has no guides - and its description is as it was typed
    const plain = promptText(genres, 'song', 'A happy song\nthat is short');
    assert.equal(plain.startsWith(
        'Write a song for Plunk, from this request:\n\nA happy song\nthat is short\n\n' +
            'Write the song file as a file or an artifact that I can download or copy, if you can create one. Otherwise, ' +
            'reply with only its Song Markdown, in one code block. Everything that you need to know follows.\n\n' +
            '# Writing songs and albums for Plunk\n\nPlunk (https://craigahobbs.github.io/plunk/) is a jukebox'
    ), true);
    assert.equal(plain.endsWith(`${unwrapMarkdown(skillMarkdown(genres, 'song').join('\n'))}\n`), true);
    assert.equal(plain.includes('## How to write an album'), false);
});


test('promptLinkText', () => {
    assert.equal(
        promptLinkText('song', ' A happy song '),
        "Read Plunk's song-writing skill at https://craigahobbs.github.io/plunk/SKILL.md - all of it - and follow it.\n\n" +
            'Write a song for Plunk, from this request:\n\nA happy song\n\n' +
            'Write the song file as a file or an artifact that I can download or copy, if you can create one. Otherwise, ' +
            'reply with only its Song Markdown, in one code block.\n'
    );
    assert.equal(
        promptLinkText('album', 'Sea songs'),
        "Read Plunk's song-writing skill at https://craigahobbs.github.io/plunk/SKILL.md - all of it - and follow it.\n\n" +
            'Write an album for Plunk, from this request:\n\nSea songs\n\n' +
            'Write the album file as a file or an artifact that I can download or copy, if you can create one. Otherwise, ' +
            'reply with only its Song Markdown, in one code block.\n'
    );
});
