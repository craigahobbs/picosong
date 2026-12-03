// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {createElements, createPanelElements, createStatusElements, modelsElements, promptElements} from '../lib/viewCreate.js';
import {elementsText, findElements} from '../lib/elements.js';
import {testAlbum, testArtwork} from './util.js';
import {testCreator, testModels} from './utilCreate.js';
import {strict as assert} from 'node:assert';
import {tasksNew} from '../lib/create.js';
import test from 'node:test';


// Create a mock application - a writing engine, with a library of the built-in album and the user's albums, and a mock
// Ollama. Its "calls" are the calls of its methods, and of its player's.
function mockApp({albums = [], state = {}, inputs = {}, models = {}} = {}) {
    const {creator, library, ollama, clock} = testCreator({albums});
    Object.assign(ollama, {'version': '0.40.1'});
    const calls = [];
    const titles = (arg) => (Array.isArray(arg) ? arg.map((item) => item.title) : arg);
    const record = (name) => (...args) => calls.push([name, ...args.map(titles)]);
    return {
        calls,
        clock,
        creator,
        library,
        ollama,
        'state': {'taskOpen': null, 'notice': null, 'promptKind': 'song', ...state},
        'models': {'available': null, 'confirm': null, 'notice': null, 'pull': null, ...models},
        'player': {'play': record('player.play'), 'playSongs': record('player.playSongs')},
        'input': (id, value) => inputs[id] ?? value,
        ...Object.fromEntries([
            'setState', 'setModels', 'onInput', 'onCreateKind', 'onCreate', 'render', 'onModelsList', 'onModelsDownload', 'onModelsStop',
            'onModelsDelete', 'onPrompt'
        ].map((name) => [name, record(name)]))
    };
}


// Get the texts of the element models of a class
function classTexts(elements, className) {
    return findElements(elements, 'class', className).map((element) => elementsText(element));
}


// Get the rows of the element models' steps tables - each row's cells' texts
function stepsRows(elements) {
    return findElements(elements, 'class', 'steps').flatMap((table) => table.elem.map(
        (row) => [row.elem].flat().map((cell) => elementsText(cell))
    ));
}


// Click the element models of a class that have a text
function click(elements, className, text) {
    for (const element of findElements(elements, 'class', className).filter((found) => elementsText(found) === text)) {
        element.on.click();
    }
}


// Start a mock writing - the engine's run is a task of its tasks
function mockRun(app, kind, run = {}) {
    const {creator} = app;
    creator.model = 'gemma3:4b';
    creator.tasks = tasksNew(kind, true);
    creator.tasks[0].status = 'active';
    creator.written = {kind, 'change': false, 'prompt': 'A test song'};
    creator.run = {
        kind, 'task': 0, 'slots': [], 'album': null, 'failures': [], 'started': 1000, 'label': 'the concept', 'attempt': 1, 'text': '',
        'start': 1000, 'progress': 1000, ...run
    };
}


