// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Creator, createAttempts, createModes, createRunVersion, createStallMs, drawsArtwork, formatMinutes, storageModel, storageRepairs,
    storageRun, storageTimings, tasksNew} from '../lib/create.js';
import {albumRequest, albumText, artworkRequest, notesHint, notesRepair, replyError, replyParse} from '../lib/skill.js';
import {originals, stylesData, testCreator, testFlush, testSkillContext, testSkillWriting, testSongWritten} from './utilCreate.js';
import {testAlbum, testArtwork, testSong, testStorage} from './util.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// What a song is written from
const testWriting = {'model': 'gemma3:4b', 'prompt': ' A test song '};


// Create a song that a model wrote from a prompt - the song that testSong creates - and maybe drew the artwork of
function testWritten(title, prompt, hasArtwork = false) {
    return testSongWritten(title, {
        ...(prompt !== null ? {prompt} : {}),
        'model': 'gemma3:4b',
        ...(hasArtwork ? {'artwork': testArtwork()} : {})
    });
}


// Get the texts of a writing's tasks - each is its step's key, its song's slot, its status, and its number of replies
function testTasks(tasks) {
    return tasks.map(
        (task) => `${task.skill}.${task.step}${task.slot !== null ? `#${task.slot}` : ''} ${task.status} ${task.replies.length}`
    );
}


// The tasks of a song that's written, whose review has no changes, and whose artwork is drawn
const testSongTasks = [
    'song.concept#0 done 1', 'song.instruments#0 done 1', 'song.construction#0 done 1', 'song.writing#0 done 1', 'song.review#0 done 1',
    'song.revision#0 skipped 0', 'artwork.artwork done 1'
];


// Create a writing's tasks - its artwork is drawn - with the statuses of its first tasks. A task that's done has a
// valid reply, and took no time.
function testTasksNew(kind, ...statuses) {
    const tasks = tasksNew(kind, true);
    for (const [ixTask, status] of statuses.entries()) {
        const task = tasks[ixTask];
        task.status = status;
        if (status === 'done') {
            task.ms = 0;
            task.replies.push({'text': '{}', 'errors': []});
        }
    }
    return tasks;
}


// Create the member of an album model that's what the album has yet to have - the songs' titles and descriptions
function testUnwritten(...songs) {
    return {'unwritten': {'concept': 'Songs of the sea', 'songs': songs.map(([title, description]) => ({title, description}))}};
}


// Get the user's albums
function testUserAlbums(library) {
    return library.albums.filter((entry) => !entry.builtin).map((entry) => entry.album);
}


// The model replies to the task that's being done - returns the task's label
async function testReply({creator, ollama}, reply) {
    const {label} = creator.run;
    await ollama.reply(JSON.stringify(reply));
    return label;
}


// The model's reply to the task that's being done isn't valid, in each of its attempts - returns the task's label
async function testFail(created) {
    const label = await testReply(created, {});
    await testReply(created, {});
    await testReply(created, {});
    return label;
}


// The model replies to a song's steps, up to its review - returns the tasks' labels
async function testSongReplies(created, title) {
    const context = testSkillContext(title);
    return [
        await testReply(created, context.concept),
        await testReply(created, context.instruments),
        await testReply(created, context.construction),
        await testReply(created, testSkillWriting())
    ];
}


// The timer that's set is done
function testTimer(clock) {
    const timer = clock.timers.shift();
    timer.callback();
    return timer.ms;
}


test('Creator', () => {
    // A writing engine - the model, the models' timings, and the repairs of their replies are stored
    const {creator, library, ollama, storage} = testCreator();
    assert.equal(creator.library, library);
    assert.equal(creator.ollama, ollama);
    assert.equal(creator.skill.originals, originals);
    assert.deepEqual(
        [creator.kind, creator.target, creator.mode, creator.model, creator.notice, creator.tasks, creator.songs, creator.prompts],
        ['song', null, 'write', null, null, [], [], []]
    );
    assert.deepEqual([creator.written, creator.repairs, creator.timings, creator.run, creator.stored], [null, {}, {}, null, null]);
    assert.deepEqual(storage.calls, []);
    assert.deepEqual(createModes, ['write', 'regenerate', 'duplicate', 'artwork', 'continue']);
    assert.equal(createAttempts, 3);

    // The engine's default clock and timers, and its example songs
    const album = testAlbum('Examples', 'One');
    const defaults = new Creator({
        library, ollama, 'styles': stylesData, 'originals': album, 'storage': testStorage({[storageModel]: 'glm:cloud'})
    });
    assert.equal(defaults.skill.originals, album);
    assert.equal(defaults.model, 'glm:cloud');
    assert.equal(Math.abs(defaults.now() - Date.now()) < 1000, true);
    defaults.clearTimeout(defaults.setTimeout(assert.fail, 0));

    // The model is set, and stored - the engine has no change function
    defaults.setModel('gemma3:4b');
    assert.equal(defaults.model, 'gemma3:4b');
    assert.deepEqual(defaults.storage.calls, [['setItem', storageModel, 'gemma3:4b']]);
});


test('Creator.setModel', async () => {
    const {creator, storage, clock} = testCreator();
    creator.setModel('glm:cloud');
    assert.equal(creator.model, 'glm:cloud');
    assert.equal(clock.changes, 1);
    assert.deepEqual(storage.calls, [['setItem', 'plunk.model', 'glm:cloud']]);
    assert.equal(await creator.wait(), undefined);
});


test('Creator, the stored timings and repairs', () => {
    // The models' timings - what isn't a step's time is left out
    let created = testCreator({'items': {[storageTimings]: JSON.stringify({
        'gemma3:4b': {'song.concept': 20000, 'song.unknown': 5000, 'song.review': '8000', 'song.writing': -1},
        'glm:cloud': 7
    })}});
    assert.deepEqual(created.creator.timings, {'gemma3:4b': {'song.concept': 20000}, 'glm:cloud': {}});
    assert.deepEqual(created.creator.repairs, {});

    // The repairs' counts - what isn't a count is left out
    created = testCreator({'items': {[storageRepairs]: JSON.stringify({
        'gemma3:4b': {'replies': 9, 'braces': 2, 'other': 3, 'text': 'one'},
        'glm:cloud': 7
    })}});
    assert.deepEqual(created.creator.repairs, {'gemma3:4b': {'replies': 9, 'braces': 2}, 'glm:cloud': {'replies': 0}});
    assert.deepEqual(created.creator.timings, {});

    // What's stored isn't the models' timings, or their repairs
    created = testCreator({'items': {[storageTimings]: '[1, 2]', [storageRepairs]: '{'}});
    assert.deepEqual([created.creator.timings, created.creator.repairs], [{}, {}]);
});


test('Creator.stepEstimate', () => {
    // A step's estimated time is the time it took the model, or the initial guess - a cloud model's is less
    const {creator, ollama} = testCreator({'items': {[storageTimings]: JSON.stringify({'gemma3:4b': {'song.concept': 20000}})}});
    assert.equal(creator.stepEstimate('gemma3:4b', 'song', 'concept'), 20000);
    assert.equal(creator.stepEstimate('gemma3:4b', 'song', 'writing'), 150000);
    assert.equal(creator.stepEstimate('glm:cloud', 'song', 'writing'), 25000);
    assert.equal(creator.stepEstimate('unknown', 'album', 'construction'), 60000);
    assert.equal(creator.stepEstimate('toString', 'artwork', 'artwork'), 60000);
    assert.equal(creator.songEstimate('gemma3:4b'), 452000);
    assert.equal(creator.songEstimate('glm:cloud'), 77000);

    // Ollama's models aren't listed
    ollama.models = null;
    assert.equal(creator.stepEstimate('glm:cloud', 'song', 'writing'), 150000);
});


test('Creator.remaining', () => {
    const {creator} = testCreator();

    // No step is done - the estimates aren't scaled
    let tasks = testTasksNew('song', 'active');
    assert.equal(creator.factor(tasks, 'glm:cloud'), 1);
    assert.equal(creator.remaining(tasks, 'glm:cloud', null, 0), 87000);
    assert.equal(creator.remaining(tasks, 'glm:cloud', null, 2000), 85000);
    assert.equal(creator.remaining(tasks, 'glm:cloud', null, 9000), 82000);

    // A step that took no time doesn't scale the estimates
    tasks = testTasksNew('song', 'done', 'active');
    assert.equal(creator.factor(tasks, 'glm:cloud'), 1);

    // The estimates are scaled by how long the done steps really took - the time that's left is of the steps that
    // aren't done, and of the songs of an album that isn't planned
    tasks[0].ms = 10000;
    assert.equal(creator.factor(tasks, 'glm:cloud'), 2);
    assert.equal(creator.remaining(tasks, 'glm:cloud', null, 6000), 158000);
    assert.equal(creator.remaining(tasks, 'glm:cloud', 2, 6000), 466000);

    // The estimates are scaled by 4 times, at most
    tasks[0].ms = 60000;
    assert.equal(creator.factor(tasks, 'glm:cloud'), 4);
    tasks[0].ms = 500;
    assert.equal(creator.factor(tasks, 'glm:cloud'), 0.25);

    // An estimated time's text
    assert.equal(formatMinutes(20000), 'less than a minute');
    assert.equal(formatMinutes(60000), 'about 1 min');
    assert.equal(formatMinutes(100000), 'about 2 min');
});


test('Creator.estimate', () => {
    // The estimate of a new song - its tasks, and its time
    const albums = [{...testAlbum('Album', 'One', 'Two', 'Three'), 'artwork': testArtwork()}, testAlbum('Other', 'Four')];
    const {creator} = testCreator({albums});
    assert.deepEqual(creator.estimate({'model': 'glm:cloud'}), {'tasks': tasksNew('song', true), 'ms': 87000});
    assert.deepEqual(testTasks(creator.estimate({'model': 'gemma3:4b'}).tasks), [
        'song.concept#0 pending 0', 'song.instruments#0 pending 0', 'song.construction#0 pending 0', 'song.writing#0 pending 0',
        'song.review#0 pending 0', 'song.revision#0 pending 0', 'artwork.artwork pending 0'
    ]);
    assert.equal(creator.estimate({'model': 'gemma3:4b'}).ms, 522000);

    // A new album - its number of songs is a guess, and its artwork follows its construction
    let estimate = creator.estimate({'kind': 'album', 'model': 'glm:cloud'});
    assert.deepEqual(testTasks(estimate.tasks), [
        'album.concept pending 0', 'album.construction pending 0', 'artwork.artwork pending 0', 'album.review pending 0'
    ]);
    assert.equal(estimate.ms, 33000 + 4 * 77000);

    // An album that's changed has as many songs as it has - it keeps its artwork, if it has one
    estimate = creator.estimate({'target': {'kind': 'album', 'value': albums[0]}, 'model': 'glm:cloud'});
    assert.deepEqual(testTasks(estimate.tasks), ['album.concept pending 0', 'album.construction pending 0', 'album.review pending 0']);
    assert.equal(estimate.ms, 23000 + 3 * 77000);
    estimate = creator.estimate({'target': {'kind': 'album', 'value': albums[1]}, 'model': 'glm:cloud'});
    assert.equal(estimate.ms, 33000 + 77000);
    estimate = creator.estimate({'target': {'kind': 'album', 'value': albums[0]}, 'mode': 'regenerate', 'model': 'glm:cloud'});
    assert.equal(estimate.ms, 33000 + 3 * 77000);

    // A song that's changed, and an artwork that's drawn again
    estimate = creator.estimate({'target': {'kind': 'song', 'value': albums[0].songs[0]}, 'model': 'glm:cloud'});
    assert.equal(estimate.ms, 87000);
    for (const target of [{'kind': 'song', 'value': albums[0].songs[0]}, {'kind': 'album', 'value': albums[0]}]) {
        estimate = creator.estimate({target, 'mode': 'artwork', 'model': 'glm:cloud'});
        assert.deepEqual(estimate, {'tasks': tasksNew('artwork', true), 'ms': 10000});
        assert.deepEqual(testTasks(estimate.tasks), ['artwork.artwork pending 0']);
    }

    // The estimate of what's selected, with the engine's model
    creator.setModel('glm:cloud');
    assert.equal(creator.estimate().ms, 87000);
    creator.select({'kind': 'album'});
    assert.equal(creator.estimate().ms, 33000 + 4 * 77000);
    creator.select({'target': {'kind': 'album', 'value': albums[0]}, 'mode': 'artwork'});
    assert.equal(creator.estimate().ms, 10000);

    // The tasks of a writing whose artwork isn't drawn
    assert.deepEqual(tasksNew('artwork', false), []);
    assert.equal(tasksNew('song', false).length, 6);
    assert.equal(drawsArtwork(null, 'write'), true);
    assert.equal(drawsArtwork({'kind': 'album', 'value': albums[0]}, 'write'), false);
    assert.equal(drawsArtwork({'kind': 'album', 'value': albums[0]}, 'regenerate'), true);
    assert.equal(drawsArtwork({'kind': 'album', 'value': albums[1]}, 'write'), true);
});


