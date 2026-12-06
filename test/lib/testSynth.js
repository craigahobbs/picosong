// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Synth, reverbImpulse, synthInstruments, synthSounds, synthSources, synthTail, synthVoicing} from '../../lib/synth.js';
import {drums, instruments, instrumentsByName, instrumentsExperimental} from '../../lib/music.js';
import {instrumentGet, instrumentNames} from '../../lib/instruments/index.js';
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
        context.buffers, context.delays, context.mergers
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
        [
            'dynamicsCompressor', 'gain', 'waveShaper', 'gain', 'gain', 'biquadFilter', 'convolver', 'delay', 'channelMerger',
            'gain', 'gain', 'gain', 'gain'
        ]
    );
    const [limiter] = context.compressors;
    const [trim, output, send, leftRoom, leftLater, rightRoom, rightLater] = context.gains;
    const [later] = context.delays;
    const [sides] = context.mergers;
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

    // The reverb - its send, its low cut, and its mono input and its room's impulse response
    assert.equal(send.gain.value, 0.22);
    assert.deepEqual(send.connections, [lowCut]);
    assert.deepEqual([lowCut.type, lowCut.frequency.value], ['highpass', 250]);
    assert.deepEqual(lowCut.connections, [reverb]);
    assert.deepEqual([reverb.channelCount, reverb.channelCountMode, reverb.normalize], [1, 'explicit', false]);
    assert.deepEqual(
        [reverb.buffer.numberOfChannels, reverb.buffer.length, reverb.buffer.sampleRate], [1, Math.ceil(1.6 * 8000), 8000]
    );
    assert.deepEqual(Array.from(reverb.buffer.getChannelData(0)), Array.from(reverbImpulse(8000)));

    // The reverb's sides - the left is the room and the room a moment later, and the right is the room less the room
    // later, so their sum is the room alone
    assert.deepEqual(reverb.connections, [leftRoom, rightRoom, later]);
    assert.deepEqual([later.maxDelayTime, later.delayTime.value], [0.011, 0.011]);
    assert.deepEqual(later.connections, [leftLater, rightLater]);
    assert.equal(sides.numberOfInputs, 2);
    assert.deepEqual([leftRoom, leftLater, rightRoom, rightLater].map((gain) => gain.connections), [[sides], [sides], [sides], [sides]]);
    assert.deepEqual(
        [leftRoom, leftLater, rightRoom, rightLater].map((gain) => gain.gain.value),
        [Math.SQRT1_2, Math.SQRT1_2, Math.SQRT1_2, -Math.SQRT1_2]
    );
    assert.deepEqual(sides.connections, [limiter]);

    // The room's impulse response - nothing before its first reflection, its reflections, and its reverberation, whose
    // energy is one, fading
    const impulse = reverbImpulse(44100);
    assert.equal(reverbImpulse(44100), impulse);
    assert.equal(impulse.length, Math.ceil(1.6 * 44100));
    assert.equal(impulse.slice(0, Math.round(0.007 * 44100)).every((value) => value === 0), true);
    assert.equal(impulse[Math.round(0.007 * 44100)], 0.25);
    const energy = (from, to) => (
        impulse.slice(Math.round(from * 44100), Math.round(to * 44100)).reduce((sum, value) => sum + value * value, 0)
    );
    assert.equal(Math.abs(energy(0, 1.6) - (1 + 0.8169 / 4)) < 0.05, true);
    assert.equal(energy(0.1, 0.2) > 10 * energy(0.9, 1), true);
    assert.equal(impulse.every((value) => Number.isFinite(value)), true);
    assert.deepEqual(context.buffers, [reverb.buffer]);

    // Nothing else is generated until it's played
    assert.deepEqual(context.tones, []);

    // Every note and drum sound is connected to the output, through the panner of its place in the stereo mix
    synth.playSound('drumKick', 0, 1);
    synth.playSound('drumHihat', 0, 1, -0.3);
    synth.playSound('drumHihat', 0.5, 1, -0.3);
    synth.playNote(60, 'synthPad', 0, 0.5, 1, 0.31);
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
    const {oscillators, filters, gains} = context;

    assert.equal(synth.playNote(60, 'synthPad', 10, 0.5, 1), undefined);

    // The "synthPad" is two detuned sawtooth oscillators
    assert.equal(oscillators.length, 2);
    const [envelope, oscillatorGain1, oscillatorGain2] = gains;
    const [filter] = filters;
    assert.deepEqual(
        oscillators.map((oscillator) => ({
            'type': oscillator.type,
            'frequency': oscillator.frequency.events,
            'detune': oscillator.detune.events,
            'start': oscillator.startTime,
            'stop': oscillator.stopTime
        })),
        [
            {
                'type': 'sawtooth', 'frequency': [['set', noteFrequency(60), 10]], 'detune': [['set', -11, 10]],
                'start': 10, 'stop': 11.3
            },
            {
                'type': 'sawtooth', 'frequency': [['set', noteFrequency(60), 10]], 'detune': [['set', 11, 10]],
                'start': 10, 'stop': 11.3
            }
        ]
    );
    assert.deepEqual(oscillators.map((oscillator) => oscillator.connections), [[oscillatorGain1], [oscillatorGain2]]);
    assert.deepEqual(oscillatorGain1.gain.events, [['set', 0.5, 10]]);
    assert.deepEqual(oscillatorGain2.gain.events, [['set', 0.5, 10]]);
    assert.deepEqual(oscillatorGain1.connections, [filter]);
    assert.deepEqual(oscillatorGain2.connections, [filter]);

    // The low-pass filter's cutoff follows the note's frequency, and moves as the note sounds
    assert.equal(filters.length, 1);
    assert.equal(filter.type, 'lowpass');
    assert.equal(filter.Q.value, 0.7);
    assert.deepEqual(filter.frequency.events, [
        ['set', 3 * noteFrequency(60), 10],
        ['target', 4 * noteFrequency(60), 10, 0.5]
    ]);
    assert.deepEqual(filter.connections, [envelope]);

    // The gain envelope - attack, decay to the sustain level, and release - is connected to the output
    assert.equal(gains.length, 3);
    assert.deepEqual(envelope.gain.events, [
        ['set', 0, 10],
        ['linear', 0.47, 10.35],
        ['target', 0.47 * 0.9, 10.35, 0.5],
        ['target', 0, 10.5, 0.8 / 6]
    ]);
    assert.deepEqual(envelope.connections, [output]);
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
    assert.equal(buffer.length, instrumentGet('piano').samples(60, 1, context.sampleRate, {seconds}).length);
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
});


