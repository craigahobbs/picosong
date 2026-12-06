// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/player */

import {SongPlayback, renderAudio} from 'plunk/lib/play.js';
import {renderSeconds} from 'plunk/lib/render.js';
import {songPlayedAs} from 'plunk/lib/steps.js';


// The most songs whose audio is kept - the playing song's, the next song's, and the song's that was just played
const audiosMax = 3;


// How far back a song is played before the "previous" control plays the song before it instead of starting it over, in
// seconds - and how far the "seek backward" and "seek forward" controls seek
const previousSeconds = 3;
const seekSeconds = 10;


// How often the playing song's time is updated, in milliseconds
const timeMs = 250;

// How often the playing song's time is stored, in its updates (every five seconds)
const timeStoreCount = 20;

// The most songs played that are stored
const historyStored = 20;


/**
 * The local storage key of the player's state - the JSON of its song, its time, its queue, and the songs that were
 * played (see Player.store)
 */
export const storagePlayer = 'plunk.player';


/**
 * The local storage key of the songs' voices played as other instruments - a hidden setting, for an experiment: the
 * JSON of an object of each voice's name, or instrument's name, to the instrument it's played as (see
 * [songPlayedAs]{@link module:lib/steps.songPlayedAs}) - e.g. {"electricGuitar": "electricGuitarModel"}. It's read
 * when a song is rendered.
 */
export const storagePlayAs = 'plunk.playAs';


/**
 * Plunk's player. A song plays as it's rendered (see lib/play.js) - its first audio in a few milliseconds - in the
 * application's audio output (see app/output.js), which plays as the browser's media: it plays on while the page is in
 * the background or the screen is locked, and the operating system's media controls (the lock screen's, the keyboard's
 * media keys, a headset's buttons) play, pause, skip, and seek it, and show its title and its artwork (the Media
 * Session API). A song's audio is kept, so that it's sought, paused, and played again without rendering it again - and
 * the next queued song starts at the playing song's end, on the audio's clock. The player's state is stored, so that
 * the page that's loaded again has its song (paused at its time - a click plays it), its queue, and the songs played.
 *
 * @property {?Object} song - The playing (or paused) song's model - null if no song is playing
 * @property {string} status - "idle", "loading" (the song's first audio is being rendered), "playing", or "paused"
 * @property {number} progress - The song's rendering's progress, from 0 to 1, while it's loading
 * @property {Object[]} queue - The queued songs' models - the songs that play next, in order
 * @property {Object[]} history - The models of the songs that were played, in order
 * @property {?string} error - The error message of a song that can't be played - null if there's none
 */
