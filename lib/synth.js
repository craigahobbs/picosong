// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/synth */

import {instrumentGet, instrumentHitSeconds, instrumentsLoad} from './instruments/index.js';
import {noteFrequency} from './instruments/util.js';


// The output's limiter - its threshold (decibels) and its ratio - and the gain that undoes its make-up gain
const limiterThreshold = -3;
const limiterRatio = 20;
const limiterTrim = 10 ** (0.6 * limiterThreshold * (1 - 1 / limiterRatio) / 20);


// The soft clipper after the limiter - the peaks that the limiter lets through (a piano's attack is faster than its
// attack) are rounded off above "clipKnee", toward 1, instead of clipping. Below its knee, a sound is as it is. Its curve
// is of twice its input's range (its input is halved), so that it has the peaks up to twice too loud.
const clipKnee = 0.8;
const clipRange = 2;
const clipCurveLength = 4097;


// The reverb - a room's. Its impulse response is the room's: a few early reflections, and then the reverberation, which
// fades by 60 dB in "reverbSeconds" (and is darker as it fades - its low-pass cutoff falls from "reverbBright" to
// "reverbDark", in Hz). The notes and the drum sounds are sent to it through a high cut ("reverbLowCut", in Hz - the low
// notes would muddy it), at "reverbSend". The room is one impulse response - a convolution is most of a song's rendering
// that isn't its notes, and a second channel's is as much again - so its width is made: its left side is the room and
// the room "reverbWidth" seconds later, and its right is the room less the room later. Each side's spectrum is the
// other's combs' gaps, so the two aren't alike (the room is all around), and their sum is the room alone - on one
// speaker (a phone's), it's the room as it is.
const reverbSeconds = 1.6;
const reverbWidth = 0.011;
const reverbPredelay = 0.012;
const reverbBright = 9000;
const reverbDark = 2500;
const reverbLowCut = 250;
const reverbSend = 0.22;
const reverbReflections = [
    [0.007, 0.5], [0.011, 0.42], [0.017, 0.36], [0.023, 0.3], [0.031, 0.26], [0.041, 0.22], [0.053, 0.18], [0.067, 0.15]
];


// The stereo mix - the steps of a note's or a drum sound's place (its pan) that the synthesizer has a panner for
const panSteps = 20;


// A drum sound's gain envelope - a near-silent floor (exponential ramps cannot reach zero) and a short attack (seconds) -
// and the time constant of a choked sound's fade (seconds)
const soundSilence = 0.0001;
const soundAttack = 0.005;
const chokeTime = 0.015;


// The time constant of a note's slide up to its pitch (seconds)
const slideTime = 0.03;


// Slide a note's detune (cents) up to its pitch from "slide" cents flat, at its start - a note without a slide is at its
// pitch from its start
function slideDetune(detuneParam, detune, slide, startTime) {
    if (slide !== 0) {
        detuneParam.setValueAtTime(detune - slide, startTime);
        detuneParam.setTargetAtTime(detune, startTime, slideTime);
    }
}


// A player's note's random variation (see synthInstrumentSettings' "player") - an approximately normal random number of
// variance 1 (the sum of four uniforms), clamped to its limit
const playerLimit = 2.5;
function playerRandom() {
    const value = (Math.random() + Math.random() + Math.random() + Math.random() - 2) * Math.sqrt(3);
    return Math.min(playerLimit, Math.max(-playerLimit, value));
}


// The instruments' notes' and the drums' hits' buffers (see lib/instruments/) - the most bytes that are kept (the least
// recently played are forgotten first - a song has a hundred notes or so, and a note that's forgotten is synthesized
// again), the fewest seconds of a note that are synthesized, and how many times a note's seconds are synthesized, so that
// a longer note may use it (a held note's are fewer - its every sample is its harmonics', and it's held for as long as
// it's played)
const bufferBytesMax = 32 * 2 ** 20;
const bufferSecondsMin = 1;
const bufferAhead = 2;
const bufferHeldAhead = 1.25;


// The amplifiers - the length of the distortion's curve, and the speaker cabinet's low cut (Hz)
const ampCurveLength = 1025;
const ampLowCut = 90;


// The speed of sound (meters per second), and a rotary speaker's delay before its rotors' (seconds) - its Doppler
// shift's delay moves around it
const rotarySpeedOfSound = 343;
const rotaryDelay = 0.002;


/**
 * Get the strings that a string instrument's player plays notes started together on (a chord's, or one note's) - its
 * instrument's voicing: the instrument's default fingering, or a player definition's (see
 * [Instrument]{@link module:lib/instruments/index~Instrument}). Its instrument must be loaded.
 *
 * @param {string} instrumentName - The instrument name
 * @param {number[]} noteNumbers - The notes' MIDI note numbers
 * @param {?Object} [player = null] - The player definition, if any
 * @returns {?number[]} Each note's string, in the notes' order - null for an instrument that isn't strung
 */
export function synthVoicing(instrumentName, noteNumbers, player = null) {
    const source = synthInstrumentSettings[instrumentName]?.source ?? null;
    const instrument = source === null ? null : instrumentGet(source.name);
    return instrument !== null && typeof instrument.voicing === 'function' ? instrument.voicing(noteNumbers, player) : null;
}


/**
 * A synthesizer for one audio context - it owns the context's output chain and its caches (notes' buffers, amplifiers,
 * rotary speakers). It is a port of MarkdownUp's note and drum synthesizer (windowPlayNote and windowPlaySound) - its notes and
 * drum sounds are scheduled at times of the audio context, so a song can be played as it sounds (an AudioContext) or
 * rendered (an OfflineAudioContext). The audio context is never resumed or started - that is its owner's to do.
 */
