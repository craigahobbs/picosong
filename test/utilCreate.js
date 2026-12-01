// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Skill, albumRequest, albumText, artworkRequest, instrumentsGuide, jsonSorted, songFacts, songNew, songTokens, typeDoc, typeSchema}
    from '../lib/skill.js';
import {testAlbum, testArtwork, testSong, testStorage} from './util.js';
import {Creator} from '../lib/create.js';
import {Library} from '../lib/library.js';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setImmediate} from 'node:timers';


/** The styles' data */
export const stylesData = JSON.parse(readFileSync(new URL('../static/data/styles.json', import.meta.url), 'utf-8'));


/** The built-in album */
export const originals = JSON.parse(readFileSync(new URL('../static/data/originals.json', import.meta.url), 'utf-8'));


/**
 * Ollama's models - an embedding model, and two chat models: a model on this computer, and a cloud model
 */
export const testModels = [
    {'id': 'embed:latest', 'parameters': '', 'size': 104857600, 'cloud': false, 'chat': false},
    {'id': 'gemma3:4b', 'parameters': '4.3B', 'size': 3221225472, 'cloud': false, 'chat': true},
    {'id': 'glm:cloud', 'parameters': '753B', 'size': 384, 'cloud': true, 'chat': true}
];


/**
 * Wait for what's pending - the promises that are resolved
 *
 * @returns {Promise}
 */
export function testFlush() {
    return new Promise((resolve) => {
        setImmediate(resolve);
    });
}


/**
 * Create a mock Ollama - a model's reply to a chat is written, and done, by the test. Its "chats" are its chats, and its
 * "pending" chat is the chat that isn't done - the "chat", and its reply's "text" so far.
 *
 * @returns {Object}
 */
export function testOllama() {
    const ollama = {
        'models': testModels,
        'chats': [],
        'pending': null,

        // Ask a model
        'chat': (chat) => {
            ollama.chats.push(chat);
            return new Promise((resolve) => {
                const pending = {chat, 'text': '', resolve};
                ollama.pending = pending;
                chat.signal.addEventListener('abort', () => {
                    resolve({'text': pending.text, 'doneReason': null, 'error': null, 'aborted': true});
                });
            });
        },

        // The model writes more of its reply
        'write': (text) => {
            ollama.pending.text += text;
            ollama.pending.chat.onText(ollama.pending.text);
        },

        // The model's reply is done - "text" is the rest of it
        'reply': (text, doneReason = 'stop') => {
            if (text !== '') {
                ollama.write(text);
            }
            ollama.pending.resolve({'text': ollama.pending.text, doneReason, 'error': null, 'aborted': false});
            return testFlush();
        },

        // The chat fails
        'fail': (error) => {
            ollama.pending.resolve({'text': ollama.pending.text, 'doneReason': null, error, 'aborted': false});
            return testFlush();
        }
    };
    return ollama;
}


/**
 * Create a writing engine, with a library of the built-in album and the user's albums, a mock Ollama, and a mock clock
 *
 * @param {Object} [options = {}] - The options
 * @param {Object[]} [options.albums = []] - The user's album models
 * @param {Object} [options.items = {}] - The stored items
 * @param {number} [options.now = 1000] - The time, in milliseconds
 * @returns {Object} The "creator", its "library", its "ollama", its "storage", and its "clock" - the time "now", the
 *     "timers" that are set (each timer's "callback" and "ms"), and the number of "changes"
 */
export function testCreator({albums = [], items = {}, now = 1000} = {}) {
    const storage = testStorage(items);
    const library = new Library(storage, originals);
    for (const album of albums) {
        library.addAlbum(album);
    }
    storage.calls.length = 0;
    const ollama = testOllama();
    const clock = {now, 'timers': [], 'changes': 0};
    const creator = new Creator({
        library,
        ollama,
        'styles': stylesData,
        storage,
        'now': () => clock.now,
        'setTimeout': (callback, ms) => {
            const timer = {callback, ms};
            clock.timers.push(timer);
            return timer;
        },
        'clearTimeout': (timer) => {
            clock.timers.splice(clock.timers.indexOf(timer), 1);
        },
        'onChange': () => {
            clock.changes += 1;
        }
    });
    return {creator, library, ollama, storage, clock};
}


