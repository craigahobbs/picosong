// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {MockAudioContext, MockOfflineAudioContext} from '../lib/audioMock.js';
import {Player, storagePlayAs, storagePlayer} from '../../static/app/player.js';
import {testAlbum, testStorage} from './util.js';
import {Library} from '../../static/app/library.js';
import {Output} from '../../static/app/output.js';
import {SongAudio} from '../../lib/play.js';
import {strict as assert} from 'node:assert';
import {mockWindow} from './windowMock.js';
import {renderSeconds} from '../../lib/render.js';
import test from 'node:test';


// Wait for the promises that are settled to be handled
function settled() {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}


// The sample rate of the test songs' audio
const sampleRate = 10;


// Create a player of a library of two albums - its songs' audio is rendered when a test adds it (see "feed")
function testPlayer(options = {}) {
    const window = mockWindow(options);
    window.AudioContext = MockAudioContext;
    const library = new Library(testStorage(), testAlbum('Originals', 'One', 'Two', 'Three'));
    library.addAlbum(testAlbum('Album', 'Four', 'Five', 'Six'));
    const songs = library.songs.map((entry) => entry.song);
    const renders = [];
    const changes = [];
    const times = [];
    const output = new Output(window);
    const player = new Player({
        window,
        library,
        output,
        'render': (song, onProgress) => {
            const audio = new SongAudio(Math.ceil(renderSeconds(song) * sampleRate), sampleRate);
            renders.push({song, onProgress, audio});
            return audio;
        },
        'artworkImage': 'artworkImage' in options ? options.artworkImage : () => Promise.resolve('data:image/png;base64,AAAA'),
        'onChange': 'onChange' in options ? options.onChange : () => changes.push([player.status, player.song?.title ?? null]),
        'onTime': 'onTime' in options ? options.onTime : () => times.push(player.time),
        'storage': options.storage ?? null
    });
    return {window, library, songs, renders, changes, times, output, player, 'session': window.navigator.mediaSession};
}


// Render a song's audio - all of it, as one block
function feed(render) {
    render.audio.add([new Float32Array(render.audio.length), new Float32Array(render.audio.length)]);
    render.audio.end();
}


// Render the audio of the songs that aren't rendered
function feedAll(test_) {
    for (const render of test_.renders) {
        if (!render.audio.done && render.audio.error === null) {
            feed(render);
        }
    }
}


// Play a song - its audio is rendered, if it isn't, and it plays
async function playSong(test_, song) {
    const {player, renders} = test_;
    const renderCount = renders.length;
    player.play(song);
    if (renders.length > renderCount) {
        feed(renders.at(-1));
    }
    await settled();
}


// End the playing song - its blocks have played
function endSong(test_) {
    for (const source of [...test_.player.playback.sources]) {
        source.onended();
    }
}


