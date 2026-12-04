// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {
    albumElements, albumText, iconElements, libraryElements, listGenre, loadElements, noticeElements, originalElements, originalsElements,
    playerElements, playingElements, siteElements, writtenElements
} from '../../static/app/views.js';
import {elementsText, findElements, stylesData, testAlbum, testArtwork, testStorage} from './util.js';
import {Genres} from '../../static/app/genres.js';
import {Library} from '../../static/app/library.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Create a mock application - its library is a built-in album and the user's albums, and its "calls" are the calls of
// its methods, and of its player's
function mockApp({albums = [], isSite = false, params = {}, state = {}, player = {}, genres = null, originals = []} = {}) {
    const calls = [];
    const titles = (arg) => (Array.isArray(arg) ? arg.map((item) => item.title) : arg);
    const record = (name) => (...args) => calls.push([name, ...args.map(titles)]);
    const library = new Library(testStorage({'plunk.albums': JSON.stringify(albums)}), testAlbum('Originals', 'One', 'Two'));
    return {
        calls,
        library,
        isSite,
        genres,
        originals,
        'appURL': 'https://craigahobbs.github.io/plunk/',
        params,
        'state': {'notice': null, 'errors': null, 'loaded': null, 'confirm': null, 'albumEdit': false, 'songRename': false,
            'songsOpen': [], ...state
        },
        'player': {
            'song': null, 'status': 'idle', 'queue': [], 'error': null, 'progress': 0, 'time': 0, 'duration': 0,
            ...Object.fromEntries([
                'play', 'playSongs', 'queueSongs', 'clearQueue', 'pause', 'resume', 'next', 'previous', 'stop', 'playQueued',
                'removeQueued', 'moveQueued'
            ].map(
                (name) => [name, record(`player.${name}`)]
            )),
            ...player
        },
        'voice': {'key': null},
        'input': (id, value) => `${value}!`,
        ...Object.fromEntries(
            [
                'setState', 'onInput', 'onSpeak', 'onPlayAll', 'onLoad', 'onSongSave', 'onDelete', 'onSave', 'onAlbumSave', 'onSite',
                'onSeek', 'onErrors', 'onOriginal', 'onHref'
            ].map((name) => [name, record(name)])
        )
    };
}


// Get the texts of the element models of a class
function classTexts(elements, className) {
    return findElements(elements, 'class', className).map((element) => elementsText(element));
}


// Get the URLs of the links of the element models of a class
function classHrefs(elements, className) {
    return findElements(elements, 'class', className).filter((button) => 'href' in button.attr).map((link) => link.attr.href);
}


// Click the element models of a class that have a text
function click(elements, className, text) {
    for (const element of findElements(elements, 'class', className).filter((found) => elementsText(found) === text)) {
        element.on.click();
    }
}


test('albumText', () => {
    assert.equal(albumText(testAlbum('Album')), '0 songs');
    assert.equal(albumText(testAlbum('Album', 'One')), '1 song - 0:04');
    assert.equal(albumText(testAlbum('Album', 'One', 'Two')), '2 songs - 0:08');
});


test('writtenElements', () => {
    // How a song was written - its prompt is hidden until it's shown
    const app = mockApp();
    const song = {'model': 'gemma3:4b', 'prompt': 'A song'};
    assert.deepEqual(writtenElements(app, {}), []);
    assert.equal(elementsText(writtenElements(app, {'model': 'gemma3:4b'})), 'Written by gemma3:4b');
    assert.equal(elementsText(writtenElements(app, {'prompt': 'A song'})), 'Written from a promptShow prompt');
    const elements = writtenElements(app, song);
    assert.equal(elementsText(elements), 'Written by gemma3:4b from a promptShow prompt');
    findElements(elements, 'class', 'button button-small written-button')[0].on.click();
    assert.deepEqual(app.calls, [['setState', {'prompt': song}]]);

    // The prompt is shown - and it can be hidden
    app.calls.length = 0;
    app.state.prompt = song;
    const shown = writtenElements(app, song);
    assert.equal(elementsText(shown), 'Written by gemma3:4b from a promptHide promptA song');
    findElements(shown, 'class', 'button button-small written-button')[0].on.click();
    assert.deepEqual(app.calls, [['setState', {'prompt': null}]]);
});


test('iconElements', () => {
    const onClick = () => null;
    assert.equal(onClick(), null);
    assert.deepEqual(iconElements('next', 'Next', 'control', onClick), {
        'html': 'button',
        'attr': {'type': 'button', 'class': 'control', 'aria-label': 'Next', 'title': 'Next'},
        'elem': {
            'svg': 'svg',
            'attr': {'viewBox': '0 0 24 24', 'aria-hidden': 'true', 'class': 'icon'},
            'elem': {'svg': 'path', 'attr': {'d': 'M16,5 L18,5 L18,19 L16,19 Z M4,5 L15,12 L4,19 Z'}}
        },
        'on': {'click': onClick}
    });
});