export class Player {
    /**
     * Create a player
     *
     * @param {Object} options - The player's options
     * @param {Window} options.window - The window - its timers, and its navigator and MediaMetadata class
     * @param {module:app/library.Library} options.library - The library
     * @param {module:app/output.Output} options.output - The audio output
     * @param {?function} [options.render = null] - The function that renders a song's audio - it's called with the song
     *     model and a progress function, and returns the song's audio (a [SongAudio]{@link module:lib/play.SongAudio}).
     *     Null to render it in the window.
     * @param {?function} [options.artworkImage = null] - The function that makes a song's artwork an image - it's
     *     called with the song model, and returns a promise of the image's URL (null if it has none)
     * @param {?function} [options.onChange = null] - The function that's called when the player changes
     * @param {?function} [options.onTime = null] - The function that's called as the playing song's time passes
     * @param {?Storage} [options.storage = null] - The storage of the player's state (e.g. the window's local storage) -
     *     null if it isn't stored
     */
    constructor({window, library, output, render = null, artworkImage = null, onChange = null, onTime = null, storage = null}) {
        this.window = window;
        this.library = library;
        this.output = output;
        this.render = render ?? ((song, onProgress) => renderAudio(songPlayedAs(song, this.playAs()), {window, onProgress}));
        output.onRestart = () => this.onRestart();
        this.artworkImage = artworkImage;
        this.onChange = onChange;
        this.onTime = onTime;
        this.storage = storage;
        this.timeCount = 0;
        this.song = null;
        this.status = 'idle';
        this.progress = 0;
        this.queue = [];
        this.history = [];
        this.error = null;

        // The songs' audio, the playing song's playback and its time when it's paused, and the next song's playback (it
        // starts at the playing song's end)
        this.audios = new Map();
        this.playback = null;
        this.offset = 0;
        this.following = null;
        this.timer = null;

        // The operating system's media controls
        const {mediaSession = null} = window.navigator;
        this.mediaSession = mediaSession;
        if (mediaSession !== null) {
            const handlers = {
                'play': () => this.resume(),
                'pause': () => this.pause(),
                'stop': () => this.stop(),
                'previoustrack': () => this.previous(),
                'nexttrack': () => this.next(),
                'seekto': (details) => this.seek(details.seekTime),
                'seekbackward': (details) => this.seek(this.time - (details.seekOffset ?? seekSeconds)),
                'seekforward': (details) => this.seek(this.time + (details.seekOffset ?? seekSeconds))
            };
            for (const [action, handler] of Object.entries(handlers)) {
                try {
                    mediaSession.setActionHandler(action, handler);
                } catch {
                    // The browser doesn't have the action
                }
            }
        }

        // A song that's no longer one of the library's songs isn't played
        library.listen(() => this.onLibrary());

        // The player's state, as it was stored
        this.restore();
    }

    /**
     * Store the player's state - its song (its index in the library's songs, and its title), its time, its queue, and
     * the songs that were played last. A state that can't be stored (the storage is full) isn't.
     */
    store() {
        if (this.storage === null) {
            return;
        }
        const songs = this.library.songs.map((entry) => entry.song);
        const songRef = (song) => [songs.indexOf(song), song.title];
        try {
            if (this.song === null) {
                this.storage.removeItem(storagePlayer);
            } else {
                this.storage.setItem(storagePlayer, JSON.stringify({
                    'song': songRef(this.song),
                    'time': Math.round(this.time * 10) / 10,
                    'queue': this.queue.map(songRef),
                    'history': this.history.slice(-historyStored).map(songRef)
                }));
            }
        } catch {
            // The storage is full
        }
    }

    // Restore the player's stored state - its song is paused at its time. A song that isn't the library's song of its
    // index and its title (the library changed) isn't restored.
    restore() {
        let state;
        try {
            state = JSON.parse(this.storage?.getItem(storagePlayer) ?? 'null');
        } catch {
            state = null;
        }
        if (state === null || typeof state !== 'object') {
            return;
        }
        const {songs} = this.library;
        const songOf = (ref) => {
            const [ixSong, title] = Array.isArray(ref) ? ref : [];
            const entry = Number.isInteger(ixSong) ? songs[ixSong] : undefined;
            return entry !== undefined && entry.song.title === title ? entry.song : null;
        };
        const songsOf = (refs) => (Array.isArray(refs) ? refs.map(songOf).filter((song) => song !== null) : []);
        const song = songOf(state.song);
        if (song === null) {
            return;
        }
        this.song = song;
        this.status = 'paused';
        const {time} = state;
        this.offset = typeof time === 'number' && time > 0 && time < this.duration ? time : 0;
        this.queue = songsOf(state.queue);
        this.history = songsOf(state.history);
        this.updateSession();
    }

    /**
     * The playing song's time, in seconds
     *
     * @type {number}
     */
    get time() {
        if (this.playback !== null) {
            return this.playback.time;
        }
        return this.song !== null ? this.offset : 0;
    }

    /**
     * The playing song's length, in seconds - 0 if no song is playing
     *
     * @type {number}
     */
    get duration() {
        return this.song !== null ? renderSeconds(this.song) : 0;
    }

