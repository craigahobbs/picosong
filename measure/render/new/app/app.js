// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/app */

import {Sounds, soundsElements, soundsInstrument, storageInstrument} from './sounds.js';
import {
    albumElements, libraryElements, listGenre, originalElements, originalsElements, playerElements, playingElements, siteElements
} from './views.js';
import {artworkImage, songArtwork} from './artwork.js';
import {fileName, siteTarball} from './site.js';
import {findSongMarkdown, parseSongMarkdown} from '../plunk/lib/songMarkdownParser.js';
import {formatTime, songTypes, typeJSON, validateAlbum, validateSong} from '../plunk/lib/model.js';
import {linkElements, renderElements} from './elements.js';
import {paramsHref, paramsParse} from './params.js';
import {promptLinkText, promptText} from './prompt.js';
import {repairs, replyError, replyParse} from './reply.js';
import {Genres} from './genres.js';
import {Library} from './library.js';
import {Output} from './output.js';
import {Player} from './player.js';
import {Voice} from './voice.js';
import {createElements} from './viewCreate.js';
import {docsElements} from './docs.js';
import {instrumentsByName} from '../plunk/lib/music.js';
import {songPlayability} from '../plunk/lib/playability.js';
import {synthLoad} from '../plunk/lib/synth.js';


// The views of the "Library" tab
const libraryViews = new Set(['album', 'originals']);


// The start of an album's Song Markdown
const rAlbumMarkdown = /^#\s+Album:/;


/**
 * The Plunk Originals' files - albums written by models with Plunk's song-writing skill, in Song Markdown, in the order
 * that they're shown (the application's "data/originals/")
 */
export const originalsFiles = [
    'jukebox-originals.md',
    'open-windows.md',
    'snowfall-at-the-blue-spruce-lounge.md',
    'a-small-room-for-two-voices.md',
    'hollow-wood-low-tide.md',
    'cornbread-an-outer-space-odyssey.md',
    'a-very-hobbs-christmas.md'
];


/**
 * A Plunk Original
 *
 * @typedef {Object} Original
 * @property {string} url - The URL of its Song Markdown file
 * @property {string} text - Its Song Markdown text
 * @property {Object} album - Its album model
 */


// Get the song or the album of a text - Song Markdown, or a JSON object - with its kind ("song" or "album"), its errors
// (a Song Markdown error has its line), and what of its JSON was repaired (the brackets that a model miscounted). It's
// null if the text is neither, and its kind is null if it has a JSON object that isn't JSON (it was cut off, say).
function textModel(text) {
    const markdown = findSongMarkdown(text);
    if (markdown !== null) {
        const kind = rAlbumMarkdown.test(markdown.trimStart()) ? 'album' : 'song';
        const parsed = parseSongMarkdown(markdown);

        // Song Markdown that has errors may be a heading before a JSON reply - the JSON is loaded, if it's valid
        const jsonModel = parsed.errors.length ? jsonTextModel(text) : null;
        if (jsonModel !== null && jsonModel.value !== null && !jsonModel.errors.length) {
            return jsonModel;
        }
        return {'value': parsed[kind], kind, 'errors': parsed.errors, 'repaired': []};
    }
    return jsonTextModel(text);
}


// Get the song or the album of a text's JSON object (see textModel)
function jsonTextModel(text) {
    const {reply, 'text': replyText, 'repairs': replyRepairs} = replyParse(text);
    if (reply !== null) {
        const kind = 'songs' in reply ? 'album' : 'song';
        const errors = kind === 'album' ? validateAlbum(reply) : validateSong(reply);
        return {'value': reply, kind, errors, 'repaired': replyRepairs.map((repair) => repairs[repair])};
    }
    if (replyText.startsWith('{')) {
        return {'value': null, 'kind': null, 'errors': [replyError(replyText)], 'repaired': []};
    }
    return null;
}


// The application's title
const appTitle = 'Plunk';


