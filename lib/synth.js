// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/synth */

import {
    measuredDynamic, measuredHitDynamic, measuredHitSamples, measuredHitSeconds, measuredIsHeld, measuredSamples
} from './measured.js';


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
// notes would muddy it), at "reverbSend".
const reverbSeconds = 1.6;
const reverbPredelay = 0.012;
const reverbBright = 9000;
const reverbDark = 2500;
const reverbLowCut = 250;
const reverbSend = 0.22;
const reverbReflections = [
    [0.007, 0.5, -0.6], [0.011, 0.42, 0.7], [0.017, 0.36, -0.3], [0.023, 0.3, 0.45],
    [0.031, 0.26, -0.75], [0.041, 0.22, 0.2], [0.053, 0.18, 0.6], [0.067, 0.15, -0.45]
];


// The stereo mix - the steps of a note's or a drum sound's place (its pan) that the synthesizer has a panner for
const panSteps = 20;


// A drum sound's gain envelope - a near-silent floor (exponential ramps cannot reach zero) and a short attack (seconds) -
// and the time constant of a choked sound's fade (seconds)
const soundSilence = 0.0001;
const soundAttack = 0.005;
const chokeTime = 0.015;


// The measured instruments - the most buffers of their notes that are kept, the fewest seconds of a note that are
// synthesized, and how many times a note's seconds are synthesized, so that a longer note may use it (a held note's are
// fewer - its every sample is its harmonics', and it's held for as long as it's played)
const measuredMax = 64;
const measuredSecondsMin = 1;
const measuredAhead = 2;
const measuredHeldAhead = 1.25;


// The plucked strings - the most buffers that are kept, the longest buffer (seconds), the samples that a buffer's end
// fades over, the brightest pluck (a part of the sample rate), and the most damping stages
const stringsMax = 96;
const stringSecondsMax = 4;
const stringFade = 256;
const stringToneMax = 0.45;
const stringStagesMax = 32;


// The amplifiers - the length of the distortion's curve, and the speaker cabinet's low cut (Hz)
const ampCurveLength = 1025;
const ampLowCut = 90;


// The speed of sound (meters per second), and a rotary speaker's delay before its rotors' (seconds) - its Doppler
// shift's delay moves around it
const rotarySpeedOfSound = 343;
const rotaryDelay = 0.002;


