// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Library, albumSongsMax, albumsCheck, copyPlace, storageAlbums, storageCheck} from '../lib/library.js';
import {songTypes, typeJSON} from '../lib/model.js';
import {testAlbum, testSong, testStorage} from './util.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Get the JSON of the user's albums, as they're stored
function albumsJSON(albums) {
    return `[${albums.map((album) => typeJSON(songTypes, 'Album', album)).join(', ')}]`;
}


test('Library', () => {
    assert.equal(storageAlbums, 'plunk.albums');
    assert.equal(albumSongsMax, 16);

    // The built-in album, and the user's stored albums - a stored album that isn't valid is left out
    const originals = testAlbum('Originals', 'One', 'Two');
    const stored = [testAlbum('First', 'Three'), {'title': 'Not an album'}, testAlbum('Second', 'Four', 'Five')];
    const library = new Library(testStorage({[storageAlbums]: JSON.stringify(stored)}), originals);
    assert.deepEqual(library.albums, [
        {'album': originals, 'builtin': true},
        {'album': stored[0], 'builtin': false},
        {'album': stored[2], 'builtin': false}
    ]);
    assert.equal(library.albums[0].album, originals);

    // The songs - the albums' songs, in order
    const {songs} = library;
    assert.equal(library.songs, songs);
    assert.deepEqual(songs.map((entry) => [entry.song.title, entry.album.title, entry.builtin, entry.ixAlbum, entry.number]), [
        ['One', 'Originals', true, 0, 1],
        ['Two', 'Originals', true, 0, 2],
        ['Three', 'First', false, 1, 1],
        ['Four', 'Second', false, 2, 1],
        ['Five', 'Second', false, 2, 2]
    ]);
    assert.equal(library.songEntry(songs[3].song), songs[3]);
    assert.equal(library.songEntry(testSong('Four')), null);
    assert.equal(library.albumIndex(library.albums[2].album), 2);
    assert.equal(library.albumIndex(testAlbum('Second')), -1);
});


test('Library, nothing stored', () => {
    // No built-in album, and nothing stored - or what's stored isn't the user's albums
    for (const items of [{}, {[storageAlbums]: '{'}, {[storageAlbums]: '{"title": "Album"}'}]) {
        const library = new Library(testStorage(items));
        assert.deepEqual(library.albums, []);
        assert.deepEqual(library.songs, []);
    }
});


test('Library, albums', () => {
    const originals = testAlbum('Originals', 'One');
    const storage = testStorage();
    const library = new Library(storage, originals);
    let changes = 0;
    library.listen(() => {
        changes += 1;
    });

    // Add an album - the user's albums are stored, and the library's listeners are called
    const first = testAlbum('Album', 'Two');
    library.addAlbum(first);
    assert.deepEqual(library.albums.map((entry) => entry.album), [originals, first]);
    assert.deepEqual(storage.calls, [
        ['setItem', storageAlbums, albumsJSON([first])],
        ['setItem', storageCheck, albumsCheck(albumsJSON([first]))]
    ]);
    assert.equal(changes, 1);
    assert.deepEqual(library.songs.map((entry) => entry.song.title), ['One', 'Two']);

    // Copy an album - the copy follows the album, and its other copies
    const other = testAlbum('Other');
    library.addAlbum(other);
    const copy = testAlbum('Whatever', 'Three');
    library.copyAlbum(first, copy);
    assert.equal(copy.title, 'Album #2');
    const copy3 = testAlbum('Whatever');
    library.copyAlbum(copy, copy3);
    assert.equal(copy3.title, 'Album #3');
    assert.deepEqual(library.albums.map((entry) => entry.album), [originals, first, copy, copy3, other]);
    assert.equal(changes, 4);

    // Replace an album, and delete one
    const replaced = testAlbum('Replaced', 'Four');
    library.replaceAlbum(copy, replaced);
    library.deleteAlbum(first);
    assert.deepEqual(library.albums.map((entry) => entry.album), [originals, replaced, copy3, other]);
    assert.deepEqual(library.albums[1], {'album': replaced, 'builtin': false});
    assert.deepEqual(storage.calls.at(-2), ['setItem', storageAlbums, albumsJSON([replaced, copy3, other])]);
    assert.equal(changes, 6);

    // An album that's changed in place
    replaced.title = 'Renamed';
    library.changed();
    assert.deepEqual(storage.calls.at(-2), ['setItem', storageAlbums, albumsJSON([replaced, copy3, other])]);
    assert.equal(JSON.parse(storage.items[storageAlbums])[0].title, 'Renamed');

    // The stored albums are the library's when it's loaded again
    library.load();
    assert.deepEqual(library.albums.map((entry) => entry.album), [originals, replaced, copy3, other]);
    assert.notEqual(library.albums[1].album, replaced);
});


