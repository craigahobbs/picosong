// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {testAlbum, testStorage} from './util.js';
import {Library} from '../lib/library.js';
import {Player} from '../lib/player.js';
import {strict as assert} from 'node:assert';
import {mockWindow} from './windowMock.js';
import {setImmediate} from 'node:timers';
import test from 'node:test';


// Wait for the promises that are settled to be handled
function settled() {
    return new Promise((resolve) => {
        setImmediate(resolve);
    });
}


// Create a player of a library of two albums - its songs are rendered when a test resolves (or rejects) their renders
function testPlayer(options = {}) {
    const window = mockWindow(options);
    const library = new Library(testStorage(), testAlbum('Originals', 'One', 'Two', 'Three'));
    library.addAlbum(testAlbum('Album', 'Four', 'Five', 'Six'));
    const songs = library.songs.map((entry) => entry.song);
    const renders = [];
    const changes = [];
    const times = [];
    const player = new Player({
        window,
        library,
        'render': (song, onProgress) => new Promise((resolve, reject) => {
            renders.push({song, onProgress, 'resolve': () => resolve(new window.Blob([song.title], {'type': 'audio/wav'})), reject});
        }),
        'artworkImage': 'artworkImage' in options ? options.artworkImage : () => Promise.resolve('data:image/png;base64,AAAA'),
        'onChange': 'onChange' in options ? options.onChange : () => changes.push([player.status, player.song?.title ?? null]),
        'onTime': 'onTime' in options ? options.onTime : () => times.push(player.time)
    });
    return {window, library, songs, renders, changes, times, player, 'audio': player.audio, 'session': window.navigator.mediaSession};
}


// Play a song - it's rendered, and its audio plays
async function playSong(test_, song) {
    const {player, renders, audio} = test_;
    const renderCount = renders.length;
    player.play(song);
    if (renders.length > renderCount) {
        renders.at(-1).resolve();
    }
    await settled();
    audio.listeners.play();
}