export class Synth {
    /**
     * Create a synthesizer
     *
     * @param {BaseAudioContext} audioContext - The audio context - an AudioContext or an OfflineAudioContext
     * @param {?AudioNode} [destination = null] - The node that the synthesizer plays into - null for the audio context's
     *     destination
     */
    constructor(audioContext, destination = null) {
        this.audioContext = audioContext;

        // The output is followed by a limiter, so that many sounds playing at once (e.g. a chord over a drum beat) are
        // turned down instead of clipping
        const limiter = audioContext.createDynamicsCompressor();
        limiter.threshold.value = limiterThreshold;
        limiter.knee.value = 0;
        limiter.ratio.value = limiterRatio;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.25;

        // Undo the limiter's make-up gain, so that a sound below the threshold plays at its own volume - and round off
        // the peaks that the limiter lets through
        const trim = audioContext.createGain();
        trim.gain.value = limiterTrim / clipRange;
        const clipper = audioContext.createWaveShaper();
        clipper.curve = clipCurve();
        limiter.connect(trim);
        trim.connect(clipper);
        clipper.connect(destination ?? audioContext.destination);

        // The output - the node that the notes and the drum sounds are connected to (through their panners) - and its
        // reverb, which is mixed with it. The reverb's input is mono, and so is its room's impulse response: its left
        // side is the room and the room a moment later, and its right is the room less the room a moment later.
        this.output = audioContext.createGain();
        this.output.connect(limiter);
        const send = audioContext.createGain();
        send.gain.value = reverbSend;
        const lowCut = audioContext.createBiquadFilter();
        lowCut.type = 'highpass';
        lowCut.frequency.value = reverbLowCut;
        const reverb = audioContext.createConvolver();
        reverb.channelCount = 1;
        reverb.channelCountMode = 'explicit';
        reverb.normalize = false;
        const impulse = reverbImpulse(audioContext.sampleRate);
        reverb.buffer = audioContext.createBuffer(1, impulse.length, audioContext.sampleRate);
        reverb.buffer.copyToChannel(impulse, 0);
        const later = audioContext.createDelay(reverbWidth);
        later.delayTime.value = reverbWidth;
        const sides = audioContext.createChannelMerger(2);
        for (const [ixSide, sign] of [[0, 1], [1, -1]]) {
            const room = audioContext.createGain();
            room.gain.value = Math.SQRT1_2;
            const roomLater = audioContext.createGain();
            roomLater.gain.value = sign * Math.SQRT1_2;
            reverb.connect(room);
            later.connect(roomLater);
            room.connect(sides, 0, ixSide);
            roomLater.connect(sides, 0, ixSide);
        }
        this.output.connect(send);
        send.connect(lowCut);
        lowCut.connect(reverb);
        reverb.connect(later);
        sides.connect(limiter);

        // The caches - the instruments' notes' buffers, and the driven instruments' amplifiers (by instrument and volume)
        this.panners = new Map();
        this.buffers = new Map();
        this.bufferBytes = 0;
        this.chokes = new Map();

        // How many notes' buffers have been synthesized - a rendering lets the page respond after each (it takes a
        // while)
        this.syntheses = 0;
        this.amps = new Map();
        this.rotaries = new Map();
    }

    /**
     * Schedule a note. The note sounds for as long as it is held (its duration) and then fades - the notes of a plucked
     * or struck instrument (e.g. "piano", "guitar") also fade while they are held. Notes are mixed with any other
     * sounds that are playing.
     *
     * @param {number} noteNumber - The MIDI note number, from 0 to 127 (60 is middle C, and 69 is 440 Hz)
     * @param {string} instrumentName - The instrument name - one of
     *     [synthInstruments]{@link module:lib/synth.synthInstruments}
     * @param {number} writtenTime - When the note starts, in seconds of the audio context's time - as it's written (a
     *     player's note may be a little early or late)
     * @param {number} duration - How long the note is held, in seconds
     * @param {number} volume - The note's volume, from 0 to 1
     * @param {number} [pan = 0] - The note's place in the stereo mix, from -1 (left) to 1 (right) - a piano's note is
     *     its key's place, around it
     * @param {Object} [options] - A string instrument's note's: its "voice" (its player - the song's voice's name), and
     *     the "string" it's played on (its voicing's - see [synthVoicing]{@link module:lib/synth.synthVoicing}). A voice's
     *     new note on a string stops the string's note before it - a string sounds one note.
     * @throws {Error} The instrument is unknown
     */
    playNote(noteNumber, instrumentName, writtenTime, duration, volume, pan = 0, {voice = null, string = null} = {}) {
        // Unknown instrument?
        if (!Object.hasOwn(synthInstrumentSettings, instrumentName)) {
            throw new Error(`Unknown instrument "${instrumentName}"`);
        }
        const instrument = synthInstrumentSettings[instrumentName];
        const {audioContext} = this;

        // A player's note isn't exactly the note that's written - it's a little early or late, a little louder or softer,
        // and its scoop into its pitch is a little more or less
        const player = instrument.player ?? null;
        let [startTime, playerGain, playerScoop] = [writtenTime, 1, 0];
        if (player !== null) {
            startTime = Math.max(0, writtenTime + player.timing * playerRandom());
            playerGain = 10 ** (player.level * playerRandom() / 20);
            playerScoop = player.scoop * playerRandom();
        }

        // The note's times (seconds) - the note is held from its start to its release, and is silent by its stop. A
        // piano's highest notes have no dampers - they ring on after their release.
        const {filter, vibrato, source} = instrument;
        const frequency = noteFrequency(noteNumber);
        const releaseTime = startTime + duration;
        const attackTime = Math.min(startTime + instrument.attack, releaseTime);
        const isUndamped = source !== null && source.undamped !== null && noteNumber >= source.undamped;
        const release = isUndamped ? source.undampedRelease : instrument.release;
        const stopTime = releaseTime + release;

        // The gain envelope - attack, decay to the sustain level (lower notes ring longer), and release. A driven
        // instrument's notes are as loud as each other where they are distorted - their amplifier has their volume. The
        // envelope is silent before its first event, too: a source may start a sample before its start time's (a measured
        // note's first sample is its loudest - it would click).
        const drive = Object.hasOwn(synthAmps, instrumentName) ? synthAmps[instrumentName] : null;
        const peak = instrument.gain * (drive === null ? volume : 1) * playerGain;
        const envelope = audioContext.createGain();
        envelope.gain.value = 0;
        envelope.gain.setValueAtTime(0, startTime);
        envelope.gain.linearRampToValueAtTime(peak, attackTime);
        envelope.gain.setTargetAtTime(peak * instrument.sustain, attackTime, instrument.decay * 2 ** ((60 - noteNumber) / 36));
        envelope.gain.setTargetAtTime(0, releaseTime, release / 6);

        // A voice's new note on a string stops the string's note before it
        if (string !== null) {
            const key = `string:${voice}:${instrumentName}:${string}`;
            for (const choked of this.chokes.get(key) ?? []) {
                if (choked.startTime < startTime) {
                    choked.gain.gain.setTargetAtTime(0, startTime, chokeTime);
                }
            }
            this.chokes.set(key, [...(this.chokes.get(key) ?? []).filter((choked) => choked.startTime >= startTime), {
                'gain': envelope, startTime
            }]);
        }

        // A driven instrument's notes are distorted together, by the instrument's amplifier - an organ's notes play through
        // its rotary speaker
        const notePan = source === null ? pan : pan + source.width * (Math.min(Math.max(noteNumber, 21), 108) - 64.5) / 43.5;
        if (Object.hasOwn(synthRotaries, instrumentName)) {
            envelope.connect(this.rotary(instrumentName, synthRotaries[instrumentName], pan));
        } else if (drive !== null) {
            envelope.connect(this.amp(instrumentName, drive, volume, pan));
        } else {
            envelope.connect(this.panner(notePan));
        }

        // The optional low-pass filter - its cutoff follows the note's frequency and moves as the note sounds
        let output = envelope;
        if (filter !== null) {
            const filterNode = audioContext.createBiquadFilter();
            filterNode.type = 'lowpass';
            filterNode.Q.value = filter.q;
            filterNode.frequency.setValueAtTime(Math.min(Math.max(frequency * filter.ratio, filter.min), filter.max), startTime);
            filterNode.frequency.setTargetAtTime(
                Math.min(Math.max(frequency * filter.ratioEnd, filter.min), filter.max), startTime, filter.time
            );
            filterNode.connect(envelope);
            output = filterNode;
        }

        // The optional vibrato - a low-frequency oscillator that fades in to modulate the oscillators' pitch
        let vibratoGain = null;
        if (vibrato !== null) {
            const vibratoOscillator = audioContext.createOscillator();
            vibratoOscillator.frequency.setValueAtTime(vibrato.rate, startTime);
            vibratoGain = audioContext.createGain();
            vibratoGain.gain.setValueAtTime(0, startTime);
            vibratoGain.gain.setTargetAtTime(vibrato.depth, startTime + vibrato.delay, 0.1);
            vibratoOscillator.connect(vibratoGain);
            vibratoOscillator.start(startTime);
            vibratoOscillator.stop(stopTime);
        }

        // The note of the instrument's source, if it has one
        if (source !== null) {
            const noteSource = audioContext.createBufferSource();
            noteSource.buffer = this.noteBuffer(source, noteNumber, volume, stopTime - startTime, string);
            if (vibratoGain !== null) {
                slideDetune(noteSource.detune, 0, vibrato.slide, startTime);
                vibratoGain.connect(noteSource.detune);
            }
            if (playerScoop !== 0) {
                noteSource.detune.setValueAtTime(-playerScoop, startTime);
                noteSource.detune.setTargetAtTime(0, startTime, player.scoopTime);
            }
            noteSource.connect(output);
            noteSource.start(startTime);
            noteSource.stop(stopTime);
        }

        // The oscillators
        for (const {wave, ratio, detune, gain} of instrument.oscillators) {
            const oscillator = audioContext.createOscillator();
            oscillator.type = wave;
            oscillator.frequency.setValueAtTime(frequency * ratio, startTime);
            oscillator.detune.setValueAtTime(detune, startTime);
            if (vibratoGain !== null) {
                slideDetune(oscillator.detune, detune, vibrato.slide, startTime);
                vibratoGain.connect(oscillator.detune);
            }
            const oscillatorGain = audioContext.createGain();
            oscillatorGain.gain.setValueAtTime(gain, startTime);
            oscillator.connect(oscillatorGain);
            oscillatorGain.connect(output);
            oscillator.start(startTime);
            oscillator.stop(stopTime);
        }
    }