/**
 * Create a mock fetch function. Each call gets the next of the responses - a response is its "status" (200 if it has
 * none) and its "text", or its "chunks" of text (a response that "hangs" isn't done after its chunks), or it's null (the
 * fetch fails).
 *
 * @param {...?Object} responses - The responses
 * @returns {function} The fetch function - its "calls" are each call's URL, its request's method, body, and headers,
 *     and whether its signal is aborted
 */
export function testFetch(...responses) {
    const calls = [];
    const fetchFn = (url, init = {}) => {
        const call = [url, {...init}];
        delete call[1].signal;
        calls.push(call);
        const signal = init.signal ?? null;
        const response = responses.shift() ?? null;
        if (response === null || (signal !== null && signal.aborted)) {
            return Promise.reject(new TypeError('fetch failed'));
        }
        const encoder = new TextEncoder();
        const body = new ReadableStream({
            start(controller) {
                for (const chunk of response.chunks ?? [response.text]) {
                    controller.enqueue(encoder.encode(chunk));
                }
                if (response.hangs ?? false) {
                    signal.addEventListener('abort', () => controller.error(new DOMException('Aborted', 'AbortError')));
                } else {
                    controller.close();
                }
            }
        });
        return Promise.resolve(new Response(body, {'status': response.status ?? 200}));
    };
    fetchFn.calls = calls;
    return fetchFn;
}


/**
 * Create the parts of the section of the song that testSong creates
 *
 * @returns {Object}
 */
export function testSectionParts() {
    return {'parts': {'lead': {'bars': [[[['C4']], [['-']]]]}}, 'drums': {'drums': {'bars': [[[['kick']], [['hihat']]]]}}};
}


/**
 * Create the song that testSong creates, as a model writes it - each entry of its form has its level, and it has its
 * concept's description
 *
 * @param {string} title - The song's title
 * @param {Object} [members = {}] - The song's other members (e.g. its prompt, its model, and its artwork)
 * @returns {Object}
 */
export function testSongWritten(title, members = {}) {
    const song = testSong(title);
    for (const entry of song.form) {
        entry.level = 'loud';
    }
    return {...song, 'description': 'A held note over a drum beat', ...members};
}


/**
 * Create a song-writing context - its concept, instruments, and rough construction are those of the song that testSong
 * creates
 *
 * @param {string} title - The song's title
 * @returns {Object}
 */
export function testSkillContext(title) {
    return {
        'description': 'A test song',
        'album': null,
        'current': null,
        'concept': {
            title,
            'genre': 'Test',
            'style': 'childrens',
            'concept': 'A held note over a drum beat',
            'key': {'tonic': 'C', 'mode': 'major'},
            'bpm': 60,
            'beatsPerBar': 2,
            'stepsPerBeat': 1,
            'seconds': 4
        },
        'instruments': {'voices': {
            'drums': {'instrument': 'drums', 'volume': 1, 'use': 'Keeps time'},
            'lead': {'instrument': 'piano', 'volume': 0.5, 'use': 'Plays the tune'}
        }},
        'construction': {
            'sections': {'verse': {'purpose': 'The tune', 'chords': [[{'root': 'C', 'quality': 'major'}]]}},
            'form': [{'section': 'verse', 'level': 'loud', 'rest': []}, {'section': 'verse', 'level': 'loud', 'rest': []}]
        }
    };
}


/**
 * Create a song-writing context that has three sections - a verse of a bar, and an outro and a tag of two bars, of the
 * same chords. Its form is the verse, the outro, and the tag.
 *
 * @returns {Object}
 */
export function testSkillNotesContext() {
    const context = testSkillContext('Song');
    const {construction} = context;
    const cMajor = {'root': 'C', 'quality': 'major'};
    context.concept.seconds = 10;
    construction.sections.outro = {'purpose': 'The end', 'chords': [[cMajor], [cMajor]]};
    construction.sections.tag = {'purpose': 'The tag', 'chords': [[cMajor], [cMajor]]};
    construction.form = [
        {'section': 'verse', 'level': 'loud', 'rest': []},
        {'section': 'outro', 'level': 'loud', 'rest': []},
        {'section': 'tag', 'level': 'loud', 'rest': []}
    ];
    return context;
}


