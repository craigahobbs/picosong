// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/library */

import {songTypes, typeJSON, validateAlbum} from 'picosong/lib/model.js';


/** The local storage key of the user's albums - the JSON of an array of album models */
export const storageAlbums = 'plunk.albums';


/**
 * The local storage key of the stored albums' check - the albums that it's the check of were stored by the library,
 * which stores valid albums, so they aren't validated again when they're loaded (validating a song takes a while, and a
 * library has many). Albums that were stored otherwise (or by another version of the song model) have another check.
 */
export const storageCheck = 'plunk.albumsCheck';


// The version of the song and album models that the stored albums' check is of - add one to it when the models change
// what's valid
const checkVersion = 2;


// The title and notes of the album that the user's new songs are added to
const songsAlbumTitle = 'My Songs';
const songsAlbumNotes = 'Songs written for Plunk.';


// The most songs of an album
const albumSongsMax = 16;


/**
 * An album entry
 *
 * @typedef {Object} AlbumEntry
 * @property {Object} album - The album model
 * @property {boolean} builtin - If true, the album is built in - it can't be changed
 */


/**
 * A song entry
 *
 * @typedef {Object} SongEntry
 * @property {Object} song - The song model
 * @property {Object} album - The song's album's model
 * @property {boolean} builtin - If true, the song's album is built in
 * @property {number} ixAlbum - The index of the song's album
 * @property {number} number - The song's number in its album - 1 is the first
 */


/**
 * Plunk's library - its albums: the built-in album, and then the user's albums, which are stored in the browser's local
 * storage. Songs and albums are known by their models (the objects) - their indexes change as others are added and
 * deleted.
 *
 * @property {module:app/library~AlbumEntry[]} albums - The albums
 * @property {?Error} storeError - The error of the user's albums that couldn't be stored (the browser's storage is full)
 *     when they last changed - null if they're stored
 */
export class Library {
    /**
     * Create a library
     *
     * @param {Storage} storage - The storage of the user's albums (e.g. the window's local storage)
     * @param {?Object} [originals = null] - The built-in album model, if there is one
     */
    constructor(storage, originals = null) {
        this.storage = storage;
        this.originals = originals;
        this.albums = [];
        this.listeners = [];
        this.entries = null;
        this.storeError = null;
        this.load();
    }

    /**
     * Load the albums - the built-in album and the user's stored albums. A stored album that isn't valid is left out.
     */
    load() {
        this.albums = this.originals !== null ? [{'album': this.originals, 'builtin': true}] : [];
        const storedText = this.storage.getItem(storageAlbums);
        let stored = null;
        try {
            stored = JSON.parse(storedText);
        } catch {
            // What's stored isn't JSON
        }
        if (Array.isArray(stored)) {
            const isChecked = this.storage.getItem(storageCheck) === albumsCheck(storedText);
            for (const album of stored) {
                if (isChecked || !validateAlbum(album).length) {
                    this.albums.push({album, 'builtin': false});
                }
            }
        }
        this.entries = null;
    }

    /**
     * The library's songs - its albums' songs, in order
     *
     * @type {module:app/library~SongEntry[]}
     */
    get songs() {
        if (this.entries === null) {
            this.entries = this.albums.flatMap(({album, builtin}, ixAlbum) => album.songs.map(
                (song, ixSong) => ({song, album, builtin, ixAlbum, 'number': ixSong + 1})
            ));
        }
        return this.entries;
    }

    /**
     * Get a song's entry
     *
     * @param {Object} song - The song model
     * @returns {?module:app/library~SongEntry} The song's entry - null if it isn't one of the library's songs
     */
    songEntry(song) {
        return this.songs.find((entry) => entry.song === song) ?? null;
    }

    /**
     * Get an album's index
     *
     * @param {Object} album - The album model
     * @returns {number} The album's index - -1 if it isn't one of the library's albums
     */
    albumIndex(album) {
        return this.albums.findIndex((entry) => entry.album === album);
    }

    /**
     * Listen for the library's changes
     *
     * @param {function} listener - The function that's called when the user's albums change
     */
    listen(listener) {
        this.listeners.push(listener);
    }

    /**
     * The user's albums changed - they're stored, and the library's listeners are called. Call it after changing an
     * album's or a song's model in place (e.g. its title). Albums that can't be stored (the browser's storage is full)
     * are the library's until the page is closed - see "storeError".
     */
    changed() {
        this.entries = null;
        const userAlbums = this.albums.filter((entry) => !entry.builtin).map((entry) => typeJSON(songTypes, 'Album', entry.album));
        const albumsJSON = `[${userAlbums.join(', ')}]`;
        try {
            this.storage.setItem(storageAlbums, albumsJSON);
            this.storage.setItem(storageCheck, albumsCheck(albumsJSON));
            this.storeError = null;
        } catch (error) {
            this.storeError = error;
        }
        for (const listener of this.listeners) {
            listener();
        }
    }

    /**
     * Add a valid album to the user's albums
     *
     * @param {Object} album - The album model
     */
    addAlbum(album) {
        this.albums.push({album, 'builtin': false});
        this.changed();
    }

    /**
     * Delete one of the user's albums
     *
     * @param {Object} album - The album model
     */
    deleteAlbum(album) {
        this.albums.splice(this.albumIndex(album), 1);
        this.changed();
    }

    /**
     * Add a valid song to the album of the user's songs ("My Songs") - the first of the user's albums that has its
     * title, and room for the song. It's created if there is none. A song isn't added to another of the user's albums -
     * an album is the songs that it was written with.
     *
     * @param {Object} song - The song model
     */
    addSong(song) {
        let entry = this.albums.find((albumEntry) => (
            !albumEntry.builtin && albumEntry.album.title === songsAlbumTitle && albumEntry.album.songs.length < albumSongsMax
        )) ?? null;
        if (entry === null) {
            entry = {'album': {'title': songsAlbumTitle, 'notes': songsAlbumNotes, 'songs': []}, 'builtin': false};
            this.albums.push(entry);
        }
        entry.album.songs.push(song);
        this.changed();
    }

    /**
     * Delete one of the user's songs
     *
     * @param {Object} song - The song model
     */
    deleteSong(song) {
        const {songs} = this.songEntry(song).album;
        songs.splice(songs.indexOf(song), 1);
        this.changed();
    }
}


/**
 * Get the check of stored albums - a hash of their JSON text, and the version of the models
 *
 * @param {string} albumsJSON - The stored albums' JSON text
 * @returns {string}
 */
export function albumsCheck(albumsJSON) {
    // The FNV-1a hash of the text
    let hash = 0x811c9dc5;
    for (let ixChar = 0; ixChar < albumsJSON.length; ixChar++) {
        hash = Math.imul(hash ^ albumsJSON.charCodeAt(ixChar), 0x01000193) >>> 0;
    }
    return `${checkVersion}-${albumsJSON.length}-${hash.toString(16)}`;
}

