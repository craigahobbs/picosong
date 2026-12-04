// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/views */

import {albumArtwork, artworkElements, songArtwork} from './artwork.js';
import {buttonElements, linkElements} from './elements.js';
import {formatTime} from '../plunk/lib/model.js';
import {markdownElements} from '../bare-script/lib/include.js';
import {paramsHref} from './params.js';
import {songSeconds} from '../plunk/lib/steps.js';


// The notice of the user's albums that can't be stored (the browser's storage is full)
const storeNotice = 'The library can\'t be saved - the browser\'s storage is full. Delete an album to make room - what\'s ' +
    'changed is lost when the page is closed.';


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
    return `${count} ${count === 1 ? 'song' : 'songs'}${count ? ` - ${formatTime(seconds)}` : ''}`;
}


// Has a song or an album a record of how it was written - the model that wrote it, or the prompt that it was written from?
function isWritten(written) {
    return 'prompt' in written || 'model' in written;
}


/**
 * Create the element models of how a song or an album was written - the model that wrote it, and the prompt that it
 * was first written from, which is hidden until it's shown
 *
 * @param {module:app/app.Plunk} app - The application
 * @param {Object} written - The song model or the album model
 * @returns {Object[]} The element models - none if there's no record of how it was written
 */
export function writtenElements(app, written) {
    if (!isWritten(written)) {
        return [];
    }
    const hasPrompt = 'prompt' in written;
    const isShown = hasPrompt && app.state.prompt === written;
    return [
        {'html': 'p', 'attr': {'class': 'written'}, 'elem': [
            {'text': `Written${'model' in written ? ` by ${written.model}` : ''}${hasPrompt ? ' from a prompt' : ''}`},
            hasPrompt ? buttonElements(
                isShown ? 'Hide prompt' : 'Show prompt', 'button button-small written-button',
                () => app.setState({'prompt': isShown ? null : written})
            ) : null
        ]},
        isShown ? {'html': 'p', 'attr': {'class': 'written written-prompt'}, 'elem': {'text': written.prompt}} : null
    ];
}


/**
 * Create a text input's or a text area's element model - what's typed in it is the application's (see Plunk.inputs)
 *
 * @param {module:app/app.Plunk} app - The application
 * @param {string} html - The element's tag - "input" (a text input) or "textarea"
 * @param {Object} attr - The element's attributes - its "id" is its input's
 * @param {string} initial - The input's text before anything is typed
 * @returns {Object}
 */
export function inputElements(app, html, attr, initial) {
    const text = app.input(attr.id, initial);
    return {
        html,
        'attr': html === 'input' ? {'type': 'text', 'autocomplete': 'off', ...attr, 'value': text} : attr,
        ...(html === 'textarea' ? {'elem': {text}} : {}),
        'on': {'input': (event) => app.onInput(event.target)}
    };
}


// A delete's confirmation - its question, and its "Yes" and "No" buttons
function confirmElements(app, question) {
    return [
        {'html': 'span', 'elem': {'text': question}},
        buttonElements('Yes', 'button button-small', () => app.onDelete(true)),
        buttonElements('No', 'button button-small', () => app.onDelete(false))
    ];
}


// Create a read-aloud button's element model - a speaker. It reads a title and its text aloud, or stops reading them.
function speakElements(app, key, title, text) {
    const isReading = app.voice.key === key;
    const label = isReading ? 'Stop reading' : 'Read aloud';
    return iconElements('speaker', label, isReading ? 'speak speak-reading' : 'speak', () => app.onSpeak(key, title, text));
}


// Create the element models of an album's notes - their first lines, which can be opened to read all of them, and the
// read-aloud button, which reads all of them (the notes' lines are shown by the stylesheet, and the application hides
// the "More" button of notes that fit - see Plunk.renderNotes)
function notesElements(app, album) {
    if (album.notes === '') {
        return [];
    }
    const isOpen = app.state.notesOpen === album;
    return [
        {'html': 'div', 'attr': {'class': isOpen ? 'album-notes' : 'album-notes album-notes-closed'}, 'elem': [
            {'html': 'p', 'attr': {'class': 'album-notes-text'}, 'elem': {'text': album.notes}},
            {'html': 'div', 'attr': {'class': 'album-notes-actions'}, 'elem': [
                speakElements(app, album, album.title, album.notes),
                buttonElements(
                    isOpen ? 'Less' : 'More', 'button button-small album-notes-more',
                    () => app.setState({'notesOpen': isOpen ? null : album})
                )
            ]}
        ]}
    ];
}