/**
 * Create the song-writing step's reply - the notes of the song that testSong creates
 *
 * @returns {Object}
 */
export function testSkillWriting() {
    return {'sections': {'verse': {'bars': 1, ...testSectionParts()}}};
}


// Create a chord
function chord(root, quality, bass = null) {
    return bass !== null ? {root, quality, bass} : {root, quality};
}


/**
 * Create the song-writing context of a folk rock song of four voices and four sections - its concept, its instruments,
 * and its rough construction
 *
 * @returns {Object}
 */
export function testRoadContext() {
    const verseChords = [
        [chord('G', 'major')], [chord('D', 'major', 'F#')], [chord('E', 'minor7')], [chord('C', 'major'), chord('D', 'dominant7')]
    ];
    return {
        'description': 'A folk rock song about a river road',
        'model': 'gemma3:4b',
        'album': null,
        'current': null,
        'concept': {
            'title': 'River Road',
            'genre': 'Folk Rock',
            'style': 'folkRock',
            'concept': 'A road that follows a river - it starts with a guitar alone, builds to a chorus, and ends on a held chord.',
            'key': {'tonic': 'G', 'mode': 'major'},
            'bpm': 112,
            'beatsPerBar': 4,
            'stepsPerBeat': 2,
            'seconds': 60
        },
        'instruments': {'voices': {
            'bass': {'instrument': 'bass', 'volume': 0.6, 'use': 'The bass line - roots and fifths, in octaves 1 and 2'},
            'guitar': {'instrument': 'acousticGuitar', 'volume': 0.5, 'use': 'The chords - strummed eighth notes'},
            'lead': {'instrument': 'flute', 'volume': 0.9, 'use': 'The melody, in octaves 4 and 5'},
            'drums': {'instrument': 'drums', 'volume': 0.8, 'use': 'The rhythm - a steady backbeat'}
        }},
        'construction': {
            'sections': {
                'intro': {
                    'purpose': 'The guitar alone sets the mood',
                    'chords': [[chord('G', 'major')], [chord('G', 'major')], [chord('C', 'major')], [chord('G', 'major')]]
                },
                'verse': {'purpose': 'The tune, over an easy groove', 'chords': [...verseChords, ...verseChords]},
                'chorus': {
                    'purpose': 'The song lifts - every voice plays',
                    'chords': [[chord('C', 'major')], [chord('G', 'major')], [chord('A', 'minor')], [chord('D', 'dominant7')]]
                },
                'ending': {'purpose': 'A held chord resolves the song', 'chords': [[chord('G', 'major')]]}
            },
            'form': [
                {'section': 'intro', 'level': 'soft', 'rest': ['lead', 'drums']},
                {'section': 'verse', 'level': 'medium', 'rest': []},
                {'section': 'chorus', 'level': 'loud', 'rest': []},
                {'section': 'verse', 'level': 'medium', 'rest': ['guitar']},
                {'section': 'chorus', 'level': 'loud', 'rest': []},
                {'section': 'ending', 'level': 'soft', 'rest': ['drums']}
            ]
        }
    };
}


/**
 * Create the writing step's reply of the folk rock song (see testRoadContext) - its notes
 *
 * @returns {Object}
 */
