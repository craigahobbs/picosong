// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/views */

import {albumArtwork, artworkElements, songArtwork} from './artwork.js';
import {buttonElements, linkElements} from './elements.js';
import {formatTime} from './model.js';
import {paramsHref} from './params.js';
import {songSeconds} from './steps.js';


// The most queued songs whose titles are shown
const queueTitles = 3;


// The icons' paths (24 x 24) - the read-aloud button's speaker, and the player's controls
const icons = {
    'speaker': 'M3,9 L7,9 L12,5 L12,19 L7,15 L3,15 Z M15.5,8.5 A5,5,0,0,1,15.5,15.5 M18,6 A8.5,8.5,0,0,1,18,18',
    'play': 'M7,4 L20,12 L7,20 Z',
    'pause': 'M6,4 L10,4 L10,20 L6,20 Z M14,4 L18,4 L18,20 L14,20 Z',
    'previous': 'M6,5 L8,5 L8,19 L6,19 Z M20,5 L20,19 L9,12 Z',
    'next': 'M16,5 L18,5 L18,19 L16,19 Z M4,5 L15,12 L4,19 Z',
    'stop': 'M6,6 L18,6 L18,18 L6,18 Z'
};


/**
 * Create an icon button's element model
 *
 * @param {string} icon - The icon's name
 * @param {string} label - The button's label
 * @param {string} className - The button's class name
 * @param {function} onClick - The button's click handler
 * @returns {Object}
 */
export function iconElements(icon, label, className, onClick) {
    return {
        'html': 'button',
        'attr': {'type': 'button', 'class': className, 'aria-label': label, 'title': label},
        'elem': {
            'svg': 'svg',
            'attr': {'viewBox': '0 0 24 24', 'aria-hidden': 'true', 'class': 'icon'},
            'elem': {'svg': 'path', 'attr': {'d': icons[icon]}}
        },
        'on': {'click': onClick}
    };
}


/**
 * Get the text of what an album has - its songs, and how long they are (e.g. "8 songs - 17:58")
 *
 * @param {Object} album - The album model
 * @returns {string}
 */
export function albumText(album) {
    const count = album.songs.length;
    const seconds = album.songs.reduce((sum, song) => sum + songSeconds(song), 0);
    const unwritten = 'unwritten' in album ? ` - ${album.unwritten.songs.length} not written` : '';
    return `${count} ${count === 1 ? 'song' : 'songs'}${count ? ` - ${formatTime(seconds)}` : ''}${unwritten}`;
}


/**
 * Get the text of how a song or an album was written - the model that wrote it, and the prompt that it was first
 * written from
 *
 * @param {Object} written - The song model or the album model
 * @returns {?string} The text - null if no model wrote it
 */
export function writtenText(written) {
    if (!('prompt' in written) && !('model' in written)) {
        return null;
    }
    const model = 'model' in written ? ` by ${written.model}` : '';
    return `Written${model}${'prompt' in written ? ` from the prompt: ${written.prompt}` : ''}`;
}


// Create a read-aloud button's element model - a speaker. It reads a title and its text aloud, or stops reading them.
function speakElements(app, key, title, text) {
    const isReading = app.voice.key === key;
    const label = isReading ? 'Stop reading' : 'Read aloud';
    return iconElements('speaker', label, isReading ? 'speak speak-reading' : 'speak', () => app.onSpeak(key, title, text));
}


// Create the element models of the views' notice (if there is one) and of the queue (if songs are queued)
function noticeElements(app) {
    const {queue, error} = app.player;
    const notice = app.state.notice ?? error;
    const elements = [];
    if (notice !== null) {
        elements.push({'html': 'p', 'attr': {'class': 'notice'}, 'elem': {'text': notice}});
    }
    if (queue.length) {
        const titles = queue.slice(0, queueTitles).map((song) => song.title);
        if (queue.length > queueTitles) {
            titles.push(`and ${queue.length - queueTitles} more`);
        }
        elements.push({'html': 'p', 'attr': {'class': 'queue'}, 'elem': [
            {'text': `Up next: ${titles.join(', ')} `},
            buttonElements('Clear', 'button button-small', () => app.player.clearQueue())
        ]});
    }
    return elements;
}