test('createElements, a new song', () => {
    // A new song - the model is the first model on this computer, and the steps are the steps to come, with their
    // estimated times
    const app = mockApp();
    const elements = createElements(app);
    assert.deepEqual(classTexts(elements, 'heading'), ['Create a song', 'The steps']);
    assert.deepEqual(classTexts(elements, 'button button-small button-selected'), ['New song']);
    assert.deepEqual(classTexts(elements, 'button button-small'), ['New album']);
    assert.deepEqual(classTexts(elements, 'text'), [
        'Describe the song, and a model writes it, a step at a time. With gemma3:4b, a song takes about 9 min.'
    ]);
    const [select] = findElements(elements, 'id', 'plunk-model');
    assert.deepEqual(select.elem.map((option) => [option.attr.value, option.attr.selected, elementsText(option)]), [
        ['gemma3:4b', '', 'gemma3:4b (3.0 GB)'], ['glm:cloud', null, 'glm:cloud (cloud)']
    ]);
    const [prompt] = findElements(elements, 'id', 'plunk-prompt');
    assert.equal(prompt.attr.placeholder, "The song's genre, mood, tempo, and instruments");
    assert.equal(elementsText(prompt), '');
    assert.deepEqual(classTexts(elements, 'button button-primary'), ['Write']);
    assert.deepEqual(stepsRows(elements), [
        ['Concept', '', 'about 0:30'], ['Instruments', '', 'about 0:36'], ['Rough construction', '', 'about 0:48'],
        ['Writing', '', 'about 2:30'], ['Review', '', 'about 0:48'], ['Revision', '', 'about 2:30'], ['Artwork', '', 'about 1:00']
    ]);
    assert.equal(findElements(elements, 'class', 'notice').length, 0);

    // The form's handlers
    select.on.change({'target': {'value': 'glm:cloud'}});
    assert.equal(app.creator.model, 'glm:cloud');
    prompt.on.input({'target': 'the prompt'});
    click(elements, 'button button-primary', 'Write');
    click(elements, 'button button-small', 'New album');
    click(elements, 'button button-small button-selected', 'New song');
    assert.deepEqual(app.calls, [
        ['onInput', 'the prompt'], ['onCreate', 'gemma3:4b'], ['onCreateKind', 'album'], ['onCreateKind', 'song']
    ]);

    // The model that last wrote is the model - what's typed is kept, and a cloud model's times are its own
    const typed = mockApp({'inputs': {'plunk-prompt': 'A waltz'}});
    typed.creator.model = 'glm:cloud';
    typed.creator.repairs = {'glm:cloud': {'replies': 9, 'braces': 2}, 'gemma3:4b': {'replies': 3}};
    const typedElements = createElements(typed);
    assert.equal(elementsText(findElements(typedElements, 'id', 'plunk-prompt')), 'A waltz');
    assert.equal(findElements(typedElements, 'id', 'plunk-model')[0].elem[1].attr.selected, '');
    assert.equal(classTexts(typedElements, 'text')[0].endsWith('With glm:cloud, a song takes about 1 min.'), true);
    assert.deepEqual(classTexts(typedElements, 'written'), ['Repairs of the replies of glm:cloud (9): missing closing braces (2)']);
    click(typedElements, 'button button-primary', 'Write');
    assert.deepEqual(typed.calls, [['onCreate', 'glm:cloud']]);
    typed.creator.model = 'gemma3:4b';
    assert.deepEqual(classTexts(createElements(typed), 'written'), ['Repairs of the replies of gemma3:4b (3): none']);

    // A model that isn't one of Ollama's any more isn't the model - and Ollama may have only cloud models
    typed.creator.model = 'deleted:1b';
    assert.equal(findElements(createElements(typed), 'id', 'plunk-model')[0].elem[0].attr.selected, '');
    typed.ollama.models = testModels.filter((model) => model.cloud);
    assert.equal(classTexts(createElements(typed), 'text')[0].endsWith('With glm:cloud, a song takes about 1 min.'), true);

    // Ollama's models aren't listed yet, or it has no chat models
    typed.ollama.models = null;
    assert.deepEqual(classTexts(createElements(typed), 'text'), ['Listing the models...']);
    typed.ollama.models = testModels.filter((model) => !model.chat);
    assert.deepEqual(classTexts(createElements(typed), 'text'), ['Ollama has no chat models - download one in "Models".']);
});


test('createElements, the prompt', () => {
    // A new song's prompt is copied, for another model to write it - there's a notice
    const app = mockApp({'state': {'notice': 'A notice'}});
    const elements = createElements(app);
    assert.deepEqual(classTexts(elements, 'notice'), ['A notice']);
    assert.deepEqual(classTexts(elements, 'written prompt-hint'), [
        'Or have another model write the song. "Copy prompt" copies a prompt that has all that a model needs to write it - paste it ' +
            'into a chat with the model, copy the model\'s reply, and paste it in the library (or save it as a ".md" file, and ' +
            'load the file). "Copy short prompt" is for a model that can read the song-writing skill from the web ' +
            '(https://craigahobbs.github.io/plunk/SKILL.md).'
    ]);
    assert.deepEqual(classTexts(elements, 'button button-small button-copy'), ['Copy prompt', 'Copy short prompt']);
    click(elements, 'button button-small button-copy', 'Copy prompt');
    click(elements, 'button button-small button-copy', 'Copy short prompt');
    assert.deepEqual(app.calls, [['onPrompt', false], ['onPrompt', true]]);

    // A song or an album that's changed has none
    const changed = mockApp({'albums': [testAlbum('Album', 'Three')]});
    changed.creator.select({'target': {'kind': 'album', 'value': changed.library.albums[1].album}});
    assert.deepEqual(classTexts(createElements(changed), 'button button-small button-copy'), []);
});


