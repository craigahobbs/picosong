// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {
    artworkMarkdownFormat, docsElements, docsExample, docsInstruments, docsMarkdown, docsURL, songMarkdownFormat
} from '../../static/app/docs.js';
import {elementsText, findElements} from './util.js';
import {songTypes, typeJSON, validateSong} from '../../lib/model.js';
import {strict as assert} from 'node:assert';
import {parseSongMarkdown} from '../../lib/songMarkdownParser.js';
import {skill} from '../../lib/skill.js';
import test from 'node:test';


test('docsExample', () => {
    // The example song is a valid song, in the song model's order
    const song = docsExample;
    assert.deepEqual(validateSong(song), []);
    assert.equal(song.title, 'First Light');
    assert.deepEqual(Object.keys(JSON.parse(typeJSON(songTypes, 'Song', song))), Object.keys(song));
});


test('docsMarkdown', () => {
    const lines = docsMarkdown();
    assert.equal(lines[0], '# Song Markdown');
    let isCode = false;
    const headings = lines.filter((line) => {
        isCode = line.startsWith('```') ? !isCode : isCode;
        return !isCode && line.startsWith('## ');
    });
    assert.deepEqual(headings, [
        '## How a song plays', '## An example song', '## An album', '## The artwork', '## The instruments', '## The drums',
        '## Reference'
    ]);

    // It's about Song Markdown - its example song is the example song, in Song Markdown, and it has no JSON but the
    // models' reference
    const ixExample = lines.indexOf('# Song: First Light');
    const {song, errors} = parseSongMarkdown(lines.slice(ixExample, lines.indexOf('```', ixExample)).join('\n'));
    assert.deepEqual(errors, []);
    assert.deepEqual(song, docsExample);
    assert.equal(lines.some((line) => line.includes('[["') || line.startsWith('~~~')), false);
    assert.equal(lines.join('\n').includes('\n## Artwork\nbackground #fabe6e\ncircle x=50 y=46 radius=20 color=#fff0c8\n'), true);

    // Its words that are the models' types link to the types' reference - the song model is said in passing
    assert.equal(
        lines.includes('Song Markdown is a text of Plunk\'s song model ([Song](#struct-song) - see the [Reference](#reference) below).'),
        true
    );
    assert.equal(lines.some((line) => line.startsWith('- A **[section](#struct-section)** ("## verse") has its chords')), true);
    assert.equal(lines.some((line) => line.includes('A **[note](#enum-note)** is a [pitch](#enum-pitch)')), true);
    const headerIds = lines.filter((line) => line.startsWith('#')).map(
        (line) => line.replace(/^#+ /, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    );
    const linkIds = [...lines.join('\n').matchAll(/\]\(#([^)]+)\)/g)].map(([, id]) => id);
    assert.equal(linkIds.length > 20, true);
    assert.deepEqual(linkIds.filter((id) => !headerIds.includes(id)), []);

    // The instruments, and the drums
    assert.equal(lines.includes('| piano | Keyboards | A0 - C8 | fade |  |  | a grand piano \\- chords, bass lines, and melodies |'), true);
    assert.equal(lines.includes(
        '| organ | Keyboards | C2 - C7 | sound |  |  | a drawbar organ \\- held chords, stabs, and gospel and rock leads |'
    ), true);
    assert.equal(lines.includes(
        '| saxophone | Woodwinds and reeds | A2 - E6 | sound | 1 | 12s | a saxophone \\- soulful melodies, riffs, and jazz and rock and ' +
            'roll solos |'
    ), true);
    assert.equal(lines.filter((line) => line.endsWith(' |') && (line.includes('| fade |') || line.includes('| sound |'))).length, 63);
    assert.equal(lines.includes('| kick | kick |'), true);
    assert.equal(lines.includes('| kick808 | the long, deep kick of an 808 drum machine |'), true);

    // The models' reference - the song model and the types that it references, and the album model
    assert.equal(lines.includes('### struct Song'), true);
    assert.equal(lines.includes('### struct Album'), true);
    assert.equal(lines.includes('##### struct Voice'), true);
    assert.equal(lines.includes('##### enum Pitch'), true);
    assert.equal(lines.some((line) => line.includes('SongConcept')), false);
});


test('docsElements', () => {
    const headerHref = (header) => `#header=${header}&view=docs`;
    const elements = docsElements(headerHref);
    assert.equal(elements.html, 'div');
    assert.deepEqual(elements.attr, {'class': 'markdown'});
    assert.equal(elementsText(elements).startsWith(
        'Song MarkdownA song is written in Song Markdown - its chords bar by bar'
    ), true);

    // The documentation's links to its headers are the application's URLs - a header's ID is its URL's hash
    assert.equal(findElements(elements, 'href', '#header=struct-song&view=docs').length > 0, true);
    assert.equal(findElements(elements, 'id', 'header=struct-song&view=docs').length, 1);
    assert.equal(findElements(elements, 'id', 'header=how-a-song-plays&view=docs')[0].html, 'h2');

    assert.equal(docsURL('#struct-song', headerHref), '#header=struct-song&view=docs');
    assert.equal(docsURL('https://example.com/#top', headerHref), 'https://example.com/#top');

    // The code blocks are Song Markdown, highlighted as Markdown - their headings are colored
    const headings = findElements(elements, 'style', 'color: var(--barescript-color-highlight-tag);').map((span) => elementsText(span));
    assert.equal(headings.includes('# Song: First Light'), true);
    assert.equal(headings.includes('## Voices'), true);
    assert.equal(headings.includes('## Artwork'), true);

    // The element model is made once
    assert.equal(docsElements(headerHref), elements);
});


test('songMarkdownFormat', () => {
    const lines = songMarkdownFormat();
    assert.equal(lines.includes('## How a song plays'), true);
    assert.equal(lines.includes('## An album'), true);

    // The skill's guide has no reference to link to - the documentation's guide is the same text, with its links
    const text = lines.join('\n');
    assert.equal(text.includes(']('), false);
    assert.equal(songMarkdownFormat(true).join('\n').replace(/\[([^\]]+)\]\(#[^)]+\)/g, '$1'), text);

    // The guide is the text of picosong's song-writing skill's - its song file, its artwork, and its instruments and
    // its drums. The skill's file is written by hand, so a change to either is made to both.
    const {full} = skill();
    assert.equal(full.includes(`\n# The song file\n\n${text}\n\n${docsInstruments().join('\n')}\n`), true);
    assert.equal(full.includes(`\n${artworkMarkdownFormat().join('\n')}\n\n# The song file\n`), true);

    // The example song is valid Song Markdown - it's the example song
    const ixExample = lines.indexOf('# Song: First Light');
    const {song, errors} = parseSongMarkdown(lines.slice(ixExample, lines.indexOf('```', ixExample)).join('\n'));
    assert.deepEqual(errors, []);
    assert.deepEqual(song, docsExample);
});
