// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Synth, synthInstruments, synthSounds, synthTail} from '../../lib/synth.js';
import {drums, instruments} from '../../lib/music.js';
import {MockAudioContext} from './audioMock.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Create a synthesizer of a mock audio context. The nodes of the synthesizer's output chain are forgotten - the mock
// audio context's nodes are those of the notes and the drum sounds that are played.
function testSynth() {
    const context = new MockAudioContext();
    const synth = new Synth(context);
    const {output} = synth;
    for (const nodes of [context.nodes, context.gains, context.compressors]) {
        nodes.length = 0;
    }
    return {synth, context, output};
}


// Get the frequency of a MIDI note number
const noteFrequency = (noteNumber) => 440 * 2 ** ((noteNumber - 69) / 12);


// Get the values of an audio parameter's exponential ramps
const paramRamps = (param) => param.events.filter(([eventType]) => eventType === 'exponential').map(([, value]) => value);


test('Synth, output', () => {
    const context = new MockAudioContext();
    const synth = new Synth(context);

    // The output is connected to a limiter, whose make-up gain is undone, that's connected to the destination
    assert.deepEqual(context.nodes.map((node) => node.kind), ['dynamicsCompressor', 'gain', 'gain']);
    const [limiter] = context.compressors;
    const [trim, output] = context.gains;
    assert.equal(synth.output, output);
    assert.equal(output.gain.value, 1);
    assert.deepEqual(output.gain.events, []);
    assert.deepEqual(output.connections, [limiter]);
    assert.deepEqual(
        [limiter.threshold.value, limiter.knee.value, limiter.ratio.value, limiter.attack.value, limiter.release.value],
        [-3, 0, 20, 0.003, 0.25]
    );
    assert.deepEqual(limiter.connections, [trim]);
    assert.equal(trim.gain.value.toFixed(4), '0.8213');
    assert.deepEqual(trim.connections, [context.destination]);
    assert.deepEqual(context.destination.connections, []);

    // Nothing is generated until it's played
    assert.deepEqual(context.buffers, []);
    assert.deepEqual(context.waves, []);
    assert.deepEqual(context.tones, []);

    // Every note and drum sound is connected to the output
    synth.playSound('drumKick', 0, 1);
    synth.playSound('drumHihat', 0, 1);
    synth.playSound('drumHihat', 0.5, 1);
    synth.playNote(60, 'piano', 0, 0.5, 1);
    assert.equal(context.compressors.length, 1);
    assert.equal(context.buffers.length, 1);
    assert.equal(context.gains.filter((gain) => gain.connections.includes(output)).length, 4);
    assert.equal(context.nodes.filter((node) => node.connections.includes(context.destination)).length, 1);

    // A synthesizer that plays into a node, not the context's destination
    const node = context.createGain();
    const nodeSynth = new Synth(context, node);
    assert.deepEqual(context.gains.at(-2).connections, [node]);
    assert.notEqual(nodeSynth.output, output);
});