test('Creator.select', async () => {
    const albums = [testAlbum('Album', 'One', 'Two')];
    const [one, two] = albums[0].songs;
    one.prompt = 'The first prompt';
    const created = testCreator({albums});
    const {creator, library, clock} = created;
    const selection = () => [creator.kind, creator.target, creator.mode];

    // A new song is selected - it's what's selected
    assert.equal(creator.select(), true);
    assert.equal(creator.select({'kind': 'song', 'mode': 'regenerate'}), true);
    assert.deepEqual(selection(), ['song', null, 'write']);
    assert.equal(clock.changes, 0);

    // A new album
    assert.equal(creator.select({'kind': 'album'}), true);
    assert.deepEqual(selection(), ['album', null, 'write']);
    assert.equal(clock.changes, 1);

    // One of the user's songs, to change, to write again, and to draw the artwork of
    for (const mode of ['write', 'regenerate', 'duplicate', 'artwork']) {
        assert.equal(creator.select({'target': {'kind': 'song', 'value': one}, mode}), true);
        assert.deepEqual(selection(), ['song', {'kind': 'song', 'value': one}, mode]);
        assert.equal(creator.target.value, one);
    }
    assert.equal(clock.changes, 5);
    assert.equal(creator.select({'target': {'kind': 'song', 'value': one}, 'mode': 'artwork'}), true);
    assert.equal(clock.changes, 5);

    // What was written without a prompt can't be written again from it, and a mode that's unknown
    for (const mode of ['regenerate', 'duplicate', 'unknown']) {
        assert.equal(creator.select({'target': {'kind': 'song', 'value': two}, mode}), true);
        assert.deepEqual(selection(), ['song', {'kind': 'song', 'value': two}, 'write']);
    }
    assert.equal(creator.select({'target': {'kind': 'album', 'value': albums[0]}, 'mode': 'duplicate'}), true);
    assert.deepEqual(selection(), ['album', {'kind': 'album', 'value': albums[0]}, 'write']);
    assert.equal(clock.changes, 7);

    // The built-in album and its songs can't be changed, and neither can what isn't one of the library's
    assert.equal(creator.select({'target': {'kind': 'album', 'value': originals}}), false);
    assert.equal(creator.select({'target': {'kind': 'song', 'value': originals.songs[0]}}), false);
    assert.equal(creator.select({'target': {'kind': 'album', 'value': testAlbum('Album', 'One')}}), false);
    assert.equal(creator.select({'target': {'kind': 'song', 'value': testSong('One')}}), false);
    assert.deepEqual(selection(), ['album', {'kind': 'album', 'value': albums[0]}, 'write']);

    // The steps of the last writing aren't the selection's - they are, if what's selected is what it was
    assert.equal(creator.start({'target': {'kind': 'album', 'value': albums[0]}, 'model': 'gemma3:4b'}), false);
    assert.deepEqual(creator.notice, ['Describe the change first.']);
    assert.equal(creator.select({'target': {'kind': 'album', 'value': albums[0]}}), true);
    assert.deepEqual(creator.notice, ['Describe the change first.']);
    assert.equal(creator.select({'target': {'kind': 'song', 'value': two}}), true);
    assert.equal(creator.notice, null);
    assert.equal(creator.start({...testWriting, 'target': {'kind': 'song', 'value': two}}), true);

    // What's written is the writing's while a model writes
    assert.equal(creator.select({'kind': 'album'}), false);
    assert.equal(creator.start({...testWriting, 'kind': 'album'}), false);
    assert.deepEqual(selection(), ['song', {'kind': 'song', 'value': two}, 'write']);
    await testReply(created, {});
    creator.stop();
    assert.deepEqual(testTasks(creator.tasks).slice(0, 2), ['song.concept#0 stopped 2', 'song.instruments#0 skipped 0']);
    assert.deepEqual([creator.songs, creator.prompts, creator.written], [['Two'], ['A test song'], {
        'kind': 'song', 'change': true, 'prompt': 'A test song'
    }]);

    // The steps of the last writing are the engine's until something else is selected
    assert.equal(creator.select({'target': {'kind': 'song', 'value': two}}), true);
    assert.equal(creator.tasks.length, 7);
    assert.equal(creator.select({'target': {'kind': 'song', 'value': one}}), true);
    assert.deepEqual([creator.notice, creator.tasks, creator.songs, creator.prompts, creator.written], [null, [], [], [], null]);
    assert.equal(library.albums.length, 2);
});


test('Creator.start', async () => {
    // A new song - the model is asked for the song's concept
    const created = testCreator();
    const {creator, ollama, storage, clock} = created;
    assert.equal(creator.start(testWriting), true);
    const context = {'description': 'A test song', 'model': 'gemma3:4b', 'album': null, 'current': null};
    const instructions = creator.skill.songInstructions('concept', context);
    const request = creator.skill.songRequest('concept', context);
    const format = creator.skill.songFormat('concept', context);
    assert.deepEqual(creator.run, {
        'kind': 'song',
        'task': 0,
        'slots': [context],
        'album': null,
        'failures': [],
        'started': 1000,
        'label': 'the concept',
        instructions,
        request,
        format,
        'tokens': 8192,
        'attempt': 1,
        'text': '',
        'start': 1000,
        'time': 1000,
        'progress': 1000,
        'stalled': false
    });
    assert.deepEqual(
        [creator.kind, creator.target, creator.mode, creator.model, creator.notice],
        ['song', null, 'write', 'gemma3:4b', null]
    );
    assert.deepEqual(creator.tasks, testTasksNew('song', 'active'));
    assert.deepEqual([creator.songs, creator.prompts], [[null], ['A test song']]);
    assert.deepEqual(creator.written, {'kind': 'song', 'change': false, 'prompt': 'A test song'});
    assert.equal(request, 'The song to write: A test song\n\nWrite the concept.');
    assert.equal(clock.changes, 1);

    // The writing is stored as its task starts, so that it's resumed if the page is loaded again
    assert.deepEqual(storage.calls, [
        ['setItem', storageModel, 'gemma3:4b'],
        ['setItem', storageRun, JSON.stringify({
            'version': createRunVersion,
            'kind': 'song',
            'target': null,
            'mode': 'write',
            'model': 'gemma3:4b',
            'songs': [null],
            'prompts': ['A test song'],
            'written': {'kind': 'song', 'change': false, 'prompt': 'A test song'},
            'tasks': testTasksNew('song', 'active'),
            'run': {'kind': 'song', 'task': 0, 'slots': [context], 'album': null, 'failures': [], 'started': 1000}
        })]
    ]);
    assert.equal(storageRun, 'plunk.run');

    // The chat request - the reply is watched over
    assert.equal(ollama.chats.length, 1);
    const [chat] = ollama.chats;
    assert.deepEqual({...chat, 'signal': null, 'onText': null}, {
        'model': 'gemma3:4b',
        'messages': [{'role': 'system', 'content': instructions}, {'role': 'user', 'content': request}],
        format,
        'options': {'num_ctx': 32768, 'num_predict': 8192},
        'signal': null,
        'onText': null
    });
    assert.equal(chat.signal.aborted, false);
    assert.deepEqual(clock.timers.map((timer) => timer.ms), [5000]);
    assert.equal(creator.targetStatus('song', testSong('Song')), null);

    // The model replies - it's asked for the song's instruments
    assert.equal(await testReply(created, testSkillContext('Song').concept), 'the concept');
    assert.equal(creator.run.label, 'the instruments');
    assert.deepEqual(
        testTasks(creator.tasks).slice(0, 3),
        ['song.concept#0 done 1', 'song.instruments#0 active 0', 'song.construction#0 pending 0']
    );
    assert.deepEqual(creator.songs, ['Song']);
    assert.equal(ollama.chats.length, 2);
    assert.equal(clock.changes, 2);
    assert.deepEqual(clock.timers.map((timer) => timer.ms), [5000]);
    creator.stop();
});


test('Creator.start, no description', () => {
    // No description
    for (const kind of ['song', 'album']) {
        const {creator, library, storage, clock} = testCreator();
        assert.equal(creator.start({kind, 'model': 'glm:cloud', 'prompt': '  '}), false);
        assert.deepEqual(
            [creator.kind, creator.model, creator.notice, creator.run],
            [kind, 'glm:cloud', [`Describe the ${kind} first.`], null]
        );
        assert.deepEqual(storage.calls, []);
        assert.equal(clock.changes, kind === 'song' ? 1 : 2);
        assert.equal(library.albums.length, 1);
    }

    // No description of a change
    const albums = [testAlbum('Album', 'One')];
    const {creator, ollama} = testCreator({albums});
    assert.equal(creator.start({'target': {'kind': 'album', 'value': albums[0]}, 'model': 'glm:cloud'}), false);
    assert.deepEqual(creator.notice, ['Describe the change first.']);
    assert.deepEqual(ollama.chats, []);

    // A writing has no model, or it has the engine's
    creator.setModel('gemma3:4b');
    assert.equal(creator.start(), false);
    assert.deepEqual(
        [creator.kind, creator.target, creator.model, creator.notice],
        ['song', null, 'gemma3:4b', ['Describe the song first.']]
    );
});


test('Creator.start, a change', () => {
    // A song to change - the song is its context's current song
    const albums = [testAlbum('Album', 'One', 'Two')];
    let {creator, library} = testCreator({albums});
    const [, two] = albums[0].songs;
    assert.equal(creator.start({...testWriting, 'target': {'kind': 'song', 'value': two}}), true);
    assert.equal(library.albums.length, 2);
    assert.deepEqual(creator.run.slots, [{'description': 'A test song', 'model': 'gemma3:4b', 'album': null, 'current': testSong('Two')}]);
    assert.equal(creator.run.slots[0].current, two);
    assert.equal(creator.run.label, 'the concept');
    assert.deepEqual(creator.songs, ['Two']);
    assert.deepEqual(creator.written, {'kind': 'song', 'change': true, 'prompt': 'A test song'});
    assert.equal(creator.tasks.length, 7);
    assert.equal(creator.targetStatus('song', two), 'Writing');
    assert.equal(creator.targetStatus('song', albums[0].songs[0]), null);
    assert.equal(creator.targetStatus('album', two), null);

    // A new album - the model is asked for the album's concept
    ({creator, library} = testCreator({albums}));
    assert.equal(creator.start({...testWriting, 'kind': 'album'}), true);
    const {run} = creator;
    assert.deepEqual({...run, 'instructions': null, 'request': null, 'format': null}, {
        'kind': 'album',
        'task': 0,
        'slots': [],
        'album': {'description': 'A test song', 'current': null, 'added': true},
        'failures': [],
        'started': 1000,
        'label': "the album's concept",
        'instructions': null,
        'request': null,
        'format': null,
        'tokens': 8192,
        'attempt': 1,
        'text': '',
        'start': 1000,
        'time': 1000,
        'progress': 1000,
        'stalled': false
    });
    assert.deepEqual(creator.tasks, testTasksNew('album', 'active'));
    assert.deepEqual([creator.songs, creator.prompts], [[], []]);
    assert.equal(run.instructions, creator.skill.albumInstructions('concept'));
    assert.equal(run.request, albumRequest('concept', {'description': 'A test song', 'current': null}));
    assert.equal(run.format, creator.skill.albumFormat('concept', {'current': null}));
    assert.equal(library.albums.length, 3);

    // An album to change - the album as it is now is its context's current album
    ({creator, library} = testCreator({albums}));
    assert.equal(creator.start({...testWriting, 'target': {'kind': 'album', 'value': albums[0]}}), true);
    assert.deepEqual(creator.run.album, {'description': 'A test song', 'current': albums[0], 'added': false});
    assert.notEqual(creator.run.album.current, albums[0]);
    assert.notEqual(creator.run.album.current.songs, albums[0].songs);
    assert.equal(creator.run.album.current.songs[1], two);
    assert.equal(creator.tasks.length, 4);
    assert.equal(library.albums.length, 2);
});


test('Creator, the text of a reply', async () => {
    // The reply's text arrives - the change is rendered now and then
    const created = testCreator();
    const {creator, ollama, clock} = created;
    creator.start(testWriting);
    assert.equal(clock.changes, 1);
    clock.now = 1400;
    ollama.write('{"ti');
    assert.deepEqual([creator.run.text, creator.run.progress, creator.run.time, clock.changes], ['{"ti', 1400, 1000, 1]);
    clock.now = 1500;
    ollama.write('tle"');
    assert.deepEqual([creator.run.text, creator.run.progress, creator.run.time, clock.changes], ['{"title"', 1500, 1500, 2]);
    clock.now = 1900;
    ollama.write(':"So');
    assert.deepEqual([creator.run.text, creator.run.progress, creator.run.time, clock.changes], ['{"title":"So', 1900, 1500, 2]);

    // The writing's status - what the model is writing, the time that's left, and the writing's progress
    assert.deepEqual(creator.status(), {
        'text': 'gemma3:4b is writing the concept',
        'remainingMs': 522000 - 900,
        'left': 'about 9 min left',
        'progress': 900 / 522000
    });

    // The reply is done - it's the task's reply
    const {concept} = testSkillContext('Song');
    await ollama.reply(JSON.stringify(concept).slice(12));
    assert.deepEqual(creator.tasks[0], {
        'skill': 'song', 'step': 'concept', 'slot': 0, 'status': 'done', 'ms': 900,
        'replies': [{'text': JSON.stringify(concept), 'errors': []}]
    });
    assert.deepEqual([creator.run.text, creator.run.progress, creator.run.time, creator.run.start], ['', 1900, 1900, 1900]);
    creator.stop();
    assert.equal(creator.status(), null);
});


