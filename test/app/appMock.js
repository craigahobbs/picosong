// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {JSDOM, VirtualConsole} from 'jsdom/lib/api.js';
import {MockAudioContext, MockOfflineAudioContext} from '../lib/audioMock.js';
import {Plunk, originalsFiles} from '../../static/app/app.js';
import {stylesData, testAlbum} from './util.js';
import {albumMarkdownString} from '../../lib/songMarkdownString.js';
import {mockWindow} from './windowMock.js';


/**
 * Wait for the promises that are settled, and the events that are queued, to be handled
 *
 * @returns {Promise}
 */
export function settled() {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}


/**
 * Create a mock application window - a jsdom window with mock audio, workers, media controls, and fetches. It records
 * the URLs that are "fetched", the IDs of the elements that are "scrolled" to, the files that are "downloaded" (each a
 * link's download name and its URL), and what the mock window records (see mockWindow).
 *
 * @param {Object} [options = {}] - The mock window's options
 * @param {string} [options.hash = ''] - The URL's hash
 * @param {?Object[]} [options.albums = null] - The user's stored albums
 * @param {Object} [options.resources = {}] - The resources that are fetched, by the end of their URL - a resource
 *     that's null isn't found, a resource that's a function is called for its response, a string is its text, and
 *     anything else is its JSON
 * @param {Object[]} [options.originals] - The Plunk Originals' albums - each is the Song Markdown file of its index
 *     (the others aren't found)
 * @param {?string[]} [options.clipboard = null] - The clipboard's texts - the last is the text that's read, and a text
 *     that's written is added. A window that has none has no clipboard.
 * @returns {Window}
 */
function mockAppWindow({
    hash = '', albums = null, resources = {}, originals = [testAlbum('Originals', 'One', 'Two')], clipboard = null
} = {}) {
    const dom = new JSDOM('<!DOCTYPE html><html><head><title>Loading</title></head><body></body></html>', {
        'url': `http://localhost:8080/index.html${hash}`,
        'virtualConsole': new VirtualConsole()
    });
    const window = mockWindow({'window': dom.window});

    // Blobs are real blobs, so that they can be compressed - and they're recorded
    window.Blob = class extends Blob {
        constructor(parts, options) {
            super(parts, options);
            this.parts = parts;
            this.options = options;
            window.blobs.push(this);
        }
    };
    window.CompressionStream = CompressionStream;
    window.Response = Response;
    window.OfflineAudioContext = MockOfflineAudioContext;
    window.AudioContext = MockAudioContext;
    window.Image = class {
        // eslint-disable-next-line accessor-pairs
        set src(value) {
            this.url = value;
            queueMicrotask(() => this.onerror());
        }
    };

    // The fetches
    window.fetched = [];
    window.fetch = (url, options) => {
        window.fetched.push(url);
        const allResources = {
            ...Object.fromEntries(originalsFiles.map((file, ix) => [
                `data/originals/${file}`, ix < originals.length ? albumMarkdownString(originals[ix]) : null
            ])),
            'picosong/styles.json': stylesData,
            ...resources
        };
        const [resourceKey = null] = Object.keys(allResources).filter((key) => url.endsWith(key));
        const resource = resourceKey !== null ? allResources[resourceKey] : null;
        if (typeof resource === 'function') {
            return resource(url, options);
        }
        const isFound = resource !== null;
        const body = typeof resource === 'string' ? resource : JSON.stringify(resource);
        return Promise.resolve(new Response(isFound ? body : 'Not found', {'status': isFound ? 200 : 404}));
    };

    // The elements that are scrolled to, and the files that are downloaded
    window.scrolled = [];
    window.Element.prototype.scrollIntoView = function scrollIntoView() {
        window.scrolled.push(this.id);
    };
    window.downloaded = [];
    window.HTMLAnchorElement.prototype.click = function click() {
        window.downloaded.push([this.download, this.href]);
    };
    if (albums !== null) {
        window.localStorage.setItem('plunk.albums', JSON.stringify(albums));
    }

    // The clipboard
    if (clipboard !== null) {
        Object.defineProperty(window.navigator, 'clipboard', {'value': {
            'readText': () => Promise.resolve(clipboard.at(-1)),
            'writeText': (text) => Promise.resolve(clipboard.push(text))
        }});
    }
    return window;
}


/**
 * Create and run an application in a mock application window
 *
 * @async
 * @param {Object} [options = {}] - The mock window's options (see mockAppWindow), and the application's "appOptions"
 * @returns {Object} The application, its window, and its document
 */
export async function mockApp({appOptions = {}, ...options} = {}) {
    const window = mockAppWindow(options);
    const app = new Plunk(window, appOptions);
    await app.run();
    return {app, window, 'document': window.document};
}


/**
 * Set a mock application window's URL's hash, and wait for the application to show its view
 *
 * @async
 * @param {Window} window - The window
 * @param {string} hash - The URL's hash
 */
export async function setHash(window, hash) {
    window.location.hash = hash;
    await settled();
}


/**
 * Get the text of an element of a mock application's document
 *
 * @param {Document} document - The document
 * @param {string} selector - The element's CSS selector
 * @returns {?string} The element's text - null if there's no such element
 */
export function selectText(document, selector) {
    return document.querySelector(selector)?.textContent ?? null;
}


/**
 * Click the element of a mock application's document that has a text
 *
 * @param {Document} document - The document
 * @param {string} selector - The elements' CSS selector
 * @param {string} text - The element's text
 * @param {number} [index = 0] - The index of the element, of the elements that have the text
 */
export function clickText(document, selector, text, index = 0) {
    const elements = [...document.querySelectorAll(selector)].filter((element) => element.textContent === text);
    elements[index].click();
}
