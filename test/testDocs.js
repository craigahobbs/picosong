// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {docsElements, docsExample, docsMarkdown, docsURL} from '../static/app/docs.js';
import {elementsText, findElements} from '../static/app/elements.js';
import {songTypes, typeJSON, validateSong} from '../lib/model.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


test('docsExample', () => {
    // The example song is a valid song, in the song model's order
    const song = JSON.parse(docsExample);
    assert.deepEqual(validateSong(song), []);
    assert.equal(song.title, 'First Light');
    assert.deepEqual(Object.keys(JSON.parse(typeJSON(songTypes, 'Song', song))), Object.keys(song));
});


test('docsMarkdown', () => {
    const lines = docsMarkdown();
    assert.equal(lines[0], '# Song and album files');
    assert.deepEqual(lines.filter((line) => line.startsWith('## ')), [
        '## How a song plays', '## An example song', '## The instruments', '## The drums', '## Reference'
    ]);

    // The example song, the instruments, and the drums
    const ixExample = lines.indexOf('~~~ json');
    assert.equal(lines.slice(ixExample + 1, lines.indexOf('~~~')).join('\n'), docsExample.trimEnd());
    assert.equal(lines.includes('| piano | Keyboards | A0 - C8 | fade | a grand piano \\- chords, bass lines, and melodies |'), true);
    assert.equal(lines.includes(
        '| organ | Keyboards | C2 - C7 | sound | a drawbar organ \\- held chords, stabs, and gospel and rock leads |'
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
        'Song and album filesA song file is a JSON object - a song model (see Song below).'
    ), true);

    // The documentation's links to its headers are the application's URLs - a header's ID is its URL's hash
    assert.equal(findElements(elements, 'href', '#header=struct-song&view=docs').length > 0, true);
    assert.equal(findElements(elements, 'id', 'header=struct-song&view=docs').length, 1);
    assert.equal(findElements(elements, 'id', 'header=how-a-song-plays&view=docs')[0].html, 'h2');

    assert.equal(docsURL('#struct-song', headerHref), '#header=struct-song&view=docs');
    assert.equal(docsURL('https://example.com/#top', headerHref), 'https://example.com/#top');

    // The element model is made once
    assert.equal(docsElements(headerHref), elements);
});