test('Creator, a chat that fails', async () => {
    // Ollama's error, a response that isn't OK, and no response - the model isn't writing, and its step failed
    for (const error of ['model requires more system memory', 'Ollama responded with status 502', 'Ollama did not respond']) {
        const {creator, ollama, storage, clock} = testCreator();
        creator.start(testWriting);
        storage.calls.length = 0;
        clock.now = 3000;
        await ollama.fail(error);
        assert.deepEqual([creator.run, creator.notice], [null, [`gemma3:4b did not write the concept: ${error}`]]);
        assert.deepEqual(creator.tasks, [
            {'skill': 'song', 'step': 'concept', 'slot': 0, 'status': 'failed', 'ms': 2000, 'replies': [{'text': '', 'errors': [error]}]},
            ...testTasksNew('song', 'skipped', 'skipped', 'skipped', 'skipped', 'skipped', 'skipped', 'skipped').slice(1)
        ]);
        assert.deepEqual(creator.repairs, {'gemma3:4b': {'replies': 1}});
        assert.deepEqual(storage.calls, [['setItem', storageRepairs, '{"gemma3:4b":{"replies":1}}'], ['removeItem', storageRun]]);
        assert.deepEqual([creator.songs, creator.target, clock.timers, clock.changes], [[null], null, [], 2]);
        await creator.wait();
    }
});


test('Creator, a reply that is corrected', async () => {
    // A reply that isn't valid - the model is asked to correct it, and the reply is one of its step's replies
    let created = testCreator();
    let {creator, ollama} = created;
    creator.start(testWriting);
    const {request} = creator.run;
    await ollama.reply('Here it is: {"title": "Song"} I hope you like it.');
    assert.deepEqual([creator.run.attempt, creator.run.text, creator.run.request, ollama.chats.length], [2, '', request, 2]);
    assert.deepEqual(creator.tasks[0], {
        'skill': 'song',
        'step': 'concept',
        'slot': 0,
        'status': 'active',
        'ms': null,
        'replies': [
            {
                'text': 'Here it is: {"title": "Song"} I hope you like it.',
                'errors': ['Required member "genre" missing'],
                'repairs': ['text']
            }
        ]
    });
    assert.deepEqual(ollama.chats[1].messages, [
        ollama.chats[0].messages[0],
        {'role': 'user', 'content': `${request}\n\nYou replied:\n\n{"title": "Song"}\n\nYour reply has these errors:\n\n` +
            '- Required member "genre" missing\n\nReply with the complete, corrected JSON object.'}
    ]);
    assert.equal(ollama.chats[1].format, ollama.chats[0].format);
    creator.stop();

    // A reply that isn't JSON, and then the fix - the step is done, and its fix is one of its replies
    created = testCreator();
    ({creator, ollama} = created);
    creator.start(testWriting);
    await ollama.reply('The song: {title} - ');
    await ollama.reply('I cannot do that.');
    assert.equal(creator.run.attempt, 3);
    const {concept} = testSkillContext('Song');
    await testReply(created, concept);
    assert.deepEqual(creator.tasks[0], {
        'skill': 'song',
        'step': 'concept',
        'slot': 0,
        'status': 'done',
        'ms': 0,
        'replies': [
            {'text': 'The song: {title} - ', 'errors': [replyError('{title}')]},
            {'text': 'I cannot do that.', 'errors': [replyError('I cannot do that.')]},
            {'text': JSON.stringify(concept), 'errors': []}
        ]
    });
    assert.equal(
        ollama.chats[2].messages[1].content,
        `${request}\n\nYou replied:\n\nI cannot do that.\n\nYour reply has these errors:\n\n- ${replyError('I cannot do that.')}\n\n` +
            'Reply with the complete, corrected JSON object.'
    );
    assert.equal(replyError('I cannot do that.').startsWith('The reply is not JSON - '), true);
    assert.deepEqual([creator.run.label, creator.run.attempt], ['the instruments', 1]);

    // A song's notes that aren't JSON - the error says what isn't closed, and how a section's objects nest
    const context = testSkillContext('Song');
    await testReply(created, context.instruments);
    await testReply(created, context.construction);
    await ollama.reply('{"sections": {"verse": {"bars": 1, "parts": {lead: [}}}');
    assert.deepEqual([creator.run.label, creator.run.attempt], ['the song', 2]);
    assert.deepEqual(creator.tasks[3].replies[0], {
        'text': '{"sections": {"verse": {"bars": 1, "parts": {lead: [}}}',
        'errors': [
            'The reply is not JSON - at character 53, "}" closes the array, which "[" opened. It follows: ' +
                `{"sections": {"verse": {"bars": 1, "parts": {lead: [} ${notesHint}`
        ]
    });

    // A song's notes that aren't valid are repaired - the errors of the repaired notes are what the model is to correct
    const cutText = '{"sections": {"verse": {"bars": 1, "parts": {"lead": {"bars": [[[["C4"]], [["-"]]]]}';
    const cut = notesRepair(cutText, context);
    assert.deepEqual(cut.repairs, ['braces', 'empty']);
    const cutErrors = creator.skill.songValidate('writing', context, cut.reply);
    assert.equal(cutErrors.length, 1);
    await ollama.reply(cutText);
    assert.deepEqual([creator.run.label, creator.run.attempt], ['the song', 3]);
    assert.deepEqual(creator.tasks[3].replies[1], {'text': cutText, 'errors': cutErrors});

    // A song's notes that are valid, repaired, are the song's notes - bars that aren't bars of beats
    const bracketText = JSON.stringify(testSkillWriting()).replace('[[[["C4"]],[["-"]]]]', '[["C4"],["-"]]');
    assert.equal(creator.skill.songValidate('writing', context, replyParse(bracketText).reply).length, 1);
    await ollama.reply(`\`\`\`json\n${bracketText}\n\`\`\``);
    assert.deepEqual(creator.run.label, 'the review');
    assert.deepEqual(creator.tasks[3].replies[2], {
        'text': `\`\`\`json\n${bracketText}\n\`\`\``, 'errors': [], 'repairs': ['text', 'bars']
    });
    assert.deepEqual(creator.run.slots[0].song.sections.verse.parts.lead.bars, [[[['C4']], [['-']]]]);
    creator.stop();

    // A reply that's cut off at its most tokens - e.g. a model that writes whitespace on and on - is corrected
    created = testCreator();
    ({creator, ollama} = created);
    creator.start(testWriting);
    await ollama.reply(`{"title": "Song", "genre": "Test"${'\n'.repeat(20)}`, 'length');
    assert.equal(creator.run.attempt, 2);
    assert.deepEqual(creator.tasks[0].replies.map((reply) => reply.errors), [[
        'The reply was cut off at 8192 tokens - it is too long. Write only the JSON object, with no more whitespace than is needed.'
    ]]);

    // A reply that's cut off isn't valid, even if it is its step's model
    await ollama.reply(JSON.stringify(concept), 'length');
    assert.equal(creator.run.attempt, 3);
    assert.equal(creator.tasks[0].replies[1].errors[0].startsWith('The reply was cut off at 8192 tokens'), true);

    // A long reply that isn't valid is corrected from its start
    await ollama.reply(`{"title": "${'Song '.repeat(4000)}"}`);
    assert.deepEqual([creator.run, creator.tasks[0].status, creator.tasks[0].replies.length], [null, 'failed', 3]);
    creator.start(testWriting);
    await ollama.reply(`{"title": "${'Song '.repeat(4000)}"}`);
    assert.equal(
        ollama.chats.at(-1).messages[1].content,
        `${request}\n\nYou replied:\n\n${`{"title": "${'Song '.repeat(4000)}"}`.slice(0, 16000)}\n\nYour reply has these errors:\n\n` +
            `- ${creator.tasks[0].replies[0].errors[0]}\n\nReply with the complete, corrected JSON object.`
    );
    creator.stop();
});


test('Creator, a reply that stalls', async () => {
    // A model is writing - its reply is watched over. A reply that hasn't started isn't watched (a model can take long
    // to load, and to read its request), and neither is a reply that's growing.
    let created = testCreator();
    let {creator, ollama, clock} = created;
    creator.start(testWriting);
    clock.now += createStallMs;
    assert.equal(testTimer(clock), 5000);
    assert.deepEqual([creator.run.attempt, creator.run.stalled, clock.timers.length], [1, false, 1]);
    ollama.write('{"title"');
    clock.now += createStallMs - 1;
    assert.equal(testTimer(clock), 5000);
    assert.deepEqual([creator.run.attempt, creator.run.stalled, clock.timers.length], [1, false, 1]);
    assert.equal(ollama.pending.chat.signal.aborted, false);
    assert.equal(createStallMs, 60000);

    // A reply that has stopped growing has stalled - its request is stopped, and the model is asked again
    ollama.write(': "Song", "genre": ');
    clock.now += createStallMs;
    const [chat] = ollama.chats;
    assert.equal(testTimer(clock), 5000);
    assert.deepEqual([chat.signal.aborted, creator.run.stalled, clock.timers.length], [true, true, 0]);
    await testFlush();
    assert.deepEqual([creator.run.attempt, creator.run.text, creator.run.progress, creator.run.stalled], [2, '', clock.now, false]);
    assert.deepEqual(creator.tasks[0].replies, [{
        'text': '{"title": "Song", "genre": ',
        'errors': ['The reply stopped before it was complete. Write the whole JSON object - only what its format allows.']
    }]);
    assert.equal(ollama.chats.length, 2);
    assert.equal(ollama.chats[1].signal.aborted, false);
    assert.deepEqual(clock.timers.map((timer) => timer.ms), [5000]);
    creator.stop();
    assert.deepEqual(clock.timers, []);

    // A reply that stalled after it was whole is the model's reply
    created = testCreator();
    ({creator, ollama, clock} = created);
    creator.start(testWriting);
    const conceptJSON = JSON.stringify(testSkillContext('Song').concept);
    ollama.write(conceptJSON);
    clock.now += createStallMs;
    testTimer(clock);
    await testFlush();
    assert.deepEqual(creator.tasks[0].replies, [{'text': conceptJSON, 'errors': []}]);
    assert.deepEqual([creator.run.label, creator.run.attempt, creator.tasks[0].ms], ['the instruments', 1, createStallMs]);
    creator.stop();
});


test('Creator, a new song', async () => {
    // A new song - the model writes its steps, and its review has no changes
    const created = testCreator();
    const {creator, library, ollama, storage, clock} = created;
    creator.start(testWriting);
    const labels = await testSongReplies(created, 'Song');
    const context = {...testSkillContext('Song'), 'song': testWritten('Song', 'A test song')};
    assert.equal(creator.run.request, creator.skill.songRequest('review', context));
    assert.equal(creator.run.format, creator.skill.songFormat('review', context));

    // The song is added to the user's songs as soon as it's written, and it's the target - it can be played while it's
    // reviewed. Its artwork follows its review.
    assert.deepEqual(testUserAlbums(library), [{'title': 'My Songs', 'notes': 'Songs written for Plunk.', 'songs': [
        testWritten('Song', 'A test song')
    ]}]);
    const [{'songs': [song]}] = testUserAlbums(library);
    assert.deepEqual([creator.target, creator.mode], [{'kind': 'song', 'value': song}, 'write']);
    assert.equal(creator.target.value, song);
    assert.equal(creator.targetStatus('song', song), 'Writing');
    labels.push(await testReply(created, {'review': 'Good', 'changes': []}));
    assert.equal(creator.run.instructions, creator.skill.artworkInstructions());
    assert.equal(creator.run.request, artworkRequest(testWritten('Song', 'A test song'), 'A held note over a drum beat', null));
    assert.equal(creator.run.format, creator.skill.artworkFormat());
    assert.equal(creator.run.tokens, 8192);
    labels.push(await testReply(created, testArtwork()));
    assert.deepEqual(labels, ['the concept', 'the instruments', 'the rough construction', 'the song', 'the review', 'the artwork']);

    // The song is written - it has its artwork
    await creator.wait();
    assert.deepEqual(testUserAlbums(library), [{'title': 'My Songs', 'notes': 'Songs written for Plunk.', 'songs': [
        testWritten('Song', 'A test song', true)
    ]}]);
    assert.equal(testUserAlbums(library)[0].songs[0], song);
    assert.deepEqual([creator.run, creator.kind, creator.target, creator.mode], [null, 'song', {'kind': 'song', 'value': song}, 'write']);
    assert.deepEqual(creator.notice, ['gemma3:4b wrote Song - play it, or describe a change.']);
    assert.deepEqual(testTasks(creator.tasks), testSongTasks);
    assert.deepEqual(creator.songs, ['Song']);
    assert.equal(creator.targetStatus('song', song), null);
    assert.equal(ollama.chats.length, 6);
    assert.deepEqual(ollama.chats.map((chat) => chat.options.num_predict), [8192, 8192, 8192, 8192 + 1 * 2 * 1 * 2 * 8, 8192, 8192]);
    assert.deepEqual(clock.timers, []);
    assert.equal(clock.changes, 7);

    // The writing was stored as each of its tasks started - it isn't stored any more
    assert.deepEqual(
        storage.calls.map((call) => call.slice(0, 2)).filter(([, key]) => !key.startsWith('plunk.albums')),
        [
            ['setItem', storageModel], ['setItem', storageRun], ['setItem', storageRun], ['setItem', storageRun], ['setItem', storageRun],
            ['setItem', storageRun], ['setItem', storageRun], ['setItem', storageRepairs], ['removeItem', storageRun]
        ]
    );
    assert.equal(storage.getItem(storageRun), null);
    assert.equal(storage.getItem(storageRepairs), '{"gemma3:4b":{"replies":6}}');
    assert.equal(JSON.parse(storage.getItem('plunk.albums'))[0].songs[0].title, 'Song');
});