/**
 * Create the library view's element model - the library's buttons, the queue, and the albums. An album is its
 * artwork, its title, and what it has - it's a link to the album's view.
 *
 * @param {module:lib/app~Plunk} app - The application
 * @returns {Object[]}
 */
export function libraryElements(app) {
    const playing = app.player.song !== null ? app.library.songEntry(app.player.song) : null;
    const cards = app.library.albums.map(({album}, ixAlbum) => {
        const status = app.targetStatus('album', album);
        return {
            'html': 'a',
            'attr': {'class': 'card', 'href': paramsHref({'view': 'album', 'album': ixAlbum})},
            'elem': [
                artworkElements(albumArtwork(album), 'artwork card-artwork'),
                {
                    'html': 'div',
                    'attr': {'class': playing !== null && playing.album === album ? 'card-title playing' : 'card-title'},
                    'elem': {'text': album.title}
                },
                {'html': 'div', 'attr': {'class': 'card-text'}, 'elem': {'text': albumText(album)}},
                status !== null ? {'html': 'div', 'attr': {'class': 'writing'}, 'elem': {'text': status}} : null
            ]
        };
    });
    return [
        {'html': 'div', 'attr': {'class': 'toolbar'}, 'elem': [
            buttonElements('Play All', 'button', () => app.onPlayAll(false)),
            buttonElements('Shuffle', 'button', () => app.onPlayAll(true)),
            {'html': 'label', 'attr': {'class': 'button', 'for': 'plunk-load'}, 'elem': {'text': 'Load'}},
            {
                'html': 'input',
                'attr': {'id': 'plunk-load', 'type': 'file', 'accept': '.md,.json,text/markdown,application/json', 'hidden': ''},
                'on': {'change': (event) => app.onLoad(event.target)}
            },
            buttonElements('Paste', 'button', () => app.onPaste())
        ]},
        ...noticeElements(app),
        {'html': 'div', 'attr': {'class': 'cards'}, 'elem': cards}
    ];
}


// Create the element models of a song's details - its artwork, its description (which can be read aloud), how it was
// written, and what can be done with it
function songDetailElements(app, entry) {
    const {song, builtin} = entry;
    const {state} = app;
    const elements = [];
    if ('artwork' in song) {
        elements.push(artworkElements(song.artwork, 'artwork song-artwork'));
    }
    if ('description' in song) {
        elements.push({'html': 'p', 'attr': {'class': 'song-notes'}, 'elem': [
            {'text': song.description},
            speakElements(app, `song-${app.library.songs.indexOf(entry)}`, song.title, song.description)
        ]});
    }
    const written = writtenText(song);
    if (written !== null) {
        elements.push({'html': 'p', 'attr': {'class': 'written'}, 'elem': {'text': written}});
    }
    if (builtin || app.isSite) {
        return elements;
    }

    // One of the user's songs can be changed and written again (by a model), renamed, and deleted
    const ixSong = app.library.songs.indexOf(entry);
    let buttons;
    if (state.songRename) {
        buttons = [
            {
                'html': 'input',
                'attr': {
                    'id': 'plunk-song-title', 'class': 'input input-grow', 'type': 'text', 'maxlength': '100', 'autocomplete': 'off',
                    'aria-label': 'Song title', 'value': app.input('plunk-song-title', song.title)
                },
                'on': {'input': (event) => app.onInput(event.target)}
            },
            buttonElements('Save', 'button button-small', () => app.onSongSave(song)),
            buttonElements('Cancel', 'button button-small', () => app.setState({'songRename': false}))
        ];
    } else if (state.confirm === song) {
        buttons = [
            {'html': 'span', 'elem': {'text': 'Delete the song?'}},
            buttonElements('Yes', 'button button-small', () => app.onDelete(true)),
            buttonElements('No', 'button button-small', () => app.onDelete(false))
        ];
    } else {
        buttons = [
            ...(app.hasOllama ? [linkElements('Change', 'button button-small', paramsHref({'view': 'create', 'song': ixSong}))] : []),
            ...(app.hasOllama && 'prompt' in song ? [
                linkElements('Regenerate', 'button button-small', paramsHref({'view': 'create', 'song': ixSong, 'mode': 'regenerate'})),
                linkElements('Duplicate', 'button button-small', paramsHref({'view': 'create', 'song': ixSong, 'mode': 'duplicate'}))
            ] : []),
            ...(app.hasOllama ? [
                linkElements('Artwork', 'button button-small', paramsHref({'view': 'create', 'song': ixSong, 'mode': 'artwork'}))
            ] : []),
            buttonElements('Rename', 'button button-small', () => app.setState({'songRename': true})),
            buttonElements('Save', 'button button-small', () => app.onSave(song)),
            buttonElements('Delete', 'button button-small', () => app.setState({'confirm': song}))
        ];
    }
    elements.push({'html': 'div', 'attr': {'class': 'row'}, 'elem': buttons});
    return elements;
}