test('Synth.playNote', () => {
    const {synth, context, output} = testSynth();
    const {oscillators, filters, gains, waves} = context;

    assert.equal(synth.playNote(60, 'piano', 10, 0.5, 1), undefined);

    // The "piano" is two detuned oscillators that share a periodic wave of the piano's harmonics
    const harmonics = [1, 0.55, 0.3, 0.2, 0.12, 0.08, 0.05, 0.03];
    assert.deepEqual(waves, [
        {'real': [0, 0, 0, 0, 0, 0, 0, 0, 0], 'imag': Array.from(new Float32Array([0, ...harmonics]))}
    ]);
    assert.equal(oscillators.length, 2);
    const [envelope, oscillatorGain1, oscillatorGain2] = gains;
    const [filter] = filters;
    assert.deepEqual(
        oscillators.map((oscillator) => ({
            'type': oscillator.type,
            'wave': oscillator.wave === waves[0],
            'frequency': oscillator.frequency.events,
            'detune': oscillator.detune.events,
            'start': oscillator.startTime,
            'stop': oscillator.stopTime
        })),
        [
            {
                'type': 'custom', 'wave': true, 'frequency': [['set', noteFrequency(60), 10]], 'detune': [['set', -2, 10]],
                'start': 10, 'stop': 10.75
            },
            {
                'type': 'custom', 'wave': true, 'frequency': [['set', noteFrequency(60), 10]], 'detune': [['set', 2, 10]],
                'start': 10, 'stop': 10.75
            }
        ]
    );
    assert.deepEqual(oscillators.map((oscillator) => oscillator.connections), [[oscillatorGain1], [oscillatorGain2]]);
    assert.deepEqual(oscillatorGain1.gain.events, [['set', 0.5, 10]]);
    assert.deepEqual(oscillatorGain2.gain.events, [['set', 0.5, 10]]);
    assert.deepEqual(oscillatorGain1.connections, [filter]);
    assert.deepEqual(oscillatorGain2.connections, [filter]);

    // The low-pass filter's cutoff follows the note's frequency and falls as the note sounds
    assert.equal(filters.length, 1);
    assert.equal(filter.type, 'lowpass');
    assert.equal(filter.Q.value, 0.7);
    assert.deepEqual(filter.frequency.events, [
        ['set', 10 * noteFrequency(60), 10],
        ['target', 3 * noteFrequency(60), 10, 0.25]
    ]);
    assert.deepEqual(filter.connections, [envelope]);

    // The gain envelope - attack, decay to the sustain level, and release - is connected to the output
    assert.equal(gains.length, 3);
    assert.deepEqual(envelope.gain.events, [
        ['set', 0, 10],
        ['linear', 0.37, 10.004],
        ['target', 0, 10.004, 0.9],
        ['target', 0, 10.5, 0.25 / 6]
    ]);
    assert.deepEqual(envelope.connections, [output]);

    // The periodic wave is created once for the synthesizer...
    synth.playNote(64, 'piano', 10, 0.5, 1);
    assert.equal(oscillators.length, 4);
    assert.equal(oscillators[2].wave, waves[0]);
    assert.equal(waves.length, 1);

    // ...and once for each of a synthesizer's instrument waves
    synth.playNote(64, 'electricPiano', 10, 0.5, 1);
    assert.equal(waves.length, 2);
    const other = testSynth();
    other.synth.playNote(64, 'piano', 10, 0.5, 1);
    assert.equal(other.context.waves.length, 1);
    assert.equal(waves.length, 2);
});


test('Synth.playNote, duration, volume, and start time', () => {
    const {synth, context, output} = testSynth();
    const {tones, oscillators, filters, gains, waves} = context;

    // A "strings" note, held for less time than the instrument's attack, at half volume, that starts at eleven seconds
    synth.playNote(69, 'strings', 11, 0.02, 0.5);

    // The vibrato oscillator and the two detuned sawtooth oscillators
    assert.deepEqual(waves, []);
    assert.deepEqual(tones, [
        {'type': 'sine', 'frequency': 5.5, 'frequencyEnd': null, 'start': 11, 'stop': 11.32},
        {'type': 'sawtooth', 'frequency': 440, 'frequencyEnd': null, 'start': 11, 'stop': 11.32},
        {'type': 'sawtooth', 'frequency': 440, 'frequencyEnd': null, 'start': 11, 'stop': 11.32}
    ]);
    const [vibratoOscillator, oscillator1, oscillator2] = oscillators;
    const [envelope, vibratoGain] = gains;
    assert.deepEqual(oscillator1.detune.events, [['set', -8, 11]]);
    assert.deepEqual(oscillator2.detune.events, [['set', 8, 11]]);

    // The vibrato fades in after its delay and modulates the oscillators' pitch
    assert.deepEqual(vibratoOscillator.connections, [vibratoGain]);
    assert.deepEqual(vibratoGain.gain.events, [['set', 0, 11], ['target', 7, 11.25, 0.1]]);
    assert.deepEqual(vibratoGain.connections, [oscillator1.detune, oscillator2.detune]);

    // The filter's cutoff is clamped
    assert.deepEqual(filters[0].frequency.events, [['set', 2200, 11], ['target', 2200, 11, 0.1]]);

    // The attack ends when the note is released
    assert.deepEqual(envelope.gain.events, [
        ['set', 0, 11],
        ['linear', 0.22, 11.02],
        ['target', 0.22 * 0.9, 11.02, 0.3 * 2 ** (-9 / 36)],
        ['target', 0, 11.02, 0.3 / 6]
    ]);
    assert.deepEqual(envelope.connections, [output]);
});