test('Player', async () => {
    const test_ = testPlayer();
    const {window, songs, renders, changes, times, output, player, session} = test_;
    assert.equal(player.song, null);
    assert.equal(player.status, 'idle');
    assert.equal(player.time, 0);
    assert.equal(player.duration, 0);

    // The operating system's media controls - a control that the browser doesn't have is left out
    const actions = ['play', 'pause', 'stop', 'previoustrack', 'nexttrack', 'seekto', 'seekbackward', 'seekforward'];
    assert.deepEqual(Object.keys(session.handlers), actions);
    assert.deepEqual(Object.keys(testPlayer({'unsupported': ['seekforward', 'stop']}).session.handlers), [
        'play', 'pause', 'previoustrack', 'nexttrack', 'seekto', 'seekbackward'
    ]);

    // Play a song - the output starts at the click, and the song is rendered
    player.play(songs[0]);
    const {context, element} = output;
    assert.deepEqual(context.calls, ['resume']);
    assert.deepEqual(element.calls, ['play']);
    assert.deepEqual([...output.holds], ['music']);
    assert.equal(player.song, songs[0]);
    assert.equal(player.status, 'loading');
    assert.equal(player.progress, 0);
    assert.equal(player.time, 0);
    assert.equal(player.duration, renderSeconds(songs[0]));
    assert.deepEqual(changes, [['loading', 'One']]);
    assert.equal(renders.length, 1);
    assert.equal(renders[0].song, songs[0]);
    assert.equal(session.metadata.title, 'One');
    assert.equal(session.metadata.artist, 'Test');
    assert.equal(session.metadata.album, 'Originals');
    assert.equal(session.playbackState, 'paused');
    assert.deepEqual(session.positions, [{'duration': player.duration, 'playbackRate': 1, 'position': 0}]);

    // The rendering's progress
    renders[0].onProgress(0.5);
    assert.equal(player.progress, 0.5);
    assert.deepEqual(changes.at(-1), ['loading', 'One']);

    // The song's first audio is rendered - it plays into the output's music, its time is updated as it plays, and its
    // artwork is the media controls'
    feed(renders[0]);
    assert.equal(player.status, 'playing');
    assert.deepEqual(context.sources[0].connections, [output.music]);
    assert.equal(context.sources[0].startTime, 0.05);
    assert.deepEqual(window.intervals.map(([, ms]) => ms), [250]);
    assert.equal(session.playbackState, 'playing');
    await settled();
    assert.deepEqual(session.metadata.artwork, ['96x96', '256x256', '512x512'].map(
        (sizes) => ({'src': 'data:image/png;base64,AAAA', sizes, 'type': 'image/png'})
    ));
    context.currentTime = 1.55;
    assert.equal(player.time, 1.5);
    window.intervals[0][0]();
    assert.deepEqual(times, [1.5]);
    renders[0].onProgress(1);
    assert.equal(player.progress, 0.5);

    // Pause and resume - by the player, and by the operating system's media controls. The song's audio is kept, and it
    // plays from where it was paused.
    player.resume();
    player.pause();
    assert.equal(player.status, 'paused');
    assert.equal(player.time, 1.5);
    assert.equal(context.sources[0].onended, null);
    assert.deepEqual(window.intervals, [null]);
    assert.deepEqual(output.holds.size, 0);
    assert.deepEqual(element.calls.at(-1), 'pause');
    assert.deepEqual(context.calls.at(-1), 'suspend');
    assert.equal(session.playbackState, 'paused');
    player.pause();
    session.handlers.play();
    assert.equal(player.status, 'loading');
    await settled();
    assert.equal(player.status, 'playing');
    assert.equal(context.sources[1].buffer.length, renders[0].audio.length - 15);
    session.handlers.pause();
    assert.equal(player.status, 'paused');
    player.resume();
    await settled();
    assert.equal(player.status, 'playing');
    assert.equal(renders.length, 1);

    // Seek - by the player and by the media controls, within the song
    player.seek(3);
    assert.deepEqual(times.at(-1), 3);
    await settled();
    assert.equal(player.time, 3);
    session.handlers.seekbackward({});
    await settled();
    assert.equal(player.time, 0);
    session.handlers.seekforward({'seekOffset': 2});
    await settled();
    assert.equal(player.time, 2);
    session.handlers.seekbackward({'seekOffset': 5});
    await settled();
    assert.equal(player.time, 0);
    session.handlers.seekto({'seekTime': 1});
    await settled();
    assert.equal(player.time, 1);

    // Seek a paused song - it plays from there when it's resumed
    player.pause();
    player.seek(2);
    assert.equal(player.time, 2);
    assert.equal(player.status, 'paused');
    assert.deepEqual(session.positions.at(-1), {'duration': player.duration, 'playbackRate': 1, 'position': 2});
    player.resume();
    await settled();
    assert.equal(player.time, 2);

    // Seek to the end - the song is over
    session.handlers.seekforward({});
    await settled();
    assert.equal(player.song, null);

    // A song that was rendered isn't rendered again - stop it, by the media controls
    await playSong(test_, songs[0]);
    assert.equal(renders.length, 1);
    assert.equal(player.status, 'playing');
    session.handlers.stop();
    assert.equal(player.song, null);
    assert.equal(player.status, 'idle');
    assert.equal(player.time, 0);
    assert.equal(session.metadata, null);
    assert.equal(session.playbackState, 'none');
    assert.equal(output.holds.size, 0);
    const sourceCount = context.sources.length;
    player.seek(1);
    player.pause();
    player.resume();
    await settled();
    assert.equal(context.sources.length, sourceCount);
    assert.equal(player.status, 'idle');
});


