// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {albumMarkdownString, songMarkdownString} from '../lib/songMarkdownString.js';
import {clickText, mockApp, mockStream, selectText, setHash, settled} from './appMock.js';
import {promptLinkText, promptText} from '../lib/prompt.js';
import {testAlbum, testArtwork, testSong} from './util.js';
import {Plunk} from '../lib/app.js';
import {strict as assert} from 'node:assert';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';


// Get the texts of the elements of a document
function selectTexts(document, selector) {
    return [...document.querySelectorAll(selector)].map((element) => element.textContent);
}


test('Plunk, the library', async () => {
    // The application's header, the library view (the built-in album and the user's albums), and the player
    const {app, window, document} = await mockApp({'albums': [testAlbum('Album', 'Three')]});
    assert.equal(app.isSite, false);
    assert.equal(window.fetched.length, 2);
    assert.equal(window.fetched[0].endsWith('/data/originals.json'), true);
    assert.equal(window.fetched[1].endsWith('/data/styles.json'), true);
    assert.equal(app.hasOllama, false);
    assert.equal(app.targetStatus('album', app.library.albums[1].album), null);
    assert.equal(document.title, 'Plunk');
    assert.equal(selectText(document, '.title'), 'Plunk3 songs on 2 albums');
    assert.deepEqual(selectTexts(document, '.tab'), ['Library', 'Sound check', 'Song format']);
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Library']);
    assert.deepEqual(selectTexts(document, '.card-title'), ['Originals', 'Album']);
    assert.equal(selectText(document, '.player'), 'Nothing is playing');
    assert.deepEqual([...document.querySelectorAll('.card')].map((card) => card.getAttribute('href')), [
        '#album=0&view=album', '#album=1&view=album'
    ]);

    // One song on one album - and no built-in album, if it can't be fetched
    const one = await mockApp({'originals': testAlbum('Originals', 'One')});
    assert.equal(selectText(one.document, '.title'), 'Plunk1 song on 1 album');
    const none = await mockApp({'originals': null});
    assert.equal(selectText(none.document, '.title'), 'Plunk0 songs on 0 albums');
    const failed = await mockApp({'resources': {'data/originals.json': () => Promise.reject(new Error('No network'))}});
    assert.equal(selectText(failed.document, '.title'), 'Plunk0 songs on 0 albums');
});


test('Plunk, views', async () => {
    const {app, window, document} = await mockApp({'hash': '#view=album&album=1', 'albums': [testAlbum('Album', 'Three')]});

    // An album's view - the library's tab is the selected tab
    assert.equal(document.title, 'Album - Plunk');
    assert.equal(selectText(document, '.album-title'), 'Album');
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Library']);
    assert.deepEqual(app.params, {'view': 'album', 'album': 1});

    // A view's state isn't the next view's
    app.setState({'notice': 'A notice', 'confirm': app.library.albums[1].album});
    assert.equal(selectText(document, '.notice'), 'A notice');
    await setHash(window, '#view=album&album=0');
    assert.equal(selectText(document, '.album-title'), 'Originals');
    assert.equal(selectText(document, '.notice'), null);
    assert.equal(app.state.confirm, null);

    // An album that isn't the library's, and a view that isn't the application's, are the library
    for (const hash of ['#view=album&album=2', '#view=album', '#view=unknown', '#other=1', '#view=create', '']) {
        await setHash(window, '#view=sounds');
        await setHash(window, hash);
        assert.deepEqual(selectTexts(document, '.card-title'), ['Originals', 'Album'], hash);
    }

    // The sound check, and the documentation - a link to one of the documentation's headers shows the header
    await setHash(window, '#view=sounds');
    assert.equal(selectText(document, '.heading'), 'Sound check');
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Sound check']);
    await setHash(window, '#view=docs');
    assert.equal(selectText(document, '.markdown h1'), 'Song and album files');
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Song format']);
    assert.deepEqual(window.scrolled, []);
    const link = [...document.querySelectorAll('.markdown a')].find((element) => element.textContent === 'Voice');
    assert.equal(link.getAttribute('href'), '#header=struct-voice&view=docs');
    await setHash(window, link.getAttribute('href'));
    assert.deepEqual(window.scrolled, ['header=struct-voice&view=docs']);
    await setHash(window, '#header=unknown&view=docs');
    assert.deepEqual(window.scrolled, ['header=struct-voice&view=docs']);
});