/**
 * A synthesizer for one audio context - it owns the context's output chain and its caches (waves, strings, amplifiers,
 * bodies). It is a port of MarkdownUp's note and drum synthesizer (windowPlayNote and windowPlaySound) - its notes and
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
        // reverb, which is mixed with it. The reverb's input is mono, and its output is stereo: its impulse response's
        // channels are each its own.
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
        const channels = reverbChannels(audioContext.sampleRate);
        reverb.buffer = audioContext.createBuffer(channels.length, channels[0].length, audioContext.sampleRate);
        channels.forEach((samples, ixChannel) => reverb.buffer.copyToChannel(samples, ixChannel));
        this.output.connect(send);
        send.connect(lowCut);
        lowCut.connect(reverb);
        reverb.connect(limiter);

        // The caches - the one-second white-noise buffer (for the drum sounds), the periodic waves (by their arrays of
        // harmonic amplitudes), the plucked strings' buffers (by instrument and note), the driven string instruments'
        // amplifiers (by instrument and volume), and the acoustic string instruments' bodies (by instrument)
        this.noiseBuffer = null;
        this.panners = new Map();
        this.waves = new Map();
        this.strings = new Map();
        this.measured = new Map();
        this.chokes = new Map();
        this.amps = new Map();
        this.bodies = new Map();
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
     * @param {number} startTime - When the note starts, in seconds of the audio context's time
     * @param {number} duration - How long the note is held, in seconds
     * @param {number} volume - The note's volume, from 0 to 1
     * @param {number} [pan = 0] - The note's place in the stereo mix, from -1 (left) to 1 (right) - a piano's note is
     *     its key's place, around it
     * @throws {Error} The instrument is unknown
     */
    playNote(noteNumber, instrumentName, startTime, duration, volume, pan = 0) {
        // Unknown instrument?
        if (!Object.hasOwn(synthInstrumentSettings, instrumentName)) {
            throw new Error(`Unknown instrument "${instrumentName}"`);
        }
        const instrument = synthInstrumentSettings[instrumentName];
        const {audioContext} = this;

        // The note's times (seconds) - the note is held from its start to its release, and is silent by its stop. A
        // piano's highest notes have no dampers - they ring on after their release.
        const {filter, vibrato, string, measured} = instrument;
        const frequency = 440 * 2 ** ((noteNumber - 69) / 12);
        const releaseTime = startTime + duration;
        const attackTime = Math.min(startTime + instrument.attack, releaseTime);
        const isUndamped = measured !== null && measured.undamped !== null && noteNumber >= measured.undamped;
        const release = isUndamped ? measured.undampedRelease : instrument.release;
        const stopTime = releaseTime + release;

        // The gain envelope - attack, decay to the sustain level (lower notes ring longer), and release. A driven string
        // instrument's notes are as loud as each other where they are distorted - their amplifier has their volume. The
        // envelope is silent before its first event, too: a source may start a sample before its start time's (a measured
        // note's first sample is its loudest - it would click).
        const drive = string === null ? null : string.drive;
        const peak = instrument.gain * (drive === null ? volume : 1);
        const envelope = audioContext.createGain();
        envelope.gain.value = 0;
        envelope.gain.setValueAtTime(0, startTime);
        envelope.gain.linearRampToValueAtTime(peak, attackTime);
        envelope.gain.setTargetAtTime(peak * instrument.sustain, attackTime, instrument.decay * 2 ** ((60 - noteNumber) / 36));
        envelope.gain.setTargetAtTime(0, releaseTime, release / 6);

        // A driven string instrument's notes are distorted together, by the instrument's amplifier - and an acoustic string
        // instrument's notes resonate in the instrument's body
        const notePan = measured === null ? pan : pan + measured.width * (Math.min(Math.max(noteNumber, 21), 108) - 64.5) / 43.5;
        let destination = this.panner(notePan);
        if (Object.hasOwn(synthRotaries, instrumentName)) {
            destination = this.rotary(instrumentName, synthRotaries[instrumentName], pan);
        } else if (drive !== null) {
            destination = this.amp(instrumentName, drive, volume, pan);
        } else if (string !== null && string.body !== null) {
            destination = this.body(instrumentName, string.body, pan);
        }
        envelope.connect(destination);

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

        // The measured instrument's note, if the instrument is one
        if (measured !== null) {
            const source = audioContext.createBufferSource();
            source.buffer = this.measuredBuffer(instrumentName, measured, noteNumber, volume, stopTime - startTime);
            source.connect(output);
            source.start(startTime);
            source.stop(stopTime);
        }

        // The plucked string, if the instrument is one
        if (string !== null) {
            const source = audioContext.createBufferSource();
            source.buffer = this.stringBuffer(instrumentName, string, noteNumber, frequency);
            source.connect(output);
            source.start(startTime);
            source.stop(stopTime);
        }

        // The oscillators
        for (const {wave, ratio, detune, gain} of instrument.oscillators) {
            const oscillator = audioContext.createOscillator();
            if (typeof wave === 'string') {
                oscillator.type = wave;
            } else {
                oscillator.setPeriodicWave(this.wave(wave));
            }
            oscillator.frequency.setValueAtTime(frequency * ratio, startTime);
            oscillator.detune.setValueAtTime(detune, startTime);
            if (vibratoGain !== null) {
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
        const isMeasured = Object.hasOwn(synthMeasuredSounds, soundName);
        if (!isMeasured && !Object.hasOwn(synthSoundTones, soundName)) {
            throw new Error(`Unknown sound "${soundName}"`);
        }
        const {audioContext} = this;
        const panner = this.panner(pan);

        // A measured drum's hit, at its volume's dynamic - its gain is the hit's volume from its start
        if (isMeasured) {
            const {drum, gain, choke} = synthMeasuredSounds[soundName];
            const source = audioContext.createBufferSource();
            source.buffer = this.measuredHitBuffer(drum, measuredHitDynamic(volume));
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

        // Schedule each tone in the sound's sequence
        let toneTime = startTime;
        let layerTime = startTime;
        for (const tone of synthSoundTones[soundName]) {
            const {type, frequency, duration} = tone;
            const frequencyEnd = tone.frequencyEnd ?? null;
            const filter = tone.filter ?? null;

            // A layered tone starts with the previous tone instead of after it
            if (tone.layer ?? false) {
                toneTime = layerTime;
            }
            const stopTime = toneTime + duration / 1000;

            // Create the source node - a white-noise burst or an oscillator tone
            let source;
            if (type === 'noise') {
                source = audioContext.createBufferSource();
                source.buffer = this.noise();
                // Loop the (one-second) noise buffer so tones longer than it still sustain
                source.loop = true;
            } else {
                source = audioContext.createOscillator();
                source.type = type;
                source.frequency.setValueAtTime(frequency, toneTime);
                if (frequencyEnd !== null) {
                    source.frequency.exponentialRampToValueAtTime(frequencyEnd, stopTime);
                }
            }

            // Optional band filter (e.g., the high frequencies of a cymbal)
            let output = source;
            if (filter !== null) {
                const filterNode = audioContext.createBiquadFilter();
                filterNode.type = filter.type;
                filterNode.frequency.value = filter.frequency;
                source.connect(filterNode);
                output = filterNode;
            }

            // Apply a percussive gain envelope, clamping the attack to the stop time so the ramp events
            // stay ordered even for very short tones
            const gain = audioContext.createGain();
            const attackTime = Math.min(toneTime + soundAttack, stopTime);
            gain.gain.value = soundSilence;
            gain.gain.setValueAtTime(soundSilence, toneTime);
            gain.gain.exponentialRampToValueAtTime(Math.max(soundSilence, tone.volume * volume), attackTime);
            gain.gain.exponentialRampToValueAtTime(soundSilence, stopTime);
            output.connect(gain);
            gain.connect(panner);

            source.start(toneTime);
            source.stop(stopTime);
            layerTime = toneTime;
            toneTime = stopTime;
        }
    }

    // Get the buffer of a measured drum's hit at a dynamic, synthesizing it when it's first played (see lib/measured.js)
    measuredHitBuffer(drumName, dynamic) {
        const key = `drum:${drumName}:${dynamic}`;
        let entry = this.measured.get(key) ?? null;
        if (entry === null) {
            const {sampleRate} = this.audioContext;
            const samples = measuredHitSamples(drumName, dynamic, sampleRate);
            const buffer = this.audioContext.createBuffer(1, samples.length, sampleRate);
            buffer.copyToChannel(samples, 0);
            entry = {buffer, 'seconds': Infinity};
            this.measured.set(key, entry);
        }
        return entry.buffer;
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

    // Get the one-second white-noise buffer (for the drum sounds), creating it on first use
    noise() {
        if (this.noiseBuffer === null) {
            const {sampleRate} = this.audioContext;
            this.noiseBuffer = this.audioContext.createBuffer(1, sampleRate, sampleRate);
            const data = this.noiseBuffer.getChannelData(0);
            for (let ix = 0; ix < data.length; ix++) {
                data[ix] = Math.random() * 2 - 1;
            }
        }
        return this.noiseBuffer;
    }

    // Get the periodic wave for an array of harmonic amplitudes, creating it on first use
    wave(harmonics) {
        let wave = this.waves.get(harmonics) ?? null;
        if (wave === null) {
            const imag = new Float32Array([0, ...harmonics]);
            wave = this.audioContext.createPeriodicWave(new Float32Array(imag.length), imag);
            this.waves.set(harmonics, wave);
        }
        return wave;
    }

    // Get the buffer of a plucked string's note, generating it on first use. The note is generated with the
    // Karplus-Strong algorithm - a pluck (a burst of noise) is put in a delay line that is as long as the note's period,
    // and the delay line's output is filtered and fed back to it, so the pluck rings, and decays, as a string does. The
    // string's settings:
    //
    // - "ring" is the time that it rings (seconds, at middle C), which doubles each "ringSlope" semitones lower
    // - "tone" is the number of the note's harmonics that its pluck has
    // - "pick" is the position along its length that it is plucked at (above 0, to 0.5), which takes harmonics out of the
    //   pluck (null if it takes none out)
    // - "loss" is how fast its high harmonics fade - the frequency (Hz) of the string that loses them as an averaging of
    //   each period does. Every string loses its harmonics at the same rate.
    stringBuffer(instrumentName, string, noteNumber, frequency) {
        // The buffers of the notes that were played are forgotten when there are many
        if (this.strings.size >= stringsMax) {
            this.strings = new Map();
        }
        const key = `${instrumentName}:${noteNumber}`;
        let buffer = this.strings.get(key) ?? null;
        if (buffer === null) {
            const {sampleRate} = this.audioContext;
            const ringSeconds = string.ring * 2 ** ((60 - noteNumber) / string.ringSlope);
            const seconds = Math.min(ringSeconds, stringSecondsMax);
            const length = Math.ceil(seconds * sampleRate);
            buffer = this.audioContext.createBuffer(1, length, sampleRate);
            const samples = buffer.getChannelData(0);

            // The loop is a period long - the delay line, the damping filters, and the all-pass filter that tunes it. A low
            // string is damped more than once each period, and a high string by less than a whole averaging, so that every
            // string's high harmonics fade at the same rate - otherwise a low string's ring on (it buzzes), and a high
            // string's are gone at once (it is dull).
            const period = sampleRate / frequency;
            const loss = string.loss / frequency;
            const stages = Math.min(Math.ceil(loss), stringStagesMax);
            const damp = (1 - Math.sqrt(1 - Math.min(loss / stages, 1))) / 2;
            const delayLength = Math.max(2, Math.floor(period - stages * damp - 0.1));
            const tune = period - stages * damp - delayLength;
            const allpass = (1 - tune) / (1 + tune);
            const feedback = 0.001 ** (1 / (frequency * ringSeconds));

            // The pluck - noise, low-pass filtered (twice) above the string's brightest harmonic, less its echo from the pick
            // position, at full volume
            const pluck = new Float32Array(delayLength);
            const tone = 1 - Math.exp(-2 * Math.PI * Math.min(string.tone * frequency / sampleRate, stringToneMax));
            let noise = 0;
            let noise2 = 0;
            for (let ix = 0; ix < delayLength; ix++) {
                noise += tone * (Math.random() * 2 - 1 - noise);
                noise2 += tone * (noise - noise2);
                pluck[ix] = noise2;
            }
            const delay = new Float32Array(delayLength);
            const pick = string.pick === null ? null : Math.max(1, Math.round(string.pick * delayLength));
            let peak = 0.001;
            for (let ix = 0; ix < delayLength; ix++) {
                delay[ix] = pick === null ? pluck[ix] : pluck[ix] - pluck[(ix + delayLength - pick) % delayLength];
                peak = Math.max(peak, Math.abs(delay[ix]));
            }

            // The string rings, and its last samples fade
            const fade = Math.min(stringFade, length);
            const previous = new Float32Array(stages);
            let ixDelay = 0;
            let allpassIn = 0;
            let allpassOut = 0;
            for (let ix = 0; ix < length; ix++) {
                const current = delay[ixDelay];
                samples[ix] = current / peak * Math.min(1, (length - ix) / fade);
                let damped = feedback * current;
                for (let ixStage = 0; ixStage < stages; ixStage++) {
                    const undamped = damped;
                    damped = (1 - damp) * undamped + damp * previous[ixStage];
                    previous[ixStage] = undamped;
                }
                allpassOut = allpass * damped + allpassIn - allpass * allpassOut;
                allpassIn = damped;
                delay[ixDelay] = allpassOut;
                ixDelay = (ixDelay + 1) % delayLength;
            }
            this.strings.set(key, buffer);
        }
        return buffer;
    }

    // Get the buffer of a measured instrument's note (a piano's, a guitar's) at its volume's dynamic, synthesizing it when
    // it's first played (see lib/measured.js) - or when it's played longer than its buffer. The note's dynamic is its
    // tone, not its loudness - its volume is its envelope's. Only as much of the note as is played is synthesized (twice
    // that, so that a longer note may use it), since most notes are released long before they fade away - a whole note
    // is synthesized once.
    measuredBuffer(instrumentName, measured, noteNumber, volume, seconds) {
        // The buffers of the notes that were played are forgotten when there are many
        if (this.measured.size >= measuredMax) {
            this.measured = new Map();
        }
        const dynamic = measuredDynamic(volume);
        const key = `${instrumentName}:${noteNumber}:${dynamic}`;
        let entry = this.measured.get(key) ?? null;
        if (entry === null || entry.seconds < seconds) {
            const {sampleRate} = this.audioContext;
            const ahead = measuredIsHeld(measured.name) ? measuredHeldAhead : measuredAhead;
            const synthSeconds = Math.max(ahead * seconds, measuredSecondsMin);
            const options = {'decay': measured.decay, 'detune': measured.detune, 'seconds': synthSeconds, 'tilt': measured.tilt};
            const samples = measuredSamples(measured.name, noteNumber, dynamic, sampleRate, options);
            const buffer = this.audioContext.createBuffer(1, samples.length, sampleRate);
            buffer.copyToChannel(samples, 0);

            // A buffer that's shorter than was asked is the whole note
            const bufferSeconds = samples.length / sampleRate;
            entry = {buffer, 'seconds': bufferSeconds < synthSeconds ? Infinity : bufferSeconds};
            this.measured.set(key, entry);
        }
        return entry.buffer;
    }

    // Get the amplifier of a driven string instrument's notes of a volume, creating it on first use - the node that the
    // notes are connected to. The notes are distorted together, as a guitar amplifier distorts a chord, and the distortion
    // holds a note's harmonics as its string fades - as a real overdriven guitar's note sings. An instrument's notes of
    // another volume have an amplifier of their own (a song's voice plays at one volume, so two guitarists don't share an
    // amplifier), and the volume is the amplifier's - the notes' distortion is the same at any volume. The "drive" is the
    // amplifier's "gain" (how hard the notes are driven), its "bias" (the asymmetry of its distortion, which adds the even
    // harmonics), its "cabinet" (the frequency above which its speaker is quiet, in Hz), its "tone" (its resonances - each
    // a frequency, a gain in decibels, and a Q), and its output "level". The overdriven and the distortion guitars'
    // settings were fitted to recordings of a real distorted guitar's notes (see stringBuffer).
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

    // Get the body of an acoustic string instrument, creating it on first use - the node that the instrument's notes are
    // connected to. The body is its resonances - each a frequency (Hz), a gain (decibels), and a Q - which give the
    // strings the warmth of the instrument's wood.
    body(instrumentName, body, pan) {
        const key = `${instrumentName}:${pan}`;
        let input = this.bodies.get(key) ?? null;
        if (input === null) {
            input = this.audioContext.createGain();
            let node = input;
            for (const [frequency, gain, quality] of body) {
                const resonance = this.audioContext.createBiquadFilter();
                resonance.type = 'peaking';
                resonance.frequency.value = frequency;
                resonance.gain.value = gain;
                resonance.Q.value = quality;
                node.connect(resonance);
                node = resonance;
            }
            node.connect(this.panner(pan));
            this.bodies.set(key, input);
        }
        return input;
    }
}


// The instrument harmonic amplitudes that are shared by more than one oscillator
const reedHarmonics = [1, 0.55, 0.8, 0.4, 0.5, 0.22, 0.25, 0.1];


// The instruments. An instrument's note is the sum of its "oscillators" - each a "wave" (an oscillator type or an array
// of harmonic amplitudes), a frequency "ratio" to the note's, a "detune" (cents), and a "gain" - of its plucked
// "string", if it is not null (see Synth.stringBuffer), and of its "measured" note, if it is not null (see
// Synth.measuredBuffer), through an optional low-pass "filter" and a gain envelope. A measured instrument's note is its
// "name"'s (see lib/measured.js), its "detune" is its strings' (cents - null for a tuned instrument's), its "tilt"
// brightens it (dB per octave above 1 kHz), its "decay" is how much faster it fades than the measured instrument's (a
// shorter string's note fades faster), "width" is how far its lowest and highest notes are from its pan (a piano is
// heard from the player's seat: its low notes on the left, its high notes on the right), and its notes from "undamped"
// up (null for none) have no dampers, so they fade over "undampedRelease" (seconds) when they're released. A
// string's "drive" is its amplifier's distortion, or null (see Synth.amp), and its "body" is its instrument's
// resonances, or null (see Synth.body). The filter's cutoff moves from "ratio" to "ratioEnd" times the note's frequency
// (clamped to "min" and "max" Hz) with the time constant "time" (seconds), and "q" is its resonance. The envelope rises
// to the instrument's "gain" over "attack" (seconds), falls to the "sustain" level with the time constant "decay"
// (seconds, at middle C) while the note is held, and then to silence over "release" (seconds). The optional "vibrato"
// has a "rate" (Hz), a "depth" (cents), and a "delay" (seconds) before it fades in.
const synthInstrumentSettings = {
    // Keyboards
    'piano': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'piano', 'detune': null, 'tilt': 0, 'width': 0.25, 'undamped': 89, 'undampedRelease': 0.8, 'decay': 1},
        'filter': null,
        'attack': 0.001, 'decay': 1, 'sustain': 1, 'release': 0.15, 'vibrato': null, 'gain': 0.68
    },
    'honkyTonkPiano': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'piano', 'detune': 14, 'tilt': 0, 'width': 0.25, 'undamped': 89, 'undampedRelease': 0.8, 'decay': 1},
        'filter': null,
        'attack': 0.001, 'decay': 1, 'sustain': 1, 'release': 0.15, 'vibrato': null, 'gain': 0.8
    },
    'electricPiano': {
        'oscillators': [
            {'wave': [1, 0.3, 0.05, 0.25, 0.03, 0.06], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 9, 'ratioEnd': 2.2, 'min': 400, 'max': 16000, 'time': 0.15, 'q': 0.7},
        'attack': 0.003, 'decay': 1.3, 'sustain': 0, 'release': 0.2, 'vibrato': null, 'gain': 0.24
    },
    'clavinet': {
        'oscillators': [
            {'wave': 'square', 'ratio': 1, 'detune': 0, 'gain': 0.6},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 4, 'gain': 0.4}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 14, 'ratioEnd': 3, 'min': 500, 'max': 16000, 'time': 0.1, 'q': 3},
        'attack': 0.002, 'decay': 0.45, 'sustain': 0, 'release': 0.06, 'vibrato': null, 'gain': 0.35
    },
    'organ': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'organ', 'detune': null, 'tilt': 0, 'width': 0, 'undamped': null, 'undampedRelease': 0, 'decay': 1},
        'filter': null,
        'attack': 0.001, 'decay': 1, 'sustain': 1, 'release': 0.01, 'vibrato': null, 'gain': 0.5
    },
    'pipeOrgan': {
        'oscillators': [
            {'wave': [1, 0.5, 0.35, 0.3, 0.1, 0.2, 0, 0.15], 'ratio': 1, 'detune': 0, 'gain': 0.7},
            {'wave': 'sine', 'ratio': 0.5, 'detune': 0, 'gain': 0.35},
            {'wave': 'sine', 'ratio': 2, 'detune': 3, 'gain': 0.25}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.06, 'decay': 0.1, 'sustain': 1, 'release': 0.3, 'vibrato': null, 'gain': 0.33
    },
    'harpsichord': {
        'oscillators': [],
        'string': {
            'ring': 2.2, 'ringSlope': 24, 'tone': 40, 'pick': 0.1, 'loss': 370,
            'body': null, 'drive': null
        },
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.79
    },
    'accordion': {
        'oscillators': [
            {'wave': reedHarmonics, 'ratio': 1, 'detune': -9, 'gain': 0.5},
            {'wave': reedHarmonics, 'ratio': 1, 'detune': 9, 'gain': 0.5}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 8, 'ratioEnd': 8, 'min': 1500, 'max': 6000, 'time': 0.1, 'q': 0.7},
        'attack': 0.05, 'decay': 0.2, 'sustain': 0.95, 'release': 0.1, 'vibrato': null, 'gain': 0.44
    },
    'celesta': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'sine', 'ratio': 2, 'detune': 0, 'gain': 0.2},
            {'wave': 'sine', 'ratio': 4, 'detune': 0, 'gain': 0.12}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 0.7, 'sustain': 0, 'release': 0.3, 'vibrato': null, 'gain': 0.27
    },
    'musicBox': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'sine', 'ratio': 3, 'detune': 0, 'gain': 0.3},
            {'wave': 'sine', 'ratio': 6.3, 'detune': 0, 'gain': 0.1}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.001, 'decay': 0.9, 'sustain': 0, 'release': 0.5, 'vibrato': null, 'gain': 0.24
    },

    // Guitars, plucked strings, and basses
    'guitar': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'guitar', 'detune': null, 'tilt': 0, 'width': 0, 'undamped': null, 'undampedRelease': 0, 'decay': 1},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.2, 'vibrato': null, 'gain': 0.33
    },
    'acousticGuitar': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'guitar', 'detune': null, 'tilt': 4, 'width': 0, 'undamped': null, 'undampedRelease': 0, 'decay': 1},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.2, 'vibrato': null, 'gain': 0.29
    },
    'electricGuitar': {
        'oscillators': [],
        'string': {
            'ring': 3, 'ringSlope': 24, 'tone': 14, 'pick': 0.18, 'loss': 400,
            'body': null, 'drive': null
        },
        'measured': null,
        'filter': {'ratio': 1, 'ratioEnd': 1, 'min': 6000, 'max': 6000, 'time': 0.1, 'q': 0.7},
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.15, 'vibrato': null, 'gain': 0.71
    },
    'mutedGuitar': {
        'oscillators': [],
        'string': {
            'ring': 0.22, 'ringSlope': 24, 'tone': 6, 'pick': 0.2, 'loss': 440,
            'body': null, 'drive': null
        },
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.05, 'vibrato': null, 'gain': 0.79
    },
    'overdriveGuitar': {
        'oscillators': [],
        'string': {
            'ring': 8, 'ringSlope': 24, 'tone': 2, 'pick': null, 'loss': 60,
            'body': null, 'drive': {'gain': 30, 'bias': 0, 'cabinet': 3200, 'tone': [[700, -3, 1], [2500, 6, 1]], 'level': 0.13}
        },
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.06, 'vibrato': null, 'gain': 0.9
    },
    'distortionGuitar': {
        'oscillators': [],
        'string': {
            'ring': 12, 'ringSlope': 24, 'tone': 2, 'pick': null, 'loss': 60,
            'body': null, 'drive': {'gain': 160, 'bias': 0, 'cabinet': 3200, 'tone': [[700, -6, 1], [2500, 9, 1]], 'level': 0.1}
        },
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.05, 'vibrato': null, 'gain': 0.9
    },
    'steelGuitar': {
        'oscillators': [
            {'wave': [1, 0.45, 0.25, 0.12, 0.06], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 8, 'ratioEnd': 4, 'min': 500, 'max': 8000, 'time': 0.4, 'q': 0.7},
        'attack': 0.03, 'decay': 2.2, 'sustain': 0.35, 'release': 0.35,
        'vibrato': {'rate': 5, 'depth': 12, 'delay': 0.15}, 'gain': 0.25
    },
    'banjo': {
        'oscillators': [],
        'string': {
            'ring': 0.9, 'ringSlope': 24, 'tone': 30, 'pick': 0.07, 'loss': 370,
            'body': null, 'drive': null
        },
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.79
    },
    'mandolin': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'guitar', 'detune': 4, 'tilt': 7, 'width': 0, 'undamped': null, 'undampedRelease': 0, 'decay': 2.5},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.15
    },
    'ukulele': {
        'oscillators': [],
        'string': {
            'ring': 1, 'ringSlope': 24, 'tone': 10, 'pick': 0.25, 'loss': 440,
            'body': null, 'drive': null
        },
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.12, 'vibrato': null, 'gain': 0.8
    },
    'harp': {
        'oscillators': [],
        'string': {
            'ring': 3.6, 'ringSlope': 24, 'tone': 8, 'pick': 0.4, 'loss': 440,
            'body': [[150, 3, 1]], 'drive': null
        },
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.5, 'vibrato': null, 'gain': 0.65
    },
    'sitar': {
        'oscillators': [],
        'string': {
            'ring': 3.5, 'ringSlope': 24, 'tone': 40, 'pick': 0.04, 'loss': 330,
            'body': null, 'drive': null
        },
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.3, 'vibrato': null, 'gain': 0.79
    },
    'bass': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'electricBass', 'detune': null, 'tilt': -8, 'width': 0, 'undamped': null, 'undampedRelease': 0, 'decay': 1},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.08, 'vibrato': null, 'gain': 0.43
    },
    'uprightBass': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'bass', 'detune': null, 'tilt': 0, 'width': 0, 'undamped': null, 'undampedRelease': 0, 'decay': 1},
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.12, 'vibrato': null, 'gain': 0.17
    },
    'slapBass': {
        'oscillators': [],
        'string': {
            'ring': 2.4, 'ringSlope': 24, 'tone': 40, 'pick': 0.1, 'loss': 422,
            'body': null, 'drive': null
        },
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.06, 'vibrato': null, 'gain': 0.79
    },
    'synthBass': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 12, 'ratioEnd': 2, 'min': 120, 'max': 6000, 'time': 0.07, 'q': 5},
        'attack': 0.004, 'decay': 0.25, 'sustain': 0.55, 'release': 0.08, 'vibrato': null, 'gain': 0.43
    },
    'acidBass': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 10, 'ratioEnd': 1.5, 'min': 100, 'max': 8000, 'time': 0.11, 'q': 12},
        'attack': 0.003, 'decay': 0.2, 'sustain': 0.5, 'release': 0.05, 'vibrato': null, 'gain': 0.36
    },
    'subBass': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'sine', 'ratio': 2, 'detune': 0, 'gain': 0.12}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.006, 'decay': 1.4, 'sustain': 0.25, 'release': 0.15, 'vibrato': null, 'gain': 0.35
    },

    // Strings, brass, woodwinds, and reeds
    'strings': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'strings', 'detune': null, 'tilt': 0, 'width': -0.3, 'undamped': null, 'undampedRelease': 0, 'decay': 1},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.35, 'vibrato': null, 'gain': 0.5
    },
    'violin': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'violin', 'detune': null, 'tilt': 0, 'width': 0, 'undamped': null, 'undampedRelease': 0, 'decay': 1},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.25, 'vibrato': null, 'gain': 0.72
    },
    'cello': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'cello', 'detune': null, 'tilt': 0, 'width': 0, 'undamped': null, 'undampedRelease': 0, 'decay': 1},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.3, 'vibrato': null, 'gain': 0.75
    },
    'pizzicato': {
        'oscillators': [],
        'string': {
            'ring': 0.5, 'ringSlope': 24, 'tone': 8, 'pick': 0.3, 'loss': 440,
            'body': null, 'drive': null
        },
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.8
    },
    'brass': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 1.5, 'ratioEnd': 6, 'min': 400, 'max': 6000, 'time': 0.05, 'q': 1},
        'attack': 0.035, 'decay': 0.4, 'sustain': 0.8, 'release': 0.1,
        'vibrato': {'rate': 5, 'depth': 4, 'delay': 0.3}, 'gain': 0.32
    },
    'trumpet': {
        'oscillators': [
            {'wave': [1, 0.9, 0.8, 0.65, 0.5, 0.38, 0.28, 0.2, 0.13, 0.08], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 2, 'ratioEnd': 9, 'min': 600, 'max': 9000, 'time': 0.03, 'q': 1.2},
        'attack': 0.02, 'decay': 0.4, 'sustain': 0.85, 'release': 0.08,
        'vibrato': {'rate': 5.5, 'depth': 6, 'delay': 0.35}, 'gain': 0.33
    },
    'mutedTrumpet': {
        'oscillators': [
            {'wave': [0.35, 0.5, 0.8, 1, 0.85, 0.6, 0.45, 0.3, 0.2, 0.1], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.015, 'decay': 0.3, 'sustain': 0.8, 'release': 0.06, 'vibrato': null, 'gain': 0.41
    },
    'trombone': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 1.2, 'ratioEnd': 5, 'min': 300, 'max': 3500, 'time': 0.06, 'q': 1},
        'attack': 0.05, 'decay': 0.4, 'sustain': 0.85, 'release': 0.12,
        'vibrato': {'rate': 4.5, 'depth': 4, 'delay': 0.4}, 'gain': 0.33
    },
    'frenchHorn': {
        'oscillators': [
            {'wave': [1, 0.6, 0.35, 0.15, 0.08, 0.03], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 1.5, 'ratioEnd': 4, 'min': 300, 'max': 2500, 'time': 0.08, 'q': 0.7},
        'attack': 0.07, 'decay': 0.4, 'sustain': 0.9, 'release': 0.18, 'vibrato': null, 'gain': 0.27
    },
    'tuba': {
        'oscillators': [
            {'wave': [1, 0.55, 0.3, 0.15, 0.07], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 2, 'ratioEnd': 4, 'min': 150, 'max': 1500, 'time': 0.06, 'q': 0.7},
        'attack': 0.05, 'decay': 0.4, 'sustain': 0.9, 'release': 0.12, 'vibrato': null, 'gain': 0.29
    },
    'saxophone': {
        'oscillators': [
            {'wave': [1, 0.8, 0.6, 0.45, 0.3, 0.22, 0.15, 0.1, 0.06], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 3, 'ratioEnd': 5, 'min': 600, 'max': 4000, 'time': 0.06, 'q': 2},
        'attack': 0.03, 'decay': 0.4, 'sustain': 0.85, 'release': 0.1,
        'vibrato': {'rate': 5.2, 'depth': 9, 'delay': 0.25}, 'gain': 0.29
    },
    'flute': {
        'oscillators': [
            {'wave': [1, 0.3, 0.1, 0.04], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.06, 'decay': 0.3, 'sustain': 0.9, 'release': 0.12,
        'vibrato': {'rate': 5, 'depth': 9, 'delay': 0.2}, 'gain': 0.22
    },
    'panFlute': {
        'oscillators': [
            {'wave': [1, 0.12, 0.22, 0.03, 0.05], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.05, 'decay': 0.5, 'sustain': 0.75, 'release': 0.15,
        'vibrato': {'rate': 4.5, 'depth': 6, 'delay': 0.3}, 'gain': 0.21
    },
    'whistle': {
        'oscillators': [
            {'wave': [1, 0.06, 0.02], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.03, 'decay': 0.3, 'sustain': 0.9, 'release': 0.08,
        'vibrato': {'rate': 5.5, 'depth': 5, 'delay': 0.25}, 'gain': 0.21
    },
    'clarinet': {
        'oscillators': [
            {'wave': [1, 0.02, 0.5, 0.02, 0.28, 0.02, 0.12, 0, 0.05], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.04, 'decay': 0.3, 'sustain': 0.9, 'release': 0.1, 'vibrato': null, 'gain': 0.21
    },
    'oboe': {
        'oscillators': [
            {'wave': [0.45, 1, 0.85, 0.7, 0.5, 0.35, 0.22, 0.12, 0.06], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.03, 'decay': 0.3, 'sustain': 0.9, 'release': 0.08,
        'vibrato': {'rate': 5.5, 'depth': 6, 'delay': 0.25}, 'gain': 0.33
    },
    'bassoon': {
        'oscillators': [
            {'wave': [1, 0.9, 0.65, 0.4, 0.5, 0.3, 0.15, 0.08], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 8, 'ratioEnd': 8, 'min': 500, 'max': 2500, 'time': 0.1, 'q': 1},
        'attack': 0.04, 'decay': 0.3, 'sustain': 0.9, 'release': 0.1, 'vibrato': null, 'gain': 0.34
    },
    'harmonica': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'harmonica', 'detune': null, 'tilt': 0, 'width': 0, 'undamped': null, 'undampedRelease': 0, 'decay': 1},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.1, 'vibrato': null, 'gain': 0.76
    },

    // Voices
    'choir': {
        'oscillators': [],
        'string': null,
        'measured': {'name': 'choir', 'detune': null, 'tilt': 0, 'width': 0, 'undamped': null, 'undampedRelease': 0, 'decay': 1},
        'filter': null,
        'attack': 0.005, 'decay': 1, 'sustain': 1, 'release': 0.4, 'vibrato': null, 'gain': 0.65
    },

    // Mallets and bells
    'marimba': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'sine', 'ratio': 4, 'detune': 0, 'gain': 0.2}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 12, 'ratioEnd': 1.5, 'min': 200, 'max': 16000, 'time': 0.04, 'q': 0.7},
        'attack': 0.002, 'decay': 0.3, 'sustain': 0, 'release': 0.1, 'vibrato': null, 'gain': 0.35
    },
    'xylophone': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'sine', 'ratio': 3, 'detune': 0, 'gain': 0.3}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.001, 'decay': 0.12, 'sustain': 0, 'release': 0.06, 'vibrato': null, 'gain': 0.55
    },
    'vibraphone': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'sine', 'ratio': 4, 'detune': 0, 'gain': 0.25},
            {'wave': 'sine', 'ratio': 10, 'detune': 0, 'gain': 0.06}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 14, 'ratioEnd': 5, 'min': 400, 'max': 16000, 'time': 0.3, 'q': 0.7},
        'attack': 0.002, 'decay': 1.6, 'sustain': 0, 'release': 0.3, 'vibrato': null, 'gain': 0.23
    },
    'glockenspiel': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'sine', 'ratio': 2.76, 'detune': 0, 'gain': 0.28},
            {'wave': 'sine', 'ratio': 5.4, 'detune': 0, 'gain': 0.12}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.001, 'decay': 0.7, 'sustain': 0, 'release': 0.4, 'vibrato': null, 'gain': 0.26
    },
    'bell': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'sine', 'ratio': 2.76, 'detune': 0, 'gain': 0.45},
            {'wave': 'sine', 'ratio': 5.4, 'detune': 0, 'gain': 0.25},
            {'wave': 'sine', 'ratio': 8.93, 'detune': 0, 'gain': 0.1}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 1.3, 'sustain': 0, 'release': 0.5, 'vibrato': null, 'gain': 0.21
    },
    'steelDrum': {
        'oscillators': [
            {'wave': [1, 0.55, 0.12, 0.2], 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 10, 'ratioEnd': 3, 'min': 400, 'max': 16000, 'time': 0.08, 'q': 0.7},
        'attack': 0.003, 'decay': 0.5, 'sustain': 0, 'release': 0.15, 'vibrato': null, 'gain': 0.34
    },
    'kalimba': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'triangle', 'ratio': 1, 'detune': 0, 'gain': 0.2},
            {'wave': 'sine', 'ratio': 5.6, 'detune': 0, 'gain': 0.12}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.002, 'decay': 0.45, 'sustain': 0, 'release': 0.2, 'vibrato': null, 'gain': 0.29
    },
    'timpani': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'sine', 'ratio': 1.5, 'detune': 0, 'gain': 0.45},
            {'wave': 'sine', 'ratio': 1.99, 'detune': 0, 'gain': 0.25},
            {'wave': 'sine', 'ratio': 2.44, 'detune': 0, 'gain': 0.12}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 10, 'ratioEnd': 3, 'min': 150, 'max': 2000, 'time': 0.1, 'q': 0.7},
        'attack': 0.003, 'decay': 0.8, 'sustain': 0, 'release': 0.5, 'vibrato': null, 'gain': 0.24
    },

    // Synthesizers
    'synthLead': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': -9, 'gain': 0.5},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 9, 'gain': 0.5}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 8, 'ratioEnd': 5, 'min': 800, 'max': 9000, 'time': 0.15, 'q': 2},
        'attack': 0.008, 'decay': 0.3, 'sustain': 0.8, 'release': 0.1,
        'vibrato': {'rate': 5.5, 'depth': 6, 'delay': 0.3}, 'gain': 0.42
    },
    'synthSquare': {
        'oscillators': [
            {'wave': 'square', 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.004, 'decay': 0.2, 'sustain': 0.8, 'release': 0.05, 'vibrato': null, 'gain': 0.19
    },
    'synthSine': {
        'oscillators': [
            {'wave': 'sine', 'ratio': 1, 'detune': 0, 'gain': 1},
            {'wave': 'sine', 'ratio': 2, 'detune': 0, 'gain': 0.08}
        ],
        'string': null,
        'measured': null,
        'filter': null,
        'attack': 0.012, 'decay': 0.3, 'sustain': 0.95, 'release': 0.1,
        'vibrato': {'rate': 5.5, 'depth': 8, 'delay': 0.3}, 'gain': 0.21
    },
    'superSaw': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': -22, 'gain': 0.2},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': -11, 'gain': 0.2},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 0, 'gain': 0.2},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 11, 'gain': 0.2},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 22, 'gain': 0.2}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 12, 'ratioEnd': 8, 'min': 1500, 'max': 12000, 'time': 0.2, 'q': 1},
        'attack': 0.006, 'decay': 0.3, 'sustain': 0.85, 'release': 0.15, 'vibrato': null, 'gain': 0.66
    },
    'synthPluck': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 0, 'gain': 1}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 12, 'ratioEnd': 1.5, 'min': 250, 'max': 12000, 'time': 0.06, 'q': 3},
        'attack': 0.003, 'decay': 0.35, 'sustain': 0, 'release': 0.12, 'vibrato': null, 'gain': 0.46
    },
    'synthPad': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': -11, 'gain': 0.5},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 11, 'gain': 0.5}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 3, 'ratioEnd': 4, 'min': 500, 'max': 3000, 'time': 0.5, 'q': 0.7},
        'attack': 0.35, 'decay': 0.5, 'sustain': 0.9, 'release': 0.8, 'vibrato': null, 'gain': 0.47
    },
    'synthStrings': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': -14, 'gain': 0.34},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 0, 'gain': 0.33},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 14, 'gain': 0.33}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 4, 'ratioEnd': 4, 'min': 900, 'max': 4000, 'time': 0.3, 'q': 0.7},
        'attack': 0.22, 'decay': 0.4, 'sustain': 0.9, 'release': 0.6, 'vibrato': null, 'gain': 0.57
    },
    'synthBrass': {
        'oscillators': [
            {'wave': 'sawtooth', 'ratio': 1, 'detune': -7, 'gain': 0.5},
            {'wave': 'sawtooth', 'ratio': 1, 'detune': 7, 'gain': 0.5}
        ],
        'string': null,
        'measured': null,
        'filter': {'ratio': 1.5, 'ratioEnd': 7, 'min': 400, 'max': 7000, 'time': 0.07, 'q': 2},
        'attack': 0.02, 'decay': 0.35, 'sustain': 0.8, 'release': 0.1, 'vibrato': null, 'gain': 0.45
    }
};