test('promptElements', () => {
    // Ollama isn't running - a song is described, and its prompt is copied
    const app = mockApp({'inputs': {'plunk-prompt': 'A waltz'}});
    const elements = promptElements(app);
    assert.deepEqual(classTexts(elements, 'heading'), ['Create a song']);
    assert.deepEqual(classTexts(elements, 'button button-small button-selected'), ['New song']);
    assert.deepEqual(classTexts(elements, 'button button-small'), ['New album']);
    assert.deepEqual(classTexts(elements, 'notice'), []);
    assert.deepEqual(classTexts(elements, 'text'), [
        "Ollama isn't running on this computer, so Plunk can't write the song itself - describe it, and have another model write it."
    ]);
    const [prompt] = findElements(elements, 'id', 'plunk-prompt');
    assert.equal(prompt.attr.placeholder, "The song's genre, mood, tempo, and instruments");
    assert.equal(elementsText(prompt), 'A waltz');
    assert.equal(classTexts(elements, 'written prompt-hint')[0].startsWith('"Copy prompt" copies a prompt that has all'), true);
    prompt.on.input({'target': 'the prompt'});
    click(elements, 'button button-small', 'New album');
    click(elements, 'button button-small button-selected', 'New song');
    click(elements, 'button button-small button-copy', 'Copy prompt');
    click(elements, 'button button-small button-copy', 'Copy short prompt');
    assert.deepEqual(app.calls, [
        ['onInput', 'the prompt'], ['setState', {'promptKind': 'album', 'notice': null}],
        ['setState', {'promptKind': 'song', 'notice': null}], ['onPrompt', false], ['onPrompt', true]
    ]);

    // An album, and a notice
    const album = mockApp({'state': {'promptKind': 'album', 'notice': 'A notice'}});
    const albumElements = promptElements(album);
    assert.deepEqual(classTexts(albumElements, 'heading'), ['Create an album']);
    assert.deepEqual(classTexts(albumElements, 'button button-small button-selected'), ['New album']);
    assert.deepEqual(classTexts(albumElements, 'notice'), ['A notice']);
    assert.equal(
        findElements(albumElements, 'id', 'plunk-prompt')[0].attr.placeholder, "The album's theme, its genres, and how many songs it has"
    );
    assert.equal(classTexts(albumElements, 'text')[0].includes("can't write the album itself"), true);
});


test('createElements, a new album', () => {
    const app = mockApp();
    app.creator.select({'kind': 'album'});
    app.creator.notice = ['Describe the album first.'];
    const elements = createElements(app);
    assert.deepEqual(classTexts(elements, 'heading'), ['Create an album', 'The steps']);
    assert.deepEqual(classTexts(elements, 'button button-small button-selected'), ['New album']);
    assert.deepEqual(classTexts(elements, 'notice-line'), ['Describe the album first.']);
    assert.equal(classTexts(elements, 'text')[0], 'Describe the album, and a model writes it, a step at a time. With gemma3:4b, an album ' +
        'takes about 34 min.');
    assert.equal(
        findElements(elements, 'id', 'plunk-prompt')[0].attr.placeholder, "The album's theme, its genres, and how many songs it has"
    );
    assert.deepEqual(stepsRows(elements), [
        ['Album concept', '', 'about 0:30'], ['Album construction', '', 'about 1:00'], ['Artwork', '', 'about 1:00'],
        ['Each song', 'Planned by the album construction', 'about 7:42'], ['Album review', '', 'about 0:48']
    ]);
});