test('noticeElements, loadElements', () => {
    // A view's notice - the player's error, if there's no other
    assert.deepEqual(noticeElements(mockApp()), []);
    assert.equal(elementsText(noticeElements(mockApp({'state': {'notice': 'A notice'}}))), 'A notice');
    assert.equal(elementsText(noticeElements(mockApp({'player': {'error': 'A song can\'t be played'}}))), 'A song can\'t be played');

    // The notice of what wasn't loaded - its errors are copied
    const app = mockApp({'state': {'notice': 'song.json is not a valid song: An error', 'errors': 'The errors'}});
    const elements = noticeElements(app);
    assert.deepEqual(classTexts(elements, 'notice'), ['song.json is not a valid song: An error Copy Errors']);
    click(elements, 'button button-small', 'Copy Errors');
    assert.deepEqual(app.calls, [['onErrors']]);

    // The notice of a song that was loaded says where it is - it can be played, and its album opened
    const loaded = mockApp({'albums': [testAlbum('My Songs', 'Three', 'Four')], 'state': {'notice': 'Loaded the song Four.'}});
    const [, {album}] = loaded.library.albums;
    const [, four] = album.songs;
    loaded.state.loaded = four;
    const loadedElements = noticeElements(loaded);
    assert.deepEqual(classTexts(loadedElements, 'notice'), ["Loaded the song Four. It's in the album My Songs. Play Open album"]);
    click(loadedElements, 'button button-small', 'Play');
    assert.deepEqual(loaded.calls, [['player.play', four]]);
    assert.deepEqual(classHrefs(loadedElements, 'button button-small'), ['#album=1&song=3&view=album']);

    // The notice of an album that was loaded
    loaded.calls.length = 0;
    Object.assign(loaded.state, {'notice': 'Loaded the album My Songs.', 'loaded': album});
    const albumNotice = noticeElements(loaded);
    assert.deepEqual(classTexts(albumNotice, 'notice'), ['Loaded the album My Songs. Play Open album']);
    click(albumNotice, 'button button-small', 'Play');
    assert.deepEqual(loaded.calls, [['player.playSongs', ['Three', 'Four']]]);
    assert.deepEqual(classHrefs(albumNotice, 'button button-small'), ['#album=1&view=album']);

    // What was loaded, and deleted since, isn't the library's - and there's no notice without a notice
    loaded.library.deleteSong(four);
    Object.assign(loaded.state, {'notice': 'Loaded the song Four.', 'loaded': four});
    assert.deepEqual(classTexts(noticeElements(loaded), 'notice'), ['Loaded the song Four.']);
    loaded.state.loaded = testAlbum('Other');
    assert.deepEqual(classTexts(noticeElements(loaded), 'notice'), ['Loaded the song Four.']);
    loaded.state.notice = null;
    assert.deepEqual(noticeElements(loaded), []);

    // The "Load" button - a file input, and its label
    app.calls.length = 0;
    const load = loadElements(app, 'Load File');
    assert.equal(elementsText(load), 'Load File');
    assert.deepEqual(load.map((element) => [element.html, element.attr.for ?? element.attr.id]), [
        ['label', 'plunk-load'], ['input', 'plunk-load']
    ]);
    load[1].on.change({'target': 'the input'});
    assert.deepEqual(app.calls, [['onLoad', 'the input']]);
});


test('libraryElements', () => {
    // The library - its buttons, and its albums, each a link to the album's view
    const app = mockApp({'albums': [{...testAlbum('Album', 'Three'), 'artwork': testArtwork()}]});
    const elements = libraryElements(app);
    assert.equal(
        elementsText(elements), 'My LibraryPlunk OriginalsCardsDetailsA\u2013ZPlay AllShuffleLoadAlbum1 song - 0:04Originals2 songs - 0:08'
    );
    assert.deepEqual(findElements(elements, 'class', 'tab tab-selected').map((tab) => tab.attr.href), ['#view=library']);
    const cards = findElements(elements, 'class', 'card');
    assert.deepEqual(cards.map((card) => card.attr.href), ['#album=1&view=album', '#album=0&view=album']);
    assert.equal(findElements(cards[0], 'class', 'artwork card-artwork')[0].elem.length, 5);
    assert.equal(findElements(elements, 'class', 'notice').length, 0);
    assert.equal(findElements(elements, 'class', 'queue').length, 0);

    // The buttons
    click(elements, 'button', 'Play All');
    click(elements, 'button', 'Shuffle');
    const [load] = findElements(elements, 'id', 'plunk-load');
    load.on.change({'target': 'the input'});
    assert.deepEqual(findElements(elements, 'for', 'plunk-load').map((label) => elementsText(label)), ['Load']);
    assert.deepEqual(app.calls, [['onPlayAll', false], ['onPlayAll', true], ['onLoad', 'the input']]);

    // The notice, and the playing song's album - the queue is the Now Playing view's
    const {songs} = app.library;
    const playing = mockApp({'albums': [testAlbum('Album', 'Three')], 'state': {'notice': 'A notice'}});
    playing.player.song = playing.library.songs[2].song;
    playing.player.queue = playing.library.songs.slice(0, 2).map((entry) => entry.song);
    const playingLibrary = libraryElements(playing);
    assert.deepEqual(classTexts(playingLibrary, 'notice'), ['A notice']);
    assert.deepEqual(classTexts(playingLibrary, 'queue'), []);
    assert.deepEqual(classTexts(playingLibrary, 'card-title playing'), ['Album']);
    assert.deepEqual(classTexts(playingLibrary, 'card-title'), ['Originals']);

    // The player's error is the notice, if there's no other
    const failed = mockApp({'player': {'error': 'A song can\'t be played', 'queue': [songs[0].song]}});
    assert.deepEqual(classTexts(libraryElements(failed), 'notice'), ['A song can\'t be played']);
});


