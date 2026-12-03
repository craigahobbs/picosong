// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/app */

import {Sounds, soundsElements, soundsInstrument, storageInstrument} from './sounds.js';
import {albumElements, libraryElements, playerElements} from './views.js';
import {artworkImage, songArtwork} from './artwork.js';
import {createElements, createPanelElements, createStatusElements, modelsElements, promptElements} from './viewCreate.js';
import {fileName, siteTarball} from './site.js';
import {findSongMarkdown, parseSongMarkdown} from './songMarkdownParser.js';
import {formatTime, songTypes, typeJSON, validateAlbum, validateSong} from './model.js';
import {linkElements, renderElements} from './elements.js';
import {paramsHref, paramsParse} from './params.js';
import {promptLinkText, promptText} from './prompt.js';
import {renderSong, renderWav} from './render.js';
import {Creator} from './create.js';
import {Genres} from './genres.js';
import {Library} from './library.js';
import {Ollama} from './ollama.js';
import {Player} from './player.js';
import {Voice} from './voice.js';
import {docsElements} from './docs.js';
import {instrumentsByName} from './music.js';
import {replyParse} from './skill.js';


// The start of an album's Song Markdown
const rAlbumMarkdown = /^#\s+Album:/;


// The application's title
const appTitle = 'Plunk';


// Create a view's new state - nothing is being confirmed or edited, there's no notice, and no step's replies are shown
function stateNew() {
    return {'notice': null, 'confirm': null, 'albumEdit': false, 'songRename': false, 'taskOpen': null, 'promptKind': 'song'};
}


