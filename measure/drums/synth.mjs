// Synthesize a measured drum hit - its tones (decaying sinusoids, starting at zero) and its noise bands (noise in each
// third-octave band, rising to its peak and fading twice)
import {SR, findOnset, writeWav} from '../dsp.mjs';
import {BANDS, readMix} from './analyze.mjs';
import {distance, profile} from '../ear.mjs';
import {readFileSync} from 'node:fs';

const clampSlope = (s) => Math.min(Math.max(s, -30000), -0.5);
const levelAt = (l0, s1, knee, s2, t) => l0 + clampSlope(s1) * Math.min(t, knee) + clampSlope(s2) * Math.max(t - knee, 0);

// Unit-RMS band noise gains - a two-pole resonator's, measured once per band
const bandGains = BANDS.map((center) => {
    const width = center * (2 ** (1 / 6) - 2 ** (-1 / 6));
    const r = Math.exp(-Math.PI * width / SR);
    const a1 = 2 * r * Math.cos(2 * Math.PI * Math.min(center, 0.45 * SR) / SR), a2 = -r * r;
    let y1 = 0, y2 = 0, p = 0, state = 12345;
    for (let i = 0; i < SR; i++) {
        state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
        const y = (state >>> 0) / 2 ** 31 - 1 + a1 * y1 + a2 * y2; y2 = y1; y1 = y; p += y * y;
    }
    return {a1, a2, 'gain': 1 / Math.sqrt(p / SR)};
});

export function synthHit(hit, seconds, {tones = true, noise = true} = {}) {
    const out = new Float32Array(Math.round(seconds * SR));
    if (tones) {
        for (const [frequency, l0, s1, knee, s2] of hit.tones) {
            const w = 2 * Math.PI * frequency / SR;
            for (let i = 0; i < out.length; i++) {
                const t = i / SR;
                out[i] += 10 ** (levelAt(l0, s1, knee, s2, t) / 20) * Math.sin(w * i);
            }
        }
    }
    if (noise) {
        let state = 0x9e3779b9;
        hit.bands.forEach(([peakLevel, peakTime, s1, knee, s2], ix) => {
            if (BANDS[ix] > 0.45 * SR) { return; }
            const {a1, a2, gain} = bandGains[ix];
            const rise = Math.max(peakTime, 0.0005);
            let y1 = 0, y2 = 0;
            for (let i = 0; i < out.length; i++) {
                state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
                const y = (state >>> 0) / 2 ** 31 - 1 + a1 * y1 + a2 * y2; y2 = y1; y1 = y;
                const t = i / SR;
                const level = t < rise ? peakLevel + 20 * Math.log10(Math.max(t / rise, 1e-4)) : levelAt(peakLevel, s1, knee, s2, t - rise);
                out[i] += y * gain * 10 ** (level / 20);
            }
        });
    }
    return out;
}

export function original(name, vl) {
    const samples = readMix(name, vl);
    let peak = 0;
    for (const v of samples) { peak = Math.max(peak, Math.abs(v)); }
    let at = findOnset(samples);
    while (at < samples.length && Math.abs(samples[at]) < 0.1 * peak) { at++; }
    return samples.subarray(Math.max(0, at - Math.round(0.001 * SR)));
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    const measured = JSON.parse(readFileSync('measured.json', 'utf-8'));
    const seconds = 4;
    const listen = [];
    for (const [name, hits] of Object.entries(measured)) {
        const scores = hits.map((hit) => {
            const real = original(name, hit.vl).slice(0, seconds * SR);
            const synth = synthHit(hit, seconds);
            const d = distance(profile(synth), profile(real));
            if (hit === hits[2]) { listen.push([real, synth]); }
            return d;
        });
        console.log(name.padEnd(11), scores.map((d) => d.total.toFixed(1)).join(' '), '| hard by moment', scores[2].perMoment.map((v) => v.toFixed(0)).join(' '));
    }
    // A listening file - each sound, real then synthesized, two seconds each
    const clip = 1.5 * SR;
    const all = new Float32Array(listen.length * 2 * clip);
    listen.forEach(([real, synth], ix) => {
        let peak = 0; for (const v of real) { peak = Math.max(peak, Math.abs(v)); }
        for (let i = 0; i < clip - 2000; i++) {
            all[2 * ix * clip + i] = (real[i] ?? 0) * 0.5 / peak;
            all[(2 * ix + 1) * clip + i] = (synth[i] ?? 0) * 0.5 / peak;
        }
    });
    writeWav('out-ab.wav', all);
}