// The drum sounds, each a sequence of tones. A tone is one of an oscillator ("sine", "square", "triangle", "sawtooth")
// or a "noise" burst, with its "duration" (milliseconds) and its "volume". "frequencyEnd" ramps the oscillator pitch
// for sweeps, "filter" band-passes the source (e.g. cymbals), and "layer" starts it with the previous tone instead of
// after it.
const synthSoundTones = {
    // Drum set
    'drumKick808': [
        {'type': 'sine', 'frequency': 120, 'frequencyEnd': 40, 'duration': 600, 'volume': 0.9}
    ],
    'drumClap': [
        {'type': 'noise', 'duration': 120, 'volume': 0.5, 'filter': {'type': 'highpass', 'frequency': 1000}}
    ],

    // Percussion
    'drumCowbell': [
        {'type': 'square', 'frequency': 545, 'duration': 280, 'volume': 0.2, 'filter': {'type': 'bandpass', 'frequency': 2600}},
        {
            'type': 'square', 'frequency': 815, 'duration': 280, 'volume': 0.2,
            'filter': {'type': 'bandpass', 'frequency': 2600}, 'layer': true
        }
    ],
    'drumClave': [
        {'type': 'sine', 'frequency': 2450, 'duration': 70, 'volume': 0.5}
    ],
    'drumWoodblock': [
        {'type': 'triangle', 'frequency': 1050, 'duration': 60, 'volume': 0.5}
    ],
    'drumCongaHigh': [
        {'type': 'sine', 'frequency': 340, 'frequencyEnd': 250, 'duration': 180, 'volume': 0.6}
    ],
    'drumCongaLow': [
        {'type': 'sine', 'frequency': 230, 'frequencyEnd': 165, 'duration': 240, 'volume': 0.6}
    ],
    'drumBongoHigh': [
        {'type': 'sine', 'frequency': 520, 'frequencyEnd': 400, 'duration': 110, 'volume': 0.6}
    ],
    'drumBongoLow': [
        {'type': 'sine', 'frequency': 400, 'frequencyEnd': 300, 'duration': 140, 'volume': 0.6}
    ],
    'drumTimbale': [
        {'type': 'triangle', 'frequency': 700, 'frequencyEnd': 480, 'duration': 160, 'volume': 0.5},
        {'type': 'noise', 'duration': 40, 'volume': 0.2, 'filter': {'type': 'bandpass', 'frequency': 4000}, 'layer': true}
    ],
    'drumGuiro': [
        {'type': 'noise', 'duration': 60, 'volume': 0.25, 'filter': {'type': 'bandpass', 'frequency': 4500}},
        {'type': 'noise', 'duration': 140, 'volume': 0.3, 'filter': {'type': 'bandpass', 'frequency': 5200}}
    ]
};