// Create a view's new state - nothing is being confirmed or edited, there's no notice, and the create view creates a
// song. Its "errors" are the text of the errors of what wasn't loaded (to copy), "loaded" is the song or the album that
// was loaded (its notice says where it is), "paste" is true if a model's reply is pasted by hand, "prompt" is the song
// or the album whose prompt is shown, "notesOpen" is the album whose notes are shown whole, and "songsOpen" are the
// albums whose songs the albums' details show.
function stateNew() {
    return {
        'notice': null, 'errors': null, 'confirm': null, 'albumEdit': false, 'songRename': false, 'kind': 'song', 'loaded': null,
        'paste': false, 'prompt': null, 'notesOpen': null, 'songsOpen': []
    };
}


/**
 * The Plunk application - a jukebox that writes its own songs. It plays songs (see lib/) that are collected in albums:
 * its built-in album, and the user's albums, which are stored in the browser's local storage and can be saved to and
 * loaded from files. A song or an album is written by a model that the user chats with - its prompt is copied, and the
 * model's reply is pasted and loaded.
 *
 * @property {Window} window - The window
 * @property {string} appURL - The URL of the application - where it's published
 * @property {?string} albumURL - The URL of the album file of the album's website - null if it's not one
 * @property {boolean} isSite - If true, the application is an album's website - it plays just the album
 * @property {module:app/library.Library} library - The library
 * @property {module:app/output.Output} output - The audio output - the music, the voice, and the sound check play in it
 * @property {module:app/player.Player} player - The player
 * @property {module:app/voice.Voice} voice - The voice
 * @property {module:app/sounds.Sounds} sounds - The sound check's sounds
 * @property {?Promise} loading - The instruments' data's loading, in the background - null until the application runs
 * @property {string} soundsInstrument - The sound check's instrument
 * @property {?(module:app/voicing.Voicing|Promise)} voicing - The voicing page - null until it's first shown, and the
 *     promise of its module's import until it's imported
 * @property {?module:app/genres.Genres} genres - The styles' guides - null if they can't be fetched
 * @property {module:app/app~Original[]} originals - The Plunk Originals - those that could be fetched
 * @property {Object} params - The URL's parameters
 * @property {Object} state - The view's state - what isn't the URL's (e.g. a delete to confirm)
 * @property {Object} inputs - What's typed, by the input's ID
 * @property {boolean} seeking - If true, the seek bar is being moved - the song's time doesn't move it
 * @property {Map} images - The promises of the artworks' images' URLs, by the artwork's JSON
 */
export class Plunk {
    /**
     * Create an application
     *
     * @param {Window} window - The window
     * @param {Object} [options = {}] - The application's options
     * @param {?string} [options.albumURL = null] - The URL of an album file - the application is the album's website
     */
    constructor(window, {albumURL = null} = {}) {
        this.window = window;
        this.appURL = new URL('../', import.meta.url).href;
        this.albumURL = albumURL;
        this.isSite = albumURL !== null;
        this.library = null;
        this.player = null;
        this.voice = null;
        this.genres = null;
        this.originals = [];
        this.params = {};
        this.state = stateNew();
        this.inputs = {};
        this.seeking = false;
        this.images = new Map();
        this.output = new Output(window);
        this.sounds = new Sounds(window, this.output);
        this.loading = null;
        this.soundsInstrument = soundsInstrument;
        this.voicing = null;
    }

