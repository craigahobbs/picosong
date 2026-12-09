// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {readFileSync} from 'node:fs';


// The library's song fixtures - the application's tests use them, too
export {testAlbum, testArtwork, testSong} from '../lib/util.js';


/** The styles' data - picosong's */
export const stylesData = JSON.parse(readFileSync(new URL('../../styles.json', import.meta.url), 'utf-8'));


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