test('Creator, a song that is changed and revised', async () => {
    // A song to change - its review has changes, and the song is revised
    const albums = [testAlbum('Album', 'One', 'Two')];
    const [one, two] = albums[0].songs;
    const created = testCreator({albums});
    const {creator, library} = created;
    creator.start({...testWriting, 'target': {'kind': 'song', 'value': two}});
    assert.equal(creator.targetStatus('song', two), 'Writing');
    const labels = await testSongReplies(created, 'Song');
    labels.push(await testReply(created, {
        'review': 'Plain', 'changes': [{'section': 'verse', 'voice': 'lead', 'change': 'Vary the tune'}]
    }));

    // The song is changed as soon as it's written - its revision takes its place
    const [, songWritten] = albums[0].songs;
    assert.deepEqual(albums[0].songs, [one, testWritten('Song', null)]);
    assert.deepEqual(creator.target, {'kind': 'song', 'value': songWritten});
    assert.equal(creator.target.value, songWritten);
    assert.equal(creator.targetStatus('song', songWritten), 'Writing');
    assert.equal(creator.run.label, 'the revision');
    assert.equal(creator.run.tokens, 8192 + 1 * 2 * 1 * 2 * 8);
    const revisedParts = {'parts': {'lead': {'bars': [[[['E4']], [['-']]]]}}, 'drums': testSkillWriting().sections.verse.drums};
    labels.push(await testReply(created, {'sections': {'verse': {'bars': 1, 'parts': revisedParts.parts, 'drums': {}}}}));
    const [, songRevised] = albums[0].songs;
    assert.notEqual(songRevised, songWritten);
    assert.equal(creator.target.value, songRevised);
    labels.push(await testReply(created, testArtwork()));
    assert.deepEqual(labels, [
        'the concept', 'the instruments', 'the rough construction', 'the song', 'the review', 'the revision', 'the artwork'
    ]);

    // The song is changed. It had no artwork, so its artwork is drawn.
    const song = testWritten('Song', null, true);
    song.sections.verse = {...song.sections.verse, ...revisedParts};
    assert.deepEqual(testUserAlbums(library), [{'title': 'Album', 'notes': 'The notes of Album', 'songs': [testSong('One'), song]}]);
    assert.equal(albums[0].songs[1], songRevised);
    assert.deepEqual([creator.run, creator.target, creator.mode], [null, {'kind': 'song', 'value': songRevised}, 'write']);
    assert.deepEqual(creator.notice, ['gemma3:4b wrote Song - play it, or describe a change.']);
    assert.deepEqual(testTasks(creator.tasks), [...testSongTasks.slice(0, 5), 'song.revision#0 done 1', 'artwork.artwork done 1']);
    assert.deepEqual(creator.songs, ['Song']);
});


test('Creator, a song whose review is not written', async () => {
    // A song whose review isn't written is the song as it was written
    let created = testCreator();
    let {creator, library} = created;
    creator.start(testWriting);
    await testSongReplies(created, 'Song');
    assert.equal(await testFail(created), 'the review');

    // A song whose artwork isn't drawn has no artwork
    assert.equal(await testFail(created), 'the artwork');
    assert.deepEqual(creator.notice, [
        'gemma3:4b wrote Song - play it, or describe a change.',
        'gemma3:4b did not write the artwork without errors in 3 attempts. Its last error: Required member "background" missing'
    ]);
    assert.deepEqual(testUserAlbums(library), [{'title': 'My Songs', 'notes': 'Songs written for Plunk.', 'songs': [
        testWritten('Song', 'A test song')
    ]}]);
    assert.deepEqual(testTasks(creator.tasks), [
        ...testSongTasks.slice(0, 4), 'song.review#0 failed 3', 'song.revision#0 skipped 0', 'artwork.artwork failed 3'
    ]);

    // A song whose revision isn't written is the song as it was written - the song that was to be changed was deleted
    const albums = [testAlbum('Album', 'One', 'Two')];
    created = testCreator({albums});
    ({creator, library} = created);
    creator.start({...testWriting, 'target': {'kind': 'song', 'value': albums[0].songs[1]}});
    library.deleteSong(albums[0].songs[1]);
    await testSongReplies(created, 'Song');
    await testReply(created, {'review': 'Plain', 'changes': [{'section': 'verse', 'voice': 'lead', 'change': 'Vary the tune'}]});
    assert.equal(await testFail(created), 'the revision');
    await testReply(created, testArtwork());
    assert.deepEqual(testUserAlbums(library), [
        {'title': 'Album', 'notes': 'The notes of Album', 'songs': [testSong('One'), testWritten('Song', null, true)]}
    ]);
    assert.deepEqual([creator.run, creator.target, creator.mode], [null, {'kind': 'song', 'value': albums[0].songs[1]}, 'write']);
    assert.deepEqual(creator.notice, ['gemma3:4b wrote Song - play it, or describe a change.']);
    assert.deepEqual(testTasks(creator.tasks), [...testSongTasks.slice(0, 5), 'song.revision#0 failed 3', 'artwork.artwork done 1']);
});


test('Creator, a song that is written again', async () => {
    // A song is written again, from its prompt - it isn't changed
    let albums = [testAlbum('Album', 'One', 'Two')];
    let [first] = albums[0].songs;
    Object.assign(first, {'prompt': 'The first prompt', 'model': 'glm:cloud'});
    let created = testCreator({albums});
    let {creator, library} = created;
    const duplicate = {'target': {'kind': 'song', 'value': first}, 'mode': 'duplicate', 'model': 'gemma3:4b', 'prompt': 'Ignored'};
    assert.equal(creator.start(duplicate), true);
    assert.deepEqual(creator.run.slots, [{'description': 'The first prompt', 'model': 'gemma3:4b', 'album': null, 'current': null}]);
    assert.equal(creator.run.request, 'The song to write: The first prompt\n\nWrite the concept.');
    assert.deepEqual([creator.songs, creator.prompts], [[null], ['The first prompt']]);
    assert.deepEqual(creator.written, {'kind': 'song', 'change': false, 'prompt': 'The first prompt'});
    await testSongReplies(created, 'Song');
    await testReply(created, {'review': 'Plain', 'changes': [{'section': 'verse', 'voice': 'drums', 'change': 'Add a fill'}]});
    await testReply(created, {'sections': {'verse': {'bars': 1, 'parts': {}, 'drums': testSkillWriting().sections.verse.drums}}});
    await testReply(created, testArtwork());

    // The duplicate is the song's copy - it follows the song in its album, and the song is still the target
    const copy = testSongWritten('One #2', {'prompt': 'The first prompt', 'model': 'gemma3:4b', 'artwork': testArtwork()});
    assert.deepEqual(testUserAlbums(library), [{'title': 'Album', 'notes': 'The notes of Album', 'songs': [first, copy, testSong('Two')]}]);
    assert.deepEqual([creator.run, creator.target, creator.mode], [null, {'kind': 'song', 'value': first}, 'duplicate']);
    assert.equal(creator.target.value, first);
    assert.deepEqual(creator.notice, ['gemma3:4b wrote One #2 - it follows the song in its album.']);
    assert.deepEqual(testTasks(creator.tasks), [...testSongTasks.slice(0, 5), 'song.revision#0 done 1', 'artwork.artwork done 1']);
    assert.deepEqual(creator.songs, ['Song']);

    // A song that's regenerated is replaced by what's written from its prompt
    albums = [testAlbum('Album', 'One', 'Two')];
    [first] = albums[0].songs;
    Object.assign(first, {'prompt': 'The first prompt', 'model': 'glm:cloud', 'artwork': testArtwork()});
    created = testCreator({albums});
    ({creator, library} = created);
    assert.equal(creator.start({'target': {'kind': 'song', 'value': first}, 'mode': 'regenerate', 'model': 'gemma3:4b'}), true);
    assert.deepEqual(creator.run.slots, [{'description': 'The first prompt', 'model': 'gemma3:4b', 'album': null, 'current': null}]);
    assert.equal(creator.tasks.length, 7);
    await testSongReplies(created, 'Song');
    await testReply(created, {'review': 'Good', 'changes': []});
    await testReply(created, {...testArtwork(), 'background': {'red': 0, 'green': 0, 'blue': 0}});
    const written = testSongWritten('Song', {
        'prompt': 'The first prompt', 'model': 'gemma3:4b', 'artwork': {...testArtwork(), 'background': {'red': 0, 'green': 0, 'blue': 0}}
    });
    assert.deepEqual(testUserAlbums(library), [{'title': 'Album', 'notes': 'The notes of Album', 'songs': [written, testSong('Two')]}]);
    assert.deepEqual([creator.run, creator.target, creator.mode], [null, {'kind': 'song', 'value': albums[0].songs[0]}, 'regenerate']);
    assert.deepEqual(creator.notice, ['gemma3:4b wrote Song - play it, or describe a change.']);
    assert.deepEqual(testTasks(creator.tasks), testSongTasks);

    // The album of a song that's duplicated is full
    albums = [testAlbum('Album', ...Array.from({'length': 16}, (_title, ixSong) => `Song ${ixSong + 1}`))];
    albums[0].songs[0].prompt = 'The first prompt';
    created = testCreator({albums});
    ({creator} = created);
    const target = {'kind': 'song', 'value': albums[0].songs[0]};
    assert.equal(creator.start({target, 'mode': 'duplicate', 'model': 'gemma3:4b'}), false);
    assert.deepEqual([creator.run, creator.target, creator.mode, creator.model], [null, target, 'duplicate', 'gemma3:4b']);
    assert.deepEqual(creator.notice, ["The song's album is full - delete one of its songs first."]);
    assert.deepEqual(created.storage.calls, []);

    // A song of a full album is written again in its place
    assert.equal(creator.start({target, 'mode': 'regenerate', 'model': 'gemma3:4b'}), true);
    creator.stop();
});


test('Creator, a song that is not written', async () => {
    // A song whose instruments aren't written isn't written - the steps that follow are skipped
    const created = testCreator();
    const {creator, library} = created;
    creator.start(testWriting);
    await testReply(created, testSkillContext('Song').concept);
    assert.equal(await testFail(created), 'the instruments');
    assert.deepEqual(creator.notice, [
        'gemma3:4b did not write the instruments without errors in 3 attempts. Its last error: Required member "voices" missing'
    ]);
    assert.deepEqual(testTasks(creator.tasks), [
        'song.concept#0 done 1', 'song.instruments#0 failed 3', 'song.construction#0 skipped 0', 'song.writing#0 skipped 0',
        'song.review#0 skipped 0', 'song.revision#0 skipped 0', 'artwork.artwork skipped 0'
    ]);
    assert.deepEqual([creator.run, creator.target, creator.songs, testUserAlbums(library)], [null, null, ['Song'], []]);
    assert.deepEqual(creator.repairs, {'gemma3:4b': {'replies': 4}});
});


test('Creator, a new album is rendered as its writing starts', () => {
    // A new album is added to the library as its writing starts, before its first task does - the library's listeners
    // render the writing then, so it has its status and its (empty) reply
    const {creator, library} = testCreator();
    const rendered = [];
    library.listen(() => {
        const {run} = creator;
        rendered.push([creator.status().text, creator.status().left, run.text, run.attempt]);
    });
    assert.equal(creator.start({...testWriting, 'kind': 'album'}), true);
    assert.deepEqual(rendered, [['gemma3:4b is writing the album', 'about 34 min left', '', 1]]);
    assert.equal(creator.status().text, "gemma3:4b is writing the album's concept");

    // A new album that's stopped before it has a song isn't kept - it's removed while its writing is ending
    creator.stop();
    assert.equal(rendered.length, 2);
    assert.equal(rendered[1][0], "gemma3:4b is writing the album's concept");
    assert.equal(library.albums.length, 1);
    assert.equal(creator.run, null);
});