    /**
     * Schedule a drum sound. Drum sounds are mixed with any other sounds that are playing.
     *
     * @param {string} soundName - The drum sound's name (e.g. "drumKick") - one of
     *     [synthSounds]{@link module:lib/synth.synthSounds}
     * @param {number} startTime - When the drum sound starts, in seconds of the audio context's time
     * @param {number} volume - The drum sound's volume, from 0 to 1
     * @param {number} [pan = 0] - The drum sound's place in the stereo mix, from -1 (left) to 1 (right)
     * @throws {Error} The drum sound is unknown
     */
    playSound(soundName, startTime, volume, pan = 0) {
        // Unknown sound?
        const isKit = Object.hasOwn(synthKitSounds, soundName);
        if (!isKit && !Object.hasOwn(synthSoundTones, soundName)) {
            throw new Error(`Unknown sound "${soundName}"`);
        }
        const {audioContext} = this;
        const panner = this.panner(pan);

        // The drum kit's hit, at its volume's dynamic - its gain is the hit's volume from its start
        if (isKit) {
            const {drum, gain, choke} = synthKitSounds[soundName];
            const source = audioContext.createBufferSource();
            source.buffer = this.hitBuffer(drum, volume);
            const hitGain = audioContext.createGain();
            hitGain.gain.value = gain * volume;
            source.connect(hitGain);
            hitGain.connect(panner);
            source.start(startTime);
            source.stop(startTime + source.buffer.length / source.buffer.sampleRate);

            // A choke group's sound stops the group's sounds that started before it
            if (choke !== null) {
                for (const choked of this.chokes.get(choke) ?? []) {
                    if (choked.startTime < startTime) {
                        choked.gain.gain.setTargetAtTime(0, startTime, chokeTime);
                    }
                }
                this.chokes.set(choke, [...(this.chokes.get(choke) ?? []).filter((choked) => choked.startTime >= startTime), {
                    'gain': hitGain, startTime
                }]);
            }
            return;
        }

        // Schedule each tone in the sound's sequence - an oscillator whose pitch may sweep
        let toneTime = startTime;
        for (const tone of synthSoundTones[soundName]) {
            const {type, frequency, frequencyEnd, duration} = tone;
            const stopTime = toneTime + duration / 1000;
            const source = audioContext.createOscillator();
            source.type = type;
            source.frequency.setValueAtTime(frequency, toneTime);
            if (frequencyEnd !== null) {
                source.frequency.exponentialRampToValueAtTime(frequencyEnd, stopTime);
            }

            // Apply a percussive gain envelope, clamping the attack to the stop time so the ramp events
            // stay ordered even for very short tones
            const gain = audioContext.createGain();
            const attackTime = Math.min(toneTime + soundAttack, stopTime);
            gain.gain.value = soundSilence;
            gain.gain.setValueAtTime(soundSilence, toneTime);
            gain.gain.exponentialRampToValueAtTime(Math.max(soundSilence, tone.volume * volume), attackTime);
            gain.gain.exponentialRampToValueAtTime(soundSilence, stopTime);
            source.connect(gain);
            gain.connect(panner);

            source.start(toneTime);
            source.stop(stopTime);
            toneTime = stopTime;
        }
    }

    // Get the buffer of a drum's hit at its volume's dynamic, synthesizing it when it's first played (see
    // lib/instruments/drums.js)
    hitBuffer(drumName, volume) {
        const kit = instrumentGet('drums');
        const dynamic = kit.dynamic(volume);
        const key = `drum:${drumName}:${dynamic}`;
        let entry = this.bufferGet(key);
        if (entry === null) {
            const {sampleRate} = this.audioContext;
            const samples = kit.samples(drumName, dynamic, sampleRate);
            this.syntheses += 1;
            const buffer = this.audioContext.createBuffer(1, samples.length, sampleRate);
            buffer.copyToChannel(samples, 0);
            entry = {buffer};
            this.bufferKeep(key, entry);
        }
        return entry.buffer;
    }