test('Plunk, an album\'s website', async () => {
    // An album's website is its album - it has no header, and its title is the album's
    const album = {...testAlbum('Sea Songs', 'One', 'Two'), 'artwork': testArtwork()};
    const {app, window, document} = await mockApp({
        'appOptions': {'albumURL': 'album.json'}, 'resources': {'album.json': album}, 'hash': '#song=1'
    });
    assert.equal(app.isSite, true);
    assert.deepEqual(window.fetched, ['album.json']);
    assert.equal(document.title, 'Sea Songs');
    assert.equal(document.getElementById('plunk-header').childNodes.length, 0);
    assert.equal(selectText(document, '.album-title'), 'Sea Songs');
    assert.equal(selectText(document, '.toolbar'), null);
    assert.deepEqual(selectTexts(document, '.album-actions .button'), []);
    assert.equal(window.localStorage.getItem('plunk.albums'), null);

    // Its playing song's title is its title
    clickText(document, '.button', 'Play');
    assert.equal(document.title, 'One');

    // Its albums aren't stored
    app.library.changed();
    assert.equal(window.localStorage.getItem('plunk.albums'), null);

    // An album that isn't valid, or that can't be loaded
    const notValid = await mockApp({'appOptions': {'albumURL': 'album.json'}, 'resources': {'album.json': {'title': 'Album'}}});
    assert.equal(selectText(notValid.document, '.notice'), 'The album is not valid: Required member "notes" missing');
    assert.equal(notValid.document.title, 'Plunk');
    const missing = await mockApp({'appOptions': {'albumURL': 'album.json'}});
    assert.equal(selectText(missing.document, '.notice'), 'The album is not valid: The album could not be loaded');
    await setHash(missing.window, '#song=1');
    assert.equal(selectText(missing.document, '.notice'), 'The album is not valid: The album could not be loaded');
});


test('Plunk, the player', async () => {
    const {app, window, document} = await mockApp({'hash': '#view=album&album=0'});
    const {player} = app;
    const {audio} = player;

    // Play an album - its first song is rendered, and its audio plays
    clickText(document, '.button', 'Play');
    assert.equal(document.title, 'One - Plunk');
    assert.equal(selectText(document, '.player-song'), 'One');
    assert.equal(selectText(document, '.player-album'), 'Getting ready - 0%');
    assert.equal(document.getElementById('plunk-seek').disabled, true);
    await settled();
    assert.equal(window.blobs[0].type, 'audio/wav');
    assert.equal(audio.src, 'blob:1');
    audio.listeners.play();
    assert.equal(selectText(document, '.player-album'), 'Originals - Test');
    assert.equal(selectText(document, '.song-title.playing'), 'One');
    assert.deepEqual(selectTexts(document, '.queue'), ['Up next: Two Clear']);
    assert.equal(window.navigator.mediaSession.metadata.title, 'One');

    // The playing song's time - its seek bar and its time are updated as it plays
    audio.currentTime = 2.5;
    audio.duration = 4.9;
    audio.listeners.timeupdate();
    const seek = document.getElementById('plunk-seek');
    assert.equal(seek.value, '2');
    assert.equal(seek.max, '5');
    assert.equal(selectText(document, '#plunk-time'), '0:02 / 0:04');

    // The seek bar is moved - the time is shown as it moves (the song's time doesn't move it), and the song is sought
    // when it's let go
    seek.value = '4';
    seek.dispatchEvent(new window.Event('input'));
    assert.equal(selectText(document, '#plunk-time'), '0:04 / 0:04');
    audio.listeners.timeupdate();
    assert.equal(seek.value, '4');
    assert.equal(audio.currentTime, 2.5);
    seek.dispatchEvent(new window.Event('change'));
    assert.equal(audio.currentTime, 4);
    audio.listeners.timeupdate();
    assert.equal(selectText(document, '#plunk-time'), '0:04 / 0:04');

    // The player's controls
    document.querySelector('[aria-label="Pause"]').click();
    audio.listeners.pause();
    assert.notEqual(document.querySelector('[aria-label="Play"]'), null);
    document.querySelector('[aria-label="Stop"]').click();
    assert.equal(selectText(document, '.player'), 'Nothing is playing');
    audio.listeners.timeupdate();
    assert.equal(document.title, 'Originals - Plunk');

    // A song's artwork's image is made once - a song that has no artwork has its album's
    const [{song}, {'song': two}] = app.library.songs;
    assert.equal(app.songImage(song), app.songImage(song));
    assert.equal(app.songImage(song), app.songImage(two));
    assert.equal(await app.songImage(song), null);
    two.artwork = testArtwork();
    assert.notEqual(app.songImage(song), app.songImage(two));
    assert.equal(app.songImage(two), app.songImage(two));
    app.library.albums[0].album.artwork = testArtwork();
    assert.notEqual(app.songImage(song), app.songImage(two));
    delete two.artwork;
    assert.equal(app.songImage(song), app.songImage(two));

    // Play all the songs, in order and shuffled
    await setHash(window, '');
    clickText(document, '.button', 'Play All');
    assert.deepEqual([player.song.title, ...player.queue.map((queued) => queued.title)], ['One', 'Two']);
    const {random} = Math;
    Math.random = () => 0;
    clickText(document, '.button', 'Shuffle');
    Math.random = random;
    assert.deepEqual([player.song.title, ...player.queue.map((queued) => queued.title)], ['Two', 'One']);
});