    /**
     * Run the application - load its albums, and render it
     *
     * @async
     */
    async run() {
        const {window} = this;
        const {document} = window;

        // The albums - an album's website has just its album, and the application has the built-in album and the
        // user's albums
        if (this.isSite) {
            const album = await this.fetchJSON(this.albumURL);
            const errors = album !== null ? validateAlbum(album) : ['The album could not be loaded'];
            if (errors.length) {
                this.state.notice = `The album is not valid: ${errors[0]}`;
            }
            this.library = new Library({'getItem': () => null, 'setItem': () => null}, errors.length ? null : album);
        } else {
            this.library = new Library(window.localStorage);

            // The styles' guides (what a song is written from), and the Plunk Originals, fetched together. An original
            // is built in, so it isn't validated (its test validates it) - validating an album takes a second.
            const originalURLs = originalsFiles.map((file) => new URL(`../data/originals/${file}`, import.meta.url).href);
            const [styles, ...originalTexts] = await Promise.all([
                this.fetchJSON(new URL('../data/styles.json', import.meta.url).href),
                ...originalURLs.map((url) => this.fetchText(url))
            ]);
            this.genres = styles !== null ? new Genres(styles) : null;
            this.originals = originalURLs.map((url, ix) => {
                const text = originalTexts[ix];
                const album = text !== null ? parseSongMarkdown(text, {'validate': false}).album : null;
                return album !== null ? {url, text, album} : null;
            }).filter((original) => original !== null);
        }

        // The player, and the voice - the music plays under the voice
        this.player = new Player({
            window,
            'library': this.library,
            'output': this.output,
            'artworkImage': (song) => this.songImage(song),
            'onChange': () => this.render(),
            'onTime': () => this.renderTime(),
            'storage': window.localStorage
        });
        this.voice = new Voice({
            window,
            'output': this.output,
            'workerURL': new URL('voiceWorker.js', import.meta.url).href,
            'onChange': () => {
                this.output.duck(this.voice.status === 'playing');
                this.render();
            }
        });
        this.library.listen(() => this.render());

        // The sound check's instrument is the instrument that it was
        const instrument = this.isSite ? null : window.sessionStorage.getItem(storageInstrument);
        if (instrument !== null && instrument in instrumentsByName) {
            this.soundsInstrument = instrument;
        }

        // The page - its header, its view, and its player
        renderElements(document.body, {'html': 'div', 'attr': {'class': 'plunk'}, 'elem': [
            {'html': 'header', 'attr': {'id': 'plunk-header', 'class': 'header'}},
            {'html': 'main', 'attr': {'id': 'plunk-view', 'class': 'view'}},
            {'html': 'footer', 'attr': {'id': 'plunk-player', 'class': 'player'}}
        ]});
        window.addEventListener('hashchange', () => this.navigate());
        window.addEventListener('resize', () => this.renderNotes());
        window.addEventListener('pagehide', () => this.player.store());
        this.navigate();

        // The instruments' data is loaded in the background, now that the page is shown - a song that's played before
        // it's all loaded waits only for its own instruments', and every song after starts at once (an instrument that
        // can't be loaded is loaded again when a song needs it)
        this.loading = Promise.allSettled([synthLoad()]);
    }

    // Fetch a JSON resource - null if it can't be fetched
    async fetchJSON(url) {
        try {
            const response = await this.window.fetch(url);
            return response.ok ? await response.json() : null;
        } catch {
            return null;
        }
    }

    // Fetch a text resource - null if it can't be fetched
    async fetchText(url) {
        try {
            const response = await this.window.fetch(url);
            return response.ok ? await response.text() : null;
        } catch {
            return null;
        }
    }

    // Get the promise of the URL of a song's artwork's image - an artwork's image is made once. A song that has no
    // artwork has its album's - and an album that has none has a record on a sleeve, of its title's colors.
    songImage(song) {
        const {album} = this.library.songEntry(song);
        const artwork = songArtwork(song, album);
        const key = JSON.stringify(artwork);
        if (!this.images.has(key)) {
            this.images.set(key, artworkImage(this.window, artwork));
        }
        return this.images.get(key);
    }

    // The window's "hashchange" handler - show the URL's view. Nothing is being confirmed or edited, and there's no
    // notice.
    navigate() {
        this.params = paramsParse(this.window.location.hash);
        this.state = {...stateNew(), 'notice': this.isSite ? this.state.notice : null};
        this.inputs = {};

        // An album's share link - its album is loaded
        if ('url' in this.params && !this.isSite) {
            this.state.notice = 'Loading the shared album\u2026';
            this.loadShared(this.params.url);
        }
        this.render();

        // The view's header to show, if the URL has one
        if ('header' in this.params) {
            const header = this.window.document.getElementById(paramsHref({'view': 'docs', 'header': this.params.header}).slice(1));
            if (header !== null) {
                header.scrollIntoView();
            }
        }
    }

    /**
     * Change the view's state, and render the application. What's typed isn't kept when an edit starts or ends.
     *
     * @param {Object} changes - The state's changes
     */
    setState(changes) {
        Object.assign(this.state, changes);
        if ('songRename' in changes || 'albumEdit' in changes) {
            this.inputs = {};
        }
        this.render();
    }

    // Show a notice (null for none) in place of the errors, and the notice of what was loaded, that were shown before it
    notify(notice, changes = {}) {
        this.setState({...changes, notice, 'errors': null, 'loaded': null});
    }

