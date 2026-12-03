// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {fileName, gzipBytes, siteFiles, siteTarball, siteURL, tarFiles} from '../../static/app/site.js';
import {songTypes, typeJSON} from '../../lib/model.js';
import {strict as assert} from 'node:assert';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import {testAlbum} from './util.js';


// Get a tar archive's files - each file's name, its mode, its size, its time, and its text
function tarEntries(tar) {
    const text = (start, end) => new TextDecoder().decode(tar.subarray(start, end)).replace(/\0.*$/, '');
    const entries = [];
    let offset = 0;
    while (tar[offset] !== 0) {
        const size = Number.parseInt(text(offset + 124, offset + 136), 8);

        // The header's checksum is the sum of its bytes, with its checksum's bytes as spaces
        const header = tar.slice(offset, offset + 512);
        header.fill(32, 148, 156);
        assert.equal(Number.parseInt(text(offset + 148, offset + 156), 8), header.reduce((sum, byte) => sum + byte, 0));
        assert.equal(text(offset + 257, offset + 263), 'ustar');
        assert.equal(text(offset + 156, offset + 157), '0');
        entries.push({
            'name': text(offset, offset + 100),
            'mode': text(offset + 100, offset + 108),
            size,
            'mtime': Number.parseInt(text(offset + 136, offset + 148), 8),
            'text': text(offset + 512, offset + 512 + size)
        });
        offset += 512 + Math.ceil(size / 512) * 512;
    }
    assert.equal(tar.length, offset + 1024);
    assert.equal(tar.subarray(offset).every((byte) => byte === 0), true);
    return entries;
}


test('fileName', () => {
    assert.equal(fileName('Sea Songs'), 'sea-songs');
    assert.equal(fileName('  Brine & Boardwalk! (2) '), 'brine-boardwalk-2');
    assert.equal(fileName('???'), 'album');
    assert.equal(fileName('???', 'song'), 'song');
    assert.equal(fileName('Ça va, Zoë'), 'ca-va-zoe');

    // A long title's file name is short enough for a tar header's name - and its website's file names are, too
    const long = fileName(`${'a'.repeat(63)} b ${'c'.repeat(30)}`);
    assert.equal(long, 'a'.repeat(63));
    assert.equal(siteFiles(testAlbum('A'.repeat(100), 'One')).every((file) => new TextEncoder().encode(file.name).length < 100), true);
});


test('siteFiles', () => {
    assert.equal(siteURL, 'https://craigahobbs.github.io/plunk/');
    const album = {...testAlbum('Sea <Songs> & "More"', 'One'), 'notes': 'Songs of the "sea".\nAnd more.'};
    const files = siteFiles(album);
    assert.deepEqual(files.map((file) => file.name), [
        'sea-songs-more/README.txt', 'sea-songs-more/album.json', 'sea-songs-more/index.html'
    ]);
    assert.equal(files[1].text, `${typeJSON(songTypes, 'Album', album)}\n`);

    // What the album has yet to have isn't the website's
    const unwritten = {'concept': 'Songs of the sea', 'songs': [{'title': 'Two', 'description': 'A waltz'}]};
    assert.equal(siteFiles({...album, unwritten})[1].text, files[1].text);
    assert.equal(files[0].text.startsWith('Sea <Songs> & "More"\n\nThis is the website of the album'), true);
    assert.equal(files[2].text, `\
<!DOCTYPE html>
<html lang="en">
    <head>
        <title>Sea &lt;Songs&gt; &amp; &quot;More&quot;</title>
        <meta charset="utf-8">
        <meta name="description" content="Songs of the &quot;sea&quot;.">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <link rel="stylesheet" href="https://craigahobbs.github.io/plunk/app.css">
        <link rel="modulepreload" href="https://craigahobbs.github.io/plunk/app/app.js">
    </head>
    <body>
        <script type="module">
            import {Plunk} from "https://craigahobbs.github.io/plunk/app/app.js";
            const app = new Plunk(window, {'albumURL': 'album.json'});
            window.plunk = app;
            app.run();
        </script>
    </body>
</html>
`);

    // An album that has no notes has no description - and the application's URL can be another
    const noNotes = siteFiles({...testAlbum('Album'), 'notes': ''});
    assert.equal(noNotes[2].text.includes('<meta name="description"'), false);
    assert.equal(noNotes[2].text.includes('import {Plunk} from "https://craigahobbs.github.io/plunk/app/app.js";'), true);
});


test('tarFiles', () => {
    const long = 'x'.repeat(1000);
    const tar = tarFiles(
        [{'name': 'album/one.txt', 'text': 'One\n'}, {'name': 'album/two.txt', 'text': long}, {'name': 'empty', 'text': ''}], 1000
    );
    assert.deepEqual(tarEntries(tar), [
        {'name': 'album/one.txt', 'mode': '0000644', 'size': 4, 'mtime': 1000, 'text': 'One\n'},
        {'name': 'album/two.txt', 'mode': '0000644', 'size': 1000, 'mtime': 1000, 'text': long},
        {'name': 'empty', 'mode': '0000644', 'size': 0, 'mtime': 1000, 'text': ''}
    ]);
    assert.equal(tar.length, 512 + 512 + 512 + 1024 + 512 + 1024);
    assert.equal(tarEntries(tarFiles([{'name': 'a', 'text': 'é'}]))[0].size, 2);
});


test('siteTarball', async () => {
    const album = testAlbum('Sea Songs', 'One', 'Two');
    const blob = await siteTarball(globalThis, album, 1234.5);
    assert.equal(blob.type, 'application/gzip');
    const entries = tarEntries(new Uint8Array(gunzipSync(new Uint8Array(await blob.arrayBuffer()))));
    assert.deepEqual(entries.map((entry) => [entry.name, entry.mtime]), [
        ['sea-songs/README.txt', 1234], ['sea-songs/album.json', 1234], ['sea-songs/index.html', 1234]
    ]);
    assert.deepEqual(JSON.parse(entries[1].text), album);

    // The application's URL can be another
    const other = await siteTarball(globalThis, album, 0);
    const otherEntries = tarEntries(new Uint8Array(gunzipSync(new Uint8Array(await other.arrayBuffer()))));
    assert.equal(otherEntries[2].text.includes('https://craigahobbs.github.io/plunk/app.css'), true);
    assert.equal((await gzipBytes(globalThis, new Uint8Array(0))).type, 'application/gzip');
});
