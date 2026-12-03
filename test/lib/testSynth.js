// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Synth, reverbChannels, synthInstruments, synthSounds, synthTail} from '../../lib/synth.js';
import {drums, instruments} from '../../lib/music.js';
import {measuredDynamic, measuredHitSamples, measuredSamples} from '../../lib/measured.js';
import {MockAudioContext} from './audioMock.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Create a synthesizer of a mock audio context. The nodes of the synthesizer's output chain (and of its panner of the
// middle of the stereo mix, the "output" that its notes and drum sounds are connected to) are forgotten - the mock audio
// context's nodes are those of the notes and the drum sounds that are played.
function testSynth() {
    const context = new MockAudioContext();
    const synth = new Synth(context);
    const output = synth.panner(0);
    for (const nodes of [
        context.nodes, context.gains, context.compressors, context.shapers, context.filters, context.convolvers, context.panners,
        context.buffers
    ]) {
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

    // The output is connected to a limiter, whose make-up gain is undone, and a soft clipper, that's connected to the
    // destination - and to the reverb, which is mixed into the limiter
    assert.deepEqual(
        context.nodes.map((node) => node.kind),
        ['dynamicsCompressor', 'gain', 'waveShaper', 'gain', 'gain', 'biquadFilter', 'convolver']
    );
    const [limiter] = context.compressors;
    const [trim, output, send] = context.gains;
    const [clipper] = context.shapers;
    const [lowCut] = context.filters;
    const [reverb] = context.convolvers;
    assert.equal(synth.output, output);
    assert.equal(output.gain.value, 1);
    assert.deepEqual(output.gain.events, []);
    assert.deepEqual(output.connections, [limiter, send]);
    assert.deepEqual(
        [limiter.threshold.value, limiter.knee.value, limiter.ratio.value, limiter.attack.value, limiter.release.value],
        [-3, 0, 20, 0.003, 0.25]
    );
    assert.deepEqual(limiter.connections, [trim]);
    assert.equal((2 * trim.gain.value).toFixed(4), '0.8213');
    assert.deepEqual(trim.connections, [clipper]);
    assert.deepEqual(clipper.connections, [context.destination]);
    assert.deepEqual(context.destination.connections, []);

    // The soft clipper's curve is of twice its input - a sound is as it is, below its knee, and its peaks are rounded
    // off toward one
    const {curve} = clipper;
    const curveValue = (input) => curve[Math.round((input / 2 + 1) / 2 * (curve.length - 1))];
    assert.equal(curve.length, 4097);
    assert.equal(curveValue(0), 0);
    assert.equal(Math.abs(curveValue(0.5) - 0.5) < 1e-6, true);
    assert.equal(Math.abs(curveValue(-0.75) + 0.75) < 1e-6, true);
    assert.equal(curveValue(1) > 0.9 && curveValue(1) < 1, true);
    assert.equal(curveValue(2) > curveValue(1.5) && curveValue(2) < 1, true);
    assert.equal(curveValue(-2), -curveValue(2));
    assert.equal(new Synth(new MockAudioContext()).audioContext.shapers[0].curve, curve);

    // The reverb - its send, its low cut, and its mono input and stereo impulse response
    assert.equal(send.gain.value, 0.22);
    assert.deepEqual(send.connections, [lowCut]);
    assert.deepEqual([lowCut.type, lowCut.frequency.value], ['highpass', 250]);
    assert.deepEqual(lowCut.connections, [reverb]);
    assert.deepEqual([reverb.channelCount, reverb.channelCountMode, reverb.normalize], [1, 'explicit', false]);
    assert.deepEqual(reverb.connections, [limiter]);
    assert.deepEqual(
        [reverb.buffer.numberOfChannels, reverb.buffer.length, reverb.buffer.sampleRate], [2, Math.ceil(1.6 * 8000), 8000]
    );
    assert.deepEqual(Array.from(reverb.buffer.getChannelData(0)), Array.from(reverbChannels(8000)[0]));
    assert.deepEqual(Array.from(reverb.buffer.getChannelData(1)), Array.from(reverbChannels(8000)[1]));
    assert.deepEqual(context.buffers, [reverb.buffer]);

    // Nothing else is generated until it's played
    assert.deepEqual(context.waves, []);
    assert.deepEqual(context.tones, []);

    // Every note and drum sound is connected to the output, through the panner of its place in the stereo mix
    synth.playSound('drumKick', 0, 1);
    synth.playSound('drumHihat', 0, 1, -0.3);
    synth.playSound('drumHihat', 0.5, 1, -0.3);
    synth.playNote(60, 'accordion', 0, 0.5, 1, 0.31);
    assert.equal(context.compressors.length, 1);
    assert.equal(context.buffers.length, 3);
    const {panners} = context;
    assert.deepEqual(panners.map((panner) => panner.pan.value), [0, -0.3, 0.3]);
    assert.deepEqual(panners.map((panner) => panner.connections), [[output], [output], [output]]);
    assert.deepEqual(panners.map((panner) => context.gains.filter((gain) => gain.connections.includes(panner)).length), [1, 2, 1]);
    assert.equal(context.nodes.filter((node) => node.connections.includes(context.destination)).length, 1);

    // A place is from the left to the right
    assert.equal(synth.panner(-2).pan.value, -1);
    assert.equal(synth.panner(1.5).pan.value, 1);

    // A synthesizer that plays into a node, not the context's destination
    const node = context.createGain();
    const nodeSynth = new Synth(context, node);
    assert.deepEqual(context.shapers.at(-1).connections, [node]);
    assert.notEqual(nodeSynth.output, output);
});


test('Synth.playNote', () => {
    const {synth, context, output} = testSynth();
    const {oscillators, filters, gains, waves} = context;

    assert.equal(synth.playNote(60, 'accordion', 10, 0.5, 1), undefined);

    // The "accordion" is two detuned oscillators that share a periodic wave of the reeds' harmonics
    const harmonics = [1, 0.55, 0.8, 0.4, 0.5, 0.22, 0.25, 0.1];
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
                'type': 'custom', 'wave': true, 'frequency': [['set', noteFrequency(60), 10]], 'detune': [['set', -9, 10]],
                'start': 10, 'stop': 10.6
            },
            {
                'type': 'custom', 'wave': true, 'frequency': [['set', noteFrequency(60), 10]], 'detune': [['set', 9, 10]],
                'start': 10, 'stop': 10.6
            }
        ]
    );
    assert.deepEqual(oscillators.map((oscillator) => oscillator.connections), [[oscillatorGain1], [oscillatorGain2]]);
    assert.deepEqual(oscillatorGain1.gain.events, [['set', 0.5, 10]]);
    assert.deepEqual(oscillatorGain2.gain.events, [['set', 0.5, 10]]);
    assert.deepEqual(oscillatorGain1.connections, [filter]);
    assert.deepEqual(oscillatorGain2.connections, [filter]);

    // The low-pass filter's cutoff follows the note's frequency
    assert.equal(filters.length, 1);
    assert.equal(filter.type, 'lowpass');
    assert.equal(filter.Q.value, 0.7);
    assert.deepEqual(filter.frequency.events, [
        ['set', 8 * noteFrequency(60), 10],
        ['target', 8 * noteFrequency(60), 10, 0.1]
    ]);
    assert.deepEqual(filter.connections, [envelope]);

    // The gain envelope - attack, decay to the sustain level, and release - is connected to the output
    assert.equal(gains.length, 3);
    assert.deepEqual(envelope.gain.events, [
        ['set', 0, 10],
        ['linear', 0.44, 10.05],
        ['target', 0.44 * 0.95, 10.05, 0.2],
        ['target', 0, 10.5, 0.1 / 6]
    ]);
    assert.deepEqual(envelope.connections, [output]);

    // The periodic wave is created once for the synthesizer...
    synth.playNote(64, 'accordion', 10, 0.5, 1);
    assert.equal(oscillators.length, 4);
    assert.equal(oscillators[2].wave, waves[0]);
    assert.equal(waves.length, 1);

    // ...and once for each of a synthesizer's instrument waves
    synth.playNote(64, 'electricPiano', 10, 0.5, 1);
    assert.equal(waves.length, 2);
    const other = testSynth();
    other.synth.playNote(64, 'accordion', 10, 0.5, 1);
    assert.equal(other.context.waves.length, 1);
    assert.equal(waves.length, 2);
});


