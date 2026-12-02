// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {elementsText, findElements} from '../lib/elements.js';
import {testAlbum, testStorage} from './util.js';
import {Library} from '../lib/library.js';
import {strict as assert} from 'node:assert';
import {createElements} from '../lib/viewCreate.js';
import test from 'node:test';


// Create a mock application - its library is a built-in album and the user's albums, and its "calls" are the calls of
// its methods, and of its player's
function mockApp({albums = [], state = {}, inputs = {}} = {}) {
    const calls = [];
    const titles = (arg) => (Array.isArray(arg) ? arg.map((item) => item.title) : arg);
    const record = (name) => (...args) => calls.push([name, ...args.map(titles)]);
    return {
        calls,
        'library': new Library(testStorage({'plunk.albums': JSON.stringify(albums)}), testAlbum('Originals', 'One', 'Two')),
        'state': {'notice': null, 'errors': null, 'kind': 'song', 'loaded': null, 'paste': false, ...state},
        'player': {'error': null, 'play': record('player.play'), 'playSongs': record('player.playSongs')},
        'input': (id, value) => inputs[id] ?? value,
        ...Object.fromEntries(
            ['onInput', 'onKind', 'onPrompt', 'onPaste', 'onPasted', 'onLoad', 'onErrors'].map((name) => [name, record(name)])
        )
    };
}


// Get the texts of the element models of a class
function classTexts(elements, className) {
    return findElements(elements, 'class', className).map((element) => elementsText(element));
}


// Click the element models of a class that have a text
function click(elements, className, text) {
    for (const element of findElements(elements, 'class', className).filter((found) => elementsText(found) === text)) {
        element.on.click();
    }
}


test('createElements, a song', () => {
    // A song is described, its prompt is copied, and the model's reply is pasted and loaded
    const app = mockApp({'inputs': {'plunk-prompt': 'A surf rock song'}});
    const elements = createElements(app);
    assert.deepEqual(classTexts(elements, 'heading'), ['Create a song']);
    assert.deepEqual(classTexts(elements, 'button button-small button-selected'), ['New song']);
    assert.deepEqual(classTexts(elements, 'button button-small'), ['New album']);
    assert.deepEqual(classTexts(elements, 'text'), [
        'A model that you chat with - Claude, say - writes the song. First, describe it:',
        'Then copy its prompt, and paste it into a chat with the model:',
        'The model replies with a song file. Copy its reply, and load it - or, if it wrote a file, load the file:'
    ]);
    assert.deepEqual(classTexts(elements, 'button button-primary'), ['Copy Prompt', 'Paste and Load']);
    assert.deepEqual(classTexts(elements, 'button'), ['Copy Full Prompt', 'Load File']);
    assert.deepEqual(classTexts(elements, 'written'), [
        '"Copy Prompt" is for a model that can read the web - its prompt says where the song-writing skill is published ' +
            '(https://craigahobbs.github.io/plunk/SKILL.md). "Copy Full Prompt" has all of the skill, for a model that can\'t.'
    ]);
    assert.equal(findElements(elements, 'class', 'notice').length, 0);
    assert.equal(findElements(elements, 'id', 'plunk-reply').length, 0);

    // The description - what's typed is kept
    const [prompt] = findElements(elements, 'id', 'plunk-prompt');
    assert.equal(elementsText(prompt), 'A surf rock song');
    assert.equal(prompt.attr.placeholder, "The song's genre, mood, tempo, and instruments");
    prompt.on.input({'target': 'the description'});

    // The buttons
    click(elements, 'button button-small', 'New album');
    click(elements, 'button button-small button-selected', 'New song');
    click(elements, 'button button-primary', 'Copy Prompt');
    click(elements, 'button', 'Copy Full Prompt');
    click(elements, 'button button-primary', 'Paste and Load');
    findElements(elements, 'id', 'plunk-load')[0].on.change({'target': 'the input'});
    assert.deepEqual(app.calls, [
        ['onInput', 'the description'], ['onKind', 'album'], ['onKind', 'song'], ['onPrompt', false], ['onPrompt', true], ['onPaste'],
        ['onLoad', 'the input']
    ]);
});