test('Synth.playNote, no filter', () => {
    const {synth, context} = testSynth();
    const {tones, oscillators, filters, gains, waves} = context;

    // The "organ" has a vibrato and no filter
    synth.playNote(36, 'organ', 10, 1, 1);
    assert.deepEqual(filters, []);
    assert.equal(waves.length, 1);
    assert.equal(oscillators.length, 2);
    const [envelope, vibratoGain, oscillatorGain] = gains;
    assert.deepEqual(vibratoGain.connections, [oscillators[1].detune]);
    assert.deepEqual(oscillatorGain.connections, [envelope]);
    assert.deepEqual(envelope.gain.events, [
        ['set', 0, 10],
        ['linear', 0.27, 10.012],
        ['target', 0.27, 10.012, 0.1 * 2 ** (24 / 36)],
        ['target', 0, 11, 0.08 / 6]
    ]);

    // The "bell" has neither a vibrato nor a filter - its oscillators are not harmonic
    tones.length = 0;
    synth.playNote(69, 'bell', 10, 1, 1);
    assert.deepEqual(filters, []);
    assert.deepEqual(tones, [
        {'type': 'sine', 'frequency': 440, 'frequencyEnd': null, 'start': 10, 'stop': 11.5},
        {'type': 'sine', 'frequency': 440 * 2.76, 'frequencyEnd': null, 'start': 10, 'stop': 11.5},
        {'type': 'sine', 'frequency': 440 * 5.4, 'frequencyEnd': null, 'start': 10, 'stop': 11.5},
        {'type': 'sine', 'frequency': 440 * 8.93, 'frequencyEnd': null, 'start': 10, 'stop': 11.5}
    ]);
    assert.deepEqual(gains.slice(4).map((gain) => gain.gain.events), [
        [['set', 1, 10]],
        [['set', 0.45, 10]],
        [['set', 0.25, 10]],
        [['set', 0.1, 10]]
    ]);
});