test('Creator, a new album', async () => {
    // A new album - the model writes the album's concept and construction, each of its songs, and its review
    const created = testCreator();
    const {creator, library} = created;
    assert.equal(creator.start({...testWriting, 'kind': 'album'}), true);
    const concept = {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 3};
    const plan = {'title': 'Sea Songs', 'notes': 'Three songs', 'songs': [
        {'new': {'title': 'One', 'description': 'A shanty'}}, {'new': {'title': 'Two', 'description': 'A waltz'}},
        {'new': {'title': 'Three', 'description': 'A march'}}
    ]};

    // The album is one of the albums from the start, and it's the target - it has its concept's title, and then its
    // plan's title and notes, as soon as they're written
    const written = {'title': 'Untitled album', 'notes': '', 'songs': [], 'prompt': 'A test song', 'model': 'gemma3:4b'};
    const album = () => library.albums[1].album;
    assert.deepEqual(testUserAlbums(library), [written]);
    assert.deepEqual([creator.target, creator.mode], [{'kind': 'album', 'value': album()}, 'write']);
    assert.equal(creator.target.value, album());
    assert.equal(creator.targetStatus('album', album()), 'Writing');
    assert.equal(creator.status().left, 'about 34 min left');
    const labels = [await testReply(created, concept)];
    assert.deepEqual(testUserAlbums(library), [{...written, 'title': 'Album', 'notes': 'Songs of the sea'}]);
    assert.equal(creator.target.value, album());
    assert.equal(creator.status().left, 'about 26 min left');
    labels.push(await testReply(created, plan));
    const unwritten = testUnwritten(['One', 'A shanty'], ['Two', 'A waltz'], ['Three', 'A march']);
    assert.deepEqual(testUserAlbums(library), [{...written, 'title': 'Sea Songs', 'notes': 'Three songs', ...unwritten}]);
    assert.equal(creator.status().left, 'about 25 min left');

    // The album's artwork is drawn once the album is planned, before its songs are written - the album has it from then on
    assert.equal(creator.run.label, 'the artwork');
    assert.equal(
        creator.run.request,
        artworkRequest({'title': 'Sea Songs', 'notes': 'Three songs', 'songs': [], 'prompt': 'A test song'}, 'Three songs', null)
    );
    assert.equal(creator.targetStatus('album', album()), 'Writing - 0 of 3 songs');
    labels.push(await testReply(created, testArtwork()));
    written.artwork = testArtwork();
    assert.deepEqual(testUserAlbums(library), [{...written, 'title': 'Sea Songs', 'notes': 'Three songs', ...unwritten}]);

    // The songs' steps follow the album's construction and its artwork, and the album's review follows them
    const {tasks, run} = creator;
    assert.equal(tasks.length, 22);
    assert.equal(tasks[2].skill, 'artwork');
    assert.deepEqual(tasks[3], {'skill': 'song', 'step': 'concept', 'slot': 0, 'status': 'active', 'replies': [], 'ms': null});
    assert.deepEqual(tasks[20], {'skill': 'song', 'step': 'revision', 'slot': 2, 'status': 'pending', 'replies': [], 'ms': null});
    assert.deepEqual(tasks[21], {'skill': 'album', 'step': 'review', 'slot': null, 'status': 'pending', 'replies': [], 'ms': null});
    assert.deepEqual([creator.songs, creator.prompts], [['One', 'Two', 'Three'], ['A shanty', 'A waltz', 'A march']]);
    const albumContext = {'description': 'A test song', 'current': null, concept, plan};
    assert.deepEqual(run.slots[1], {
        'description': 'A waltz', 'model': 'gemma3:4b', 'album': albumText(albumContext, 1), 'current': null, 'planSong': 1, 'title': 'Two'
    });
    assert.equal(run.request, creator.skill.songRequest('concept', run.slots[0]));
    assert.equal(run.format, creator.skill.songFormat('concept', run.slots[0]));
    assert.equal(run.request.includes('The song\'s title is "One".'), true);

    // The first song is written - it's the album's song as soon as it's written, before it's reviewed
    assert.equal(creator.targetStatus('album', album()), 'Writing - 0 of 3 songs');
    labels.push(...await testSongReplies(created, 'One'));
    assert.deepEqual(testUserAlbums(library), [{
        'title': 'Sea Songs', 'notes': 'Three songs', 'songs': [testWritten('One', 'A shanty')], 'prompt': 'A test song',
        'model': 'gemma3:4b', 'artwork': testArtwork(), ...testUnwritten(['Two', 'A waltz'], ['Three', 'A march'])
    }]);
    assert.deepEqual(creator.target, {'kind': 'album', 'value': album()});
    assert.equal(creator.targetStatus('album', album()), 'Writing - 1 of 3 songs');
    labels.push(await testReply(created, {'review': 'Good', 'changes': []}));

    // The second song isn't written, and the third song is written - its review isn't
    labels.push(await testReply(created, testSkillContext('Two').concept));
    labels.push(await testFail(created));
    labels.push(...await testSongReplies(created, 'Three'));
    labels.push(await testFail(created));
    assert.deepEqual(labels, [
        "the album's concept", "the album's construction", 'the artwork',
        'song 1 of 3 - the concept', 'song 1 of 3 - the instruments', 'song 1 of 3 - the rough construction', 'song 1 of 3 - the song',
        'song 1 of 3 - the review',
        'song 2 of 3 - the concept', 'song 2 of 3 - the instruments',
        'song 3 of 3 - the concept', 'song 3 of 3 - the instruments', 'song 3 of 3 - the rough construction', 'song 3 of 3 - the song',
        'song 3 of 3 - the review'
    ]);
    assert.deepEqual(album().songs, [testWritten('One', 'A shanty'), testWritten('Three', 'A march')]);
    assert.equal(creator.targetStatus('album', album()), 'Writing - 2 of 3 songs');

    // The album's review is its songs' order and its notes
    assert.equal(creator.run.label, "the album's review");
    assert.equal(creator.run.request, albumRequest('review', {...albumContext, 'songs': [testSong('One'), testSong('Three')]}));
    assert.equal(creator.run.format, creator.skill.albumFormat('review', {'songs': [testSong('One'), testSong('Three')]}));
    const [songOne, songThree] = album().songs;
    await testReply(created, {'notes': 'Two songs, after all', 'order': [2, 1]});

    // The album is written - it has its review's notes and its songs' order, and its artwork
    assert.deepEqual(testUserAlbums(library), [{
        'title': 'Sea Songs', 'notes': 'Two songs, after all', 'songs': [testWritten('Three', 'A march'), testWritten('One', 'A shanty')],
        'model': 'gemma3:4b', 'artwork': testArtwork(), 'prompt': 'A test song', ...testUnwritten(['Two', 'A waltz'])
    }]);
    assert.deepEqual([album().songs[0] === songThree, album().songs[1] === songOne], [true, true]);

    // The song that isn't written is the album's to have yet - its writing can be continued
    assert.deepEqual(
        [creator.run, creator.kind, creator.target, creator.mode],
        [null, 'album', {'kind': 'album', 'value': album()}, 'continue']
    );
    assert.deepEqual(creator.notice, [
        'gemma3:4b wrote the album Sea Songs (2 songs) - play it, or describe a change.',
        'gemma3:4b did not write song 2 of 3 - the instruments without errors in 3 attempts. Its last error: ' +
            'Required member "voices" missing',
        "The album has a song that isn't written - continue it to write it."
    ]);
    assert.deepEqual(testTasks(creator.tasks), [
        'album.concept done 1', 'album.construction done 1', 'artwork.artwork done 1',
        'song.concept#0 done 1', 'song.instruments#0 done 1', 'song.construction#0 done 1', 'song.writing#0 done 1', 'song.review#0 done 1',
        'song.revision#0 skipped 0',
        'song.concept#1 done 1', 'song.instruments#1 failed 3', 'song.construction#1 skipped 0', 'song.writing#1 skipped 0',
        'song.review#1 skipped 0', 'song.revision#1 skipped 0',
        'song.concept#2 done 1', 'song.instruments#2 done 1', 'song.construction#2 done 1', 'song.writing#2 done 1',
        'song.review#2 failed 3',
        'song.revision#2 skipped 0',
        'album.review done 1'
    ]);
    assert.deepEqual(creator.songs, ['One', 'Two', 'Three']);
    assert.equal(creator.targetStatus('album', album()), null);
});


test('Creator, an album that is changed', async () => {
    // An album to change - its first song is kept, its second song is changed, its third song is removed, and a song is new
    const albums = [testAlbum('Album', 'One', 'Two', 'Three'), testAlbum('Other', 'Four')];
    const [one, two] = albums[0].songs;
    const created = testCreator({albums});
    const {creator, library, storage} = created;
    const album = () => library.albums[1].album;
    creator.start({...testWriting, 'target': {'kind': 'album', 'value': albums[0]}});
    assert.equal(creator.targetStatus('album', albums[0]), 'Writing');
    assert.equal(creator.status().left, 'about 26 min left');
    await testReply(created, {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 3});
    assert.equal(album(), albums[0]);
    await testReply(created, {'title': 'Changed', 'notes': 'Changed notes', 'songs': [
        {'change': {'song': 2, 'title': 'Faster', 'description': 'Faster'}}, {'new': {'title': 'Four', 'description': 'A march'}},
        {'keep': 1}
    ]});

    // The album is changed as soon as it's planned - its title, its notes, and the songs that it keeps
    assert.deepEqual(album(), {
        'title': 'Changed', 'notes': 'Changed notes', 'songs': [testSong('Two'), testSong('One')], 'model': 'gemma3:4b',
        ...testUnwritten(['Four', 'A march'])
    });
    assert.deepEqual([album().songs[0] === two, album().songs[1] === one], [true, true]);
    assert.deepEqual(creator.target, {'kind': 'album', 'value': album()});

    // The album has no artwork, so its artwork is drawn - once it's planned, before its songs are written
    assert.equal(await testReply(created, testArtwork()), 'the artwork');
    assert.equal(creator.tasks.length, 16);
    assert.deepEqual([creator.run.slots[0].current, creator.run.slots[1].current], [two, null]);
    assert.deepEqual([creator.run.slots[0].title, creator.run.slots[1].title], ['Faster', 'Four']);
    assert.deepEqual([creator.songs, creator.prompts], [['Faster', 'Four'], ['Faster', 'A march']]);
    assert.deepEqual(album(), {
        'title': 'Changed', 'notes': 'Changed notes', 'songs': [testSong('Two'), testSong('One')], 'model': 'gemma3:4b',
        'artwork': testArtwork(), ...testUnwritten(['Four', 'A march'])
    });

    // The changed song isn't written - it's kept as it was. The new song is written - it's the album's song as soon as
    // it's written, before it's reviewed.
    assert.equal(creator.run.request.startsWith('The song to change - it is 0:04 long (4 seconds):\n\n{"title": "Two", '), true);
    await testReply(created, testSkillContext('Faster').concept);
    assert.equal(await testFail(created), 'song 1 of 2 - the instruments');
    await testSongReplies(created, 'Four');
    const changed = {
        'title': 'Changed', 'notes': 'Changed notes', 'songs': [testSong('Two'), testWritten('Four', 'A march'), testSong('One')],
        'model': 'gemma3:4b', 'artwork': testArtwork()
    };
    assert.deepEqual(testUserAlbums(library), [changed, albums[1]]);
    assert.equal(creator.targetStatus('album', album()), 'Writing - 1 of 2 songs');
    await testReply(created, {'review': 'Good', 'changes': []});

    // The album's review isn't written - the album is as it was planned
    assert.equal(await testFail(created), "the album's review");
    assert.deepEqual(testUserAlbums(library), [changed, albums[1]]);
    assert.deepEqual(
        [creator.run, creator.kind, creator.target, creator.mode],
        [null, 'album', {'kind': 'album', 'value': album()}, 'write']
    );
    assert.deepEqual(creator.notice, [
        'gemma3:4b wrote the album Changed (3 songs) - play it, or describe a change.',
        'gemma3:4b did not write song 1 of 2 - the instruments without errors in 3 attempts. Its last error: ' +
            'Required member "voices" missing'
    ]);
    assert.deepEqual(testTasks(creator.tasks), [
        'album.concept done 1', 'album.construction done 1', 'artwork.artwork done 1',
        'song.concept#0 done 1', 'song.instruments#0 failed 3', 'song.construction#0 skipped 0', 'song.writing#0 skipped 0',
        'song.review#0 skipped 0', 'song.revision#0 skipped 0',
        'song.concept#1 done 1', 'song.instruments#1 done 1', 'song.construction#1 done 1', 'song.writing#1 done 1', 'song.review#1 done 1',
        'song.revision#1 skipped 0',
        'album.review failed 3'
    ]);
    assert.deepEqual(creator.songs, ['Faster', 'Four']);

    // An album that's changed isn't stored - its writing needs the album as it was
    assert.deepEqual(storage.calls.filter(([method, key]) => method === 'setItem' && key === storageRun), []);
});


test('Creator, an album that is changed keeps its prompt and its artwork', async () => {
    // A changed album keeps its artwork, and its prompt - a changed song keeps its title, and it's written
    const albums = [{...testAlbum('Album', 'One', 'Two'), 'prompt': 'Sea songs', 'model': 'glm:cloud', 'artwork': testArtwork()}];
    const created = testCreator({albums});
    const {creator, library} = created;
    creator.start({...testWriting, 'target': {'kind': 'album', 'value': albums[0]}});
    assert.deepEqual(creator.written, {'kind': 'album', 'change': true, 'prompt': 'A test song'});
    await testReply(created, {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 1});
    await testReply(created, {'title': 'Changed', 'notes': 'Changed notes', 'songs': [
        {'keep': 1}, {'change': {'song': 2, 'description': 'Slower'}}
    ]});
    assert.deepEqual([creator.songs, creator.run.slots[0].title, creator.run.label], [['Two'], 'Two', 'song 1 of 1 - the concept']);
    await testSongReplies(created, 'Two');
    await testReply(created, {'review': 'Good', 'changes': []});
    await testReply(created, {'notes': 'Final notes', 'order': [1, 2]});
    assert.deepEqual(testUserAlbums(library), [{
        'title': 'Changed', 'notes': 'Final notes', 'songs': [testSong('One'), testWritten('Two', null)], 'model': 'gemma3:4b',
        'artwork': testArtwork(), 'prompt': 'Sea songs'
    }]);
    assert.deepEqual(creator.notice, ['gemma3:4b wrote the album Changed (2 songs) - play it, or describe a change.']);
    assert.deepEqual(testTasks(creator.tasks), [
        'album.concept done 1', 'album.construction done 1',
        'song.concept#0 done 1', 'song.instruments#0 done 1', 'song.construction#0 done 1', 'song.writing#0 done 1', 'song.review#0 done 1',
        'song.revision#0 skipped 0',
        'album.review done 1'
    ]);
});


