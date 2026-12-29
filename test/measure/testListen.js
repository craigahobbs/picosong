// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The listening page (measure/listen.html)

import {MockAudioContext, mockStreamWindow} from '../audioMock.js';
import {listenPage, parsePlayAs} from '../../measure/listen.js';
import {originals, testSong} from '../util.js';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {setImmediate} from 'node:timers/promises';
import {songMarkdownString} from '../../lib/songMarkdownString.js';
import test from 'node:test';


// Wait until something is so
async function until(condition) {
    while (!condition()) { await setImmediate(); }
}


// The page's window - "fetch" is its songs' - and its controls, whose events a test makes
function listenWindow({stored = {}, fetch = (url) => Promise.resolve(new Response(readFileSync(new URL(url)))), ...options} = {}) {
    const elements = Object.fromEntries(['file', 'song', 'voices', 'playAs', 'play', 'stop', 'status'].map((id) => [id, {
        'files': [], 'options': [], 'listeners': {}, 'textContent': '',
        addEventListener(eventType, listener) { this.listeners[eventType] = listener; },
        replaceChildren(...children) { this.options = children; }
    }]));
    const contexts = [], timers = new Map();
    const window = {
        ...mockStreamWindow([1000, 2000], options), fetch, elements, contexts, timers,
        'document': {'getElementById': (id) => elements[id]},
        'localStorage': {'getItem': (key) => stored[key] ?? null, 'setItem': (key, value) => { stored[key] = value; }},
        'Option': class { constructor(text, value) { Object.assign(this, {text, value}); } },
        'AudioContext': class extends MockAudioContext {
            constructor({sampleRate}) {
                super(sampleRate);
                contexts.push(this);
            }
        },
        'setInterval': (callback) => { timers.set(callback, callback); return callback; },
        'clearInterval': (timer) => timers.delete(timer)
    };
    return window;
}


test('parsePlayAs', () => {
    assert.deepEqual(parsePlayAs('{"lead": "piano", "electricGuitar": "electricGuitarModel"}'), {
        'lead': 'piano', 'electricGuitar': 'electricGuitarModel'
    });
    for (const text of ['null', '3', '["piano"]']) {
        assert.throws(() => parsePlayAs(text), {'message': '"Play as" isn\'t an object\'s JSON'});
    }
    assert.throws(() => parsePlayAs('{"lead": "kazoo", "bass": "piano"}'), {'message': 'Unknown instrument: kazoo'});
});


test('listenPage', async () => {
    // The page has the tests' album's songs
    const stored = {};
    const window = listenWindow({stored});
    const {file, song, voices, playAs, play, stop, status} = window.elements;
    await listenPage(window);
    assert.deepEqual(song.options.map(({text, value}) => [text, value]), originals.songs.map(({title}, ix) => [title, ix]));
    assert.match(voices.textContent, /^Voices: \w+ \(\w+\), /);
    assert.equal(playAs.value, '{"electricGuitar":"electricGuitarModel"}');
    assert.equal(status.textContent, '');

    // A file's song - another choice shows its voices
    file.files = [];
    await file.listeners.change();
    assert(song.options.length > 1);
    const mine = testSong('Mine');
    file.files = [{'text': () => Promise.resolve(songMarkdownString(mine))}];
    await file.listeners.change();
    assert.deepEqual(song.options.map(({text}) => text), ['Mine']);
    song.listeners.change();
    assert(voices.textContent.includes(`(${Object.values(mine.voices)[0].instrument})`));

    // It's played, its voices played as the setting says, and the setting is kept
    playAs.value = JSON.stringify({[Object.keys(mine.voices)[0]]: 'piano'});
    await play.listeners.click();
    assert.deepEqual(stored, {'picosong.playAs': playAs.value});
    assert.equal(window.contexts.length, 1);
    assert.equal(window.contexts[0].sampleRate, 44100);
    const [tick] = window.timers.values();
    tick();
    assert.match(status.textContent, /^0\.0 \/ \d+\.\d s - \w+: piano/);

    // Played again, in the same context - and to its end
    await play.listeners.click();
    assert.equal(window.contexts.length, 1);
    assert.equal(window.timers.size, 1);
    const [{sources}] = window.contexts;
    await until(() => {
        for (const source of sources) { source.onended?.(); }
        return status.textContent === 'Ended';
    });
    assert.equal(window.timers.size, 0);

    // Stopped
    await play.listeners.click();
    stop.listeners.click();
    assert.equal(window.timers.size, 0);
    assert.equal(status.textContent, 'Stopped');
    stop.listeners.click();
});


test('listenPage, errors', async () => {
    // The setting's
    const window = listenWindow({'stored': {'picosong.playAs': '{"lead": "kazoo"}'}});
    const {file, play, status} = window.elements;
    await listenPage(window);
    await play.listeners.click();
    assert.equal(status.textContent, 'Error: Unknown instrument: kazoo');

    // A file's
    file.files = [{'text': () => Promise.reject(new Error('unreadable'))}];
    await file.listeners.change();
    assert.equal(status.textContent, 'Error: unreadable');

    // The songs'
    const offline = listenWindow({'fetch': () => Promise.reject(new Error('offline'))});
    await listenPage(offline);
    assert.equal(offline.elements.status.textContent, 'Error: offline');

    // A rendering's
    const failing = listenWindow({'addModule': () => Promise.reject(new Error('no worklet'))});
    failing.OfflineAudioContext.prototype.startRendering = () => Promise.reject(new Error('no memory'));
    await listenPage(failing);
    await failing.elements.play.listeners.click();
    await until(() => failing.elements.status.textContent !== '');
    assert.equal(failing.elements.status.textContent, 'Error: no memory');
});
