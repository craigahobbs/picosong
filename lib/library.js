// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/library */

import {songTypes, typeJSON, validateAlbum} from './model.js';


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
const checkVersion = 1;


// The title and notes of the album that the user's new songs are added to, if the user has no albums
const songsAlbumTitle = 'My Songs';
const songsAlbumNotes = 'Songs written for Plunk.';


// The regular expression of the title of a song's or an album's copy (e.g. "Title #2"), and the most characters of the
// title that a song (or an album) and its copies share
const rCopy = /^(.*) #(\d+)$/;
const copyTitleMax = 90;


/** The most songs of an album */
export const albumSongsMax = 16;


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
 * @property {module:lib/library~AlbumEntry[]} albums - The albums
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
        this.load();
    }

    /**
     * Load the albums - the built-in album and the user's stored albums. A stored album that isn't valid is left out.
     */
    load() {
        this.albums = this.originals !== null ? [{'album': this.originals, 'builtin': true}] : [];
        let stored = null;
        try {
            stored = JSON.parse(this.storage.getItem(storageAlbums));
        } catch {
            // What's stored isn't JSON
        }
        if (Array.isArray(stored)) {
            const isChecked = this.storage.getItem(storageCheck) === albumsCheck(this.storage.getItem(storageAlbums));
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
     * @type {module:lib/library~SongEntry[]}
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
     * @returns {?module:lib/library~SongEntry} The song's entry - null if it isn't one of the library's songs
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
     * album's or a song's model in place (e.g. its title).
     */
    changed() {
        this.entries = null;
        const userAlbums = this.albums.filter((entry) => !entry.builtin).map((entry) => typeJSON(songTypes, 'Album', entry.album));
        const albumsJSON = `[${userAlbums.join(', ')}]`;
        this.storage.setItem(storageAlbums, albumsJSON);
        this.storage.setItem(storageCheck, albumsCheck(albumsJSON));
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
     * Replace one of the user's albums with a valid album - the songs that it keeps are the songs that they were
     *
     * @param {Object} album - The album model
     * @param {Object} albumNew - The album model that replaces it
     */
    replaceAlbum(album, albumNew) {
        this.albums[this.albumIndex(album)] = {'album': albumNew, 'builtin': false};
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
     * Add a copy of one of the user's albums - a valid album that was written again. The copy's title is the album's
     * title and the copy's number (e.g. "Title #2"), and it follows the album, and its other copies.
     *
     * @param {Object} album - The album model
     * @param {Object} albumCopy - The copy's album model
     */
    copyAlbum(album, albumCopy) {
        const titles = this.albums.map((entry) => (entry.builtin ? '' : entry.album.title));
        const place = copyPlace(album.title, titles, this.albumIndex(album));
        albumCopy.title = place.title;
        this.albums.splice(place.index, 0, {'album': albumCopy, 'builtin': false});
        this.changed();
    }

    /**
     * Add a valid song to the first of the user's albums (which is created if the user has no albums)
     *
     * @param {Object} song - The song model
     */
    addSong(song) {
        let entry = this.albums.find((albumEntry) => !albumEntry.builtin) ?? null;
        if (entry === null) {
            entry = {'album': {'title': songsAlbumTitle, 'notes': songsAlbumNotes, 'songs': []}, 'builtin': false};
            this.albums.push(entry);
        }
        entry.album.songs.push(song);
        this.changed();
    }

    /**
     * Add a copy of one of the user's songs - a valid song that was written again. The copy's title is the song's
     * title and the copy's number (e.g. "Title #2"), and it follows the song, and its other copies, in the song's
     * album.
     *
     * @param {Object} song - The song model
     * @param {Object} songCopy - The copy's song model
     */
    copySong(song, songCopy) {
        const {songs} = this.songEntry(song).album;
        const place = copyPlace(song.title, songs.map((albumSong) => albumSong.title), songs.indexOf(song));
        songCopy.title = place.title;
        songs.splice(place.index, 0, songCopy);
        this.changed();
    }

    /**
     * Replace one of the user's songs with a valid song
     *
     * @param {Object} song - The song model
     * @param {Object} songNew - The song model that replaces it
     */
    replaceSong(song, songNew) {
        const {songs} = this.songEntry(song).album;
        songs[songs.indexOf(song)] = songNew;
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


/**
 * Get the place of a copy of a song or an album. The copy's title is the title and the copy's number (e.g. "Title
 * #2"), and its index follows what's copied and its other copies.
 *
 * @param {string} title - The title of what's copied
 * @param {string[]} titles - The titles of the album's songs (or of the albums)
 * @param {number} ixCopied - The index of what's copied
 * @returns {{title: string, index: number}} The copy's title and its index
 */
export function copyPlace(title, titles, ixCopied) {
    const base = (title.match(rCopy)?.[1] ?? title).slice(0, copyTitleMax);
    let number = 1;
    let index = ixCopied + 1;
    for (const [ixOther, otherTitle] of titles.entries()) {
        const otherMatch = otherTitle.match(rCopy);
        if (otherMatch !== null && otherMatch[1] === base) {
            number = Math.max(number, Number.parseInt(otherMatch[2], 10));
            index = Math.max(index, ixOther + 1);
        } else if (otherTitle === base) {
            index = Math.max(index, ixOther + 1);
        }
    }
    return {'title': `${base} #${number + 1}`, index};
}