test('Synth.playNote, buffers forgotten', () => {
    // The buffers of the notes that were played least recently are forgotten when more than 32 MB are kept
    const context = new MockAudioContext(44100);
    const synth = new Synth(context);
    const {buffers} = context;
    synth.playNote(36, 'organ', 0, 10, 0.5);
    synth.playNote(37, 'organ', 0, 10, 0.5);
    synth.playSound('drumKick', 0, 0.5);
    synth.playNote(36, 'organ', 0, 10, 0.5);
    synth.playSound('drumKick', 0, 0.5);
    assert.equal(buffers.length, 4);
    let noteNumber = 38;
    for (let {size} = synth.buffers; synth.buffers.size > size || noteNumber === 38; noteNumber++) {
        ({size} = synth.buffers);
        synth.playNote(noteNumber, 'organ', 0, 10, 0.5);
    }
    const kept = buffers.slice(1).filter((buffer) => [...synth.buffers.values()].some((entry) => entry.buffer === buffer));
    assert.equal(synth.bufferBytes, kept.reduce((bytes, buffer) => bytes + 4 * buffer.length, 0));
    assert(synth.bufferBytes <= 32 * 2 ** 20);
    assert(synth.bufferBytes + 4 * buffers[2].length > 32 * 2 ** 20);

    // The note that was played least recently (37) is forgotten - it's synthesized again - and the note that was played
    // again (36) and the drum's hit are kept
    const synthesized = buffers.length;
    synth.playNote(36, 'organ', 0, 10, 0.5);
    synth.playSound('drumKick', 0, 0.5);
    assert.equal(buffers.length, synthesized);
    synth.playNote(37, 'organ', 0, 10, 0.5);
    assert.equal(buffers.length, synthesized + 1);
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

    // The steel-string acoustic guitar is the guitar's measurements, brighter
    synth.playNote(84, 'acousticGuitar', 10, 0.5, 0.4);
    assert.equal(buffers.length, 3);
    assert.notDeepEqual(Array.from(buffers[2].getChannelData(0).slice(0, 400)), Array.from(buffers[0].getChannelData(0).slice(0, 400)));
});


