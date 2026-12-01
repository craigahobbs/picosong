// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE


// Create a mock audio parameter - its "events" are its scheduled values, in the order they were scheduled:
// ["set", value, time], ["linear", value, time], ["exponential", value, time], and ["target", value, time, timeConstant]
function mockParam(value) {
    const param = {value, 'events': []};
    param.setValueAtTime = (eventValue, time) => {
        param.events.push(['set', eventValue, time]);
        return param;
    };
    param.linearRampToValueAtTime = (eventValue, time) => {
        param.events.push(['linear', eventValue, time]);
        return param;
    };
    param.exponentialRampToValueAtTime = (eventValue, time) => {
        param.events.push(['exponential', eventValue, time]);
        return param;
    };
    param.setTargetAtTime = (eventValue, time, timeConstant) => {
        param.events.push(['target', eventValue, time, timeConstant]);
        return param;
    };
    return param;
}


// Create a mock audio node - its "connections" are the nodes (and the audio parameters) that it's connected to
function mockNode(kind, members) {
    const node = {kind, 'connections': [], ...members};
    node.connect = (target) => {
        node.connections.push(target);
        return target;
    };
    return node;
}


/**
 * A mock Web Audio context (an AudioContext or an OfflineAudioContext) that records what's done with it:
 *
 * - "nodes" are the nodes that were created, in order - each has its "kind" ("gain", "oscillator", "bufferSource",
 *   "biquadFilter", "dynamicsCompressor", or "waveShaper"), and its "connections" - the nodes (and the audio parameters)
 *   that it was connected to, in order. The "destination" is a node of the "destination" kind (it isn't one of "nodes").
 * - "gains", "oscillators", "sources", "filters", "compressors", and "shapers" are the nodes of each kind, in order
 * - a node's audio parameters (e.g. a gain's "gain") each have a "value" and "events" - the values that were scheduled,
 *   in order: ["set", value, time], ["linear", value, time], ["exponential", value, time], and
 *   ["target", value, time, timeConstant]
 * - an oscillator and a buffer source have the "startTime" and the "stopTime" they were started and stopped at (null
 *   if they weren't)
 * - "tones" are the oscillators and the buffer sources that were stopped, in the order they were stopped - an
 *   oscillator's "type", its "frequency" (the first that was set), its "frequencyEnd" (the first exponential ramp's -
 *   null if there's none), and its "start" and "stop" times, and a buffer source's "type" ("buffer") and its "start"
 *   and "stop" times
 * - "waves" are the periodic waves that were created - each's "real" and "imag" arrays
 * - "buffers" are the buffers that were created - each's "numberOfChannels", "length", "sampleRate", and
 *   "getChannelData" (a Float32Array of the channel's samples)
 *
 * The arrays can be emptied by a test (e.g. "context.tones.length = 0").
 */
export class MockAudioContext {
    /**
     * Create a mock audio context
     *
     * @param {number} [sampleRate = 8000] - The sample rate
     */
    constructor(sampleRate = 8000) {
        this.sampleRate = sampleRate;
        this.currentTime = 0;
        this.destination = mockNode('destination', {});
        this.nodes = [];
        this.gains = [];
        this.oscillators = [];
        this.sources = [];
        this.filters = [];
        this.compressors = [];
        this.shapers = [];
        this.tones = [];
        this.waves = [];
        this.buffers = [];
    }

    // Record a created node
    created(nodes, node) {
        this.nodes.push(node);
        nodes.push(node);
        return node;
    }

    // Add the start and stop of an oscillator or a buffer source - a stopped node is a tone
    scheduled(node, toneFn) {
        node.startTime = null;
        node.stopTime = null;
        node.start = (startTime) => {
            node.startTime = startTime;
        };
        node.stop = (stopTime) => {
            node.stopTime = stopTime;
            this.tones.push({...toneFn(), 'start': node.startTime, 'stop': stopTime});
        };
        return node;
    }

    createGain() {
        return this.created(this.gains, mockNode('gain', {'gain': mockParam(1)}));
    }

    createOscillator() {
        const oscillator = mockNode('oscillator', {'type': 'sine', 'frequency': mockParam(440), 'detune': mockParam(0), 'wave': null});
        oscillator.setPeriodicWave = (wave) => {
            oscillator.type = 'custom';
            oscillator.wave = wave;
        };
        const eventValue = (eventType) => oscillator.frequency.events.find((event) => event[0] === eventType)?.[1] ?? null;
        return this.created(this.oscillators, this.scheduled(oscillator, () => ({
            'type': oscillator.type,
            'frequency': eventValue('set'),
            'frequencyEnd': eventValue('exponential')
        })));
    }

    createBufferSource() {
        const source = mockNode('bufferSource', {'buffer': null, 'loop': false});
        return this.created(this.sources, this.scheduled(source, () => ({'type': 'buffer'})));
    }

    createBiquadFilter() {
        return this.created(this.filters, mockNode('biquadFilter', {
            'type': 'lowpass', 'frequency': mockParam(350), 'detune': mockParam(0), 'Q': mockParam(1), 'gain': mockParam(0)
        }));
    }

    createDynamicsCompressor() {
        return this.created(this.compressors, mockNode('dynamicsCompressor', {
            'threshold': mockParam(-24), 'knee': mockParam(30), 'ratio': mockParam(12), 'attack': mockParam(0.003),
            'release': mockParam(0.25)
        }));
    }

    createWaveShaper() {
        return this.created(this.shapers, mockNode('waveShaper', {'curve': null, 'oversample': 'none'}));
    }

    createPeriodicWave(real, imag) {
        const wave = {'real': Array.from(real), 'imag': Array.from(imag)};
        this.waves.push(wave);
        return wave;
    }

    createBuffer(numberOfChannels, length, sampleRate) {
        const channels = Array.from({'length': numberOfChannels}, () => new Float32Array(length));
        const buffer = {numberOfChannels, length, sampleRate, 'getChannelData': (channel) => channels[channel]};
        this.buffers.push(buffer);
        return buffer;
    }
}


/**
 * A mock offline audio context - its rendering is suspended at each time that it's asked to be, in order. The contexts
 * that are created are "MockOfflineAudioContext.contexts".
 */
export class MockOfflineAudioContext extends MockAudioContext {
    constructor(numberOfChannels, length, sampleRate) {
        super(sampleRate);
        this.numberOfChannels = numberOfChannels;
        this.length = length;
        this.suspends = [];
        this.resumes = [];
        MockOfflineAudioContext.contexts.push(this);
    }

    suspend(suspendTime) {
        return new Promise((resolve) => {
            this.suspends.push([suspendTime, resolve]);
        });
    }

    resume() {
        this.resumes.push(this.currentTime);
    }

    async startRendering() {
        for (const [suspendTime, resolve] of this.suspends) {
            this.currentTime = suspendTime;
            resolve();
            await Promise.resolve();
        }
        this.currentTime = this.length / this.sampleRate;
        return {'getChannelData': (channel) => new Float32Array(this.length).fill(channel + 0.5)};
    }
}
MockOfflineAudioContext.contexts = [];
