// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/create */

import {Skill, albumRequest, albumSkill, albumText, artworkRequest, artworkStep, notesHint, notesRepair, promptMax, repairs, replyError,
    replyParse, replyTokens, skillStep, songNew, songSkill, songTokens} from './skill.js';
import {albumSongsMax} from './library.js';
import {validateArtwork} from './model.js';


/** The most attempts a model gets to write a valid reply */
export const createAttempts = 3;


// The model's context size, in tokens - the instructions, a song to change, the song that's written, and, when a
// reply is corrected, the reply and the song that's written again
const contextTokens = 32768;


// The most characters of a reply that isn't valid that the model is asked to correct
const correctMax = 16000;


// The time between changes of a model's progress, in milliseconds
const progressMs = 500;


/**
 * The longest that a model's reply can stop growing, in milliseconds, before the model is asked again - a model that's
 * held to a schema can stall where the schema doesn't allow what it wants to write
 */
export const createStallMs = 60000;


// The time between the watches of a model's reply, in milliseconds
const watchMs = 5000;


// The initial guesses of the steps' times, in milliseconds, by step key - a cloud model's times
const guesses = {
    'album.concept': 5000,
    'album.construction': 10000,
    'album.review': 8000,
    'artwork.artwork': 10000,
    'song.concept': 5000,
    'song.construction': 8000,
    'song.instruments': 6000,
    'song.writing': 25000,
    'song.review': 8000,
    'song.revision': 25000
};


// The initial guess of how many times longer a model on this computer takes than a cloud model
const guessLocal = 6;


// The initial guess of the number of songs of an album
const guessSongs = 4;


// The most that the estimates are scaled (up or down) by how the model is really doing
const factorMax = 4;


// The title of a new album that isn't written, and has no title
const albumTitle = 'Untitled album';


/** The local storage key of the ID of the model that writes */
export const storageModel = 'plunk.model';


/** The local storage key of the models' timings */
export const storageTimings = 'plunk.timings';


/** The local storage key of the repairs of the models' replies */
export const storageRepairs = 'plunk.repairs';


/** The local storage key of the writing that's in progress */
export const storageRun = 'plunk.run';


/** The version of the stored writing that's in progress - a writing that another version stored isn't resumed */
export const createRunVersion = 2;


/** The ways that a song or an album is changed - see [Creator.start]{@link module:lib/create.Creator#start} */
export const createModes = ['write', 'regenerate', 'duplicate', 'artwork', 'continue'];


/**
 * What's written or changed - one of the user's songs or albums
 *
 * @typedef {Object} CreateTarget
 * @property {string} kind - "song" or "album"
 * @property {Object} value - The song model or the album model
 */


/**
 * A model's reply to a task
 *
 * @typedef {Object} CreateReply
 * @property {string} text - The reply's text
 * @property {string[]} errors - The reply's error messages - none, if it's valid
 * @property {string[]} [repairs] - The names of the repairs that were made to the reply, if any (see
 *     [repairs]{@link module:lib/skill.repairs})
 */


/**
 * A task of a writing - a step of a skill
 *
 * @typedef {Object} CreateTask
 * @property {string} skill - "song", "album", or "artwork"
 * @property {string} step - The step's name
 * @property {?number} slot - The index of the song that a song-writing step writes (of the writing's "songs")
 * @property {string} status - "pending", "active", "done", "failed", "stopped", or "skipped"
 * @property {module:lib/create~CreateReply[]} replies - The model's replies - the step's first reply, and then its
 *     fixes
 * @property {?number} ms - The time the step took, in milliseconds - null if it hasn't ended
 */


/**
 * A model's writing that's in progress
 *
 * @typedef {Object} CreateRun
 * @property {string} kind - What's written - "song", "album", or "artwork" (the target's artwork is drawn again)
 * @property {string} [description] - The description of the artwork to draw, if its "kind" is "artwork"
 * @property {number} task - The index of the task that's being done
 * @property {Object[]} slots - The song-writing contexts of the songs that are written (or changed) - a context also
 *     has the index of its album plan's song ("planSong"), whether its song is "listed" (it's one of the library's),
 *     and whether its song "failed"
 * @property {?Object} album - The album-writing context, if an album is written (or changed)
 * @property {string[]} failures - The notice lines of what wasn't written
 * @property {number} started - The time the writing started
 * @property {string} label - What the task writes (e.g. "song 1 of 3 - the concept")
 * @property {string} instructions - The task's instructions
 * @property {string} request - The task's request
 * @property {string} format - The format of the task's reply - JSON Schema text
 * @property {number} tokens - The most tokens of the task's reply
 * @property {number} attempt - The number of the model's attempt at the task - 1 is its first
 * @property {string} text - The text of the model's reply, so far
 * @property {number} start - The time the task started
 * @property {number} progress - The time the reply's text last grew
 */


/**
 * A writing's status
 *
 * @typedef {Object} CreateStatus
 * @property {string} text - What the model is writing (e.g. "gemma3:4b is writing the concept")
 * @property {number} remainingMs - The estimated time that's left, in milliseconds
 * @property {string} left - The text of the estimated time that's left (e.g. "about 3 min left")
 * @property {number} progress - The writing's progress, from 0 to 1
 */



// Create the members of a run that are its reply - as the run starts, nothing is written. A run is rendered from when
// it starts, which is before its first task does: a new album is added to the library (whose listeners render) as its
// writing starts.
function runReply(kind, nowMs) {
    return {'label': `the ${kind}`, 'attempt': 1, 'text': '', 'start': nowMs, 'time': nowMs, 'progress': nowMs};
}