    // Get the buffer of a key that's kept (null if there's none) - it's the most recently played
    bufferGet(key) {
        const entry = this.buffers.get(key) ?? null;
        if (entry !== null) {
            this.buffers.delete(key);
            this.buffers.set(key, entry);
        }
        return entry;
    }

    // Keep a key's buffer (in place of the one that's kept, if there is one) - the least recently played are forgotten
    // while more than the most bytes are kept
    bufferKeep(key, entry) {
        const kept = this.buffers.get(key) ?? null;
        if (kept !== null) {
            this.buffers.delete(key);
            this.bufferBytes -= 4 * kept.buffer.length;
        }
        this.buffers.set(key, entry);
        this.bufferBytes += 4 * entry.buffer.length;
        for (const [oldKey, oldEntry] of this.buffers) {
            if (this.bufferBytes <= bufferBytesMax) {
                break;
            }
            this.buffers.delete(oldKey);
            this.bufferBytes -= 4 * oldEntry.buffer.length;
        }
    }

    // Get the panner of a place in the stereo mix, creating it on first use - the node that the notes and the drum sounds
    // at the place are connected to. The places are in steps, so that there are few panners.
    panner(pan) {
        const step = Math.round(Math.min(Math.max(pan, -1), 1) * panSteps) / panSteps;
        let panner = this.panners.get(step) ?? null;
        if (panner === null) {
            panner = this.audioContext.createStereoPanner();
            panner.pan.value = step;
            panner.connect(this.output);
            this.panners.set(step, panner);
        }
        return panner;
    }


    // Get the buffer of an instrument's source's note (a piano's, a guitar's - see lib/instruments/) at its volume's
    // dynamic, synthesizing it when it's first played (the instruments that have the same source - the driven guitars and
    // the electric guitar - share its notes) - or when it's played longer than its buffer. The note's dynamic is
    // its tone, not its loudness - its volume is its envelope's. Only as much of the note as is played is synthesized
    // (twice that, so that a longer note may use it), since most notes are released long before they fade away - a whole
    // note is synthesized once.
    noteBuffer(source, noteNumber, volume, seconds, string = null) {
        const instrument = instrumentGet(source.name);
        const dynamic = instrument.dynamic(volume);
        const key = `${source.name}:${noteNumber}:${dynamic}${string === null ? '' : `:${string}`}`;
        let entry = this.bufferGet(key);
        if (entry === null || entry.seconds < seconds) {
            const {sampleRate} = this.audioContext;
            const synthSeconds = Math.max((instrument.held ? bufferHeldAhead : bufferAhead) * seconds, bufferSecondsMin);
            const options = {'seconds': synthSeconds, ...(string === null ? {} : {string})};
            const samples = instrument.samples(noteNumber, dynamic, sampleRate, options);
            this.syntheses += 1;
            const buffer = this.audioContext.createBuffer(1, samples.length, sampleRate);
            buffer.copyToChannel(samples, 0);

            // A buffer that's shorter than was asked is the whole note
            const bufferSeconds = samples.length / sampleRate;
            entry = {buffer, 'seconds': bufferSeconds < synthSeconds ? Infinity : bufferSeconds};
            this.bufferKeep(key, entry);
        }
        return entry.buffer;
    }

    // Get the amplifier of a driven instrument's notes of a volume, creating it on first use - the node that the
    // notes are connected to. The notes are distorted together, as a guitar amplifier distorts a chord, and the distortion
    // holds a note's harmonics as its string fades - as a real overdriven guitar's note sings. An instrument's notes of
    // another volume have an amplifier of their own (a song's voice plays at one volume, so two guitarists don't share an
    // amplifier), and the volume is the amplifier's - the notes' distortion is the same at any volume. The "drive" is the
    // amplifier's "gain" (how hard the notes are driven), its "bias" (the asymmetry of its distortion, which adds the even
    // harmonics), its "cabinet" (the frequency above which its speaker is quiet, in Hz), its "tone" (its resonances - each
    // a frequency, a gain in decibels, and a Q), and its output "level". The overdriven and the distortion guitars'
    // settings were fitted to recordings of a real distorted guitar's notes (see synthAmps).
    amp(instrumentName, drive, volume, pan) {
        const {audioContext} = this;
        const key = `${instrumentName}:${volume}:${pan}`;
        let amp = this.amps.get(key) ?? null;
        if (amp === null) {
            // The distortion's curve
            const curve = new Float32Array(ampCurveLength);
            for (let ix = 0; ix < ampCurveLength; ix++) {
                const input = 2 * ix / (ampCurveLength - 1) - 1;
                curve[ix] = Math.tanh(drive.gain * (input + drive.bias)) - Math.tanh(drive.gain * drive.bias);
            }

            // The amplifier - its distortion, and its speaker cabinet's low cut and high cut
            amp = audioContext.createGain();
            const shaper = audioContext.createWaveShaper();
            shaper.curve = curve;
            shaper.oversample = '4x';
            const lowCut = audioContext.createBiquadFilter();
            lowCut.type = 'highpass';
            lowCut.frequency.value = ampLowCut;
            const highCut = audioContext.createBiquadFilter();
            highCut.type = 'lowpass';
            highCut.frequency.value = drive.cabinet;
            let node = highCut;
            for (const [frequency, gain, quality] of drive.tone) {
                const resonance = audioContext.createBiquadFilter();
                resonance.type = 'peaking';
                resonance.frequency.value = frequency;
                resonance.gain.value = gain;
                resonance.Q.value = quality;
                node.connect(resonance);
                node = resonance;
            }
            const level = audioContext.createGain();
            level.gain.value = drive.level * volume;
            amp.connect(shaper);
            shaper.connect(lowCut);
            lowCut.connect(highCut);
            node.connect(level);
            level.connect(this.panner(pan));
            this.amps.set(key, amp);
        }
        return amp;
    }