// Create the element models of what was loaded, for its notice - where a song is (the album that it was added to),
// and its buttons: it can be played, and its album opened
function loadedElements(app) {
    const {library} = app;
    const {loaded} = app.state;
    if (loaded === null) {
        return null;
    }

    // An album, or a song? One that was deleted since isn't the library's.
    const isAlbum = 'songs' in loaded;
    const entry = isAlbum ? null : library.songEntry(loaded);
    const ixAlbum = isAlbum ? library.albumIndex(loaded) : (entry !== null ? entry.ixAlbum : -1);
    if (ixAlbum === -1) {
        return null;
    }
    return [
        {'text': isAlbum ? ' ' : ` It's in the album ${entry.album.title}. `},
        buttonElements('Play', 'button button-small', () => (isAlbum ? app.player.playSongs(loaded.songs) : app.player.play(loaded))),
        {'text': ' '},
        linkElements('Open album', 'button button-small', paramsHref({
            'view': 'album', 'album': ixAlbum, ...(isAlbum ? {} : {'song': library.songs.indexOf(entry)})
        }))
    ];
}


/**
 * Create the element models of a view's notice, if there is one. The notice of a file (or a reply) that isn't valid has
 * "Copy Errors" - its errors are copied, for the model that wrote it to correct. The notice of what was loaded says
 * where it is - a song is added to an album - and has its "Play" and "Open album".
 *
 * @param {module:app/app.Plunk} app - The application
 * @returns {Object[]}
 */
export function noticeElements(app) {
    const notice = app.state.notice ?? app.player.error;
    return [
        notice !== null ? {'html': 'p', 'attr': {'class': 'notice'}, 'elem': [
            {'text': notice},
            app.state.errors !== null ? [
                {'text': ' '},
                buttonElements('Copy Errors', 'button button-small', () => app.onErrors())
            ] : null,
            loadedElements(app)
        ]} : null,

        // The user's albums can't be stored - it's said for as long as they can't
        app.library.storeError !== null ? {'html': 'p', 'attr': {'class': 'notice'}, 'elem': {'text': storeNotice}} : null
    ].filter((element) => element !== null);
}


/**
 * Create the element models of the "Load" button - a file input, and its label
 *
 * @param {module:app/app.Plunk} app - The application
 * @param {string} text - The button's text
 * @returns {Object[]}
 */
export function loadElements(app, text) {
    return [
        {'html': 'label', 'attr': {'class': 'button', 'for': 'plunk-load'}, 'elem': {'text': text}},
        {
            'html': 'input',
            'attr': {
                'id': 'plunk-load', 'type': 'file', 'accept': '.md,.json,.txt,text/markdown,application/json,text/plain', 'hidden': ''
            },
            'on': {'change': (event) => app.onLoad(event.target)}
        }
    ];
}


// Create the element models of the queue, if songs are queued
function queueElements(app) {
    const {queue} = app.player;
    if (!queue.length) {
        return [];
    }
    const titles = queue.slice(0, queueTitles).map((song) => song.title);
    if (queue.length > queueTitles) {
        titles.push(`and ${queue.length - queueTitles} more`);
    }
    return [{'html': 'p', 'attr': {'class': 'queue'}, 'elem': [
        {'text': `Up next: ${titles.join(', ')} `},
        buttonElements('Clear', 'button button-small', () => app.player.clearQueue())
    ]}];
}


// The library's tabs - the user's albums ("My Library"), and the Plunk Originals
function libraryTabsElements(selected) {
    return {'html': 'nav', 'attr': {'class': 'nav subnav', 'aria-label': 'Library'}, 'elem': [
        linkElements('My Library', selected === 'library' ? 'tab tab-selected' : 'tab', paramsHref({'view': 'library'})),
        linkElements('Plunk Originals', selected === 'originals' ? 'tab tab-selected' : 'tab', paramsHref({'view': 'originals'}))
    ]};
}


/**
 * Create the Plunk Originals view's element model - the library's tabs, and the originals. An original is its artwork,
 * its title, what it has, and its notes' first paragraph - its artwork and its title add it to the user's albums (see
 * Plunk.onOriginal), and its "Song Markdown" link shows its file.
 *
 * @param {module:app/app.Plunk} app - The application
 * @returns {Object[]}
 */