    /**
     * Get an input's value - what's typed in it, or its initial value
     *
     * @param {string} id - The input element's ID
     * @param {string} value - The input's initial value
     * @returns {string}
     */
    input(id, value) {
        return this.inputs[id] ?? value;
    }

    /**
     * An input's "input" event handler - what's typed is kept when the application is rendered
     *
     * @param {Element} target - The input element
     */
    onInput(target) {
        this.inputs[target.id] = target.value;
    }

    // Get the view that's shown - its name, the index of its album (the album view's), and the index of its original
    // (the originals view's, if it shows an original's Song Markdown). An album's website shows its album, and a view
    // that isn't the application's (or an album that isn't the library's) is the library. The library is the Plunk
    // Originals until the user has an album.
    view() {
        const {albums} = this.library;
        if (this.isSite) {
            if (!albums.length) {
                return {'name': 'library', 'ixAlbum': null, 'ixOriginal': null};
            }
            return {'name': this.params.view === 'playing' ? 'playing' : 'site', 'ixAlbum': 0, 'ixOriginal': null};
        }
        const {view = albums.length ? 'library' : 'originals', album = null, original = null} = this.params;
        if (view === 'album' && album !== null && album < albums.length) {
            return {'name': 'album', 'ixAlbum': album, 'ixOriginal': null};
        }
        if (view === 'originals') {
            const ixOriginal = original !== null && original < this.originals.length ? original : null;
            return {'name': 'originals', 'ixAlbum': null, ixOriginal};
        }
        const isView = view === 'playing' || view === 'sounds' || view === 'docs' || view === 'voicing' ||
            (view === 'create' && this.genres !== null);
        return {'name': isView ? view : 'library', 'ixAlbum': null, 'ixOriginal': null};
    }

    /**
     * Render the application - its header, its view, and its player
     */
    render() {
        const {document} = this.window;
        const {library, player} = this;
        const {name, ixAlbum, ixOriginal} = this.view();
        const album = ixAlbum !== null ? library.albums[ixAlbum].album : null;

        // The document's title - the playing song's, or the album view's album's
        const pageTitle = player.song !== null ? player.song.title : (album !== null ? album.title : null);
        document.title = [pageTitle, this.isSite && pageTitle !== null ? null : appTitle].filter((title) => title !== null).join(' - ');

        // What's typed is kept - the input that has the focus has it again
        const {activeElement} = document;
        const focusId = activeElement !== null && activeElement.id !== '' ? activeElement.id : null;
        const selection = focusId !== null && typeof activeElement.selectionStart === 'number'
            ? [activeElement.selectionStart, activeElement.selectionEnd] : null;

        // The header - the application's title and what it has. An album's website has none.
        const songCount = library.songs.length;
        const albumCount = library.albums.length;
        renderElements(document.getElementById('plunk-header'), this.isSite ? null : [
            {'html': 'h1', 'attr': {'class': 'title'}, 'elem': [
                {'html': 'a', 'attr': {'class': 'title-link', 'href': paramsHref({})}, 'elem': {'text': appTitle}},
                {'html': 'span', 'attr': {'class': 'summary'}, 'elem': {
                    'text': `${songCount} ${songCount === 1 ? 'song' : 'songs'} on ${albumCount} ${albumCount === 1 ? 'album' : 'albums'}`
                }}
            ]},
            {'html': 'nav', 'attr': {'class': 'nav'}, 'elem': this.tabs().map(([tabName, text, params]) => linkElements(
                text, tabName === name || (tabName === 'library' && libraryViews.has(name)) ? 'tab tab-selected' : 'tab', paramsHref(params)
            ))}
        ]);

        // The view
        const views = {
            'album': () => albumElements(this, ixAlbum),
            'site': () => siteElements(this),
            'library': () => libraryElements(this),
            'playing': () => playingElements(this),
            'originals': () => (ixOriginal !== null ? originalElements(this, ixOriginal) : originalsElements(this)),
            'create': () => createElements(this),
            'sounds': () => soundsElements(this),
            'voicing': () => this.voicingElements(),
            'docs': () => docsElements((header) => paramsHref({'view': 'docs', header}))
        };
        renderElements(document.getElementById('plunk-view'), views[name]());
        this.renderNotes();
        this.renderPlayer();

        // The focus
        const focusElement = focusId !== null ? document.getElementById(focusId) : null;
        if (focusElement !== null) {
            focusElement.focus();
            if (selection !== null) {
                focusElement.setSelectionRange(...selection);
            }
        }
    }