export function testRoadWriting() {
    const bassBar = [[['root'], []], [['fifth'], []], [['root'], []], [['fifth'], ['octave']]];
    const strumBar = [[['chord'], ['chord']], [['chord'], ['-']], [['chord'], ['chord']], [['chord'], ['-']]];
    const heldBar = [[['chord'], ['-']], [['-'], ['-']], [['-'], ['-']], [['-'], ['-']]];
    const drumBar = [[['kick', 'hihat'], ['hihat']], [['snare', 'hihat'], ['hihat']], [['kick', 'hihat'], ['kick', 'hihat']],
        [['snare', 'hihat'], ['hihat']]];
    const fillBar = [[['kick', 'hihat'], ['hihat']], [['snare', 'hihat'], ['hihat']], [['highTom'], ['highTom']], [['midTom'], ['lowTom']]];
    const crashBar = [[['kick', 'crash'], ['hihat']], [['snare', 'hihat'], ['hihat']], [['kick', 'hihat'], ['kick', 'hihat']],
        [['snare', 'hihat'], ['hihat']]];
    const tune = (...bars) => bars.map((notes) => [0, 2, 4, 6].map((ixNote) => [[notes[ixNote]], [notes[ixNote + 1]]].map(
        (step) => (step[0] === null ? [] : step)
    )));
    return {'sections': {
        'intro': {
            'bars': 4,
            'parts': {'bass': {'low': 'E1', 'bars': [bassBar]}, 'guitar': {'low': 'E3', 'bars': [strumBar], 'last': heldBar}},
            'drums': {}
        },
        'verse': {
            'bars': 8,
            'parts': {
                'bass': {'low': 'E1', 'bars': [bassBar]},
                'guitar': {'low': 'E3', 'bars': [strumBar]},
                'lead': {'bars': tune(
                    ['B4', '-', 'D5', '-', 'G5', '-', 'D5', null],
                    ['A4', '-', 'D5', '-', 'F#5', '-', '-', null],
                    ['G4', 'B4', 'D5', '-', 'E5', '-', 'D5', null],
                    ['E5', '-', 'C5', '-', 'D5', '-', '-', null],
                    ['B4', '-', 'D5', '-', 'G5', '-', 'B5', null],
                    ['A5', '-', 'F#5', '-', 'D5', '-', '-', null],
                    ['G5', '-', 'E5', '-', 'D5', '-', 'B4', null],
                    ['C5', '-', 'E5', '-', 'D5', '-', '-', '-']
                )}
            },
            'drums': {'drums': {'bars': [drumBar], 'last': fillBar}}
        },
        'chorus': {
            'bars': 4,
            'parts': {
                'bass': {'low': 'E1', 'bars': [bassBar]},
                'guitar': {'low': 'E3', 'bars': [strumBar]},
                'lead': {'bars': tune(
                    ['E5', '-', 'G5', '-', 'E5', '-', 'C5', null],
                    ['D5', '-', '-', '-', 'B4', '-', 'G4', null],
                    ['C5', '-', 'E5', '-', 'A5', '-', 'E5', null],
                    ['F#5', '-', '-', '-', 'D5', '-', '-', null]
                )}
            },
            'drums': {'drums': {'bars': [drumBar], 'first': crashBar, 'last': fillBar}}
        },
        'ending': {
            'bars': 1,
            'parts': {
                'bass': {'low': 'E1', 'bars': [[[['root'], ['-']], [['-'], ['-']], [['-'], ['-']], [['-'], ['-']]]]},
                'guitar': {'low': 'E3', 'bars': [heldBar]},
                'lead': {'bars': tune(['G5', '-', '-', '-', '-', '-', '-', '-'])}
            },
            'drums': {}
        }
    }};
}


/**
 * Create the review step's reply of the folk rock song (see testRoadContext) - it has two changes
 *
 * @returns {Object}
 */
export function testRoadReview() {
    return {'review': 'The verse is plain, and the chorus needs a lift.', 'changes': [
        {'section': 'verse', 'voice': 'lead', 'change': 'Vary the motif in the second half'},
        {'section': 'chorus', 'voice': 'drums', 'change': 'Open the hi-hat on the off-beats'}
    ]};
}


/**
 * Create the song that's changed of a song-writing context - the song that testSong creates, with its prompt, its
 * model, and its artwork
 *
 * @returns {Object}
 */
export function testSongCurrent() {
    return {...testSong('Old'), 'prompt': 'The first prompt', 'model': 'glm:cloud', 'artwork': testArtwork()};
}


/**
 * Create the cases of the skill's texts that are compared with the texts of MusicJukebox's skill (see
 * "test/data/skill.json") - each case is its name, the name of its function, and the function's arguments
 *
 * @returns {Array[]}
 */