test('Player, queue', async () => {
    const test_ = testPlayer();
    const {songs, renders, changes, output, player, session} = test_;

    // Queue songs when no song is playing - the first plays, and the next starts at its end, when it's known
    player.queueSongs([songs[0], songs[1]]);
    assert.equal(player.song, songs[0]);
    assert.deepEqual(player.queue, [songs[1]]);
    feed(renders[0]);
    assert.deepEqual(renders.map((render) => render.song.title), ['One', 'Two']);
    assert.equal(player.following.song, songs[1]);

    // Queue songs when a song is playing - they follow the queued songs
    player.queueSongs([songs[2], songs[3]]);
    assert.deepEqual(player.queue, [songs[1], songs[2], songs[3]]);
    assert.deepEqual(changes.at(-1), ['playing', 'One']);
    assert.equal(renders.length, 2);

    // The song ends - the next song, which started at its end, is the playing song
    const {context} = output;
    feed(renders[1]);
    const [first, second] = context.sources;
    assert.equal(second.startTime, first.startTime + renders[0].audio.seconds);
    endSong(test_);
    assert.equal(player.song, songs[1]);
    assert.equal(player.status, 'playing');
    assert.deepEqual(player.history, [songs[0]]);
    assert.deepEqual(player.queue, [songs[2], songs[3]]);
    assert.equal(player.time, 0);
    assert.deepEqual(changes.at(-1), ['playing', 'Two']);
    assert.deepEqual(renders.map((render) => render.song.title), ['One', 'Two', 'Three']);

    // The media controls' next and previous songs - the previous song is the song before, unless the playing song has
    // played for more than a few seconds (it starts over)
    session.handlers.nexttrack();
    feed(renders[2]);
    await settled();
    assert.equal(player.song, songs[2]);
    assert.deepEqual(player.history, [songs[0], songs[1]]);
    context.currentTime += 4;
    assert.equal(player.time > 3, true);
    session.handlers.previoustrack();
    await settled();
    assert.equal(player.song, songs[2]);
    assert.equal(player.time, 0);
    session.handlers.previoustrack();
    await settled();
    assert.equal(player.song, songs[1]);
    assert.deepEqual(player.history, [songs[0]]);
    assert.deepEqual(player.queue, [songs[2], songs[3]]);
    player.previous();
    feedAll(test_);
    await settled();
    assert.equal(player.song, songs[0]);
    assert.deepEqual(player.history, []);
    player.previous();
    await settled();
    assert.equal(player.song, songs[0]);

    // Clear the queue - the playing song is the last, and it doesn't start the next song at its end
    assert.notEqual(player.following, null);
    player.clearQueue();
    assert.deepEqual(player.queue, []);
    assert.equal(player.following, null);
    assert.deepEqual(changes.at(-1), ['playing', 'One']);
    endSong(test_);
    assert.equal(player.song, null);
    assert.equal(player.status, 'idle');

    // Play songs - they replace the queue. No songs stop the player.
    player.queueSongs([songs[4]]);
    player.playSongs([songs[1], songs[2]]);
    assert.equal(player.song, songs[1]);
    assert.deepEqual(player.queue, [songs[2]]);
    player.next();
    assert.equal(player.song, songs[2]);
    player.playSongs([]);
    assert.equal(player.song, null);
    assert.deepEqual(player.queue, []);
});