test('Synth.playNote, strings', () => {
    const {synth, context} = testSynth();
    const {gains, buffers} = context;

    // A string instrument's note is synthesized on its string - another string's is another buffer
    synth.playNote(48, 'electricGuitarModel', 10, 0.5, 0.4, 0, {'voice': 'guitar', 'string': 4});
    synth.playNote(48, 'electricGuitarModel', 11, 0.5, 0.4, 0, {'voice': 'guitar', 'string': 4});
    assert.equal(buffers.length, 1);
    synth.playNote(48, 'electricGuitarModel', 12, 0.5, 0.4, 0, {'voice': 'guitar', 'string': 5});
    assert.equal(buffers.length, 2);
    const onString = instrumentGet('electricGuitarModel').samples(48, 1, context.sampleRate, {'seconds': 0.1, 'string': 5});
    assert.deepEqual(Array.from(buffers[1].getChannelData(0).slice(0, 100)), Array.from(onString.slice(0, 100)));

    // A voice's new note on a string stops the string's note before it - not a note on another string, or another
    // voice's, or a note without a string
    const isStop = ([, value, , timeConstant]) => value === 0 && timeConstant === 0.015;
    const stops = () => gains.map((gain) => gain.gain.events.filter(isStop).length);
    assert.deepEqual(stops(), [1, 0, 0]);
    synth.playNote(52, 'electricGuitarModel', 13, 0.5, 0.4, 0, {'voice': 'guitar', 'string': 3});
    synth.playNote(48, 'electricGuitarModel', 13, 0.5, 0.4, 0, {'voice': 'rhythm', 'string': 4});
    synth.playNote(48, 'electricGuitarModel', 13, 0.5, 0.4);
    assert.deepEqual(stops(), [1, 0, 0, 0, 0, 0]);
    synth.playNote(50, 'electricGuitarModel', 14, 0.5, 0.4, 0, {'voice': 'guitar', 'string': 4});
    assert.deepEqual(stops(), [1, 1, 0, 0, 0, 0, 0]);
    assert.equal(synth.chokes.get('string:guitar:electricGuitarModel:4').length, 1);
});


test('synthVoicing', () => {
    // A string instrument's voicing - each note of a chord on a string of its own; another instrument has none
    assert.deepEqual(synthVoicing('electricGuitarModel', [48, 52, 55, 60, 64]), [4, 3, 2, 1, 0]);
    assert.deepEqual(synthVoicing('electricGuitarModel', [45, 48], {'strings': [4, null]}), [4, 5]);
    assert.equal(synthVoicing('guitar', [48, 52]), null);
    assert.equal(synthVoicing('sine', [48]), null);
    assert.equal(synthVoicing('nothing', [48]), null);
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
    const {tones, oscillators, filters, gains} = context;

    // A "synthLead" note, held for less time than the instrument's attack, at half volume, that starts at eleven seconds
    synth.playNote(69, 'synthLead', 11, 0.005, 0.5);

    // The vibrato oscillator and the instrument's oscillators (two detuned sawtooths)
    assert.deepEqual(tones, [
        {'type': 'sine', 'frequency': 5.5, 'frequencyEnd': null, 'start': 11, 'stop': 11.105},
        {'type': 'sawtooth', 'frequency': 440, 'frequencyEnd': null, 'start': 11, 'stop': 11.105},
        {'type': 'sawtooth', 'frequency': 440, 'frequencyEnd': null, 'start': 11, 'stop': 11.105}
    ]);
    const [vibratoOscillator, oscillator, oscillator2] = oscillators;
    const [envelope, vibratoGain] = gains;
    assert.deepEqual(oscillator.detune.events, [['set', -9, 11]]);
    assert.deepEqual(oscillator2.detune.events, [['set', 9, 11]]);

    // The vibrato fades in after its delay and modulates the oscillators' pitch
    assert.deepEqual(vibratoOscillator.connections, [vibratoGain]);
    assert.deepEqual(vibratoGain.gain.events, [['set', 0, 11], ['target', 6, 11.3, 0.1]]);
    assert.deepEqual(vibratoGain.connections, [oscillator.detune, oscillator2.detune]);

    // The filter's cutoff moves from its ratio to its end ratio of the note's frequency
    assert.deepEqual(filters[0].frequency.events, [['set', 3520, 11], ['target', 2200, 11, 0.15]]);

    // The attack ends when the note is released
    assert.deepEqual(envelope.gain.events, [
        ['set', 0, 11],
        ['linear', 0.21, 11.005],
        ['target', 0.21 * 0.8, 11.005, 0.3 * 2 ** (-9 / 36)],
        ['target', 0, 11.005, 0.1 / 6]
    ]);
    assert.deepEqual(envelope.connections, [output]);
});