test('Plunk, read aloud and the sound check', async () => {
    const {app, window, document} = await mockApp({'hash': '#view=album&album=0'});

    // Read an album's notes aloud - the music plays under the voice
    document.querySelector('.speak').click();
    assert.equal(document.querySelector('.speak').getAttribute('aria-label'), 'Stop reading');
    assert.deepEqual(window.workers[0].posted, [{'id': 1, 'text': 'Originals.\n\nThe notes of Originals', 'voice': null}]);
    assert.equal(app.player.audio.volume, 1);
    window.workers[0].listeners.message({'data': {'id': 1, 'wav': new Uint8Array(4)}});
    assert.equal(app.player.audio.volume, 0.3);
    document.querySelector('.speak').click();
    assert.equal(app.player.audio.volume, 1);
    assert.equal(document.querySelector('.speak').getAttribute('aria-label'), 'Read aloud');

    // The sound check - its instrument is stored, and a test and a drum sound pause the playing song
    await setHash(window, '#view=sounds');
    const select = document.getElementById('plunk-instrument');
    assert.equal(select.value, 'acousticGuitar');
    select.value = 'flute';
    select.dispatchEvent(new window.Event('change'));
    assert.equal(window.sessionStorage.getItem('plunk.instrument'), 'flute');
    assert.equal(document.getElementById('plunk-instrument').value, 'flute');
    assert.deepEqual(selectTexts(document, '.sounds-button'), ['One note', 'Scale', 'Chord, together', 'Melody']);
    const pauses = () => app.player.audio.calls.filter((call) => call === 'pause').length;
    Object.assign(app.player, {'status': 'playing'});
    clickText(document, '.sounds-button', 'Melody');
    assert.equal(app.sounds.audioContext.tones.length > 0, true);
    assert.equal(pauses(), 1);
    app.sounds.audioContext.tones.length = 0;
    clickText(document, '.button', 'snare');
    assert.equal(app.sounds.audioContext.tones.length > 0, true);
    assert.equal(pauses(), 2);

    // The stored instrument is the sound check's when the application is loaded again - if it's an instrument
    for (const [stored, instrument] of [['flute', 'flute'], ['kazoo', 'acousticGuitar']]) {
        const other = await mockApp();
        other.window.sessionStorage.setItem('plunk.instrument', stored);
        const again = new Plunk(other.window);
        await again.run();
        assert.equal(again.soundsInstrument, instrument);
    }
});