test('createElements, a song to change', () => {
    const album = testAlbum('Album', 'Three', 'Four');
    Object.assign(album.songs[1], {'prompt': 'A shanty', 'model': 'gemma3:4b', 'artwork': testArtwork()});
    const app = mockApp({'albums': [album]});
    const {song} = app.library.songs.at(-1);
    const target = {'kind': 'song', 'value': song};

    // Change a song - it can be played, and its album opened (with its details)
    app.creator.select({target});
    const elements = createElements(app);
    assert.deepEqual(classTexts(elements, 'heading'), ['Change Four', 'The steps']);
    assert.deepEqual(classTexts(elements, 'button button-small'), ['Play', 'Open album', 'New song', 'New album']);
    assert.equal(
        findElements(elements, 'class', 'button button-small')[1].attr.href, `#album=1&song=${app.library.songs.length - 1}&view=album`
    );
    assert.equal(findElements(elements, 'class', 'artwork create-artwork').length, 1);
    assert.deepEqual(classTexts(elements, 'written'), ['Its prompt: A shanty']);
    assert.equal(classTexts(elements, 'text')[0].startsWith('Describe the change, and a model writes it, a step at a time.'), true);
    assert.equal(findElements(elements, 'id', 'plunk-prompt')[0].attr.placeholder, 'How should the song change?');
    assert.deepEqual(classTexts(elements, 'button button-primary'), ['Rewrite']);
    assert.equal(stepsRows(elements).length, 6);
    click(elements, 'button button-small', 'Play');
    assert.deepEqual(app.calls, [['player.play', song]]);

    // Write it again, in its place - it has no description
    app.creator.select({target, 'mode': 'regenerate'});
    const regenerate = createElements(app);
    assert.deepEqual(classTexts(regenerate, 'heading'), ['Regenerate Four', 'The steps']);
    assert.equal(classTexts(regenerate, 'text')[0].startsWith(
        'A model writes the song again, from its prompt - what it writes replaces the song. With gemma3:4b, a song takes'
    ), true);
    assert.equal(findElements(regenerate, 'id', 'plunk-prompt').length, 0);
    assert.deepEqual(classTexts(regenerate, 'button button-primary'), ['Regenerate']);
    assert.equal(stepsRows(regenerate).length, 7);

    // Write it again, as its copy
    app.creator.select({target, 'mode': 'duplicate'});
    const duplicate = createElements(app);
    assert.deepEqual(classTexts(duplicate, 'heading'), ['Duplicate Four', 'The steps']);
    assert.equal(classTexts(duplicate, 'text')[0].startsWith(
        'A model writes the song again, from its prompt, as a new song that follows it in its album. With gemma3:4b'
    ), true);
    assert.deepEqual(classTexts(duplicate, 'button button-primary'), ['Duplicate']);

    // Draw its artwork again
    app.creator.select({target, 'mode': 'artwork'});
    const artwork = createElements(app);
    assert.deepEqual(classTexts(artwork, 'heading'), ['Artwork of Four', 'The steps']);
    assert.equal(classTexts(artwork, 'text')[0], 'A model draws the artwork again. Describe the artwork, if you like - the description ' +
        "isn't kept. With gemma3:4b, it takes about 1 min.");
    assert.equal(findElements(artwork, 'id', 'plunk-prompt')[0].attr.placeholder, 'What should the artwork look like? (optional)');
    assert.deepEqual(classTexts(artwork, 'button button-primary'), ['Draw']);
    assert.deepEqual(stepsRows(artwork), [['Artwork', '', 'about 1:00']]);
});


test('createElements, an album to change', () => {
    const app = mockApp({'albums': [{...testAlbum('Album', 'Three', 'Four'), 'prompt': 'Sea songs'}]});
    const [, {album}] = app.library.albums;
    const target = {'kind': 'album', 'value': album};

    // Change an album - it has no artwork, so its artwork is drawn
    app.creator.select({target});
    const elements = createElements(app);
    assert.deepEqual(classTexts(elements, 'heading'), ['Change the album Album', 'The steps']);
    assert.equal(findElements(elements, 'class', 'button button-small')[1].attr.href, '#album=1&view=album');
    assert.equal(findElements(elements, 'class', 'artwork create-artwork').length, 0);
    assert.equal(findElements(elements, 'id', 'plunk-prompt')[0].attr.placeholder, 'How should the album change?');
    click(elements, 'button button-small', 'Play');
    assert.deepEqual(app.calls, [['player.playSongs', ['Three', 'Four']]]);

    // Write it again - in its place, and as its copy - and draw its artwork again
    app.creator.select({target, 'mode': 'regenerate'});
    assert.deepEqual(classTexts(createElements(app), 'heading'), ['Regenerate the album Album', 'The steps']);
    assert.equal(classTexts(createElements(app), 'text')[0].startsWith(
        'A model writes the album again, from its prompt - what it writes replaces the album. With gemma3:4b, an album takes'
    ), true);
    app.creator.select({target, 'mode': 'duplicate'});
    assert.equal(classTexts(createElements(app), 'text')[0].startsWith(
        'A model writes the album again, from its prompt, as a new album that follows it. With gemma3:4b, an album takes'
    ), true);
    app.creator.select({target, 'mode': 'artwork'});
    assert.deepEqual(classTexts(createElements(app), 'heading'), ['Artwork of the album Album', 'The steps']);
});