test('Synth.playNote, slide', () => {
    const {synth, context, output} = testSynth();
    const {sources, gains} = context;

    // A "steelGuitar" note starts flat and slides up to its pitch - the bar's - and then its vibrato fades in
    synth.playNote(69, 'steelGuitar', 11, 1, 1);
    assert.equal(sources.length, 1);
    assert.deepEqual(sources[0].detune.events, [['set', -15, 11], ['target', 0, 11, 0.03]]);
    const [envelope, vibratoGain] = gains;
    assert.deepEqual(vibratoGain.gain.events, [['set', 0, 11], ['target', 6, 11.35, 0.1]]);
    assert.deepEqual(vibratoGain.connections, [sources[0].detune]);
    assert.deepEqual(sources[0].connections, [envelope]);
    assert.deepEqual(envelope.connections, [output]);

    // A measured note without a vibrato isn't detuned
    synth.playNote(69, 'electricGuitar', 12, 1, 1);
    assert.deepEqual(sources[1].detune.events, []);
});


test('Synth.playNote, player', (context) => {
    const {synth, context: audioContext} = testSynth();
    const {sources, gains} = audioContext;

    // A player's note (a harmonica's) is as it's written when its variations are none
    context.mock.method(Math, 'random', () => 0.5);
    synth.playNote(69, 'harmonica', 11, 1, 0.5);
    assert.equal(sources[0].startTime, 11);
    assert.deepEqual(sources[0].detune.events, []);
    assert.deepEqual(gains[0].gain.events.slice(0, 2), [['set', 0, 11], ['linear', 0.76 * 0.5, 11.005]]);

    // Its variations are at most 2.5 times their RMS - a little late, louder, and scooping more
    context.mock.method(Math, 'random', () => 0.9999);
    synth.playNote(69, 'harmonica', 12, 1, 0.5);
    assert.equal(Math.abs(sources[1].startTime - 12.02) < 1e-9, true);
    assert.deepEqual(sources[1].detune.events, [['set', -20, sources[1].startTime], ['target', 0, sources[1].startTime, 0.05]]);
    assert.equal(Math.abs(gains[1].gain.events[1][1] - 0.76 * 0.5 * 10 ** (3.75 / 20)) < 1e-9, true);

    // A little early - but never before the context's start
    context.mock.method(Math, 'random', () => 0);
    synth.playNote(69, 'harmonica', 13, 1, 0.5);
    assert.equal(Math.abs(sources[2].startTime - 12.98) < 1e-9, true);
    synth.playNote(69, 'harmonica', 0, 1, 0.5);
    assert.equal(sources[3].startTime, 0);
});


test('Synth.playNote, no filter', () => {
    const {synth, context} = testSynth();
    const {tones, oscillators, filters, gains} = context;

    // The "synthSine" has a vibrato and no filter
    synth.playNote(36, 'synthSine', 10, 1, 1);
    assert.deepEqual(filters, []);
    assert.equal(oscillators.length, 3);
    const [envelope, vibratoGain, oscillatorGain] = gains;
    assert.deepEqual(vibratoGain.connections, [oscillators[1].detune, oscillators[2].detune]);
    assert.deepEqual(oscillatorGain.connections, [envelope]);
    assert.deepEqual(envelope.gain.events, [
        ['set', 0, 10],
        ['linear', 0.21, 10.012],
        ['target', 0.21 * 0.95, 10.012, 0.3 * 2 ** (24 / 36)],
        ['target', 0, 11, 0.1 / 6]
    ]);

    // The "synthSine" has no filter - its oscillators are sines (and its vibrato's)
    tones.length = 0;
    synth.playNote(69, 'synthSine', 10, 1, 1);
    assert.deepEqual(filters, []);
    assert.deepEqual(tones, [
        {'type': 'sine', 'frequency': 5.5, 'frequencyEnd': null, 'start': 10, 'stop': 11.1},
        {'type': 'sine', 'frequency': 440, 'frequencyEnd': null, 'start': 10, 'stop': 11.1},
        {'type': 'sine', 'frequency': 440 * 2, 'frequencyEnd': null, 'start': 10, 'stop': 11.1}
    ]);
    assert.deepEqual(gains.slice(5).map((gain) => gain.gain.events), [
        [['set', 0, 10], ['target', 8, 10.3, 0.1]],
        [['set', 1, 10]],
        [['set', 0.08, 10]]
    ]);
});