test('Synth.playNote, piano', () => {
    const {synth, context} = testSynth();
    const {sources, gains, buffers, oscillators} = context;

    // A piano's note is its samples - synthesized for its volume's dynamic - through its envelope. Its volume is its
    // envelope's.
    synth.playNote(60, 'piano', 10, 0.5, 0.4);
    assert.equal(oscillators.length, 0);
    assert.equal(sources.length, 1);
    const [source] = sources;
    const [envelope] = gains;
    const [buffer] = buffers;
    assert.equal(source.buffer, buffer);
    assert.equal(buffer.sampleRate, context.sampleRate);
    const seconds = 2 * (source.stopTime - source.startTime);
    assert.equal(buffer.length, measuredSamples('piano', 60, measuredDynamic(0.4), context.sampleRate, {seconds}).length);
    assert.deepEqual([source.startTime, source.stopTime], [10, 10.65]);
    assert.deepEqual(source.connections, [envelope]);

    // The envelope is silent before its first event - a note's source may start a sample sooner (a measured note's first
    // sample is its loudest)
    assert.equal(envelope.gain.value, 0);
    assert.deepEqual(envelope.gain.events, [
        ['set', 0, 10],
        ['linear', 0.68 * 0.4, 10.001],
        ['target', 0.68 * 0.4, 10.001, 1],
        ['target', 0, 10.5, 0.15 / 6]
    ]);

    // A piano's note is its key's place in the stereo mix, around the piano's - its low notes on the left, and its high
    // notes on the right
    assert.deepEqual(envelope.connections, [synth.panner(-0.05)]);
    const placed = testSynth();
    const places = [[21, 0, -0.25], [108, 0, 0.25], [12, 0, -0.25], [84, 0, 0.1], [84, 0.3, 0.4], [108, 0.9, 1]];
    for (const [noteNumber, pan, pianoPan] of places) {
        placed.synth.playNote(noteNumber, 'piano', 10, 0.5, 0.4, pan);
        assert.deepEqual(placed.context.gains.at(-1).connections, [placed.synth.panner(pianoPan)], `${noteNumber}`);
    }

    // A note's buffer is synthesized once for each dynamic - a louder note is another dynamic
    synth.playNote(60, 'piano', 11, 0.5, 0.4);
    assert.equal(buffers.length, 1);
    assert.equal(sources[1].buffer, buffer);
    synth.playNote(60, 'piano', 12, 0.5, 0.8);
    assert.equal(buffers.length, 2);

    // A note that's held longer than its buffer is synthesized again - twice as long as it's played
    synth.playNote(60, 'piano', 12, 2, 0.4);
    assert.equal(buffers.length, 3);
    assert.equal(buffers[2].length, Math.ceil(2 * (sources.at(-1).stopTime - sources.at(-1).startTime) * context.sampleRate));
    synth.playNote(60, 'piano', 12, 1, 0.4);
    assert.equal(buffers.length, 3);

    // A note that's synthesized whole is never synthesized again
    synth.playNote(100, 'piano', 12, 30, 0.4);
    synth.playNote(100, 'piano', 12, 60, 0.4);
    assert.equal(buffers.length, 4);

    // A honky-tonk piano's note is its own - its strings are out of tune
    synth.playNote(60, 'honkyTonkPiano', 13, 0.5, 0.4);
    assert.equal(buffers.length, 5);
    assert.notDeepEqual(Array.from(buffers[4].getChannelData(0).slice(0, 2000)), Array.from(buffer.getChannelData(0).slice(0, 2000)));

    // The highest notes have no dampers - they ring on after they're released
    synth.playNote(96, 'piano', 14, 0.5, 0.4);
    assert.deepEqual([sources.at(-1).startTime, sources.at(-1).stopTime], [14, 15.3]);
    assert.deepEqual(gains.at(-1).gain.events.at(-1), ['target', 0, 14.5, 0.8 / 6]);

    // The buffers are forgotten when there are many
    let {size} = synth.measured;
    for (let noteNumber = 21; synth.measured.size >= size; noteNumber++) {
        ({size} = synth.measured);
        synth.playNote(noteNumber, 'piano', 15, 0.1, 0.4);
    }
    assert.equal(size, 64);
    assert.equal(synth.measured.size, 1);
});