test('Synth.playNote, string', () => {
    const {synth, context, output} = testSynth();
    const {tones, sources, filters, gains, buffers, shapers} = context;

    // A plucked string's note is a generated buffer - one period of noise that rings and decays
    synth.playNote(69, 'acousticGuitar', 10, 0.25, 0.5);
    assert.deepEqual(tones, [{'type': 'buffer', 'start': 10, 'stop': 10.45}]);
    assert.equal(buffers.length, 1);
    assert.equal(buffers[0].numberOfChannels, 1);
    assert.equal(buffers[0].sampleRate, 8000);
    assert.equal(buffers[0].length, Math.ceil(4 * 2 ** ((60 - 69) / 36) * 8000));
    const samples = buffers[0].getChannelData(0);
    const peak = (start, end) => samples.slice(start, end).reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
    assert.equal(Math.abs(peak(0, 18) - 1) < 1e-6, true);
    assert.equal(peak(4000, 8000) < peak(0, 4000), true);
    assert.equal(peak(buffers[0].length - 400, buffers[0].length) < 0.01, true);
    assert.equal(samples[buffers[0].length - 1] < 0.001, true);
    assert.deepEqual(shapers, []);
    assert.equal(sources.length, 1);
    assert.equal(sources[0].buffer, buffers[0]);
    assert.equal(sources[0].loop, false);
    assert.deepEqual(sources[0].connections, [gains[0]]);
    assert.deepEqual(gains[0].gain.events[1], ['linear', 0.22, 10.002]);

    // An acoustic string instrument's notes resonate in its body
    assert.deepEqual(filters.map((filter) => [filter.type, filter.frequency.value, filter.gain.value, filter.Q.value]), [
        ['peaking', 110, 4, 1.2],
        ['peaking', 220, 4, 1.4]
    ]);
    assert.deepEqual(gains[0].connections, [gains[1]]);
    assert.deepEqual(gains[1].connections, [filters[0]]);
    assert.deepEqual(filters[0].connections, [filters[1]]);
    assert.deepEqual(filters[1].connections, [output]);

    // The note's buffer is generated once, and the instrument has one body
    synth.playNote(69, 'acousticGuitar', 10, 0.5, 1);
    assert.equal(buffers.length, 1);
    assert.equal(sources[1].buffer, buffers[0]);
    assert.equal(filters.length, 2);
    assert.deepEqual(gains[2].connections, [gains[1]]);
    synth.playNote(69, 'banjo', 10, 0.5, 1);
    assert.equal(buffers.length, 2);
    assert.deepEqual(gains[3].connections, [output]);
    synth.playNote(40, 'acousticGuitar', 10, 0.5, 1);
    assert.equal(buffers.length, 3);
    assert.equal(buffers[2].length, 4 * 8000);
    filters.length = 0;

    // The notes of a driven string instrument are distorted together, by the amplifier of the instrument's notes of
    // their volume - the notes are as loud as each other where they are distorted, and the amplifier has their volume
    synth.playNote(40, 'distortionGuitar', 10, 0.5, 0.5);
    synth.playNote(52, 'distortionGuitar', 10, 0.5, 0.5);
    assert.equal(buffers.length, 5);
    assert.equal(shapers.length, 1);
    assert.equal(shapers[0].oversample, '4x');
    assert.equal(shapers[0].curve.length, 1025);
    assert.equal(shapers[0].curve[512], 0);
    assert.equal(shapers[0].curve[0], Math.fround(Math.tanh(160 * -1)));
    assert.equal(shapers[0].curve[513], Math.fround(Math.tanh(160 / 512)));
    assert.deepEqual(filters.map((filter) => [filter.type, filter.frequency.value]), [
        ['highpass', 90], ['lowpass', 3200], ['peaking', 700], ['peaking', 2500]
    ]);
    assert.deepEqual([filters[2].gain.value, filters[2].Q.value, filters[3].gain.value, filters[3].Q.value], [-6, 1, 9, 1]);
    assert.deepEqual(gains[5].gain.events[1], ['linear', 0.9, 10.002]);
    assert.deepEqual(gains[5].connections, [gains[6]]);
    assert.deepEqual(gains[8].connections, [gains[6]]);
    assert.deepEqual(gains[6].connections, [shapers[0]]);
    assert.deepEqual(shapers[0].connections, [filters[0]]);
    assert.deepEqual(filters[0].connections, [filters[1]]);
    assert.deepEqual(filters[1].connections, [filters[2]]);
    assert.deepEqual(filters[2].connections, [filters[3]]);
    assert.deepEqual(filters[3].connections, [gains[7]]);
    assert.equal(gains[7].gain.value, 0.1 * 0.5);
    assert.deepEqual(gains[7].connections, [output]);

    // Another synthesizer has another amplifier, another body, and its own buffers
    const other = testSynth();
    other.synth.playNote(40, 'distortionGuitar', 10, 0.5, 0.5);
    assert.equal(other.context.shapers.length, 1);
    assert.equal(other.context.buffers.length, 1);
    assert.deepEqual(other.context.gains[2].connections, [other.output]);
    other.synth.playNote(40, 'acousticGuitar', 10, 0.5, 1);
    assert.equal(other.context.buffers.length, 2);
    assert.deepEqual(other.context.filters[other.context.filters.length - 1].connections, [other.output]);
    assert.equal(shapers.length, 1);
    assert.equal(buffers.length, 5);

    // The instrument's notes of another volume have another amplifier
    synth.playNote(40, 'distortionGuitar', 10, 0.5, 0.25);
    assert.equal(buffers.length, 5);
    assert.equal(shapers.length, 2);
    assert.equal(gains[gains.length - 1].gain.value, 0.1 * 0.25);
    assert.deepEqual(gains[gains.length - 1].connections, [output]);

    // The buffers of the notes that were played are forgotten when there are many
    for (let noteNumber = 0; noteNumber < 100; noteNumber++) {
        synth.playNote(noteNumber, 'guitar', 10, 0.5, 1);
    }
    assert.equal(buffers.length, 105);
    synth.playNote(0, 'guitar', 10, 0.5, 1);
    assert.equal(buffers.length, 106);
    synth.playNote(99, 'guitar', 10, 0.5, 1);
    assert.equal(buffers.length, 106);
});