test('Plunk, load and save', async () => {
    const {app, window, document} = await mockApp();
    const load = (name, text) => app.onLoad({'files': [{name, 'text': () => Promise.resolve(text)}], 'value': name});

    // Load an album file, and a song file - the song is added to the first of the user's albums
    await load('album.json', JSON.stringify(testAlbum('Album', 'Three')));
    assert.equal(selectText(document, '.notice'), 'Loaded the album Album.');
    assert.deepEqual(selectTexts(document, '.card-title'), ['Originals', 'Album']);
    const songText = () => Promise.resolve(JSON.stringify(testSong('Four')));
    const target = {'files': [{'name': 'song.json', 'text': songText}], 'value': 'song.json'};
    await app.onLoad(target);
    assert.equal(target.value, '');
    assert.equal(selectText(document, '.notice'), 'Loaded the song Four.');
    assert.deepEqual(app.library.songs.map((entry) => entry.song.title), ['One', 'Two', 'Three', 'Four']);
    assert.equal(JSON.parse(window.localStorage.getItem('plunk.albums'))[0].songs.length, 2);

    // A file that isn't an album or a song, or that isn't valid - and no file
    for (const text of ['{', '[1]', '"text"', 'null']) {
        await load('other.txt', text);
        assert.equal(selectText(document, '.notice'), 'other.txt is not an album or a song.', text);
    }
    await load('album.json', '{"title": "Album", "songs": []}');
    assert.equal(selectText(document, '.notice'), 'album.json is not a valid album: Required member "notes" missing');
    await load('song.json', '{"title": "Song"}');
    assert.equal(selectText(document, '.notice'), 'song.json is not a valid song: Required member "genre" missing');
    await app.onLoad({'files': []});
    assert.equal(app.library.albums.length, 2);

    // A model's reply that's saved as a file - it may have text around its JSON, and all of its errors are said
    const untitled = testSong('Five');
    delete untitled.title;
    untitled.form.push({'section': 'bridge'});
    await load('reply.json', `Here is the song:\n\`\`\`json\n${JSON.stringify(untitled)}\n\`\`\``);
    assert.equal(selectText(document, '.notice'), 'reply.json is not a valid song: Required member "title" missing');
    untitled.title = 'Five';
    await load('reply.json', JSON.stringify(untitled));
    assert.equal(
        selectText(document, '.notice').startsWith('reply.json is not a valid song: The form has the unknown section "bridge"'), true
    );
    untitled.sections.verse.parts.organ = untitled.sections.verse.parts.lead;
    await load('reply.json', JSON.stringify(untitled));
    assert.equal(selectText(document, '.notice').includes('; The form has the unknown section "bridge"'), true);
    untitled.form.pop();
    delete untitled.sections.verse.parts.organ;
    await load('reply.md', `Here is the song:\n\`\`\`json\n${JSON.stringify(untitled)}\n\`\`\``);
    assert.equal(selectText(document, '.notice'), 'Loaded the song Five.');
    app.library.deleteSong(app.library.songs.at(-1).song);

    // A Song Markdown file - a song, an album, a model's reply with text around it, and one that has errors
    await load('song.md', songMarkdownString(testSong('Six')));
    assert.equal(selectText(document, '.notice'), 'Loaded the song Six.');
    await load('album.md', `Here it is:\n\n\`\`\`\n${albumMarkdownString(testAlbum('Markdown', 'Seven'))}\`\`\`\n`);
    assert.equal(selectText(document, '.notice'), 'Loaded the album Markdown.');
    assert.deepEqual(selectTexts(document, '.card-title'), ['Originals', 'Album', 'Markdown']);
    await load('song.md', songMarkdownString(testSong('Eight')).replace('## Form\n', '## Form\nchorus\n'));
    assert.match(selectText(document, '.notice'), /^song\.md is not a valid song: Line \d+: The form has the unknown section "chorus"$/);
    await load('album.md', '# Album: Broken\n\n## Notes\n');
    assert.equal(
        selectText(document, '.notice'),
        'album.md is not a valid album: Line 3: Expected an album\'s "## Artwork" or a "# Song: <title>" heading, not "## Notes"'
    );
    app.library.deleteSong(app.library.songs.find((entry) => entry.song.title === 'Six').song);
    app.library.deleteAlbum(app.library.albums[2].album);

    // The load file input
    const input = document.getElementById('plunk-load');
    input.dispatchEvent(new window.Event('change'));
    await settled();
    assert.equal(app.library.albums.length, 2);

    // Save an album, and a song - a file is downloaded
    await setHash(window, '#view=album&album=1&song=3');
    clickText(document, '.album-actions .button', 'Save');
    assert.deepEqual(window.downloaded, [['album.json', `blob:${window.blobs.length}`]]);
    assert.equal(window.blobs.at(-1).type, 'application/json');
    assert.deepEqual(JSON.parse(await window.blobs.at(-1).text()), app.library.albums[1].album);
    assert.equal(document.querySelector('a[download]'), null);
    assert.equal(window.timeouts.length, 1);
    window.timeouts[0][0]();
    assert.deepEqual(window.revoked, [`blob:${window.blobs.length}`]);
    clickText(document, '.song-details .button', 'Save');
    assert.equal(window.downloaded[1][0], 'four.json');
    assert.deepEqual(JSON.parse(await window.blobs.at(-1).text()), app.library.songs[3].song);

    // Download an album's website - a tarball
    // (the tarball is compressed on another thread, so it's downloaded when it's done - not after a number of ticks)
    clickText(document, '.album-actions .button', 'Download website');
    for (let wait = 0; wait < 1000 && window.downloaded.length < 3; wait++) {
        await settled();
    }
    assert.equal(window.downloaded[2][0], 'album.tar.gz');
    const tar = gunzipSync(new Uint8Array(await window.blobs.at(-1).arrayBuffer()));
    assert.equal(new TextDecoder().decode(tar.subarray(0, 16)), 'album/README.txt');
});


