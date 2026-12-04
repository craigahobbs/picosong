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


// The icons' paths (24 x 24) - the read-aloud button's speaker, and the player's controls
const icons = {
    'speaker': 'M3,9 L7,9 L12,5 L12,19 L7,15 L3,15 Z M15.5,8.5 A5,5,0,0,1,15.5,15.5 M18,6 A8.5,8.5,0,0,1,18,18',
    'play': 'M7,4 L20,12 L7,20 Z',
    'pause': 'M6,4 L10,4 L10,20 L6,20 Z M14,4 L18,4 L18,20 L14,20 Z',
    'previous': 'M6,5 L8,5 L8,19 L6,19 Z M20,5 L20,19 L9,12 Z',
    'next': 'M16,5 L18,5 L18,19 L16,19 Z M4,5 L15,12 L4,19 Z',
    'up': 'M12,6 L19,14 L5,14 Z',
    'down': 'M12,18 L5,10 L19,10 Z',
    'remove': 'M6,6 L18,18 M18,6 L6,18'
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


// The library's tabs - the user's albums ("My Library"), and the Plunk Originals
function libraryTabsElements(selected) {
    return {'html': 'nav', 'attr': {'class': 'nav subnav', 'aria-label': 'Library'}, 'elem': [
        linkElements('My Library', selected === 'library' ? 'tab tab-selected' : 'tab', paramsHref({'view': 'library'})),
        linkElements('Plunk Originals', selected === 'originals' ? 'tab tab-selected' : 'tab', paramsHref({'view': 'originals'}))
    ]};
}


/**
 * Get the genre family whose albums the library or the originals show - the URL's, if it's a family
 *
 * @param {module:app/app.Plunk} app - The application
 * @returns {?string} The family's ID - null if every album is shown
 */
export function listGenre(app) {
    const {genre = null} = app.params;
    return genre !== null && app.genres !== null && genre in app.genres.familiesById ? genre : null;
}


// The library's or the originals' URL parameters - its layout, its order, and its genre - that a link from it keeps,
// and a link back to it
function listParams(app) {
    const {layout = null, sort = null} = app.params;
    const genre = listGenre(app);
    return {...(layout !== null ? {layout} : {}), ...(sort !== null ? {sort} : {}), ...(genre !== null ? {genre} : {})};
}


// Create the element model of an album's artwork or title - a link to its "href", or a button of its "onClick"
function albumLinkElements(entry, className, elem) {
    if ('href' in entry) {
        return {'html': 'a', 'attr': {'class': className, 'href': entry.href}, elem};
    }
    return {
        'html': 'button', 'attr': {'type': 'button', 'class': className, 'aria-label': entry.album.title}, elem,
        'on': {'click': entry.onClick}
    };
}


// Create the element model of an album's genres - its songs' genres by family, its primary family first
function genresElements(app, album) {
    if (app.genres === null) {
        return null;
    }
    const groups = app.genres.albumGenres(album);
    return {'html': 'div', 'attr': {'class': 'detail-genres'}, 'elem': groups.map(({title, genres}, ixGroup) => ({
        'html': 'span', 'elem': [
            ixGroup ? {'text': ' \u00b7 '} : null,
            title !== null ? {'html': 'strong', 'elem': {'text': title}} : null,
            title !== null && (genres.length > 1 || genres[0] !== title) ? {'text': ': '} : null,
            title === null || genres.length > 1 || genres[0] !== title ? {'text': genres.join(', ')} : null
        ]
    }))};
}


// Create the element models of an album's details - its artwork, its title, what it has, its genres, its notes' first
// paragraph (which reads all of them aloud), and its songs, which are shown when they're opened (each its title, its
// genre, its time, and its description, which can be read aloud)
function albumDetailElements(app, entry) {
    const {album} = entry;
    const isPlaying = app.player.song !== null && album.songs.includes(app.player.song);
    const {songsOpen} = app.state;
    const isOpen = songsOpen.includes(album);
    const songs = !isOpen ? [] : album.songs.map((song) => {
        const titleClass = app.player.song === song ? 'detail-song-title playing' : 'detail-song-title';
        return {'html': 'li', 'attr': {'class': 'detail-song'}, 'elem': [
            {'html': 'div', 'attr': {'class': 'detail-song-head'}, 'elem': [
                entry.isLibrary
                    ? {'html': 'button', 'attr': {'type': 'button', 'class': titleClass}, 'elem': {'text': song.title}, 'on': {
                        'click': () => app.player.play(song)
                    }}
                    : {'html': 'span', 'attr': {'class': titleClass}, 'elem': {'text': song.title}},
                {'html': 'span', 'attr': {'class': 'detail-song-genre'}, 'elem': {'text': song.genre}},
                {'html': 'span', 'attr': {'class': 'detail-song-time'}, 'elem': {'text': formatTime(songSeconds(song))}}
            ]},
            'description' in song ? {'html': 'p', 'attr': {'class': 'detail-song-notes'}, 'elem': [
                {'text': song.description},
                speakElements(app, song, song.title, song.description)
            ]} : null
        ]};
    });
    return {'html': 'div', 'attr': {'class': 'detail'}, 'elem': [
        albumLinkElements(entry, 'detail-artwork', artworkElements(albumArtwork(album), 'artwork card-artwork')),
        {'html': 'div', 'attr': {'class': 'detail-info'}, 'elem': [
            albumLinkElements(entry, isPlaying ? 'detail-title playing' : 'detail-title', {'text': album.title}),
            {'html': 'div', 'attr': {'class': 'card-text'}, 'elem': {'text': entry.text}},
            genresElements(app, album),
            album.notes ? {'html': 'p', 'attr': {'class': 'detail-notes'}, 'elem': [
                {'text': album.notes.split('\n\n')[0]},
                speakElements(app, album, album.title, album.notes)
            ]} : null,
            {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
                album.songs.length ? {
                    'html': 'button',
                    'attr': {'type': 'button', 'class': 'button button-small', 'aria-expanded': isOpen ? 'true' : 'false'},
                    'elem': {'text': isOpen ? 'Hide songs' : `Show songs (${album.songs.length})`},
                    'on': {'click': () => app.setState({
                        'songsOpen': isOpen ? songsOpen.filter((other) => other !== album) : [...songsOpen, album]
                    })}
                } : null,
                entry.extra ?? null
            ]},
            songs.length ? {'html': 'ol', 'attr': {'class': 'detail-songs'}, 'elem': songs} : null
        ]}
    ]};
}