test('createElements, an album to continue', () => {
    // An album whose writing was interrupted - a model writes the songs that it has yet to have, from its plan
    const unwritten = {'concept': 'Songs of the sea', 'songs': [
        {'title': 'Five', 'description': 'A waltz'}, {'title': 'Six', 'description': 'A march'}
    ]};
    const app = mockApp({'albums': [{...testAlbum('Album', 'Three', 'Four'), 'prompt': 'Sea songs', unwritten}]});
    const [, {album}] = app.library.albums;
    album.songs[1].description = 'About Four';
    const target = {'kind': 'album', 'value': album};
    app.creator.select({target, 'mode': 'continue'});
    const elements = createElements(app);
    assert.deepEqual(classTexts(elements, 'heading'), ['Continue the album Album', 'The steps']);
    assert.equal(classTexts(elements, 'text')[0], "A model writes the album's 2 songs that aren't written yet - Five, Six - from the " +
        "album's plan. With gemma3:4b, it takes about 16 min.");
    assert.deepEqual(classTexts(elements, 'written'), ['Its prompt: Sea songs']);
    assert.equal(findElements(elements, 'id', 'plunk-prompt').length, 0);
    assert.deepEqual(classTexts(elements, 'button button-primary'), ['Continue']);
    const rows = stepsRows(elements);
    assert.equal(rows.length, 2 * 8 + 1);
    assert.deepEqual(rows.slice(0, 3), [['Song 3 of 4 - Five'], ['A waltz'], ['Concept', '', 'about 0:30']]);
    assert.deepEqual(rows.slice(8, 10), [['Song 4 of 4 - Six'], ['A march']]);
    assert.deepEqual(rows.at(-1), ['Album review', '', 'about 0:48']);
    click(elements, 'button button-primary', 'Continue');
    assert.deepEqual(app.calls, [['onCreate', 'gemma3:4b']]);

    // An album that has one song yet to have
    unwritten.songs.length = 1;
    assert.equal(classTexts(createElements(app), 'text')[0].startsWith(
        "A model writes the album's song that isn't written yet - Five - from the album's plan. With gemma3:4b, it takes"
    ), true);

    // It's being continued - its steps are the writing's
    assert.equal(app.creator.start({target, 'mode': 'continue', 'model': 'gemma3:4b'}), true);
    const writing = createElements(app);
    assert.deepEqual(classTexts(writing, 'heading'), ['Writing the album Album', 'The steps']);
    assert.deepEqual(stepsRows(writing).slice(0, 3), [['Song 3 of 3 - Five'], ['A waltz'], ['Concept', 'Writing', 'about 0:30']]);

    // It's stopped - its steps are the last writing's, and it can be continued again
    app.creator.stop();
    const stopped = createElements(app);
    assert.deepEqual(classTexts(stopped, 'heading'), ['Continue the album Album', 'The steps']);
    assert.deepEqual(classTexts(stopped, 'notice-line'), [
        'Stopped writing.', "The album has a song that isn't written - continue it to write it."
    ]);
    assert.deepEqual(stepsRows(stopped).slice(0, 3), [['Song 3 of 3 - Five'], ['A waltz'], ['Concept', 'Stopped', '0:00']]);
});