test('createElements, an album', () => {
    const elements = createElements(mockApp({'state': {'kind': 'album', 'notice': 'Describe the album first.'}}));
    assert.deepEqual(classTexts(elements, 'heading'), ['Create an album']);
    assert.deepEqual(classTexts(elements, 'button button-small button-selected'), ['New album']);
    assert.deepEqual(classTexts(elements, 'notice'), ['Describe the album first.']);
    assert.deepEqual(classTexts(elements, 'text'), [
        'A model that you chat with - Claude, say - writes the album. First, describe it:',
        'Then copy its prompt, and paste it into a chat with the model:',
        'The model replies with an album file. Copy its reply, and load it - or, if it wrote a file, load the file:'
    ]);
    const [prompt] = findElements(elements, 'id', 'plunk-prompt');
    assert.equal(elementsText(prompt), '');
    assert.equal(prompt.attr.placeholder, "The album's theme, its genres, and how many songs it has");
});


test('createElements, what was loaded', () => {
    // A song that was loaded can be played, and its album opened
    const app = mockApp({'albums': [testAlbum('Album', 'Three', 'Four')], 'state': {'notice': 'Loaded the song Four.'}});
    const [, {album}] = app.library.albums;
    [, app.state.loaded] = album.songs;
    const elements = createElements(app);
    assert.deepEqual(classTexts(elements, 'notice'), ['Loaded the song Four.']);
    assert.deepEqual(classTexts(elements, 'button button-small'), ['New album', 'Play', 'Open album']);
    click(elements, 'button button-small', 'Play');
    assert.deepEqual(app.calls, [['player.play', album.songs[1]]]);
    const hrefs = (found) => findElements(found, 'class', 'button button-small').filter((button) => 'href' in button.attr).map(
        (link) => link.attr.href
    );
    assert.deepEqual(hrefs(elements), ['#album=1&song=3&view=album']);

    // An album that was loaded
    app.calls.length = 0;
    app.state.loaded = album;
    const albumElements = createElements(app);
    click(albumElements, 'button button-small', 'Play');
    assert.deepEqual(app.calls, [['player.playSongs', ['Three', 'Four']]]);
    assert.deepEqual(hrefs(albumElements), ['#album=1&view=album']);

    // What was loaded, and deleted since, isn't the library's
    const [, four] = album.songs;
    app.library.deleteSong(four);
    app.state.loaded = four;
    assert.deepEqual(classTexts(createElements(app), 'button button-small'), ['New album']);
    app.state.loaded = testAlbum('Other');
    assert.deepEqual(classTexts(createElements(app), 'button button-small'), ['New album']);
});


test('createElements, a reply that is pasted by hand', () => {
    // The clipboard can't be read - the model's reply is pasted, and loaded
    const app = mockApp({
        'state': {'paste': true, 'notice': 'The reply is not a valid song: An error', 'errors': 'The errors'},
        'inputs': {'plunk-reply': '{"title": "Song"}'}
    });
    const elements = createElements(app);
    assert.deepEqual(classTexts(elements, 'notice'), ['The reply is not a valid song: An error Copy Errors']);
    assert.deepEqual(classTexts(elements, 'button button-primary'), ['Copy Prompt', 'Paste and Load', 'Load']);
    const [reply] = findElements(elements, 'id', 'plunk-reply');
    assert.equal(elementsText(reply), '{"title": "Song"}');
    reply.on.input({'target': 'the reply'});
    click(elements, 'button button-primary', 'Load');
    click(elements, 'button button-small', 'Copy Errors');
    assert.deepEqual(app.calls, [['onInput', 'the reply'], ['onPasted'], ['onErrors']]);
});