test('Player', async () => {
    const test_ = testPlayer();
    const {window, songs, renders, changes, times, player, audio, session} = test_;
    assert.equal(player.song, null);
    assert.equal(player.status, 'idle');
    assert.equal(player.time, 0);
    assert.equal(player.duration, 0);
    assert.equal(audio.preload, 'auto');

    // The operating system's media controls - a control that the browser doesn't have is left out
    const actions = ['play', 'pause', 'stop', 'previoustrack', 'nexttrack', 'seekto', 'seekbackward', 'seekforward'];
    assert.deepEqual(Object.keys(session.handlers), actions);
    assert.deepEqual(Object.keys(testPlayer({'unsupported': ['seekforward', 'stop']}).session.handlers), [
        'play', 'pause', 'previoustrack', 'nexttrack', 'seekto', 'seekbackward'
    ]);

    // Play a song - silence is played at the click, and the song is rendered
    player.play(songs[0]);
    assert.equal(audio.src.startsWith('data:audio/wav;base64,UklGR'), true);
    assert.deepEqual(audio.calls, ['play', 'pause']);
    assert.equal(player.song, songs[0]);
    assert.equal(player.status, 'loading');
    assert.equal(player.progress, 0);
    assert.equal(player.time, 0);
    assert.equal(player.duration, 4);
    assert.deepEqual(changes, [['loading', 'One']]);
    assert.equal(renders.length, 1);
    assert.equal(renders[0].song, songs[0]);
    assert.equal(session.metadata.title, 'One');
    assert.equal(session.metadata.artist, 'Test');
    assert.equal(session.metadata.album, 'Originals');
    assert.equal(session.playbackState, 'paused');
    assert.deepEqual(session.positions, []);

    // The audio element's events before the song plays aren't the song's
    audio.listeners.play();
    audio.listeners.ended();
    audio.listeners.timeupdate();
    assert.equal(player.status, 'loading');
    assert.deepEqual(times, []);

    // The rendering's progress
    renders[0].onProgress(0.5);
    assert.equal(player.progress, 0.5);
    assert.deepEqual(changes.at(-1), ['loading', 'One']);

    // The song is rendered - its audio plays, and its artwork is the media controls'
    renders[0].resolve();
    await settled();
    assert.equal(audio.src, 'blob:1');
    assert.equal(player.url, 'blob:1');
    assert.deepEqual(audio.calls, ['play', 'pause', 'play']);
    audio.listeners.play();
    assert.equal(player.status, 'playing');
    assert.equal(session.playbackState, 'playing');
    assert.deepEqual(session.metadata.artwork, ['96x96', '256x256', '512x512'].map(
        (sizes) => ({'src': 'data:image/png;base64,AAAA', sizes, 'type': 'image/png'})
    ));
    assert.deepEqual(session.positions.at(-1), {'duration': 4, 'playbackRate': 1, 'position': 0});

    // The song's time, and its length - the audio's, when it's known
    audio.currentTime = 1.5;
    audio.duration = 4.9;
    audio.listeners.loadedmetadata();
    audio.listeners.timeupdate();
    assert.equal(player.time, 1.5);
    assert.equal(player.duration, 4.9);
    assert.deepEqual(times, [1.5]);
    assert.deepEqual(session.positions.at(-1), {'duration': 4.9, 'playbackRate': 1, 'position': 1.5});
    audio.playbackRate = 0;
    audio.listeners.ratechange();
    assert.deepEqual(session.positions.at(-1), {'duration': 4.9, 'playbackRate': 1, 'position': 1.5});
    audio.playbackRate = 1;

    // Pause and resume - by the player, and by the operating system's media controls
    player.resume();
    player.pause();
    assert.deepEqual(audio.calls.at(-1), 'pause');
    audio.listeners.pause();
    assert.equal(player.status, 'paused');
    assert.equal(session.playbackState, 'paused');
    player.pause();
    session.handlers.play();
    await settled();
    audio.listeners.play();
    assert.equal(player.status, 'playing');
    session.handlers.pause();
    audio.listeners.pause();
    assert.equal(player.status, 'paused');
    player.resume();
    await settled();
    audio.listeners.play();
    assert.equal(audio.calls.filter((call) => call === 'play').length, 4);

    // Seek - by the player and by the media controls, within the song
    player.seek(3);
    assert.equal(audio.currentTime, 3);
    assert.deepEqual(times.at(-1), 3);
    session.handlers.seekto({'seekTime': 9});
    assert.equal(audio.currentTime, 4.9);
    session.handlers.seekbackward({});
    assert.equal(audio.currentTime, 0);
    session.handlers.seekbackward({'seekOffset': 5});
    assert.equal(audio.currentTime, 0);
    session.handlers.seekforward({'seekOffset': 2});
    assert.equal(audio.currentTime, 2);
    session.handlers.seekforward({});
    assert.equal(audio.currentTime, 4.9);
    session.handlers.seekto({'seekTime': 0});
    audio.listeners.seeked();
    assert.deepEqual(session.positions.at(-1), {'duration': 4.9, 'playbackRate': 1, 'position': 0});

    // The music plays under a voice
    player.duck(true);
    assert.equal(audio.volume, 0.3);
    player.duck(false);
    assert.equal(audio.volume, 1);

    // Stop - by the media controls
    session.handlers.stop();
    assert.equal(player.song, null);
    assert.equal(player.status, 'idle');
    assert.equal(player.url, null);
    assert.equal(session.metadata, null);
    assert.equal(session.playbackState, 'none');
    assert.deepEqual(audio.calls.slice(-2), ['pause', 'removeAttribute src']);
    player.seek(1);
    player.pause();
    player.resume();
    assert.deepEqual(audio.calls.slice(-2), ['pause', 'removeAttribute src']);

    // A song that was rendered isn't rendered again - and silence isn't played again
    const playCount = audio.calls.filter((call) => call === 'play').length;
    await playSong(test_, songs[0]);
    assert.equal(renders.length, 1);
    assert.equal(player.status, 'playing');
    assert.equal(audio.calls.filter((call) => call === 'play').length, playCount + 1);
    assert.equal(window.revoked.length, 0);
});