test('createElements, a writing', () => {
    // A model is writing a song - its steps, and its reply as it's written
    const app = mockApp();
    mockRun(app, 'song', {'text': '{"title": "So'});
    const elements = createElements(app);
    assert.deepEqual(classTexts(elements, 'heading'), ['Create a song', 'The steps']);
    assert.deepEqual(classTexts(elements, 'text'), ['gemma3:4b is writing the song Stop']);
    assert.deepEqual(classTexts(elements, 'written'), ["The song's prompt: A test song"]);
    assert.deepEqual(stepsRows(elements).slice(0, 2), [['Concept', 'Writing', 'about 0:30'], ['Instruments', '', 'about 0:36']]);
    assert.equal(findElements(elements, 'id', 'plunk-model').length, 0);
    assert.equal(elementsText(findElements(elements, 'id', 'plunk-panel')), 'Writing the concept - 13 characters{"title": "So');
    let stops = 0;
    app.creator.stop = () => {
        stops += 1;
    };
    click(elements, 'button button-small', 'Stop');
    assert.equal(stops, 1);

    // Its steps' statuses, their replies, and their times - a step that has replies is a button that shows them
    const steps = mockApp({'state': {'taskOpen': 1}});
    mockRun(steps, 'song', {'task': 2, 'attempt': 2});
    Object.assign(steps.creator.tasks[0], {'status': 'done', 'ms': 65000, 'replies': [{'text': '{}', 'errors': []}]});
    Object.assign(steps.creator.tasks[1], {'status': 'done', 'ms': 30000, 'replies': [
        {'text': '{"voices"', 'errors': ['An error', 'Another error'], 'repairs': ['braces', 'text']},
        {'text': '{"a": 1}', 'errors': ['An error']},
        {'text': '{"b": 2}', 'errors': []}
    ]});
    steps.creator.tasks[2].status = 'active';
    Object.assign(steps.creator.tasks[3], {'status': 'failed', 'ms': 1000, 'replies': [{'text': '', 'errors': ['An error']}]});
    steps.creator.tasks[4].status = 'stopped';
    steps.creator.tasks[5].status = 'skipped';
    const stepsElements = createElements(steps);
    const rows = stepsRows(stepsElements);
    assert.deepEqual([rows[0], rows[1], rows[3], rows[4], rows[5], rows[6]], [
        ['Concept', 'Done', '1:05'], ['Instruments', 'Done - 2 fixes', '0:30'],
        ['Rough construction', 'Fixing - attempt 2 of 3', 'about 1:09'], ['Writing', 'Failed', '0:01'], ['Review', 'Stopped', ''],
        ['Revision', 'Skipped', '']
    ]);
    assert.deepEqual(classTexts(stepsElements, 'reply-title'), [
        'Reply - 2 errors - repaired: missing closing braces, text around the JSON', 'Fix 1 - 1 error', 'Fix 2 - valid'
    ]);
    assert.deepEqual(classTexts(stepsElements, 'reply-error'), ['An error', 'Another error', 'An error']);
    assert.deepEqual(classTexts(stepsElements, 'reply-text'), ['{"voices"', '{"a": 1}', '{"b": 2}']);
    assert.deepEqual(classTexts(stepsElements, 'button button-small button-selected'), ['New song', 'Instruments']);
    click(stepsElements, 'button button-small', 'Concept');
    click(stepsElements, 'button button-small button-selected', 'Instruments');
    assert.deepEqual(steps.calls, [['setState', {'taskOpen': 0}], ['setState', {'taskOpen': null}]]);
    steps.creator.tasks[1].replies.length = 2;
    assert.equal(stepsRows(createElements(steps))[1][1], 'Done - 1 fix');

    // A model is drawing an artwork - the description of a change is the change's, and an empty one isn't shown
    const artwork = mockApp({'albums': [testAlbum('Album', 'Three')]});
    artwork.creator.select({'target': {'kind': 'song', 'value': artwork.library.songs.at(-1).song}, 'mode': 'artwork'});
    mockRun(artwork, 'artwork');
    artwork.creator.written = {'kind': 'artwork', 'change': false, 'prompt': ''};
    const artworkElements = createElements(artwork);
    assert.deepEqual(classTexts(artworkElements, 'text'), ['gemma3:4b is drawing the artwork Stop']);
    assert.deepEqual(classTexts(artworkElements, 'heading'), ['Artwork of Three', 'The steps']);
    assert.deepEqual(classTexts(artworkElements, 'written'), []);
    artwork.creator.mode = 'write';
    artwork.creator.written = {'kind': 'song', 'change': true, 'prompt': 'Faster'};
    assert.deepEqual(classTexts(createElements(artwork), 'heading'), ['Change Three', 'The steps']);
    assert.deepEqual(classTexts(createElements(artwork), 'written'), ['The change to the song: Faster']);

    // What's being written is one of the songs as soon as it can be
    const listed = mockApp({'albums': [testAlbum('Album', 'Three')]});
    listed.creator.select({'target': {'kind': 'song', 'value': listed.library.songs.at(-1).song}});
    mockRun(listed, 'song');
    assert.deepEqual(classTexts(createElements(listed), 'heading'), ['Writing Three', 'The steps']);
    listed.creator.mode = 'regenerate';
    assert.deepEqual(classTexts(createElements(listed), 'heading'), ['Regenerate Three', 'The steps']);

    // The last writing's steps - its times are its steps'
    const last = mockApp();
    last.creator.tasks = tasksNew('song', false);
    last.creator.written = null;
    assert.equal(stepsRows(createElements(last)).length, 6);
    assert.deepEqual(classTexts(createElements(last), 'written'), []);

    // What was to be written, of a writing that didn't start, isn't shown with the steps to come
    last.creator.tasks = [];
    last.creator.written = {'kind': 'song', 'change': false, 'prompt': 'A test song'};
    assert.deepEqual(classTexts(createElements(last), 'written'), []);
});