/**
 * The synthesizer's instrument names
 *
 * @type {string[]}
 */
export const synthInstruments = Object.keys(synthInstrumentSettings);


// The instruments that play through a rotary speaker (see Synth.rotary) - the organ's Leslie, its rotors turning slowly
// ("chorale")
const synthRotaries = {
    'organ': {
        'crossover': 800,
        'horn': {'rate': 0.8, 'radius': 0.15, 'depth': 0.35},
        'drum': {'rate': 0.67, 'radius': 0.2, 'depth': 0.15}
    }
};


// The measured drum sounds - each is a measured drum's hits (see lib/measured.js), at its "gain". A sound of a "choke"
// group stops the group's sounds that are ringing (a hi-hat that's closed stops the open hi-hat's ring).
const synthMeasuredSounds = {
    'drumKick': {'drum': 'kick', 'gain': 9.39, 'choke': null},
    'drumSnare': {'drum': 'snare', 'gain': 4.22, 'choke': null},
    'drumBrush': {'drum': 'brushSnare', 'gain': 0.95, 'choke': null},
    'drumRim': {'drum': 'rim', 'gain': 0.91, 'choke': null},
    'drumHihat': {'drum': 'hihat', 'gain': 0.78, 'choke': 'hihat'},
    'drumOpenhat': {'drum': 'openHihat', 'gain': 2.48, 'choke': 'hihat'},
    'drumTomLow': {'drum': 'lowTom', 'gain': 9.02, 'choke': null},
    'drumTomMid': {'drum': 'midTom', 'gain': 6.72, 'choke': null},
    'drumTomHigh': {'drum': 'highTom', 'gain': 6.72, 'choke': null},
    'drumCrash': {'drum': 'crash', 'gain': 5.92, 'choke': null},
    'drumRide': {'drum': 'ride', 'gain': 2.72, 'choke': null},
    'drumRideBell': {'drum': 'rideBell', 'gain': 2.48, 'choke': null},
    'drumShaker': {'drum': 'shaker', 'gain': 0.52, 'choke': null},
    'drumTambourine': {'drum': 'tambourine', 'gain': 1.32, 'choke': null},
    'drumTriangle': {'drum': 'triangle', 'gain': 2.91, 'choke': null}
};