test('Plunk, edit and delete', async () => {
    const {app, window, document} = await mockApp({'hash': '#view=album&album=1&song=2', 'albums': [testAlbum('Album', 'Three', 'Four')]});
    const [, , {'song': three}] = app.library.songs;
    const type = (id, value) => {
        const input = document.getElementById(id);
        input.value = value;
        input.dispatchEvent(new window.Event('input'));
    };

    // Rename a song - what's typed is kept when the application is rendered, and the input that has the focus has it
    clickText(document, '.song-details .button', 'Rename');
    assert.equal(document.getElementById('plunk-song-title').value, 'Three');
    type('plunk-song-title', 'Renamed');
    document.getElementById('plunk-song-title').focus();
    document.getElementById('plunk-song-title').setSelectionRange(2, 4);
    app.render();
    const input = document.getElementById('plunk-song-title');
    assert.equal(input.value, 'Renamed');
    assert.equal(document.activeElement, input);
    assert.deepEqual([input.selectionStart, input.selectionEnd], [2, 4]);

    // A song has a title
    type('plunk-song-title', '  ');
    clickText(document, '.song-details .button', 'Save');
    assert.equal(selectText(document, '.notice'), 'A song has a title.');
    assert.equal(document.getElementById('plunk-song-title').value, '  ');
    type('plunk-song-title', ` ${'x'.repeat(120)} `);
    clickText(document, '.song-details .button', 'Save');
    assert.equal(three.title, 'x'.repeat(100));
    assert.equal(document.getElementById('plunk-song-title'), null);
    assert.equal(selectText(document, '.notice'), null);
    assert.equal(JSON.parse(window.localStorage.getItem('plunk.albums'))[0].songs[0].title, three.title);

    // A rename that's canceled - what was typed isn't kept
    clickText(document, '.song-details .button', 'Rename');
    type('plunk-song-title', 'Canceled');
    clickText(document, '.song-details .button', 'Cancel');
    clickText(document, '.song-details .button', 'Rename');
    assert.equal(document.getElementById('plunk-song-title').value, three.title);
    clickText(document, '.song-details .button', 'Save');
    assert.equal(three.title, 'x'.repeat(100));

    // Edit an album's title and notes - an album has a title. A button that has the focus has no selection.
    const [, {album}] = app.library.albums;
    clickText(document, '.album-actions .button', 'Edit');
    type('plunk-album-title', '');
    document.getElementById('plunk-album-title').id = '';
    [...document.querySelectorAll('.button')].find((button) => button.textContent === 'Save').id = 'save';
    document.getElementById('save').focus();
    clickText(document, '.album-info .button', 'Save');
    assert.equal(selectText(document, '.notice'), 'An album has a title.');
    type('plunk-album-title', ' Edited ');
    type('plunk-album-notes', ` ${'y'.repeat(4100)} `);
    clickText(document, '.album-info .button', 'Save');
    assert.equal(album.title, 'Edited');
    assert.equal(album.notes, 'y'.repeat(4000));
    assert.equal(selectText(document, '.album-title'), 'Edited');
    clickText(document, '.album-actions .button', 'Edit');
    clickText(document, '.album-info .button', 'Cancel');
    assert.equal(selectText(document, '.album-title'), 'Edited');

    // Delete a song - it's confirmed first
    clickText(document, '.song-details .button', 'Delete');
    clickText(document, '.song-details .button', 'No');
    assert.equal(app.library.songs.length, 4);
    assert.equal(app.state.confirm, null);
    clickText(document, '.song-details .button', 'Delete');
    clickText(document, '.song-details .button', 'Yes');
    await settled();
    assert.deepEqual(app.library.songs.map((entry) => entry.song.title), ['One', 'Two', 'Four']);
    assert.equal(window.location.hash, '#album=1&view=album');
    assert.equal(document.querySelector('.song-details'), null);

    // Delete an album - its view is the library
    clickText(document, '.album-actions .button', 'Delete');
    clickText(document, '.album-actions .button', 'Yes');
    await settled();
    assert.equal(app.library.albums.length, 1);
    assert.equal(window.location.hash, '');
    assert.deepEqual(selectTexts(document, '.card-title'), ['Originals']);
});


// Type an input's text
function typeText(window, id, text) {
    const input = window.document.getElementById(id);
    input.focus();
    input.value = text;
    input.dispatchEvent(new window.Event('input', {'bubbles': true}));
}