test('createElements, an album\'s writing', () => {
    // A model is writing an album - its songs aren't planned yet
    const app = mockApp();
    app.creator.select({'kind': 'album'});
    mockRun(app, 'album');
    assert.deepEqual(stepsRows(createElements(app)), [
        ['Album concept', 'Writing', 'about 0:30'], ['Album construction', '', 'about 1:00'], ['Artwork', '', 'about 1:00'],
        ['Each song', 'Planned by the album construction', 'about 7:42'], ['Album review', '', 'about 0:48']
    ]);

    // Its construction failed - no songs are to come
    app.creator.tasks[1].status = 'failed';
    assert.deepEqual(stepsRows(createElements(app)).slice(3), [
        ['Each song', 'Planned by the album construction', ''], ['Album review', '', 'about 0:48']
    ]);

    // Its songs are planned - each song's steps follow its row, and what it's written from
    const {tasks} = app.creator;
    tasks[1].status = 'done';
    const songTasks = (slot) => tasksNew('song', false).map((task) => ({...task, slot}));
    app.creator.tasks = [...tasks.slice(0, 3), ...songTasks(0), ...songTasks(1), tasks[3]];
    app.creator.songs = ['Shanty', null];
    app.creator.prompts = ['A shanty', 'A march'];
    const rows = stepsRows(createElements(app));
    assert.equal(rows.length, 3 + 2 * 8 + 1);
    assert.deepEqual(rows.slice(3, 6), [['Song 1 of 2 - Shanty'], ['A shanty'], ['Concept', '', 'about 0:30']]);
    assert.deepEqual(rows.slice(11, 13), [['Song 2 of 2'], ['A march']]);
    assert.deepEqual(rows.at(-1), ['Album review', '', 'about 0:48']);
    assert.equal(findElements(createElements(app), 'class', 'steps-indent').length, 12);
});


test('createPanelElements', () => {
    const app = mockApp();
    assert.equal(createPanelElements(app), null);

    // A long reply is its start and its end
    mockRun(app, 'song', {'text': `${'a'.repeat(240)}${'b'.repeat(100)}${'c'.repeat(720)}`});
    const elements = createPanelElements(app);
    assert.deepEqual(classTexts(elements, 'panel-header'), ['Writing the concept - 1060 characters']);
    assert.deepEqual(classTexts(elements, 'panel-text'), ['a'.repeat(240), 'c'.repeat(720)]);
    assert.deepEqual(classTexts(elements, 'panel-more'), ['...']);
    app.creator.run.text = 'a'.repeat(960);
    assert.deepEqual(classTexts(createPanelElements(app), 'panel-text'), ['a'.repeat(960)]);
});


test('createStatusElements', () => {
    // No model is writing - or there's no writing engine
    const app = mockApp();
    assert.equal(createStatusElements(app), null);
    assert.equal(createStatusElements({'creator': null}), null);

    // What the model is writing, the time that's left, and the writing's progress
    mockRun(app, 'song');
    app.clock.now = 31000;
    const elements = createStatusElements(app);
    assert.equal(elementsText(elements), 'gemma3:4b is writing the conceptabout 8 min left');
    assert.equal(findElements(elements, 'class', 'status-text')[0].attr.href, '#view=create');
    assert.equal(findElements(elements, 'class', 'status-bar')[0].attr.style, 'width: 5.7%;');
});