// Get the genre select's options - each its value, its text, and whether it's selected
function genreOptions(elements) {
    return findElements(elements, 'class', 'input list-genre').flatMap((select) => select.elem).map(
        (option) => [option.attr.value, elementsText(option), option.attr.selected === '']
    );
}


// Create an album of songs of genres
function genreAlbum(title, ...genres) {
    const album = testAlbum(title, ...genres.map((genre, ixGenre) => `${title} ${ixGenre + 1}`));
    album.songs.forEach((song, ixSong) => {
        song.genre = genres[ixSong];
    });
    return album;
}


test('libraryElements, details and genres', () => {
    // The albums' details - each album's genres, its notes, and its songs, whose titles play them
    const genres = new Genres(stylesData);
    const jazz = {...genreAlbum('Jazz Night', 'Swing', 'Hard Bop Blues', 'Swing'), 'notes': 'First.\n\nSecond.'};
    jazz.songs[0].description = 'A swinging song';
    const rock = {...genreAlbum('Rock Day', 'Rock', 'Space Opera'), 'notes': ''};
    const app = mockApp({'albums': [jazz, rock], genres, 'params': {'layout': 'details'}});
    [, app.player.song] = app.library.albums[1].album.songs;

    // An album's songs are hidden until they're shown
    const closed = libraryElements(app);
    assert.deepEqual(findElements(closed, 'class', 'detail-songs'), []);
    assert.deepEqual(classTexts(closed, 'button button-small').filter((text) => text.startsWith('Show')), [
        'Show songs (3)', 'Show songs (2)', 'Show songs (2)'
    ]);
    click(closed, 'button button-small', 'Show songs (3)');
    click(closed, 'button button-small', 'Show songs (2)');
    assert.deepEqual(app.calls.map(([name, changes]) => [name, changes.songsOpen.map((album) => album.title)]), [
        ['setState', ['Jazz Night']], ['setState', ['Originals']], ['setState', ['Rock Day']]
    ]);
    app.calls.length = 0;
    app.state.songsOpen = app.library.albums.map(({album}) => album);
    const elements = libraryElements(app);
    click(elements, 'button button-small', 'Hide songs');
    assert.deepEqual(app.calls.map(([name, changes]) => [name, changes.songsOpen.length]), [
        ['setState', 2], ['setState', 2], ['setState', 2]
    ]);
    app.calls.length = 0;

    // The album's notes and the songs' descriptions are read aloud
    findElements(elements, 'class', 'detail-notes')[0].elem[1].on.click();
    findElements(elements, 'class', 'detail-song-notes')[0].elem[1].on.click();
    assert.deepEqual(app.calls.map(([name, key, title, text]) => [name, key.title, title, text]), [
        ['onSpeak', 'Jazz Night', 'Jazz Night', 'First.\n\nSecond.'],
        ['onSpeak', 'Jazz Night 1', 'Jazz Night 1', 'A swinging song']
    ]);
    app.calls.length = 0;
    assert.deepEqual(classTexts(elements, 'detail-title'), ['Originals', 'Rock Day']);
    assert.deepEqual(classTexts(elements, 'detail-title playing'), ['Jazz Night']);
    assert.deepEqual(classTexts(elements, 'detail-genres'), [
        'Jazz: Swing \u00b7 Blues: Hard Bop Blues', 'Test', 'Rock \u00b7 Space Opera'
    ]);
    assert.deepEqual(classTexts(elements, 'detail-notes'), ['First.', 'The notes of Originals']);
    assert.deepEqual(classTexts(elements, 'detail-song-notes'), ['A swinging song']);
    assert.deepEqual(classTexts(elements, 'detail-song-title playing'), ['Jazz Night 2']);
    assert.deepEqual(classHrefs(elements, 'detail-title'), ['#album=0&layout=details&view=album', '#album=2&layout=details&view=album']);
    click(elements, 'detail-song-title', 'Jazz Night 1');
    assert.deepEqual(app.calls.map(([name, song]) => [name, song.title]), [['player.play', 'Jazz Night 1']]);

    // The controls, on one line - the layout's buttons, the genre (a family's albums), and the order
    assert.deepEqual(classHrefs(elements, 'button button-small'), ['#layout=cards&view=library']);
    assert.deepEqual(classHrefs(elements, 'button button-small button-selected'), ['#layout=details&view=library']);
    assert.deepEqual(genreOptions(elements), [['', 'All genres', true], ['rock', 'Rock (1)', false], ['blues', 'Blues (1)', false],
        ['jazz', 'Jazz (1)', false]]);
    findElements(elements, 'class', 'input list-genre')[0].on.change({'target': {'value': 'jazz'}});
    findElements(elements, 'class', 'input list-genre')[0].on.change({'target': {'value': ''}});
    assert.deepEqual(app.calls.slice(1), [
        ['onHref', '#genre=jazz&layout=details&view=library'], ['onHref', '#layout=details&view=library']
    ]);
    assert.deepEqual(classTexts(elements, 'button button-small list-sort'), ['A\u2013Z']);
    assert.deepEqual(classHrefs(elements, 'button button-small list-sort'), ['#layout=details&sort=desc&view=library']);

    // The albums in descending order - the order's link is back to ascending
    const descElements = libraryElements(mockApp({'albums': [jazz, rock], genres, 'params': {'sort': 'desc'}}));
    assert.deepEqual(classTexts(descElements, 'card-title'), ['Rock Day', 'Originals', 'Jazz Night']);
    assert.deepEqual(classTexts(descElements, 'button button-small list-sort'), ['Z\u2013A']);
    assert.deepEqual(classHrefs(descElements, 'button button-small list-sort'), ['#view=library']);
    assert.deepEqual(classHrefs(descElements, 'card'), ['#album=2&sort=desc&view=album', '#album=0&sort=desc&view=album',
        '#album=1&sort=desc&view=album']);

    // A genre's albums, as cards - the album's link and its back link keep the genre
    const jazzApp = mockApp({'albums': [jazz, rock], genres, 'params': {'genre': 'jazz'}});
    assert.equal(listGenre(jazzApp), 'jazz');
    const jazzElements = libraryElements(jazzApp);
    assert.deepEqual(classTexts(jazzElements, 'card-title'), ['Jazz Night']);
    assert.deepEqual(classTexts(jazzElements, 'card-genres'), ['Jazz, Blues']);
    assert.deepEqual(genreOptions(jazzElements).filter(([, , selected]) => selected), [['jazz', 'Jazz (1)', true]]);
    assert.deepEqual(classHrefs(jazzElements, 'button button-small'), ['#genre=jazz&layout=details&view=library']);
    assert.deepEqual(classHrefs(jazzElements, 'card'), ['#album=1&genre=jazz&view=album']);
    const albumApp = mockApp({'albums': [jazz, rock], genres, 'params': {'view': 'album', 'album': 1, 'genre': 'jazz'}});
    const albumView = albumElements(albumApp, 1);
    assert.deepEqual(classHrefs(albumView, 'button'), ['#genre=jazz']);
    const [songHref] = classHrefs(albumView, 'button button-small');
    assert.equal(songHref, '#album=1&genre=jazz&song=2&view=album');

    // A genre that isn't a family's, or without the genres' guides, is every album - with no genres
    assert.equal(listGenre(mockApp({genres, 'params': {'genre': 'unknown'}})), null);
    const noGenres = mockApp({'albums': [jazz], 'params': {'genre': 'jazz'}});
    assert.equal(listGenre(noGenres), null);
    const noGenresElements = libraryElements(noGenres);
    assert.deepEqual(classTexts(noGenresElements, 'card-title'), ['Jazz Night', 'Originals']);
    assert.deepEqual(genreOptions(noGenresElements), []);
    assert.deepEqual(findElements(noGenresElements, 'class', 'card-genres'), []);
    const empty = {'title': 'Empty', 'notes': '', 'songs': []};
    const noGenresDetails = libraryElements(mockApp({'albums': [empty], 'params': {'layout': 'details'}}));
    assert.deepEqual(findElements(noGenresDetails, 'class', 'detail-genres'), []);
    assert.deepEqual(classTexts(noGenresDetails, 'button button-small').filter((text) => text.startsWith('Show')), ['Show songs (2)']);
});