test('Creator, an album that is not written', async () => {
    // A new album whose concept isn't written is kept, with its prompt, so that it can be written again
    let created = testCreator();
    let {creator, library} = created;
    creator.start({...testWriting, 'kind': 'album'});
    assert.equal(await testFail(created), "the album's concept");
    assert.deepEqual(creator.notice, [
        'gemma3:4b did not write the album\'s concept without errors in 3 attempts. Its last error: Required member "title" missing',
        'The album is kept, with its prompt - regenerate it to try again.'
    ]);
    assert.deepEqual(testTasks(creator.tasks), [
        'album.concept failed 3', 'album.construction skipped 0', 'artwork.artwork skipped 0', 'album.review skipped 0'
    ]);
    assert.deepEqual(testUserAlbums(library), [
        {'title': 'Untitled album', 'notes': '', 'songs': [], 'prompt': 'A test song', 'model': 'gemma3:4b'}
    ]);
    assert.deepEqual(
        [creator.run, creator.kind, creator.target, creator.mode],
        [null, 'album', {'kind': 'album', 'value': library.albums[1].album}, 'regenerate']
    );

    // The album that's kept is written again, from its prompt
    assert.equal(creator.start({'target': creator.target, 'mode': creator.mode, 'model': 'gemma3:4b'}), true);
    assert.equal(creator.run.request, "The album to write: A test song\n\nWrite the album's concept.");
    creator.stop();
    assert.deepEqual(creator.notice, ['Stopped writing.']);
    assert.equal(testUserAlbums(library).length, 1);

    // A new album whose construction isn't written is kept, with its concept's title
    created = testCreator();
    ({creator, library} = created);
    creator.start({...testWriting, 'kind': 'album'});
    await testReply(created, {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 1});
    assert.equal(await testFail(created), "the album's construction");
    assert.deepEqual(testUserAlbums(library), [
        {'title': 'Album', 'notes': 'Songs of the sea', 'songs': [], 'prompt': 'A test song', 'model': 'gemma3:4b'}
    ]);
    assert.equal(creator.mode, 'regenerate');

    // An album none of whose songs are written isn't written - its review is skipped, and it's kept
    created = testCreator();
    ({creator, library} = created);
    creator.start({...testWriting, 'kind': 'album'});
    await testReply(created, {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 1});
    await testReply(created, {'title': 'Sea Songs', 'notes': 'A song', 'songs': [{'new': {'title': 'Shanty', 'description': 'A shanty'}}]});
    await testReply(created, testArtwork());
    assert.equal(creator.targetStatus('album', creator.target.value), 'Writing - 0 of 1 song');
    assert.equal(await testFail(created), 'song 1 of 1 - the concept');
    assert.deepEqual(creator.notice, [
        "gemma3:4b did not write the album's songs.",
        'gemma3:4b did not write song 1 of 1 - the concept without errors in 3 attempts. Its last error: Required member "title" missing',
        "The album has a song that isn't written - continue it to write it."
    ]);
    assert.deepEqual(testTasks(creator.tasks), [
        'album.concept done 1', 'album.construction done 1', 'artwork.artwork done 1',
        'song.concept#0 failed 3', 'song.instruments#0 skipped 0', 'song.construction#0 skipped 0', 'song.writing#0 skipped 0',
        'song.review#0 skipped 0', 'song.revision#0 skipped 0',
        'album.review skipped 0'
    ]);
    assert.deepEqual(testUserAlbums(library), [{
        'title': 'Sea Songs', 'notes': 'A song', 'songs': [], 'prompt': 'A test song', 'model': 'gemma3:4b', 'artwork': testArtwork(),
        ...testUnwritten(['Shanty', 'A shanty'])
    }]);
    assert.deepEqual([creator.run, creator.songs, creator.mode], [null, ['Shanty'], 'continue']);

    // A new album that's stopped isn't kept
    created = testCreator();
    ({creator, library} = created);
    creator.start({...testWriting, 'kind': 'album'});
    assert.equal(library.albums.length, 2);
    creator.stop();
    assert.deepEqual([testUserAlbums(library), creator.target, creator.mode, creator.notice], [[], null, 'write', ['Stopped writing.']]);

    // A new album that was deleted while it was written isn't kept
    created = testCreator();
    ({creator, library} = created);
    creator.start({...testWriting, 'kind': 'album'});
    library.deleteAlbum(creator.target.value);
    assert.equal(await testFail(created), "the album's concept");
    assert.deepEqual([testUserAlbums(library), creator.target, creator.mode], [[], null, 'write']);
    assert.deepEqual(creator.notice, [
        'gemma3:4b did not write the album\'s concept without errors in 3 attempts. Its last error: Required member "title" missing'
    ]);

    // An album that's stopped once it has a song is kept
    created = testCreator();
    ({creator, library} = created);
    creator.start({...testWriting, 'kind': 'album'});
    await testReply(created, {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 1});
    await testReply(created, {'title': 'Sea Songs', 'notes': 'A song', 'songs': [{'new': {'title': 'Shanty', 'description': 'A shanty'}}]});
    await testReply(created, testArtwork());
    await testSongReplies(created, 'Shanty');
    creator.stop();
    assert.deepEqual(testUserAlbums(library), [{
        'title': 'Sea Songs', 'notes': 'A song', 'songs': [testWritten('Shanty', 'A shanty')], 'prompt': 'A test song',
        'model': 'gemma3:4b',
        'artwork': testArtwork()
    }]);
    assert.deepEqual([creator.mode, creator.notice], ['write', ['Stopped writing.']]);

    // A new album that's stopped once it's planned is kept, with the songs that it has yet to have
    created = testCreator();
    ({creator, library} = created);
    creator.start({...testWriting, 'kind': 'album'});
    await testReply(created, {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 2});
    await testReply(created, {'title': 'Sea Songs', 'notes': 'Two songs', 'songs': [
        {'new': {'title': 'One', 'description': 'A shanty'}}, {'new': {'title': 'Two', 'description': 'A waltz'}}
    ]});
    creator.stop();
    assert.deepEqual(testUserAlbums(library), [{
        'title': 'Sea Songs', 'notes': 'Two songs', 'songs': [], 'prompt': 'A test song', 'model': 'gemma3:4b',
        ...testUnwritten(['One', 'A shanty'], ['Two', 'A waltz'])
    }]);
    assert.deepEqual([creator.mode, creator.notice], [
        'continue', ['Stopped writing.', "The album has 2 songs that aren't written - continue it to write them."]
    ]);
});


test('Creator, an album that is continued', async () => {
    // An album whose writing was interrupted - it has a song, and two songs that it has yet to have
    const interrupted = {
        ...testAlbum('Sea Songs', 'One'), 'prompt': 'Songs of the sea, please', ...testUnwritten(['Two', 'A waltz'], ['Three', 'A march'])
    };
    let created = testCreator({'albums': [testAlbum('Other', 'Zero'), interrupted]});
    let {creator, library} = created;
    const {storage} = created;
    const album = () => library.albums[2].album;
    const [one] = interrupted.songs;
    const target = {'kind': 'album', 'value': interrupted};

    // The writing that continues it is its songs that are yet to be written, and its review - it has no description
    assert.equal(creator.select({target, 'mode': 'continue'}), true);
    assert.deepEqual([creator.target, creator.mode], [target, 'continue']);
    const estimate = creator.estimate();
    assert.deepEqual(testTasks(estimate.tasks), [
        'song.concept#1 pending 0', 'song.instruments#1 pending 0', 'song.construction#1 pending 0', 'song.writing#1 pending 0',
        'song.review#1 pending 0', 'song.revision#1 pending 0',
        'song.concept#2 pending 0', 'song.instruments#2 pending 0', 'song.construction#2 pending 0', 'song.writing#2 pending 0',
        'song.review#2 pending 0', 'song.revision#2 pending 0',
        'album.review pending 0'
    ]);
    assert.equal(formatMinutes(estimate.ms), 'about 16 min');
    assert.equal(creator.start({target, 'mode': 'continue', 'model': 'gemma3:4b'}), true);
    assert.deepEqual(testTasks(creator.tasks).slice(0, 2), ['song.concept#1 active 0', 'song.instruments#1 pending 0']);
    assert.deepEqual([creator.run.label, creator.tasks.length], ['song 2 of 3 - the concept', 13]);
    assert.deepEqual(creator.written, {'kind': 'album', 'change': false, 'prompt': 'Songs of the sea, please'});
    assert.deepEqual([creator.songs, creator.prompts], [['One', 'Two', 'Three'], ['One', 'A waltz', 'A march']]);
    assert.equal(creator.targetStatus('album', interrupted), 'Writing - 1 of 3 songs');

    // The songs that it has are its plan's first songs, and the songs that it has yet to have are the plan's other songs
    const albumContext = creator.run.album;
    assert.deepEqual(albumContext, {
        'description': 'Songs of the sea, please',
        'current': null,
        'added': false,
        'title': 'Sea Songs',
        'concept': {'title': 'Sea Songs', 'concept': 'Songs of the sea', 'songs': 3},
        'plan': {'title': 'Sea Songs', 'notes': 'The notes of Sea Songs', 'songs': [
            {'new': {'title': 'One', 'description': 'One'}}, {'new': {'title': 'Two', 'description': 'A waltz'}},
            {'new': {'title': 'Three', 'description': 'A march'}}
        ]}
    });
    assert.deepEqual(creator.run.slots, [
        {
            'description': 'One', 'model': 'gemma3:4b', 'album': albumText(albumContext, 0), 'current': null, 'planSong': 0,
            'title': 'One', 'song': one, 'listed': true
        },
        {
            'description': 'A waltz', 'model': 'gemma3:4b', 'album': albumText(albumContext, 1), 'current': null, 'planSong': 1,
            'title': 'Two'
        },
        {
            'description': 'A march', 'model': 'gemma3:4b', 'album': albumText(albumContext, 2), 'current': null, 'planSong': 2,
            'title': 'Three'
        }
    ]);
    assert.equal(creator.run.request, creator.skill.songRequest('concept', creator.run.slots[1]));
    assert.equal(creator.run.request.includes('The song is song 2 of the 3 songs of the album "Sea Songs".'), true);

    // A song is written - it's the album's, which has one song less to have yet
    await testSongReplies(created, 'Two');
    assert.deepEqual(album(), {
        'title': 'Sea Songs', 'notes': 'The notes of Sea Songs', 'songs': [testSong('One'), testWritten('Two', 'A waltz')],
        'model': 'gemma3:4b', 'prompt': 'Songs of the sea, please', ...testUnwritten(['Three', 'A march'])
    });
    assert.equal(album().songs[0], one);
    assert.deepEqual(creator.target, {'kind': 'album', 'value': album()});
    await testReply(created, {'review': 'Good', 'changes': []});
    assert.equal(creator.run.label, 'song 3 of 3 - the concept');

    // The writing is in progress when the application runs again - it's resumed
    const resumed = testCreator({
        'albums': [testAlbum('Other', 'Zero'), structuredClone(album())], 'items': {[storageRun]: storage.getItem(storageRun)}
    });
    assert.equal(resumed.creator.resume(), true);
    assert.deepEqual([resumed.creator.run.label, resumed.creator.mode], ['song 3 of 3 - the concept', 'continue']);
    assert.equal(resumed.creator.targetStatus('album', resumed.library.albums[2].album), 'Writing - 2 of 3 songs');
    resumed.creator.stop();

    // It's stopped - the album is kept, and its writing can be continued again
    creator.stop();
    assert.deepEqual([creator.mode, creator.notice], [
        'continue', ['Stopped writing.', "The album has a song that isn't written - continue it to write it."]
    ]);
    assert.equal(creator.start({'target': creator.target, 'mode': 'continue', 'model': 'gemma3:4b'}), true);
    assert.deepEqual([creator.run.label, creator.tasks.length], ['song 3 of 3 - the concept', 7]);
    await testSongReplies(created, 'Three');
    assert.equal('unwritten' in album(), false);
    await testReply(created, {'review': 'Good', 'changes': []});

    // The album's review follows its songs - the album is written
    assert.equal(creator.run.label, "the album's review");
    assert.equal(creator.run.request, albumRequest('review', {...creator.run.album, 'songs': album().songs}));
    await testReply(created, {'notes': 'Three songs of the sea', 'order': [3, 1, 2]});
    assert.deepEqual(album(), {
        'title': 'Sea Songs', 'notes': 'Three songs of the sea',
        'songs': [testWritten('Three', 'A march'), testSong('One'), testWritten('Two', 'A waltz')],
        'model': 'gemma3:4b', 'prompt': 'Songs of the sea, please'
    });
    assert.deepEqual([creator.run, creator.mode, creator.notice], [
        null, 'write', ['gemma3:4b wrote the album Sea Songs (3 songs) - play it, or describe a change.']
    ]);

    // An album that has nothing yet to have isn't continued, and neither is a song - they're changed
    assert.equal(creator.select({'target': creator.target, 'mode': 'continue'}), true);
    assert.equal(creator.mode, 'write');
    assert.equal(creator.select({'target': {'kind': 'song', 'value': album().songs[0]}, 'mode': 'continue'}), true);
    assert.equal(creator.mode, 'write');

    // An album that has no prompt is continued from its title - it keeps its artwork, and a song's description is its
    // plan's
    const titled = {
        'title': 'Sea Songs', 'notes': 'Notes', 'songs': [testSong('One')], 'artwork': testArtwork(), ...testUnwritten(['Two', 'A waltz'])
    };
    titled.songs[0].description = 'A shanty';
    created = testCreator({'albums': [titled]});
    ({creator, library} = created);
    creator.start({'target': {'kind': 'album', 'value': titled}, 'mode': 'continue', 'model': 'gemma3:4b'});
    assert.deepEqual([creator.run.album.description, creator.run.album.artwork], ['Sea Songs', testArtwork()]);
    assert.deepEqual(creator.run.album.plan.songs[0], {'new': {'title': 'One', 'description': 'A shanty'}});
    await testSongReplies(created, 'Two');
    assert.deepEqual(library.albums[1].album, {
        'title': 'Sea Songs', 'notes': 'Notes', 'songs': [titled.songs[0], testWritten('Two', 'A waltz')], 'model': 'gemma3:4b',
        'artwork': testArtwork(), 'prompt': 'Sea Songs'
    });
    creator.stop();
    assert.deepEqual([creator.mode, creator.notice], ['write', ['Stopped writing.']]);
});