export function originalsElements(app) {
    const originals = app.originals.map((original, ixOriginal) => {
        const {album} = original;
        const isAdded = app.library.albums.some((entry) => entry.album.title === album.title);
        const onClick = () => app.onOriginal(original);
        return {'html': 'div', 'attr': {'class': 'original'}, 'elem': [
            {
                'html': 'button',
                'attr': {'type': 'button', 'class': 'original-artwork', 'aria-label': album.title},
                'elem': artworkElements(albumArtwork(album), 'artwork card-artwork'),
                'on': {'click': onClick}
            },
            {'html': 'div', 'attr': {'class': 'original-info'}, 'elem': [
                {
                    'html': 'button', 'attr': {'type': 'button', 'class': 'original-title'}, 'elem': {'text': album.title},
                    'on': {'click': onClick}
                },
                {'html': 'div', 'attr': {'class': 'card-text'}, 'elem': {
                    'text': `${albumText(album)}${isAdded ? ' - in your library' : ''}`
                }},
                {'html': 'p', 'attr': {'class': 'original-notes'}, 'elem': {'text': album.notes.split('\n\n')[0]}},
                {'html': 'div', 'elem': linkElements(
                    'Song Markdown', 'button button-small', paramsHref({'view': 'originals', 'original': ixOriginal})
                )}
            ]}
        ]};
    });
    return [
        libraryTabsElements('originals'),
        ...noticeElements(app),
        {'html': 'p', 'attr': {'class': 'text'}, 'elem': {
            'text': "Albums written by models with Plunk's song-writing skill - click one to add it to your library."
        }},
        {'html': 'div', 'attr': {'class': 'originals'}, 'elem': originals}
    ];
}


/**
 * Create the element model of a Plunk Original's view - its Song Markdown file's text, highlighted as Markdown (as the
 * documentation's Song Markdown is)
 *
 * @param {module:app/app.Plunk} app - The application
 * @param {number} ixOriginal - The original's index
 * @returns {Object[]}
 */
export function originalElements(app, ixOriginal) {
    const original = app.originals[ixOriginal];
    const isAdded = app.library.albums.some((entry) => entry.album.title === original.album.title);
    const codeBlock = {'language': 'markdown', 'lines': original.text.trimEnd().split('\n'), 'startLineNumber': 1};
    return [
        libraryTabsElements('originals'),
        {'html': 'div', 'attr': {'class': 'toolbar'}, 'elem': linkElements('All originals', 'button', paramsHref({'view': 'originals'}))},
        {'html': 'h2', 'attr': {'class': 'album-title'}, 'elem': {'text': original.album.title}},
        {'html': 'div', 'attr': {'class': 'toolbar'}, 'elem': [
            buttonElements(isAdded ? 'Open Album' : 'Add to Library', 'button button-primary', () => app.onOriginal(original))
        ]},
        {'html': 'div', 'attr': {'class': 'markdown song-markdown'}, 'elem': markdownElements({'parts': [{codeBlock}]})}
    ];
}


/**
 * Create the library view's element model - the library's tabs, its buttons, the queue, and the user's albums. An
 * album is its artwork, its title, and what it has - it's a link to the album's view.
 *
 * @param {module:app/app.Plunk} app - The application
 * @returns {Object[]}
 */