test('Synth.playNote, guitar', () => {
    const {synth, context, output} = testSynth();
    const {sources, gains, buffers} = context;

    // A guitar's note is a measured instrument's, as a piano's is - but every note is damped when it's released, and
    // every note is in the guitar's place
    synth.playNote(84, 'guitar', 10, 0.5, 0.4);
    assert.equal(buffers.length, 1);
    assert.deepEqual([sources[0].startTime, sources[0].stopTime], [10, 10.7]);
    assert.deepEqual(gains[0].gain.events.at(-1), ['target', 0, 10.5, 0.2 / 6]);
    assert.deepEqual(gains[0].connections, [output]);
    synth.playNote(40, 'guitar', 10, 0.5, 0.4, 0.3);
    assert.deepEqual(gains[1].connections, [synth.panner(0.3)]);
    assert.deepEqual(synth.strings.size, 0);

    // The steel-string acoustic guitar is the guitar's measurements, brighter
    synth.playNote(84, 'acousticGuitar', 10, 0.5, 0.4);
    assert.equal(buffers.length, 3);
    assert.notDeepEqual(Array.from(buffers[2].getChannelData(0).slice(0, 400)), Array.from(buffers[0].getChannelData(0).slice(0, 400)));
});


test('Synth.playNote, cello', () => {
    const {synth, context, output} = testSynth();
    const {sources, gains, buffers} = context;

    // A cello's note is a measured held instrument's - its buffer is as long as the note is held and released, and a
    // quarter longer (a longer note may use it)
    synth.playNote(48, 'cello', 10, 2, 0.4);
    assert.equal(buffers.length, 1);
    assert.equal(buffers[0].length, Math.ceil(1.25 * (12.3 - 10) * 8000));
    assert.deepEqual([sources[0].startTime, sources[0].stopTime], [10, 12.3]);
    assert.deepEqual(gains[0].gain.events.at(-1), ['target', 0, 12, 0.3 / 6]);
    assert.deepEqual(gains[0].connections, [output]);

    // A shorter note uses its buffer, and a longer note's is synthesized again
    synth.playNote(48, 'cello', 13, 1, 0.4);
    assert.equal(buffers.length, 1);
    synth.playNote(48, 'cello', 15, 3, 0.4);
    assert.equal(buffers.length, 2);
    assert.equal(buffers[1].length, Math.ceil(1.25 * (18.3 - 15) * 8000));
});