/**
 * The writing engine - an Ollama model writes a new song or album, or changes one of the user's songs or albums, from a
 * description. The model follows the song-writing and album-writing skills (see lib/skill.js) - it writes a step at a
 * time, each step's reply is validated, and the model is asked to fix a reply that isn't valid. A step's instructions
 * are its skill's and its reply's model's documentation, and the reply's format is its model's JSON Schema.
 *
 * What a model writes is in the library as early as possible: a new album (or an album's copy) is added when its
 * writing starts, it has its concept's and its plan's title and notes as soon as they're written, and a song is listed
 * as soon as it's written - its revision takes its place.
 *
 * A step's time is estimated - a model's time for the step, if the model has done the step before, and an initial
 * guess otherwise. The estimates of the steps that remain are scaled by how the model is really doing in this writing.
 *
 * @property {module:lib/library.Library} library - The library
 * @property {module:lib/ollama.Ollama} ollama - Ollama
 * @property {module:lib/skill.Skill} skill - The skills
 * @property {string} kind - What's written (or was last written) - "song" or "album"
 * @property {?module:lib/create~CreateTarget} target - The user's song or album that's changed, if any - what's
 *     written is the target as soon as it's one of the library's, and it's null once it isn't one of the user's songs
 *     (or albums) any more
 * @property {string} mode - What's done with the target - "write" (it's changed), "regenerate" (it's written again,
 *     from its prompt, and what's written replaces it), "duplicate" (it's written again, from its prompt, as its copy),
 *     or "artwork" (its artwork is drawn again)
 * @property {?string} model - The ID of the model that writes - it's stored
 * @property {?string[]} notice - The notice lines, if any - what the last writing came to
 * @property {module:lib/create~CreateTask[]} tasks - The steps of the last (or the current) writing, in order
 * @property {Array<?string>} songs - The titles of the songs that are written (or changed) - null until a song's
 *     title is known
 * @property {string[]} prompts - The descriptions that the songs are written from - an album's song's is its part of
 *     the album's plan
 * @property {?Object} written - What the last (or the current) writing writes - its "kind" ("song", "album", or
 *     "artwork"), whether it's a "change", and the "prompt" that it's written from
 * @property {Object} repairs - The repairs that were made to each model's replies - by model ID, the number of its
 *     "replies", and the number of each repair, by its name. They're stored.
 * @property {Object} timings - The time that each model's steps really take - by model ID, each step's time in
 *     milliseconds, by the step's key (its skill and its name, e.g. "song.writing"). They're stored.
 * @property {?module:lib/create~CreateRun} run - The model's writing that's in progress, if any
 */
export class Creator {
    /**
     * Create a writing engine
     *
     * @param {Object} options - The engine's options
     * @param {module:lib/library.Library} options.library - The library
     * @param {module:lib/ollama.Ollama} options.ollama - Ollama - its "models" are the models that are known to run in
     *     Ollama's cloud
     * @param {Object} options.styles - The styles' data ("static/data/styles.json")
     * @param {?Object} [options.originals = null] - The built-in album model, whose songs are the examples of a
     *     song's notes - the library's built-in album, if it's null
     * @param {Storage} options.storage - The storage of the model, the models' timings and repairs, and the writing
     *     that's in progress (e.g. the window's local storage)
     * @param {function} [options.now] - The function that returns the time, in milliseconds
     * @param {function} [options.setTimeout] - The function that sets a timeout
     * @param {function} [options.clearTimeout] - The function that clears a timeout
     * @param {?function} [options.onChange = null] - The function that's called when what a user interface renders
     *     has changed - a task's status, the text of a model's reply, the notice, or the writing's end
     */
    constructor({
        library,
        ollama,
        styles,
        originals = null,
        storage,
        now = () => Date.now(),
        'setTimeout': setTimeoutFn = (callback, ms) => setTimeout(callback, ms),
        'clearTimeout': clearTimeoutFn = (timeoutID) => clearTimeout(timeoutID),
        onChange = null
    }) {
        this.library = library;
        this.ollama = ollama;
        this.skill = new Skill(styles, originals ?? library.originals);
        this.storage = storage;
        this.now = now;
        this.setTimeout = setTimeoutFn;
        this.clearTimeout = clearTimeoutFn;
        this.onChange = onChange;
        this.kind = 'song';
        this.selected = null;
        this.mode = 'write';
        this.model = storage.getItem(storageModel);
        this.notice = null;
        this.tasks = [];
        this.songs = [];
        this.prompts = [];
        this.written = null;
        this.repairs = loadCounts(storage, storageRepairs, (key) => key === 'replies' || Object.hasOwn(repairs, key), {'replies': 0});
        this.timings = loadCounts(storage, storageTimings, (key) => Object.hasOwn(guesses, key), {});
        this.stored = loadRun(storage);
        this.run = null;
        this.controller = null;
        this.watchTimer = null;
        this.finished = Promise.resolve();
    }

    // The target - there's none if it isn't one of the user's songs (or albums) any more
    get target() {
        if (this.selected !== null && !isTarget(this.library, this.selected)) {
            this.selected = null;
        }
        return this.selected;
    }

    set target(target) {
        this.selected = target;
    }

    // What a user interface renders has changed
    changed() {
        if (this.onChange !== null) {
            this.onChange();
        }
    }

    /**
     * Set the model that writes - it's stored, so that it's the model when the application runs again
     *
     * @param {string} modelID - The model's ID
     */
    setModel(modelID) {
        this.model = modelID;
        this.storage.setItem(storageModel, modelID);
        this.changed();
    }

    /**
     * Wait for the writing that's in progress
     *
     * @returns {Promise} The promise that's resolved when the writing ends - at once, if no model is writing
     */
    wait() {
        return this.finished;
    }


    //
    // The steps' estimated times
    //


    /**
     * Get the estimated time of a model's step, in milliseconds - the time it really took the model, if it's done the
     * step before, or the initial guess
     *
     * @param {string} modelID - The model's ID
     * @param {string} skillName - The step's skill - "song", "album", or "artwork"
     * @param {string} stepName - The step's name
     * @returns {number}
     */
    stepEstimate(modelID, skillName, stepName) {
        const key = `${skillName}.${stepName}`;
        const modelTimings = Object.hasOwn(this.timings, modelID) ? this.timings[modelID] : {};
        if (Object.hasOwn(modelTimings, key)) {
            return modelTimings[key];
        }

        // The initial guess - is the model one of Ollama's cloud models?
        const isCloud = (this.ollama.models ?? []).some((model) => model.id === modelID && model.cloud);
        return guesses[key] * (isCloud ? 1 : guessLocal);
    }

    /**
     * Get the estimated time of a model's song, in milliseconds
     *
     * @param {string} modelID - The model's ID
     * @returns {number}
     */
    songEstimate(modelID) {
        return songSkill.reduce((songMs, step) => songMs + this.stepEstimate(modelID, 'song', step.name), 0);
    }

    /**
     * Get the factor that scales the estimated times of a writing's steps - how long the steps that are done really
     * took, compared to their estimates
     *
     * @param {module:lib/create~CreateTask[]} tasks - The writing's tasks
     * @param {string} modelID - The model's ID
     * @returns {number}
     */
    factor(tasks, modelID) {
        let actualMs = 0;
        let estimateMs = 0;
        for (const task of tasks) {
            if (task.status === 'done') {
                actualMs += task.ms;
                estimateMs += this.stepEstimate(modelID, task.skill, task.step);
            }
        }
        if (actualMs <= 0) {
            return 1;
        }
        return Math.max(1 / factorMax, Math.min(factorMax, actualMs / estimateMs));
    }

