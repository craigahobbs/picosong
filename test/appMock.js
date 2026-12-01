// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {JSDOM, VirtualConsole} from 'jsdom/lib/api.js';
import {MockAudioContext, MockOfflineAudioContext} from './audioMock.js';
import {Plunk} from '../lib/app.js';
import {mockWindow} from './windowMock.js';
import {stylesData} from './utilCreate.js';
import {testAlbum} from './util.js';


/** Ollama's response to a request for its models - a chat model on this computer, a cloud model, and an embedding model */
export const ollamaTags = {'models': [
    {'name': 'gemma3:4b', 'size': 3221225472, 'details': {'parameter_size': '4.3B'}, 'capabilities': ['completion']},
    {
        'name': 'glm:cloud', 'size': 384, 'details': {'parameter_size': '753B'}, 'capabilities': ['completion'],
        'remote_host': 'https://ollama.com'
    },
    {'name': 'embed:latest', 'size': 104857600, 'details': {}, 'capabilities': ['embedding']}
]};


/**
 * Create a response that's streamed - its lines of JSON are sent by the test
 *
 * @returns {Object} The stream - the fetch function that responds with it ("fetch" - its request's abort signal stops
 *     the response), the function that sends a line's JSON value ("send"), and the function that ends the response
 *     ("close")
 */
export function mockStream() {
    const encoder = new TextEncoder();
    const stream = {};
    const response = new Response(new ReadableStream({
        start(controller) {
            stream.send = (value) => controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
            stream.close = () => controller.close();
            stream.abort = () => controller.error(new DOMException('Aborted', 'AbortError'));
        }
    }), {'status': 200});
    stream.fetch = (url, options) => {
        options.signal.addEventListener('abort', stream.abort);
        return Promise.resolve(response);
    };
    return stream;
}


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
 * @param {Object} [options.resources = {}] - The JSON resources that are fetched, by the end of their URL - a resource
 *     that's null isn't found, and a resource that's a function is called for its response
 * @param {?Object} [options.originals] - The built-in album (null if it can't be fetched)
 * @param {boolean} [options.ollama = false] - If true, Ollama is running - it has the test models (see "ollamaTags")
 * @param {boolean} [options.styles = ollama] - If true, the styles' data can be fetched
 * @returns {Window}
 */
export function mockAppWindow({
    hash = '', albums = null, resources = {}, originals = testAlbum('Originals', 'One', 'Two'), ollama = false, styles = ollama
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
    window.AudioContext = class extends MockAudioContext {
        constructor() {
            super();
            this.state = 'running';
        }
    };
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
            'data/originals.json': originals,
            ...(styles ? {'data/styles.json': stylesData} : {}),
            ...(ollama ? {'/api/version': {'version': '0.40.1'}, '/api/tags': ollamaTags} : {}),
            ...resources
        };
        const [resourceKey = null] = Object.keys(allResources).filter((key) => url.endsWith(key));
        const resource = resourceKey !== null ? allResources[resourceKey] : null;
        if (typeof resource === 'function') {
            return resource(url, options);
        }
        const isFound = resource !== null;
        return Promise.resolve(new Response(isFound ? JSON.stringify(resource) : 'Not found', {'status': isFound ? 200 : 404}));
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