// Create the element models of an album's songs - each is a row that wraps: its number, its artwork, and its title,
// and then its genre, its time, and its buttons
function songsElements(app, albumEntry, ixAlbum) {
    const {album, builtin} = albumEntry;
    const entries = app.library.songs.filter((entry) => entry.album === album);
    if (!entries.length) {
        return {'html': 'p', 'attr': {'class': 'text'}, 'elem': {'text': 'The album has no songs.'}};
    }
    const rows = [];
    for (const entry of entries) {
        const {song} = entry;
        const ixSong = app.library.songs.indexOf(entry);
        const isOpen = app.params.song === ixSong;
        const hasDetails = (!builtin && !app.isSite) || 'description' in song || 'artwork' in song;
        const status = app.targetStatus('song', song);
        rows.push({'html': 'div', 'attr': {'class': 'song'}, 'elem': [
            {'html': 'div', 'attr': {'class': 'song-info'}, 'elem': [
                {'html': 'div', 'attr': {'class': 'song-number'}, 'elem': {'text': String(entry.number)}},
                artworkElements(songArtwork(song, album), 'artwork row-artwork'),
                {
                    'html': 'div',
                    'attr': {'class': app.player.song === song ? 'song-title playing' : 'song-title'},
                    'elem': {'text': song.title}
                }
            ]},
            {'html': 'div', 'attr': {'class': 'song-meta'}, 'elem': [
                {'html': 'div', 'attr': {'class': 'song-genre'}, 'elem': {'text': song.genre}},
                {'html': 'div', 'attr': {'class': 'song-time'}, 'elem': {'text': formatTime(songSeconds(song))}},
                {'html': 'div', 'attr': {'class': 'song-actions'}, 'elem': [
                    buttonElements('Play', 'button button-small', () => app.player.play(song)),
                    buttonElements('Queue', 'button button-small', () => app.player.queueSongs([song])),
                    status !== null ? {'html': 'span', 'attr': {'class': 'writing'}, 'elem': {'text': status}} : null,
                    hasDetails ? linkElements(
                        'More',
                        isOpen ? 'button button-small button-selected' : 'button button-small',
                        paramsHref({'view': 'album', 'album': ixAlbum, ...(isOpen ? {} : {'song': ixSong})})
                    ) : null
                ]}
            ]}
        ]});
        if (isOpen && hasDetails) {
            rows.push({'html': 'div', 'attr': {'class': 'song-details'}, 'elem': songDetailElements(app, entry)});
        }
    }
    return {'html': 'div', 'attr': {'class': 'songs'}, 'elem': rows};
}


/**
 * Create the album view's element model - the album (its artwork, its title, its notes, and what can be done with it),
 * and its songs
 *
 * @param {module:lib/app~Plunk} app - The application
 * @param {number} ixAlbum - The album's index
 * @returns {Object[]}
 */