test('modelsElements', () => {
    // Ollama's models - a model can be deleted
    const app = mockApp();
    const elements = modelsElements(app);
    assert.deepEqual(classTexts(elements, 'heading'), ['Ollama models', 'Download a model']);
    assert.deepEqual(classTexts(elements, 'text'), ['Ollama 0.40.1 is running on this computer. Its models write the songs.']);
    assert.deepEqual(stepsRows(elements), [
        ['Model', 'Parameters', 'Size', ''],
        ['embed:latest', '', '100.0 MB', 'Delete'],
        ['gemma3:4b', '4.3B', '3.0 GB', 'Delete'],
        ['glm:cloud', '753B', 'cloud', 'Delete']
    ]);
    findElements(elements, 'class', 'button button-small')[1].on.click();
    click(elements, 'button', 'List the models to download');
    assert.deepEqual(app.calls, [['setModels', {'confirm': 'gemma3:4b'}], ['onModelsList']]);

    // A model's delete is to be confirmed, there's a notice, and a model is being downloaded
    const confirm = mockApp({
        'models': {'confirm': 'gemma3:4b', 'notice': 'A notice', 'pull': {'id': 'qwen3:8b', 'status': 'pulling 33%'}}
    });
    const confirmElements = modelsElements(confirm);
    assert.deepEqual(stepsRows(confirmElements)[2], ['gemma3:4b', '4.3B', '3.0 GB', 'Delete? Yes No']);
    assert.deepEqual(classTexts(confirmElements, 'notice'), ['A notice']);
    assert.equal(elementsText(findElements(confirmElements, 'id', 'plunk-pull')), 'Downloading qwen3:8b - pulling 33% ');
    click(confirmElements, 'button button-small', 'Yes');
    click(confirmElements, 'button button-small', 'No');
    click(confirmElements, 'button button-small', 'Stop');
    assert.deepEqual(confirm.calls, [['onModelsDelete', 'gemma3:4b', true], ['onModelsDelete', 'gemma3:4b', false], ['onModelsStop']]);

    // Ollama's models aren't listed yet, or it has none - and the models to download are being listed
    const none = mockApp({'models': {'available': 'listing'}});
    none.ollama.models = null;
    assert.deepEqual(classTexts(modelsElements(none), 'text').slice(1), ['Listing the models...', 'Listing the models to download...']);
    none.ollama.models = [];
    assert.deepEqual(classTexts(modelsElements(none), 'text').slice(1), [
        'There are no models - download one.', 'Listing the models to download...'
    ]);
});


test('modelsElements, the models to download', () => {
    // The models to download - a model that Ollama has is downloaded
    const available = [
        {'id': 'gemma3:4b', 'parameters': 4300000000, 'description': 'A small model', 'cloud': false},
        {'id': 'glm:cloud', 'parameters': 0, 'description': 'A cloud model', 'cloud': true},
        ...Array.from({'length': 24}, (unused, ixModel) => (
            {'id': `model${ixModel}:1b`, 'parameters': 1000000000, 'description': `Model ${ixModel}`, 'cloud': false}
        ))
    ];
    const app = mockApp({'models': {available}});
    const elements = modelsElements(app);
    const rows = stepsRows(elements).slice(4);
    assert.equal(rows.length, 21);
    assert.deepEqual(rows.slice(0, 4), [
        ['Model', 'Parameters', 'Description', ''],
        ['gemma3:4b', '4.3B', 'A small model', 'Downloaded'],
        ['glm:cloud', 'cloud', 'A cloud model', 'Downloaded'],
        ['model0:1b', '1B', 'Model 0', 'Download']
    ]);
    assert.deepEqual(classTexts(elements, 'text').slice(1), ['6 more models - search to find them.']);
    click(elements, 'button button-small', 'Download');
    assert.deepEqual(app.calls.slice(0, 2), [['onModelsDownload', 'model0:1b'], ['onModelsDownload', 'model1:1b']]);

    // The search text - the models that match it are listed as it's typed
    app.calls.length = 0;
    const [search] = findElements(elements, 'id', 'plunk-models-search');
    assert.equal(search.attr.value, '');
    search.on.input({'target': 'the search'});
    assert.deepEqual(app.calls, [['onInput', 'the search'], ['render']]);
    const searched = mockApp({'models': {available}, 'inputs': {'plunk-models-search': 'CLOUD'}});
    searched.ollama.models = null;
    const searchedElements = modelsElements(searched);
    assert.equal(findElements(searchedElements, 'id', 'plunk-models-search')[0].attr.value, 'CLOUD');
    assert.deepEqual(stepsRows(searchedElements), [
        ['Model', 'Parameters', 'Description', ''], ['glm:cloud', 'cloud', 'A cloud model', 'Download']
    ]);
    assert.deepEqual(classTexts(searchedElements, 'text').slice(1), ['Listing the models...']);
    const byID = mockApp({'models': {available}, 'inputs': {'plunk-models-search': 'model2'}});
    assert.deepEqual(stepsRows(modelsElements(byID)).slice(5).map((row) => row[0]), [
        'model2:1b', 'model20:1b', 'model21:1b', 'model22:1b', 'model23:1b'
    ]);
});
