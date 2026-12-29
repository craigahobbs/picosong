// Synthesize a measured drum hit - its tones (decaying sinusoids, starting at zero) and its noise bands (noise in each
// third-octave band, rising to its peak and fading twice) - a prototype of the library's - and score the synthesized hits
// against their recordings (mix/ - see mix.js): the ear model's distance of the soft, the medium, and the hard hit
// usage: node synth.js            - the prototype's hits, and a listening file (out-ab.wav)
//        node synth.js library    - the library's, and a listening file (drums-ab.wav)
import {SR, findHit, findOnset, peakOf} from '../dsp.js';
import {distance, profile, spectraOf} from '../ear.js';
import {joinSamples, readFloats, writeWav} from '../wav.js';
import {runScript, scriptContext} from '../script.js';
import {BANDS} from './analyze.js';
import {measuredHitSamples} from '../lib.js';
import {readFileSync} from 'node:fs';

const clampSlope = (slope) => Math.min(Math.max(slope, -30000), -0.5);
const levelAt = (l0, s1, knee, s2, time) => l0 + clampSlope(s1) * Math.min(time, knee) + clampSlope(s2) * Math.max(time - knee, 0);

// Unit-RMS band noise gains - a two-pole resonator's, measured once per band
const bandGains = BANDS.map((center) => {
    const width = center * (2 ** (1 / 6) - 2 ** (-1 / 6));
    const radius = Math.exp(-Math.PI * width / SR);
    const a1 = 2 * radius * Math.cos(2 * Math.PI * Math.min(center, 0.45 * SR) / SR), a2 = -radius * radius;
    let y1 = 0, y2 = 0, energy = 0, state = 12345;
    for (let ix = 0; ix < SR; ix++) {
        state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
        const value = (state >>> 0) / 2 ** 31 - 1 + a1 * y1 + a2 * y2; y2 = y1; y1 = value; energy += value * value;
    }
    return {a1, a2, 'gain': 1 / Math.sqrt(energy / SR)};
});

export function synthHit(hit, seconds) {
    const out = new Float32Array(Math.round(seconds * SR));
    for (const [frequency, l0, s1, knee, s2] of hit.tones) {
        const turn = 2 * Math.PI * frequency / SR;
        for (let ix = 0; ix < out.length; ix++) {
            const time = ix / SR;
            out[ix] += 10 ** (levelAt(l0, s1, knee, s2, time) / 20) * Math.sin(turn * ix);
        }
    }
    let state = 0x9e3779b9;
    hit.bands.forEach(([peakLevel, peakTime, s1, knee, s2], ixBand) => {
        if (BANDS[ixBand] > 0.45 * SR) { return; }
        const {a1, a2, gain} = bandGains[ixBand];
        const rise = Math.max(peakTime, 0.0005);
        let y1 = 0, y2 = 0;
        for (let ix = 0; ix < out.length; ix++) {
            state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
            const value = (state >>> 0) / 2 ** 31 - 1 + a1 * y1 + a2 * y2; y2 = y1; y1 = value;
            const time = ix / SR;
            const level = time < rise
                ? peakLevel + 20 * Math.log10(Math.max(time / rise, 1e-4))
                : levelAt(peakLevel, s1, knee, s2, time - rise);
            out[ix] += value * gain * 10 ** (level / 20);
        }
    });
    return out;
}

// A recording's hit - from a millisecond before its first loud sample
const original = (samples) => samples.subarray(findHit(samples, findOnset(samples), 0.001));

// A listening file - each sound's recording, at half its peak, then its synthesized hit, a second and a half each
export const pairedHits = (pairs) => joinSamples(pairs.flatMap(([recorded, synth]) => {
    const gain = 0.5 / peakOf(recorded);
    return [recorded, synth].map((samples) => {
        const clip = new Float32Array(1.5 * SR);
        clip.set(samples.subarray(0, clip.length - 2000).map((value) => value * gain));
        return clip;
    });
}));


const SECONDS = 4;
export function main([library], context) {
    const {root, log} = scriptContext(context);
    const isLibrary = library === 'library';
    const pairs = [];
    for (const [name, hits] of Object.entries(JSON.parse(readFileSync(`${root}/drums/measured.json`, 'utf-8')))) {
        const scores = hits.map((hit, dynamic) => {
            const recorded = original(readFloats(`${root}/drums/mix/${name}.${hit.vl}.f32`)).slice(0, SECONDS * SR);
            const synth = isLibrary ? measuredHitSamples(name, dynamic, SR) : synthHit(hit, SECONDS);
            if (dynamic === 2) { pairs.push([recorded, synth]); }
            return distance(profile(spectraOf(synth.subarray(0, SECONDS * SR))), profile(spectraOf(recorded)));
        });
        log(
            name.padEnd(11), scores.map(({total}) => total.toFixed(1)).join(' '),
            '| hard by moment', scores[2].perMoment.map((value) => value.toFixed(0)).join(' ')
        );
    }
    writeWav(`${root}/drums/${isLibrary ? 'drums-ab' : 'out-ab'}.wav`, pairedHits(pairs));
}
runScript(import.meta, main);