test('originalsElements', () => {
    // The originals, as details (each with its Song Markdown's link), or as cards - each adds its album
    const genres = new Genres(stylesData);
    const originals = [{'album': genreAlbum('Zed', 'Swing')}, {'album': {...genreAlbum('Alpha', 'Rock'), 'notes': ''}}];
    const app = mockApp({genres, originals, 'params': {'layout': 'details'}, 'state': {'songsOpen': [originals[0].album]}});
    const elements = originalsElements(app);
    assert.deepEqual(classTexts(elements, 'detail-title'), ['Alpha', 'Zed']);
    assert.deepEqual(classHrefs(elements, 'button button-small'), [
        '#layout=cards&view=originals', '#layout=details&original=1&view=originals', '#layout=details&original=0&view=originals'
    ]);
    assert.deepEqual(findElements(elements, 'class', 'detail-song-title').map((title) => [title.html, elementsText(title)]), [
        ['span', 'Zed 1']
    ]);
    click(elements, 'detail-title', 'Zed');
    assert.deepEqual(app.calls, [['onOriginal', {'album': originals[0].album}]]);

    const cardsApp = mockApp({genres, originals, 'params': {'genre': 'jazz'}});
    const cards = originalsElements(cardsApp);
    assert.deepEqual(classTexts(cards, 'card-title'), ['Zed']);
    click(cards, 'card', 'Zed1 song - 0:04Jazz');
    assert.deepEqual(cardsApp.calls, [['onOriginal', {'album': originals[0].album}]]);

    // An original's Song Markdown - its back link keeps the originals' layout and genre
    const markdownApp = mockApp({
        genres, 'originals': [{...originals[0], 'text': '# Album: Zed\n'}], 'params': {'layout': 'cards', 'genre': 'jazz'}
    });
    assert.deepEqual(classHrefs(originalElements(markdownApp, 0), 'button'), ['#genre=jazz&layout=cards&view=originals']);
});