test('Synth.playNote, duration, volume, and start time', () => {
    const {synth, context, output} = testSynth();
    const {tones, oscillators, filters, gains, waves} = context;

    // A "steelGuitar" note, held for less time than the instrument's attack, at half volume, that starts at eleven
    // seconds
    synth.playNote(69, 'steelGuitar', 11, 0.02, 0.5);

    // The vibrato oscillator and the instrument's oscillator (its harmonics' wave)
    assert.equal(waves.length, 1);
    assert.deepEqual(tones, [
        {'type': 'sine', 'frequency': 5, 'frequencyEnd': null, 'start': 11, 'stop': 11.37},
        {'type': 'custom', 'frequency': 440, 'frequencyEnd': null, 'start': 11, 'stop': 11.37}
    ]);
    const [vibratoOscillator, oscillator] = oscillators;
    const [envelope, vibratoGain] = gains;
    assert.deepEqual(oscillator.detune.events, [['set', 0, 11]]);

    // The vibrato fades in after its delay and modulates the oscillator's pitch
    assert.deepEqual(vibratoOscillator.connections, [vibratoGain]);
    assert.deepEqual(vibratoGain.gain.events, [['set', 0, 11], ['target', 12, 11.15, 0.1]]);
    assert.deepEqual(vibratoGain.connections, [oscillator.detune]);

    // The filter's cutoff moves from its ratio to its end ratio of the note's frequency
    assert.deepEqual(filters[0].frequency.events, [['set', 3520, 11], ['target', 1760, 11, 0.4]]);

    // The attack ends when the note is released
    assert.deepEqual(envelope.gain.events, [
        ['set', 0, 11],
        ['linear', 0.125, 11.02],
        ['target', 0.125 * 0.35, 11.02, 2.2 * 2 ** (-9 / 36)],
        ['target', 0, 11.02, 0.35 / 6]
    ]);
    assert.deepEqual(envelope.connections, [output]);
});


