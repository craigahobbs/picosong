// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/voice */


/**
 * Plunk's voice - it reads an album's notes or a song's description aloud. The speech is synthesized by PicoVox, in a
 * web worker (see lib/voiceWorker.js), and it's played with an audio element. One text is read at a time.
 *
 * @property {?string} key - The key of the text that's being read (e.g. "album-1") - null if none is
 * @property {string} status - "idle", "loading" (the speech is being synthesized), or "playing"
 */
export class Voice {
    /**
     * Create a voice
     *
     * @param {Object} options - The voice's options
     * @param {Window} options.window - The window - its Audio, Blob, URL, and Worker classes
     * @param {string} options.workerURL - The URL of the voice worker's module
     * @param {?function} [options.onChange = null] - The function that's called when the voice changes - it starts or
     *     stops reading
     */
    constructor({window, workerURL, onChange = null}) {
        this.window = window;
        this.workerURL = workerURL;
        this.onChange = onChange;
        this.key = null;
        this.status = 'idle';
        this.worker = null;
        this.speechCount = 0;
        this.url = null;
        this.audio = new window.Audio();
        this.audio.addEventListener('ended', () => this.stop());
    }

    /**
     * Read a text aloud - or stop reading it, if it's the text that's being read
     *
     * @param {string} key - The text's key (e.g. "album-1")
     * @param {string} text - The text
     */
    speak(key, text) {
        const isReading = this.key === key;
        this.stop();
        if (isReading) {
            return;
        }
        this.key = key;
        this.status = 'loading';
        this.speechCount += 1;
        this.changed();

        // The worker is created when the voice first reads. It's a module that a small module imports, so that it
        // can be another origin's (an album's website's worker is the Plunk application's).
        if (this.worker === null) {
            const source = new this.window.Blob([`import ${JSON.stringify(this.workerURL)};`], {'type': 'text/javascript'});
            this.worker = new this.window.Worker(this.window.URL.createObjectURL(source), {'type': 'module'});
            this.worker.addEventListener('message', (event) => this.onMessage(event.data));
            this.worker.addEventListener('error', () => this.stop());
        }
        this.worker.postMessage({'id': this.speechCount, text, 'voice': null});
    }

    /**
     * Stop reading
     */
    stop() {
        if (this.key === null) {
            return;
        }
        this.speechCount += 1;
        this.audio.pause();
        if (this.url !== null) {
            this.window.URL.revokeObjectURL(this.url);
            this.url = null;
        }
        this.key = null;
        this.status = 'idle';
        this.changed();
    }

    // The worker's message handler - the speech is synthesized, so it's played
    onMessage(reply) {
        if (reply.id !== this.speechCount) {
            return;
        }
        if ('error' in reply) {
            this.stop();
            return;
        }
        this.url = this.window.URL.createObjectURL(new this.window.Blob([reply.wav], {'type': 'audio/wav'}));
        this.audio.src = this.url;
        this.status = 'playing';
        this.changed();
        Promise.resolve(this.audio.play()).catch(() => this.stop());
    }

    // Call the function that's called when the voice changes
    changed() {
        if (this.onChange !== null) {
            this.onChange();
        }
    }
}
