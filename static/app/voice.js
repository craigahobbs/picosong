// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/voice */


// How long after it's scheduled that the speech starts, in seconds
const speechLead = 0.05;


/**
 * Plunk's voice - it reads an album's notes or a song's description aloud. The speech is synthesized by PicoVox, a
 * block at a time, in a web worker (see app/voiceWorker.js), and its blocks play in the application's audio output as
 * they're synthesized - the first in a fraction of a second. One text is read at a time.
 *
 * @property {?Object} key - The key of the text that's being read (e.g. its album model) - null if none is
 * @property {string} status - "idle", "loading" (its first speech is being synthesized), or "playing"
 */
export class Voice {
    /**
     * Create a voice
     *
     * @param {Object} options - The voice's options
     * @param {Window} options.window - The window - its Blob, URL, and Worker classes
     * @param {module:app/output.Output} options.output - The audio output
     * @param {string} options.workerURL - The URL of the voice worker's module
     * @param {?function} [options.onChange = null] - The function that's called when the voice changes - it starts or
     *     stops reading
     */
    constructor({window, output, workerURL, onChange = null}) {
        this.window = window;
        this.output = output;
        this.workerURL = workerURL;
        this.onChange = onChange;
        this.key = null;
        this.status = 'idle';
        this.worker = null;
        this.speechCount = 0;
        this.sources = new Set();
        this.nextTime = 0;
        this.isSynthesized = false;
    }

    /**
     * Read a text aloud - or stop reading it, if it's the text that's being read
     *
     * @param {Object} key - The text's key (e.g. its album model)
     * @param {string} text - The text
     */
    speak(key, text) {
        const isReading = this.key === key;
        this.stop();
        if (isReading) {
            return;
        }
        this.output.hold('voice');
        this.key = key;
        this.status = 'loading';
        this.nextTime = 0;
        this.isSynthesized = false;
        this.changed();

        // The worker is created when the voice first reads. It's a module that a small module imports, so that it
        // can be another origin's (an album's website's worker is the Plunk application's). A worker that fails (its
        // module can't be loaded) is created again when the voice next reads.
        if (this.worker === null) {
            const source = new this.window.Blob([`import ${JSON.stringify(this.workerURL)};`], {'type': 'text/javascript'});
            const worker = new this.window.Worker(this.window.URL.createObjectURL(source), {'type': 'module'});
            worker.addEventListener('message', (event) => this.onMessage(event.data));
            worker.addEventListener('error', () => {
                this.stop();
                worker.terminate();
                if (this.worker === worker) {
                    this.worker = null;
                }
            });
            this.worker = worker;
        }
        this.worker.postMessage({'id': this.speechCount, text, 'sampleRate': this.output.sampleRate});
    }

    /**
     * Stop reading
     */
    stop() {
        this.speechCount += 1;
        if (this.key === null) {
            return;
        }
        this.worker.postMessage({'id': this.speechCount});
        for (const source of this.sources) {
            source.onended = null;
            source.stop();
        }
        this.sources.clear();
        this.key = null;
        this.status = 'idle';
        this.output.release('voice');
        this.changed();
    }

    // The worker's message handler - a block of the speech is played as soon as it's synthesized, after the blocks
    // before it
    onMessage(reply) {
        if (reply.id !== this.speechCount || this.key === null) {
            return;
        }
        if ('error' in reply) {
            this.stop();
        } else if ('done' in reply) {
            this.isSynthesized = true;
            this.onEnded();
        } else {
            const {context, voice} = this.output;
            const buffer = context.createBuffer(1, reply.samples.length, this.output.sampleRate);
            buffer.copyToChannel(reply.samples, 0);
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.connect(voice);
            source.onended = () => {
                this.sources.delete(source);
                this.onEnded();
            };
            this.nextTime = Math.max(this.nextTime, context.currentTime + speechLead);
            source.start(this.nextTime);
            this.nextTime += reply.samples.length / this.output.sampleRate;
            this.sources.add(source);
            if (this.status !== 'playing') {
                this.status = 'playing';
                this.changed();
            }
        }
    }

    // A block of the speech has played - the speech is over when it's all synthesized and played
    onEnded() {
        if (this.isSynthesized && !this.sources.size) {
            this.stop();
        }
    }

    // Call the function that's called when the voice changes
    changed() {
        if (this.onChange !== null) {
            this.onChange();
        }
    }
}