    /**
     * Get the estimated time that's left of a writing, in milliseconds
     *
     * @param {module:lib/create~CreateTask[]} tasks - The writing's tasks
     * @param {string} modelID - The model's ID
     * @param {?number} songCount - The number of songs of an album that isn't planned yet - null otherwise
     * @param {number} activeMs - How long the active step has taken, in milliseconds
     * @returns {number}
     */
    remaining(tasks, modelID, songCount, activeMs) {
        const factor = this.factor(tasks, modelID);
        let remainingMs = songCount !== null ? songCount * this.songEstimate(modelID) * factor : 0;
        for (const task of tasks) {
            const taskMs = this.stepEstimate(modelID, task.skill, task.step) * factor;
            if (task.status === 'pending') {
                remainingMs += taskMs;
            } else if (task.status === 'active') {
                remainingMs += Math.max(0, taskMs - activeMs);
            }
        }
        return remainingMs;
    }

    /**
     * Get the estimate of a writing, before it starts - its tasks, and its estimated time. An album's songs' tasks
     * aren't its tasks until it's planned - its time is the time of as many songs as it has (or of a guess of its
     * number of songs, if it's new).
     *
     * @param {Object} [writing = {}] - The writing - what's selected (see
     *     [select]{@link module:lib/create.Creator#select}), if it has no members
     * @param {string} [writing.kind] - What's written, if there's no target - "song" or "album"
     * @param {?module:lib/create~CreateTarget} [writing.target] - The user's song or album that's changed
     * @param {string} [writing.mode] - What's done with the target
     * @param {?string} [writing.model] - The ID of the model that writes
     * @returns {{tasks: module:lib/create~CreateTask[], ms: number}}
     */
    estimate({kind = this.kind, target = this.target, mode = this.mode, model = this.model} = {}) {
        const isArtwork = target !== null && mode === 'artwork';
        const runKind = target !== null ? target.kind : kind;
        if (target !== null && mode === 'continue') {
            // An album's songs that are yet to be written, and its review
            const tasks = continueTasks(target.value);
            return {tasks, 'ms': this.remaining(tasks, model, null, 0)};
        }
        const songCount = runKind === 'album' && !isArtwork ? (target !== null ? target.value.songs.length : guessSongs) : null;
        const tasks = tasksNew(isArtwork ? 'artwork' : runKind, drawsArtwork(target, mode));
        return {tasks, 'ms': this.remaining(tasks, model, songCount, 0)};
    }

    /**
     * Get the status of the writing that's in progress - what the model is writing, the time that's left, and the
     * writing's progress
     *
     * @returns {?module:lib/create~CreateStatus} The status - null if no model is writing
     */
    status() {
        const {run} = this;
        if (run === null) {
            return null;
        }

        // The number of songs of an album that isn't planned yet - its concept's, the album's as it is, or a guess
        const albumContext = run.album;
        let songCount = null;
        if (albumContext !== null && (albumContext.plan ?? null) === null) {
            const concept = albumContext.concept ?? null;
            const {current} = albumContext;
            songCount = concept !== null ? concept.songs : (current !== null ? current.songs.length : guessSongs);
        }

        // The time that's left
        const nowMs = this.now();
        const elapsedMs = nowMs - run.started;
        const remainingMs = this.remaining(this.tasks, this.model, songCount, nowMs - run.start);
        return {
            'text': `${this.model} is writing ${run.label}`,
            remainingMs,
            'left': `${formatMinutes(remainingMs)} left`,
            'progress': elapsedMs / Math.max(1, elapsedMs + remainingMs)
        };
    }

    /**
     * Get the status text of a song or an album that a model is writing (or changing)
     *
     * @param {string} kind - "song" or "album"
     * @param {Object} value - The song model or the album model
     * @returns {?string} The status text (e.g. "Writing - 1 of 3 songs") - null if it isn't being written
     */
    targetStatus(kind, value) {
        const {run, target} = this;
        if (run === null || target === null || target.kind !== kind || target.value !== value) {
            return null;
        }

        // An album's songs that are written
        const {slots} = run;
        if (kind === 'song' || !slots.length) {
            return 'Writing';
        }
        const written = slots.filter((context) => context.listed ?? false).length;
        return `Writing - ${written} of ${slots.length}${slots.length === 1 ? ' song' : ' songs'}`;
    }


    //
    // The model's writing
    //


    /**
     * Select what's written - a new song or a new album, or the user's song or album (the target) that's changed,
     * written again, or whose artwork is drawn again. The engine's "kind", "target", and "mode" are the selection's. If
     * the selection isn't what it was, there's no notice, and the steps of the last writing aren't the engine's any
     * more.
     *
     * @param {Object} [selection = {}] - The selection
     * @param {string} [selection.kind = 'song'] - What's written, if there's no target - "song" or "album"
     * @param {?module:lib/create~CreateTarget} [selection.target = null] - The user's song or album that's changed
     * @param {string} [selection.mode = 'write'] - What's done with the target - "write" (it's changed), "regenerate"
     *     (it's written again, from its prompt, in its place), "duplicate" (it's written again, from its prompt, as its
     *     copy), or "artwork" (its artwork is drawn again). What was written without a prompt can't be written again -
     *     it's changed.
     * @returns {boolean} If true, the selection is the engine's. It isn't while a model is writing (what's written is
     *     the writing's), or if the target isn't one of the user's songs or albums (the built-in album and its songs
     *     can't be changed).
     */
    select({kind = 'song', target = null, mode = 'write'} = {}) {
        if (this.run !== null || (target !== null && !isTarget(this.library, target))) {
            return false;
        }

        // What was written without a prompt can't be written again from it
        const isAgain = mode === 'regenerate' || mode === 'duplicate';
        const hasPrompt = target !== null && (target.value.prompt ?? null) !== null;
        const selectKind = target !== null ? target.kind : kind;

        // An album's writing is continued only if the album has songs that are yet to be written
        const isUnwritten = target !== null && target.kind === 'album' && 'unwritten' in target.value;
        const isMode = target !== null && createModes.includes(mode) && (!isAgain || hasPrompt) && (mode !== 'continue' || isUnwritten);
        const selectMode = isMode ? mode : 'write';
        const selected = this.target;
        const isSelected = this.kind === selectKind && this.mode === selectMode &&
            (selected !== null ? selected.value : null) === (target !== null ? target.value : null);
        if (!isSelected) {
            // The steps of the last writing aren't the selection's
            Object.assign(this, {
                'kind': selectKind,
                'target': target !== null ? {'kind': target.kind, 'value': target.value} : null,
                'mode': selectMode,
                'notice': null,
                'tasks': [],
                'songs': [],
                'prompts': [],
                'written': null
            });
            this.changed();
        }
        return true;
    }

