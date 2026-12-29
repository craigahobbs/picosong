// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {originals, originalsText, testAlbum, testSong} from '../util.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {runTool, testDirectory} from './util.js';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {songMarkdownString} from '../../lib/songMarkdownString.js';
import {main as songmdMain} from '../../tools/songmd.js';
import test from 'node:test';


// Run the converter's main function
function convert(...args) {
    const output = {'stdout': '', 'stderr': ''};
    const stream = (name) => ({'write': (text) => {
        output[name] += text;
    }});
    const status = songmdMain(args, {'stdout': stream('stdout'), 'stderr': stream('stderr')});
    return {status, ...output};
}


test('songmd', (context) => {
    const directory = testDirectory(context);
    const [songPath, albumPath, markdownPath] = ['song.json', 'album.json', 'song.md'].map((name) => join(directory, name));

    // A song, from JSON to Song Markdown, and back
    const song = testSong('The Song');
    writeFileSync(songPath, JSON.stringify(song));
    assert.deepEqual(convert(songPath), {'status': 0, 'stdout': songMarkdownString(song), 'stderr': ''});
    assert.deepEqual(convert(songPath, markdownPath), {'status': 0, 'stdout': '', 'stderr': ''});
    assert.equal(readFileSync(markdownPath, 'utf-8'), songMarkdownString(song));
    const {status, stdout, stderr} = runTool('songmd.js', markdownPath);
    assert.deepEqual({status, stderr}, {'status': 0, 'stderr': ''});
    assert.deepEqual(JSON.parse(stdout), song);

    // An album
    writeFileSync(albumPath, JSON.stringify(testAlbum('The Album', 'One', 'Two')));
    writeFileSync(markdownPath, convert(albumPath).stdout);
    assert.deepEqual(JSON.parse(convert(markdownPath).stdout), testAlbum('The Album', 'One', 'Two'));
    writeFileSync(markdownPath, originalsText);
    assert.deepEqual(JSON.parse(convert(markdownPath).stdout), originals);

    // A song in a chat's answer - in its code block
    writeFileSync(markdownPath, `Here's the song:\n\n\`\`\`\n${songMarkdownString(song)}\`\`\`\n\nEnjoy!\n`);
    assert.deepEqual(JSON.parse(convert(markdownPath).stdout), song);
});


test('songmd, errors', (context) => {
    const directory = testDirectory(context);
    assert.deepEqual(convert(), {'status': 2, 'stdout': '', 'stderr': 'usage: node tools/songmd.js <song.md|song.json> [<out>]\n'});
    assert.equal(runTool('songmd.js').status, 2);

    // A song with errors prints them, each with its line, and writes nothing
    const [songPath, outPath] = ['song.md', 'song.json'].map((name) => join(directory, name));
    writeFileSync(songPath, songMarkdownString(testSong('The Song')).replace('electricPiano', 'kazoo'));
    const {status, stdout, stderr} = convert(songPath, outPath);
    assert.deepEqual({status, stdout}, {'status': 1, 'stdout': ''});
    assert.match(stderr, /^Line \d+: .*kazoo.*\n$/);
    assert.throws(() => readFileSync(outPath), {'code': 'ENOENT'});

    // A text that has no song
    writeFileSync(songPath, 'There is no song here\n');
    assert.equal(convert(songPath).status, 1);
    assert.match(convert(songPath).stderr, /^Line 1: /);
});