test('Synth.playNote, buffers', () => {
    const {synth, context, output} = testSynth();
    const {tones, sources, filters, gains, buffers, shapers} = context;

    // A sitar's note is a measured note's buffer - its one measured note, transposed - through its envelope
    synth.playNote(69, 'sitar', 10, 0.25, 0.5);
    assert.deepEqual(tones, [{'type': 'buffer', 'start': 10, 'stop': 10.55}]);
    assert.equal(buffers.length, 1);
    assert.equal(buffers[0].numberOfChannels, 1);
    assert.equal(buffers[0].sampleRate, 8000);
    assert.deepEqual(shapers, []);
    assert.equal(sources.length, 1);
    assert.equal(sources[0].buffer, buffers[0]);
    assert.equal(sources[0].loop, false);
    assert.deepEqual(sources[0].connections, [gains[0]]);
    assert.deepEqual(gains[0].gain.events[1], ['linear', 0.09 * 0.5, 10.01]);
    assert.deepEqual(filters, []);
    assert.deepEqual(gains[0].connections, [output]);

    // The note's buffer is synthesized once - each instrument's note has its own
    synth.playNote(69, 'sitar', 11, 0.25, 0.5);
    assert.equal(buffers.length, 1);
    assert.equal(sources[1].buffer, buffers[0]);
    synth.playNote(69, 'slapBass', 10, 0.5, 1);
    assert.equal(buffers.length, 2);
    assert.deepEqual(gains[2].connections, [output]);
    synth.playNote(45, 'sitar', 10, 0.5, 1);
    assert.equal(buffers.length, 3);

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
    assert.deepEqual(gains[4].gain.events[1], ['linear', 0.37, 10.002]);
    assert.deepEqual(gains[4].connections, [gains[5]]);
    assert.deepEqual(gains[7].connections, [gains[5]]);
    assert.deepEqual(gains[5].connections, [shapers[0]]);
    assert.deepEqual(shapers[0].connections, [filters[0]]);
    assert.deepEqual(filters[0].connections, [filters[1]]);
    assert.deepEqual(filters[1].connections, [filters[2]]);
    assert.deepEqual(filters[2].connections, [filters[3]]);
    assert.deepEqual(filters[3].connections, [gains[6]]);
    assert.equal(gains[6].gain.value, 0.1 * 0.5);
    assert.deepEqual(gains[6].connections, [output]);

    // Another synthesizer has another amplifier, and its own buffers
    const other = testSynth();
    other.synth.playNote(40, 'distortionGuitar', 10, 0.5, 0.5);
    assert.equal(other.context.shapers.length, 1);
    assert.equal(other.context.buffers.length, 1);
    assert.deepEqual(other.context.gains[2].connections, [other.output]);
    other.synth.playNote(40, 'sitar', 10, 0.5, 1);
    assert.equal(other.context.buffers.length, 2);
    assert.deepEqual(other.context.gains[other.context.gains.length - 1].connections, [other.output]);
    assert.equal(shapers.length, 1);
    assert.equal(buffers.length, 5);

    // The instrument's notes of another volume have another amplifier (and, at another dynamic, another buffer)
    synth.playNote(40, 'distortionGuitar', 10, 0.5, 0.25);
    assert.equal(buffers.length, 6);
    assert.equal(shapers.length, 2);
    assert.equal(gains[gains.length - 1].gain.value, 0.1 * 0.25);
    assert.deepEqual(gains[gains.length - 1].connections, [output]);
});