// Create the element model of an album's card - its artwork, its title, what it has, and its genres' families
function albumCardElements(app, entry) {
    const {album} = entry;
    const isPlaying = app.player.song !== null && album.songs.includes(app.player.song);
    const families = app.genres !== null ? app.genres.albumGenres(album).filter((group) => group.title !== null) : [];
    return albumLinkElements(entry, 'card', [
        artworkElements(albumArtwork(album), 'artwork card-artwork'),
        {'html': 'div', 'attr': {'class': isPlaying ? 'card-title playing' : 'card-title'}, 'elem': {'text': album.title}},
        {'html': 'div', 'attr': {'class': 'card-text'}, 'elem': {'text': entry.text}},
        families.length ? {'html': 'div', 'attr': {'class': 'card-genres'}, 'elem': {
            'text': families.map((group) => group.title).join(', ')
        }} : null
    ]);
}


// Create the element models of the library's or the originals' albums - its toolbar, on one line (its layout's
// buttons, its genre - a family's albums - its order, and, at its right, its "actions"), and its albums, as cards (the
// default) or as details. Each album's entry is its "album", what it has ("text"), its link ("href") or its click
// handler ("onClick"), whether it's the library's ("isLibrary"), and its details' "extra" element model.
function albumListElements(app, view, entries, actions = []) {
    const {layout = 'cards', sort = 'asc'} = app.params;
    const genre = listGenre(app);

    // A link's URL - the list's, with parameters changed (a null parameter is removed)
    const listHref = (changed) => paramsHref(Object.fromEntries(
        Object.entries({view, ...listParams(app), ...changed}).filter(([, value]) => value !== null)
    ));

    // The albums, in order of their titles, and the genre's
    const sorted = [...entries].sort(({'album': albumA}, {'album': albumB}) => (sort === 'desc' ? -1 : 1) * albumA.title.localeCompare(
        albumB.title, undefined, {'sensitivity': 'base', 'numeric': true}
    ));
    const hasFamily = ({album}, familyId) => album.songs.some((song) => app.genres.family(song.genre) === familyId);
    const shown = genre === null ? sorted : sorted.filter((entry) => hasFamily(entry, genre));

    // The genre families of the albums' songs, in order - each with its count of albums
    const families = app.genres === null ? [] : app.genres.families.
        map((family) => ({family, 'count': entries.filter((entry) => hasFamily(entry, family.id)).length})).
        filter(({count}) => count > 0);

    const layoutLink = (text, layoutName) => linkElements(
        text, layout === layoutName ? 'button button-small button-selected' : 'button button-small',
        listHref({'layout': layoutName})
    );
    const sortText = sort === 'desc' ? 'Z\u2013A' : 'A\u2013Z';
    return [
        {'html': 'div', 'attr': {'class': 'list-controls'}, 'elem': [
            {'html': 'div', 'attr': {'class': 'segmented', 'role': 'group', 'aria-label': 'Layout'}, 'elem': [
                layoutLink('Cards', 'cards'),
                layoutLink('Details', 'details')
            ]},
            families.length > 1 ? {
                'html': 'select',
                'attr': {'class': 'input list-genre', 'aria-label': 'Genre'},
                'elem': [
                    {'html': 'option', 'attr': {'value': '', 'selected': genre === null ? '' : null}, 'elem': {'text': 'All genres'}},
                    ...families.map(({family, count}) => ({
                        'html': 'option',
                        'attr': {'value': family.id, 'selected': family.id === genre ? '' : null},
                        'elem': {'text': `${family.title} (${count})`}
                    }))
                ],
                'on': {'change': (event) => app.onHref(listHref({'genre': event.target.value || null}))}
            } : null,
            {
                'html': 'a',
                'attr': {
                    'class': 'button button-small list-sort',
                    'href': listHref({'sort': sort === 'desc' ? null : 'desc'}),
                    'aria-label': `Sorted by title, ${sort === 'desc' ? 'Z to A' : 'A to Z'}`
                },
                'elem': {'text': sortText}
            },
            actions.length ? {'html': 'div', 'attr': {'class': 'list-actions'}, 'elem': actions} : null
        ]},
        layout === 'cards'
            ? {'html': 'div', 'attr': {'class': 'cards'}, 'elem': shown.map((entry) => albumCardElements(app, entry))}
            : {'html': 'div', 'attr': {'class': 'details'}, 'elem': shown.map((entry) => albumDetailElements(app, entry))}
    ];
}