test('Player, queue', async () => {
    const test_ = testPlayer();
    const {songs, renders, changes, player, audio, session} = test_;

    // Queue songs when no song is playing - the first plays, and the next is rendered so that it plays as soon as
    // the first ends
    player.queueSongs([songs[0], songs[1]]);
    assert.equal(player.song, songs[0]);
    assert.deepEqual(player.queue, [songs[1]]);
    renders[0].resolve();
    await settled();
    audio.listeners.play();
    assert.deepEqual(renders.map((render) => render.song.title), ['One', 'Two']);

    // Queue songs when a song is playing - they follow the queued songs
    player.queueSongs([songs[2], songs[3]]);
    assert.deepEqual(player.queue, [songs[1], songs[2], songs[3]]);
    assert.deepEqual(changes.at(-1), ['playing', 'One']);
    assert.equal(renders.length, 2);

    // The song ends - the next queued song plays
    renders[1].resolve();
    audio.ended = true;
    audio.listeners.pause();
    assert.equal(player.status, 'playing');
    audio.listeners.ended();
    audio.ended = false;
    assert.equal(player.song, songs[1]);
    assert.equal(player.status, 'loading');
    assert.deepEqual(player.history, [songs[0]]);
    await settled();
    audio.listeners.play();
    assert.equal(audio.src, 'blob:2');
    assert.deepEqual(renders.map((render) => render.song.title), ['One', 'Two', 'Three']);

    // The media controls' next and previous songs - the previous song is the song before, unless the playing song has
    // played for more than a few seconds (it starts over)
    session.handlers.nexttrack();
    renders[2].resolve();
    await settled();
    audio.listeners.play();
    assert.equal(player.song, songs[2]);
    assert.deepEqual(player.history, [songs[0], songs[1]]);
    audio.currentTime = 10;
    session.handlers.previoustrack();
    assert.equal(player.song, songs[2]);
    assert.equal(audio.currentTime, 0);
    session.handlers.previoustrack();
    await settled();
    audio.listeners.play();
    assert.equal(player.song, songs[1]);
    assert.deepEqual(player.history, [songs[0]]);
    assert.deepEqual(player.queue, [songs[2], songs[3]]);
    player.previous();
    await settled();
    audio.listeners.play();
    assert.equal(player.song, songs[0]);
    assert.deepEqual(player.history, []);
    audio.currentTime = 2;
    player.previous();
    assert.equal(player.song, songs[0]);
    assert.equal(audio.currentTime, 0);

    // Clear the queue - the playing song is the last
    player.clearQueue();
    assert.deepEqual(player.queue, []);
    assert.deepEqual(changes.at(-1), ['playing', 'One']);
    player.next();
    assert.equal(player.song, null);
    assert.equal(player.status, 'idle');

    // Play songs - they replace the queue. No songs stop the player.
    player.queueSongs([songs[4]]);
    player.playSongs([songs[1], songs[2]]);
    assert.equal(player.song, songs[1]);
    assert.deepEqual(player.queue, [songs[2]]);
    player.playSongs([]);
    assert.equal(player.song, null);
    assert.deepEqual(player.queue, []);
});


test('Player, audio', async () => {
    const test_ = testPlayer();
    const {window, songs, renders, player, audio} = test_;

    // The audio of the songs that were played longest ago is discarded - not the playing song's, or the next's
    for (const song of songs.slice(0, 4)) {
        await playSong(test_, song);
    }
    assert.equal(player.audios.size, 4);
    assert.deepEqual(window.revoked, []);
    player.queueSongs([songs[0]]);
    await playSong(test_, songs[4]);
    assert.deepEqual([...player.audios.keys()], [songs[2], songs[3], songs[4], songs[0]]);
    await settled();
    assert.deepEqual(window.revoked, ['blob:2']);

    // A song that can't be rendered isn't played - the next queued song is
    player.play(songs[5]);
    renders.at(-1).reject(new Error('No audio'));
    await settled();
    assert.equal(player.error, '"Six" can\'t be played: No audio');
    assert.equal(player.song, songs[0]);
    assert.equal(player.audios.has(songs[5]), false);
    await settled();
    audio.listeners.play();
    assert.equal(player.status, 'playing');
    assert.equal(player.error, '"Six" can\'t be played: No audio');

    // Another song is started while a song is rendered - the first song's audio isn't played, and its failure isn't
    // the player's
    player.stop();
    player.audios.clear();
    player.play(songs[1]);
    const [first] = renders.slice(-1);
    player.play(songs[2]);
    const [second] = renders.slice(-1);
    assert.equal(player.error, null);
    first.onProgress(0.5);
    assert.equal(player.progress, 0);
    first.resolve();
    await settled();
    assert.equal(player.status, 'loading');
    assert.equal(player.url, null);
    second.resolve();
    await settled();
    assert.equal(audio.src, player.audios.get(songs[2]).url);
    player.play(songs[5]);
    const [third] = renders.slice(-1);
    player.play(songs[2]);
    third.reject(new Error('No audio'));
    await settled();
    assert.equal(player.error, null);
    assert.equal(player.song, songs[2]);

    // A queued song that can't be rendered ahead
    player.queueSongs([songs[5]]);
    renders.at(-1).reject(new Error('No audio'));
    await settled();
    assert.equal(player.song, songs[2]);

    // The browser doesn't let the audio start - the song is paused
    player.stop();
    audio.playError = new Error('Not allowed');
    player.play(songs[2]);
    await settled();
    assert.equal(player.status, 'paused');
    assert.equal(player.song, songs[2]);
    audio.playError = null;
    player.resume();
    await settled();
    audio.listeners.play();
    assert.equal(player.status, 'playing');

    // The audio can't be resumed after the player is stopped
    audio.listeners.pause();
    audio.playError = new Error('Not allowed');
    player.resume();
    player.stop();
    await settled();
    assert.equal(player.status, 'idle');
});