test('Creator, an album that is written again', async () => {
    // An album is written again, from its prompt - in its place, and as its copy
    for (const mode of ['regenerate', 'duplicate']) {
        const albums = [{...testAlbum('Album', 'One'), 'prompt': 'Sea songs', 'model': 'glm:cloud'}, testAlbum('Other', 'Two')];
        const created = testCreator({albums});
        const {creator, library} = created;
        const ixAlbum = mode === 'regenerate' ? 1 : 2;
        assert.equal(creator.start({'target': {'kind': 'album', 'value': albums[0]}, mode, 'model': 'gemma3:4b'}), true);
        assert.deepEqual(creator.run.album, {
            'description': 'Sea songs', 'current': null, 'added': mode === 'duplicate',
            ...(mode === 'duplicate' ? {'title': 'Album #2'} : {})
        });
        assert.deepEqual(creator.written, {'kind': 'album', 'change': false, 'prompt': 'Sea songs'});
        assert.equal(creator.target.value, library.albums[ixAlbum].album);
        assert.equal(creator.mode, mode === 'regenerate' ? 'regenerate' : 'write');
        assert.equal(library.albums.length, mode === 'regenerate' ? 3 : 4);
        await testReply(created, {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 1});
        await testReply(created, {
            'title': 'Sea Songs', 'notes': 'A song', 'songs': [{'new': {'title': 'Shanty', 'description': 'A shanty'}}]
        });

        // The artwork is drawn before the songs are written - an album that's written again in its place is the album
        // as it was until one of its songs is written, and its copy has its artwork at once
        assert.equal(await testReply(created, testArtwork()), 'the artwork');
        assert.deepEqual(library.albums[ixAlbum].album.artwork ?? null, mode === 'regenerate' ? null : testArtwork());
        assert.equal(library.albums[1].album, albums[0]);
        assert.equal(library.albums[ixAlbum].album.title, mode === 'regenerate' ? 'Album' : 'Album #2');
        await testSongReplies(created, 'Shanty');
        assert.deepEqual(library.albums[ixAlbum].album.artwork, testArtwork());
        assert.equal(creator.targetStatus('album', library.albums[ixAlbum].album), 'Writing - 1 of 1 song');
        await testReply(created, {'review': 'Good', 'changes': []});
        await testReply(created, {'notes': 'One song', 'order': [1]});
        const written = {
            'title': mode === 'regenerate' ? 'Sea Songs' : 'Album #2', 'notes': 'One song', 'songs': [testWritten('Shanty', 'A shanty')],
            'model': 'gemma3:4b', 'prompt': 'Sea songs', 'artwork': testArtwork()
        };
        assert.deepEqual(testUserAlbums(library), mode === 'regenerate' ? [written, albums[1]] : [albums[0], written, albums[1]]);
        assert.deepEqual(
            [creator.run, creator.target, creator.mode],
            [null, {'kind': 'album', 'value': library.albums[ixAlbum].album}, mode === 'regenerate' ? 'regenerate' : 'write']
        );
        assert.deepEqual(creator.notice, [`gemma3:4b wrote the album ${written.title} (1 song) - play it, or describe a change.`]);
    }
});


test('Creator, an artwork that is drawn again', async () => {
    // A song's artwork is drawn again, from its description, which isn't kept
    let albums = [testAlbum('Album', 'One', 'Two')];
    albums[0].songs[1].prompt = 'The first prompt';
    let created = testCreator({albums});
    let {creator, library, storage} = created;
    let target = {'kind': 'song', 'value': albums[0].songs[1]};
    assert.equal(creator.start({target, 'mode': 'artwork', 'model': 'gemma3:4b', 'prompt': ' Blue and gold '}), true);
    assert.deepEqual({...creator.run, 'instructions': null, 'request': null, 'format': null}, {
        'kind': 'artwork', 'description': 'Blue and gold', 'task': 0, 'slots': [], 'album': null, 'failures': [], 'started': 1000,
        'label': 'the artwork', 'instructions': null, 'request': null, 'format': null, 'tokens': 8192, 'attempt': 1, 'text': '',
        'start': 1000,
        'time': 1000, 'progress': 1000, 'stalled': false
    });
    assert.equal(creator.run.instructions, creator.skill.artworkInstructions());
    assert.equal(creator.run.request, artworkRequest(albums[0].songs[1], null, 'Blue and gold'));
    assert.deepEqual(creator.written, {'kind': 'artwork', 'change': false, 'prompt': 'Blue and gold'});
    assert.deepEqual([creator.songs, creator.prompts, testTasks(creator.tasks)], [[], [], ['artwork.artwork active 0']]);
    assert.equal(creator.status().left, 'about 1 min left');
    assert.equal(creator.targetStatus('song', albums[0].songs[1]), 'Writing');
    assert.equal(JSON.parse(storage.getItem(storageRun)).run.description, 'Blue and gold');
    assert.deepEqual(JSON.parse(storage.getItem(storageRun)).target, {'kind': 'song', 'index': 9});

    // The artwork that's drawn is the song's artwork
    assert.equal(await testReply(created, testArtwork()), 'the artwork');
    assert.deepEqual(testUserAlbums(library), [
        {'title': 'Album', 'notes': 'The notes of Album', 'songs': [
            testSong('One'), {...testSong('Two'), 'prompt': 'The first prompt', 'artwork': testArtwork()}
        ]}
    ]);
    assert.deepEqual(
        [creator.run, creator.target, creator.mode, creator.notice],
        [null, target, 'artwork', ['gemma3:4b drew the artwork.']]
    );
    assert.deepEqual(testTasks(creator.tasks), ['artwork.artwork done 1']);
    assert.equal(JSON.parse(storage.getItem('plunk.albums'))[0].songs[1].artwork.shapes.length, 4);

    // An album's artwork that isn't drawn - the album has no artwork
    albums = [testAlbum('Album', 'One', 'Two')];
    created = testCreator({albums});
    ({creator, library, storage} = created);
    target = {'kind': 'album', 'value': albums[0]};
    assert.equal(creator.start({target, 'mode': 'artwork', 'model': 'gemma3:4b'}), true);
    assert.equal(creator.run.request, artworkRequest(albums[0], 'The notes of Album', ''));
    assert.deepEqual(JSON.parse(storage.getItem(storageRun)).target, {'kind': 'album', 'index': 1});
    assert.equal(await testFail(created), 'the artwork');
    assert.deepEqual([creator.run, creator.target, creator.mode], [null, target, 'artwork']);
    assert.deepEqual(creator.notice, [
        'gemma3:4b did not write the artwork without errors in 3 attempts. Its last error: Required member "background" missing'
    ]);
    assert.deepEqual(testTasks(creator.tasks), ['artwork.artwork failed 3']);
    assert.deepEqual(testUserAlbums(library), [testAlbum('Album', 'One', 'Two')]);

    // The song was deleted while its artwork was drawn
    created = testCreator({albums});
    ({creator, library} = created);
    creator.start({'target': {'kind': 'song', 'value': albums[0].songs[1]}, 'mode': 'artwork', 'model': 'gemma3:4b'});
    library.deleteSong(albums[0].songs[1]);
    await testReply(created, testArtwork());
    assert.deepEqual(testUserAlbums(library), [testAlbum('Album', 'One')]);
    assert.deepEqual([creator.run, creator.target, creator.notice], [null, null, ['gemma3:4b drew the artwork.']]);

    // The song was deleted before its artwork was drawn
    created = testCreator({albums});
    ({creator, library, storage} = created);
    creator.start({'target': {'kind': 'song', 'value': albums[0].songs[0]}, 'mode': 'artwork', 'model': 'gemma3:4b'});
    const stored = storage.getItem(storageRun);
    creator.stop();
    library.deleteSong(albums[0].songs[0]);
    created = testCreator({'albums': [testAlbum('Album')], 'items': {[storageRun]: stored}});
    assert.equal(created.creator.resume(), true);
    assert.deepEqual([created.creator.run, created.creator.target, created.creator.notice], [null, null, ['gemma3:4b drew the artwork.']]);
    assert.deepEqual(testTasks(created.creator.tasks), ['artwork.artwork skipped 0']);

    // A new song was deleted while its artwork was drawn
    created = testCreator();
    ({creator, library} = created);
    creator.start(testWriting);
    await testSongReplies(created, 'Song');
    await testReply(created, {'review': 'Good', 'changes': []});
    assert.equal(creator.run.label, 'the artwork');
    library.deleteSong(creator.target.value);
    await testReply(created, testArtwork());
    assert.deepEqual(testUserAlbums(library), [{'title': 'My Songs', 'notes': 'Songs written for Plunk.', 'songs': []}]);
    assert.deepEqual(creator.notice, ['gemma3:4b wrote Song - play it, or describe a change.']);

    // A new song was deleted before its artwork was drawn - its artwork isn't drawn
    created = testCreator();
    ({creator, library} = created);
    creator.start(testWriting);
    await testSongReplies(created, 'Song');
    library.deleteSong(creator.target.value);
    await testReply(created, {'review': 'Good', 'changes': []});
    assert.deepEqual(testTasks(creator.tasks), [...testSongTasks.slice(0, 6), 'artwork.artwork skipped 0']);
    assert.deepEqual([creator.run, creator.target], [null, null]);

    // A new song was deleted while it was reviewed - its revision is added
    created = testCreator();
    ({creator, library, storage} = created);
    creator.start(testWriting);
    await testSongReplies(created, 'Song');
    assert.deepEqual(JSON.parse(storage.getItem(storageRun)).run.slots.map((slot) => slot.songIndex), [8]);
    library.deleteSong(creator.target.value);
    assert.equal(creator.target, null);
    await testReply(created, {'review': 'Plain', 'changes': [{'section': 'verse', 'voice': 'drums', 'change': 'Add a fill'}]});
    assert.deepEqual(JSON.parse(storage.getItem(storageRun)).run.slots.map((slot) => slot.songIndex), [null]);
    assert.equal(JSON.parse(storage.getItem(storageRun)).target, null);
    await testReply(created, {'sections': {'verse': {'bars': 1, 'parts': {}, 'drums': testSkillWriting().sections.verse.drums}}});
    assert.deepEqual(testUserAlbums(library), [{'title': 'My Songs', 'notes': 'Songs written for Plunk.', 'songs': [
        testWritten('Song', 'A test song')
    ]}]);
    assert.deepEqual([creator.target, creator.run.label], [{'kind': 'song', 'value': library.albums[1].album.songs[0]}, 'the artwork']);
    creator.stop();
});


test('Creator.resume', async () => {
    // A song is being written - it's written, and its review is asked for, when the page is closed
    let created = testCreator();
    let {creator, library, storage} = created;
    creator.start(testWriting);
    await testSongReplies(created, 'Song');
    const storedJSON = storage.getItem(storageRun);
    const stored = JSON.parse(storedJSON);
    assert.equal(stored.version, createRunVersion);
    assert.deepEqual(stored.target, {'kind': 'song', 'index': 8});
    assert.equal(stored.run.task, 4);
    const [slot] = stored.run.slots;
    assert.deepEqual([slot.songIndex, slot.listed, 'song' in slot], [8, true, false]);
    assert.deepEqual(stored.tasks[3], {
        'skill': 'song', 'step': 'writing', 'slot': 0, 'status': 'done', 'ms': 0, 'replies': [{'text': '', 'errors': []}]
    });
    const albums = testUserAlbums(library);
    creator.stop();

    // The page is loaded again - the writing that was in progress is loaded
    created = testCreator({albums, 'items': {[storageRun]: storedJSON}, 'now': 5000});
    ({creator, library, storage} = created);
    assert.deepEqual(creator.stored, stored);
    assert.equal(creator.run, null);

    // Ollama is running - the writing is resumed. The task that was being done is done again, and the song that was
    // written is the library's.
    assert.equal(creator.resume(), true);
    const {run} = creator;
    const context = {...testSkillContext('Song'), 'song': testWritten('Song', 'A test song')};
    assert.equal(creator.stored, null);
    assert.deepEqual([run.task, run.label, run.attempt, run.start], [4, 'the review', 1, 5000]);
    assert.equal(run.request, creator.skill.songRequest('review', context));
    assert.equal(run.slots[0].song, albums[0].songs[0]);
    assert.deepEqual(
        [creator.kind, creator.target, creator.mode, creator.model, creator.songs, creator.prompts],
        ['song', {'kind': 'song', 'value': albums[0].songs[0]}, 'write', 'gemma3:4b', ['Song'], ['A test song']]
    );
    assert.equal(creator.target.value, albums[0].songs[0]);
    assert.deepEqual(creator.written, {'kind': 'song', 'change': false, 'prompt': 'A test song'});
    assert.deepEqual(creator.tasks.map((task) => task.status), ['done', 'done', 'done', 'done', 'active', 'pending', 'pending']);
    assert.equal(created.ollama.chats.length, 1);

    // A writing isn't resumed while a model is writing, and there's nothing more to resume
    assert.equal(creator.resume(), false);

    // The song is finished - the stored writing is removed
    await testReply(created, {'review': 'Good', 'changes': []});
    await testReply(created, testArtwork());
    assert.equal(storage.getItem(storageRun), null);
    assert.deepEqual(testUserAlbums(library), [
        {'title': 'My Songs', 'notes': 'Songs written for Plunk.', 'songs': [testWritten('Song', 'A test song', true)]}
    ]);
    assert.equal(creator.resume(), false);

    // The song that was written, and the target, aren't the library's any more - the song wasn't written, and the
    // writing ends
    created = testCreator({'items': {[storageRun]: storedJSON}, 'now': 5000});
    ({creator, storage} = created);
    assert.equal(creator.resume(), true);
    assert.deepEqual(
        [creator.run, creator.target, creator.notice],
        [null, null, ["A song that was written is no longer one of the library's songs."]]
    );
    assert.deepEqual(creator.tasks.map((task) => task.status), ['done', 'done', 'done', 'done', 'skipped', 'skipped', 'skipped']);
    assert.equal(storage.getItem(storageRun), null);
    await creator.wait();

    // A writing isn't resumed while a model is writing
    created = testCreator({'items': {[storageRun]: storedJSON}});
    ({creator} = created);
    creator.start(testWriting);
    assert.equal(creator.resume(), false);
    assert.equal(creator.stored, null);
    assert.equal(creator.run.label, 'the concept');
    creator.stop();
    assert.equal(creator.resume(), false);

    // A new song whose concept was asked for is resumed - it has no target
    created = testCreator();
    ({creator, storage} = created);
    creator.start(testWriting);
    const storedConcept = storage.getItem(storageRun);
    creator.stop();
    created = testCreator({'items': {[storageRun]: storedConcept}});
    ({creator} = created);
    assert.equal(creator.resume(), true);
    assert.deepEqual([creator.target, creator.run.label, creator.run.task, creator.songs], [null, 'the concept', 0, [null]]);
    assert.deepEqual(testTasks(creator.tasks).slice(0, 2), ['song.concept#0 active 0', 'song.instruments#0 pending 0']);
    creator.stop();

    // What's stored isn't a writing, or another version stored it
    const notStored = [
        '{', '[1, 2]', 'null', '{"version": 0, "run": {}, "tasks": []}', `{"version": ${createRunVersion + 1}, "run": {}, "tasks": []}`,
        `{"version": ${createRunVersion}, "run": [], "tasks": []}`, `{"version": ${createRunVersion}, "run": {}}`
    ];
    for (const item of notStored) {
        created = testCreator({'items': {[storageRun]: item}});
        assert.equal(created.creator.stored, null, item);
        assert.equal(created.creator.resume(), false);
    }
});