test('Synth.playNote, instruments', () => {
    // The synthesizer's instruments are the instruments
    assert.deepEqual(synthInstruments.toSorted(), instruments.map((instrument) => instrument.name).sort());
    assert.equal(synthInstruments.length, 63);

    // Every instrument's note sounds, and is connected to the output
    for (const instrument of synthInstruments) {
        const {synth, context, output} = testSynth();
        synth.playNote(60, instrument, 10, 0.5, 1);
        assert.notEqual(context.tones.length, 0, instrument);
        assert.equal([...context.gains, ...context.filters].some((node) => node.connections.includes(output)), true, instrument);
    }
});


test('Synth.playNote, note number', () => {
    const {synth, context} = testSynth();
    const {tones} = context;
    for (const noteNumber of [0, 42, 59, 60, 60.5, 69, 82, 127]) {
        tones.length = 0;
        synth.playNote(noteNumber, 'marimba', 10, 0.5, 1);
        assert.equal(tones[0].frequency, noteFrequency(noteNumber), `${noteNumber}`);
    }
    assert.equal(noteFrequency(69), 440);
});


test('Synth.playNote, unknown instrument', () => {
    const {synth, context} = testSynth();
    for (const instrument of ['unknown', 'toString', 'drumKick']) {
        assert.throws(
            () => {
                synth.playNote(60, instrument, 10, 0.5, 1);
            },
            {
                'name': 'Error',
                'message': `Unknown instrument "${instrument}"`
            }
        );
    }
    assert.deepEqual(context.nodes, []);
});


test('Synth.playSound', () => {
    const {synth, context, output} = testSynth();
    const {tones, oscillators, filters, gains} = context;

    assert.equal(synth.playSound('drumClave', 10, 1), undefined);

    // The single, unfiltered "drumClave" tone was scheduled
    assert.deepEqual(tones, [
        {'type': 'sine', 'frequency': 2450, 'frequencyEnd': null, 'start': 10, 'stop': 10 + 0.07}
    ]);
    assert.deepEqual(filters, []);

    // The tone's percussive gain envelope is connected to the output
    assert.equal(gains.length, 1);
    assert.deepEqual(gains[0].gain.events, [
        ['set', 0.0001, 10],
        ['exponential', 0.5, 10.005],
        ['exponential', 0.0001, 10 + 0.07]
    ]);
    assert.deepEqual(oscillators[0].connections, [gains[0]]);
    assert.deepEqual(gains[0].connections, [output]);
});


test('Synth.playSound, volume and start time', () => {
    const {synth, context} = testSynth();
    const {tones, gains} = context;

    // Half volume, that starts at ten and a quarter seconds
    synth.playSound('drumGuiro', 10.25, 0.5);
    assert.deepEqual(tones, [
        {'type': 'buffer', 'start': 10.25, 'stop': 10.25 + 0.06},
        {'type': 'buffer', 'start': 10.25 + 0.06, 'stop': 10.25 + 0.06 + 0.14}
    ]);
    assert.deepEqual(gains.map((gain) => paramRamps(gain.gain)), [[0.125, 0.0001], [0.15, 0.0001]]);

    // Zero volume
    gains.length = 0;
    synth.playSound('drumClave', 10, 0);
    assert.deepEqual(gains.map((gain) => paramRamps(gain.gain)), [[0.0001, 0.0001]]);
});