test('albumElements, the built-in album', () => {
    const app = mockApp({'params': {'view': 'album', 'album': 0}});
    app.library.albums[0].album.songs[0].description = 'About One';
    app.library.albums[0].album.songs[1].artwork = testArtwork();
    const elements = albumElements(app, 0);
    assert.equal(
        elementsText(elements),
        'CloseOriginals2 songs - 0:08PlayQueueThe notes of OriginalsMoreDownload website' +
            '1OneTest0:04PlayQueueMore2TwoTest0:04PlayQueueMore'
    );
    assert.deepEqual(classHrefs(elements, 'button'), ['#']);
    assert.deepEqual(classHrefs(elements, 'button button-small'), [
        '#album=0&song=0&view=album', '#album=0&song=1&view=album'
    ]);

    // The album's buttons, and its notes' read-aloud button
    click(elements, 'button button-primary', 'Play');
    click(elements, 'button', 'Queue');
    click(elements, 'button button-small', 'Download website');
    findElements(elements, 'class', 'speak')[0].on.click();
    assert.equal(findElements(elements, 'class', 'speak')[0].attr['aria-label'], 'Read aloud');
    assert.deepEqual(app.calls, [
        ['player.playSongs', ['One', 'Two']],
        ['onHref', '#view=playing'],
        ['player.queueSongs', ['One', 'Two']],
        ['onSite', app.library.albums[0].album],
        ['onSpeak', app.library.albums[0].album, 'Originals', 'The notes of Originals']
    ]);

    // The album's notes show their first lines - they can be opened, and closed again, and read aloud either way
    app.calls.length = 0;
    const [notes] = findElements(elements, 'class', 'album-notes album-notes-closed');
    click([notes], 'button button-small album-notes-more', 'More');
    assert.deepEqual(app.calls, [['setState', {'notesOpen': app.library.albums[0].album}]]);
    app.calls.length = 0;
    app.state.notesOpen = app.library.albums[0].album;
    const openNotes = albumElements(app, 0);
    assert.equal(findElements(openNotes, 'class', 'album-notes album-notes-closed').length, 0);
    const [openedNotes] = findElements(openNotes, 'class', 'album-notes');
    click([openedNotes], 'button button-small album-notes-more', 'Less');
    assert.deepEqual(app.calls, [['setState', {'notesOpen': null}]]);
    assert.equal(findElements([openedNotes], 'class', 'speak').length, 1);
    delete app.state.notesOpen;
    app.calls.length = 0;

    // The songs' buttons
    app.calls.length = 0;
    const [, , , playTwo, queueTwo] = findElements(elements, 'class', 'button button-small').filter((button) => 'on' in button);
    playTwo.on.click();
    queueTwo.on.click();
    assert.deepEqual(app.calls, [['player.play', app.library.songs[1].song], ['player.queueSongs', ['Two']]]);

    // A built-in song's details - its artwork, and its description, which can be read aloud
    const open = mockApp({'params': {'view': 'album', 'album': 0, 'song': 0}});
    open.library.albums[0].album.songs[0].description = 'About One';
    open.voice.key = open.library.songs[0].song;
    open.player.song = open.library.songs[0].song;
    const openElements = albumElements(open, 0);
    assert.deepEqual(classTexts(openElements, 'song-details'), ['About One']);
    assert.deepEqual(classTexts(openElements, 'song-title playing'), ['One']);
    assert.deepEqual(classTexts(openElements, 'button button-small button-selected'), ['More']);
    assert.equal(findElements(openElements, 'class', 'button button-small button-selected')[0].attr.href, '#album=0&view=album');
    const [speak] = findElements(openElements, 'class', 'speak speak-reading');
    assert.equal(speak.attr['aria-label'], 'Stop reading');
    speak.on.click();
    assert.deepEqual(open.calls, [['onSpeak', open.library.songs[0].song, 'One', 'About One']]);

    // A built-in song that has nothing to show has no details - one that has only how it was written has
    const plain = mockApp({'params': {'view': 'album', 'album': 0, 'song': 1}});
    assert.equal(findElements(albumElements(plain, 0), 'class', 'song-details').length, 0);
    assert.deepEqual(classTexts(albumElements(plain, 0), 'song-actions'), ['PlayQueue', 'PlayQueue']);
    plain.library.albums[0].album.songs[1].model = 'claude-opus';
    assert.deepEqual(classTexts(albumElements(plain, 0), 'song-details'), ['Written by claude-opus']);
    assert.deepEqual(classTexts(albumElements(plain, 0), 'song-actions'), ['PlayQueue', 'PlayQueueMore']);
    const artwork = mockApp({'params': {'view': 'album', 'album': 0, 'song': 1}});
    artwork.library.albums[0].album.songs[1].artwork = testArtwork();
    assert.equal(findElements(albumElements(artwork, 0), 'class', 'artwork song-artwork').length, 1);
});