test('Creator.resume, an album', async () => {
    // A new album is being written - its first song is written, and its second song's concept is asked for
    let created = testCreator({'albums': [testAlbum('Other', 'Zero')]});
    let {creator, library} = created;
    const {storage} = created;
    creator.start({...testWriting, 'kind': 'album'});
    const plan = {'title': 'Sea Songs', 'notes': 'Two songs', 'songs': [
        {'new': {'title': 'One', 'description': 'A shanty'}}, {'new': {'title': 'Two', 'description': 'A waltz'}}
    ]};
    await testReply(created, {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 2});
    await testReply(created, plan);
    await testReply(created, testArtwork());
    await testSongReplies(created, 'One');
    await testReply(created, {'review': 'Good', 'changes': []});
    assert.equal(creator.run.label, 'song 2 of 2 - the concept');
    const storedJSON = storage.getItem(storageRun);
    const stored = JSON.parse(storedJSON);
    assert.deepEqual(stored.target, {'kind': 'album', 'index': 2});
    assert.deepEqual(stored.run.album, {
        'description': 'A test song', 'current': null, 'added': true,
        'concept': {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 2},
        plan, 'artwork': testArtwork()
    });
    assert.deepEqual(
        stored.run.slots.map((slot) => [slot.songIndex ?? null, slot.listed ?? false, slot.title]),
        [[9, true, 'One'], [null, false, 'Two']]
    );
    const albums = testUserAlbums(library);
    creator.stop();

    // The writing is resumed - the album is the target, and its song that was written is its song
    created = testCreator({albums, 'items': {[storageRun]: storedJSON}});
    ({creator, library} = created);
    assert.equal(creator.resume(), true);
    assert.deepEqual([creator.kind, creator.target, creator.mode], ['album', {'kind': 'album', 'value': albums[1]}, 'write']);
    assert.equal(creator.target.value, albums[1]);
    assert.equal(creator.run.slots[0].song, albums[1].songs[0]);
    assert.equal(creator.run.label, 'song 2 of 2 - the concept');
    assert.equal(creator.targetStatus('album', albums[1]), 'Writing - 1 of 2 songs');
    await testSongReplies(created, 'Two');
    await testReply(created, {'review': 'Good', 'changes': []});
    assert.equal(creator.run.label, "the album's review");
    await testReply(created, {'notes': 'Both songs', 'order': [2, 1]});
    assert.deepEqual(testUserAlbums(library), [albums[0], {
        'title': 'Sea Songs', 'notes': 'Both songs', 'songs': [testWritten('Two', 'A waltz'), testWritten('One', 'A shanty')],
        'model': 'gemma3:4b', 'artwork': testArtwork(), 'prompt': 'A test song'
    }]);
    assert.deepEqual(creator.notice, ['gemma3:4b wrote the album Sea Songs (2 songs) - play it, or describe a change.']);

    // The album isn't one of the library's any more - it's added, without the song that was written
    created = testCreator({'items': {[storageRun]: storedJSON}});
    ({creator, library} = created);
    assert.equal(creator.resume(), true);
    assert.deepEqual([creator.target, creator.run.failures], [null, ["A song that was written is no longer one of the library's songs."]]);
    assert.deepEqual(creator.tasks.slice(3, 9).map((task) => task.status), ['done', 'done', 'done', 'done', 'done', 'skipped']);
    await testSongReplies(created, 'Two');
    assert.deepEqual(testUserAlbums(library), [{
        'title': 'Sea Songs', 'notes': 'Two songs', 'songs': [testWritten('Two', 'A waltz')], 'model': 'gemma3:4b',
        'artwork': testArtwork(),
        'prompt': 'A test song',
        ...testUnwritten(['One', 'A shanty'])
    }]);
    assert.equal(creator.target.value, library.albums[1].album);
    creator.stop();
});


test('Creator, the timings of a writing', async () => {
    // The writing ends - the model's timings are the average of what they were and the times its done tasks took
    const timings = {'gemma3:4b': {'song.concept': 20000}, 'glm:cloud': {'song.concept': 4000}};
    let created = testCreator({'items': {[storageTimings]: JSON.stringify(timings)}});
    let {creator, storage, clock} = created;
    const {ollama} = created;
    const context = testSkillContext('Song');
    creator.start(testWriting);
    clock.now += 30000;
    await testReply(created, context.concept);
    clock.now += 50001;
    await testReply(created, context.instruments);
    await testReply(created, context.construction);
    clock.now += 90000;
    await ollama.fail('Ollama did not respond');
    const timed = {'gemma3:4b': {'song.concept': 25000, 'song.instruments': 50001}, 'glm:cloud': {'song.concept': 4000}};
    assert.deepEqual(creator.timings, timed);
    assert.equal(storage.getItem(storageTimings), JSON.stringify(timed));
    assert.deepEqual(creator.tasks.map((task) => task.ms), [30000, 50001, 0, 90000, null, null, null]);
    assert.deepEqual(testTasks(creator.tasks), [
        'song.concept#0 done 1', 'song.instruments#0 done 1', 'song.construction#0 done 1', 'song.writing#0 failed 1',
        'song.review#0 skipped 0', 'song.revision#0 skipped 0', 'artwork.artwork skipped 0'
    ]);

    // The model's first timings - the estimates of the steps to come are scaled by how the model is doing
    created = testCreator();
    ({creator, storage, clock} = created);
    creator.start({...testWriting, 'model': 'glm:cloud'});
    assert.equal(creator.status().remainingMs, 87000);
    clock.now += 10000;
    await testReply(created, context.concept);
    assert.equal(creator.factor(creator.tasks, 'glm:cloud'), 2);
    assert.deepEqual(creator.status(), {
        'text': 'glm:cloud is writing the instruments', 'remainingMs': 164000, 'left': 'about 3 min left', 'progress': 10000 / 174000
    });
    creator.stop();
    assert.deepEqual(creator.timings, {'glm:cloud': {'song.concept': 10000}});
    assert.equal(storage.getItem(storageTimings), '{"glm:cloud":{"song.concept":10000}}');
});


test('Creator, the repairs of a writing', async () => {
    // A reply is repaired before it's validated - a song's notes whose JSON has text around it, and whose last closing
    // brace is missing
    const created = testCreator({'items': {[storageRepairs]: JSON.stringify({'gemma3:4b': {'replies': 9, 'braces': 2}})}});
    const {creator, library, ollama, storage} = created;
    creator.start(testWriting);
    const context = testSkillContext('Song');
    await testReply(created, context.concept);
    await testReply(created, context.instruments);
    await testReply(created, context.construction);
    const writing = JSON.stringify(testSkillWriting()).slice(0, -1);
    await ollama.reply(`\`\`\`json\n${writing}\n\`\`\``);
    assert.deepEqual(creator.tasks[3], {
        'skill': 'song',
        'step': 'writing',
        'slot': 0,
        'status': 'done',
        'ms': 0,
        'replies': [{'text': `\`\`\`json\n${writing}\n\`\`\``, 'errors': [], 'repairs': ['text', 'braces']}]
    });
    await testReply(created, {'review': 'Good', 'changes': []});
    await testReply(created, testArtwork());

    // The model's repairs are counted, and stored
    const repaired = {'gemma3:4b': {'replies': 15, 'braces': 3, 'text': 1}};
    assert.deepEqual(creator.repairs, repaired);
    assert.deepEqual(testUserAlbums(library)[0].songs, [testWritten('Song', 'A test song', true)]);
    assert.deepEqual(storage.calls.filter(([, key]) => key === storageRepairs), [['setItem', storageRepairs, JSON.stringify(repaired)]]);
});


test('Creator.stop', async () => {
    // The model is stopped - its step is stopped, and the steps that follow are skipped
    const created = testCreator();
    const {creator, library, ollama, storage, clock} = created;
    creator.stop();
    assert.deepEqual([creator.notice, clock.changes], [null, 0]);
    creator.start(testWriting);
    ollama.write('{"title": "So');
    storage.calls.length = 0;
    clock.now = 4000;
    creator.stop();
    assert.deepEqual(creator.tasks, [
        {'skill': 'song', 'step': 'concept', 'slot': 0, 'status': 'stopped', 'ms': 3000, 'replies': [
            {'text': '{"title": "So', 'errors': ['The model was stopped']}
        ]},
        ...testTasksNew('song', 'skipped', 'skipped', 'skipped', 'skipped', 'skipped', 'skipped', 'skipped').slice(1)
    ]);
    assert.deepEqual([creator.run, creator.notice, creator.songs, creator.target], [null, ['Stopped writing.'], [null], null]);
    assert.deepEqual(creator.repairs, {'gemma3:4b': {'replies': 1}});
    assert.deepEqual(storage.calls, [['setItem', storageRepairs, '{"gemma3:4b":{"replies":1}}'], ['removeItem', storageRun]]);
    assert.equal(ollama.chats[0].signal.aborted, true);
    assert.deepEqual(clock.timers, []);

    // The model's chat is done - nothing more is written
    await creator.wait();
    await testFlush();
    assert.deepEqual([creator.run, ollama.chats.length, creator.tasks[0].replies.length, testUserAlbums(library)], [null, 1, 1, []]);
    assert.equal(clock.changes, 2);

    // A writing that's stopped, and another that's started before the first's chat is done
    creator.start(testWriting);
    creator.stop();
    creator.start({'model': 'glm:cloud', 'prompt': 'Another song'});
    await testFlush();
    assert.deepEqual([creator.run.label, creator.run.slots[0].description, creator.model], ['the concept', 'Another song', 'glm:cloud']);
    assert.deepEqual(testTasks(creator.tasks).slice(0, 2), ['song.concept#0 active 0', 'song.instruments#0 pending 0']);
    assert.equal(ollama.chats.length, 3);
    await testReply(created, testSkillContext('Song').concept);
    assert.equal(creator.run.label, 'the instruments');
    creator.stop();
});


test('Creator.status', async () => {
    // No model is writing - there's no status
    let created = testCreator();
    let {creator, clock} = created;
    assert.equal(clock.changes, 0);
    assert.equal(creator.status(), null);

    // A model is writing an album that isn't planned - its number of songs is a guess, the album's as it is, or its
    // concept's
    creator.start({'kind': 'album', 'model': 'glm:cloud', 'prompt': 'Songs'});
    assert.deepEqual(creator.status(), {
        'text': "glm:cloud is writing the album's concept", 'remainingMs': 341000, 'left': 'about 6 min left', 'progress': 0
    });
    creator.stop();
    const albums = [testAlbum('Album', 'One', 'Two', 'Three')];
    created = testCreator({albums});
    ({creator} = created);
    creator.start({'target': {'kind': 'album', 'value': albums[0]}, 'model': 'glm:cloud', 'prompt': 'Songs'});
    assert.deepEqual([creator.status().remainingMs, creator.status().left], [264000, 'about 4 min left']);
    await testReply(created, {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 2});
    assert.deepEqual([creator.status().remainingMs, creator.status().left], [182000, 'about 3 min left']);

    // The album is planned - the time that's left is its tasks'
    await testReply(created, {
        'title': 'Changed', 'notes': 'Changed notes', 'songs': [{'keep': 1}, {'new': {'title': 'Four', 'description': 'A march'}}]
    });
    assert.deepEqual([creator.status().text, creator.status().remainingMs], ['glm:cloud is writing the artwork', 10000 + 77000 + 8000]);
    creator.stop();

    // A model's last step is taking longer than its estimate
    created = testCreator();
    ({creator, clock} = created);
    creator.start({...testWriting, 'model': 'glm:cloud'});
    await testSongReplies(created, 'Song');
    await testReply(created, {'review': 'Plain', 'changes': [{'section': 'verse', 'voice': 'lead', 'change': 'Vary the tune'}]});
    clock.now = 500000;
    assert.deepEqual(creator.status(), {
        'text': 'glm:cloud is writing the revision', 'remainingMs': 10000, 'left': 'less than a minute left', 'progress': 499000 / 509000
    });
    creator.stop();
});