export function libraryElements(app) {
    // An album's website whose album can't be loaded has only its notice
    if (app.isSite) {
        return noticeElements(app);
    }
    if (!app.library.albums.length) {
        return [
            libraryTabsElements('library'),
            {'html': 'div', 'attr': {'class': 'toolbar'}, 'elem': loadElements(app, 'Load')},
            ...noticeElements(app),
            {'html': 'p', 'attr': {'class': 'text'}, 'elem': [
                {'text': 'Your library is empty. Add an album from the '},
                linkElements('Plunk Originals', 'text-link', paramsHref({'view': 'originals'})),
                {'text': ', write a song or an album with a model that you chat with (Create), or load a song file or an album file.'}
            ]}
        ];
    }
    const playing = app.player.song !== null ? app.library.songEntry(app.player.song) : null;
    const cards = app.library.albums.map(({album}, ixAlbum) => ({
        'html': 'a',
        'attr': {'class': 'card', 'href': paramsHref({'view': 'album', 'album': ixAlbum})},
        'elem': [
            artworkElements(albumArtwork(album), 'artwork card-artwork'),
            {
                'html': 'div',
                'attr': {'class': playing !== null && playing.album === album ? 'card-title playing' : 'card-title'},
                'elem': {'text': album.title}
            },
            {'html': 'div', 'attr': {'class': 'card-text'}, 'elem': {'text': albumText(album)}}
        ]
    }));
    return [
        libraryTabsElements('library'),
        {'html': 'div', 'attr': {'class': 'toolbar'}, 'elem': [
            buttonElements('Play All', 'button', () => app.onPlayAll(false)),
            buttonElements('Shuffle', 'button', () => app.onPlayAll(true)),
            ...loadElements(app, 'Load')
        ]},
        ...noticeElements(app),
        ...queueElements(app),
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
            speakElements(app, song, song.title, song.description)
        ]});
    }
    elements.push(...writtenElements(app, song));
    if (builtin || app.isSite) {
        return elements;
    }

    // One of the user's songs can be renamed, saved to a file, and deleted
    let buttons;
    if (state.songRename) {
        buttons = [
            inputElements(app, 'input', {
                'id': 'plunk-song-title', 'class': 'input input-grow', 'maxlength': '100', 'aria-label': 'Song title'
            }, song.title),
            buttonElements('Save', 'button button-small', () => app.onSongSave(song)),
            buttonElements('Cancel', 'button button-small', () => app.setState({'songRename': false}))
        ];
    } else if (state.confirm === song) {
        buttons = confirmElements(app, 'Delete the song?');
    } else {
        buttons = [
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
        const hasDetails = (!builtin && !app.isSite) || 'description' in song || 'artwork' in song || isWritten(song);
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
 * and its songs. An album's website says what it's made with - and its album can be downloaded, to load in Plunk.
 *
 * @param {module:app/app.Plunk} app - The application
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
            inputElements(app, 'input', {
                'id': 'plunk-album-title', 'class': 'input input-wide', 'maxlength': '100', 'aria-label': 'Album title'
            }, album.title),
            inputElements(app, 'textarea', {
                'id': 'plunk-album-notes', 'class': 'input input-wide', 'rows': '4', 'maxlength': '4000', 'aria-label': 'Album notes'
            }, album.notes),
            {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
                buttonElements('Save', 'button button-primary', () => app.onAlbumSave(album)),
                buttonElements('Cancel', 'button', () => app.setState({'albumEdit': false}))
            ]}
        ];
    } else {
        // Playing the album comes first. The user's albums can be edited, saved to a file, and deleted, and any album
        // can be downloaded as a website - whose album can be downloaded as a file.
        const isUser = !builtin && !app.isSite;
        const actions = [
            ...(isUser ? [
                buttonElements('Edit', 'button button-small', () => app.setState({'albumEdit': true})),
                buttonElements('Save', 'button button-small', () => app.onSave(album))
            ] : []),
            app.isSite ? buttonElements('Download album', 'button button-small', () => app.onSave(album))
                : buttonElements('Download website', 'button button-small', () => app.onSite(album)),
            ...(isUser && state.confirm === album ? confirmElements(app, 'Delete the album and its songs?') : []),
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
            ...notesElements(app, album),
            ...writtenElements(app, album),
            {'html': 'div', 'attr': {'class': 'album-actions'}, 'elem': actions}
        ];
    }
    return [
        app.isSite ? null : {'html': 'div', 'attr': {'class': 'toolbar'}, 'elem': linkElements('All albums', 'button', paramsHref({}))},
        ...noticeElements(app),
        ...queueElements(app),
        {'html': 'div', 'attr': {'class': 'album'}, 'elem': [
            artworkElements(albumArtwork(album), 'artwork album-artwork'),
            {'html': 'div', 'attr': {'class': 'album-info'}, 'elem': info}
        ]},
        songsElements(app, albumEntry, ixAlbum),

        // An album's website is made with Plunk - its album is a file that Plunk loads
        app.isSite ? {'html': 'p', 'attr': {'class': 'made'}, 'elem': [
            {'text': 'Made with '},
            {'html': 'a', 'attr': {'class': 'made-link', 'href': app.appURL}, 'elem': {'text': 'Plunk'}},
            {'text': ', a jukebox that writes its own songs. To play this album there, download it ("Download album") and ' +
                'load the file in Plunk\'s library.'}
        ]} : null
    ];
}


/**
 * Create the player's element model - the playing song's controls, its artwork and its title, and its time. Its time
 * and its seek bar are updated as the song plays (see the application's "renderTime").
 *
 * @param {module:app/app.Plunk} app - The application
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