/**
 * The synthesizer's drum sound names
 *
 * @type {string[]}
 */
export const synthSounds = [...Object.keys(synthMeasuredSounds), ...Object.keys(synthSoundTones)];


// Get the time that a drum sound sounds, in seconds - its tones are scheduled as Synth.playSound schedules them
function soundSeconds(tones) {
    let seconds = 0;
    let toneTime = 0;
    let layerTime = 0;
    for (const tone of tones) {
        if (tone.layer ?? false) {
            toneTime = layerTime;
        }
        layerTime = toneTime;
        toneTime += tone.duration / 1000;
        seconds = Math.max(seconds, toneTime);
    }
    return seconds;
}


/**
 * The longest time, in seconds, that anything still sounds after a note's release or a drum sound's start - the longest
 * of the instruments' releases and of the drum sounds, and then the reverb's. It is how much longer than its last step
 * a song must be rendered.
 *
 * @type {number}
 */
export const synthTail = Math.max(
    ...Object.values(synthInstrumentSettings).map((instrument) => instrument.release),
    ...Object.values(synthInstrumentSettings).map((instrument) => instrument.measured?.undampedRelease ?? 0),
    ...Object.values(synthSoundTones).map(soundSeconds),
    measuredHitSeconds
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
 * Get the reverb's impulse response at a sample rate - its left and right channels. Its noise is its own, the same each
 * time (a xorshift generator), and its channels' noises are their own - so the reverb is wide.
 *
 * @param {number} sampleRate - The sample rate (Hz)
 * @returns {Float32Array[]} The left and the right channels
 */
export function reverbChannels(sampleRate) {
    let channels = reverbs.get(sampleRate) ?? null;
    if (channels === null) {
        const length = Math.ceil(reverbSeconds * sampleRate);
        const predelay = Math.round(reverbPredelay * sampleRate);
        const fadeIn = Math.round(0.02 * sampleRate);
        let state = 0x2545f491;
        channels = [-1, 1].map((side) => {
            const samples = new Float32Array(length);

            // The reverberation - noise that fades, and darkens as it fades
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

            // The reverberation's energy is one, and the early reflections are on top of it - each a time (seconds),
            // a level, and a pan (louder on its side)
            let power = 0;
            for (const value of samples) {
                power += value * value;
            }
            const scale = 1 / Math.sqrt(power);
            for (let ix = 0; ix < length; ix++) {
                samples[ix] *= scale;
            }
            for (const [time, level, pan] of reverbReflections) {
                samples[Math.round(time * sampleRate)] += level * (1 + side * pan) / 2;
            }
            return samples;
        });
        reverbs.set(sampleRate, channels);
    }
    return channels;
}