export function albumElements(app, ixAlbum) {
    const albumEntry = app.library.albums[ixAlbum];
    const {album, builtin} = albumEntry;
    const {state} = app;
    let info;
    if (state.albumEdit) {
        // The album's title and notes are being edited
        info = [
            {'html': 'h2', 'attr': {'class': 'album-title'}, 'elem': {'text': 'Edit the album'}},
            {
                'html': 'input',
                'attr': {
                    'id': 'plunk-album-title', 'class': 'input input-wide', 'type': 'text', 'maxlength': '100', 'autocomplete': 'off',
                    'aria-label': 'Album title', 'value': app.input('plunk-album-title', album.title)
                },
                'on': {'input': (event) => app.onInput(event.target)}
            },
            {
                'html': 'textarea',
                'attr': {
                    'id': 'plunk-album-notes', 'class': 'input input-wide', 'rows': '4', 'maxlength': '4000',
                    'aria-label': 'Album notes'
                },
                'elem': {'text': app.input('plunk-album-notes', album.notes)},
                'on': {'input': (event) => app.onInput(event.target)}
            },
            {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
                buttonElements('Save', 'button button-primary', () => app.onAlbumSave(album)),
                buttonElements('Cancel', 'button', () => app.setState({'albumEdit': false}))
            ]}
        ];
    } else {
        // Playing the album comes first. The user's albums can be changed (by a model), edited, saved to a file, and
        // deleted - an album that a model is writing says so - and any album can be downloaded as a website.
        const status = app.targetStatus('album', album);
        const written = writtenText(album);
        const isUser = !builtin && !app.isSite;
        const hasOllama = isUser && app.hasOllama;
        const actions = [
            status !== null ? {'html': 'span', 'attr': {'class': 'writing'}, 'elem': {'text': status}} : null,
            ...(hasOllama ? [linkElements('Change', 'button button-small', paramsHref({'view': 'create', 'album': ixAlbum}))] : []),
            ...(hasOllama && 'prompt' in album ? [
                linkElements('Regenerate', 'button button-small', paramsHref({'view': 'create', 'album': ixAlbum, 'mode': 'regenerate'})),
                linkElements('Duplicate', 'button button-small', paramsHref({'view': 'create', 'album': ixAlbum, 'mode': 'duplicate'}))
            ] : []),
            ...(hasOllama ? [
                linkElements('Artwork', 'button button-small', paramsHref({'view': 'create', 'album': ixAlbum, 'mode': 'artwork'}))
            ] : []),
            ...(isUser ? [
                buttonElements('Edit', 'button button-small', () => app.setState({'albumEdit': true})),
                buttonElements('Save', 'button button-small', () => app.onSave(album))
            ] : []),
            ...(app.isSite ? [] : [buttonElements('Download website', 'button button-small', () => app.onSite(album))]),
            ...(isUser && state.confirm === album ? [
                {'html': 'span', 'elem': {'text': 'Delete the album and its songs?'}},
                buttonElements('Yes', 'button button-small', () => app.onDelete(true)),
                buttonElements('No', 'button button-small', () => app.onDelete(false))
            ] : []),
            ...(isUser && state.confirm !== album ? [
                buttonElements('Delete', 'button button-small', () => app.setState({'confirm': album}))
            ] : [])
        ];
        info = [
            {'html': 'h2', 'attr': {'class': 'album-title'}, 'elem': {'text': album.title}},
            {'html': 'p', 'attr': {'class': 'card-text'}, 'elem': {'text': albumText(album)}},
            album.songs.length ? {'html': 'div', 'attr': {'class': 'album-play'}, 'elem': [
                buttonElements('Play', 'button button-primary', () => app.player.playSongs(album.songs)),
                buttonElements('Queue', 'button', () => app.player.queueSongs(album.songs))
            ]} : null,
            album.notes !== '' ? {'html': 'p', 'attr': {'class': 'album-notes'}, 'elem': [
                {'text': album.notes},
                speakElements(app, `album-${ixAlbum}`, album.title, album.notes)
            ]} : null,
            written !== null ? {'html': 'p', 'attr': {'class': 'written'}, 'elem': {'text': written}} : null,

            // The songs that are yet to be written, of an album whose writing was interrupted - a model continues it
            'unwritten' in album && !app.isSite ? {'html': 'div', 'attr': {'class': 'row unwritten'}, 'elem': [
                {'html': 'span', 'elem': {'text': `Not written yet: ${album.unwritten.songs.map((song) => song.title).join(', ')}`}},
                ...(hasOllama && status === null ? [
                    linkElements('Continue', 'button button-small button-primary', paramsHref({
                        'view': 'create', 'album': ixAlbum, 'mode': 'continue'
                    }))
                ] : []),
                ...(isUser && status === null ? [buttonElements('Forget', 'button button-small', () => app.onForget(album))] : [])
            ]} : null,
            {'html': 'div', 'attr': {'class': 'album-actions'}, 'elem': actions}
        ];
    }
    return [
        app.isSite ? null : {'html': 'div', 'attr': {'class': 'toolbar'}, 'elem': linkElements('All albums', 'button', paramsHref({}))},
        ...noticeElements(app),
        {'html': 'div', 'attr': {'class': 'album'}, 'elem': [
            artworkElements(albumArtwork(album), 'artwork album-artwork'),
            {'html': 'div', 'attr': {'class': 'album-info'}, 'elem': info}
        ]},
        songsElements(app, albumEntry, ixAlbum)
    ];
}