test('Player, the queue\'s songs', () => {
    const test_ = testPlayer();
    const {songs, renders, changes, player} = test_;
    player.playSongs(songs.slice(0, 4));
    feed(renders[0]);
    assert.equal(player.following.song, songs[1]);

    // A queued song moves - the next song's playback is the first queued song's
    player.moveQueued(0, 2);
    assert.deepEqual(player.queue, [songs[2], songs[3], songs[1]]);
    assert.equal(player.following.song, songs[2]);
    assert.deepEqual(changes.at(-1), ['playing', 'One']);
    const {following} = player;
    player.moveQueued(2, 1);
    assert.deepEqual(player.queue, [songs[2], songs[1], songs[3]]);
    assert.equal(player.following, following);

    // A queued song is removed
    player.removeQueued(0);
    assert.deepEqual(player.queue, [songs[1], songs[3]]);
    assert.equal(player.following.song, songs[1]);
    player.removeQueued(1);
    player.removeQueued(0);
    assert.deepEqual(player.queue, []);
    assert.equal(player.following, null);

    // A queued song plays now - the songs queued before it are skipped
    player.queueSongs([songs[4], songs[5], songs[0]]);
    player.playQueued(1);
    assert.equal(player.song, songs[5]);
    assert.deepEqual(player.queue, [songs[0]]);
    assert.deepEqual(player.history, [songs[0]]);
});


test('Player, audio', async () => {
    const test_ = testPlayer();
    const {songs, renders, player} = test_;

    // The audio of the songs that were played longest ago is discarded - not the playing song's, or the next's
    for (const song of songs.slice(0, 4)) {
        await playSong(test_, song);
    }
    assert.deepEqual([...player.audios.keys()], [songs[1], songs[2], songs[3]]);
    player.queueSongs([songs[0]]);
    assert.deepEqual([...player.audios.keys()], [songs[2], songs[3], songs[0]]);
    assert.equal(renders.length, 5);

    // A song that's discarded while it's rendered - its rendering is stopped
    player.play(songs[4]);
    const [rendering] = renders.slice(-1);
    for (const song of songs.slice(1, 4)) {
        player.play(song);
    }
    assert.equal(rendering.audio.error.message, 'The song is not rendered');

    // A song that can't be rendered isn't played - the next queued song is. Its audio isn't kept.
    player.playSongs([songs[5], songs[0]]);
    renders.at(-1).audio.end(new Error('No audio'));
    assert.equal(player.song, songs[0]);
    assert.equal(player.error, '"Six" can\'t be played: No audio');
    assert.equal(player.audios.has(songs[5]), false);
    feedAll(test_);
    await settled();
    assert.equal(player.status, 'playing');
    assert.equal(player.error, '"Six" can\'t be played: No audio');

    // The next song can't be rendered - it's played as any other song is, at the song's end
    player.queueSongs([songs[5]]);
    const [failing] = renders.slice(-1);
    assert.equal(player.following.song, songs[5]);
    failing.audio.end(new Error('No audio'));
    assert.equal(player.following, null);
    endSong(test_);
    assert.equal(player.song, songs[5]);
    assert.notEqual(renders.at(-1), failing);
    renders.at(-1).audio.end(new Error('No audio'));
    assert.equal(player.song, null);
    assert.equal(player.error, '"Six" can\'t be played: No audio');

    // The next song isn't rendered when the song ends - it's loading until it is
    await playSong(test_, songs[0]);
    player.queueSongs([songs[4]]);
    endSong(test_);
    assert.equal(player.song, songs[4]);
    assert.equal(player.status, 'loading');
    feed(renders.at(-1));
    assert.equal(player.status, 'playing');

    // A song that's paused while it's loading
    player.play(songs[2]);
    player.play(songs[3]);
    player.pause();
    assert.equal(player.status, 'paused');
    player.resume();
    assert.equal(player.status, 'loading');

    // The browser broke the audio context, and the voice starts the output again - the song plays on in the new one
    feedAll(test_);
    await settled();
    assert.equal(player.status, 'playing');
    const brokenPlayback = player.playback;
    test_.output.context.state = 'closed';
    test_.output.hold('voice');
    assert.notEqual(player.playback, brokenPlayback);
    assert.equal(player.playback.context, test_.output.context);
    assert.equal(player.song, songs[3]);
    await settled();
    assert.equal(player.status, 'playing');

    // ... a paused song isn't played - it plays in the new one when it's resumed
    player.pause();
    test_.output.context.state = 'closed';
    test_.output.hold('voice');
    assert.equal(player.status, 'paused');
});


