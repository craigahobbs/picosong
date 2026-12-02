// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE


/**
 * A mock audio element - it records its "calls" ("play" and "pause"). Its "play" method's promise rejects with its
 * "playError", if it has one.
 */
export class MockAudio {
    constructor() {
        this.calls = [];
        this.src = '';
        this.srcObject = null;
        this.loop = false;
        this.paused = true;
        this.ended = false;
        this.playError = null;
    }

    play() {
        this.calls.push('play');
        if (this.playError !== null) {
            return Promise.reject(this.playError);
        }
        this.paused = false;
        return Promise.resolve();
    }

    pause() {
        this.calls.push('pause');
        this.paused = true;
    }
}


/**
 * Create a mock window - its Audio, Blob, URL, Worker, and MediaMetadata classes, its navigator's media session, and
 * its timeouts and intervals. It records the "blobs" and the "workers" that are created, the object URLs that are
 * "revoked", the "timeouts" and the "intervals" (each's callback and its milliseconds - a cleared interval is null), and
 * the media session's "handlers", its "metadata", its "playbackState", and its "positions".
 *
 * @param {Object} [options = {}] - The mock window's options
 * @param {boolean} [options.mediaSession = true] - If true, the window's navigator has a media session
 * @param {string[]} [options.unsupported = []] - The media session's actions that the browser doesn't have
 * @param {?Object} [options.window = null] - The window to add the mocks to (e.g. a jsdom window) - null for a new object
 * @returns {Object}
 */
export function mockWindow({mediaSession = true, unsupported = [], 'window': baseWindow = null} = {}) {
    const window = baseWindow ?? {'navigator': {}};
    const session = {
        'handlers': {},
        'metadata': null,
        'playbackState': 'none',
        'positions': [],
        'setActionHandler': (action, handler) => {
            if (unsupported.includes(action)) {
                throw new TypeError('The action is not supported');
            }
            session.handlers[action] = handler;
        },
        'setPositionState': (position) => session.positions.push(position)
    };
    Object.assign(window, {
        'blobs': [],
        'workers': [],
        'revoked': [],
        'timeouts': [],
        'intervals': [],
        'Audio': MockAudio,
        'Blob': class {
            constructor(parts, options) {
                this.parts = parts;
                this.options = options;
                window.blobs.push(this);
            }
        },
        'Worker': class {
            constructor(url, options) {
                this.url = url;
                this.options = options;
                this.listeners = {};
                this.posted = [];
                window.workers.push(this);
            }

            addEventListener(eventType, listener) {
                this.listeners[eventType] = listener;
            }

            postMessage(message) {
                this.posted.push(message);
            }
        },
        'MediaMetadata': class {
            constructor(metadata) {
                Object.assign(this, metadata);
            }
        },
        'setTimeout': (callback, ms) => {
            window.timeouts.push([callback, ms]);
            return window.timeouts.length;
        },
        'setInterval': (callback, ms) => {
            window.intervals.push([callback, ms]);
            return window.intervals.length;
        },
        'clearInterval': (id) => {
            window.intervals[id - 1] = null;
        }
    });

    // A window that has a URL class (a jsdom window) has the mock object URLs too
    const urls = {
        'createObjectURL': (blob) => {
            blob.url = `blob:${window.blobs.indexOf(blob) + 1}`;
            return blob.url;
        },
        'revokeObjectURL': (url) => window.revoked.push(url)
    };
    if (baseWindow !== null) {
        Object.assign(window.URL, urls);
    } else {
        window.URL = urls;
    }
    if (mediaSession) {
        Object.defineProperty(window.navigator, 'mediaSession', {'value': session, 'configurable': true});
    }
    return window;
}