    // Get the rotary speaker of an instrument's notes, creating it on first use - the node that the notes are connected to.
    // A rotary speaker (an organ's Leslie) has two rotors, the "horn" (above the "crossover", Hz) and the "drum" (below it)
    // - each turns at its "rate" (Hz), and is heard by two microphones, on its opposite sides, on the left and the right.
    // A rotor's sound is louder as it faces a microphone (its "depth" - the most that its gain is more or less than 1), and
    // it's nearer and then farther (its "radius", meters) - a Doppler shift. All of the instrument's notes share the
    // rotors, as a real rotary speaker's do.
    rotary(instrumentName, rotary, pan) {
        const key = `${instrumentName}:${pan}`;
        let input = this.rotaries.get(key) ?? null;
        if (input === null) {
            const {audioContext} = this;
            input = audioContext.createGain();
            const merger = audioContext.createChannelMerger(2);
            for (const [type, rotor] of [['highpass', rotary.horn], ['lowpass', rotary.drum]]) {
                const split = audioContext.createBiquadFilter();
                split.type = type;
                split.frequency.value = rotary.crossover;
                split.Q.value = Math.SQRT1_2;
                input.connect(split);

                // The rotor - its microphones are on its opposite sides, so each's modulation is the other's, inverted
                const turn = audioContext.createOscillator();
                turn.frequency.value = rotor.rate;
                for (const [ixChannel, side] of [[0, 1], [1, -1]]) {
                    const delay = audioContext.createDelay(2 * rotaryDelay);
                    delay.delayTime.value = rotaryDelay;
                    const doppler = audioContext.createGain();
                    doppler.gain.value = -side * rotor.radius / rotarySpeedOfSound;
                    turn.connect(doppler);
                    doppler.connect(delay.delayTime);
                    const level = audioContext.createGain();
                    level.gain.value = 1;
                    const facing = audioContext.createGain();
                    facing.gain.value = side * rotor.depth;
                    turn.connect(facing);
                    facing.connect(level.gain);
                    split.connect(delay);
                    delay.connect(level);
                    level.connect(merger, 0, ixChannel);
                }
                turn.start(audioContext.currentTime);
            }
            merger.connect(this.panner(pan));
            this.rotaries.set(key, input);
        }
        return input;
    }
}