test('Player, library', async () => {
    const test_ = testPlayer();
    const {library, songs, renders, player, session} = test_;
    await playSong(test_, songs[3]);
    await playSong(test_, songs[4]);
    player.queueSongs([songs[5], songs[0]]);
    assert.equal(player.following.song, songs[5]);

    // A song's title changes - the media controls have it, and the next song starts at the song's end again
    songs[4].title = 'Renamed';
    library.changed();
    assert.equal(session.metadata.title, 'Renamed');
    assert.equal(player.song, songs[4]);
    assert.equal(player.following.song, songs[5]);

    // A queued song and a song that was played are deleted - their audio is discarded
    const queuedAudio = player.audios.get(songs[5]);
    library.deleteSong(songs[5]);
    library.deleteSong(songs[3]);
    assert.deepEqual(player.queue, [songs[0]]);
    assert.deepEqual(player.history, []);
    assert.deepEqual([...player.audios.keys()], [songs[4], songs[0]]);
    assert.equal(queuedAudio.error.message, 'The song is not rendered');
    assert.equal(player.following.song, songs[0]);

    // The playing song is deleted - the next queued song plays
    library.deleteSong(songs[4]);
    assert.equal(player.song, songs[0]);
    assert.deepEqual(player.history, []);
    feed(renders.at(-1));
    assert.equal(player.status, 'playing');
});