    /**
     * Start writing - a model writes a new song or a new album from its description, changes one of the user's songs or
     * albums (the target) by the description of the change, writes the target again from its prompt (in its place, or
     * as its copy), or draws the target's artwork again. What's written is selected (see
     * [select]{@link module:lib/create.Creator#select}). If the writing doesn't start, the notice says why.
     *
     * @param {Object} [writing = {}] - The writing
     * @param {string} [writing.kind = 'song'] - What's written, if there's no target - "song" or "album"
     * @param {?module:lib/create~CreateTarget} [writing.target = null] - The user's song or album that's changed
     * @param {string} [writing.mode = 'write'] - What's done with the target - "write", "regenerate", "duplicate", or
     *     "artwork"
     * @param {?string} [writing.model] - The ID of the model that writes - the engine's model, if there's none
     * @param {string} [writing.prompt = ''] - The description - of the song or the album, of the change, or of the
     *     artwork (which may be empty). A song or an album that's written again has none.
     * @returns {boolean} If true, the writing started. It doesn't start while a model is writing, if the target isn't
     *     one of the user's songs or albums, if it has no description, or if a duplicated song's album is full.
     */
    start({kind = 'song', target = null, mode = 'write', model = this.model, prompt = ''} = {}) {
        if (!this.select({kind, target, mode})) {
            return false;
        }
        this.model = model;
        const isDuplicate = this.mode === 'duplicate';
        const regenerate = isDuplicate || this.mode === 'regenerate';
        const isArtwork = this.mode === 'artwork';
        const isContinue = this.mode === 'continue';
        let description = prompt.trim();
        if (isContinue) {
            // The album's songs that are yet to be written are written from the album's plan
            description = target.value.prompt ?? target.value.title;
        } else if (regenerate) {
            // The song or the album is written again from its prompt - a song's album has room for its copy
            description = target.value.prompt;
            if (isDuplicate && target.kind === 'song' && this.library.songEntry(target.value).album.songs.length >= albumSongsMax) {
                this.notice = ["The song's album is full - delete one of its songs first."];
                this.changed();
                return false;
            }
        } else if (!isArtwork && description === '') {
            this.notice = [`Describe the ${target !== null ? 'change' : this.kind} first.`];
            this.changed();
            return false;
        }
        this.storage.setItem(storageModel, model);

        // The artwork is drawn again - its description, if there is one, isn't kept
        const runKind = isArtwork ? 'artwork' : this.kind;
        const nowMs = this.now();
        const run = {
            'kind': runKind, 'task': -1, 'slots': [], 'album': null, 'failures': [], 'started': nowMs, ...runReply(runKind, nowMs)
        };
        this.tasks = isContinue ? continueTasks(target.value) : tasksNew(runKind, drawsArtwork(this.target, this.mode));
        this.run = run;
        this.written = {'kind': runKind, 'change': target !== null && !regenerate && !isArtwork && !isContinue, 'prompt': description};
        this.prompts = runKind === 'song' ? [description] : [];
        this.songs = [];
        if (runKind === 'artwork') {
            run.description = description;
        } else if (runKind === 'song') {
            // A song's steps - a song that's written again isn't the song that's changed
            const song = target !== null && !regenerate ? target.value : null;
            this.songs = [song !== null ? song.title : null];
            run.slots.push({description, model, 'album': null, 'current': song});
        } else if (isContinue) {
            // An album whose writing was interrupted is planned already: the songs that it has are its plan's first songs,
            // and the songs that it has yet to have are the plan's other songs, which are written. Its review follows.
            const album = target.value;
            const {unwritten} = album;
            const planSongs = [
                ...album.songs.map((song) => ({'new': {'title': song.title, 'description': song.description ?? song.title}})),
                ...unwritten.songs.map((song) => ({'new': {...song}}))
            ];
            const albumContext = {
                description,
                'current': null,
                'added': false,
                'title': album.title,
                'concept': {'title': album.title, 'concept': unwritten.concept, 'songs': planSongs.length},
                'plan': {'title': album.title, 'notes': album.notes, 'songs': planSongs},
                ...('artwork' in album ? {'artwork': album.artwork} : {})
            };
            run.album = albumContext;
            for (const [ixPlanSong, planSong] of planSongs.entries()) {
                const song = ixPlanSong < album.songs.length ? album.songs[ixPlanSong] : null;
                run.slots.push({
                    'description': planSong.new.description,
                    model,
                    'album': albumText(albumContext, ixPlanSong),
                    'current': null,
                    'planSong': ixPlanSong,
                    'title': planSong.new.title,
                    ...(song !== null ? {song, 'listed': true} : {})
                });
                this.songs.push(planSong.new.title);
                this.prompts.push(planSong.new.description);
            }
        } else {
            // An album's steps - its songs' steps follow the album's construction. The album that's changed is the album
            // as it is now - an album that's written again isn't the album that's changed.
            const album = target !== null && !regenerate ? target.value : null;
            const isAdded = target === null || isDuplicate;
            run.album = {description, 'current': album !== null ? {...album, 'songs': [...album.songs]} : null, 'added': isAdded};

            // A new album (or an album's copy) is one of the albums from the start - it has its title and notes as soon as
            // it has them, and its songs as soon as they're written
            if (isAdded) {
                this.albumUpdate('', []);
            }
        }
        this.finished = this.runTasks(run);
        return true;
    }

    // Do a writing's tasks - the song or the album is done when there are no more
    async runTasks(run) {
        while (this.run === run && this.next()) {
            await this.ask();
        }
    }

    // Start the next task - returns false if there are no more, and the song or the album is done. A task that isn't
    // needed is skipped.
    next() {
        const {run, tasks, skill} = this;
        const {slots} = run;
        const albumContext = run.album;
        let ixTask = run.task + 1;
        for (; ixTask < tasks.length; ixTask++) {
            const task = tasks[ixTask];
            const stepName = task.step;
            if (task.skill === 'artwork') {
                // The artwork of what was written, if it was - an album's is the album's
                const written = this.artworkOf();
                if (written !== null) {
                    const about = run.kind === 'song' ? slots[0].concept.concept : (written.notes ?? null);
                    this.taskStart(
                        ixTask,
                        artworkStep.label,
                        skill.artworkInstructions(),
                        artworkRequest(written, about, run.description ?? null),
                        skill.artworkFormat(),
                        replyTokens
                    );
                    return true;
                }
            } else if (task.skill === 'song') {
                // A song's step - a song that failed has no more steps, and a song is revised only if its review has changes
                const ixSlot = task.slot;
                const context = slots[ixSlot];
                const review = context.review ?? null;
                if (!(context.failed ?? false) && (stepName !== 'revision' || (review !== null && review.changes.length > 0))) {
                    this.taskStart(
                        ixTask,
                        `${albumContext !== null ? `song ${ixSlot + 1} of ${slots.length} - ` : ''}${skillStep(songSkill, stepName).label}`,
                        skill.songInstructions(stepName, context),
                        skill.songRequest(stepName, context),
                        skill.songFormat(stepName, context),
                        songTokens(stepName, context)
                    );
                    return true;
                }
            } else {
                // An album's step - an album is reviewed only if it has songs
                if (stepName === 'review') {
                    albumContext.songs = this.albumSongs();
                }
                if (stepName !== 'review' || albumContext.songs.length) {
                    this.taskStart(
                        ixTask,
                        skillStep(albumSkill, stepName).label,
                        skill.albumInstructions(stepName),
                        albumRequest(stepName, albumContext),
                        skill.albumFormat(stepName, albumContext),
                        replyTokens
                    );
                    return true;
                }
            }
            task.status = 'skipped';
        }

        // Done
        run.task = ixTask;
        if (albumContext !== null) {
            this.albumDone();
        } else if (run.kind === 'artwork') {
            this.end(run.failures.length ? run.failures : [`${this.model} drew the artwork.`]);
        } else {
            this.songDone();
        }
        return false;
    }

