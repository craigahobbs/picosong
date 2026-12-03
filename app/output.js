// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/output */

import {encodeWav} from '../plunk/lib/wav.js';
import {renderSampleRate} from '../plunk/lib/render.js';


// The silence that the media element loops, in seconds - and its sample rate
const silenceSeconds = 6;
const silenceSampleRate = 8000;


// The music's volume while a voice reads aloud - the music plays under the voice
const duckVolume = 0.2;


// The voice's gain - speech is quieter than a song, so it's made louder, and limited so that its peaks don't clip
const voiceGain = 2;
const voiceLimit = -3;


// How quickly the music's volume changes, in seconds (a time constant)
const duckSeconds = 0.1;


/**
 * Is a window's browser an iPhone's or an iPad's (an iPad says it's a Mac that has a touch screen)?
 *
 * @param {Window} window - The window
 * @returns {boolean}
 */
export function isAppleMobile(window) {
    const {userAgent = '', platform = '', maxTouchPoints = 0} = window.navigator;
    return /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
}


/**
 * The application's audio output - one audio context, at a song's sample rate, that the music, the voice, and the
 * sound check play in. The audio context plays as the browser's media: a media element plays with it - silence that
 * loops, or, on an iPhone, the audio context's output itself - so that it plays on while the page is in the background
 * or the screen is locked, the operating system's media controls are the page's, and an iPhone plays it with its
 * ringer switch off (Web Audio alone follows the switch, and an iPhone mutes Web Audio that plays beside a media
 * element).
 *
 * The output plays while something holds it (the music that's playing, say) - it's held at a click (or a media control),
 * so that the browser lets the audio start. When nothing holds it, its media element is paused and its audio context is
 * suspended - so that the lock screen's controls show it paused, and it uses no power.
 *
 * @property {number} sampleRate - The audio context's sample rate - a song's
 * @property {?AudioContext} context - The audio context - null until the output is started
 * @property {?GainNode} main - The node that the sound check plays into
 * @property {?GainNode} music - The node that the music plays into - it's quieter while a voice reads aloud
 * @property {?GainNode} voice - The node that the voice plays into - it's louder, and limited
 */
export class Output {
    /**
     * Create an audio output - its audio context is created when it's first started
     *
     * @param {Window} window - The window - its AudioContext, Audio, Blob, and URL classes, and its navigator
     */
    constructor(window) {
        this.window = window;
        this.sampleRate = renderSampleRate;
        this.context = null;
        this.main = null;
        this.music = null;
        this.voice = null;
        this.element = null;
        this.holds = new Set();
        this.isDucked = false;

        // The function that's called when the audio context is created again (the browser broke it) - what plays in the
        // broken context plays on in the new one (see Player)
        this.onRestart = null;
    }

    /**
     * Hold the output - it plays (its audio context is created, or created again if the browser broke it)
     *
     * @param {string} name - The holder's name (e.g. "music")
     */
    hold(name) {
        this.holds.add(name);
        this.start();
    }

    /**
     * Let the output go - when nothing holds it, it's paused
     *
     * @param {string} name - The holder's name
     */
    release(name) {
        this.holds.delete(name);
        if (!this.holds.size && this.context !== null) {
            this.element.pause();
            this.context.suspend().catch(() => null);
        }
    }

    // Start the output - its audio context, and its media element, play
    start() {
        const {window} = this;

        // An output that the browser broke is created again - an iPhone may close or interrupt the audio context, or end
        // the media element (or the stream that it plays), while the output is paused for long
        let isRestart = false;
        if (this.context !== null) {
            const {state} = this.context;
            const track = this.element.srcObject?.getAudioTracks()[0] ?? null;
            if (state === 'closed' || state === 'interrupted' || this.element.ended || track?.readyState === 'ended') {
                this.context.onstatechange = null;
                this.context.close().catch(() => null);
                this.element.pause();
                if (this.element.srcObject === null) {
                    window.URL.revokeObjectURL(this.element.src);
                }
                this.context = null;
                isRestart = true;
            }
        }

        // Create the audio context and the media element
        if (this.context === null) {
            const {audioSession = null} = window.navigator;
            if (audioSession !== null) {
                audioSession.type = 'playback';
            }
            this.context = new window.AudioContext({'latencyHint': 'playback', 'sampleRate': renderSampleRate});
            const {context} = this;

            // An iPhone interrupts the audio context (when the media element takes the audio session, say) - it's resumed
            // while the output is held
            context.onstatechange = () => {
                if (this.holds.size && context.state !== 'running' && context.state !== 'closed') {
                    context.resume();
                }
            };
            this.main = context.createGain();
            this.music = context.createGain();
            this.music.gain.value = this.isDucked ? duckVolume : 1;
            this.music.connect(this.main);
            this.voice = context.createGain();
            this.voice.gain.value = voiceGain;
            const limiter = context.createDynamicsCompressor();
            limiter.threshold.value = voiceLimit;
            limiter.knee.value = 0;
            limiter.ratio.value = 20;
            limiter.attack.value = 0.002;
            limiter.release.value = 0.1;
            this.voice.connect(limiter);
            limiter.connect(this.main);
            this.element = new window.Audio();
            if (isAppleMobile(window)) {
                // An iPhone plays the audio context's output through the media element - one output, the media's
                const destination = context.createMediaStreamDestination();
                this.main.connect(destination);
                this.element.srcObject = destination.stream;
            } else {
                // Elsewhere, the audio context plays itself, and the media element loops silence
                this.main.connect(context.destination);
                this.element.loop = true;
                const silence = encodeWav([new Float32Array(silenceSeconds * silenceSampleRate)], silenceSampleRate);
                this.element.src = window.URL.createObjectURL(new window.Blob([silence], {'type': 'audio/wav'}));
            }
        }

        // Play - a browser that doesn't let the media element play (the page wasn't clicked) still plays the audio context
        this.context.resume().catch(() => null);
        this.element.play().catch(() => null);
        if (isRestart && this.onRestart !== null) {
            this.onRestart();
        }
    }

    /**
     * Play the music under a voice that reads aloud, or as loud as it is
     *
     * @param {boolean} isDucked - If true, the music plays under a voice
     */
    duck(isDucked) {
        this.isDucked = isDucked;
        if (this.context !== null) {
            this.music.gain.setTargetAtTime(isDucked ? duckVolume : 1, this.context.currentTime, duckSeconds);
        }
    }
}
