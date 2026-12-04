// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Library, albumsCheck, storageAlbums, storageCheck} from '../../static/app/library.js';
import {songTypes, typeJSON} from '../../lib/model.js';
import {testAlbum, testSong, testStorage} from './util.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Get the JSON of the user's albums, as they're stored
function albumsJSON(albums) {
    return `[${albums.map((album) => typeJSON(songTypes, 'Album', album)).join(', ')}]`;
}


test('Library', () => {
    assert.equal(storageAlbums, 'plunk.albums');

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

    // Add more albums, and delete one
    const second = testAlbum('Second', 'Three');
    const other = testAlbum('Other');
    library.addAlbum(second);
    library.addAlbum(other);
    library.deleteAlbum(first);
    assert.deepEqual(library.albums.map((entry) => entry.album), [originals, second, other]);
    assert.deepEqual(library.albums[1], {'album': second, 'builtin': false});
    assert.equal(library.albumIndex(other), 2);
    assert.equal(library.albumIndex(first), -1);
    assert.deepEqual(storage.calls.at(-2), ['setItem', storageAlbums, albumsJSON([second, other])]);
    assert.equal(changes, 4);

    // An album that's changed in place
    second.title = 'Renamed';
    library.changed();
    assert.deepEqual(storage.calls.at(-2), ['setItem', storageAlbums, albumsJSON([second, other])]);
    assert.equal(JSON.parse(storage.items[storageAlbums])[0].title, 'Renamed');

    // The stored albums are the library's when it's loaded again
    library.load();
    assert.deepEqual(library.albums.map((entry) => entry.album), [originals, second, other]);
    assert.notEqual(library.albums[1].album, second);
});


test('Library, songs', () => {
    const storage = testStorage();
    const library = new Library(storage, testAlbum('Originals', 'One'));

    // Add a song - it's added to the album of the user's songs, which is created. It isn't added to another album.
    library.addAlbum(testAlbum('Album', 'Other'));
    const two = testSong('Two');
    library.addSong(two);
    assert.deepEqual(library.albums.map((entry) => [entry.album.title, entry.album.notes, entry.builtin]), [
        ['Originals', 'The notes of Originals', true],
        ['Album', 'The notes of Album', false],
        ['My Songs', 'Songs written for Plunk.', false]
    ]);
    const three = testSong('Three');
    library.addSong(three);
    assert.deepEqual(library.songs.map((entry) => [entry.song.title, entry.album.title]), [
        ['One', 'Originals'], ['Other', 'Album'], ['Two', 'My Songs'], ['Three', 'My Songs']
    ]);
    assert.equal(library.songEntry(three).number, 2);
    assert.equal(library.songEntry(testSong('Unknown')), null);

    // Delete a song
    library.deleteSong(two);
    assert.deepEqual(library.songs.map((entry) => entry.song.title), ['One', 'Other', 'Three']);
    assert.deepEqual(JSON.parse(storage.items[storageAlbums])[1].songs.map((song) => song.title), ['Three']);

    // An album has 16 songs at most - when the album of the user's songs is full, there's another
    for (let number = 4; number <= 18; number++) {
        library.addSong(testSong(`Song ${number}`));
    }
    assert.deepEqual(library.albums.map((entry) => [entry.album.title, entry.album.songs.length]), [
        ['Originals', 1], ['Album', 1], ['My Songs', 16]
    ]);
    library.addSong(testSong('Song 19'));
    library.addSong(testSong('Song 20'));
    assert.deepEqual(library.albums.map((entry) => [entry.album.title, entry.album.songs.length]), [
        ['Originals', 1], ['Album', 1], ['My Songs', 16], ['My Songs', 2]
    ]);

    // A built-in album that has the title isn't the user's
    const builtin = new Library(testStorage(), testAlbum('My Songs', 'One'));
    builtin.addSong(testSong('Two'));
    assert.deepEqual(builtin.albums.map((entry) => [entry.album.title, entry.album.songs.length, entry.builtin]), [
        ['My Songs', 1, true], ['My Songs', 1, false]
    ]);
});


test('Library, storage full', () => {
    // Albums that can't be stored (the browser's storage is full) are the library's until the page is closed - its
    // listeners are called, and its "storeError" says why
    const storage = testStorage();
    const {setItem} = storage;
    const full = new Error('The storage is full');
    storage.setItem = () => {
        throw full;
    };
    const library = new Library(storage, testAlbum('Originals', 'One'));
    const changes = [];
    library.listen(() => changes.push(library.storeError));
    assert.equal(library.storeError, null);
    library.addSong(testSong('Two'));
    assert.deepEqual(changes, [full]);
    assert.deepEqual(library.songs.map((entry) => entry.song.title), ['One', 'Two']);
    assert.equal(storage.items[storageAlbums], undefined);

    // ... and they're stored when there's room
    storage.setItem = setItem;
    library.changed();
    assert.deepEqual(changes, [full, null]);
    assert.deepEqual(JSON.parse(storage.items[storageAlbums]).map((album) => album.title), ['My Songs']);
});


test('Library, check', () => {
    // The albums that the library stored aren't validated again when they're loaded - validating a song takes a while
    assert.equal(storageCheck, 'plunk.albumsCheck');
    assert.equal(albumsCheck(''), '2-0-811c9dc5');
    assert.equal(albumsCheck('[]'), '2-2-741638a5');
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