    // Get the song or the album whose artwork is drawn - null if it wasn't written, or if it's been deleted. The
    // artwork of an album that's written is drawn once the album is planned, before its songs are written - it's the
    // album of the plan's title and notes.
    artworkOf() {
        const {run} = this;
        if (run.kind === 'song') {
            const song = run.slots[0].song ?? null;
            return song !== null && this.library.songEntry(song) !== null ? song : null;
        } else if (run.kind === 'album') {
            const albumContext = run.album;
            const {plan, current} = albumContext;
            const prompt = (current !== null ? current.prompt : albumContext.description) ?? null;
            return {'title': albumContext.title ?? plan.title, 'notes': plan.notes, 'songs': [], ...(prompt !== null ? {prompt} : {})};
        }
        const {target} = this;
        return target !== null ? target.value : null;
    }

    // Start a task - "label" is what the task writes, "format" is its reply's JSON Schema text, and "tokens" is the most
    // tokens of its reply
    taskStart(ixTask, label, instructions, request, format, tokens) {
        const {run} = this;
        const nowMs = this.now();
        run.task = ixTask;
        this.tasks[ixTask].status = 'active';
        Object.assign(run, {label, instructions, request, format, tokens, 'attempt': 1, 'text': '', 'start': nowMs, 'time': nowMs});
        this.runStore();
    }

    // Ask the model to do the task that's started. The reply is validated, and the model is asked to correct a reply
    // that isn't valid.
    async ask() {
        const {run} = this;
        let {request} = run;
        for (;;) {
            // Send the model the task's request (or the request to correct its reply)
            const chat = await this.send(request);
            if (this.run !== run) {
                // The model was stopped
                return;
            }
            this.watchStop();

            // Did the model fail?
            if (chat.error !== null) {
                this.reply([chat.error], []);
                this.taskEnd('failed');
                this.end([`${this.model} did not write ${run.label}: ${chat.error}`]);
                return;
            }

            // Is the model's reply valid? The reply is parsed before it's validated.
            let parsed = replyParse(run.text);
            const task = this.tasks[run.task];
            const isNotes = task.step === 'writing' || task.step === 'revision';
            let errors = parsed.reply !== null ? this.validate(parsed.reply) : [replyError(parsed.text, isNotes ? notesHint : null)];
            if (isNotes && errors.length) {
                // A song's notes that aren't valid are repaired - a model that isn't held to their schema loses count of
                // their brackets
                const repaired = notesRepair(run.text, run.slots[task.slot]);
                if (repaired !== null) {
                    // The errors of notes that aren't valid, repaired, are what the model is to correct - not its brackets
                    errors = this.validate(repaired.reply);
                    parsed = errors.length ? parsed : {...parsed, ...repaired};
                }
            }
            if (chat.doneReason === 'length') {
                errors = [
                    `The reply was cut off at ${run.tokens} tokens - it is too long. Write only the JSON object, with no more ` +
                        'whitespace than is needed.'
                ];
            } else if (run.stalled && errors.length) {
                errors = ['The reply stopped before it was complete. Write the whole JSON object - only what its format allows.'];
            }
            this.reply(errors, parsed.repairs);
            if (!errors.length) {
                this.taskDone(parsed.reply, null);
                return;
            }

            // The last attempt?
            if (run.attempt >= createAttempts) {
                this.taskDone(null, errors);
                return;
            }

            // Ask the model to correct its reply
            run.attempt += 1;
            request = `${run.request}\n\nYou replied:\n\n${parsed.text.slice(0, correctMax)}\n\nYour reply has these errors:\n\n` +
                `- ${errors.join('\n- ')}\n\nReply with the complete, corrected JSON object.`;
        }
    }

    // Send the model a request - the model's reply is watched over as it's written
    send(request) {
        const {run} = this;
        Object.assign(run, {'text': '', 'progress': this.now(), 'stalled': false});
        this.controller = new AbortController();
        const chat = this.ollama.chat({
            'model': this.model,
            'messages': [{'role': 'system', 'content': run.instructions}, {'role': 'user', 'content': request}],
            'format': run.format,
            'options': {'num_ctx': contextTokens, 'num_predict': run.tokens},
            'signal': this.controller.signal,
            'onText': (text) => {
                // The reply's text so far - it's rendered now and then
                const nowMs = this.now();
                Object.assign(run, {text, 'progress': nowMs});
                if (nowMs - run.time >= progressMs) {
                    run.time = nowMs;
                    this.changed();
                }
            }
        });
        this.watchTimer = this.setTimeout(() => this.watch(), watchMs);
        this.notice = null;
        this.changed();
        return chat;
    }

    // Watch over the model's reply - a reply that has stopped growing has stalled: its request is stopped, and the model
    // is asked to write it again, as it is for a reply that isn't valid. A reply that hasn't started isn't watched (a
    // model can take long to load, and to read its request).
    watch() {
        const {run} = this;
        if (run.text === '' || this.now() - run.progress < createStallMs) {
            this.watchTimer = this.setTimeout(() => this.watch(), watchMs);
            return;
        }
        this.watchTimer = null;
        run.stalled = true;
        this.controller.abort();
    }

    // Stop watching over the model's reply
    watchStop() {
        if (this.watchTimer !== null) {
            this.clearTimeout(this.watchTimer);
            this.watchTimer = null;
        }
    }

    // Validate the reply of the task that's being done - returns the array of the reply's error messages
    validate(reply) {
        const {run} = this;
        const task = this.tasks[run.task];
        if (task.skill === 'artwork') {
            return validateArtwork(reply);
        } else if (task.skill === 'song') {
            return this.skill.songValidate(task.step, run.slots[task.slot], reply);
        }
        return this.skill.albumValidate(task.step, run.album, reply);
    }

    // Add the reply that the model wrote (or was writing) to the replies of the task that's being done - "replyRepairs"
    // are the names of the repairs that were made to it
    reply(errors, replyRepairs) {
        const {run} = this;
        this.tasks[run.task].replies.push({'text': run.text, errors, ...(replyRepairs.length ? {'repairs': replyRepairs} : {})});
    }

    // End the task that's being done - its status is "done", "failed", or "stopped"
    taskEnd(status) {
        const {run} = this;
        Object.assign(this.tasks[run.task], {status, 'ms': this.now() - run.start});
    }