test('albumElements, a user album', () => {
    const album = {...testAlbum('Album', 'Three', 'Four'), 'prompt': 'Sea songs', 'model': 'gemma3:4b'};
    Object.assign(album.songs[1], {'prompt': 'A shanty', 'model': 'gemma3:4b', 'description': 'About Four', 'artwork': testArtwork()});
    const params = {'view': 'album', 'album': 1};

    // The album can be edited, saved, downloaded as a website, and deleted
    const app = mockApp({'albums': [album], params, 'state': {'notice': 'A notice'}});
    const elements = albumElements(app, 1);
    assert.deepEqual(classTexts(elements, 'album-actions'), ['EditSaveDownload websiteDelete']);
    assert.deepEqual(classTexts(elements, 'written'), ['Written by gemma3:4b from a promptShow prompt']);
    assert.deepEqual(classTexts(elements, 'notice'), ['A notice']);
    const userAlbum = app.library.albums[1].album;
    for (const text of ['Edit', 'Save', 'Delete']) {
        click(elements, 'button button-small', text);
    }
    assert.deepEqual(app.calls, [['setState', {'albumEdit': true}], ['onSave', userAlbum], ['setState', {'confirm': userAlbum}]]);

    assert.deepEqual(classTexts(elements, 'song-actions'), ['PlayQueueMore', 'PlayQueueMore']);
    assert.equal(findElements(elements, 'class', 'made').length, 0);

    // An album that has no songs and no notes - and that no model wrote
    const empty = mockApp({'albums': [{'title': 'Empty', 'notes': '', 'songs': []}], params});
    const emptyElements = albumElements(empty, 1);
    assert.equal(elementsText(emptyElements), 'CloseEmpty0 songsEditSaveDownload websiteDeleteThe album has no songs.');
    assert.equal(findElements(emptyElements, 'class', 'speak').length, 0);
    assert.equal(findElements(emptyElements, 'class', 'written').length, 0);

    // The album's delete is to be confirmed
    const confirm = mockApp({'albums': [album], params});
    confirm.state.confirm = confirm.library.albums[1].album;
    const confirmElements = albumElements(confirm, 1);
    assert.deepEqual(classTexts(confirmElements, 'album-actions'), ['EditSaveDownload websiteDelete the album and its songs?YesNo']);
    click(confirmElements, 'button button-small', 'Yes');
    click(confirmElements, 'button button-small', 'No');
    assert.deepEqual(confirm.calls, [['onDelete', true], ['onDelete', false]]);

    // The album's title and notes are being edited - what's typed is kept
    const edit = mockApp({'albums': [album], params, 'state': {'albumEdit': true}});
    const editElements = albumElements(edit, 1);
    assert.deepEqual(classTexts(editElements, 'album-info'), ['Edit the albumThe notes of Album!SaveCancel']);
    const [title] = findElements(editElements, 'id', 'plunk-album-title');
    const [notes] = findElements(editElements, 'id', 'plunk-album-notes');
    assert.equal(title.attr.value, 'Album!');
    title.on.input({'target': 'the title'});
    notes.on.input({'target': 'the notes'});
    click(editElements, 'button button-primary', 'Save');
    click(editElements, 'button', 'Cancel');
    assert.deepEqual(edit.calls, [
        ['onInput', 'the title'], ['onInput', 'the notes'], ['onAlbumSave', edit.library.albums[1].album],
        ['setState', {'albumEdit': false}]
    ]);
});


test('albumElements, a user song', () => {
    const album = testAlbum('Album', 'Three', 'Four');
    Object.assign(album.songs[1], {'prompt': 'A shanty', 'model': 'gemma3:4b', 'description': 'About Four', 'artwork': testArtwork()});

    // A song's details - it can be renamed, saved, and deleted
    const app = mockApp({'albums': [album], 'params': {'view': 'album', 'album': 1, 'song': 3}});
    const [, , , {'song': four}] = app.library.songs;
    const elements = albumElements(app, 1);
    assert.deepEqual(classTexts(elements, 'song-details'), ['About FourWritten by gemma3:4b from a promptShow promptRenameSaveDelete']);
    assert.equal(findElements(elements, 'class', 'artwork song-artwork').length, 1);
    for (const text of ['Rename', 'Save', 'Delete']) {
        click(findElements(elements, 'class', 'song-details'), 'button button-small', text);
    }
    findElements(elements, 'class', 'speak')[1].on.click();
    assert.deepEqual(app.calls, [
        ['setState', {'songRename': true}], ['onSave', four], ['setState', {'confirm': four}], ['onSpeak', four, 'Four', 'About Four']
    ]);

    // A song that no model wrote has nothing to show but what can be done with it
    const plain = mockApp({'albums': [album], 'params': {'view': 'album', 'album': 1, 'song': 2}});
    assert.deepEqual(classTexts(albumElements(plain, 1), 'song-details'), ['RenameSaveDelete']);

    // The song's title is being edited - what's typed is kept
    const rename = mockApp({'albums': [album], 'params': {'view': 'album', 'album': 1, 'song': 2}, 'state': {'songRename': true}});
    const renameElements = albumElements(rename, 1);
    const [input] = findElements(renameElements, 'id', 'plunk-song-title');
    assert.equal(input.attr.value, 'Three!');
    input.on.input({'target': 'the title'});
    click(findElements(renameElements, 'class', 'song-details'), 'button button-small', 'Save');
    click(findElements(renameElements, 'class', 'song-details'), 'button button-small', 'Cancel');
    assert.deepEqual(rename.calls, [
        ['onInput', 'the title'], ['onSongSave', rename.library.songs[2].song], ['setState', {'songRename': false}]
    ]);

    // The song's delete is to be confirmed
    const confirm = mockApp({'albums': [album], 'params': {'view': 'album', 'album': 1, 'song': 2}});
    confirm.state.confirm = confirm.library.songs[2].song;
    const confirmElements = albumElements(confirm, 1);
    assert.deepEqual(classTexts(confirmElements, 'song-details'), ['Delete the song?YesNo']);
    click(confirmElements, 'button button-small', 'Yes');
    click(confirmElements, 'button button-small', 'No');
    assert.deepEqual(confirm.calls, [['onDelete', true], ['onDelete', false]]);
});