    // The voicing page's element model - an experiment, not one of the tabs: its module is imported when it's first
    // shown (it isn't one of the page's first requests), and its first instrument is opened
    voicingElements() {
        if (this.voicing === null) {
            this.voicing = import('./voicing.js').then(async ({Voicing}) => {
                const voicing = new Voicing(this);
                await voicing.open(voicing.instrument.name);
                this.voicing = voicing;
                this.render();
            });
        }
        if (this.voicing instanceof Promise) {
            return {'html': 'p', 'attr': {'class': 'text'}, 'elem': {'text': 'Loading the voicing page\u2026'}};
        }
        return this.voicing.elements();
    }

    // Get the views' tabs - each tab's view's name, its text, and its URL parameters. The create view's prompts are
    // written from the styles' guides.
    tabs() {
        return [
            ['library', 'Library', {}],
            ['playing', 'Playing', {'view': 'playing'}],
            ...(this.genres !== null ? [['create', 'Create', {'view': 'create'}]] : []),
            ['sounds', 'Sound check', {'view': 'sounds'}],
            ['docs', 'Song format', {'view': 'docs'}]
        ];
    }

    // Render the player - the Now Playing view is the player, so the player's bar isn't shown with it
    renderPlayer() {
        this.seeking = false;
        const footer = this.window.document.getElementById('plunk-player');
        const isPlayingView = this.view().name === 'playing';
        footer.hidden = isPlayingView;
        renderElements(footer, isPlayingView ? null : playerElements(this));
    }

    // Hide the "More" button of an album's closed notes that fit in their lines - there's no more to show
    renderNotes() {
        for (const notes of this.window.document.querySelectorAll('.album-notes-closed')) {
            const text = notes.querySelector('.album-notes-text');
            notes.classList.toggle('album-notes-fits', text.scrollHeight <= text.clientHeight + 1);
        }
    }

    // Render the playing song's time - its seek bar (unless it's being moved), and its time
    renderTime() {
        const {document} = this.window;
        const seek = document.getElementById('plunk-seek');
        const time = document.getElementById('plunk-time');
        if (seek === null || this.seeking) {
            return;
        }
        seek.value = String(Math.floor(this.player.time));
        time.textContent = `${formatTime(this.player.time)} / ${formatTime(this.player.duration)}`;
    }

    /**
     * The seek bar's "input" and "change" event handler - the time is shown as the bar is moved, and the song is
     * sought when it's let go
     *
     * @param {Element} target - The seek bar's element
     * @param {boolean} isDone - If true, the seek bar is let go
     */
    onSeek(target, isDone) {
        const seconds = Number(target.value);
        this.seeking = !isDone;
        const time = this.window.document.getElementById('plunk-time');
        time.textContent = `${formatTime(seconds)} / ${formatTime(this.player.duration)}`;
        if (isDone) {
            this.player.seek(seconds);
        }
    }

    /**
     * Show a URL's view - a control's (a select's) that isn't a link
     *
     * @param {string} href - The URL's hash (e.g. "#genre=jazz&view=library")
     */
    onHref(href) {
        this.window.location.hash = href;
    }

    /**
     * The "Play All" and "Shuffle" buttons' click handler - play every song (or every song of the library's genre, if
     * it shows one), in order or shuffled
     *
     * @param {boolean} shuffle - If true, the songs are shuffled
     */
    onPlayAll(shuffle) {
        const genre = listGenre(this);
        const songs = this.library.songs.map((entry) => entry.song).filter(
            (song) => genre === null || this.genres.family(song.genre) === genre
        );
        if (shuffle) {
            for (let ixLast = songs.length - 1; ixLast > 0; ixLast--) {
                const ixSwap = Math.floor(Math.random() * (ixLast + 1));
                [songs[ixSwap], songs[ixLast]] = [songs[ixLast], songs[ixSwap]];
            }
        }
        this.player.playSongs(songs);
    }