    // The task that's being done is done - "reply" is the task's valid reply, or it's null and "errors" are its last
    // reply's error messages. The reply is the context of the tasks that follow.
    taskDone(reply, errors) {
        const {run, tasks, songs} = this;
        const task = tasks[run.task];
        const stepName = task.step;
        const notWritten = `${this.model} did not write ${run.label} without errors in ${createAttempts} attempts. Its last error: ` +
            `${errors !== null ? errors[0] : ''}`;
        this.taskEnd(reply !== null ? 'done' : 'failed');
        const albumContext = run.album;
        if (task.skill === 'artwork') {
            // The artwork is the artwork of what was written - it replaces the artwork that it had. An album that's written
            // has its artwork from now on - except an album that's written again in its place, which is the album as it
            // was until one of its songs is written.
            const written = albumContext === null ? this.artworkOf() : null;
            if (reply !== null && albumContext !== null) {
                albumContext.artwork = reply;
                if (albumContext.added || albumContext.current !== null) {
                    this.albumUpdate(albumContext.plan.notes, this.albumSongs());
                }
            } else if (reply !== null && written !== null) {
                written.artwork = reply;
                this.library.changed();
            } else if (reply === null) {
                run.failures.push(notWritten);
            }
        } else if (task.skill === 'song') {
            const context = run.slots[task.slot];
            if (reply !== null && (stepName === 'writing' || stepName === 'revision')) {
                // The song is written (or revised) - it's listed as soon as it's written, so that it can be played, and its
                // revision takes its place
                const before = context.song ?? null;
                context.song = songNew(context, reply);
                this.songListed(context, before);
            } else if (reply !== null) {
                context[stepName] = reply;
            } else if (stepName !== 'review' && stepName !== 'revision') {
                // The song isn't written - a song whose review (or revision) isn't written is the song as it was written
                context.failed = true;
                run.failures.push(notWritten);
            }
            if (reply !== null && stepName === 'concept') {
                songs[task.slot] = reply.title;
            }
        } else {
            if (reply !== null && stepName === 'construction') {
                // The album's songs - the steps of each of the plan's songs that's written (or changed) follow the album's
                // construction (and its artwork), and precede its review
                albumContext.plan = reply;
                const {current} = albumContext;
                const tasksAfter = [];
                while (tasks.at(-1).step === 'review') {
                    tasksAfter.push(tasks.pop());
                }
                for (const [ixPlanSong, planSong] of reply.songs.entries()) {
                    // A song that's kept isn't written - a changed song and a new song are
                    const planWritten = planSong.change ?? planSong.new ?? null;
                    if (planWritten !== null) {
                        // The song's title is its plan's - a changed song that has no new title keeps its title
                        const currentSong = 'song' in planWritten ? current.songs[planWritten.song - 1] : null;
                        const songTitle = planWritten.title ?? currentSong.title;
                        run.slots.push({
                            'description': planWritten.description,
                            'model': this.model,
                            'album': albumText(albumContext, ixPlanSong),
                            'current': currentSong,
                            'planSong': ixPlanSong,
                            'title': songTitle
                        });
                        songs.push(songTitle);
                        this.prompts.push(planWritten.description);
                        tasks.push(...songTasks(run.slots.length - 1));
                    }
                }
                tasks.push(...tasksAfter.reverse());
            } else if (reply !== null) {
                albumContext[stepName] = reply;
            } else if (stepName !== 'review') {
                // The album isn't written - an album whose review isn't written is the album as it was planned
                this.end([notWritten]);
                return;
            }

            // A new album has its concept's title as soon as it has a concept, and an album has its plan's title and notes
            // as soon as it's planned - except an album that's written again in its place, which is the album as it was
            // until one of its songs is written
            if (reply !== null && stepName === 'concept' && albumContext.added) {
                this.albumUpdate(reply.concept, []);
            } else if (reply !== null && stepName === 'construction' && (albumContext.added || albumContext.current !== null)) {
                this.albumUpdate(reply.notes, this.albumSongs());
            }
        }
    }

    // Replace one of the user's songs - it's the target, if the song is
    replaceSong(song, songNew_) {
        const {target} = this;
        if (target !== null && target.value === song) {
            this.target = {'kind': 'song', 'value': songNew_};
        }
        this.library.replaceSong(song, songNew_);
    }

    // List a song that's written (or revised) - an album's song is one of its album's songs as soon as it's written, so
    // it can be played while it's reviewed, and while the album's other songs are written. A song that isn't an album's
    // is added (or it changes the song that's the target - or, if the target is duplicated, it's the target's copy). A
    // revised song takes the place of the song as it was written ("before").
    songListed(context, before) {
        const {song} = context;
        const albumContext = this.run.album;
        context.listed = true;
        if (before !== null && this.library.songEntry(before) !== null) {
            // The copy of the song that's the target keeps its title
            if (this.mode === 'duplicate') {
                song.title = before.title;
            }
            this.replaceSong(before, song);
            return;
        }
        if (albumContext !== null) {
            this.albumUpdate(albumContext.plan.notes, this.albumSongs());
            return;
        }
        const {target} = this;
        if (target !== null && this.mode === 'duplicate') {
            this.library.copySong(target.value, song);
        } else if (target !== null) {
            this.replaceSong(target.value, song);
        } else {
            this.target = {'kind': 'song', 'value': song};
            this.mode = 'write';
            this.library.addSong(song);
        }
    }

    // The song is done - it's listed, if it was written
    songDone() {
        const {run} = this;
        const song = run.slots[0].song ?? null;
        if (song === null) {
            this.end(run.failures);
            return;
        }
        const wrote = `${this.model} wrote ${song.title}` +
            `${this.mode === 'duplicate' ? ' - it follows the song in its album.' : ' - play it, or describe a change.'}`;
        this.end([wrote, ...run.failures]);
    }

    // Get the songs of the album that's written (or changed), in its plan's order - a song that's kept (or that isn't
    // done) is the album's song as it was
    albumSongs() {
        const {run} = this;
        const albumContext = run.album;
        const {current} = albumContext;
        const songs = [];
        for (const [ixPlanSong, planSong] of albumContext.plan.songs.entries()) {
            const context = run.slots.findLast((slot) => slot.planSong === ixPlanSong && (slot.listed ?? false)) ?? null;
            const songNumber = planSong.keep ?? planSong.change?.song ?? null;
            const song = context !== null ? context.song : (songNumber !== null ? current.songs[songNumber - 1] : null);
            if (song !== null) {
                songs.push(song);
            }
        }
        return songs;
    }

