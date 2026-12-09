// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Plunk, originalsFiles} from '../../static/app/app.js';
import {albumMarkdownString, songMarkdownString} from '../../lib/songMarkdownString.js';
import {clickText, mockApp, selectText, setHash, settled} from './appMock.js';
import {readFileSync, readdirSync} from 'node:fs';
import {stylesData, testAlbum, testArtwork, testSong} from './util.js';
import {strict as assert} from 'node:assert';
import {fileName} from '../../static/app/site.js';
import {gunzipSync} from 'node:zlib';
import {parseSongMarkdown} from '../../lib/songMarkdownParser.js';
import {skill} from '../../lib/skill.js';
import {songPlayability} from '../../lib/playability.js';
import test from 'node:test';


// Get the texts of the elements of a document
function selectTexts(document, selector) {
    return [...document.querySelectorAll(selector)].map((element) => element.textContent);
}


test('Plunk, the library', async () => {
    // The application's header, the library view (the user's albums), and the player
    const {app, window, document} = await mockApp({'albums': [testAlbum('Originals', 'One', 'Two'), testAlbum('Album', 'Three')]});
    assert.equal(app.isSite, false);

    // The styles' guides and the Plunk Originals are fetched together - an original that isn't found isn't shown
    assert.deepEqual(window.fetched.map((url) => url.slice(url.search(/\/(data|picosong)\//))), [
        '/picosong/styles.json', ...originalsFiles.map((file) => `/data/originals/${file}`)
    ]);
    assert.deepEqual(app.originals.map((original) => [original.url.slice(original.url.indexOf('/data/')), original.album.title]), [
        ['/data/originals/jukebox-originals.md', 'Originals']
    ]);

    // The instruments' data is loaded in the background
    assert.deepEqual(await app.loading, [{'status': 'fulfilled', 'value': undefined}]);
    assert.equal(app.appURL, new URL('../../static/', import.meta.url).href);
    assert.equal(document.title, 'Plunk');
    assert.equal(selectText(document, '.title'), 'Plunk3 songs on 2 albums');
    assert.deepEqual(selectTexts(document, '#plunk-header .tab'), ['Library', 'Playing', 'Create', 'Sound check', 'Song format']);
    assert.deepEqual(selectTexts(document, '.subnav .tab'), ['My Library', 'Plunk Originals']);
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Library', 'My Library']);
    assert.deepEqual(selectTexts(document, '.card-title'), ['Album', 'Originals']);
    assert.equal(selectText(document, '.player'), 'Nothing is playing');
    assert.deepEqual([...document.querySelectorAll('.card')].map((card) => card.getAttribute('href')), [
        '#album=1&view=album', '#album=0&view=album'
    ]);

    // One song on one album
    const one = await mockApp({'albums': [testAlbum('Originals', 'One')]});
    assert.equal(selectText(one.document, '.title'), 'Plunk1 song on 1 album');

    // The Plunk Originals that can't be fetched, or that aren't Song Markdown, aren't shown
    const none = await mockApp({'originals': []});
    assert.equal(selectText(none.document, '.title'), 'Plunk0 songs on 0 albums');
    assert.deepEqual(none.app.originals, []);
    const original = 'data/originals/jukebox-originals.md';
    const failed = await mockApp({'resources': {[original]: () => Promise.reject(new Error('No network'))}});
    assert.deepEqual(failed.app.originals, []);
    const notMarkdown = await mockApp({'resources': {[original]: '# Album: Bad\nunknown: key'}});
    assert.deepEqual(notMarkdown.app.originals, []);

    // The create view's prompts are written from the styles' guides - there's no create view if they can't be fetched
    const noStyles = await mockApp({'resources': {'picosong/styles.json': null}, 'hash': '#view=create'});
    assert.deepEqual(selectTexts(noStyles.document, '#plunk-header .tab'), ['Library', 'Playing', 'Sound check', 'Song format']);
    assert.deepEqual(selectTexts(noStyles.document, '#plunk-header .tab-selected'), ['Library']);
    const failedStyles = await mockApp({'resources': {'picosong/styles.json': () => Promise.reject(new Error('No network'))}});
    assert.equal(failedStyles.app.genres, null);
});


test('Plunk, the Plunk Originals', async () => {
    // The library is the Plunk Originals until the user has an album
    const seaSongs = {...testAlbum('Sea Songs', 'Three'), 'notes': 'The first paragraph.\n\nThe second.', 'artwork': testArtwork()};
    const {app, window, document} = await mockApp({'originals': [testAlbum('Originals', 'One', 'Two'), seaSongs]});
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Library', 'Plunk Originals']);
    assert.deepEqual(selectTexts(document, '.card-title'), ['Originals', 'Sea Songs']);

    // ... as their details
    await setHash(window, '#layout=details&view=originals');
    assert.deepEqual(selectTexts(document, '.detail-title'), ['Originals', 'Sea Songs']);
    assert.deepEqual(selectTexts(document, '.detail .card-text'), ['2 songs - 0:08', '1 song - 0:04']);
    assert.deepEqual(selectTexts(document, '.detail-notes'), ['The notes of Originals', 'The first paragraph.']);
    assert.deepEqual([...document.querySelectorAll('.detail a')].map((link) => link.getAttribute('href')), [
        '#layout=details&original=0&view=originals', '#layout=details&original=1&view=originals'
    ]);

    // An original's title adds it to the user's albums - a copy, whose URL is the original's file's, so that it's
    // shared as the original - and shows its album
    clickText(document, '.detail-title', 'Sea Songs');
    await settled();
    assert.deepEqual(app.params, {'view': 'album', 'album': 0});
    assert.equal(selectText(document, '.album-title'), 'Sea Songs');
    assert.deepEqual(app.library.albums[0].album, {...seaSongs, 'url': app.originals[1].url});
    assert.equal(app.originals[1].url.endsWith('/static/data/originals/open-windows.md'), true);
    assert.notEqual(app.library.albums[0].album, app.originals[1].album);
    assert.equal(JSON.parse(window.localStorage.getItem('plunk.albums'))[0].title, 'Sea Songs');

    // ... and an original that the user has isn't added again - its artwork shows its album
    await setHash(window, '#layout=details&view=originals');
    assert.deepEqual(selectTexts(document, '.detail .card-text'), ['2 songs - 0:08', '1 song - 0:04 - in your library']);
    document.querySelectorAll('.detail-artwork')[1].click();
    await settled();
    assert.deepEqual(app.params, {'view': 'album', 'album': 0});
    assert.equal(app.library.albums.length, 1);

    // The library is the user's albums once they have one
    await setHash(window, '');
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Library', 'My Library']);
    assert.deepEqual(selectTexts(document, '.card-title'), ['Sea Songs']);

    // An original's Song Markdown
    await setHash(window, '#original=0&view=originals');
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Library', 'Plunk Originals']);
    assert.equal(selectText(document, '.album-title'), 'Originals');
    assert.equal(selectText(document, '.song-markdown pre'), albumMarkdownString(testAlbum('Originals', 'One', 'Two')));
    assert.equal(document.querySelector('.song-markdown pre span').textContent, '# Album: Originals');
    assert.deepEqual(selectTexts(document, '.toolbar .button'), ['Open Album', 'Cancel']);
    assert.equal(document.querySelector('.toolbar a.button').getAttribute('href'), '#view=originals');
    clickText(document, '.button', 'Open Album');
    await settled();
    assert.deepEqual(app.params, {'view': 'album', 'album': 1});
    await setHash(window, '#original=0&view=originals');
    clickText(document, '.button', 'Open Album');
    await settled();
    assert.deepEqual(app.params, {'view': 'album', 'album': 1});
    assert.equal(app.library.albums.length, 2);

    // An original that isn't one is the originals
    await setHash(window, '#original=2&view=originals');
    assert.deepEqual(selectTexts(document, '.card-title'), ['Originals', 'Sea Songs']);

    // The user's library, empty
    const empty = await mockApp({'hash': '#view=library'});
    assert.deepEqual(selectTexts(empty.document, '.tab-selected'), ['Library', 'My Library']);
    assert.deepEqual(selectTexts(empty.document, '.toolbar .button'), ['Load']);
    const emptyText = selectText(empty.document, '.view .text');
    assert.equal(emptyText.startsWith('Your library is empty. Add an album from the Plunk Originals'), true);
    assert.equal(empty.document.querySelector('.view .text a').getAttribute('href'), '#view=originals');
});


test('Plunk Originals, the files', () => {
    // Each original's file is listed, and is a valid album's Song Markdown text, as Plunk writes it
    const directory = new URL('../../static/data/originals/', import.meta.url);
    assert.deepEqual(readdirSync(directory).toSorted(), originalsFiles.toSorted());
    for (const file of originalsFiles) {
        const text = readFileSync(new URL(file, directory), 'utf-8');
        const {album, errors} = parseSongMarkdown(text);
        assert.deepEqual(errors, [], file);
        assert.equal(albumMarkdownString(album), text, file);
        assert.equal(file, `${fileName(album.title)}.md`);

        // A player could play each of its songs' parts - but for Jukebox Originals', which play as MusicJukebox played them
        if (album.title !== 'Jukebox Originals') {
            for (const song of album.songs) {
                assert.deepEqual(songPlayability(song), [], `${album.title}: ${song.title}`);
            }
        }
    }
});


test('Plunk, views', async () => {
    const {app, window, document} = await mockApp({
        'hash': '#view=album&album=1', 'albums': [testAlbum('Originals', 'One', 'Two'), testAlbum('Album', 'Three')]
    });

    // An album's view - the library's tab is the selected tab
    assert.equal(document.title, 'Album - Plunk');
    assert.equal(selectText(document, '.album-title'), 'Album');
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Library']);
    assert.deepEqual(app.params, {'view': 'album', 'album': 1});

    // The album's notes fit in their lines - they have no "More" - until the window is too narrow for them
    const notes = document.querySelector('.album-notes-closed');
    assert.equal(notes.classList.contains('album-notes-fits'), true);
    Object.defineProperty(notes.querySelector('.album-notes-text'), 'scrollHeight', {'value': 100});
    window.dispatchEvent(new window.Event('resize'));
    assert.equal(notes.classList.contains('album-notes-fits'), false);

    // A view's state isn't the next view's
    app.setState({'notice': 'A notice', 'confirm': app.library.albums[1].album});
    assert.equal(selectText(document, '.notice'), 'A notice');
    await setHash(window, '#view=album&album=0');
    assert.equal(selectText(document, '.album-title'), 'Originals');
    assert.equal(selectText(document, '.notice'), null);
    assert.equal(app.state.confirm, null);

    // An album that isn't the library's, and a view that isn't the application's, are the library
    for (const hash of ['#view=album&album=2', '#view=album', '#view=unknown', '#other=1', '#view=models', '']) {
        await setHash(window, '#view=sounds');
        await setHash(window, hash);
        assert.deepEqual(selectTexts(document, '.card-title'), ['Album', 'Originals'], hash);
    }

    // The create view, the sound check, and the documentation - a link to one of the documentation's headers shows the
    // header
    // The Now Playing view - it's the player, so the player's bar isn't shown with it
    await setHash(window, '#view=playing');
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Playing']);
    assert.equal(selectText(document, '.heading'), 'Now Playing');
    assert.equal(document.getElementById('plunk-player').hidden, true);
    assert.equal(selectText(document, '.player-idle'), null);
    await setHash(window, '#view=sounds');
    assert.equal(document.getElementById('plunk-player').hidden, false);
    assert.equal(selectText(document, '.player-idle'), 'Nothing is playing');

    await setHash(window, '#view=create');
    assert.equal(selectText(document, '.heading'), 'Create a song');
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Create']);
    await setHash(window, '#view=sounds');
    assert.equal(selectText(document, '.heading'), 'Sound check');
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Sound check']);
    await setHash(window, '#view=docs');
    assert.equal(selectText(document, '.markdown h1'), 'Song Markdown');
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
    assert.equal(window.localStorage.getItem('plunk.albums'), null);

    // It says what it's made with - and its album can be downloaded, to load in Plunk
    assert.deepEqual(selectTexts(document, '.album-actions .button'), []);
    assert.equal(selectText(document, '.made').startsWith('Made with Plunk, a jukebox that writes its own songs.'), true);
    assert.equal(document.querySelector('.made a').getAttribute('href'), app.appURL);
    clickText(document, '.made .text-button', 'download it');
    assert.deepEqual(window.downloaded.map(([name]) => name), ['sea-songs.json']);
    assert.deepEqual(JSON.parse(await window.blobs.at(-1).text()), album);

    // Its album plays, and its Now Playing view is shown - its playing song's title is its title - and it closes to the
    // album
    clickText(document, '.button', 'Play');
    await settled();
    assert.equal(app.view().name, 'playing');
    assert.equal(selectText(document, '.now-title'), 'One');
    assert.equal(document.title, 'One');
    await setHash(window, '#');
    assert.equal(app.view().name, 'site');
    assert.equal(selectText(document, '.album-title'), 'Sea Songs');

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
    const {app, window, document} = await mockApp({'hash': '#view=album&album=0', 'albums': [testAlbum('Originals', 'One', 'Two')]});
    const {player} = app;

    // Play an album - its first song is rendered, and its audio plays in the application's audio output
    clickText(document, '.button', 'Play');
    assert.equal(document.title, 'One - Plunk');
    assert.equal(selectText(document, '.player-song'), 'One');
    assert.equal(selectText(document, '.player-album'), 'Getting ready - 0%');
    assert.equal(document.getElementById('plunk-seek').disabled, true);
    const {context} = app.output;
    assert.deepEqual([...app.output.holds], ['music']);
    await settled();

    // ... and the Now Playing view is shown - back to the album
    assert.deepEqual(app.params, {'view': 'playing'});
    assert.equal(selectText(document, '.now-title'), 'One');
    await setHash(window, '#view=album&album=0');
    assert.deepEqual(context.sources.map((source) => source.connections), [[app.output.music], [app.output.music]]);
    assert.equal(player.following.song.title, 'Two');
    assert.equal(selectText(document, '.player-album'), 'Originals - Test');
    assert.equal(selectText(document, '.song-title.playing'), 'One');
    assert.equal(window.navigator.mediaSession.metadata.title, 'One');

    // The playing song's time - its seek bar and its time are updated as it plays
    context.currentTime = 2.55;
    app.renderTime();
    const seek = document.getElementById('plunk-seek');
    assert.equal(seek.value, '2');
    assert.equal(seek.max, String(Math.round(player.duration)));
    assert.equal(selectText(document, '#plunk-time'), '0:02 / 0:07');

    // The seek bar is moved - the time is shown as it moves (the song's time doesn't move it), and the song is sought
    // when it's let go
    seek.value = '4';
    seek.dispatchEvent(new window.Event('input'));
    assert.equal(selectText(document, '#plunk-time'), '0:04 / 0:07');
    app.renderTime();
    assert.equal(seek.value, '4');
    assert.equal(Math.floor(player.time), 2);
    seek.focus();
    seek.dispatchEvent(new window.Event('change'));
    await settled();
    assert.equal(player.time, 4);

    // The seek bar has the focus - it has it again when the view is rendered (it has no selection)
    document.getElementById('plunk-seek').focus();
    app.render();
    assert.equal(document.activeElement.id, 'plunk-seek');
    app.renderTime();
    assert.equal(selectText(document, '#plunk-time'), '0:04 / 0:07');

    // The player's controls
    document.querySelector('[aria-label="Pause"]').click();
    assert.notEqual(document.querySelector('[aria-label="Play"]'), null);
    assert.equal(app.output.holds.size, 0);
    app.player.stop();
    assert.equal(selectText(document, '.player'), 'Nothing is playing');
    app.renderTime();
    assert.equal(document.title, 'Originals - Plunk');

    // An artwork's image is made once - a song that has no artwork has its album's, and an album that has none has a
    // sleeve of its title's colors
    const [{song}, {'song': two}] = app.library.songs;
    const [{album}] = app.library.albums;
    assert.equal(app.songImage(song), app.songImage(song));
    assert.equal(app.songImage(song), app.songImage(two));
    assert.equal(await app.songImage(song), null);
    const sleeveImage = app.songImage(song);
    album.title = 'Renamed';
    assert.notEqual(app.songImage(song), sleeveImage);
    two.artwork = testArtwork();
    assert.notEqual(app.songImage(song), app.songImage(two));
    assert.equal(app.songImage(two), app.songImage(two));
    album.artwork = {...testArtwork(), 'background': {'red': 0, 'green': 0, 'blue': 0}};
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

    // Play the songs of the library's genre
    app.library.albums[0].album.songs[1].genre = 'Swing Jazz';
    app.onHref('#genre=jazz&view=library');
    await settled();
    assert.deepEqual(app.params, {'genre': 'jazz', 'view': 'library'});
    clickText(document, '.button', 'Play All');
    assert.deepEqual([player.song.title, ...player.queue.map((queued) => queued.title)], ['Two']);
});


test('Plunk, read aloud and the sound check', async () => {
    const {app, window, document} = await mockApp({'hash': '#view=album&album=0', 'albums': [testAlbum('Originals', 'One', 'Two')]});

    // Read an album's notes aloud - the music plays under the voice
    document.querySelector('.speak').click();
    assert.equal(document.querySelector('.speak').getAttribute('aria-label'), 'Stop reading');
    assert.deepEqual(window.workers[0].posted, [
        {'id': 1, 'text': 'Originals.\n\nThe notes of Originals', 'sampleRate': 44100}
    ]);
    const {music} = app.output;
    assert.deepEqual(music.gain.events.map(([, value]) => value), [1]);
    window.workers[0].listeners.message({'data': {'id': 1, 'samples': new Float32Array(4)}});
    assert.deepEqual(music.gain.events.map(([, value]) => value), [1, 0.2]);
    document.querySelector('.speak').click();
    assert.deepEqual(music.gain.events.map(([, value]) => value), [1, 0.2, 1]);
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
    const {context} = app.output;
    await setHash(window, '#view=album&album=0');
    clickText(document, '.button', 'Play');
    await settled();
    assert.equal(app.player.status, 'playing');
    await setHash(window, '#view=sounds');
    clickText(document, '.sounds-button', 'Melody');
    assert.equal(app.player.status, 'paused');
    assert.deepEqual([...app.output.holds], ['sounds']);
    await settled();
    assert.equal(context.tones.length > 0, true);
    context.tones.length = 0;
    app.player.resume();
    clickText(document, '.button', 'snare');
    assert.equal(app.player.status, 'paused');
    await settled();
    assert.equal(context.tones.length > 0, true);

    // The stored instrument is the sound check's when the application is loaded again - if it's an instrument
    for (const [stored, instrument] of [['flute', 'flute'], ['kazoo', 'acousticGuitar']]) {
        const other = await mockApp();
        other.window.sessionStorage.setItem('plunk.instrument', stored);
        const again = new Plunk(other.window);
        await again.run();
        assert.equal(again.soundsInstrument, instrument);
    }
});


test('Plunk, storage full', async () => {
    // A song that's loaded when the browser's storage is full is the library's until the page is closed - the notice says so
    const {app, window, document} = await mockApp({'albums': [testAlbum('Originals', 'One', 'Two')]});
    const storagePrototype = window.Storage.prototype;
    const {setItem} = storagePrototype;
    storagePrototype.setItem = () => {
        throw new window.DOMException('The quota has been exceeded', 'QuotaExceededError');
    };
    await app.onLoad({'files': [{'name': 'song.json', 'text': () => Promise.resolve(JSON.stringify(testSong('Four')))}], 'value': ''});
    const storeNotice = 'The library can\'t be saved - the browser\'s storage is full. Delete an album to make room - what\'s ' +
        'changed is lost when the page is closed.';
    const notices = () => [...document.querySelectorAll('.notice')].map((element) => element.textContent);
    assert.deepEqual(notices(), ["Loaded the song Four. It's in the album My Songs. Play Open album", storeNotice]);
    assert.deepEqual(app.library.songs.map((entry) => entry.song.title), ['One', 'Two', 'Four']);

    // ... it's said in the views that have notices, for as long as the library can't be saved
    await setHash(window, '#view=create');
    assert.deepEqual(notices(), [storeNotice]);

    // ... and the library is saved when there's room
    storagePrototype.setItem = setItem;
    app.library.changed();
    assert.equal(app.library.storeError, null);
    assert.deepEqual(notices(), []);
    assert.equal(JSON.parse(window.localStorage.getItem('plunk.albums'))[1].songs[0].title, 'Four');
});


test('Plunk, load and save', async () => {
    const {app, window, document} = await mockApp({'albums': [testAlbum('Originals', 'One', 'Two')]});
    const load = (name, text) => app.onLoad({'files': [{name, 'text': () => Promise.resolve(text)}], 'value': name});

    // Load an album file, and a song file - the song is added to the first of the user's albums
    await load('album.json', JSON.stringify(testAlbum('Album', 'Three')));
    assert.equal(selectText(document, '.notice'), 'Loaded the album Album. Play Open album');
    assert.deepEqual(selectTexts(document, '.card-title'), ['Album', 'Originals']);
    const songText = () => Promise.resolve(JSON.stringify(testSong('Four')));
    const target = {'files': [{'name': 'song.json', 'text': songText}], 'value': 'song.json'};
    await app.onLoad(target);
    assert.equal(target.value, '');
    assert.equal(selectText(document, '.notice'), "Loaded the song Four. It's in the album My Songs. Play Open album");
    assert.deepEqual(selectTexts(document, '.card-title'), ['Album', 'My Songs', 'Originals']);
    assert.deepEqual(app.library.songs.map((entry) => [entry.song.title, entry.album.title]), [
        ['One', 'Originals'], ['Two', 'Originals'], ['Three', 'Album'], ['Four', 'My Songs']
    ]);
    assert.deepEqual(JSON.parse(window.localStorage.getItem('plunk.albums')).map((album) => album.songs.length), [2, 1, 1]);
    assert.equal(document.querySelector('.notice a').getAttribute('href'), '#album=2&song=3&view=album');

    // A file that isn't an album or a song, or that isn't valid - and no file
    for (const text of ['', '[1]', '"text"', 'null', 'I cannot do that.']) {
        await load('other.txt', text);
        assert.equal(selectText(document, '.notice'), 'other.txt is not an album or a song.', text);
        assert.equal(app.state.errors, null);
    }
    await load('album.json', '{"title": "Album", "songs": []}');
    assert.equal(selectText(document, '.notice'), 'album.json is not a valid album: Required member "notes" missing Copy Errors');
    await load('song.json', '{"title": "Song"}');
    assert.equal(selectText(document, '.notice'), 'song.json is not a valid song: Required member "genre" missing Copy Errors');
    await app.onLoad({'files': []});
    assert.equal(app.library.albums.length, 3);

    // A Song Markdown file - a song, an album in a model's reply (with text around it), and ones that have errors, each
    // with its line
    await load('song.md', songMarkdownString(testSong('Markdown Song')));
    assert.equal(selectText(document, '.notice'), "Loaded the song Markdown Song. It's in the album My Songs. Play Open album");
    await load('album.md', `Here it is:\n\n\`\`\`\n${albumMarkdownString(testAlbum('Markdown', 'Markdown Two'))}\`\`\`\n`);
    assert.equal(selectText(document, '.notice'), 'Loaded the album Markdown. Play Open album');
    assert.deepEqual(selectTexts(document, '.card-title'), ['Album', 'Markdown', 'My Songs', 'Originals']);
    await load('song.md', songMarkdownString(testSong('Eight')).replace('## Form\n', '## Form\nchorus\n'));
    assert.match(selectText(document, '.notice'), /^song\.md is not a valid song: Line \d+: .*"chorus".* Copy Errors$/);
    assert.match(app.state.errors, /^Plunk can't load the song - correct this error, and write the complete, corrected song file again:/);
    await load('album.md', '# Album: Broken\n\n## Notes\n');
    assert.match(selectText(document, '.notice'), /^album\.md is not a valid album: Line 3: .* Copy Errors$/);

    // A JSON reply after a Song Markdown heading - its JSON is loaded, if it's valid
    await load('reply.md', `# Song: Heading\n\n\`\`\`json\n${JSON.stringify(testSong('Nine'))}\n\`\`\`\n`);
    assert.equal(selectText(document, '.notice'), "Loaded the song Nine. It's in the album My Songs. Play Open album");

    // A song that a player couldn't play is loaded - and what to revise is said, and is the errors to copy
    const unplayable = (title, part) => [
        `# Song: ${title}`, 'genre: Test', 'bpm: 60', 'beatsPerBar: 4', 'stepsPerBeat: 2', '',
        '## Voices', 'flute: flute 0.8', '', '## verse', 'chords: C | C', part, '', '## Form', 'verse', ''
    ].join('\n');
    await load('flute.md', unplayable('Low Flute', 'flute:  G3 - - -  - - . .'));
    assert.equal(
        selectText(document, '.notice'),
        "Loaded the song Low Flute. A player couldn't play one of its parts as written - \"Copy Errors\" asks the model to " +
            "revise it. Copy Errors It's in the album My Songs. Play Open album"
    );
    assert.equal(app.state.errors, [
        "Plunk loaded the song, but a player couldn't play this part as written - revise it as the instrument's player would " +
            'play it, and write the complete, revised song file again:',
        '',
        '- In "verse", flute (flute) plays G3, below its range (C4 to C7) - write them an octave higher',
        ''
    ].join('\n'));
    await load('flutes.md', [
        '# Album: Flutes', '', 'Flutes.', '',
        unplayable('Low', 'flute:  G3 - - -  - - . .'),
        unplayable('Chord', 'flute:  C5+E5 - - -  - - . .')
    ].join('\n'));
    assert.equal(
        selectText(document, '.notice'),
        'Loaded the album Flutes. A player couldn\'t play 2 of its parts as written - "Copy Errors" asks the model to revise ' +
            'them. Copy Errors Play Open album'
    );
    assert.equal(app.state.errors, [
        "Plunk loaded the album, but a player couldn't play these parts as written - revise them as the instrument's player " +
            'would play them, and write the complete, revised album file again:',
        '',
        '- Low: In "verse", flute (flute) plays G3, below its range (C4 to C7) - write them an octave higher',
        '- Chord: In "verse", flute (flute) plays 2 notes at a step (C5+E5) - its player plays at most one note at a step',
        ''
    ].join('\n'));
    await load('reply.md', '# Song: Heading\n\n```json\n{"title": "Ten"}\n```\n');
    assert.match(selectText(document, '.notice'), /^reply\.md is not a valid song: Line 1: The song "Heading" has no "genre" key/);
    app.library.deleteSong(app.library.songs.find((entry) => entry.song.title === 'Nine').song);
    app.library.deleteSong(app.library.songs.find((entry) => entry.song.title === 'Markdown Song').song);
    app.library.deleteSong(app.library.songs.find((entry) => entry.song.title === 'Low Flute').song);
    app.library.deleteAlbum(app.library.albums.find((album) => album.album.title === 'Flutes').album);
    app.library.deleteAlbum(app.library.albums[3].album);
    assert.deepEqual(selectTexts(document, '.card-title'), ['Album', 'My Songs', 'Originals']);

    // A file whose JSON object isn't JSON - the error says where
    await load('cut.json', 'The song:\n{"title": "Song", "voices": {"lead": {');
    assert.equal(
        selectText(document, '.notice'),
        'cut.json is not an album or a song: The reply is not JSON - these 3 are never closed: the object, the object "voices", ' +
            'the object "lead". Close each where it ends. Copy Errors'
    );
    assert.equal(
        app.state.errors.startsWith("Plunk can't load the reply - correct this error, and write the complete, corrected file again:"), true
    );

    // A model's reply that's saved as a file - it may have text around its JSON, and all of its errors are said
    const untitled = testSong('Five');
    delete untitled.title;
    untitled.form.push({'section': 'bridge'});
    await load('reply.json', `Here is the song:\n\`\`\`json\n${JSON.stringify(untitled)}\n\`\`\``);
    assert.equal(selectText(document, '.notice'), 'reply.json is not a valid song: Required member "title" missing Copy Errors');
    untitled.title = 'Five';
    await load('reply.json', JSON.stringify(untitled));
    assert.equal(
        selectText(document, '.notice').startsWith('reply.json is not a valid song: The form has the unknown section "bridge"'), true
    );
    untitled.sections.verse.parts.organ = untitled.sections.verse.parts.lead;
    await load('reply.json', JSON.stringify(untitled));
    assert.equal(selectText(document, '.notice').includes('; The form has the unknown section "bridge"'), true);

    // Its errors are copied, for the model that wrote it to correct - one to a line
    const errorLines = app.state.errors.split('\n');
    assert.equal(errorLines[0], "Plunk can't load the song - correct these errors, and write the complete, corrected song file again:");
    assert.equal(errorLines.length > 4, true);
    assert.equal(errorLines.includes('- The form has the unknown section "bridge"'), true);
    clickText(document, '.notice .button', 'Copy Errors');
    await settled();
    assert.equal(selectText(document, '.notice').startsWith(`The errors could not be copied: ${errorLines[0]}`), true);
    assert.equal(app.state.errors, null);
    await load('reply.json', JSON.stringify(untitled));
    const copied = [];
    Object.defineProperty(window.navigator, 'clipboard', {'value': {'writeText': (text) => Promise.resolve(copied.push(text))}});
    clickText(document, '.notice .button', 'Copy Errors');
    await settled();
    assert.deepEqual(copied, [errorLines.join('\n')]);
    assert.equal(
        selectText(document, '.notice'),
        'The errors are copied - paste them into the chat with the model, and load its corrected reply.'
    );
    untitled.form.pop();
    delete untitled.sections.verse.parts.organ;
    await load('reply.md', `Here is the song:\n\`\`\`json\n${JSON.stringify(untitled)}\n\`\`\``);
    assert.equal(selectText(document, '.notice'), "Loaded the song Five. It's in the album My Songs. Play Open album");
    assert.equal(app.state.loaded, app.library.songs.at(-1).song);
    app.library.deleteSong(app.library.songs.at(-1).song);

    // A model's reply whose brackets don't match is repaired - and the notice says so
    const text = JSON.stringify(testSong('Six'));
    assert.equal(text.includes('[["-"]]]]}'), true);
    await load('reply.json', text.replace('[["-"]]]]}', '[["-"]]]]]}'));
    assert.equal(
        selectText(document, '.notice'),
        "Loaded the song Six. Its JSON was repaired - brackets that do not match. It's in the album My Songs. Play Open album"
    );
    assert.deepEqual(app.library.songs.at(-1).song, testSong('Six'));
    app.library.deleteSong(app.library.songs.at(-1).song);

    // The load file input
    const input = document.getElementById('plunk-load');
    input.dispatchEvent(new window.Event('change'));
    await settled();
    assert.equal(app.library.albums.length, 3);

    // Save an album, and a song - a file is downloaded
    await setHash(window, '#view=album&album=2&song=3');
    clickText(document, '.album-actions .button', 'Save');
    assert.deepEqual(window.downloaded, [['my-songs.json', `blob:${window.blobs.length}`]]);
    assert.equal(window.blobs.at(-1).type, 'application/json');
    assert.deepEqual(JSON.parse(await window.blobs.at(-1).text()), app.library.albums[2].album);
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
    assert.equal(window.downloaded[2][0], 'my-songs.tar.gz');
    const tar = gunzipSync(new Uint8Array(await window.blobs.at(-1).arrayBuffer()));
    assert.equal(new TextDecoder().decode(tar.subarray(0, 19)), 'my-songs/README.txt');
});


test('Plunk, edit and delete', async () => {
    const {app, window, document} = await mockApp({
        'hash': '#view=album&album=1&song=2', 'albums': [testAlbum('Originals', 'One', 'Two'), testAlbum('Album', 'Three', 'Four')]
    });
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
    assert.equal(JSON.parse(window.localStorage.getItem('plunk.albums'))[1].songs[0].title, three.title);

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

    // An album's URL - its published file's, which it's shared by - is a web address, and it's removed when it's cleared
    assert.deepEqual(selectTexts(document, '.album-actions .button').includes('Share'), false);
    clickText(document, '.album-actions .button', 'Edit');
    type('plunk-album-url', 'not a URL');
    clickText(document, '.album-info .button', 'Save');
    assert.equal(selectText(document, '.notice'), 'An album\'s URL is a web address - "https://..." - of its published file.');
    assert.equal('url' in album, false);
    type('plunk-album-url', ' https://example.com/album.md ');
    clickText(document, '.album-info .button', 'Save');
    assert.equal(album.url, 'https://example.com/album.md');
    assert.deepEqual(selectTexts(document, '.album-actions .button').includes('Share'), true);
    clickText(document, '.album-actions .button', 'Edit');
    assert.equal(document.getElementById('plunk-album-url').value, 'https://example.com/album.md');
    type('plunk-album-url', '');
    clickText(document, '.album-info .button', 'Save');
    assert.equal('url' in album, false);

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


test('Plunk, a shared album', async () => {
    // An album whose file is published (its URL) has its "Share" - its share link is copied
    const shared = {...testAlbum('Shared', 'One'), 'url': 'https://example.com/shared.md'};
    const clipboard = [];
    const {app, window, document} = await mockApp({'hash': '#view=album&album=0', 'albums': [shared], clipboard});
    clickText(document, '.album-actions .button', 'Share');
    await settled();
    assert.deepEqual(clipboard, [`${app.appURL}#url=https%3A%2F%2Fexample.com%2Fshared.md`]);
    assert.equal(
        selectText(document, '.notice'),
        'Copied the share link of Shared - whoever opens it has the album in their library.'
    );

    // A link that can't be copied is the notice's
    const noClipboard = await mockApp({'hash': '#view=album&album=0', 'albums': [shared]});
    clickText(noClipboard.document, '.album-actions .button', 'Share');
    await settled();
    assert.equal(
        selectText(noClipboard.document, '.notice'),
        `The share link of Shared: ${noClipboard.app.appURL}#url=https%3A%2F%2Fexample.com%2Fshared.md`
    );

    // A share link of an album that the library has shows its album
    await setHash(window, '#url=https%3A%2F%2Fexample.com%2Fshared.md');
    await settled();
    assert.equal(window.location.hash, '#album=0&view=album');
    assert.equal(app.library.albums.length, 1);
    assert.deepEqual(window.fetched.filter((url) => url.includes('example')), []);
});


test('Plunk, a share link', async () => {
    // A share link's album - Song Markdown or JSON - is loaded into the library, and its album is shown. Its URL is the
    // album's, so that it's shared as it was.
    const markdownAlbum = testAlbum('From Markdown', 'One');
    const jsonAlbum = testAlbum('From JSON', 'Two');
    const {app, window, document} = await mockApp({
        'hash': '#url=https%3A%2F%2Fexample.com%2Fa.md',
        'resources': {
            'example.com/a.md': albumMarkdownString(markdownAlbum),
            'example.com/b.json': jsonAlbum,
            'example.com/song.md': songMarkdownString(testSong('Three')),
            'example.com/bad.json': {'title': 'Bad', 'songs': []},
            'example.com/text.md': 'Not an album'
        }
    });
    await settled();
    assert.equal(window.location.hash, '#album=0&view=album');
    assert.equal(selectText(document, '.album-title'), 'From Markdown');
    assert.deepEqual(app.library.albums[0].album, {...markdownAlbum, 'url': 'https://example.com/a.md'});
    await setHash(window, '#url=https%3A%2F%2Fexample.com%2Fb.json');
    await settled();
    assert.equal(window.location.hash, '#album=1&view=album');
    assert.deepEqual(app.library.albums[1].album, {...jsonAlbum, 'url': 'https://example.com/b.json'});

    // ... and isn't loaded again - its album is shown
    await setHash(window, '#url=https%3A%2F%2Fexample.com%2Fa.md');
    await settled();
    assert.equal(window.location.hash, '#album=0&view=album');
    assert.equal(app.library.albums.length, 2);

    // A share link whose file can't be loaded, or isn't an album, or isn't valid - or that isn't a web address
    const notices = [];
    const urls = [
        'https://example.com/none.md', 'https://example.com/song.md', 'https://example.com/text.md', 'https://example.com/bad.json',
        'file:///album.md'
    ];
    for (const url of urls) {
        await setHash(window, `#url=${encodeURIComponent(url)}`);
        await settled();
        notices.push(selectText(document, '.notice'));
    }
    assert.deepEqual(notices, [
        'The shared album could not be loaded (https://example.com/none.md).',
        'The shared album is not an album (https://example.com/song.md).',
        'The shared album is not an album (https://example.com/text.md).',
        'The shared album is not a valid album: Required member "notes" missing (https://example.com/bad.json).',
        'The shared album could not be loaded (file:///album.md).'
    ]);
    assert.equal(app.library.albums.length, 2);

    // A share link that's left while its album loads isn't shown, and its album isn't loaded
    let resolveFetch = null;
    const slow = await mockApp({'resources': {'example.com/slow.md': () => new Promise((resolve) => {
        resolveFetch = () => resolve(new Response(albumMarkdownString(markdownAlbum)));
    })}});
    slow.window.location.hash = '#url=https%3A%2F%2Fexample.com%2Fslow.md';
    await settled();
    assert.equal(selectText(slow.document, '.notice'), 'Loading the shared album\u2026');
    await setHash(slow.window, '#view=sounds');
    resolveFetch();
    await settled();
    assert.equal(slow.window.location.hash, '#view=sounds');
    assert.equal(slow.app.library.albums.length, 0);
});


// Type an input's text
function typeText(window, id, text) {
    const input = window.document.getElementById(id);
    input.focus();
    input.value = text;
    input.dispatchEvent(new window.Event('input', {'bubbles': true}));
}


test('Plunk, create', async () => {
    // A song or an album is described, and its prompt is copied, for a model that the user chats with to write it
    const clipboard = [];
    const {window, document} = await mockApp({'hash': '#view=create', clipboard});
    assert.deepEqual(selectTexts(document, '.tab-selected'), ['Create']);
    assert.deepEqual(selectTexts(document, '.heading'), ['Create a song']);
    assert.deepEqual(selectTexts(document, '.button-primary'), ['Copy Prompt', 'Paste and Load']);

    // It has a description
    clickText(document, '.button', 'Copy Prompt');
    await settled();
    assert.equal(selectText(document, '.notice'), 'Describe the song first.');
    assert.deepEqual(clipboard, []);

    // The prompt has the request, and where the song-writing skill is published
    typeText(window, 'plunk-prompt', ' A surf rock song ');
    clickText(document, '.button', 'Copy Prompt');
    await settled();
    assert.deepEqual(clipboard, [skill({'request': 'A surf rock song'}).short]);
    assert.equal(clipboard[0].startsWith("Read picosong's song-writing skill at https://craigahobbs.github.io/picosong/SKILL.md"), true);
    const then = 'paste it into a chat with a model. Then copy what the model writes and "Paste and Load" it - or, if it wrote a ' +
        'file, download the file and "Load File".';
    assert.equal(selectText(document, '.notice'), `The prompt is copied (${clipboard[0].length} characters) - ${then}`);
    assert.equal(document.getElementById('plunk-prompt').value, ' A surf rock song ');

    // The full prompt has all that a model needs - the request, the guides of its styles, and the song-writing skill
    clickText(document, '.button', 'Copy Full Prompt');
    await settled();
    assert.equal(clipboard[1], skill({'request': 'A surf rock song', 'styles': stylesData}).full);
    assert.equal(clipboard[1].startsWith('Write a song for picosong, from this request:\n\nA surf rock song\n'), true);
    assert.equal(clipboard[1].includes('\n## Surf Rock\n'), true);
    assert.equal(selectText(document, '.notice').startsWith(`The prompt is copied (${clipboard[1].length} characters)`), true);

    // An album - what's typed is kept
    clickText(document, '.button', 'New album');
    assert.deepEqual(selectTexts(document, '.heading'), ['Create an album']);
    assert.equal(selectText(document, '.notice'), null);
    clickText(document, '.button', 'Copy Prompt');
    await settled();
    assert.equal(clipboard[2], skill({'request': 'A surf rock song', 'kind': 'album'}).short);
    clickText(document, '.button', 'New song');
    assert.deepEqual(selectTexts(document, '.heading'), ['Create a song']);

    // A prompt that can't be copied is saved to a file
    const noClipboard = await mockApp({'hash': '#view=create'});
    typeText(noClipboard.window, 'plunk-prompt', 'A surf rock song');
    clickText(noClipboard.document, '.button', 'Copy Full Prompt');
    await settled();
    assert.equal(
        selectText(noClipboard.document, '.notice'),
        `The prompt could not be copied, so it is saved to a file ("plunk-prompt.md") - ${then}`
    );
    assert.deepEqual(noClipboard.window.downloaded.map(([name]) => name), ['plunk-prompt.md']);
    assert.equal(noClipboard.window.blobs.at(-1).parts[0], clipboard[1]);
});


test('Plunk, paste and load', async () => {
    // The model's reply that's copied is loaded - a song is added to one of the user's albums
    const clipboard = ['I cannot do that.'];
    const {app, window, document} = await mockApp({'hash': '#view=create', clipboard, 'albums': [testAlbum('Originals', 'One', 'Two')]});
    clickText(document, '.button', 'Paste and Load');
    await settled();
    assert.equal(selectText(document, '.notice'), 'The reply is not an album or a song.');
    clipboard.push(`Here is the song:\n\`\`\`json\n${JSON.stringify({...testSong('Three'), 'tempo': 100})}\n\`\`\``);
    clickText(document, '.button', 'Paste and Load');
    await settled();
    assert.equal(selectText(document, '.notice'), 'The reply is not a valid song: Unknown member "tempo" Copy Errors');
    assert.equal(
        app.state.errors,
        'Plunk can\'t load the song - correct this error, and write the complete, corrected song file again:\n\n' +
            '- Unknown member "tempo"\n'
    );
    clipboard.push(`Here is the song:\n\`\`\`json\n${JSON.stringify(testSong('Three'))}\n\`\`\``);
    clickText(document, '.button', 'Paste and Load');
    await settled();
    assert.equal(selectText(document, '.notice'), "Loaded the song Three. It's in the album My Songs. Play Open album");
    assert.deepEqual(app.library.songs.map((entry) => [entry.song.title, entry.album.title]), [
        ['One', 'Originals'], ['Two', 'Originals'], ['Three', 'My Songs']
    ]);

    // What's loaded can be played, and its album opened
    clickText(document, '.button', 'Play');
    assert.equal(app.player.song.title, 'Three');
    assert.equal(document.querySelector('a.button-small').getAttribute('href'), '#album=1&song=2&view=album');

    // A reply in Song Markdown, in a code block
    clipboard.push(`Here is the song:\n\`\`\`\n${songMarkdownString(testSong('Markdown'))}\`\`\`\nEnjoy!`);
    clickText(document, '.button', 'Paste and Load');
    await settled();
    assert.equal(selectText(document, '.notice'), "Loaded the song Markdown. It's in the album My Songs. Play Open album");
    app.library.deleteSong(app.library.songs.at(-1).song);

    // An album
    clipboard.push(JSON.stringify(testAlbum('Album', 'Four', 'Five')));
    clickText(document, '.button', 'Paste and Load');
    await settled();
    assert.equal(selectText(document, '.notice'), 'Loaded the album Album. Play Open album');
    clickText(document, '.button', 'Play');
    assert.deepEqual([app.player.song.title, ...app.player.queue.map((song) => song.title)], ['Four', 'Five']);
    assert.equal(document.querySelector('a.button-small').getAttribute('href'), '#album=2&view=album');

    // What's loaded isn't the next view's
    await setHash(window, '#view=album&album=2');
    await setHash(window, '#view=create');
    assert.equal(selectText(document, '.notice'), null);
    assert.equal(app.state.loaded, null);

    // A file is loaded, too
    assert.equal(selectText(document, 'label[for="plunk-load"]'), 'Load File');
    await app.onLoad({'files': [{'name': 'song.json', 'text': () => Promise.resolve(JSON.stringify(testSong('Six')))}], 'value': ''});
    assert.equal(selectText(document, '.notice'), "Loaded the song Six. It's in the album My Songs. Play Open album");
    assert.equal(document.getElementById('plunk-reply'), null);

    // The clipboard can't be read - the reply is pasted by hand
    const noClipboard = await mockApp({'hash': '#view=create'});
    clickText(noClipboard.document, '.button', 'Paste and Load');
    await settled();
    assert.equal(
        selectText(noClipboard.document, '.notice'), "The clipboard can't be read here - paste the model's reply below, and load it."
    );
    clickText(noClipboard.document, '.button', 'Load');
    assert.equal(selectText(noClipboard.document, '.notice'), 'The reply is not an album or a song.');
    typeText(noClipboard.window, 'plunk-reply', JSON.stringify(testSong('Three')));
    noClipboard.app.render();
    assert.equal(noClipboard.document.getElementById('plunk-reply').value, JSON.stringify(testSong('Three')));
    clickText(noClipboard.document, '.button', 'Load');
    assert.equal(
        selectText(noClipboard.document, '.notice'), "Loaded the song Three. It's in the album My Songs. Play Open album"
    );
    assert.equal(noClipboard.document.getElementById('plunk-reply'), null);
    assert.deepEqual(noClipboard.app.inputs, {});
    assert.equal(noClipboard.app.library.songs.at(-1).song.title, 'Three');
});


test('The application\'s and the library\'s files, no text that looks like an import', () => {
    // "make app" rewrites a package import (any " from '<package>") as a relative import - so text that isn't an
    // import mustn't look like one
    for (const directory of ['../../static/', '../../lib/']) {
        const directoryURL = new URL(directory, import.meta.url);
        for (const file of readdirSync(directoryURL, {'recursive': true}).filter((name) => name.endsWith('.js'))) {
            const lines = readFileSync(new URL(file, directoryURL), 'utf-8').split('\n').filter((line) => line.includes(" from '"));
            assert.deepEqual(lines.filter((line) => !/^(?:import\b.*|export\b.*|\}) from '[^']+';$/.test(line)), [], file);
        }
    }
});