    /**
     * A Plunk Original's click handler - the original is added to the user's albums (a copy - the user's to change), and
     * its album's view is shown. An original that the user has (an album of its title) isn't added again.
     *
     * @param {module:app/app~Original} original - The original
     */
    onOriginal(original) {
        const {title} = original.album;
        let ixAlbum = this.library.albums.findIndex((entry) => entry.album.title === title);
        if (ixAlbum === -1) {
            // The original's copy is shared as the original - its URL is the original's file's
            this.library.addAlbum({...structuredClone(original.album), 'url': original.url});
            ixAlbum = this.library.albums.length - 1;
        }
        this.window.location.hash = paramsHref({'view': 'album', 'album': ixAlbum});
    }

    /**
     * An album's "Share" button's click handler - the album's share link (Plunk's URL, with the album's file's URL) is
     * copied. If it can't be copied, the notice has it.
     *
     * @async
     * @param {Object} album - The album model - it has a URL
     */
    async onShare(album) {
        const link = `${this.appURL}${paramsHref({'url': album.url})}`;
        if (await this.copy(link)) {
            this.notify(`Copied the share link of ${album.title} - whoever opens it has the album in their library.`);
        } else {
            this.notify(`The share link of ${album.title}: ${link}`);
        }
    }

    // Load a shared album - the album file at a URL (Song Markdown or JSON) is added to the library, if it has no album
    // of the URL, and its album's view is shown (in place of the share link's, so that going back doesn't load it
    // again). An album's URL is the URL that it's loaded from - it's shared as it was.
    async loadShared(url) {
        const shown = () => this.window.location.hash === paramsHref({url});
        let ixAlbum = this.library.albums.findIndex((entry) => entry.album.url === url);
        if (ixAlbum === -1) {
            const text = /^https?:\/\//.test(url) ? await this.fetchText(url) : null;
            if (!shown()) {
                return;
            }
            const model = text !== null ? textModel(text) : null;
            let why = null;
            if (model === null || model.kind !== 'album') {
                why = text === null ? 'could not be loaded' : 'is not an album';
            } else if (model.errors.length) {
                why = `is not a valid album: ${model.errors[0]}`;
            }
            if (why !== null) {
                this.notify(`The shared album ${why} (${url}).`);
                return;
            }
            this.library.addAlbum({...model.value, url});
            ixAlbum = this.library.albums.length - 1;
        }
        this.window.location.replace(paramsHref({'view': 'album', 'album': ixAlbum}));
    }

    /**
     * The "New song" and "New album" buttons' click handler - a song or an album is what the create view creates
     *
     * @param {string} kind - "song" or "album"
     */
    onKind(kind) {
        this.notify(null, {kind});
    }