test('Library, songs', () => {
    const storage = testStorage();
    const library = new Library(storage, testAlbum('Originals', 'One'));

    // Add a song - the user has no albums, so it has one
    const two = testSong('Two');
    library.addSong(two);
    assert.deepEqual(library.albums.map((entry) => [entry.album.title, entry.album.notes, entry.builtin]), [
        ['Originals', 'The notes of Originals', true],
        ['My Songs', 'Songs written for Plunk.', false]
    ]);
    const three = testSong('Three');
    library.addAlbum(testAlbum('Album'));
    library.addSong(three);
    assert.deepEqual(library.songs.map((entry) => [entry.song.title, entry.album.title]), [
        ['One', 'Originals'], ['Two', 'My Songs'], ['Three', 'My Songs']
    ]);

    // Copy a song - the copy follows the song, and its other copies
    const copy = testSong('Whatever');
    library.copySong(two, copy);
    const copy3 = testSong('Whatever');
    library.copySong(copy, copy3);
    assert.deepEqual(library.songs.map((entry) => entry.song.title), ['One', 'Two', 'Two #2', 'Two #3', 'Three']);
    assert.equal(library.songEntry(copy3).number, 3);

    // Replace a song, and delete one
    const replaced = testSong('Replaced');
    library.replaceSong(copy, replaced);
    library.deleteSong(two);
    assert.deepEqual(library.songs.map((entry) => entry.song), [library.albums[0].album.songs[0], replaced, copy3, three]);
    assert.deepEqual(JSON.parse(storage.items[storageAlbums])[0].songs.map((song) => song.title), ['Replaced', 'Two #3', 'Three']);
});


test('Library, check', () => {
    // The albums that the library stored aren't validated again when they're loaded - validating a song takes a while
    assert.equal(storageCheck, 'plunk.albumsCheck');
    assert.equal(albumsCheck(''), '1-0-811c9dc5');
    assert.equal(albumsCheck('[]'), '1-2-741638a5');
    assert.notEqual(albumsCheck('[{"title": "A"}]'), albumsCheck('[{"title": "B"}]'));
    const storage = testStorage();
    const library = new Library(storage);
    library.addAlbum(testAlbum('Album', 'One'));
    assert.equal(storage.items[storageCheck], albumsCheck(storage.items[storageAlbums]));

    // Albums that the library stored, and that aren't valid now, are loaded as they are
    const notValid = '[{"title": "Not valid"}]';
    assert.deepEqual(new Library(testStorage({[storageAlbums]: notValid, [storageCheck]: albumsCheck(notValid)})).albums, [
        {'album': {'title': 'Not valid'}, 'builtin': false}
    ]);

    // Albums that were stored otherwise are validated
    assert.deepEqual(new Library(testStorage({[storageAlbums]: notValid, [storageCheck]: albumsCheck('[]')})).albums, []);
    assert.deepEqual(new Library(testStorage({[storageAlbums]: notValid})).albums, []);
    const changed = testStorage({...storage.items, [storageCheck]: 'another'});
    assert.equal(new Library(changed).albums.length, 1);
});


test('copyPlace', () => {
    assert.deepEqual(copyPlace('Song', ['Song', 'Other'], 0), {'title': 'Song #2', 'index': 1});
    assert.deepEqual(copyPlace('Song', ['Other', 'Song', 'Song #2', 'Song #7', 'Last'], 1), {'title': 'Song #8', 'index': 4});
    assert.deepEqual(copyPlace('Song #2', ['Song', 'Song #2', 'Other #9'], 1), {'title': 'Song #3', 'index': 2});
    assert.deepEqual(copyPlace('Song #2', ['Song #2', 'Other', 'Song'], 0), {'title': 'Song #3', 'index': 3});
    assert.deepEqual(copyPlace('x'.repeat(100), ['x'.repeat(100)], 0), {'title': `${'x'.repeat(90)} #2`, 'index': 1});
});