    // Update the album that's written (or changed) - it's added, it's added as the copy of the album that's the target,
    // or it changes the album that's the target. It's the target from then on. A new album is added when its writing
    // starts - it has its title, its notes, and its songs as soon as they're written.
    albumUpdate(notes, songs) {
        const albumContext = this.run.album;
        const {current} = albumContext;
        const plan = albumContext.plan ?? null;
        const concept = albumContext.concept ?? null;

        // The title is the plan's - or, before the album is planned, its concept's
        const title = albumContext.title ?? (plan !== null ? plan.title : (concept !== null ? concept.title : albumTitle));

        // The album's prompt is the description it was first written from - a changed album's is the album's as it was,
        // and it keeps its artwork, unless its artwork is drawn
        const artwork = albumContext.artwork ?? (current !== null ? current.artwork : null) ?? null;
        const prompt = (current !== null ? current.prompt : albumContext.description) ?? null;

        // The songs that the album has yet to have - its plan's new songs that aren't written - are the album's, so that
        // its writing can be continued if it's interrupted, or if a song of it isn't written
        const {slots} = this.run;
        const unwritten = (plan !== null ? plan.songs : []).flatMap((planSong, ixPlanSong) => {
            const isListed = slots.some((slot) => slot.planSong === ixPlanSong && (slot.listed ?? false));
            return 'new' in planSong && !isListed ? [{'title': planSong.new.title, 'description': planSong.new.description}] : [];
        });
        const album = {
            title,
            'notes': notes.slice(0, promptMax),
            songs,
            'model': this.model,
            ...(artwork !== null ? {artwork} : {}),
            ...(prompt !== null ? {'prompt': prompt.slice(0, promptMax)} : {}),
            ...(unwritten.length ? {'unwritten': {'concept': concept.concept, 'songs': unwritten}} : {})
        };
        const {target, mode} = this;
        this.target = {'kind': 'album', 'value': album};
        if (target !== null && mode === 'duplicate') {
            // The album's copy - it's the target from now on, and it keeps its title
            this.mode = 'write';
            this.library.copyAlbum(target.value, album);
            albumContext.title = album.title;
        } else if (target !== null) {
            this.library.replaceAlbum(target.value, album);
        } else {
            this.mode = 'write';
            this.library.addAlbum(album);
        }
    }

    // The album is done - its review is its songs' order and its notes. It isn't written if none of its songs are.
    albumDone() {
        const {run} = this;
        const albumContext = run.album;
        const {review = null, plan} = albumContext;
        const songs = review !== null ? review.order.map((songNumber) => albumContext.songs[songNumber - 1]) : albumContext.songs;
        if (!songs.length) {
            this.end([`${this.model} did not write the album's songs.`, ...run.failures]);
            return;
        }
        this.albumUpdate(review !== null ? review.notes : plan.notes, songs);
        const wrote = `${this.model} wrote the album ${albumContext.title ?? plan.title} (${songs.length}` +
            `${songs.length === 1 ? ' song' : ' songs'}) - play it, or describe a change.`;
        this.end([wrote, ...run.failures]);
    }

    // End the model's writing - the tasks that weren't done are skipped, and the model's timings are the average of
    // what they were and the times its done tasks took. The repairs that were made to the model's replies are counted.
    // A new album that wasn't written (and wasn't stopped) is kept.
    end(notice) {
        const {run, timings, model} = this;
        const modelTimings = Object.hasOwn(timings, model) ? timings[model] : {};
        const modelRepairs = Object.hasOwn(this.repairs, model) ? this.repairs[model] : {'replies': 0};
        let isTimed = false;
        for (const task of this.tasks) {
            for (const reply of task.replies) {
                modelRepairs.replies += 1;
                for (const repair of reply.repairs ?? []) {
                    modelRepairs[repair] = (modelRepairs[repair] ?? 0) + 1;
                }
            }
            if (task.status === 'pending') {
                task.status = 'skipped';
            } else if (task.status === 'done' && task.ms > 0) {
                const key = `${task.skill}.${task.step}`;
                modelTimings[key] = Math.round(((modelTimings[key] ?? task.ms) + task.ms) / 2);
                isTimed = true;
            }
        }
        if (isTimed) {
            timings[model] = modelTimings;
            this.storage.setItem(storageTimings, JSON.stringify(timings));
        }
        if (modelRepairs.replies) {
            this.repairs[model] = modelRepairs;
            this.storage.setItem(storageRepairs, JSON.stringify(this.repairs));
        }

        // An album that has songs that are yet to be written - its writing was stopped, it failed, or a song of it wasn't
        // written - is kept, and its writing can be continued. A new album that wasn't planned is kept (it's one of the
        // albums from the start), with its prompt, so that it can be written again - unless it was stopped.
        let noticeEnd = notice;
        const albumContext = run.album;
        const target = albumContext !== null ? this.target : null;
        if (target !== null && 'unwritten' in target.value) {
            const count = target.value.unwritten.songs.length;
            this.mode = 'continue';
            noticeEnd = [
                ...notice,
                `The album has ${count === 1 ? "a song that isn't written - continue it to write it." : `${count} songs that ` +
                    "aren't written - continue it to write them."}`
            ];
        } else if (target !== null && albumContext.added && !target.value.songs.length) {
            if (run.stopped ?? false) {
                this.library.deleteAlbum(target.value);
            } else {
                this.mode = 'regenerate';
                noticeEnd = [...notice, 'The album is kept, with its prompt - regenerate it to try again.'];
            }
        } else if (this.mode === 'continue') {
            // The album has nothing yet to have
            this.mode = 'write';
        }
        this.watchStop();
        this.run = null;
        this.controller = null;
        this.storage.removeItem(storageRun);
        this.notice = noticeEnd;
        this.changed();
    }

    /**
     * Stop the model's writing - the songs that are done are kept, and an album that's planned is kept, so that its
     * writing can be continued. A new album that isn't planned isn't kept.
     */
    stop() {
        const {run} = this;
        if (run !== null) {
            this.controller.abort();
            this.reply(['The model was stopped'], []);
            this.taskEnd('stopped');
            run.stopped = true;
            this.end(['Stopped writing.']);
        }
    }


    //
    // The stored writing
    //