/**
 * Create the player's element model - the playing song's controls, its artwork and its title, and its time. Its time
 * and its seek bar are updated as the song plays (see the application's "renderTime").
 *
 * @param {module:lib/app~Plunk} app - The application
 * @returns {?Object} The player's element model - null if nothing is playing
 */
export function playerElements(app) {
    const {player} = app;
    const {song, status} = player;
    if (song === null) {
        return {'html': 'div', 'attr': {'class': 'player-idle'}, 'elem': {'text': 'Nothing is playing'}};
    }
    const entry = app.library.songEntry(song);
    const isLoading = status === 'loading';
    const duration = Math.round(player.duration);
    return [
        {'html': 'div', 'attr': {'class': 'player-controls'}, 'elem': [
            iconElements('previous', 'Previous', 'control', () => player.previous()),
            status === 'playing'
                ? iconElements('pause', 'Pause', 'control control-main', () => player.pause())
                : iconElements('play', 'Play', 'control control-main', () => player.resume()),
            iconElements('next', 'Next', 'control', () => player.next()),
            iconElements('stop', 'Stop', 'control', () => player.stop())
        ]},
        artworkElements(songArtwork(song, entry.album), 'artwork player-artwork'),
        {'html': 'div', 'attr': {'class': 'player-title'}, 'elem': [
            {'html': 'div', 'attr': {'class': 'player-song'}, 'elem': {'text': song.title}},
            {'html': 'div', 'attr': {'class': 'player-album'}, 'elem': {
                'text': isLoading ? `Getting ready - ${Math.round(100 * player.progress)}%` : `${entry.album.title} - ${song.genre}`
            }}
        ]},
        {
            'html': 'input',
            'attr': {
                'id': 'plunk-seek', 'class': 'player-seek', 'type': 'range', 'min': '0', 'max': String(duration), 'step': '1',
                'value': String(Math.floor(player.time)), 'aria-label': 'Seek', 'disabled': isLoading ? '' : null
            },
            'on': {
                'input': (event) => app.onSeek(event.target, false),
                'change': (event) => app.onSeek(event.target, true)
            }
        },
        {'html': 'div', 'attr': {'id': 'plunk-time', 'class': 'player-time'}, 'elem': {
            'text': `${formatTime(player.time)} / ${formatTime(player.duration)}`
        }}
    ];
}