test('Plunk, Ollama', async () => {
    // Ollama is running - the application has its create and models views
    const album = testAlbum('Album', 'Three', 'Four');
    Object.assign(album.songs[1], {'prompt': 'A shanty', 'model': 'gemma3:4b'});
    const {app, window, document} = await mockApp({'ollama': true, 'albums': [album], 'hash': '#view=create'});
    assert.deepEqual(window.fetched.slice(1).map((url) => url.replace(/^.*\/(data|api)\//, '$1/')), [
        'data/styles.json', 'api/version', 'api/tags'
    ]);
    assert.equal(app.hasOllama, true);
    assert.deepEqual(selectTexts(document, '.tab'), ['Library', 'Create', 'Models', 'Sound check', 'Song format']);
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Create']);
    assert.deepEqual(selectTexts(document, '.heading'), ['Create a song', 'The steps']);
    assert.equal(selectText(document, '#plunk-status'), '');

    // The URL's song or album is what the create view changes, or writes again - one that isn't isn't
    await setHash(window, '#view=create&song=3');
    assert.deepEqual(selectTexts(document, '.heading'), ['Change Four', 'The steps']);
    assert.equal(app.targetStatus('song', album.songs[1]), null);
    await setHash(window, '#view=create&song=3&mode=regenerate');
    assert.deepEqual(selectTexts(document, '.heading'), ['Regenerate Four', 'The steps']);
    await setHash(window, '#view=create&album=1');
    assert.deepEqual(selectTexts(document, '.heading'), ['Change the album Album', 'The steps']);
    await setHash(window, '#view=create&album=7');
    assert.deepEqual(selectTexts(document, '.heading'), ['Change the album Album', 'The steps']);
    await setHash(window, '#view=create&song=7');
    assert.deepEqual(selectTexts(document, '.heading'), ['Change the album Album', 'The steps']);

    // A new album, and a new song - the URL is the create view's
    clickText(document, '.button', 'New album');
    await settled();
    assert.equal(window.location.hash, '#view=create');
    assert.deepEqual(selectTexts(document, '.heading'), ['Create an album', 'The steps']);
    typeText(window, 'plunk-prompt', 'Sea songs');
    clickText(document, '.button', 'New song');
    assert.deepEqual(selectTexts(document, '.heading'), ['Create a song', 'The steps']);
    assert.equal(document.getElementById('plunk-prompt').value, '');

    // The models view
    await setHash(window, '#view=models');
    assert.deepEqual(selectTexts(document, '.heading'), ['Ollama models', 'Download a model']);
});


test('Plunk, an album to continue', async () => {
    // An album whose writing was interrupted - its album view says what it has yet to have, and a model continues it
    const unwritten = {'concept': 'Songs of the sea', 'songs': [{'title': 'Five', 'description': 'A waltz'}]};
    const album = {...testAlbum('Album', 'Three', 'Four'), 'prompt': 'Sea songs', unwritten};
    const {app, window, document} = await mockApp({'ollama': true, 'albums': [album], 'hash': '#view=album&album=1'});
    assert.equal(selectText(document, '.unwritten'), 'Not written yet: FiveContinueForget');
    assert.equal(document.querySelector('.unwritten a').getAttribute('href'), '#album=1&mode=continue&view=create');
    await setHash(window, '#album=1&mode=continue&view=create');
    assert.deepEqual(selectTexts(document, '.heading'), ['Continue the album Album', 'The steps']);
    assert.equal(app.creator.mode, 'continue');

    // The songs that it has yet to have are forgotten - they aren't the album's any more
    await setHash(window, '#view=album&album=1');
    clickText(document, '.button', 'Forget');
    assert.equal(selectText(document, '.unwritten'), null);
    assert.equal('unwritten' in app.library.albums[1].album, false);
    assert.equal(JSON.parse(window.localStorage.getItem('plunk.albums'))[0].unwritten ?? null, null);
});


test('Plunk, paste', async () => {
    const {app, window, document} = await mockApp();
    let clipboard = songMarkdownString(testSong('Pasted'));
    Object.defineProperty(window.navigator, 'clipboard', {'value': {
        'readText': () => (clipboard !== null ? Promise.resolve(clipboard) : Promise.reject(new Error('Not allowed')))
    }});

    // Paste a song - it's loaded as a file is
    clickText(document, '.toolbar .button', 'Paste');
    await settled();
    assert.equal(selectText(document, '.notice'), 'Loaded the song Pasted.');
    assert.equal(app.library.songs.at(-1).song.title, 'Pasted');

    // Text that isn't a song, and a clipboard that can't be read
    clipboard = 'Hello';
    clickText(document, '.toolbar .button', 'Paste');
    await settled();
    assert.equal(selectText(document, '.notice'), 'The pasted text is not an album or a song.');
    clipboard = null;
    clickText(document, '.toolbar .button', 'Paste');
    await settled();
    assert.equal(selectText(document, '.notice'), 'The clipboard could not be read - save the album or the song as a file, and load it.');
});

test('Plunk, a prompt', async () => {
    // Ollama isn't running - a song or an album is described, and its prompt is copied, for another model to write it
    const {app, window, document} = await mockApp({'styles': true, 'hash': '#view=create'});
    const copied = [];
    let canCopy = true;
    Object.defineProperty(window.navigator, 'clipboard', {'value': {
        'writeText': (text) => (canCopy ? Promise.resolve(copied.push(text)) : Promise.reject(new Error('Not allowed')))
    }});
    assert.equal(app.hasOllama, false);
    assert.deepEqual(selectTexts(document, '.tab'), ['Library', 'Create', 'Sound check', 'Song format']);
    assert.deepEqual(selectTexts(document, '.heading'), ['Create a song']);
    assert.deepEqual(selectTexts(document, '.button-copy'), ['Copy prompt', 'Copy short prompt']);

    // It has a description
    clickText(document, '.button', 'Copy prompt');
    await settled();
    assert.equal(selectText(document, '.notice'), 'Describe the song first.');
    assert.deepEqual(copied, []);

    // The prompt has all that a model needs - the request, the guides of its styles, and the song-writing skill
    typeText(window, 'plunk-prompt', ' A surf rock song ');
    clickText(document, '.button', 'Copy prompt');
    await settled();
    assert.equal(copied.length, 1);
    assert.equal(copied[0], promptText(app.genres, 'song', 'A surf rock song'));
    assert.equal(copied[0].startsWith('Write a song for Plunk, from this request:\n\nA surf rock song\n'), true);
    assert.equal(selectText(document, '.notice'), `The prompt is copied (${copied[0].length} characters) - paste it into a chat with ` +
        'a model, copy the model\'s reply, and paste it in the library (or save it as a ".md" file, and load the file).');
    assert.equal(document.getElementById('plunk-prompt').value, ' A surf rock song ');

    // An album's short prompt has where the song-writing skill is published
    clickText(document, '.button', 'New album');
    assert.deepEqual(selectTexts(document, '.heading'), ['Create an album']);
    assert.equal(selectText(document, '.notice'), null);
    clickText(document, '.button', 'Copy short prompt');
    await settled();
    assert.equal(copied[1], promptLinkText('album', 'A surf rock song'));
    assert.equal(copied[1].startsWith("Read Plunk's song-writing skill at https://craigahobbs.github.io/plunk/SKILL.md"), true);
    clickText(document, '.button', 'New song');
    assert.deepEqual(selectTexts(document, '.heading'), ['Create a song']);

    // A prompt that can't be copied is saved to a file
    canCopy = false;
    clickText(document, '.button', 'Copy prompt');
    await settled();
    assert.equal(
        selectText(document, '.notice').startsWith('The prompt could not be copied, so it is saved to a file ("plunk-prompt.md")'), true
    );
    assert.deepEqual(window.downloaded.map(([name]) => name), ['plunk-prompt.md']);
    assert.equal(window.blobs.at(-1).parts[0], copied[0]);

    // With Ollama, the create view has the prompt of what's new, too - the kind is the create view's
    const ollama = await mockApp({'ollama': true, 'hash': '#view=create'});
    Object.defineProperty(ollama.window.navigator, 'clipboard', {'value': {'writeText': (text) => Promise.resolve(copied.push(text))}});
    clickText(ollama.document, '.button', 'New album');
    typeText(ollama.window, 'plunk-prompt', 'Sea songs');
    clickText(ollama.document, '.button', 'Copy prompt');
    await settled();
    assert.equal(copied.at(-1), promptText(ollama.app.genres, 'album', 'Sea songs'));
    assert.equal(selectText(ollama.document, '.notice').startsWith('The prompt is copied ('), true);
});


test('Plunk, Ollama isn\'t found', async () => {
    // The styles can't be fetched
    const noStyles = await mockApp({'ollama': true, 'resources': {'data/styles.json': null}, 'hash': '#view=create'});
    assert.equal(noStyles.app.hasOllama, false);
    assert.deepEqual(selectTexts(noStyles.document, '.tab-selected'), ['Library']);

    // There's no built-in album - Ollama isn't asked
    const noOriginals = await mockApp({'ollama': true, 'originals': null});
    assert.equal(noOriginals.app.hasOllama, false);
    assert.equal(noOriginals.window.fetched.length, 2);

    // An album's website has no writing
    const site = await mockApp({
        'ollama': true, 'appOptions': {'albumURL': 'album.json'}, 'resources': {'album.json': testAlbum('Album', 'Three')}
    });
    assert.equal(site.app.hasOllama, false);
    assert.equal(site.window.fetched.length, 1);
});


test('Plunk, a writing', async () => {
    const stream = mockStream();
    const {app, window, document} = await mockApp({'ollama': true, 'hash': '#view=create', 'resources': {'/api/chat': stream.fetch}});

    // The time - a reply is rendered as it grows, now and then
    let now = 1000;
    app.creator.now = () => now;

    // A song has a description
    clickText(document, '.button', 'Write');
    assert.deepEqual(selectTexts(document, '.notice-line'), ['Describe the song first.']);
    assert.equal(app.creator.run, null);

    // A model writes the song - its steps, its reply as it's written, and its status, with the player
    typeText(window, 'plunk-prompt', 'A waltz');
    app.setState({'taskOpen': 0});
    clickText(document, '.button', 'Write');
    await settled();
    assert.equal(app.state.taskOpen, null);
    assert.deepEqual(selectTexts(document, '.text'), ['gemma3:4b is writing the song Stop']);
    assert.deepEqual(selectTexts(document, '.written'), ["The song's prompt: A waltz"]);
    assert.equal(selectText(document, '.status-text'), 'gemma3:4b is writing the concept');
    assert.equal(selectText(document, '.panel-header'), 'Writing the concept - 0 characters');
    assert.equal(window.localStorage.getItem('plunk.model'), 'gemma3:4b');
    now += 5000;
    stream.send({'message': {'content': '{"title"'}, 'done': false});
    await settled();
    assert.equal(selectText(document, '.panel-header'), 'Writing the concept - 8 characters');
    assert.equal(selectText(document, '.panel-text'), '{"title"');

    // The status is rendered in every view
    await setHash(window, '');
    assert.equal(selectText(document, '.panel-header'), null);
    now += 5000;
    stream.send({'message': {'content': ': "Wal'}, 'done': false});
    await settled();
    assert.equal(selectText(document, '.status-text'), 'gemma3:4b is writing the concept');
    assert.equal(app.creator.run.text, '{"title": "Wal');

    // The writing is stopped
    await setHash(window, '#view=create');
    clickText(document, '.button', 'Stop');
    await settled();
    assert.equal(app.creator.run, null);
    assert.deepEqual(selectTexts(document, '.notice-line'), ['Stopped writing.']);
    assert.equal(selectText(document, '#plunk-status'), '');
    assert.equal(selectText(document, '.status-text'), null);
});


test('Plunk, an album\'s writing', async () => {
    // A new album is one of the albums as its writing starts - the application is rendered then, before the writing's
    // first step has started
    const stream = mockStream();
    const {app, window, document} = await mockApp({'ollama': true, 'hash': '#view=create', 'resources': {'/api/chat': stream.fetch}});
    clickText(document, '.button', 'New album');
    typeText(window, 'plunk-prompt', 'Surf rock');
    clickText(document, '.button', 'Write');
    await settled();
    assert.equal(app.library.albums.length, 2);
    assert.deepEqual(selectTexts(document, '.text'), ['gemma3:4b is writing the album Stop']);
    assert.equal(selectText(document, '.status-text'), "gemma3:4b is writing the album's concept");
    assert.equal(selectText(document, '.panel-header'), "Writing the album's concept - 0 characters");
    assert.equal(app.targetStatus('album', app.library.albums[1].album), 'Writing');

    // The album is in the library, with its status
    await setHash(window, '');
    assert.deepEqual(selectTexts(document, '.card-title').length, 2);

    // A new album that's stopped before it has a song isn't kept
    app.creator.stop();
    await settled();
    assert.equal(app.library.albums.length, 1);
    assert.equal(selectText(document, '.status-text'), null);
});


test('Plunk, the models', async () => {
    const resources = {
        'models/models.json': null,
        '/api/delete': {}
    };
    const {app, window, document} = await mockApp({'ollama': true, 'hash': '#view=models', resources});
    const rowTexts = () => [...document.querySelectorAll('.steps tr')].map((row) => [...row.children].map((cell) => cell.textContent));
    assert.deepEqual(rowTexts().slice(1).map((row) => row[0]), ['embed:latest', 'gemma3:4b', 'glm:cloud']);

    // The models to download can't be listed
    clickText(document, '.button', 'List the models to download');
    assert.equal(selectTexts(document, '.text').at(-1), 'Listing the models to download...');
    await settled();
    assert.equal(selectText(document, '.notice'), 'The models to download could not be listed.');

    // The models to download
    resources['models/models.json'] = [
        {'description': 'A small model', 'downloads': 10, 'variants': [{'id': 'gemma3:4b', 'parameters': 4300000000}]},
        {'description': 'Another model', 'downloads': 20, 'variants': [{'id': 'qwen3:8b', 'parameters': 8000000000}]}
    ];
    clickText(document, '.button', 'List the models to download');
    await settled();
    assert.equal(selectText(document, '.notice'), null);
    assert.deepEqual(rowTexts().slice(4), [
        ['Model', 'Parameters', 'Description', ''],
        ['qwen3:8b', '8B', 'Another model', 'Download'],
        ['gemma3:4b', '4.3B', 'A small model', 'Downloaded']
    ]);

    // The search text
    typeText(window, 'plunk-models-search', 'small');
    assert.deepEqual(rowTexts().slice(5).map((row) => row[0]), ['gemma3:4b']);
    assert.equal(document.activeElement.id, 'plunk-models-search');
    typeText(window, 'plunk-models-search', '');

    // A model is downloaded - the download's status is rendered by itself, and one model is downloaded at a time
    let pull = mockStream();
    resources['/api/pull'] = pull.fetch;
    clickText(document, '.button', 'Download');
    await settled();
    assert.equal(selectText(document, '#plunk-pull'), 'Downloading qwen3:8b - starting ');
    pull.send({'status': 'pulling 6a07', 'completed': 1, 'total': 3});
    await settled();
    assert.equal(selectText(document, '#plunk-pull'), 'Downloading qwen3:8b - pulling 6a07 33% ');
    clickText(document, '.button', 'Download');
    assert.equal(selectText(document, '.notice'), 'qwen3:8b is being downloaded - one model is downloaded at a time.');

    // The download's status isn't rendered in another view
    await setHash(window, '');
    pull.send({'status': 'pulling 6a07', 'completed': 2, 'total': 3});
    await settled();
    assert.equal(app.models.pull.status, 'pulling 6a07 66%');
    await setHash(window, '#view=models');
    assert.equal(selectText(document, '#plunk-pull'), 'Downloading qwen3:8b - pulling 6a07 66% ');
    pull.close();
    await settled();
    assert.equal(selectText(document, '.notice'), 'Downloaded qwen3:8b.');
    assert.equal(selectText(document, '#plunk-pull'), null);

    // A download fails, and a download is stopped
    pull = mockStream();
    resources['/api/pull'] = pull.fetch;
    clickText(document, '.button', 'Download');
    await settled();
    pull.send({'error': 'No such model'});
    await settled();
    assert.equal(selectText(document, '.notice'), 'qwen3:8b was not downloaded: No such model');
    pull = mockStream();
    resources['/api/pull'] = pull.fetch;
    clickText(document, '.button', 'Download');
    await settled();
    clickText(document, '.button', 'Stop');
    await settled();
    assert.equal(selectText(document, '.notice'), 'Stopped downloading qwen3:8b.');

    // A model is deleted - its delete is confirmed
    clickText(document, '.button', 'Delete', 1);
    assert.equal(rowTexts()[2][3], 'Delete? Yes No');
    clickText(document, '.button', 'No');
    assert.equal(rowTexts()[2][3], 'Delete');
    clickText(document, '.button', 'Delete', 1);
    clickText(document, '.button', 'Yes');
    await settled();
    assert.equal(selectText(document, '.notice'), 'Deleted gemma3:4b.');
    assert.equal(window.fetched.at(-2), 'http://127.0.0.1:11434/api/delete');

    // A model isn't deleted - and a navigation clears the notice
    resources['/api/delete'] = null;
    clickText(document, '.button', 'Delete', 0);
    clickText(document, '.button', 'Yes');
    await settled();
    assert.equal(selectText(document, '.notice').startsWith('embed:latest was not deleted: '), true);
    await setHash(window, '#view=models&header=x');
    assert.equal(selectText(document, '.notice'), null);
});