    // Store the writing that's in progress, as its task starts, so that it's resumed if the page is loaded again - the
    // task that's being done is done again, and the tasks that were done aren't. What's stored is small: the songs that
    // are written are the library's (each is stored as its index), and the replies' texts aren't stored. An album
    // that's changed isn't stored - its writing needs the album as it was.
    runStore() {
        const {run, library} = this;
        const albumContext = run.album;
        if (albumContext !== null && albumContext.current !== null) {
            return;
        }
        const songIndex = (song) => {
            const ixSong = library.songs.findIndex((entry) => entry.song === song);
            return ixSong !== -1 ? ixSong : null;
        };
        const slots = run.slots.map((context) => {
            const {song = null, ...slot} = context;
            return song !== null ? {...slot, 'songIndex': songIndex(song)} : slot;
        });
        let album = null;
        if (albumContext !== null) {
            album = {...albumContext};
            delete album.songs;
        }

        // The target is stored as its index
        const {target} = this;
        let storedTarget = null;
        if (target !== null) {
            const ixTarget = target.kind === 'song' ? songIndex(target.value) : library.albumIndex(target.value);
            storedTarget = {'kind': target.kind, 'index': ixTarget};
        }
        this.storage.setItem(storageRun, JSON.stringify({
            'version': createRunVersion,
            'kind': this.kind,
            'target': storedTarget,
            'mode': this.mode,
            'model': this.model,
            'songs': this.songs,
            'prompts': this.prompts,
            'written': this.written,
            'tasks': this.tasks.map((task) => ({...task, 'replies': task.replies.map((reply) => ({...reply, 'text': ''}))})),
            'run': {
                'kind': run.kind,
                'task': run.task,
                slots,
                album,
                'failures': run.failures,
                'started': run.started,
                ...('description' in run ? {'description': run.description} : {})
            }
        }));
    }

    /**
     * Resume the writing that was in progress when the application last ran, if there was one - call it when Ollama is
     * found to be running. The task that was being done is done again.
     *
     * @returns {boolean} If true, a writing is resumed
     */
    resume() {
        const {stored, library} = this;
        this.stored = null;
        if (stored === null || this.run !== null) {
            return false;
        }
        const {run, tasks} = stored;

        // The songs that were written are the library's - a song that isn't one of them any more wasn't written
        const librarySongs = library.songs;
        for (const slot of run.slots) {
            const ixSong = slot.songIndex ?? null;
            delete slot.songIndex;
            if (ixSong !== null && ixSong < librarySongs.length) {
                slot.song = librarySongs[ixSong].song;
            } else if (slot.listed ?? false) {
                delete slot.listed;
                slot.failed = true;
                run.failures.push("A song that was written is no longer one of the library's songs.");
            }
        }

        // The target - the song or the album that's written - is still one of the library's
        let target = null;
        const storedTarget = stored.target ?? null;
        if (storedTarget !== null && storedTarget.kind === 'song' && storedTarget.index < librarySongs.length) {
            target = {'kind': 'song', 'value': librarySongs[storedTarget.index].song};
        } else if (storedTarget !== null && storedTarget.kind === 'album' && storedTarget.index < library.albums.length) {
            target = {'kind': 'album', 'value': library.albums[storedTarget.index].album};
        }

        // The task that was being done is done again
        const ixTask = run.task;
        tasks[ixTask].status = 'pending';
        Object.assign(run, {'task': ixTask - 1, ...runReply(run.kind, this.now())});
        Object.assign(this, {
            'kind': stored.kind,
            target,
            'mode': stored.mode,
            'model': stored.model,
            'songs': stored.songs,
            'prompts': stored.prompts,
            'written': stored.written,
            tasks,
            run
        });
        this.finished = this.runTasks(run);
        return true;
    }
}


// Is a target one of the user's songs or albums - one that a model can change?
function isTarget(library, target) {
    if (target.kind === 'song') {
        const entry = library.songEntry(target.value);
        return entry !== null && !entry.builtin;
    }
    const ixAlbum = library.albumIndex(target.value);
    return ixAlbum !== -1 && !library.albums[ixAlbum].builtin;
}


// Load the models' counts (the models' timings, or the counts of the repairs of their replies) - what's stored that
// isn't a count is left out
function loadCounts(storage, storageKey, isKey, countsNew) {
    const counts = {};
    const stored = jsonParse(storage.getItem(storageKey));
    if (isObject(stored)) {
        for (const [modelID, modelStored] of Object.entries(stored)) {
            counts[modelID] = {...countsNew};
            for (const [key, count] of Object.entries(isObject(modelStored) ? modelStored : {})) {
                if (isKey(key) && typeof count === 'number' && count > 0) {
                    counts[modelID][key] = count;
                }
            }
        }
    }
    return counts;
}


// Load the writing that was in progress when the application last ran - null if there was none, or if another version
// stored it
function loadRun(storage) {
    const stored = jsonParse(storage.getItem(storageRun));
    const isStored = isObject(stored) && stored.version === createRunVersion && isObject(stored.run) && Array.isArray(stored.tasks);
    return isStored ? stored : null;
}


// Is a value an object (and not an array)?
function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}


// Parse stored JSON text - null if there's none, or if it isn't JSON
function jsonParse(text) {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}


// Create a task - a step of a skill
function taskNew(skillName, stepName, ixSlot) {
    return {'skill': skillName, 'step': stepName, 'slot': ixSlot, 'status': 'pending', 'replies': [], 'ms': null};
}


// Create the tasks of the song-writing skill's steps, for the song of a slot
function songTasks(ixSlot) {
    return songSkill.map((step) => taskNew('song', step.name, ixSlot));
}


/**
 * Create the tasks of a song's or an album's writing, or of an artwork's drawing. If the artwork is drawn, a song's
 * artwork is its last task, and an album's follows the album's construction - an album has its artwork before its songs
 * are written. An album's songs' tasks are added when it's planned - they precede its review.
 *
 * @param {string} kind - What's written - "song", "album", or "artwork"
 * @param {boolean} isArtwork - If true, the artwork of what's written is drawn
 * @returns {module:lib/create~CreateTask[]}
 */
// Create the tasks that continue an album's writing - the steps of its songs that are yet to be written, and its review
function continueTasks(album) {
    const songCount = album.songs.length;
    return [...album.unwritten.songs.flatMap((song, ixSong) => songTasks(songCount + ixSong)), taskNew('album', 'review', null)];
}


export function tasksNew(kind, isArtwork) {
    const artworkTasks = isArtwork ? [taskNew('artwork', 'artwork', null)] : [];
    if (kind === 'song') {
        return [...songTasks(0), ...artworkTasks];
    } else if (kind === 'album') {
        return albumSkill.flatMap((step) => [taskNew('album', step.name, null), ...(step.name === 'construction' ? artworkTasks : [])]);
    }
    return artworkTasks;
}


/**
 * Determine if the artwork of what's written is drawn - a new song's or album's is, and so is a song's (or an album's)
 * that's written again. A changed song or album keeps the artwork it has.
 *
 * @param {?module:lib/create~CreateTarget} target - The user's song or album that's changed, if any
 * @param {string} mode - What's done with the target
 * @returns {boolean}
 */
export function drawsArtwork(target, mode) {
    return target === null || mode !== 'write' || !('artwork' in target.value);
}


/**
 * Get the text of an estimated time (e.g. "about 3 min")
 *
 * @param {number} ms - The time, in milliseconds
 * @returns {string}
 */
export function formatMinutes(ms) {
    const minutes = Math.round(ms / 60000);
    return minutes < 1 ? 'less than a minute' : `about ${minutes} min`;
}