/**
 * The Plunk application - a jukebox that writes its own songs. It plays songs - step sequences of notes and drum
 * sounds - that are collected in albums: its built-in album, and the user's albums, which are stored in the browser's
 * local storage and can be saved to and loaded from files.
 *
 * @property {Window} window - The window
 * @property {boolean} isSite - If true, the application is an album's website - it plays just the album
 * @property {module:lib/library~Library} library - The library
 * @property {module:lib/player~Player} player - The player
 * @property {module:lib/voice~Voice} voice - The voice
 * @property {?module:lib/ollama~Ollama} ollama - Ollama - null if it isn't running on this computer
 * @property {?module:lib/create~Creator} creator - The writing engine - null if Ollama isn't running
 * @property {Object} models - The models view's state - the models to download ("available" - null until they're
 *     listed, and "listing" while they are), the ID of the model whose delete is to be confirmed ("confirm"), the
 *     "notice", and the download that's in progress ("pull" - its model's "id", its "status", and its "controller")
 * @property {Object} params - The URL's parameters
 * @property {Object} state - The view's state - what isn't the URL's (e.g. a delete to confirm)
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
        this.albumURL = albumURL;
        this.isSite = albumURL !== null;
        this.library = null;
        this.player = null;
        this.voice = null;
        this.ollama = null;
        this.creator = null;
        this.creatorKey = null;
        this.models = {'available': null, 'confirm': null, 'notice': null, 'pull': null};
        this.styles = null;
        this.genres = null;
        this.params = {};
        this.state = stateNew();
        this.inputs = {};
        this.seeking = false;
        this.images = new WeakMap();
        this.sounds = new Sounds(window);
        this.soundsInstrument = soundsInstrument;
    }

    /**
     * If true, Ollama is running on this computer - its models write songs
     *
     * @type {boolean}
     */
    get hasOllama() {
        return this.creator !== null;
    }

    /**
     * Run the application - load its albums, render it, and find out if Ollama is running
     *
     * @async
     */
    async run() {
        const {window} = this;
        const {document} = window;

        // The albums - an album's website has just its album, and the application has the built-in album and the
        // user's albums
        if (this.isSite) {
            this.library = new Library({'getItem': () => null, 'setItem': () => null});
            const album = await this.fetchJSON(this.albumURL);
            const errors = album !== null ? validateAlbum(album) : ['The album could not be loaded'];
            if (errors.length) {
                this.state.notice = `The album is not valid: ${errors[0]}`;
            } else {
                this.library.albums.push({album, 'builtin': true});
            }
        } else {
            const originals = await this.fetchJSON(new URL('../data/originals.json', import.meta.url).href);
            this.library = new Library(window.localStorage, originals);

            // The styles' guides - what a song is written from, by a model on this computer or by another
            this.styles = await this.fetchJSON(new URL('../data/styles.json', import.meta.url).href);
            this.genres = this.styles !== null ? new Genres(this.styles) : null;
        }

        // The player, and the voice - the music plays under the voice
        this.player = new Player({
            window,
            'library': this.library,
            'render': (song, onProgress) => this.renderAudio(song, onProgress),
            'artworkImage': (song) => this.songImage(song),
            'onChange': () => this.render(),
            'onTime': () => this.renderTime()
        });
        this.voice = new Voice({
            window,
            'workerURL': new URL('voiceWorker.js', import.meta.url).href,
            'onChange': () => {
                this.player.duck(this.voice.status === 'playing');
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
        this.navigate();
        if (!this.isSite) {
            await this.detect();
        }
    }

    // Find out if Ollama is running on this computer - if it is, its models write songs: the application has its
    // create and models views, and the writing that was in progress when the application last ran is resumed. The
    // songs of the built-in album are the skill's examples, so there's no writing without it.
    async detect() {
        const {window} = this;
        const ollama = new Ollama((...args) => window.fetch(...args));
        const {styles} = this;
        if (this.library.originals === null || styles === null || await ollama.getVersion() === null) {
            return;
        }
        this.ollama = ollama;
        this.creator = new Creator({
            'library': this.library,
            ollama,
            styles,
            'storage': window.localStorage,
            'onChange': () => this.onCreator()
        });
        this.select();
        this.render();
        await ollama.getModels();
        this.render();
        this.creator.resume();
    }

    // The URL's song or album is what the create view changes, writes again, or draws the artwork of
    select() {
        const {'view': viewName = null, album = null, song = null, mode = 'write'} = this.params;
        if (this.creator === null || viewName !== 'create') {
            return;
        }
        const {albums, songs} = this.library;
        if (song !== null && song < songs.length) {
            this.creator.select({'target': {'kind': 'song', 'value': songs[song].song}, mode});
        } else if (album !== null && album < albums.length) {
            this.creator.select({'target': {'kind': 'album', 'value': albums[album].album}, mode});
        }
    }

    // The writing engine's change handler - the application is rendered if what it shows has changed. As a model's
    // reply grows, only the reply and the writing's status are rendered.
    onCreator() {
        const {creator} = this;
        const {run, target} = creator;
        const creatorKey = JSON.stringify([
            run !== null ? [run.task, run.attempt, run.label] : null,
            creator.tasks.map((task) => [task.status, task.replies.length]),
            creator.notice, creator.kind, creator.mode, creator.model, creator.songs, target !== null ? target.value.title : null
        ]);
        if (creatorKey !== this.creatorKey) {
            this.creatorKey = creatorKey;
            this.render();
        } else {
            this.renderWriting();
        }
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

    // Render a song to audio - a WAV file
    async renderAudio(song, onProgress) {
        const samples = await renderSong(song, this.window.OfflineAudioContext, onProgress);
        return new this.window.Blob([renderWav(samples)], {'type': 'audio/wav'});
    }

    // Get the promise of the URL of a song's artwork's image - an artwork's image is made once. A song that has no
    // artwork has its album's - and an album that has none has a record on a sleeve.
    songImage(song) {
        const {album} = this.library.songEntry(song);
        const key = 'artwork' in song ? song.artwork : ('artwork' in album ? album.artwork : album);
        if (!this.images.has(key)) {
            this.images.set(key, artworkImage(this.window, songArtwork(song, album)));
        }
        return this.images.get(key);
    }

    // The window's "hashchange" handler - show the URL's view. Nothing is being confirmed or edited, and there's no
    // notice.
    navigate() {
        this.params = paramsParse(this.window.location.hash);
        this.state = {...stateNew(), 'notice': this.isSite ? this.state.notice : null};
        this.inputs = {};
        this.models.confirm = null;
        this.models.notice = null;
        this.select();
        this.render();

        // The view's header to show, if the URL has one
        if ('header' in this.params) {
            const header = this.window.document.getElementById(this.window.location.hash.slice(1));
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

    /**
     * Get the status text of a song or an album that a model is writing (or changing) - null if it isn't being written
     *
     * @param {string} kind - "song" or "album"
     * @param {Object} value - The song model or the album model
     * @returns {?string}
     */
    targetStatus(kind, value) {
        return this.creator !== null ? this.creator.targetStatus(kind, value) : null;
    }

    // Get the view that's shown - its name, and the index of its album (the album view's). An album's website shows its
    // album, and a view that isn't the application's (or an album that isn't the library's) is the library.
    view() {
        const {albums} = this.library;
        if (this.isSite) {
            return albums.length ? {'name': 'album', 'ixAlbum': 0} : {'name': 'library', 'ixAlbum': null};
        }
        const {view = 'library', album = null} = this.params;
        if (view === 'album' && album !== null && album < albums.length) {
            return {'name': 'album', 'ixAlbum': album};
        }
        const isView = view === 'sounds' || view === 'docs' || (view === 'create' && this.genres !== null) ||
            (view === 'models' && this.hasOllama);
        return {'name': isView ? view : 'library', 'ixAlbum': null};
    }

    /**
     * Render the application - its header, its view, and its player
     */
    render() {
        const {document} = this.window;
        const {library, player} = this;
        const {name, ixAlbum} = this.view();
        const album = ixAlbum !== null ? library.albums[ixAlbum].album : null;

        // The document's title - the playing song's, or the album view's album's
        const pageTitle = player.song !== null ? player.song.title : (album !== null ? album.title : null);
        document.title = [pageTitle, this.isSite && pageTitle !== null ? null : appTitle].filter((title) => title !== null).join(' - ');

        // What's typed is kept - the input that has the focus has it again
        const {activeElement} = document;
        const focusId = activeElement !== null && activeElement.id !== '' ? activeElement.id : null;
        const selection = focusId !== null && 'selectionStart' in activeElement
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
                text, tabName === name || (tabName === 'library' && name === 'album') ? 'tab tab-selected' : 'tab', paramsHref(params)
            ))}
        ]);

        // The view
        const views = {
            'album': () => albumElements(this, ixAlbum),
            'library': () => libraryElements(this),
            'create': () => (this.hasOllama ? createElements(this) : promptElements(this)),
            'models': () => modelsElements(this),
            'sounds': () => soundsElements(this),
            'docs': () => docsElements((header) => paramsHref({'view': 'docs', header}))
        };
        renderElements(document.getElementById('plunk-view'), views[name]());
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

    // Get the views' tabs - each tab's view's name, its text, and its URL parameters. The create and models views are
    // Ollama's.
    tabs() {
        return [
            ['library', 'Library', {}],
            ...(this.genres !== null ? [['create', 'Create', {'view': 'create'}]] : []),
            ...(this.hasOllama ? [['models', 'Models', {'view': 'models'}]] : []),
            ['sounds', 'Sound check', {'view': 'sounds'}],
            ['docs', 'Song format', {'view': 'docs'}]
        ];
    }

    // Render the player - and, above it, the status of a model's writing
    renderPlayer() {
        this.seeking = false;
        renderElements(this.window.document.getElementById('plunk-player'), [
            {'html': 'div', 'attr': {'id': 'plunk-status', 'class': 'status'}, 'elem': createStatusElements(this)},
            playerElements(this)
        ]);
    }

    // Render a model's writing as its reply grows - the reply, and the writing's status
    renderWriting() {
        const {document} = this.window;
        renderElements(document.getElementById('plunk-status'), createStatusElements(this));
        const panel = document.getElementById('plunk-panel');
        if (panel !== null) {
            renderElements(panel, createPanelElements(this));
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
        seek.max = String(Math.round(this.player.duration));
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
     * The "Play All" and "Shuffle" buttons' click handler - play every song, in order or shuffled
     *
     * @param {boolean} shuffle - If true, the songs are shuffled
     */
    onPlayAll(shuffle) {
        const songs = this.library.songs.map((entry) => entry.song);
        if (shuffle) {
            for (let ixLast = songs.length - 1; ixLast > 0; ixLast--) {
                const ixSwap = Math.floor(Math.random() * (ixLast + 1));
                [songs[ixSwap], songs[ixLast]] = [songs[ixLast], songs[ixSwap]];
            }
        }
        this.player.playSongs(songs);
    }

    /**
     * The "Copy prompt" buttons' click handler - the prompt of the song or the album that's described is copied, to be
     * pasted into a chat with a model. If it can't be copied, it's saved to a file.
     *
     * @async
     * @param {boolean} isLink - If true, the prompt is the short prompt - it has where the song-writing skill is published
     */
    async onPrompt(isLink) {
        const kind = this.creator !== null ? this.creator.kind : this.state.promptKind;
        const description = this.input('plunk-prompt', '').trim();
        if (description === '') {
            this.setState({'notice': `Describe the ${kind} first.`});
            return;
        }
        const text = isLink ? promptLinkText(kind, description) : promptText(this.genres, kind, description);
        const then = 'paste it into a chat with a model, copy the model\'s reply, and paste it in the library (or save it as a ".md" ' +
            'file, and load the file).';
        let notice = `The prompt is copied (${text.length} characters) - ${then}`;
        try {
            await this.window.navigator.clipboard.writeText(text);
        } catch {
            this.download('plunk-prompt.md', new this.window.Blob([text], {'type': 'text/markdown'}));
            notice = `The prompt could not be copied, so it is saved to a file ("plunk-prompt.md") - ${then}`;
        }
        this.setState({notice});
    }

    /**
     * An album's "Forget" button's click handler - the album's songs that are yet to be written aren't to be written
     *
     * @param {Object} album - The album model
     */
    onForget(album) {
        delete album.unwritten;
        this.library.changed();
    }

    /**
     * The "New song" and "New album" buttons' click handler - a new song or a new album is what the create view writes
     *
     * @param {string} kind - "song" or "album"
     */
    onCreateKind(kind) {
        this.creator.select({kind});
        this.inputs = {};
        if (this.window.location.hash !== paramsHref({'view': 'create'})) {
            this.window.location.hash = paramsHref({'view': 'create'});
        } else {
            this.render();
        }
    }

    /**
     * The create view's "Write" button's click handler - a model starts to write what's selected, from what's typed
     *
     * @param {string} model - The model's ID
     */
    onCreate(model) {
        const {kind, target, mode} = this.creator;
        if (this.creator.start({kind, target, mode, model, 'prompt': this.input('plunk-prompt', '')})) {
            this.inputs = {};
            this.state.taskOpen = null;
        }
        this.render();
    }

    /**
     * Change the models view's state, and render the application
     *
     * @param {Object} changes - The state's changes
     */
    setModels(changes) {
        Object.assign(this.models, changes);
        this.render();
    }

    /**
     * The "List the models to download" button's click handler
     *
     * @async
     */
    async onModelsList() {
        this.setModels({'available': 'listing', 'notice': null});
        const available = await this.ollama.getAvailable();
        this.setModels({available, 'notice': available === null ? 'The models to download could not be listed.' : null});
    }

    /**
     * A model's "Download" button's click handler - Ollama downloads the model, and reports the download's progress
     *
     * @async
     * @param {string} modelID - The model's ID
     */
    async onModelsDownload(modelID) {
        if (this.models.pull !== null) {
            this.setModels({'notice': `${this.models.pull.id} is being downloaded - one model is downloaded at a time.`});
            return;
        }
        const controller = new this.window.AbortController();
        const pull = {'id': modelID, 'status': 'starting', controller};
        this.setModels({pull, 'notice': null});
        const result = await this.ollama.pull(modelID, {
            'onProgress': (status) => {
                // The download's status is rendered by itself - the page's buttons are left as they are
                pull.status = status;
                const element = this.window.document.getElementById('plunk-pull');
                if (element !== null) {
                    element.textContent = `Downloading ${modelID} - ${status} `;
                }
            },
            'signal': controller.signal
        });
        let notice = `Downloaded ${modelID}.`;
        if (result.aborted) {
            notice = `Stopped downloading ${modelID}.`;
        } else if (result.error !== null) {
            notice = `${modelID} was not downloaded: ${result.error}`;
        }
        await this.ollama.getModels();
        this.setModels({'pull': null, notice});
    }

    /**
     * The download's "Stop" button's click handler
     */
    onModelsStop() {
        this.models.pull.controller.abort();
    }

    /**
     * A model's delete's "Yes" and "No" buttons' click handler
     *
     * @async
     * @param {string} modelID - The model's ID
     * @param {boolean} confirmed - If true, the delete is confirmed
     */
    async onModelsDelete(modelID, confirmed) {
        if (!confirmed) {
            this.setModels({'confirm': null});
            return;
        }
        const error = await this.ollama.deleteModel(modelID);
        await this.ollama.getModels();
        this.setModels({'confirm': null, 'notice': error !== null ? `${modelID} was not deleted: ${error}` : `Deleted ${modelID}.`});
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
     * @param {string} testName - The test's name
     */
    onSoundsTest(testName) {
        this.player.pause();
        this.sounds.playTest(this.soundsInstrument, testName);
    }

    /**
     * A sound check drum's button's click handler - the playing song is paused, and the drum sound plays
     *
     * @param {string} drumName - The drum's name
     */
    onSoundsDrum(drumName) {
        this.player.pause();
        this.sounds.playDrum(drumName);
    }

    /**
     * A read-aloud button's click handler - read a title and its text aloud, or stop reading them if they're being read
     *
     * @param {string} key - The text's key (e.g. "album-1")
     * @param {string} title - The title
     * @param {string} text - The text
     */
    onSpeak(key, title, text) {
        this.voice.speak(key, `${title}.\n\n${text}`);
    }

    /**
     * The load file input's "change" event handler - load an album file (it's added to the user's albums) or a song
     * file (it's added to the first of the user's albums). A file is Song Markdown or JSON.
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

    /**
     * The "Paste" button's click handler - load the album or the song that's copied (e.g. a model's reply), as the
     * load file input loads a file
     *
     * @async
     */
    async onPaste() {
        let text;
        try {
            text = await this.window.navigator.clipboard.readText();
        } catch {
            this.setState({'notice': 'The clipboard could not be read - save the album or the song as a file, and load it.'});
            return;
        }
        this.loadText('The pasted text', text);
    }

    /**
     * Load an album or a song from its text - Song Markdown, or JSON. A model's reply may have text around it. Its
     * errors are all said - they're what a model that wrote it is to correct.
     *
     * @param {string} name - The name of where the text is from (e.g. the file's name)
     * @param {string} text - The text
     */
    loadText(name, text) {
        // Song Markdown, or a JSON object
        let value;
        let isAlbum;
        let errors;
        const markdown = findSongMarkdown(text);
        if (markdown !== null) {
            const parsed = parseSongMarkdown(markdown);
            isAlbum = rAlbumMarkdown.test(markdown.trimStart());
            value = isAlbum ? parsed.album : parsed.song;
            ({errors} = parsed);
        } else {
            value = replyParse(text).reply;
            if (value === null) {
                this.setState({'notice': `${name} is not an album or a song.`});
                return;
            }
            isAlbum = 'songs' in value;
            errors = isAlbum ? validateAlbum(value) : validateSong(value);
        }
        if (errors.length) {
            this.setState({'notice': `${name} is not a valid ${isAlbum ? 'album' : 'song'}: ${errors.join('; ')}`});
            return;
        }
        this.state.notice = `Loaded the ${isAlbum ? 'album' : 'song'} ${value.title}.`;
        if (isAlbum) {
            this.library.addAlbum(value);
        } else {
            this.library.addSong(value);
        }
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
        const json = typeJSON(songTypes, 'songs' in value ? 'Album' : 'Song', value);
        this.download(`${fileName(value.title)}.json`, new this.window.Blob([`${json}\n`], {'type': 'application/json'}));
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
        const title = this.input('plunk-song-title', song.title).trim();
        if (title === '') {
            this.setState({'notice': 'A song has a title.'});
            return;
        }
        song.title = title.slice(0, 100);
        Object.assign(this.state, {'songRename': false, 'notice': null});
        this.inputs = {};
        this.library.changed();
    }

    /**
     * An album edit's "Save" button's click handler
     *
     * @param {Object} album - The album model
     */
    onAlbumSave(album) {
        const title = this.input('plunk-album-title', album.title).trim();
        const notes = this.input('plunk-album-notes', album.notes).trim();
        if (title === '') {
            this.setState({'notice': 'An album has a title.'});
            return;
        }
        album.title = title.slice(0, 100);
        album.notes = notes.slice(0, 4000);
        Object.assign(this.state, {'albumEdit': false, 'notice': null});
        this.inputs = {};
        this.library.changed();
    }
}