test('siteElements', () => {
    // An album's website is its album, read-only - its songs' descriptions are shown, and there's nothing to change
    const app = mockApp({'isSite': true, 'params': {'song': 0}});
    app.library.albums[0].builtin = false;
    app.library.albums[0].album.songs[0].description = 'About One';
    const elements = siteElements(app);
    assert.equal(
        elementsText(elements),
        'Originals2 songs - 0:08PlayShuffleThe notes of OriginalsMore1OneTest0:04PlayQueueAbout One2TwoTest0:04PlayQueue' +
            'Made with Plunk, a jukebox that writes its own songs. To play this album there, download it and load the file in ' +
            'Plunk\'s library.'
    );
    assert.equal(findElements(elements, 'class', 'toolbar').length, 0);
    assert.deepEqual(classTexts(elements, 'song-notes song-description'), ['About One']);

    // Its album plays (or shuffles) and the Now Playing view is shown - its album can be downloaded, to load in Plunk
    click(elements, 'button button-primary', 'Play');
    click(elements, 'button', 'Shuffle');
    click(elements, 'text-button', 'download it');
    findElements(elements, 'class', 'speak')[1].on.click();
    assert.deepEqual(app.calls, [
        ['onPlayAll', false], ['onHref', '#view=playing'], ['onPlayAll', true], ['onHref', '#view=playing'],
        ['onSave', app.library.albums[0].album],
        ['onSpeak', app.library.albums[0].album.songs[0], 'One', 'About One']
    ]);
    assert.deepEqual(findElements(elements, 'class', 'made-link').map((link) => [link.attr.href, elementsText(link)]), [
        ['https://craigahobbs.github.io/plunk/', 'Plunk']
    ]);

    // An album with no songs has nothing to play
    app.library.albums[0].album.songs.length = 0;
    app.library.songs.length = 0;
    assert.deepEqual(findElements(siteElements(app), 'class', 'album-play'), []);
});


test('playerElements', () => {
    // Nothing is playing
    const app = mockApp();
    assert.deepEqual(playerElements(app), {'html': 'div', 'attr': {'class': 'player-idle'}, 'elem': {'text': 'Nothing is playing'}});

    // A song is playing - its controls, its artwork and its title, its seek bar, and its time
    const [{song}] = app.library.songs;
    Object.assign(app.player, {song, 'status': 'playing', 'time': 65.7, 'duration': 130.4});
    const elements = playerElements(app);
    assert.equal(elementsText(elements), 'OneOriginals - Test1:05 / 2:10');
    assert.deepEqual(classHrefs(elements, 'player-now'), ['#view=playing']);
    assert.deepEqual(findElements(elements, 'class', 'control').map((control) => control.attr['aria-label']), ['Previous', 'Next']);
    assert.deepEqual(findElements(elements, 'class', 'control control-main').map((control) => control.attr['aria-label']), ['Pause']);
    const [seek] = findElements(elements, 'id', 'plunk-seek');
    assert.deepEqual(seek.attr, {
        'id': 'plunk-seek', 'class': 'player-seek', 'type': 'range', 'min': '0', 'max': '130', 'step': '1', 'value': '65',
        'aria-label': 'Seek', 'disabled': null
    });
    for (const control of [...findElements(elements, 'class', 'control'), ...findElements(elements, 'class', 'control control-main')]) {
        control.on.click();
    }
    seek.on.input({'target': 'the seek bar'});
    seek.on.change({'target': 'the seek bar'});
    assert.deepEqual(app.calls, [
        ['player.previous'], ['player.next'], ['player.pause'], ['onSeek', 'the seek bar', false],
        ['onSeek', 'the seek bar', true]
    ]);

    // A song is paused
    app.calls.length = 0;
    app.player.status = 'paused';
    const [play] = findElements(playerElements(app), 'class', 'control control-main');
    assert.equal(play.attr['aria-label'], 'Play');
    play.on.click();
    assert.deepEqual(app.calls, [['player.resume']]);

    // A song is being rendered
    Object.assign(app.player, {'status': 'loading', 'progress': 0.456, 'time': 0});
    const loading = playerElements(app);
    assert.equal(elementsText(loading), 'OneGetting ready - 46%0:00 / 2:10');
    assert.equal(findElements(loading, 'id', 'plunk-seek')[0].attr.disabled, '');
});