    // Copy text - false if it can't be copied
    async copy(text) {
        try {
            await this.window.navigator.clipboard.writeText(text);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * The "Copy Prompt" and "Copy Full Prompt" buttons' click handler - the prompt of the song or the album that's
     * described is copied, to be pasted into a chat with a model. If it can't be copied, it's saved to a file.
     *
     * @async
     * @param {boolean} isFull - If true, the prompt has all of the song-writing skill - otherwise, it has where the skill
     *     is published
     */
    async onPrompt(isFull) {
        const {kind} = this.state;
        const description = this.input('plunk-prompt', '').trim();
        if (description === '') {
            this.notify(`Describe the ${kind} first.`);
            return;
        }
        const text = isFull ? promptText(this.genres, kind, description) : promptLinkText(kind, description);
        const then = 'paste it into a chat with a model. Then copy what the model writes and "Paste and Load" it - or, if it ' +
            'wrote a file, download the file and "Load File".';
        let notice = `The prompt is copied (${text.length} characters) - ${then}`;
        if (!await this.copy(text)) {
            this.download('plunk-prompt.md', new this.window.Blob([text], {'type': 'text/markdown'}));
            notice = `The prompt could not be copied, so it is saved to a file ("plunk-prompt.md") - ${then}`;
        }
        this.notify(notice);
    }

    /**
     * The "Copy Errors" button's click handler - the errors of what wasn't loaded are copied, to be pasted into the
     * chat with the model that wrote it
     *
     * @async
     */
    async onErrors() {
        const {errors} = this.state;
        const copied = await this.copy(errors);
        this.notify(copied ? 'The errors are copied - paste them into the chat with the model, and load its corrected reply.'
            : `The errors could not be copied: ${errors}`);
    }

    /**
     * The "Paste and Load" button's click handler - the model's reply that's copied is loaded. If the clipboard can't
     * be read, the reply is pasted by hand.
     *
     * @async
     */
    async onPaste() {
        let text;
        try {
            text = await this.window.navigator.clipboard.readText();
        } catch {
            this.notify('The clipboard can\'t be read here - paste the model\'s reply below, and load it.', {'paste': true});
            return;
        }
        this.loadText('The reply', text);
    }

    /**
     * The pasted reply's "Load" button's click handler - the model's reply that's pasted by hand is loaded
     */
    onPasted() {
        this.loadText('The reply', this.input('plunk-reply', ''));
    }

    /**
     * The load file input's "change" event handler - load an album file or a song file
     *
     * @async
     * @param {Element} target - The file input element
     */
    async onLoad(target) {
        const [file = null] = target.files;
        if (file === null) {
            return;
        }
        target.value = '';
        this.loadText(file.name, await file.text());
    }

    // Load the text of an album file (it's added to the user's albums) or a song file (it's added to the album of the
    // user's songs, "My Songs") - a file, or a model's reply: Song Markdown, or JSON. A reply may have text around it (a
    // code block's fence). "name" is what the text is (e.g. the file's name).
    loadText(name, text) {
        const model = textModel(text);
        if (model === null) {
            this.notify(`${name} is not an album or a song.`);
            return;
        }

        // Its errors are all said - they're what the model that wrote it is to correct
        const {value, kind, errors, repaired} = model;
        if (errors.length) {
            this.setState({
                'notice': `${name} is not ${kind !== null ? `a valid ${kind}` : 'an album or a song'}: ${errors.join('; ')}`,
                'errors': [
                    `Plunk can't load the ${kind ?? 'reply'} - correct ${errors.length === 1 ? 'this error' : 'these errors'}, and ` +
                        `write the complete, corrected ${kind !== null ? `${kind} file` : 'file'} again:`,
                    '',
                    ...errors.map((error) => `- ${error}`),
                    ''
                ].join('\n'),
                'loaded': null
            });
            return;
        }

        // What was repaired is said, too - the brackets that the model miscounted may not be where it meant them. And
        // what a player couldn't play is said - it's loaded, and its parts are for the model to revise.
        const songs = kind === 'album' ? value.songs : [value];
        const unplayable = songs.flatMap(
            (song) => songPlayability(song).map((finding) => (kind === 'album' ? `${song.title}: ${finding}` : finding))
        );
        const isOne = unplayable.length === 1;
        const repairedText = repaired.length ? ` Its JSON was repaired - ${repaired.join(', ')}.` : '';
        const partsText = isOne ? 'one of its parts' : `${unplayable.length} of its parts`;
        const unplayableText = unplayable.length
            ? ` A player couldn't play ${partsText} as written - "Copy Errors" asks the model to revise ${isOne ? 'it' : 'them'}.` : '';
        Object.assign(this.state, {
            'notice': `Loaded the ${kind} ${value.title}.${repairedText}${unplayableText}`,
            'errors': unplayable.length ? [
                `Plunk loaded the ${kind}, but a player couldn't play ${isOne ? 'this part' : 'these parts'} as written - revise ` +
                    `${isOne ? 'it' : 'them'} as the instrument's player would play ${isOne ? 'it' : 'them'}, and write the ` +
                    `complete, revised ${kind} file again:`,
                '',
                ...unplayable.map((finding) => `- ${finding}`),
                ''
            ].join('\n') : null,
            'loaded': value,
            'paste': false
        });
        delete this.inputs['plunk-reply'];
        if (kind === 'album') {
            this.library.addAlbum(value);
        } else {
            this.library.addSong(value);
        }
    }

    /**
     * The sound check's instrument select's "change" event handler - the instrument is stored, so that it's the sound
     * check's instrument when the application is loaded again
     *
     * @param {string} instrument - The instrument's name
     */
    onInstrument(instrument) {
        this.soundsInstrument = instrument;
        this.window.sessionStorage.setItem(storageInstrument, instrument);
        this.render();
    }

    /**
     * A sound check test's button's click handler - the playing song is paused, and the test's notes play
     *
     * @async
     * @param {string} testName - The test's name
     */
    onSoundsTest(testName) {
        this.player.pause();
        return this.sounds.playTest(this.soundsInstrument, testName);
    }

    /**
     * A sound check drum's button's click handler - the playing song is paused, and the drum sound plays
     *
     * @async
     * @param {string} drumName - The drum's name
     */
    onSoundsDrum(drumName) {
        this.player.pause();
        return this.sounds.playDrum(drumName);
    }

    /**
     * A read-aloud button's click handler - read a title and its text aloud, or stop reading them if they're being read
     *
     * @param {Object} key - The model whose text it is - the album or the song
     * @param {string} title - The title
     * @param {string} text - The text
     */
    onSpeak(key, title, text) {
        this.voice.speak(key, `${title}.\n\n${text}`);
    }

    // Download a file
    download(name, blob) {
        const {document, URL} = this.window;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        document.body.append(link);
        link.click();
        link.remove();
        this.window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    /**
     * A song's or an album's "Save" button's click handler - save it to a file
     *
     * @param {Object} value - The song model or the album model
     */
    onSave(value) {
        const isAlbum = 'songs' in value;
        const json = typeJSON(songTypes, isAlbum ? 'Album' : 'Song', value);
        const blob = new this.window.Blob([`${json}\n`], {'type': 'application/json'});
        this.download(`${fileName(value.title, isAlbum ? 'album' : 'song')}.json`, blob);
    }

    /**
     * An album's "Download website" button's click handler - download the tarball of the album's website
     *
     * @async
     * @param {Object} album - The album model
     */
    async onSite(album) {
        this.download(`${fileName(album.title)}.tar.gz`, await siteTarball(this.window, album, Date.now() / 1000));
    }

    /**
     * A delete's "Yes" and "No" buttons' click handler - delete the song or the album that's to be confirmed. A deleted
     * album's view is the library.
     *
     * @param {boolean} confirmed - If true, the delete is confirmed
     */
    onDelete(confirmed) {
        const value = this.state.confirm;
        this.state.confirm = null;
        if (!confirmed) {
            this.render();
        } else if ('songs' in value) {
            this.library.deleteAlbum(value);
            this.window.location.hash = paramsHref({});
        } else {
            const {ixAlbum} = this.library.songEntry(value);
            this.library.deleteSong(value);
            this.window.location.hash = paramsHref({'view': 'album', 'album': ixAlbum});
        }
    }

    /**
     * A song rename's "Save" button's click handler
     *
     * @param {Object} song - The song model
     */
    onSongSave(song) {
        const title = this.editText('plunk-song-title', song.title, 100);
        if (title === '') {
            this.setState({'notice': 'A song has a title.'});
            return;
        }
        song.title = title;
        this.editSaved({'songRename': false});
    }

    // An edit's text - what's typed, trimmed, and at most its input's length (a "maxlength" isn't a pasted text's)
    editText(id, initial, length) {
        return this.input(id, initial).trim().slice(0, length);
    }

    // An edit is saved - it ends, and the library is stored (and rendered)
    editSaved(changes) {
        Object.assign(this.state, {...changes, 'notice': null});
        this.inputs = {};
        this.library.changed();
    }

    /**
     * An album edit's "Save" button's click handler
     *
     * @param {Object} album - The album model
     */
    onAlbumSave(album) {
        const title = this.editText('plunk-album-title', album.title, 100);
        if (title === '') {
            this.setState({'notice': 'An album has a title.'});
            return;
        }
        const url = this.editText('plunk-album-url', album.url ?? '', 1000);
        if (url !== '' && !/^https?:\/\/\S+$/.test(url)) {
            this.setState({'notice': 'An album\'s URL is a web address - "https://..." - of its published file.'});
            return;
        }
        album.title = title;
        album.notes = this.editText('plunk-album-notes', album.notes, 4000);
        if (url !== '') {
            album.url = url;
        } else {
            delete album.url;
        }
        this.editSaved({'albumEdit': false});
    }
}