    /**
     * Play a song now - the queue is as it was
     *
     * @param {Object} song - The song model
     */
    play(song) {
        if (this.song !== null) {
            this.history.push(this.song);
        }
        this.song = song;
        this.error = null;
        this.progress = 0;
        this.playFrom(0);
    }

    /**
     * Play songs now, in order - they replace the queue
     *
     * @param {Object[]} songs - The song models
     */
    playSongs(songs) {
        this.queue = songs.slice(1);
        if (songs.length) {
            this.play(songs[0]);
        } else {
            this.stop();
        }
    }

    /**
     * Queue songs - they play after the playing song and the queued songs. They play now if no song is playing.
     *
     * @param {Object[]} songs - The song models
     */
    queueSongs(songs) {
        this.queue.push(...songs);
        if (this.song === null) {
            this.next();
        } else {
            this.follow();
            this.changed();
        }
    }

    /**
     * Play a queued song now - the songs queued before it are skipped
     *
     * @param {number} ixQueue - The song's index in the queue
     */
    playQueued(ixQueue) {
        const song = this.queue[ixQueue];
        this.queue = this.queue.slice(ixQueue + 1);
        this.play(song);
    }

    /**
     * Remove a song from the queue
     *
     * @param {number} ixQueue - The song's index in the queue
     */
    removeQueued(ixQueue) {
        this.queue.splice(ixQueue, 1);
        this.queueChanged();
    }

    /**
     * Move a queued song in the queue
     *
     * @param {number} ixQueue - The song's index in the queue
     * @param {number} ixTo - The song's new index in the queue
     */
    moveQueued(ixQueue, ixTo) {
        const [song] = this.queue.splice(ixQueue, 1);
        this.queue.splice(ixTo, 0, song);
        this.queueChanged();
    }

    // The queue changed - the next song's playback (started at the playing song's end) is the first queued song's
    queueChanged() {
        if (this.following !== null && this.following.song !== this.queue[0]) {
            this.unfollow();
        }
        this.follow();
        this.changed();
    }

    /**
     * Clear the queue
     */
    clearQueue() {
        this.queue = [];
        this.unfollow();
        this.changed();
    }

    /**
     * Pause the playing song
     */
    pause() {
        if (this.status === 'playing' || this.status === 'loading') {
            this.offset = this.time;
            this.stopPlayback();
            this.status = 'paused';
            this.output.release('music');
            this.updateSession();
            this.changed();
        }
    }

    /**
     * Resume the paused song
     */
    resume() {
        if (this.status === 'paused') {
            this.playFrom(this.offset);
        }
    }

    /**
     * Play the next queued song - the player stops if there's none
     */
    next() {
        if (this.queue.length) {
            this.play(this.queue.shift());
        } else {
            this.stop();
        }
    }

    /**
     * Play the song that was played before the playing song - the playing song starts over if there's none, or if it's
     * played for more than a few seconds
     */
    previous() {
        if (this.history.length && this.time <= previousSeconds) {
            const song = this.history.pop();
            this.queue.unshift(this.song);
            this.song = null;
            this.play(song);
        } else {
            this.seek(0);
        }
    }

    /**
     * Stop the playing song, and clear the queue
     */
    stop() {
        this.stopPlayback();
        this.song = null;
        this.status = 'idle';
        this.offset = 0;
        this.queue = [];
        this.history = [];
        this.output.release('music');
        this.updateSession();
        this.changed();
    }

    /**
     * Seek the playing song
     *
     * @param {number} seconds - The time to seek to, in seconds
     */
    seek(seconds) {
        const time = Math.max(0, Math.min(seconds, this.duration));
        if (this.status === 'playing') {
            this.playFrom(time);
        } else if (this.status === 'paused') {
            this.offset = time;
            this.updatePosition();
        }
        this.timeChanged();
        this.store();
    }

