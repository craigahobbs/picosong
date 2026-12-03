// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {albumElements, albumText, iconElements, libraryElements, playerElements, writtenText} from '../lib/views.js';
import {elementsText, findElements} from '../lib/elements.js';
import {testAlbum, testArtwork, testStorage} from './util.js';
import {Library} from '../lib/library.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Create a mock application - its library is a built-in album and the user's albums, and its "calls" are the calls of
// its methods, and of its player's
function mockApp({albums = [], isSite = false, hasOllama = false, params = {}, state = {}, player = {}, status = {}} = {}) {
    const calls = [];
    const titles = (arg) => (Array.isArray(arg) ? arg.map((item) => item.title) : arg);
    const record = (name) => (...args) => calls.push([name, ...args.map(titles)]);
    const library = new Library(testStorage({'plunk.albums': JSON.stringify(albums)}), testAlbum('Originals', 'One', 'Two'));
    return {
        calls,
        library,
        isSite,
        hasOllama,
        params,
        'state': {'notice': null, 'confirm': null, 'albumEdit': false, 'songRename': false, ...state},
        'player': {
            'song': null, 'status': 'idle', 'queue': [], 'error': null, 'progress': 0, 'time': 0, 'duration': 0,
            ...Object.fromEntries(['play', 'playSongs', 'queueSongs', 'clearQueue', 'pause', 'resume', 'next', 'previous', 'stop'].map(
                (name) => [name, record(`player.${name}`)]
            )),
            ...player
        },
        'voice': {'key': null},
        'targetStatus': (kind, value) => status[value.title] ?? null,
        'input': (id, value) => `${value}!`,
        ...Object.fromEntries(
            [
                'setState', 'onInput', 'onSpeak', 'onPlayAll', 'onLoad', 'onSongSave', 'onDelete', 'onSave', 'onAlbumSave', 'onSite',
                'onSeek', 'onForget', 'onPaste'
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
    const unwritten = {'concept': 'Songs', 'songs': [{'title': 'Two', 'description': 'A waltz'}]};
    assert.equal(albumText({...testAlbum('Album', 'One'), unwritten}), '1 song - 0:04 - 1 not written');
    assert.equal(albumText({...testAlbum('Album'), unwritten}), '0 songs - 1 not written');
});


test('writtenText', () => {
    assert.equal(writtenText({}), null);
    assert.equal(writtenText({'model': 'gemma3:4b'}), 'Written by gemma3:4b');
    assert.equal(writtenText({'prompt': 'A song'}), 'Written from the prompt: A song');
    assert.equal(writtenText({'model': 'gemma3:4b', 'prompt': 'A song'}), 'Written by gemma3:4b from the prompt: A song');
});


test('iconElements', () => {
    const onClick = () => null;
    assert.equal(onClick(), null);
    assert.deepEqual(iconElements('stop', 'Stop', 'control', onClick), {
        'html': 'button',
        'attr': {'type': 'button', 'class': 'control', 'aria-label': 'Stop', 'title': 'Stop'},
        'elem': {
            'svg': 'svg',
            'attr': {'viewBox': '0 0 24 24', 'aria-hidden': 'true', 'class': 'icon'},
            'elem': {'svg': 'path', 'attr': {'d': 'M6,6 L18,6 L18,18 L6,18 Z'}}
        },
        'on': {'click': onClick}
    });
});


test('libraryElements', () => {
    // The library - its buttons, and its albums, each a link to the album's view
    const app = mockApp({'albums': [{...testAlbum('Album', 'Three'), 'artwork': testArtwork()}]});
    const elements = libraryElements(app);
    assert.equal(elementsText(elements), 'Play AllShuffleLoadPasteOriginals2 songs - 0:08Album1 song - 0:04');
    const cards = findElements(elements, 'class', 'card');
    assert.deepEqual(cards.map((card) => card.attr.href), ['#album=0&view=album', '#album=1&view=album']);
    assert.equal(findElements(cards[1], 'class', 'artwork card-artwork')[0].elem.length, 5);
    assert.equal(findElements(elements, 'class', 'notice').length, 0);
    assert.equal(findElements(elements, 'class', 'queue').length, 0);

    // The buttons
    click(elements, 'button', 'Play All');
    click(elements, 'button', 'Shuffle');
    const [load] = findElements(elements, 'id', 'plunk-load');
    load.on.change({'target': 'the input'});
    assert.deepEqual(findElements(elements, 'for', 'plunk-load').map((label) => elementsText(label)), ['Load']);
    click(elements, 'button', 'Paste');
    assert.deepEqual(app.calls, [['onPlayAll', false], ['onPlayAll', true], ['onLoad', 'the input'], ['onPaste']]);

    // The notice, the queue, the playing song's album, and an album that a model is writing
    const {songs} = app.library;
    const playing = mockApp({
        'albums': [testAlbum('Album', 'Three')],
        'state': {'notice': 'A notice'},
        'status': {'Album': 'Writing - 1 of 3 songs'}
    });
    playing.player.song = playing.library.songs[2].song;
    playing.player.queue = playing.library.songs.slice(0, 2).map((entry) => entry.song);
    const playingElements = libraryElements(playing);
    assert.deepEqual(classTexts(playingElements, 'notice'), ['A notice']);
    assert.deepEqual(classTexts(playingElements, 'queue'), ['Up next: One, Two Clear']);
    assert.deepEqual(classTexts(playingElements, 'card-title playing'), ['Album']);
    assert.deepEqual(classTexts(playingElements, 'card-title'), ['Originals']);
    assert.deepEqual(classTexts(playingElements, 'writing'), ['Writing - 1 of 3 songs']);
    click(playingElements, 'button button-small', 'Clear');
    assert.deepEqual(playing.calls, [['player.clearQueue']]);

    // A long queue's first few songs' titles are shown - and the player's error is the notice, if there's no other
    const long = mockApp({'player': {'error': 'A song can\'t be played', 'queue': [0, 1, 0, 1, 0].map((ixSong) => songs[ixSong].song)}});
    assert.deepEqual(classTexts(libraryElements(long), 'queue'), ['Up next: One, Two, One, and 2 more Clear']);
    assert.deepEqual(classTexts(libraryElements(long), 'notice'), ['A song can\'t be played']);
});


test('albumElements, the built-in album', () => {
    const app = mockApp({'params': {'view': 'album', 'album': 0}, 'hasOllama': true});
    app.library.albums[0].album.songs[0].description = 'About One';
    app.library.albums[0].album.songs[1].artwork = testArtwork();
    const elements = albumElements(app, 0);
    assert.equal(
        elementsText(elements),
        'All albumsOriginals2 songs - 0:08PlayQueueThe notes of OriginalsDownload website1OneTest0:04PlayQueueMore2TwoTest0:04PlayQueueMore'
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
        ['player.queueSongs', ['One', 'Two']],
        ['onSite', app.library.albums[0].album],
        ['onSpeak', 'album-0', 'Originals', 'The notes of Originals']
    ]);

    // The songs' buttons
    app.calls.length = 0;
    const [, , , playTwo, queueTwo] = findElements(elements, 'class', 'button button-small').filter((button) => 'on' in button);
    playTwo.on.click();
    queueTwo.on.click();
    assert.deepEqual(app.calls, [['player.play', app.library.songs[1].song], ['player.queueSongs', ['Two']]]);

    // A built-in song's details - its artwork, and its description, which can be read aloud
    const open = mockApp({'params': {'view': 'album', 'album': 0, 'song': 0}});
    open.library.albums[0].album.songs[0].description = 'About One';
    open.voice.key = 'song-0';
    open.player.song = open.library.songs[0].song;
    const openElements = albumElements(open, 0);
    assert.deepEqual(classTexts(openElements, 'song-details'), ['About One']);
    assert.deepEqual(classTexts(openElements, 'song-title playing'), ['One']);
    assert.deepEqual(classTexts(openElements, 'button button-small button-selected'), ['More']);
    assert.equal(findElements(openElements, 'class', 'button button-small button-selected')[0].attr.href, '#album=0&view=album');
    const [speak] = findElements(openElements, 'class', 'speak speak-reading');
    assert.equal(speak.attr['aria-label'], 'Stop reading');
    speak.on.click();
    assert.deepEqual(open.calls, [['onSpeak', 'song-0', 'One', 'About One']]);

    // A built-in song that has nothing to show has no details
    const plain = mockApp({'params': {'view': 'album', 'album': 0, 'song': 1}});
    assert.equal(findElements(albumElements(plain, 0), 'class', 'song-details').length, 0);
    assert.deepEqual(classTexts(albumElements(plain, 0), 'song-actions'), ['PlayQueue', 'PlayQueue']);
    const artwork = mockApp({'params': {'view': 'album', 'album': 0, 'song': 1}});
    artwork.library.albums[0].album.songs[1].artwork = testArtwork();
    assert.equal(findElements(albumElements(artwork, 0), 'class', 'artwork song-artwork').length, 1);
});


test('albumElements, a user album', () => {
    const album = {...testAlbum('Album', 'Three', 'Four'), 'prompt': 'Sea songs', 'model': 'gemma3:4b'};
    Object.assign(album.songs[1], {'prompt': 'A shanty', 'model': 'gemma3:4b', 'description': 'About Four', 'artwork': testArtwork()});
    const params = {'view': 'album', 'album': 1};

    // Without Ollama - the album can be edited, saved, downloaded as a website, and deleted
    const app = mockApp({'albums': [album], params, 'state': {'notice': 'A notice'}});
    const elements = albumElements(app, 1);
    assert.deepEqual(classTexts(elements, 'album-actions'), ['EditSaveDownload websiteDelete']);
    assert.deepEqual(classTexts(elements, 'written'), ['Written by gemma3:4b from the prompt: Sea songs']);
    assert.deepEqual(classTexts(elements, 'notice'), ['A notice']);
    const userAlbum = app.library.albums[1].album;
    for (const text of ['Edit', 'Save', 'Delete']) {
        click(elements, 'button button-small', text);
    }
    assert.deepEqual(app.calls, [['setState', {'albumEdit': true}], ['onSave', userAlbum], ['setState', {'confirm': userAlbum}]]);

    // With Ollama - the album can be changed, written again, and its artwork drawn. An album that a model is writing
    // says so, and so does a song.
    const ollama = mockApp({'albums': [album], params, 'hasOllama': true, 'status': {'Album': 'Writing', 'Four': 'Writing'}});
    const ollamaElements = albumElements(ollama, 1);
    assert.deepEqual(
        classTexts(ollamaElements, 'album-actions'), ['WritingChangeRegenerateDuplicateArtworkEditSaveDownload websiteDelete']
    );
    const hrefs = (found) => found.filter((element) => 'href' in element.attr).map((link) => link.attr.href);
    assert.deepEqual(hrefs(findElements(findElements(ollamaElements, 'class', 'album-actions'), 'class', 'button button-small')), [
        '#album=1&view=create', '#album=1&mode=regenerate&view=create', '#album=1&mode=duplicate&view=create',
        '#album=1&mode=artwork&view=create'
    ]);
    assert.deepEqual(classTexts(ollamaElements, 'song-actions'), ['PlayQueueMore', 'PlayQueueWritingMore']);

    // An album that has no prompt isn't written again - and an album that has no songs and no notes
    const noPrompt = mockApp({'albums': [{'title': 'Empty', 'notes': '', 'songs': []}], params, 'hasOllama': true});
    const noPromptElements = albumElements(noPrompt, 1);
    assert.equal(
        elementsText(noPromptElements), 'All albumsEmpty0 songsChangeArtworkEditSaveDownload websiteDeleteThe album has no songs.'
    );
    assert.equal(findElements(noPromptElements, 'class', 'speak').length, 0);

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


test('albumElements, an album that has songs yet to be written', () => {
    // An album whose writing was interrupted - a model continues it, or the songs that it has yet to have are forgotten
    const unwritten = {'concept': 'Songs of the sea', 'songs': [
        {'title': 'Five', 'description': 'A waltz'}, {'title': 'Six', 'description': 'A march'}
    ]};
    const album = {...testAlbum('Album', 'Three', 'Four'), 'prompt': 'Sea songs', 'model': 'gemma3:4b', unwritten};
    const params = {'view': 'album', 'album': 1};
    const app = mockApp({'albums': [album], params, 'hasOllama': true});
    const elements = albumElements(app, 1);
    assert.deepEqual(classTexts(elements, 'card-text'), ['2 songs - 0:08 - 2 not written']);
    assert.deepEqual(classTexts(elements, 'row unwritten'), ['Not written yet: Five, SixContinueForget']);
    assert.deepEqual(classHrefs(elements, 'button button-small button-primary'), ['#album=1&mode=continue&view=create']);
    click(elements, 'button button-small', 'Forget');
    assert.deepEqual(app.calls, [['onForget', app.library.albums[1].album]]);

    // Without Ollama, it isn't continued - and it's neither continued nor forgotten while a model is writing it
    assert.deepEqual(classTexts(albumElements(mockApp({'albums': [album], params}), 1), 'row unwritten'), [
        'Not written yet: Five, SixForget'
    ]);
    const writing = mockApp({'albums': [album], params, 'hasOllama': true, 'status': {'Album': 'Writing - 2 of 4 songs'}});
    assert.deepEqual(classTexts(albumElements(writing, 1), 'row unwritten'), ['Not written yet: Five, Six']);

    // An album's website doesn't say
    const site = mockApp({'albums': [album], 'isSite': true, 'params': {}});
    assert.deepEqual(classTexts(albumElements(site, 1), 'row unwritten'), []);
});


test('albumElements, a user song', () => {
    const album = testAlbum('Album', 'Three', 'Four');
    Object.assign(album.songs[1], {'prompt': 'A shanty', 'model': 'gemma3:4b', 'description': 'About Four', 'artwork': testArtwork()});

    // A song's details, without Ollama - it can be renamed, saved, and deleted
    const app = mockApp({'albums': [album], 'params': {'view': 'album', 'album': 1, 'song': 3}});
    const [, , , {'song': four}] = app.library.songs;
    const elements = albumElements(app, 1);
    assert.deepEqual(classTexts(elements, 'song-details'), ['About FourWritten by gemma3:4b from the prompt: A shantyRenameSaveDelete']);
    assert.equal(findElements(elements, 'class', 'artwork song-artwork').length, 1);
    for (const text of ['Rename', 'Save', 'Delete']) {
        click(findElements(elements, 'class', 'song-details'), 'button button-small', text);
    }
    findElements(elements, 'class', 'speak')[1].on.click();
    assert.deepEqual(app.calls, [
        ['setState', {'songRename': true}], ['onSave', four], ['setState', {'confirm': four}], ['onSpeak', 'song-3', 'Four', 'About Four']
    ]);

    // With Ollama - it can be changed, written again, and its artwork drawn
    const ollama = mockApp({'albums': [album], 'params': {'view': 'album', 'album': 1, 'song': 3}, 'hasOllama': true});
    const details = findElements(albumElements(ollama, 1), 'class', 'song-details');
    assert.deepEqual(classTexts(details, 'row'), ['ChangeRegenerateDuplicateArtworkRenameSaveDelete']);
    assert.deepEqual(classHrefs(details, 'button button-small'), [
        '#song=3&view=create', '#mode=regenerate&song=3&view=create', '#mode=duplicate&song=3&view=create',
        '#mode=artwork&song=3&view=create'
    ]);

    // A song that has no prompt isn't written again - and it has nothing to show but what can be done with it
    const noPrompt = mockApp({'albums': [album], 'params': {'view': 'album', 'album': 1, 'song': 2}, 'hasOllama': true});
    assert.deepEqual(classTexts(albumElements(noPrompt, 1), 'song-details'), ['ChangeArtworkRenameSaveDelete']);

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


test('albumElements, an album\'s website', () => {
    // An album's website is its album - it can't be changed, and there's no library to go back to
    const app = mockApp({'isSite': true, 'hasOllama': true, 'params': {'song': 0}});
    app.library.albums[0].builtin = false;
    app.library.albums[0].album.songs[0].description = 'About One';
    const elements = albumElements(app, 0);
    assert.equal(
        elementsText(elements),
        'Originals2 songs - 0:08PlayQueueThe notes of Originals1OneTest0:04PlayQueueMoreAbout One2TwoTest0:04PlayQueue'
    );
    assert.equal(findElements(elements, 'class', 'toolbar').length, 0);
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
    assert.deepEqual(findElements(elements, 'class', 'control').map((control) => control.attr['aria-label']), ['Previous', 'Next', 'Stop']);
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
        ['player.previous'], ['player.next'], ['player.stop'], ['player.pause'], ['onSeek', 'the seek bar', false],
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