export function skillCases() {
    const cases = [];

    // The models' documentation and JSON Schemas
    for (const typeName of ['SongConcept', 'SongInstruments', 'SongConstruction', 'SongNotes', 'SongReview', 'AlbumConcept', 'AlbumPlan',
        'AlbumReview', 'Artwork', 'Song', 'Album']) {
        cases.push([`typeDoc ${typeName}`, 'typeDoc', typeName], [`typeSchema ${typeName}`, 'typeSchema', typeName]);
    }
    cases.push(['instrumentsGuide', 'instrumentsGuide'], ['genreIndex', 'genreIndex'], ['genreGuides', 'genreGuides']);

    // The song-writing steps - of a song, and of a song that's changed, for an album
    const road = testRoadContext();
    const written = {...road, 'song': songNew(road, testRoadWriting()), 'review': testRoadReview()};
    const changed = {...written, 'current': testSongCurrent(), 'album': 'The song is song 2 of the 3 songs of the album "Album".',
        'title': 'River "Road"'};
    for (const [contextName, context] of [['road', written], ['changed', changed], ['simple', testSkillContext('Song')]]) {
        for (const stepName of ['concept', 'instruments', 'construction', 'writing', 'review', 'revision']) {
            if (contextName !== 'simple' || stepName === 'writing' || stepName === 'construction') {
                cases.push(
                    [`songInstructions ${contextName} ${stepName}`, 'songInstructions', stepName, context],
                    [`songRequest ${contextName} ${stepName}`, 'songRequest', stepName, context],
                    [`songFormat ${contextName} ${stepName}`, 'songFormat', stepName, context],
                    [`songTokens ${contextName} ${stepName}`, 'songTokens', stepName, context]
                );
            }
        }
    }
    cases.push(
        ['songInstructions new concept', 'songInstructions', 'concept', {'description': 'A test song', 'model': 'gemma3:4b', 'album': null,
            'current': null}],
        ['songFacts road', 'songFacts', written],
        ['songNew road', 'songNew', road, testRoadWriting()],
        ['songNew changed', 'songNew', changed, testRoadWriting()],
        ['songValidate road writing', 'songValidate', 'writing', road, testRoadWriting()],
        ['songValidate road review', 'songValidate', 'review', written, testRoadReview()]
    );

    // A written song whose notes don't agree with its chords, and whose voices don't all play
    const clash = testRoadWriting();
    const pitchBar = (...notes) => notes.map((note) => [[note], ['-']]);
    clash.sections.verse.parts.bass = {'bars': [pitchBar('G1', 'D2', 'G1', 'D2'), pitchBar('E2', 'A2', 'F#2', 'A2')]};
    clash.sections.chorus.parts.guitar = {'bars': [
        [[['C3', 'E3', 'G3'], ['-']], [['-'], ['-']], [['C3', 'F3', 'G3'], ['-']], [['-'], ['-']]],
        [[['G3', 'B3', 'D4'], ['-']], [['-'], ['-']], [['G3', 'C4', 'D4'], ['-']], [['-'], ['-']]],
        [[['A3', 'C4', 'E4'], ['-']], [['-'], ['-']], [['A3', 'C4', 'E4'], ['-']], [['-'], ['-']]],
        [[['D3', 'F#3', 'A3', 'C4'], ['-']], [['-'], ['-']], [['D3', 'G3', 'A3'], ['-']], [['-'], ['-']]]
    ]};
    clash.sections.chorus.parts.lead = {'bars': [pitchBar('E5', 'G5', 'E5', 'C5')]};
    clash.sections.verse.parts.lead = {'bars': Array.from({'length': 8}, () => pitchBar('B4', 'D5', 'G5', 'D5'))};
    clash.sections.verse.drums.drums = {'bars': [[[[], []], [[], []], [[], []], [[], []]]]};
    clash.sections.chorus.drums.drums = {'bars': [[[[], []], [[], []], [[], []], [[], []]]]};
    const clashed = {...road, 'song': songNew(road, clash), 'review': testRoadReview()};
    cases.push(
        ['songFacts clash', 'songFacts', clashed],
        ['songRequest clash review', 'songRequest', 'review', clashed],
        ['songValidate clash writing', 'songValidate', 'writing', road, clash]
    );

    // Replies that aren't valid
    const low = testRoadWriting();
    low.sections.verse.parts.lead.bars[0][0][0] = ['C3'];
    low.sections.chorus.parts.bass.low = 'G3';
    const short = testRoadWriting();
    delete short.sections.ending;
    short.sections.verse.bars = 4;
    delete short.sections.chorus.parts.lead;
    delete short.sections.chorus.drums.drums;
    short.sections.bridge = short.sections.intro;
    const beats = testRoadWriting();
    beats.sections.intro.parts.bass.bars[0] = beats.sections.intro.parts.bass.bars[0].slice(0, 3);
    beats.sections.intro.parts.guitar.bars = Array.from({'length': 5}, () => beats.sections.intro.parts.guitar.bars[0]);
    beats.sections.verse.parts.guitar = {'bars': [beats.sections.verse.parts.guitar.bars[0]]};
    beats.sections.chorus.drums.drums.first = [[['kick'], ['hihat'], ['hihat']], [[], []], [[], []], [[], []]];
    const revisionShort = {'sections': {'verse': {'bars': 8, 'parts': {}, 'drums': {}}}};
    const {construction} = testRoadContext();
    construction.sections.bridge = {
        'purpose': 'A change',
        'chords': [[], [chord('C', 'major'), chord('G', 'major'), chord('C', 'major')]]
    };
    construction.form[0].section = 'prelude';
    construction.form[1].rest = ['horns'];
    cases.push(
        ['songValidate low writing', 'songValidate', 'writing', road, low],
        ['songValidate short writing', 'songValidate', 'writing', road, short],
        ['songValidate beats writing', 'songValidate', 'writing', road, beats],
        ['songValidate short revision', 'songValidate', 'revision', written, revisionShort],
        ['songValidate construction', 'songValidate', 'construction', road, construction],
        ['songValidate concept title', 'songValidate', 'concept', changed, road.concept],
        ['songValidate concept member', 'songValidate', 'concept', road, {'title': 'Song'}],
        ['songValidate concept bpm', 'songValidate', 'concept', road, {...road.concept, 'bpm': 500}],
        ['songValidate concept style', 'songValidate', 'concept', road, {...road.concept, 'style': 'polkaMetal'}],
        ['songValidate concept key', 'songValidate', 'concept', road, {...road.concept, 'key': 'G major'}],
        ['songValidate instruments', 'songValidate', 'instruments', road,
            {'voices': {'lead': {'instrument': 'kazoo', 'volume': 1.5, 'use': ''}}}],
        ['songValidate instruments volume', 'songValidate', 'instruments', road,
            {'voices': {'lead': {'instrument': 'drums', 'volume': 1.5, 'use': 'Leads'}}}],
        ['songValidate review', 'songValidate', 'review', written, {'review': 'Plain', 'changes': [
            {'section': 'bridge', 'voice': 'lead', 'change': 'Vary'}, {'section': 'intro', 'voice': 'lead', 'change': 'Vary'},
            {'section': 'verse', 'voice': 'horns', 'change': 'Vary'}, {'section': 'verse', 'voice': 'lead', 'change': 'Vary'}
        ]}],
        ['songValidate review long', 'songValidate', 'review', written, {'review': 'Good. '.repeat(600), 'changes': []}],
        ['songValidate writing array', 'songValidate', 'writing', road, {'sections': []}]
    );

    // The example of a song's notes - a built-in song of the song's meter
    for (const [beatsPerBar, stepsPerBeat] of [[3, 2], [4, 3], [4, 4], [5, 2], [2, 1]]) {
        const context = testSkillContext('Song');
        Object.assign(context.concept, {beatsPerBar, stepsPerBeat});
        cases.push([`songInstructions ${beatsPerBar}x${stepsPerBeat} writing`, 'songInstructions', 'writing', context]);
    }

    // The album-writing steps - of an album, and of an album that's changed
    const concept = {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 2};
    const plan = {'title': 'Sea Songs', 'notes': 'Two songs of the sea', 'songs': [
        {'new': {'title': 'Shanty', 'description': 'A shanty'}}, {'new': {'title': 'Waltz', 'description': 'A waltz'}}
    ]};
    const album = {'description': 'Sea songs', 'current': null, concept, plan, 'songs': [testSong('One'), testSong('Two')]};
    const albumChanged = {...album, 'current': testAlbum('Old', 'One', 'Two', 'Three')};
    for (const [contextName, context] of [['new', album], ['changed', albumChanged]]) {
        for (const stepName of ['concept', 'construction', 'review']) {
            cases.push(
                [`albumRequest ${contextName} ${stepName}`, 'albumRequest', stepName, context],
                [`albumFormat ${contextName} ${stepName}`, 'albumFormat', stepName, context]
            );
        }
    }
    for (const stepName of ['concept', 'construction', 'review']) {
        cases.push([`albumInstructions ${stepName}`, 'albumInstructions', stepName]);
    }
    cases.push(
        ['albumText', 'albumText', album, 1],
        ['albumValidate concept', 'albumValidate', 'concept', album, {'title': 'Album', 'concept': 'Songs'}],
        ['albumValidate construction new', 'albumValidate', 'construction', album, {'title': 'Album', 'notes': '', 'songs': [
            {'keep': 2}, {'new': {'title': 'Shanty', 'description': 'A shanty'}}, {'new': {'title': 'Shanty', 'description': 'Another'}}
        ]}],
        ['albumValidate construction changed', 'albumValidate', 'construction', albumChanged, {'title': 'Album', 'notes': '', 'songs': [
            {'keep': 2}, {'change': {'song': 2, 'description': 'Faster'}},
            {'change': {'song': 4, 'title': 'Four', 'description': 'Faster'}},
            {'change': {'song': 1, 'title': 'Four', 'description': 'Slower'}}, {'keep': 3}
        ]}],
        ['albumValidate construction union', 'albumValidate', 'construction', albumChanged, {'title': 'Album', 'notes': '', 'songs': [
            {'keep': 1, 'new': {'title': 'Shanty', 'description': 'A shanty'}}
        ]}],
        ['albumValidate review', 'albumValidate', 'review', album, {'notes': 'Notes', 'order': [2, 2]}],
        ['albumValidate review order', 'albumValidate', 'review', album, {'notes': 'Notes', 'order': [2, 1]}]
    );

    // The artwork step
    cases.push(
        ['artworkInstructions', 'artworkInstructions'],
        ['artworkFormat', 'artworkFormat'],
        ['artworkRequest song', 'artworkRequest', {...testSong('Song'), 'prompt': 'A test song'}, 'A held note', 'Blue and gold'],
        ['artworkRequest album', 'artworkRequest', {...testAlbum('Album', 'One'), 'artwork': testArtwork()}, null, null]
    );
    return cases;
}