test('Synth.playSound, sequence', () => {
    const {synth, context} = testSynth();
    const {tones, sources, filters, gains, buffers} = context;

    synth.playSound('drumGuiro', 10, 1);

    // The "drumGuiro" is two filtered noise bursts - the second starts when the first stops
    assert.deepEqual(tones, [
        {'type': 'buffer', 'start': 10, 'stop': 10.06},
        {'type': 'buffer', 'start': 10.06, 'stop': 10.06 + 0.14}
    ]);
    assert.deepEqual(filters.map((filter) => ({'type': filter.type, 'frequency': filter.frequency.value})), [
        {'type': 'bandpass', 'frequency': 4500},
        {'type': 'bandpass', 'frequency': 5200}
    ]);
    assert.deepEqual(sources.map((source) => source.connections), [[filters[0]], [filters[1]]]);
    assert.deepEqual(filters.map((filter) => filter.connections), [[gains[0]], [gains[1]]]);
    assert.deepEqual(gains.map((gain) => gain.gain.events), [
        [['set', 0.0001, 10], ['exponential', 0.25, 10.005], ['exponential', 0.0001, 10.06]],
        [['set', 0.0001, 10.06], ['exponential', 0.3, 10.06 + 0.005], ['exponential', 0.0001, 10.06 + 0.14]]
    ]);
    assert.equal(buffers.length, 1);
});


test('Synth.playSound, layers', () => {
    const {synth, context} = testSynth();
    const {tones, oscillators, filters, gains} = context;

    // The "drumRim" is a tone layered with a filtered noise burst - both start together
    synth.playSound('drumRim', 10.5, 1);
    assert.deepEqual(tones, [
        {'type': 'triangle', 'frequency': 1750, 'frequencyEnd': null, 'start': 10.5, 'stop': 10.53},
        {'type': 'buffer', 'start': 10.5, 'stop': 10.52}
    ]);
    assert.deepEqual(filters.map((filter) => ({'type': filter.type, 'frequency': filter.frequency.value})), [
        {'type': 'bandpass', 'frequency': 3000}
    ]);

    // The "drumCowbell" is two layered, filtered tones
    tones.length = 0;
    synth.playSound('drumCowbell', 10, 1);
    assert.deepEqual(tones, [
        {'type': 'square', 'frequency': 545, 'frequencyEnd': null, 'start': 10, 'stop': 10.28},
        {'type': 'square', 'frequency': 815, 'frequencyEnd': null, 'start': 10, 'stop': 10.28}
    ]);
    assert.deepEqual(filters.slice(1).map((filter) => ({'type': filter.type, 'frequency': filter.frequency.value})), [
        {'type': 'bandpass', 'frequency': 2600},
        {'type': 'bandpass', 'frequency': 2600}
    ]);
    assert.deepEqual(oscillators.slice(1).map((oscillator) => oscillator.connections), [[filters[1]], [filters[2]]]);
    assert.deepEqual(filters.slice(1).map((filter) => filter.connections), [[gains[2]], [gains[3]]]);
});


test('Synth.playSound, sounds', () => {
    // The synthesizer's sounds are the drums' sounds
    assert.deepEqual(synthSounds.toSorted(), Object.values(drums).map((drum) => drum.sound).sort());
    assert.equal(synthSounds.length, 26);

    // Every sound's tones sound, and are connected to the output
    for (const sound of synthSounds) {
        const {synth, context, output} = testSynth();
        synth.playSound(sound, 10, 1);
        assert.notEqual(context.tones.length, 0, sound);
        assert.deepEqual(context.gains.map((gain) => gain.connections), context.tones.map(() => [output]), sound);
    }
});


