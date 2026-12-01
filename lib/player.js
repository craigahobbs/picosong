// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/player */

import {songSeconds} from './steps.js';


// A silent WAV file - a hundredth of a second. An audio element that has played at a click may play again later, on its
// own - so the player plays silence at the click, and the song when it's rendered.
const silenceURL = `data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAA${'A'.repeat(214)}`;


// The most songs whose audio is kept - the playing song's, the next song's, and the songs' that were just played
const audiosMax = 4;


// How far back a song is played before the "previous" control plays the song before it instead of starting it over, in
// seconds - and how far the "seek backward" and "seek forward" controls seek
const previousSeconds = 3;
const seekSeconds = 10;


// The audio's volume while a description is read aloud - the music plays under the voice
const duckVolume = 0.3;


/**
 * Plunk's player. It plays a song as audio - the song is rendered (see lib/render.js), and its audio is played with an
 * audio element - so the browser plays it like any other audio: it plays on while the page is in the background or the
 * screen is locked, and the operating system's media controls (the lock screen's, the keyboard's media keys, a
 * headset's buttons) play, pause, skip, and seek it, and show its title and its artwork (the Media Session API).
 *
 * @property {?Object} song - The playing (or paused) song's model - null if no song is playing
 * @property {string} status - "idle", "loading" (the song is being rendered), "playing", or "paused"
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
     * @param {Window} options.window - The window - its Audio, URL, and MediaMetadata classes, and its navigator
     * @param {module:lib/library~Library} options.library - The library
     * @param {function} options.render - The function that renders a song - it's called with the song model and a
     *     progress function, and returns a promise of the song's audio Blob
     * @param {?function} [options.artworkImage = null] - The function that makes a song's artwork an image - it's
     *     called with the song model, and returns a promise of the image's URL (null if it has none)
     * @param {?function} [options.onChange = null] - The function that's called when the player changes
     * @param {?function} [options.onTime = null] - The function that's called as the playing song's time passes
     */
    constructor({window, library, render, artworkImage = null, onChange = null, onTime = null}) {
        this.window = window;
        this.library = library;
        this.render = render;
        this.artworkImage = artworkImage;
        this.onChange = onChange;
        this.onTime = onTime;
        this.song = null;
        this.status = 'idle';
        this.progress = 0;
        this.queue = [];
        this.history = [];
        this.error = null;

        // The songs' audio - each song's audio's URL (null until it's rendered), and the promise of it
        this.audios = new Map();
        this.unlocked = false;
        this.playCount = 0;
        this.url = null;

        // The audio element
        this.audio = new window.Audio();
        this.audio.preload = 'auto';
        this.audio.addEventListener('ended', () => this.onEnded());
        this.audio.addEventListener('play', () => this.onPlayPause());
        this.audio.addEventListener('pause', () => this.onPlayPause());
        this.audio.addEventListener('timeupdate', () => this.onTimeUpdate());
        for (const eventType of ['loadedmetadata', 'seeked', 'ratechange']) {
            this.audio.addEventListener(eventType, () => this.updatePosition());
        }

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
    }

    /**
     * The playing song's time, in seconds
     *
     * @type {number}
     */
    get time() {
        return this.status === 'playing' || this.status === 'paused' ? this.audio.currentTime : 0;
    }

    /**
     * The playing song's length, in seconds - 0 if no song is playing
     *
     * @type {number}
     */
    get duration() {
        if (this.song === null) {
            return 0;
        }
        const {duration} = this.audio;
        return this.status !== 'loading' && Number.isFinite(duration) && duration > 0 ? duration : songSeconds(this.song);
    }

    /**
     * Play a song now - the queue is as it was
     *
     * @param {Object} song - The song model
     */
    play(song) {
        this.unlock();
        this.start(song);
    }

    /**
     * Play songs now, in order - they replace the queue
     *
     * @param {Object[]} songs - The song models
     */
    playSongs(songs) {
        this.unlock();
        this.queue = songs.slice(1);
        if (songs.length) {
            this.start(songs[0]);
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
            this.unlock();
            this.next();
        } else {
            this.prepare();
            this.changed();
        }
    }

    /**
     * Clear the queue
     */
    clearQueue() {
        this.queue = [];
        this.changed();
    }

    /**
     * Pause the playing song
     */
    pause() {
        if (this.status === 'playing') {
            this.audio.pause();
        }
    }

    /**
     * Resume the paused song
     */
    resume() {
        if (this.status === 'paused') {
            this.playAudio();
        }
    }

    /**
     * Play the next queued song - the player stops if there's none
     */
    next() {
        if (this.queue.length) {
            this.start(this.queue.shift());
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
            this.start(song);
        } else {
            this.seek(0);
        }
    }

    /**
     * Stop the playing song, and clear the queue
     */
    stop() {
        this.playCount += 1;
        this.audio.pause();
        this.audio.removeAttribute('src');
        this.url = null;
        this.song = null;
        this.status = 'idle';
        this.queue = [];
        this.history = [];
        this.updateSession();
        this.changed();
    }

    /**
     * Seek the playing song
     *
     * @param {number} seconds - The time to seek to, in seconds
     */
    seek(seconds) {
        if (this.status === 'playing' || this.status === 'paused') {
            this.audio.currentTime = Math.max(0, Math.min(seconds, this.duration));
            this.onTimeUpdate();
        }
    }

    /**
     * Play the music under a voice that reads aloud, or as loud as it is
     *
     * @param {boolean} isDucked - If true, the music plays under a voice
     */
    duck(isDucked) {
        this.audio.volume = isDucked ? duckVolume : 1;
    }

    // Play silence, once, at a click - the audio element may then play a song when it's rendered
    unlock() {
        if (!this.unlocked) {
            this.unlocked = true;
            this.audio.src = silenceURL;
            Promise.resolve(this.audio.play()).catch(() => null);
        }
    }

    // Start a song - it plays when it's rendered
    async start(song) {
        const playCount = this.playCount + 1;
        this.playCount = playCount;
        if (this.song !== null) {
            this.history.push(this.song);
        }
        this.song = song;
        this.status = 'loading';
        this.progress = 0;
        this.error = null;
        this.url = null;
        this.audio.pause();
        this.updateSession();
        this.changed();

        // Render the song - another song may be started meanwhile
        const onProgress = (progress) => {
            if (this.playCount === playCount) {
                this.progress = progress;
                this.changed();
            }
        };
        const url = await this.load(song, onProgress).catch((error) => {
            if (this.playCount === playCount) {
                // The next queued song plays - the error is the player's until another song starts
                this.song = null;
                this.next();
                this.error = `"${song.title}" can't be played: ${error.message}`;
                this.changed();
            }
            return null;
        });
        if (url === null || this.playCount !== playCount) {
            return;
        }
        this.url = url;
        this.audio.src = url;
        await this.playAudio();
        this.prepare();
    }

    // Play the audio element. A browser that doesn't let the audio start (the page wasn't clicked) leaves the song paused.
    async playAudio() {
        const {playCount} = this;
        try {
            await this.audio.play();
        } catch {
            if (this.playCount === playCount && this.url !== null) {
                this.status = 'paused';
                this.updateSession();
                this.changed();
            }
        }
    }

    // Render the next queued song, so that it plays as soon as the playing song ends
    prepare() {
        if (this.queue.length) {
            this.load(this.queue[0], null).catch(() => null);
        }
    }

    // Get the promise of a song's audio's URL - the song is rendered once
    load(song, onProgress) {
        let audio = this.audios.get(song) ?? null;
        if (audio === null) {
            audio = {'url': null, 'onProgress': null, 'promise': null};
            audio.promise = this.render(song, (progress) => audio.onProgress?.(progress)).then(
                (blob) => {
                    audio.url = this.window.URL.createObjectURL(blob);
                    return audio.url;
                },
                (error) => {
                    this.audios.delete(song);
                    throw error;
                }
            );
            this.audios.set(song, audio);
            this.trim();
        } else {
            // The song's audio is used again - it's the last that's discarded
            this.audios.delete(song);
            this.audios.set(song, audio);
        }
        audio.onProgress = onProgress;
        return audio.promise;
    }

    // Discard the audio of the songs that were played longest ago
    trim() {
        for (const [song, audio] of this.audios) {
            if (this.audios.size <= audiosMax) {
                break;
            }
            if (song !== this.song && song !== this.queue[0]) {
                this.audios.delete(song);
                audio.promise.then((url) => this.window.URL.revokeObjectURL(url), () => null);
            }
        }
    }

    // The audio element's "ended" event handler - the song is over
    onEnded() {
        if (this.url !== null) {
            this.next();
        }
    }

    // The audio element's "play" and "pause" event handler - the audio is played and paused by the player, and by the
    // operating system's media controls
    onPlayPause() {
        if (this.url !== null && !this.audio.ended) {
            this.status = this.audio.paused ? 'paused' : 'playing';
            this.updateSession();
            this.changed();
        }
    }

    // The audio element's "timeupdate" event handler
    onTimeUpdate() {
        if (this.url !== null && this.onTime !== null) {
            this.onTime();
        }
    }

    // The library's change handler - a song that's no longer one of the library's songs isn't played, or queued
    onLibrary() {
        const songs = new Set(this.library.songs.map((entry) => entry.song));
        for (const [song, audio] of [...this.audios]) {
            if (!songs.has(song)) {
                this.audios.delete(song);
                audio.promise.then((url) => this.window.URL.revokeObjectURL(url), () => null);
            }
        }
        this.queue = this.queue.filter((song) => songs.has(song));
        this.history = this.history.filter((song) => songs.has(song));
        if (this.song !== null && !songs.has(this.song)) {
            this.song = null;
            this.next();
        } else {
            this.updateSession();
        }
    }

    // Call the function that's called when the player changes
    changed() {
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

    // Update the operating system's media controls' position - the playing song's time and its length
    updatePosition() {
        const {mediaSession} = this;
        if (mediaSession !== null && typeof mediaSession.setPositionState === 'function' && this.url !== null) {
            const {duration} = this;
            mediaSession.setPositionState({
                duration,
                'playbackRate': this.audio.playbackRate || 1,
                'position': Math.max(0, Math.min(this.time, duration))
            });
        }
    }
}
