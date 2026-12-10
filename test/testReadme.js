// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {parseSongMarkdown, songMarkdownString, songPlayability} from '../lib/index.js';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import test from 'node:test';


// The README, and the package's metadata
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf-8');
const packageJSON = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8'));


test('README, the description', () => {
    // The README's first line of text is the package's description (it's wrapped, and a sentence)
    const [, tagline] = readme.match(/^\*\*([^*]+)\.\*\*$/m);
    assert.equal(tagline.replace(/\n/g, ' '), packageJSON.description);
});


test('README, the quick start', () => {
    // The quick start is a page of three files - its package.json installs this package
    const [, packageText] = readme.match(/^```json\n([\s\S]*?)^```$/m);
    assert.deepEqual(JSON.parse(packageText), {'dependencies': {'picosong': `^${packageJSON.version}`}});

    // Its page imports the package and its dependency by their names, so it has an import map for them - and its code
    const [, page] = readme.match(/^```html\n([\s\S]*?)^```$/m);
    const [, importMap] = page.match(/<script type="importmap">([\s\S]*?)<\/script>/);
    assert.deepEqual(JSON.parse(importMap), {
        'imports': {
            'picosong': './node_modules/picosong/lib/index.js',
            'bare-script/': './node_modules/bare-script/'
        }
    });
    assert.equal(page.includes('<script type="module" src="app.js"></script>'), true);

    // Its code has a song, written in Song Markdown - a valid song, that a band could play, written as the library
    // writes it
    const [, code] = readme.match(/^```js\n([\s\S]*?)^```$/m);
    const [, text] = code.match(/parseSongMarkdown\(`\\\n([\s\S]*?)`\);/);
    const {song, album, errors} = parseSongMarkdown(text);
    assert.deepEqual(errors, []);
    assert.equal(album, null);
    assert.equal(song.title, 'Porch Light');
    assert.deepEqual(songPlayability(song), []);
    assert.equal(songMarkdownString(song), text);
});