test('Synth.playSound, pitch sweep', () => {
    const {synth, context} = testSynth();
    const {tones, oscillators, filters} = context;

    synth.playSound('drumKick', 10, 1);

    // The "drumKick" is a single sine tone whose pitch ramps down
    assert.deepEqual(tones, [
        {'type': 'sine', 'frequency': 150, 'frequencyEnd': 50, 'start': 10, 'stop': 10.18}
    ]);
    assert.deepEqual(oscillators[0].frequency.events, [['set', 150, 10], ['exponential', 50, 10.18]]);
    assert.deepEqual(filters, []);
});


test('Synth.playSound, noise', () => {
    const {synth, context} = testSynth();
    const {tones, sources, filters, buffers} = context;

    synth.playSound('drumHihat', 10, 1);

    // The "drumHihat" is a filtered noise burst
    assert.deepEqual(tones, [
        {'type': 'buffer', 'start': 10, 'stop': 10.05}
    ]);
    assert.deepEqual(filters.map((filter) => ({'type': filter.type, 'frequency': filter.frequency.value})), [
        {'type': 'highpass', 'frequency': 7000}
    ]);

    // The noise is a looped, one-second buffer of white noise
    assert.equal(buffers.length, 1);
    assert.deepEqual([buffers[0].numberOfChannels, buffers[0].length, buffers[0].sampleRate], [1, 8000, 8000]);
    assert.equal(sources[0].buffer, buffers[0]);
    assert.equal(sources[0].loop, true);
    const samples = buffers[0].getChannelData(0);
    assert.equal(samples.every((sample) => sample >= -1 && sample <= 1), true);
    assert.equal(samples.some((sample) => sample < -0.5), true);
    assert.equal(samples.some((sample) => sample > 0.5), true);

    // The noise buffer is created once for the synthesizer
    synth.playSound('drumSnare', 10, 1);
    assert.equal(buffers.length, 1);
    assert.equal(sources[1].buffer, buffers[0]);
    const other = testSynth();
    other.synth.playSound('drumSnare', 10, 1);
    assert.equal(other.context.buffers.length, 1);
    assert.notEqual(other.context.buffers[0], buffers[0]);
    assert.equal(buffers.length, 1);
});


test('Synth.playSound, unknown sound', () => {
    const {synth, context} = testSynth();
    for (const sound of ['unknown', 'toString', 'beep', 'piano']) {
        assert.throws(
            () => {
                synth.playSound(sound, 10, 1);
            },
            {
                'name': 'Error',
                'message': `Unknown sound "${sound}"`
            }
        );
    }
    assert.deepEqual(context.nodes, []);
});


test('synthTail', () => {
    // The longest of the instruments' releases and of the drum sounds
    assert.equal(synthTail, 0.8);

    // Nothing sounds for longer after a note's release, or after a drum sound's start
    const tails = {};
    for (const instrument of synthInstruments) {
        const {synth, context} = testSynth();
        synth.playNote(60, instrument, 2, 1, 1);
        tails[instrument] = Math.max(...context.tones.map((tone) => tone.stop)) - 3;
    }
    for (const sound of synthSounds) {
        const {synth, context} = testSynth();
        synth.playSound(sound, 2, 1);
        tails[sound] = Math.max(...context.tones.map((tone) => tone.stop)) - 2;
    }
    const tailMax = Math.max(...Object.values(tails));
    assert.equal(Math.abs(tailMax - synthTail) < 1e-9, true);
    assert.equal(Math.abs(tails.synthPad - synthTail) < 1e-9, true);
    assert.equal(Math.abs(tails.drumCrash - synthTail) < 1e-9, true);
    assert.equal(Math.abs(tails.drumGuiro - 0.2) < 1e-9, true);
    assert.equal(Math.abs(tails.drumRideBell - 0.35) < 1e-9, true);
});