    // The output's audio context was created again (the browser broke it, and something else started it - the voice, say)
    // - the playing song plays on in the new one
    onRestart() {
        if (this.playback !== null && this.playback.context !== this.output.context) {
            this.playFrom(this.time);
        }
    }

    // Play the song from a time
    playFrom(offset) {
        this.stopPlayback();
        this.output.hold('music');
        this.offset = offset;
        this.status = 'loading';
        this.playback = this.newPlayback(this.song, offset, null);
        this.updateSession();
        this.changed();
    }

    // Create a song's playback in the output - from a time, and at an audio context's time (null for now)
    newPlayback(song, offset, when) {
        const playback = new SongPlayback(this.load(song), {
            'context': this.output.context,
            'destination': this.output.music,
            offset,
            when,
            'onStart': () => this.onStart(playback),
            'onScheduled': () => this.follow(),
            'onEnded': (error) => this.onEnded(playback, error)
        });
        return playback;
    }

    // Stop the playing song's playback, and the next song's
    stopPlayback() {
        this.unfollow();
        if (this.playback !== null) {
            this.playback.stop();
            this.playback = null;
        }
        this.stopTimer();
    }

    // Start the next queued song at the playing song's end, when it's known - so that it plays as soon as the playing
    // song ends (a page in the background may not get to start it then)
    follow() {
        const {playback} = this;
        if (this.following === null && this.status === 'playing' && playback.endTime !== null && this.queue.length) {
            const [song] = this.queue;
            this.following = {song, 'playback': this.newPlayback(song, 0, playback.endTime)};
        }
    }

    // Stop the next song's playback
    unfollow() {
        if (this.following !== null) {
            this.following.playback.stop();
            this.following = null;
        }
    }

    // A playback's first audio is scheduled - the playing song plays
    onStart(playback) {
        if (playback === this.playback) {
            this.status = 'playing';
            this.startTimer();
            this.updateSession();
            this.changed();
            this.follow();
        }
    }

    // A playback ends - the next song plays. A song that can't be played isn't - the next queued song is.
    onEnded(playback, error) {
        if (playback !== this.playback) {
            // The next song, which can't be played, is played as any other song is (it's started again, and fails)
            if (this.following !== null && playback === this.following.playback) {
                this.following = null;
            }
        } else if (error !== null) {
            const {song} = this;
            this.stopPlayback();
            this.song = null;
            this.next();
            this.error = `"${song.title}" can't be played: ${error.message}`;
            this.changed();
        } else if (this.following === null) {
            this.stopPlayback();
            this.next();
        } else {
            // The next song started as the song ended - it's the playing song
            const {following} = this;
            this.following = null;
            this.history.push(this.song);
            this.queue.shift();
            this.song = following.song;
            this.playback = following.playback;
            this.offset = 0;
            this.error = null;
            if (this.playback.started) {
                this.onStart(this.playback);
            } else {
                this.status = 'loading';
                this.progress = 0;
                this.stopTimer();
                this.updateSession();
                this.changed();
            }
        }
    }

    // Get the songs' voices that are played as other instruments (the hidden setting - see storagePlayAs) - none if it
    // isn't set, or isn't an object's JSON
    playAs() {
        let playAs = null;
        try {
            playAs = JSON.parse(this.storage?.getItem(storagePlayAs) ?? 'null');
        } catch {
            // The setting isn't JSON
        }
        return playAs !== null && typeof playAs === 'object' && !Array.isArray(playAs) ? playAs : {};
    }

    // Get a song's audio - a song is rendered once, and its audio is kept while it's one of the last songs played
    load(song) {
        let audio = this.audios.get(song) ?? null;
        if (audio !== null) {
            // The song's audio is used again - it's the last that's discarded
            this.audios.delete(song);
        } else {
            audio = this.render(song, (progress) => {
                if (this.song === song && this.status === 'loading') {
                    this.progress = progress;
                    this.changed();
                }
            });

            // Audio that can't be rendered isn't kept - it's rendered again when it's played again
            audio.listen(() => {
                if (audio.error !== null && this.audios.get(song) === audio) {
                    this.audios.delete(song);
                }
            });
        }
        this.audios.set(song, audio);
        this.trim();
        return audio;
    }