// The instruments - how each of a song's instruments is played. An instrument's note is the sum of its "oscillators" -
// each a "wave" (an oscillator type), a frequency "ratio" to the note's, a "detune"
// (cents), and a "gain" - and of its "source"'s note, if it is not null (see Synth.noteBuffer), through an optional
// low-pass "filter" and a gain envelope. A source's note is the note of the instrument of its "name" (see
// lib/instruments/ - what an instrument sounds like is its module's: a mandolin's source is the mandolin), "width" is how
// far its lowest and highest notes are from its pan (a piano is heard from the player's seat: its low notes on the left,
// its high notes on the right), and its notes from "undamped" up (null for none) have no dampers, so they fade over
// "undampedRelease" (seconds) when they're released. The filter's cutoff moves from "ratio" to "ratioEnd" times the
// note's frequency (clamped to "min" and "max" Hz) with the time constant "time" (seconds), and "q" is its resonance.
// The envelope rises to the instrument's "gain" over "attack" (seconds), falls to the "sustain" level with the time
// constant "decay" (seconds, at middle C) while the note is held, and then to silence over "release" (seconds). The
// optional "vibrato" has a "rate" (Hz), a "depth" (cents), and a "delay" (seconds) before it fades in, and its note
// starts "slide" cents flat and slides up to its pitch (a steel guitar's bar). The optional "player" is how a player's
// notes vary from the notes that are written, each its own way: its "timing" (seconds RMS - early or late), its "level"
// (dB RMS), and its source's note's "scoop" (cents RMS - it starts flatter or less flat, as a reed's note does as it's
// blown harder or softer, and rises to its pitch with the time constant "scoopTime", seconds). A note that's held
// is a note of the instrument's source that's synthesized once, so a player's variation is the synthesizer's.
const synthInstrumentSettings = {
    // Keyboards
    'piano': {
        'oscillators': [],
        'source': {'name': 'piano', 'width': 0.25, 'undamped': 89, 'undampedRelease': 0.8},
        'filter': null,
        'attack': 0.001, 'decay': 1, 'sustain': 1, 'release': 0.15, 'vibrato': null, 'gain': 0.68
    },
    'honkyTonkPiano': {
        'oscillators': [],
        'source': {'name': 'honkyTonkPiano', 'width': 0.25, 'undamped': 89, 'undampedRelease': 0.8},
        'filter': null,
        'attack': 0.003, 'decay': 1, 'sustain': 1, 'release': 0.15, 'vibrato': null, 'gain': 0.8
    },
    'electricPiano': {
        'oscillators': [],
        'source': {'name': 'electricPiano', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.15, 'vibrato': null, 'gain': 0.73
    },
    'clavinet': {
        'oscillators': [
            {'wave': 'square', 'ratio': 1, 'detune': 0, 'gain': 0.6},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 4, 'gain': 0.4}
        ],
        'source': null,
        'filter': {'ratio': 14, 'ratioEnd': 3, 'min': 500, 'max': 16000, 'time': 0.1, 'q': 3},
        'attack': 0.002, 'decay': 0.45, 'sustain': 0, 'release': 0.06, 'vibrato': null, 'gain': 0.35
    },
    'organ': {
        'oscillators': [],
        'source': {'name': 'organ', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.001, 'decay': 1, 'sustain': 1, 'release': 0.01, 'vibrato': null, 'gain': 0.5
    },
    'pipeOrgan': {
        'oscillators': [],
        'source': {'name': 'pipeOrgan', 'width': 0.25, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.3, 'vibrato': null, 'gain': 0.77
    },
    'harpsichord': {
        'oscillators': [],
        'source': {'name': 'harpsichord', 'width': 0.25, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.1
    },
    'accordion': {
        'oscillators': [],
        'source': {'name': 'accordion', 'width': 0.25, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.68
    },
    'celesta': {
        'oscillators': [],
        'source': {'name': 'celesta', 'width': 0.2, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.5, 'vibrato': null, 'gain': 7.55
    },
    'celestaModel': {
        'oscillators': [],
        'source': {'name': 'celestaModel', 'width': 0.2, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.5, 'vibrato': null, 'gain': 7.3
    },
    'musicBox': {
        'oscillators': [],
        'source': {'name': 'musicBox', 'width': 0.2, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.6, 'vibrato': null, 'gain': 8.67
    },

    // Guitars, plucked strings, and basses
    'guitar': {
        'oscillators': [],
        'source': {'name': 'guitar', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.2, 'vibrato': null, 'gain': 0.33
    },
    'acousticGuitar': {
        'oscillators': [],
        'source': {'name': 'acousticGuitar', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.2, 'vibrato': null, 'gain': 0.29
    },
    'electricGuitar': {
        'oscillators': [],
        'source': {'name': 'electricGuitar', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.15, 'vibrato': null, 'gain': 0.19
    },
    'electricGuitarModel': {
        'oscillators': [],
        'source': {'name': 'electricGuitarModel', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.15, 'vibrato': null, 'gain': 0.2
    },
    'mutedGuitar': {
        'oscillators': [],
        'source': {'name': 'mutedGuitar', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.05, 'vibrato': null, 'gain': 0.5
    },
    'overdriveGuitar': {
        'oscillators': [],
        'source': {'name': 'electricGuitar', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.06, 'vibrato': null, 'gain': 0.37
    },
    'distortionGuitar': {
        'oscillators': [],
        'source': {'name': 'electricGuitar', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.05, 'vibrato': null, 'gain': 0.37
    },
    'steelGuitar': {
        'oscillators': [],
        'source': {'name': 'steelGuitar', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.3,
        'vibrato': {'rate': 5.5, 'depth': 6, 'delay': 0.35, 'slide': 15}, 'gain': 0.14
    },
    'banjo': {
        'oscillators': [],
        'source': {'name': 'banjo', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.18
    },
    'mandolin': {
        'oscillators': [],
        'source': {'name': 'mandolin', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.01, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.17
    },
    'ukulele': {
        'oscillators': [],
        'source': {'name': 'ukulele', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.01, 'decay': 1, 'sustain': 1, 'release': 0.12, 'vibrato': null, 'gain': 0.5
    },
    'harp': {
        'oscillators': [],
        'source': {'name': 'harp', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.5, 'vibrato': null, 'gain': 0.63
    },
    'sitar': {
        'oscillators': [],
        'source': {'name': 'sitar', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.01, 'decay': 1, 'sustain': 1, 'release': 0.3, 'vibrato': null, 'gain': 0.09
    },
    'bass': {
        'oscillators': [],
        'source': {'name': 'bass', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.08, 'vibrato': null, 'gain': 0.43
    },
    'uprightBass': {
        'oscillators': [],
        'source': {'name': 'uprightBass', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.12, 'vibrato': null, 'gain': 0.17
    },
    'slapBass': {
        'oscillators': [],
        'source': {'name': 'slapBass', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.06, 'vibrato': null, 'gain': 0.74
    },
    'synthBass': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'source': null,
        'filter': {'ratio': 12, 'ratioEnd': 2, 'min': 120, 'max': 6000, 'time': 0.07, 'q': 5},
        'attack': 0.004, 'decay': 0.25, 'sustain': 0.55, 'release': 0.08, 'vibrato': null, 'gain': 0.43
    },
    'acidBass': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'source': null,
        'filter': {'ratio': 10, 'ratioEnd': 1.5, 'min': 100, 'max': 8000, 'time': 0.11, 'q': 12},
        'attack': 0.003, 'decay': 0.2, 'sustain': 0.5, 'release': 0.05, 'vibrato': null, 'gain': 0.36
    },
    'subBass': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'sine', 'ratio': 2, 'detune': 0, 'gain': 0.12}
        ],
        'source': null,
        'filter': null,
        'attack': 0.006, 'decay': 1.4, 'sustain': 0.25, 'release': 0.15, 'vibrato': null, 'gain': 0.35
    },

    // Strings, brass, woodwinds, and reeds
    'strings': {
        'oscillators': [],
        'source': {'name': 'strings', 'width': -0.3, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.35, 'vibrato': null, 'gain': 0.5
    },
    'violin': {
        'oscillators': [],
        'source': {'name': 'violin', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.25, 'vibrato': null, 'gain': 0.72,
        'player': {'timing': 0.008, 'level': 1.5, 'scoop': 6, 'scoopTime': 0.06}
    },
    'cello': {
        'oscillators': [],
        'source': {'name': 'cello', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.3, 'vibrato': null, 'gain': 0.75
    },
    'pizzicato': {
        'oscillators': [],
        'source': {'name': 'pizzicato', 'width': -0.3, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.4
    },
    'brass': {
        'oscillators': [],
        'source': {'name': 'brass', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.68
    },
    'trumpet': {
        'oscillators': [],
        'source': {'name': 'trumpet', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.08, 'vibrato': null, 'gain': 0.63
    },
    'mutedTrumpet': {
        'oscillators': [],
        'source': {'name': 'mutedTrumpet', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.08, 'vibrato': null, 'gain': 0.87
    },
    'trombone': {
        'oscillators': [],
        'source': {'name': 'trombone', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.12, 'vibrato': null, 'gain': 0.49
    },
    'frenchHorn': {
        'oscillators': [],
        'source': {'name': 'frenchHorn', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.15, 'vibrato': null, 'gain': 0.56
    },
    'tuba': {
        'oscillators': [],
        'source': {'name': 'tuba', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.12, 'vibrato': null, 'gain': 0.55
    },
    'saxophone': {
        'oscillators': [],
        'source': {'name': 'saxophone', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.97,
        'player': {'timing': 0.008, 'level': 1.5, 'scoop': 6, 'scoopTime': 0.09}
    },
    'flute': {
        'oscillators': [],
        'source': {'name': 'flute', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.12, 'vibrato': null, 'gain': 0.77,
        'player': {'timing': 0.008, 'level': 1.5, 'scoop': 4, 'scoopTime': 0.12}
    },
    'panFlute': {
        'oscillators': [],
        'source': {'name': 'panFlute', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.12, 'vibrato': null, 'gain': 0.84
    },
    'whistle': {
        'oscillators': [],
        'source': {'name': 'whistle', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.08, 'vibrato': null, 'gain': 0.78
    },
    'clarinet': {
        'oscillators': [],
        'source': {'name': 'clarinet', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.08, 'vibrato': null, 'gain': 0.74
    },
    'oboe': {
        'oscillators': [],
        'source': {'name': 'oboe', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.08, 'vibrato': null, 'gain': 0.67
    },
    'bassoon': {
        'oscillators': [],
        'source': {'name': 'bassoon', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.73
    },
    'harmonica': {
        'oscillators': [],
        'source': {'name': 'harmonica', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.76,
        'player': {'timing': 0.008, 'level': 1.5, 'scoop': 8, 'scoopTime': 0.05}
    },

    // Voices
    'choir': {
        'oscillators': [],
        'source': {'name': 'choir', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.4, 'vibrato': null, 'gain': 0.65
    },

    // Mallets and bells
    'marimba': {
        'oscillators': [],
        'source': {'name': 'marimba', 'width': 0.25, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.6, 'vibrato': null, 'gain': 6.38
    },
    'xylophone': {
        'oscillators': [],
        'source': {'name': 'xylophone', 'width': 0.25, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.4, 'vibrato': null, 'gain': 7.5
    },
    'vibraphone': {
        'oscillators': [],
        'source': {'name': 'vibraphone', 'width': 0.25, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.5, 'vibrato': null, 'gain': 7.5
    },
    'glockenspiel': {
        'oscillators': [],
        'source': {'name': 'glockenspiel', 'width': 0.25, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 1, 'vibrato': null, 'gain': 7.59
    },
    'glockenspielModel': {
        'oscillators': [],
        'source': {'name': 'glockenspielModel', 'width': 0.25, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 1, 'vibrato': null, 'gain': 7.61
    },
    'bell': {
        'oscillators': [],
        'source': {'name': 'bell', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 1.5, 'vibrato': null, 'gain': 7.16
    },
    'steelDrum': {
        'oscillators': [],
        'source': {'name': 'steelDrum', 'width': 0.2, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.6, 'vibrato': null, 'gain': 2.33
    },
    'kalimba': {
        'oscillators': [],
        'source': {'name': 'kalimba', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.6, 'vibrato': null, 'gain': 6.16
    },
    'timpani': {
        'oscillators': [],
        'source': {'name': 'timpani', 'width': 0, 'undamped': null, 'undampedRelease': 0},
        'filter': null,
        'attack': 0.003, 'decay': 1, 'sustain': 1, 'release': 0.8, 'vibrato': null, 'gain': 2.51
    },

    // Synthesizers
    'synthLead': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': -9, 'gain': 0.5},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 9, 'gain': 0.5}
        ],
        'source': null,
        'filter': {'ratio': 8, 'ratioEnd': 5, 'min': 800, 'max': 9000, 'time': 0.15, 'q': 2},
        'attack': 0.008, 'decay': 0.3, 'sustain': 0.8, 'release': 0.1,
        'vibrato': {'rate': 5.5, 'depth': 6, 'delay': 0.3, 'slide': 0}, 'gain': 0.42
    },
    'synthSquare': {
        'oscillators': [
            {'wave': 'square', 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'source': null,
        'filter': null,
        'attack': 0.004, 'decay': 0.2, 'sustain': 0.8, 'release': 0.05, 'vibrato': null, 'gain': 0.19
    },
    'synthSine': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'sine', 'ratio': 2, 'detune': 0, 'gain': 0.08}
        ],
        'source': null,
        'filter': null,
        'attack': 0.012, 'decay': 0.3, 'sustain': 0.95, 'release': 0.1,
        'vibrato': {'rate': 5.5, 'depth': 8, 'delay': 0.3, 'slide': 0}, 'gain': 0.21
    },
    'superSaw': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': -22, 'gain': 0.2},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': -11, 'gain': 0.2},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 0, 'gain': 0.2},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 11, 'gain': 0.2},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 22, 'gain': 0.2}
        ],
        'source': null,
        'filter': {'ratio': 12, 'ratioEnd': 8, 'min': 1500, 'max': 12000, 'time': 0.2, 'q': 1},
        'attack': 0.006, 'decay': 0.3, 'sustain': 0.85, 'release': 0.15, 'vibrato': null, 'gain': 0.66
    },
    'synthPluck': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'source': null,
        'filter': {'ratio': 12, 'ratioEnd': 1.5, 'min': 250, 'max': 12000, 'time': 0.06, 'q': 3},
        'attack': 0.003, 'decay': 0.35, 'sustain': 0, 'release': 0.12, 'vibrato': null, 'gain': 0.46
    },
    'synthPad': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': -11, 'gain': 0.5},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 11, 'gain': 0.5}
        ],
        'source': null,
        'filter': {'ratio': 3, 'ratioEnd': 4, 'min': 500, 'max': 3000, 'time': 0.5, 'q': 0.7},
        'attack': 0.35, 'decay': 0.5, 'sustain': 0.9, 'release': 0.8, 'vibrato': null, 'gain': 0.47
    },
    'synthStrings': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': -14, 'gain': 0.34},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 0, 'gain': 0.33},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 14, 'gain': 0.33}
        ],
        'source': null,
        'filter': {'ratio': 4, 'ratioEnd': 4, 'min': 900, 'max': 4000, 'time': 0.3, 'q': 0.7},
        'attack': 0.22, 'decay': 0.4, 'sustain': 0.9, 'release': 0.6, 'vibrato': null, 'gain': 0.57
    },
    'synthBrass': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': -7, 'gain': 0.5},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 7, 'gain': 0.5}
        ],
        'source': null,
        'filter': {'ratio': 1.5, 'ratioEnd': 7, 'min': 400, 'max': 7000, 'time': 0.07, 'q': 2},
        'attack': 0.02, 'decay': 0.35, 'sustain': 0.8, 'release': 0.1, 'vibrato': null, 'gain': 0.45
    }
};


// The synthesized drum sounds (the others are the drum kit's - see synthKitSounds), each a sequence of tones. A tone is
// an oscillator ("sine", "square", "triangle", "sawtooth") with its "frequency" (Hz), the frequency that it sweeps to
// ("frequencyEnd" - null for none), its "duration" (milliseconds), and its "volume".
const synthSoundTones = {
    // Drum set
    'drumKick808': [
        {'type': 'sine', 'frequency': 120, 'frequencyEnd': 40, 'duration': 600, 'volume': 0.9}
    ]
};


/**
 * The synthesizer's instrument names
 *
 * @type {string[]}
 */
export const synthInstruments = Object.keys(synthInstrumentSettings);


/**
 * The instruments' sources - for each instrument, the name of the instrument whose notes its notes are (see
 * lib/instruments/), or null for an instrument whose notes are oscillators'. An instrument's source is the instrument of
 * its name, but for the overdriven and the distortion guitars - the electric guitar, through their amplifiers.
 *
 * @type {Object<string, ?string>}
 */
export const synthSources = Object.fromEntries(
    Object.entries(synthInstrumentSettings).map(([instrumentName, {source}]) => [instrumentName, source?.name ?? null])
);


// The instruments that play through an amplifier (see Synth.amp) - its distortion. The overdriven and the distortion
// guitars' amplifiers were fitted to recordings of a real distorted guitar's notes.
const synthAmps = {
    'overdriveGuitar': {'gain': 30, 'bias': 0, 'cabinet': 3200, 'tone': [[700, -3, 1], [2500, 6, 1]], 'level': 0.13},
    'distortionGuitar': {'gain': 160, 'bias': 0, 'cabinet': 3200, 'tone': [[700, -6, 1], [2500, 9, 1]], 'level': 0.1}
};


// The instruments that play through a rotary speaker (see Synth.rotary) - the organ's Leslie, its rotors turning slowly
// ("chorale")
const synthRotaries = {
    'organ': {
        'crossover': 800,
        'horn': {'rate': 0.8, 'radius': 0.15, 'depth': 0.35},
        'drum': {'rate': 0.67, 'radius': 0.2, 'depth': 0.15}
    }
};


// The drum kit's sounds - each is a drum's hits (see lib/instruments/drums.js), at its "gain". A sound of a "choke" group
// stops the group's sounds that are ringing (a hi-hat that's closed stops the open hi-hat's ring).
const synthKitSounds = {
    'drumKick': {'drum': 'kick', 'gain': 9.39, 'choke': null},
    'drumSnare': {'drum': 'snare', 'gain': 3.72, 'choke': null},
    'drumBrush': {'drum': 'brushSnare', 'gain': 0.77, 'choke': null},
    'drumRim': {'drum': 'rim', 'gain': 0.91, 'choke': null},
    'drumHihat': {'drum': 'hihat', 'gain': 0.78, 'choke': 'hihat'},
    'drumOpenhat': {'drum': 'openHihat', 'gain': 2.48, 'choke': 'hihat'},
    'drumTomLow': {'drum': 'lowTom', 'gain': 10.0, 'choke': null},
    'drumTomMid': {'drum': 'midTom', 'gain': 7.28, 'choke': null},
    'drumTomHigh': {'drum': 'highTom', 'gain': 7.8, 'choke': null},
    'drumCrash': {'drum': 'crash', 'gain': 5.92, 'choke': null},
    'drumRide': {'drum': 'ride', 'gain': 2.72, 'choke': null},
    'drumRideBell': {'drum': 'rideBell', 'gain': 2.48, 'choke': null},
    'drumShaker': {'drum': 'shaker', 'gain': 0.52, 'choke': null},
    'drumTambourine': {'drum': 'tambourine', 'gain': 1.32, 'choke': null},
    'drumTriangle': {'drum': 'triangle', 'gain': 2.91, 'choke': null},
    'drumClap': {'drum': 'clap', 'gain': 1.56, 'choke': null},
    'drumCowbell': {'drum': 'cowbell', 'gain': 1.52, 'choke': null},
    'drumClave': {'drum': 'claves', 'gain': 1.78, 'choke': null},
    'drumWoodblock': {'drum': 'woodblock', 'gain': 1.14, 'choke': null},
    'drumCongaHigh': {'drum': 'highConga', 'gain': 7.56, 'choke': null},
    'drumCongaLow': {'drum': 'lowConga', 'gain': 6.71, 'choke': null},
    'drumBongoHigh': {'drum': 'highBongo', 'gain': 3.27, 'choke': null},
    'drumBongoLow': {'drum': 'lowBongo', 'gain': 4.61, 'choke': null},
    'drumGuiro': {'drum': 'guiro', 'gain': 1.16, 'choke': null},
    'drumTimbale': {'drum': 'timbale', 'gain': 4.9, 'choke': null}
};


/**
 * The synthesizer's drum sound names
 *
 * @type {string[]}
 */
export const synthSounds = [...Object.keys(synthKitSounds), ...Object.keys(synthSoundTones)];


/**
 * Load instruments' and drum sounds' sources - the instrument modules (see lib/instruments/) that their notes and hits
 * are synthesized by, each of which is imported when it's first loaded, since a song plays only a few instruments. A
 * synthesizer plays only the instruments and the drum sounds whose sources are loaded - load a song's before it's played.
 *
 * @async
 * @param {string[]} [instrumentNames = synthInstruments] - The instruments' names
 * @param {string[]} [soundNames = synthSounds] - The drum sounds' names
 */
export async function synthLoad(instrumentNames = synthInstruments, soundNames = synthSounds) {
    const names = new Set(instrumentNames.map((instrumentName) => synthSources[instrumentName]).filter((name) => name !== null));
    if (soundNames.some((soundName) => Object.hasOwn(synthKitSounds, soundName))) {
        names.add('drums');
    }
    await instrumentsLoad([...names]);
}


// Get the time that a drum sound sounds, in seconds - its tones are scheduled as Synth.playSound schedules them
function soundSeconds(tones) {
    return tones.reduce((seconds, tone) => seconds + tone.duration / 1000, 0);
}


/**
 * The longest time, in seconds, that anything still sounds after a note's release or a drum sound's start - the longest
 * of the instruments' releases and of the drum sounds, and then the reverb's (its room's - its later side's last moment,
 * which is 60 dB down, isn't counted). It is how much longer than its last step a song must be rendered.
 *
 * @type {number}
 */
export const synthTail = Math.max(
    ...Object.values(synthInstrumentSettings).map((instrument) => instrument.release),
    ...Object.values(synthInstrumentSettings).map((instrument) => instrument.source?.undampedRelease ?? 0),
    ...Object.values(synthSoundTones).map(soundSeconds),
    instrumentHitSeconds
) + reverbSeconds;


// The soft clipper's curve - the samples of its input's range, halved
let clipCurveSamples = null;
function clipCurve() {
    if (clipCurveSamples === null) {
        clipCurveSamples = new Float32Array(clipCurveLength);
        for (let ix = 0; ix < clipCurveLength; ix++) {
            const input = clipRange * (2 * ix / (clipCurveLength - 1) - 1);
            const size = Math.abs(input);
            const output = size <= clipKnee ? size : clipKnee + (1 - clipKnee) * Math.tanh((size - clipKnee) / (1 - clipKnee));
            clipCurveSamples[ix] = Math.sign(input) * output;
        }
    }
    return clipCurveSamples;
}


// The reverb's impulse responses, by sample rate
const reverbs = new Map();


/**
 * Get the reverb's impulse response at a sample rate - the room's. Its noise is its own, the same each time (a xorshift
 * generator).
 *
 * @param {number} sampleRate - The sample rate (Hz)
 * @returns {Float32Array} The impulse response's samples
 */
export function reverbImpulse(sampleRate) {
    let samples = reverbs.get(sampleRate) ?? null;
    if (samples === null) {
        const length = Math.ceil(reverbSeconds * sampleRate);
        const predelay = Math.round(reverbPredelay * sampleRate);
        const fadeIn = Math.round(0.02 * sampleRate);
        samples = new Float32Array(length);

        // The reverberation - noise that fades, and darkens as it fades
        let state = 0x2545f491;
        let lowPass = 0;
        for (let ix = predelay; ix < length; ix++) {
            state ^= state << 13;
            state ^= state >>> 17;
            state ^= state << 5;
            const time = ix / sampleRate;
            const cutoff = reverbBright * (reverbDark / reverbBright) ** (time / reverbSeconds);
            lowPass += (1 - Math.exp(-2 * Math.PI * cutoff / sampleRate)) * (state / 0x80000000 - lowPass);
            const fade = 10 ** (-3 * time / reverbSeconds) * Math.min(1, (ix - predelay) / fadeIn);
            samples[ix] = lowPass * fade;
        }

        // The reverberation's energy is one, and the early reflections are on top of it - each a time (seconds) and a
        // level
        let power = 0;
        for (const value of samples) {
            power += value * value;
        }
        const scale = 1 / Math.sqrt(power);
        for (let ix = 0; ix < length; ix++) {
            samples[ix] *= scale;
        }
        for (const [time, level] of reverbReflections) {
            samples[Math.round(time * sampleRate)] += level / 2;
        }
        reverbs.set(sampleRate, samples);
    }
    return samples;
}