test('Synth.playNote, no filter', () => {
    const {synth, context} = testSynth();
    const {tones, oscillators, filters, gains, waves} = context;

    // The "whistle" has a vibrato and no filter
    synth.playNote(36, 'whistle', 10, 1, 1);
    assert.deepEqual(filters, []);
    assert.equal(waves.length, 1);
    assert.equal(oscillators.length, 2);
    const [envelope, vibratoGain, oscillatorGain] = gains;
    assert.deepEqual(vibratoGain.connections, [oscillators[1].detune]);
    assert.deepEqual(oscillatorGain.connections, [envelope]);
    assert.deepEqual(envelope.gain.events, [
        ['set', 0, 10],
        ['linear', 0.21, 10.03],
        ['target', 0.21 * 0.9, 10.03, 0.3 * 2 ** (24 / 36)],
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
    synth.playNote(69, 'harp', 10, 0.25, 0.5);
    assert.deepEqual(tones, [{'type': 'buffer', 'start': 10, 'stop': 10.75}]);
    assert.equal(buffers.length, 1);
    assert.equal(buffers[0].numberOfChannels, 1);
    assert.equal(buffers[0].sampleRate, 8000);
    assert.equal(buffers[0].length, Math.ceil(3.6 * 2 ** ((60 - 69) / 24) * 8000));
    const samples = buffers[0].getChannelData(0);
    const peak = (start, end) => samples.slice(start, end).reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
    assert.equal(Math.abs(peak(0, 17) - 1) < 1e-6, true);
    assert.equal(peak(4000, 8000) < peak(0, 4000), true);
    assert.equal(peak(buffers[0].length - 400, buffers[0].length) < 0.01, true);
    assert.equal(samples[buffers[0].length - 1] < 0.001, true);
    assert.deepEqual(shapers, []);
    assert.equal(sources.length, 1);
    assert.equal(sources[0].buffer, buffers[0]);
    assert.equal(sources[0].loop, false);
    assert.deepEqual(sources[0].connections, [gains[0]]);
    assert.deepEqual(gains[0].gain.events[1], ['linear', 0.65 * 0.5, 10.002]);

    // An acoustic string instrument's notes resonate in its body
    assert.deepEqual(filters.map((filter) => [filter.type, filter.frequency.value, filter.gain.value, filter.Q.value]), [
        ['peaking', 150, 3, 1]
    ]);
    assert.deepEqual(gains[0].connections, [gains[1]]);
    assert.deepEqual(gains[1].connections, [filters[0]]);
    assert.deepEqual(filters[0].connections, [output]);

    // The note's buffer is generated once, and the instrument has one body
    synth.playNote(69, 'harp', 10, 0.5, 1);
    assert.equal(buffers.length, 1);
    assert.equal(sources[1].buffer, buffers[0]);
    assert.equal(filters.length, 1);
    assert.deepEqual(gains[2].connections, [gains[1]]);
    synth.playNote(69, 'sitar', 10, 0.5, 1);
    assert.equal(buffers.length, 2);
    assert.deepEqual(gains[3].connections, [output]);
    synth.playNote(45, 'harp', 10, 0.5, 1);
    assert.equal(buffers.length, 3);
    assert.equal(buffers[2].length, 4 * 8000);
    filters.length = 0;

    // The notes of a driven instrument (the distortion guitar - the measured electric guitar) are distorted together,
    // by the amplifier of the instrument's notes of their volume - the notes are as loud as each other where they are
    // distorted, and the amplifier has their volume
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
    assert.deepEqual(gains[5].gain.events[1], ['linear', 0.37, 10.002]);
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
    other.synth.playNote(40, 'harp', 10, 0.5, 1);
    assert.equal(other.context.buffers.length, 2);
    assert.deepEqual(other.context.filters[other.context.filters.length - 1].connections, [other.output]);
    assert.equal(shapers.length, 1);
    assert.equal(buffers.length, 5);

    // The instrument's notes of another volume have another amplifier (and, at another dynamic, another buffer)
    synth.playNote(40, 'distortionGuitar', 10, 0.5, 0.25);
    assert.equal(buffers.length, 6);
    assert.equal(shapers.length, 2);
    assert.equal(gains[gains.length - 1].gain.value, 0.1 * 0.25);
    assert.deepEqual(gains[gains.length - 1].connections, [output]);

    // The buffers of the notes that were played are forgotten when there are many
    for (let noteNumber = 0; noteNumber < 100; noteNumber++) {
        synth.playNote(noteNumber, 'harpsichord', 10, 0.5, 1);
    }
    assert.equal(buffers.length, 106);
    synth.playNote(0, 'harpsichord', 10, 0.5, 1);
    assert.equal(buffers.length, 107);
    synth.playNote(99, 'harpsichord', 10, 0.5, 1);
    assert.equal(buffers.length, 107);
});


test('Synth.playNote, instruments', () => {
    // The synthesizer's instruments are the instruments
    assert.deepEqual(synthInstruments.toSorted(), instruments.map((instrument) => instrument.name).sort());
    assert.equal(synthInstruments.length, 63);

    // Every instrument's note sounds, and is connected to the output, through a panner
    for (const instrument of synthInstruments) {
        const {synth, context, output} = testSynth();
        synth.playNote(60, instrument, 10, 0.5, 1);
        assert.notEqual(context.tones.length, 0, instrument);
        const panners = [output, ...context.panners];
        assert.equal(panners.every((panner) => panner.connections.includes(synth.output)), true, instrument);
        const nodes = [...context.gains, ...context.filters, ...context.mergers];
        assert.equal(nodes.some((node) => panners.some((panner) => node.connections.includes(panner))), true, instrument);
    }
});


test('Synth.playNote, rotary', () => {
    const {synth, context} = testSynth();
    const {delays, filters, gains, mergers, oscillators, panners, sources} = context;

    // The organ's note is a tonewheel organ's, held - it plays through the rotary speaker
    synth.playNote(48, 'organ', 10, 1, 0.5, 0.5);
    assert.equal(sources.length, 1);
    assert.equal(sources[0].buffer.length, Math.ceil(1.25 * 1.01 * 8000));
    const [envelope] = gains;
    const [input] = envelope.connections;
    assert.deepEqual(envelope.gain.events, [
        ['set', 0, 10],
        ['linear', 0.25, 10.001],
        ['target', 0.25, 10.001, 2 ** (12 / 36)],
        ['target', 0, 11, 0.01 / 6]
    ]);

    // The rotary speaker - its horn above the crossover and its drum below it, each turning, and heard on the left and
    // the right, louder and nearer as it faces each
    assert.deepEqual(filters.map((filter) => [filter.type, filter.frequency.value]), [['highpass', 800], ['lowpass', 800]]);
    assert.deepEqual(input.connections, filters);
    assert.deepEqual(oscillators.map((oscillator) => [oscillator.frequency.value, oscillator.startTime, oscillator.stopTime]), [
        [0.8, 0, null],
        [0.67, 0, null]
    ]);
    assert.equal(delays.length, 4);
    assert.deepEqual(delays.map((delay) => delay.delayTime.value), [0.002, 0.002, 0.002, 0.002]);
    const delayTimes = delays.map((delay) => delay.delayTime);
    const isDoppler = (gain) => delayTimes.includes(gain.connections[0]);
    const doppler = oscillators.flatMap((oscillator) => oscillator.connections.filter(isDoppler));
    assert.deepEqual(doppler.map((gain) => gain.connections[0]), delayTimes);
    assert.deepEqual(doppler.map((gain) => Math.round(gain.gain.value * 343 * 100) / 100), [-0.15, 0.15, -0.2, 0.2]);
    const facing = oscillators.flatMap((oscillator) => oscillator.connections.filter((gain) => !isDoppler(gain)));
    assert.deepEqual(facing.map((gain) => gain.gain.value), [0.35, -0.35, 0.15, -0.15]);
    assert.deepEqual(
        facing.map((gain) => gain.connections[0]),
        delays.map((delay) => delay.connections[0].gain)
    );
    assert.equal(mergers.length, 1);
    assert.deepEqual(delays.map((delay) => delay.connections[0].connections[0]), [mergers[0], mergers[0], mergers[0], mergers[0]]);
    assert.deepEqual(mergers[0].connections, [panners.at(-1)]);
    assert.equal(panners.at(-1).pan.value, 0.5);

    // Another note shares the rotary speaker
    synth.playNote(55, 'organ', 10, 1, 0.5, 0.5);
    assert.equal(gains[gains.length - 1].connections[0], input);
    assert.equal(delays.length, 4);
    assert.equal(oscillators.length, 2);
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

    // The "drumTimbale" is a tone layered with a filtered noise burst - both start together
    synth.playSound('drumTimbale', 10.5, 1);
    assert.deepEqual(tones, [
        {'type': 'triangle', 'frequency': 700, 'frequencyEnd': 480, 'start': 10.5, 'stop': 10.66},
        {'type': 'buffer', 'start': 10.5, 'stop': 10.54}
    ]);
    assert.deepEqual(filters.map((filter) => ({'type': filter.type, 'frequency': filter.frequency.value})), [
        {'type': 'bandpass', 'frequency': 4000}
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

    synth.playSound('drumKick808', 10, 1);

    // The "drumKick808" is a single sine tone whose pitch ramps down
    assert.deepEqual(tones, [
        {'type': 'sine', 'frequency': 120, 'frequencyEnd': 40, 'start': 10, 'stop': 10.6}
    ]);
    assert.deepEqual(oscillators[0].frequency.events, [['set', 120, 10], ['exponential', 40, 10.6]]);
    assert.deepEqual(filters, []);
});


test('Synth.playSound, noise', () => {
    const {synth, context} = testSynth();
    const {tones, sources, filters, buffers} = context;

    synth.playSound('drumGuiro', 10, 1);

    // The "drumGuiro" is two filtered noise bursts, one after the other
    assert.deepEqual(tones.map((tone) => ({...tone, 'stop': Math.round(tone.stop * 1000) / 1000})), [
        {'type': 'buffer', 'start': 10, 'stop': 10.06},
        {'type': 'buffer', 'start': 10.06, 'stop': 10.2}
    ]);
    assert.deepEqual(filters.map((filter) => ({'type': filter.type, 'frequency': filter.frequency.value})), [
        {'type': 'bandpass', 'frequency': 4500},
        {'type': 'bandpass', 'frequency': 5200}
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
    assert.equal(sources[1].buffer, buffers[0]);
    synth.playSound('drumGuiro', 11, 1);
    assert.equal(buffers.length, 1);
    assert.equal(sources[2].buffer, buffers[0]);
    const other = testSynth();
    other.synth.playSound('drumGuiro', 10, 1);
    assert.equal(other.context.buffers.length, 1);
    assert.notEqual(other.context.buffers[0], buffers[0]);
    assert.equal(buffers.length, 1);
});


test('Synth.playSound, measured', () => {
    const {synth, context, output} = testSynth();
    const {tones, sources, gains, buffers} = context;

    // A measured drum's hit is its samples - synthesized for its volume's dynamic - at its gain and volume, from its start
    synth.playSound('drumSnare', 10, 0.4);
    assert.equal(buffers.length, 1);
    const [buffer] = buffers;
    assert.equal(buffer.length, measuredHitSamples('snare', 1, context.sampleRate).length);
    assert.deepEqual(tones, [{'type': 'buffer', 'start': 10, 'stop': 10 + buffer.length / buffer.sampleRate}]);
    assert.equal(sources[0].buffer, buffer);
    assert.deepEqual(sources[0].connections, [gains[0]]);
    assert.equal(gains[0].gain.value, 4.22 * 0.4);
    assert.deepEqual(gains[0].gain.events, []);
    assert.deepEqual(gains[0].connections, [output]);

    // A hit's buffer is synthesized once for each dynamic - a louder hit is another hit
    synth.playSound('drumSnare', 11, 0.4);
    assert.equal(buffers.length, 1);
    assert.equal(sources[1].buffer, buffer);
    synth.playSound('drumSnare', 11, 1);
    assert.equal(buffers.length, 2);
    synth.playSound('drumSnare', 11, 0.1);
    assert.equal(buffers.length, 3);

    // An open hi-hat rings until the hi-hat is played again - not by a sound at the same time, or another drum's
    gains.length = 0;
    synth.playSound('drumOpenhat', 12, 0.4);
    synth.playSound('drumHihat', 12, 0.4);
    synth.playSound('drumSnare', 12.5, 0.4);
    assert.deepEqual(gains.map((gain) => gain.gain.events), [[], [], []]);
    synth.playSound('drumHihat', 13, 0.4);
    assert.deepEqual(gains.map((gain) => gain.gain.events), [[['target', 0, 13, 0.015]], [['target', 0, 13, 0.015]], [], []]);
    synth.playSound('drumOpenhat', 14, 0.4);
    assert.deepEqual(gains.map((gain) => gain.gain.events.length), [1, 1, 0, 1, 0]);
    assert.equal(synth.chokes.get('hihat').length, 1);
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
    // The longest of the instruments' releases and of the drum sounds (a measured drum's hit is two seconds, at most),
    // and then the reverb's
    assert.equal(Math.abs(synthTail - (2 + 1.6)) < 1e-9, true);
    const dryTail = synthTail - 1.6;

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
    assert.equal(Math.abs(tailMax - dryTail) < 1e-9, true);
    assert.equal(Math.abs(tails.synthPad - 0.8) < 1e-9, true);
    assert.equal(Math.abs(tails.drumCrash - dryTail) < 1e-9, true);
    assert.equal(Math.abs(tails.drumGuiro - 0.2) < 1e-9, true);
    assert.equal(Math.abs(tails.drumWoodblock - 0.06) < 1e-9, true);
    assert.equal(Math.abs(tails.drumTriangle - dryTail) < 1e-9, true);
});