test('Player, media controls', async () => {
    // A browser that has no media controls
    const none = testPlayer({'mediaSession': false});
    assert.equal(none.player.mediaSession, null);
    await playSong(none, none.songs[0]);
    assert.equal(none.player.status, 'playing');

    // A browser whose media controls have no position, and a player that has no artwork images and no change and
    // time functions
    const plain = testPlayer({'artworkImage': null, 'onChange': null, 'onTime': null});
    delete plain.session.setPositionState;
    await playSong(plain, plain.songs[0]);
    plain.player.seek(1);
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


test('Player, its state stored and restored', async () => {
    const storage = testStorage();
    const test_ = testPlayer({storage});
    const {window, library, songs, renders, output, player, session} = test_;
    const stored = () => JSON.parse(storage.items[storagePlayer]);

    // The player's state is stored as it changes - its song, its time, its queue, and the songs played
    player.playSongs([songs[0], songs[1], songs[4]]);
    feed(renders[0]);
    await settled();
    player.next();
    feedAll(test_);
    await settled();
    output.context.currentTime += 1.5;
    player.pause();
    assert.deepEqual(stored(), {'song': [1, 'Two'], 'time': 1.5, 'queue': [[4, 'Five']], 'history': [[0, 'One']]});

    // ... its time every few seconds as it plays, and as it's sought
    player.resume();
    feedAll(test_);
    await settled();
    output.context.currentTime += 2;
    const [[tick]] = window.intervals.filter((interval) => interval !== null);
    for (let ix = 0; ix < 20; ix++) {
        tick();
    }
    assert.equal(stored().time, 3.5);
    player.seek(2);
    assert.equal(stored().time, 2);
    player.pause();

    // A page loaded again has the player's song, paused at its time, its queue, and the songs played
    const again = new Player({window, library, output, 'storage': testStorage(storage.items)});
    assert.equal(again.song, songs[1]);
    assert.equal(again.status, 'paused');
    assert.equal(again.time, 2);
    assert.deepEqual(again.queue, [songs[4]]);
    assert.deepEqual(again.history, [songs[0]]);
    assert.equal(session.metadata.title, 'Two');
    assert.equal(session.playbackState, 'paused');

    // The library changes - its songs' indexes change, and they're stored again
    player.play(songs[4]);
    feedAll(test_);
    await settled();
    player.pause();
    assert.deepEqual(stored().song, [4, 'Five']);
    library.deleteSong(songs[3]);
    assert.deepEqual(stored().song, [3, 'Five']);

    // Stopped, the player has no state to store
    player.stop();
    assert.equal(storagePlayer in storage.items, false);
    assert.equal(new Player({window, library, output, 'storage': testStorage(storage.items)}).song, null);

    // A state that isn't one, or whose song isn't the library's, isn't restored - a time past the song's end is its start
    const restored = (state) => {
        const stateStorage = testStorage({[storagePlayer]: typeof state === 'string' ? state : JSON.stringify(state)});
        return new Player({window, library, output, 'storage': stateStorage});
    };
    assert.equal(restored('{').song, null);
    assert.equal(restored(7).song, null);
    assert.equal(restored({'song': [0, 'Other']}).song, null);
    assert.equal(restored({'song': [9, 'One']}).song, null);
    assert.equal(restored({'song': 'One'}).song, null);
    assert.equal(restored({'song': [0.5, 'One']}).song, null);
    const noTime = restored({'song': [0, 'One'], 'time': 1e9, 'queue': [[3, 'Five'], [3, 'Other']], 'history': 'none'});
    assert.equal(noTime.song, songs[0]);
    assert.equal(noTime.time, 0);
    assert.deepEqual(noTime.queue, [songs[4]]);
    assert.deepEqual(noTime.history, []);
    assert.equal(restored({'song': [0, 'One'], 'time': 'soon'}).time, 0);

    // A state that can't be stored (the storage is full) isn't
    const full = new Player({window, library, output, 'storage': {
        'getItem': () => null,
        'setItem': () => {
            throw new Error('The storage is full');
        }
    }});
    full.play(songs[0]);
    assert.equal(full.song, songs[0]);
});


test('Player.playAs', () => {
    // The hidden setting of the songs' voices played as other instruments - none if it isn't set, or isn't an object
    const storage = testStorage();
    const {player} = testPlayer({storage});
    assert.equal(storagePlayAs, 'plunk.playAs');
    assert.deepEqual(player.playAs(), {});
    storage.items[storagePlayAs] = '{"electricGuitar": "electricGuitarModel"}';
    assert.deepEqual(player.playAs(), {'electricGuitar': 'electricGuitarModel'});
    for (const text of ['{', '[]', '"guitar"', 'null']) {
        storage.items[storagePlayAs] = text;
        assert.deepEqual(player.playAs(), {}, text);
    }
    assert.deepEqual(testPlayer().player.playAs(), {});
});


test('Player, a song played as other instruments', async () => {
    // The player renders a song with its voices played as the hidden setting says - the electric piano's voice is
    // played as the square synthesizer (oscillators)
    const window = mockWindow();
    window.AudioContext = MockAudioContext;
    window.OfflineAudioContext = MockOfflineAudioContext;
    const storage = testStorage({[storagePlayAs]: '{"electricPiano": "synthSquare"}'});
    const library = new Library(testStorage(), testAlbum('Originals', 'One'));
    const player = new Player({window, library, 'output': new Output(window), storage});
    const [{song}] = library.songs;
    assert.equal(song.voices.lead.instrument, 'electricPiano');
    const rendered = async () => {
        const audio = player.render(song, () => null);
        await new Promise((resolve) => {
            audio.listen(() => {
                if (audio.done) {
                    resolve();
                }
            });
        });
        const {oscillators, sources} = MockOfflineAudioContext.contexts.at(-1);
        return [oscillators.length, sources.length];
    };
    const [playedOscillators, playedSources] = await rendered();
    delete storage.items[storagePlayAs];
    const [oscillators, sources] = await rendered();
    assert.equal(playedOscillators > oscillators, true);
    assert.equal(playedSources < sources, true);
    assert.equal(song.voices.lead.instrument, 'electricPiano');
});