test('Player, library', async () => {
    const test_ = testPlayer();
    const {window, library, songs, player, audio, session} = test_;
    await playSong(test_, songs[3]);
    await playSong(test_, songs[4]);
    player.queueSongs([songs[5], songs[0]]);
    await settled();

    // A song's title changes - the media controls have it
    songs[4].title = 'Renamed';
    library.changed();
    assert.equal(session.metadata.title, 'Renamed');
    assert.equal(player.song, songs[4]);

    // A queued song and a song that was played are deleted - their audio is discarded
    library.deleteSong(songs[5]);
    library.deleteSong(songs[3]);
    assert.deepEqual(player.queue, [songs[0]]);
    assert.deepEqual(player.history, []);
    assert.deepEqual([...player.audios.keys()], [songs[4]]);
    await settled();
    assert.equal(window.revoked.length, 1);

    // The playing song is deleted - the next queued song plays
    library.deleteSong(songs[4]);
    assert.equal(player.song, songs[0]);
    assert.deepEqual(player.history, []);
    test_.renders.at(-1).resolve();
    await settled();
    audio.listeners.play();
    assert.equal(player.status, 'playing');

    // A song whose render failed, and is deleted
    player.queueSongs([songs[1]]);
    library.albums[0].album.songs.splice(1, 1);
    test_.renders.at(-1).reject(new Error('No audio'));
    library.changed();
    await settled();
    assert.deepEqual(player.queue, []);
});


test('Player, media controls', async () => {
    // A browser that has no media controls
    const none = testPlayer({'mediaSession': false});
    assert.equal(none.player.mediaSession, null);
    await playSong(none, none.songs[0]);
    none.audio.listeners.loadedmetadata();
    assert.equal(none.player.status, 'playing');

    // A browser whose media controls have no position, and a player that has no artwork images and no change and
    // time functions
    const plain = testPlayer({'artworkImage': null, 'onChange': null, 'onTime': null});
    delete plain.session.setPositionState;
    await playSong(plain, plain.songs[0]);
    plain.audio.listeners.timeupdate();
    assert.equal(plain.session.metadata.title, 'One');
    assert.equal('artwork' in plain.session.metadata, false);

    // An artwork that has no image, or whose image can't be made - and an image that's made after its song is over
    for (const artworkImage of [() => Promise.resolve(null), () => Promise.reject(new Error('No image'))]) {
        const noImage = testPlayer({artworkImage});
        await playSong(noImage, noImage.songs[0]);
        assert.equal('artwork' in noImage.session.metadata, false);
    }
    const resolveImages = [];
    const late = testPlayer({'artworkImage': () => new Promise((resolve) => {
        resolveImages.push(resolve);
    })});
    await playSong(late, late.songs[0]);
    await playSong(late, late.songs[1]);
    resolveImages[0]('data:image/png;base64,AAAA');
    await settled();
    assert.equal(late.session.metadata.title, 'Two');
    assert.equal('artwork' in late.session.metadata, false);

    // Songs of the same title on other albums are other songs
    const same = testPlayer();
    same.library.addAlbum(testAlbum('Other', 'One'));
    await playSong(same, same.songs[0]);
    await playSong(same, same.library.songs.at(-1).song);
    assert.equal(same.session.metadata.album, 'Other');
});