test('playingElements', () => {
    // Nothing is playing
    const app = mockApp({'albums': [testAlbum('Album', 'Three', 'Four')]});
    const idle = playingElements(app);
    assert.equal(elementsText(idle), 'Now PlayingNothing is playing. Play an album in your library, or one of the Plunk Originals.');
    assert.deepEqual(classHrefs(idle, 'text-link'), ['#view=library', '#view=originals']);

    // A song is playing - its artwork, its title, its album, the controls, the seek bar, and its description
    const songs = app.library.songs.map((entry) => entry.song);
    songs[1].description = 'A description';
    Object.assign(app.player, {
        'song': songs[1], 'status': 'playing', 'time': 5, 'duration': 8, 'queue': [songs[2], songs[3], songs[0]],
        'history': [songs[0], songs[3]]
    });
    const elements = playingElements(app);
    assert.deepEqual(classTexts(elements, 'now-label'), ['Now playing']);
    assert.deepEqual(classTexts(elements, 'now-title'), ['Two']);
    assert.deepEqual(classTexts(elements, 'now-album'), ['Originals \u00b7 Test']);
    assert.deepEqual(classHrefs(elements, 'now-album-link'), ['#album=0&view=album']);
    assert.deepEqual(classTexts(elements, 'player-time'), ['0:05 / 0:08']);
    assert.deepEqual(classTexts(elements, 'now-notes'), ['A description']);

    // Up next - each queued song plays now, moves, and is removed - and the songs played last, the last first
    assert.deepEqual(classTexts(elements, 'up-title'), ['Three', 'Four', 'One', 'Four', 'One']);
    assert.deepEqual(classTexts(elements, 'up-album'), [
        'Album \u00b7 Test \u00b7 0:04', 'Album \u00b7 Test \u00b7 0:04', 'Originals \u00b7 Test \u00b7 0:04',
        'Album \u00b7 Test \u00b7 0:04', 'Originals \u00b7 Test \u00b7 0:04'
    ]);
    assert.deepEqual(classHrefs(elements, 'up-album-link')[0], '#album=1&view=album');
    assert.deepEqual(classTexts(elements, 'up-title-heading up-played'), ['Recently played']);
    for (const title of findElements(elements, 'class', 'up-title')) {
        title.on.click();
    }
    for (const control of findElements(elements, 'class', 'control')) {
        control.on.click();
    }
    click(elements, 'button button-small', 'Clear');
    findElements(elements, 'class', 'control control-main')[0].on.click();
    assert.deepEqual(app.calls.map(([name, ...args]) => [name, ...args.map((arg) => arg?.title ?? arg)]), [
        ['player.playQueued', 0], ['player.playQueued', 1], ['player.playQueued', 2], ['player.play', 'Four'], ['player.play', 'One'],
        ['player.previous'], ['player.next'],
        ['player.moveQueued', 0, 1], ['player.removeQueued', 0],
        ['player.moveQueued', 1, 0], ['player.moveQueued', 1, 2], ['player.removeQueued', 1],
        ['player.moveQueued', 2, 1], ['player.removeQueued', 2],
        ['player.clearQueue'], ['player.pause']
    ]);

    // An album's website's Now Playing view closes to its album - and nothing playing is its album's to play
    const site = {...app, 'isSite': true};
    assert.deepEqual(classHrefs(playingElements(site), 'button'), ['#']);
    assert.deepEqual(classHrefs(playingElements({...site, 'player': {...app.player, 'song': null}}), 'button'), ['#']);
    assert.equal(
        elementsText(playingElements({...site, 'player': {...app.player, 'song': null}})),
        'CloseNow PlayingNothing is playing. Play the album.'
    );
    assert.deepEqual(
        classTexts(playingElements({...site, 'player': {...app.player, 'queue': []}}), 'text up-empty'),
        ['Nothing is queued. Queue songs from the album.']
    );

    // A song that's paused, with no description, nothing queued, and nothing played
    app.calls.length = 0;
    Object.assign(app.player, {'song': songs[0], 'status': 'paused', 'queue': [], 'history': []});
    const paused = playingElements(app);
    assert.deepEqual(classTexts(paused, 'now-label'), ['Paused']);
    assert.deepEqual(classTexts(paused, 'now-notes'), []);
    assert.deepEqual(classTexts(paused, 'text up-empty'), ['Nothing is queued. Queue songs from an album.']);
    assert.deepEqual(classTexts(paused, 'up-title-heading up-played'), []);
    assert.deepEqual(classTexts(paused, 'button button-small'), []);
    findElements(paused, 'class', 'control control-main')[0].on.click();
    assert.deepEqual(app.calls, [['player.resume']]);

    // A song that's being rendered
    Object.assign(app.player, {'status': 'loading', 'progress': 0.5});
    assert.deepEqual(classTexts(playingElements(app), 'now-label'), ['Getting ready - 50%']);
});