test('Synth.playNote, instruments', () => {
    // The synthesizer's instruments are the instruments, and the experimental instruments
    assert.deepEqual(
        synthInstruments.toSorted(),
        [...instruments, ...instrumentsExperimental].map((instrument) => instrument.name).sort()
    );
    assert.equal(synthInstruments.length, 66);

    // An instrument is defined once, by its name: what a songwriter knows of it (lib/music.js), how it's played (the
    // synthesizer's), and what it sounds like - its source, the instrument module of its name (lib/instruments/), but for
    // the instruments whose notes are oscillators', and the driven guitars - the electric guitar, through an amplifier
    assert.deepEqual(Object.keys(synthSources), synthInstruments);
    const sourced = synthInstruments.filter((name) => synthSources[name] !== null);
    assert.deepEqual(synthInstruments.filter((name) => synthSources[name] === null), [
        'clavinet', 'synthBass', 'acidBass', 'subBass', 'synthLead', 'synthSquare', 'synthSine', 'superSaw',
        'synthPluck', 'synthPad', 'synthStrings', 'synthBrass'
    ]);
    assert.deepEqual(
        sourced.filter((name) => synthSources[name] !== name).map((name) => [name, synthSources[name]]),
        [['overdriveGuitar', 'electricGuitar'], ['distortionGuitar', 'electricGuitar']]
    );
    assert.deepEqual([...new Set(sourced.map((name) => synthSources[name])), 'drums'].sort(), instrumentNames);

    // An instrument whose notes are held is held as the songwriter knows it - and so are the guitars that sing through
    // an amplifier, or under a bar, whose notes are plucked
    assert.deepEqual(
        sourced.filter((name) => instrumentGet(synthSources[name]).held !== instrumentsByName[name].held),
        ['overdriveGuitar', 'distortionGuitar', 'steelGuitar']
    );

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
        synth.playNote(noteNumber, 'synthPluck', 10, 0.5, 1);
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

    assert.equal(synth.playSound('drumKick808', 10, 1), undefined);

    // The single, unfiltered "drumKick808" tone was scheduled
    assert.deepEqual(tones, [
        {'type': 'sine', 'frequency': 120, 'frequencyEnd': 40, 'start': 10, 'stop': 10 + 0.6}
    ]);
    assert.deepEqual(filters, []);

    // The tone's percussive gain envelope is connected to the output
    assert.equal(gains.length, 1);
    assert.deepEqual(gains[0].gain.events, [
        ['set', 0.0001, 10],
        ['exponential', 0.9, 10.005],
        ['exponential', 0.0001, 10 + 0.6]
    ]);
    assert.deepEqual(oscillators[0].connections, [gains[0]]);
    assert.deepEqual(gains[0].connections, [output]);
});


test('Synth.playSound, volume and start time', () => {
    const {synth, context} = testSynth();
    const {tones, gains} = context;

    // Half volume, that starts at ten and a quarter seconds
    synth.playSound('drumKick808', 10.25, 0.5);
    assert.deepEqual(tones, [
        {'type': 'sine', 'frequency': 120, 'frequencyEnd': 40, 'start': 10.25, 'stop': 10.25 + 0.6}
    ]);
    assert.deepEqual(gains.map((gain) => paramRamps(gain.gain)), [[0.45, 0.0001]]);

    // Zero volume
    gains.length = 0;
    synth.playSound('drumKick808', 10, 0);
    assert.deepEqual(gains.map((gain) => paramRamps(gain.gain)), [[0.0001, 0.0001]]);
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




test('Synth.playSound, the drum kit', () => {
    const {synth, context, output} = testSynth();
    const {tones, sources, gains, buffers} = context;

    // A measured drum's hit is its samples - synthesized for its volume's dynamic - at its gain and volume, from its start
    synth.playSound('drumSnare', 10, 0.4);
    assert.equal(buffers.length, 1);
    const [buffer] = buffers;
    assert.equal(buffer.length, instrumentGet('drums').samples('snare', 1, context.sampleRate).length);
    assert.deepEqual(tones, [{'type': 'buffer', 'start': 10, 'stop': 10 + buffer.length / buffer.sampleRate}]);
    assert.equal(sources[0].buffer, buffer);
    assert.deepEqual(sources[0].connections, [gains[0]]);
    assert.equal(gains[0].gain.value, 3.72 * 0.4);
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
    assert.equal(Math.abs(tails.drumKick808 - 0.6) < 1e-9, true);
    assert.equal(Math.abs(tails.drumTriangle - dryTail) < 1e-9, true);
});