/**
 * Get the lengths and the hashes of the skill's texts (see skillCases) - the instructions, the requests, the formats,
 * and the error messages of a song's and an album's steps. They're recorded in "test/data/skill.json" (by
 * "tools/skillTexts.js"), so that a text doesn't change by accident - a text that isn't a string is its JSON, with
 * sorted keys.
 *
 * @returns {Object} Each case's "length" and "sha256", by the case's name
 */
export function skillTexts() {
    const skill = new Skill(stylesData, originals);
    const caseFns = {
        'typeDoc': (typeName) => typeDoc(skill.types, typeName),
        'typeSchema': (typeName) => typeSchema(skill.types, typeName),
        'instrumentsGuide': () => instrumentsGuide(),
        'genreIndex': () => skill.genres.index(),
        'genreGuides': () => stylesData.styles.map((style) => skill.genres.guide(style.id)),
        'songInstructions': (stepName, context) => skill.songInstructions(stepName, context),
        'songRequest': (stepName, context) => skill.songRequest(stepName, context),
        'songFormat': (stepName, context) => skill.songFormat(stepName, context),
        'songTokens': (stepName, context) => songTokens(stepName, context),
        'songFacts': (context) => songFacts(context),
        'songNew': (context, notes) => songNew(context, notes),
        'songValidate': (stepName, context, reply) => skill.songValidate(stepName, context, reply),
        'albumRequest': (stepName, context) => albumRequest(stepName, context),
        'albumFormat': (stepName, context) => skill.albumFormat(stepName, context),
        'albumValidate': (stepName, context, reply) => skill.albumValidate(stepName, context, reply),
        'albumInstructions': (stepName) => skill.albumInstructions(stepName),
        'albumText': (context, ixPlanSong) => albumText(context, ixPlanSong),
        'artworkInstructions': () => skill.artworkInstructions(),
        'artworkFormat': () => skill.artworkFormat(),
        'artworkRequest': (written, about, description) => artworkRequest(written, about, description)
    };
    return Object.fromEntries(skillCases().map(([name, fnName, ...args]) => {
        const value = caseFns[fnName](...args);
        const text = typeof value === 'string' ? value : jsonSorted(value);
        return [name, {'length': text.length, 'sha256': createHash('sha256').update(text).digest('hex')}];
    }));
}
