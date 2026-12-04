// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {promptLinkText, promptText, skillText} from '../../static/app/prompt.js';
import {Genres} from '../../static/app/genres.js';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';


// The library's song fixtures - the application's tests use them, too
export {testAlbum, testArtwork, testSong} from '../lib/util.js';


/** The styles' data */
export const stylesData = JSON.parse(readFileSync(new URL('../../static/data/styles.json', import.meta.url), 'utf-8'));


/**
 * Get the lengths and the hashes of the song-writing skill's texts - the published skill, and the prompts of a song's
 * and an album's request. They're recorded in "test/app/data/skill.json" (by "tools/skillTexts.js"), so that a text doesn't
 * change by accident.
 *
 * @returns {Object} Each text's "length" and "sha256", by the text's name
 */
export function skillTexts() {
    const genres = new Genres(stylesData);
    const texts = {
        'skill': skillText(genres),
        'prompt, a song': promptText(genres, 'song', 'A surf rock song for a summer drive'),
        'prompt, an album': promptText(genres, 'album', 'An album of sea songs - a waltz, a polka, and a slow blues'),
        'short prompt, a song': promptLinkText('song', 'A surf rock song for a summer drive'),
        'short prompt, an album': promptLinkText('album', 'An album of sea songs - a waltz, a polka, and a slow blues')
    };
    return Object.fromEntries(Object.entries(texts).map(
        ([name, text]) => [name, {'length': text.length, 'sha256': createHash('sha256').update(text).digest('hex')}]
    ));
}


/**
 * Create a storage (like the window's local storage) of items - it records the calls that set items
 *
 * @param {Object} [items = {}] - The stored items
 * @returns {Object} The storage - its "items", and its "calls"
 */
export function testStorage(items = {}) {
    const storage = {
        'items': {...items},
        'calls': [],
        'getItem': (key) => storage.items[key] ?? null,
        'setItem': (key, value) => {
            storage.items[key] = value;
            storage.calls.push(['setItem', key, value]);
        },
        'removeItem': (key) => {
            delete storage.items[key];
            storage.calls.push(['removeItem', key]);
        }
    };
    return storage;
}


/**
 * Find the element models that have an attribute value, in render order
 *
 * @param {module:app/elements~ElementModel} elements - The element models
 * @param {string} name - The attribute's name
 * @param {string} value - The attribute's value
 * @returns {Object[]}
 */
export function findElements(elements, name, value) {
    if (elements === null) {
        return [];
    } else if (Array.isArray(elements)) {
        return elements.flatMap((element) => findElements(element, name, value));
    } else if ('text' in elements) {
        return [];
    }
    return [...(elements.attr?.[name] === value ? [elements] : []), ...findElements(elements.elem ?? null, name, value)];
}


/**
 * Get the text of element models - their text nodes' text, in render order
 *
 * @param {module:app/elements~ElementModel} elements - The element models
 * @returns {string}
 */
export function elementsText(elements) {
    if (elements === null) {
        return '';
    } else if (Array.isArray(elements)) {
        return elements.map((element) => elementsText(element)).join('');
    } else if ('text' in elements) {
        return elements.text;
    }
    return elementsText(elements.elem ?? null);
}