/**
 * Create the Plunk Originals view's element model - the library's tabs, and the originals, as cards or as details (see
 * albumListElements). An original's artwork and its title add it to the user's albums (see Plunk.onOriginal), and its
 * details' "Song Markdown" link shows its file.
 *
 * @param {module:app/app.Plunk} app - The application
 * @returns {Object[]}
 */
export function originalsElements(app) {
    const entries = app.originals.map((original, ixOriginal) => {
        const {album} = original;
        const isAdded = app.library.albums.some((entry) => entry.album.title === album.title);
        return {
            album,
            'text': `${albumText(album)}${isAdded ? ' - in your library' : ''}`,
            'onClick': () => app.onOriginal(original),
            'extra': linkElements(
                'Song Markdown', 'button button-small', paramsHref({'view': 'originals', 'original': ixOriginal, ...listParams(app)})
            )
        };
    });
    const [toolbar, albums] = albumListElements(app, 'originals', entries);
    return [
        libraryTabsElements('originals'),
        toolbar,
        ...noticeElements(app),
        albums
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
    const codeBlock = {'language': 'markdown', 'lines': original.text.trimEnd().split('\n'), 'startLineNumber': 1};
    return [
        libraryTabsElements('originals'),
        {'html': 'div', 'attr': {'class': 'toolbar'}, 'elem': [
            buttonElements('Open Album', 'button button-primary', () => app.onOriginal(original)),
            linkElements('Cancel', 'button', paramsHref({'view': 'originals', ...listParams(app)}))
        ]},
        {'html': 'h2', 'attr': {'class': 'album-title'}, 'elem': {'text': original.album.title}},
        {'html': 'div', 'attr': {'class': 'markdown song-markdown'}, 'elem': markdownElements({'parts': [{codeBlock}]})}
    ];
}


/**
 * Create the library view's element model - the library's tabs, its buttons, the queue, and the user's albums, as cards
 * or as details (see albumListElements) - each a link to the album's view.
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
    const entries = app.library.albums.map(({album}, ixAlbum) => ({
        album,
        'text': albumText(album),
        'href': paramsHref({'view': 'album', 'album': ixAlbum, ...listParams(app)}),
        'isLibrary': true
    }));
    const [toolbar, albums] = albumListElements(app, 'library', entries, [
        buttonElements('Play All', 'button', () => app.onPlayAll(false)),
        buttonElements('Shuffle', 'button', () => app.onPlayAll(true)),
        ...loadElements(app, 'Load')
    ]);
    return [
        libraryTabsElements('library'),
        toolbar,
        ...noticeElements(app),
        albums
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
    if (builtin) {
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
// and then its genre, its time, and its buttons. An album's website shows each song's description (it's read-only -
// there's nothing more to open).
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
        const hasDetails = !app.isSite && (!builtin || 'description' in song || 'artwork' in song || isWritten(song));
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
                        paramsHref({'view': 'album', 'album': ixAlbum, ...listParams(app), ...(isOpen ? {} : {'song': ixSong})})
                    ) : null
                ]}
            ]},
            app.isSite && 'description' in song ? {'html': 'p', 'attr': {'class': 'song-notes song-description'}, 'elem': [
                {'text': song.description},
                speakElements(app, song, song.title, song.description)
            ]} : null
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
            inputElements(app, 'input', {
                'id': 'plunk-album-url', 'class': 'input input-wide', 'type': 'url', 'maxlength': '1000',
                'placeholder': 'The URL of the album\'s published file, to share it (optional)', 'aria-label': 'Album URL'
            }, album.url ?? ''),
            {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
                buttonElements('Save', 'button button-primary', () => app.onAlbumSave(album)),
                buttonElements('Cancel', 'button', () => app.setState({'albumEdit': false}))
            ]}
        ];
    } else {
        // Playing the album comes first. The user's albums can be edited, saved to a file, and deleted, and any album
        // can be downloaded as a website - and an album whose file is published (its URL) can be shared.
        const isUser = !builtin;
        const actions = [
            'url' in album ? buttonElements('Share', 'button button-small', () => app.onShare(album)) : null,
            ...(isUser ? [
                buttonElements('Edit', 'button button-small', () => app.setState({'albumEdit': true})),
                buttonElements('Save', 'button button-small', () => app.onSave(album))
            ] : []),
            buttonElements('Download website', 'button button-small', () => app.onSite(album)),
            ...(isUser && state.confirm === album ? confirmElements(app, 'Delete the album and its songs?') : []),
            ...(isUser && state.confirm !== album ? [
                buttonElements('Delete', 'button button-small', () => app.setState({'confirm': album}))
            ] : [])
        ];
        info = [
            {'html': 'h2', 'attr': {'class': 'album-title'}, 'elem': {'text': album.title}},
            {'html': 'p', 'attr': {'class': 'card-text'}, 'elem': {'text': albumText(album)}},
            album.songs.length ? {'html': 'div', 'attr': {'class': 'album-play'}, 'elem': [
                buttonElements('Play', 'button button-primary', () => {
                    // The album plays, and the Now Playing view is shown
                    app.player.playSongs(album.songs);
                    app.onHref(paramsHref({'view': 'playing'}));
                }),
                buttonElements('Queue', 'button', () => app.player.queueSongs(album.songs))
            ]} : null,
            ...notesElements(app, album),
            ...writtenElements(app, album),
            {'html': 'div', 'attr': {'class': 'album-actions'}, 'elem': actions}
        ];
    }
    return [
        {'html': 'div', 'attr': {'class': 'toolbar'}, 'elem': linkElements('Close', 'button', paramsHref(listParams(app)))},
        ...noticeElements(app),
        {'html': 'div', 'attr': {'class': 'album'}, 'elem': [
            artworkElements(albumArtwork(album), 'artwork album-artwork'),
            {'html': 'div', 'attr': {'class': 'album-info'}, 'elem': info}
        ]},
        songsElements(app, albumEntry, ixAlbum)
    ];
}


/**
 * Create an album's website's element model - its album, read-only: its artwork, its title, its genres, its notes
 * (which are read aloud), "Play" and "Shuffle" (which show the Now Playing view), and its songs, each with its
 * description. It says what it's made with - and its album can be downloaded, to load in Plunk.
 *
 * @param {module:app/app.Plunk} app - The application
 * @returns {Object[]}
 */
export function siteElements(app) {
    const [albumEntry] = app.library.albums;
    const {album} = albumEntry;
    const play = (shuffle) => {
        app.onPlayAll(shuffle);
        app.onHref(paramsHref({'view': 'playing'}));
    };
    return [
        ...noticeElements(app),
        {'html': 'div', 'attr': {'class': 'album'}, 'elem': [
            artworkElements(albumArtwork(album), 'artwork album-artwork'),
            {'html': 'div', 'attr': {'class': 'album-info'}, 'elem': [
                {'html': 'h2', 'attr': {'class': 'album-title'}, 'elem': {'text': album.title}},
                {'html': 'p', 'attr': {'class': 'card-text'}, 'elem': {'text': albumText(album)}},
                genresElements(app, album),
                album.songs.length ? {'html': 'div', 'attr': {'class': 'album-play'}, 'elem': [
                    buttonElements('Play', 'button button-primary', () => play(false)),
                    buttonElements('Shuffle', 'button', () => play(true))
                ]} : null,
                ...notesElements(app, album)
            ]}
        ]},
        songsElements(app, albumEntry, 0),

        // An album's website is made with Plunk - its album is a file that Plunk loads
        {'html': 'p', 'attr': {'class': 'made'}, 'elem': [
            {'text': 'Made with '},
            {'html': 'a', 'attr': {'class': 'made-link', 'href': app.appURL}, 'elem': {'text': 'Plunk'}},
            {'text': ', a jukebox that writes its own songs. To play this album there, '},
            buttonElements('download it', 'text-button', () => app.onSave(album)),
            {'text': ' and load the file in Plunk\'s library.'}
        ]}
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
    return [
        {'html': 'div', 'attr': {'class': 'player-controls'}, 'elem': [
            iconElements('previous', 'Previous', 'control', () => player.previous()),
            status === 'playing'
                ? iconElements('pause', 'Pause', 'control control-main', () => player.pause())
                : iconElements('play', 'Play', 'control control-main', () => player.resume()),
            iconElements('next', 'Next', 'control', () => player.next())
        ]},
        {
            'html': 'a',
            'attr': {'class': 'player-now', 'href': paramsHref({'view': 'playing'}), 'title': 'Now Playing'},
            'elem': [
                artworkElements(songArtwork(song, entry.album), 'artwork player-artwork'),
                {'html': 'div', 'attr': {'class': 'player-title'}, 'elem': [
                    {'html': 'div', 'attr': {'class': 'player-song'}, 'elem': {'text': song.title}},
                    {'html': 'div', 'attr': {'class': 'player-album'}, 'elem': {
                        'text': isLoading ? `Getting ready - ${Math.round(100 * player.progress)}%` : `${entry.album.title} - ${song.genre}`
                    }}
                ]}
            ]
        },
        ...seekElements(app, 'player-seek', 'player-time')
    ];
}


// Create the element models of the playing song's seek bar and its time - their IDs are the application's, which
// updates them as the song plays (see Plunk.renderTime)
function seekElements(app, seekClass, timeClass) {
    const {player} = app;
    return [
        {
            'html': 'input',
            'attr': {
                'id': 'plunk-seek', 'class': seekClass, 'type': 'range', 'min': '0', 'max': String(Math.round(player.duration)),
                'step': '1', 'value': String(Math.floor(player.time)), 'aria-label': 'Seek',
                'disabled': player.status === 'loading' ? '' : null
            },
            'on': {
                'input': (event) => app.onSeek(event.target, false),
                'change': (event) => app.onSeek(event.target, true)
            }
        },
        {'html': 'div', 'attr': {'id': 'plunk-time', 'class': timeClass}, 'elem': {
            'text': `${formatTime(player.time)} / ${formatTime(player.duration)}`
        }}
    ];
}


// Create the element model of a song of the Now Playing view's lists - its artwork, its title (a button that plays
// it), its album, its genre, and its time, and its "actions"
function playingSongElements(app, song, onPlay, actions = null) {
    const entry = app.library.songEntry(song);
    const ixAlbum = app.library.albums.findIndex((albumEntry) => albumEntry.album === entry.album);
    return {'html': 'li', 'attr': {'class': 'up-song'}, 'elem': [
        artworkElements(songArtwork(song, entry.album), 'artwork up-artwork'),
        {'html': 'div', 'attr': {'class': 'up-info'}, 'elem': [
            {'html': 'button', 'attr': {'type': 'button', 'class': 'up-title'}, 'elem': {'text': song.title}, 'on': {'click': onPlay}},
            {'html': 'div', 'attr': {'class': 'up-album'}, 'elem': [
                {'html': 'a', 'attr': {'class': 'up-album-link', 'href': paramsHref({'view': 'album', 'album': ixAlbum})}, 'elem': {
                    'text': entry.album.title
                }},
                {'text': ` \u00b7 ${song.genre} \u00b7 ${formatTime(songSeconds(song))}`}
            ]}
        ]},
        actions
    ]};
}


// The most songs that the Now Playing view's "Recently played" shows
const playedCount = 5;


/**
 * Create the Now Playing view's element model - the playing song (its artwork, its title and its album, the player's
 * controls and its seek bar, and its description, which can be read aloud), the queue ("Up next" - each queued song
 * plays now, and can be moved and removed), and the songs played last ("Recently played")
 *
 * @param {module:app/app.Plunk} app - The application
 * @returns {Object[]}
 */
export function playingElements(app) {
    const {player} = app;
    const {song, status, queue, history} = player;
    // An album's website's Now Playing view closes to its album
    const siteToolbar = app.isSite
        ? {'html': 'div', 'attr': {'class': 'toolbar'}, 'elem': linkElements('Close', 'button', paramsHref({}))} : null;
    if (song === null) {
        return [
            siteToolbar,
            {'html': 'h2', 'attr': {'class': 'heading'}, 'elem': {'text': 'Now Playing'}},
            ...noticeElements(app),
            {'html': 'p', 'attr': {'class': 'text'}, 'elem': app.isSite ? [
                {'text': 'Nothing is playing. Play '},
                linkElements('the album', 'text-link', paramsHref({})),
                {'text': '.'}
            ] : [
                {'text': 'Nothing is playing. Play an album in '},
                linkElements('your library', 'text-link', paramsHref({'view': 'library'})),
                {'text': ', or one of the '},
                linkElements('Plunk Originals', 'text-link', paramsHref({'view': 'originals'})),
                {'text': '.'}
            ]}
        ];
    }
    const entry = app.library.songEntry(song);
    const ixAlbum = app.library.albums.findIndex((albumEntry) => albumEntry.album === entry.album);
    const isLoading = status === 'loading';

    // The queue - each song plays now, and can be moved up or down, or removed
    const upNext = queue.map((queued, ixQueue) => playingSongElements(app, queued, () => player.playQueued(ixQueue), {
        'html': 'div', 'attr': {'class': 'up-actions'}, 'elem': [
            ixQueue > 0 ? iconElements('up', 'Move up', 'control', () => player.moveQueued(ixQueue, ixQueue - 1)) : null,
            ixQueue < queue.length - 1
                ? iconElements('down', 'Move down', 'control', () => player.moveQueued(ixQueue, ixQueue + 1)) : null,
            iconElements('remove', 'Remove', 'control', () => player.removeQueued(ixQueue))
        ]
    }));
    const played = history.slice(-playedCount).reverse().map(
        (playedSong) => playingSongElements(app, playedSong, () => player.play(playedSong))
    );
    return [
        siteToolbar,
        ...noticeElements(app),
        {'html': 'div', 'attr': {'class': 'now'}, 'elem': [
            artworkElements(songArtwork(song, entry.album), 'artwork now-artwork'),
            {'html': 'div', 'attr': {'class': 'now-info'}, 'elem': [
                {'html': 'div', 'attr': {'class': 'now-label'}, 'elem': {'text': isLoading
                    ? `Getting ready - ${Math.round(100 * player.progress)}%` : (status === 'paused' ? 'Paused' : 'Now playing')}},
                {'html': 'h2', 'attr': {'class': 'now-title'}, 'elem': {'text': song.title}},
                {'html': 'div', 'attr': {'class': 'now-album'}, 'elem': [
                    {'html': 'a', 'attr': {'class': 'now-album-link', 'href': paramsHref({'view': 'album', 'album': ixAlbum})}, 'elem': {
                        'text': entry.album.title
                    }},
                    {'text': ` \u00b7 ${song.genre}`}
                ]},
                {'html': 'div', 'attr': {'class': 'now-controls'}, 'elem': [
                    iconElements('previous', 'Previous', 'control', () => player.previous()),
                    status === 'playing'
                        ? iconElements('pause', 'Pause', 'control control-main', () => player.pause())
                        : iconElements('play', 'Play', 'control control-main', () => player.resume()),
                    iconElements('next', 'Next', 'control', () => player.next())
                ]},
                {'html': 'div', 'attr': {'class': 'now-seek'}, 'elem': seekElements(app, 'player-seek', 'player-time')},
                'description' in song ? {'html': 'p', 'attr': {'class': 'now-notes'}, 'elem': [
                    {'text': song.description},
                    speakElements(app, song, song.title, song.description)
                ]} : null
            ]}
        ]},
        {'html': 'div', 'attr': {'class': 'up-heading'}, 'elem': [
            {'html': 'h3', 'attr': {'class': 'up-title-heading'}, 'elem': {'text': 'Up next'}},
            queue.length ? buttonElements('Clear', 'button button-small', () => player.clearQueue()) : null
        ]},
        queue.length
            ? {'html': 'ol', 'attr': {'class': 'up-list'}, 'elem': upNext}
            : {'html': 'p', 'attr': {'class': 'text up-empty'}, 'elem': {
                'text': app.isSite ? 'Nothing is queued. Queue songs from the album.' : 'Nothing is queued. Queue songs from an album.'
            }},
        played.length ? {'html': 'h3', 'attr': {'class': 'up-title-heading up-played'}, 'elem': {'text': 'Recently played'}} : null,
        played.length ? {'html': 'ol', 'attr': {'class': 'up-list'}, 'elem': played} : null
    ];
}