    // Discard the audio of the songs that were played longest ago - not the playing song's, or the next's
    trim() {
        for (const [song, audio] of this.audios) {
            if (this.audios.size <= audiosMax) {
                break;
            }
            if (song !== this.song && song !== this.queue[0]) {
                this.discard(song, audio);
            }
        }
    }

    // Discard a song's audio - its rendering is stopped
    discard(song, audio) {
        this.audios.delete(song);
        audio.stop();
    }

    // The library's change handler - a song that's no longer one of the library's songs isn't played, or queued
    onLibrary() {
        const songs = new Set(this.library.songs.map((entry) => entry.song));
        this.queue = this.queue.filter((song) => songs.has(song));
        this.history = this.history.filter((song) => songs.has(song));
        this.unfollow();
        if (this.song !== null && !songs.has(this.song)) {
            this.stopPlayback();
            this.song = null;
            this.next();
        } else {
            this.follow();
            this.updateSession();
        }
        for (const [song, audio] of [...this.audios]) {
            if (!songs.has(song)) {
                this.discard(song, audio);
            }
        }

        // The library's songs' indexes change - the state is stored again
        this.store();
    }

    // Start updating the playing song's time
    startTimer() {
        if (this.timer === null) {
            this.timer = this.window.setInterval(() => this.timeChanged(), timeMs);
        }
    }

    // Stop updating the playing song's time
    stopTimer() {
        if (this.timer !== null) {
            this.window.clearInterval(this.timer);
            this.timer = null;
        }
    }

    // Call the function that's called as the playing song's time passes - and store the time, every few seconds
    timeChanged() {
        if (this.onTime !== null && this.song !== null) {
            this.onTime();
        }
        this.timeCount += 1;
        if (this.timeCount % timeStoreCount === 0) {
            this.store();
        }
    }

    // Call the function that's called when the player changes - and store its state
    changed() {
        this.store();
        if (this.onChange !== null) {
            this.onChange();
        }
    }

    // Update the operating system's media controls - the playing song's title, its album, and its artwork
    updateSession() {
        const {mediaSession, song} = this;
        if (mediaSession === null) {
            return;
        }
        const entry = song !== null ? this.library.songEntry(song) : null;
        if (entry === null) {
            mediaSession.metadata = null;
            mediaSession.playbackState = 'none';
            return;
        }
        const metadata = {'title': song.title, 'artist': song.genre, 'album': entry.album.title};
        const current = mediaSession.metadata;
        if (current === null || current.title !== metadata.title || current.album !== metadata.album) {
            mediaSession.metadata = new this.window.MediaMetadata(metadata);
            if (this.artworkImage !== null) {
                this.artworkImage(song).then((src) => {
                    if (src !== null && this.song === song) {
                        const artwork = ['96x96', '256x256', '512x512'].map((sizes) => ({src, sizes, 'type': 'image/png'}));
                        mediaSession.metadata = new this.window.MediaMetadata({...metadata, artwork});
                    }
                }, () => null);
            }
        }
        mediaSession.playbackState = this.status === 'playing' ? 'playing' : 'paused';
        this.updatePosition();
    }

    // Update the operating system's media controls' position - the playing song's time and its length. The controls
    // move the position on as the song plays.
    updatePosition() {
        const {mediaSession} = this;
        if (mediaSession !== null && typeof mediaSession.setPositionState === 'function' && this.song !== null) {
            const {duration} = this;
            mediaSession.setPositionState({duration, 'playbackRate': 1, 'position': Math.max(0, Math.min(this.time, duration))});
        }
    }
}
