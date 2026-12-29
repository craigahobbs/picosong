// A held note synthesized from its measurements (heldNote.js's keptNote) - a prototype of the library's
// (lib/instruments/held.js), to check a note's measurements with (see heldCheck.js)
import {bandCenter} from './heldNote.js';

const BLOCK = 32;

function rng(seed) {
    let state = seed;
    const uniform = () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) / 0x100000000; };
    // an approximately normal value - the sum of four uniforms, scaled to a variance of 1
    const normal = () => (uniform() + uniform() + uniform() + uniform() - 2) * Math.sqrt(3);
    return {uniform, normal};
}

// Synthesize a note at a frequency - "wander" is how far its pitch wanders (cents), and "vibrato" is {"rate" (Hz), "depth"
// (cents), "delay" (seconds)}
const JITTER_TAU = 0.05, JITTER_MAX = 8;
export function synthHeld(measured, f0, seconds, sr, {attackSeconds, vibrato, wander}) {
    const length = Math.ceil(seconds * sr);
    const out = new Float64Array(length);
    const random = rng(2654435761);

    // The harmonics below the Nyquist frequency, with the vibrato's widest
    const top = f0 * 2 ** ((vibrato.depth + 3 * wander) / 1200);
    const harmonics = measured.harmonics.filter((unused, ix) => (ix + 1) * top < 0.45 * sr);
    const count = harmonics.length;
    const amps = harmonics.map(([level]) => 10 ** (level / 20));
    const attackScale = attackSeconds / Math.max(measured.attack, 0.02);
    const rises = harmonics.map(([, attack]) => Math.max(0.01, 2 * Math.min(attack, measured.attack * 1.5) * attackScale));
    const sigmas = harmonics.map(([, , jitter]) => Math.min(jitter, JITTER_MAX));
    const rho = Math.exp(-BLOCK / (JITTER_TAU * sr));
    const kick = Math.sqrt(1 - rho * rho);
    const jit = new Float64Array(count).map(() => random.normal());
    const wanderRho = Math.exp(-BLOCK / (0.25 * sr));
    let wanderX = random.normal();

    // The harmonics - each block's amplitudes, ramped across the block
    const current = new Float64Array(count);
    const step = new Float64Array(count);
    let theta = 0;
    let vibPhase = random.uniform() * 2 * Math.PI;
    for (let block = 0; block < length; block += BLOCK) {
        const time = (block + BLOCK) / sr;
        for (let ixHarmonic = 0; ixHarmonic < count; ixHarmonic++) {
            jit[ixHarmonic] = jit[ixHarmonic] * rho + kick * random.normal();
            const rise = Math.min(1, time / rises[ixHarmonic]);
            const env = Math.sin(0.5 * Math.PI * rise) ** 2;
            const target = amps[ixHarmonic] * env * 10 ** (sigmas[ixHarmonic] * jit[ixHarmonic] / 20);
            step[ixHarmonic] = (target - current[ixHarmonic]) / BLOCK;
        }
        wanderX = wanderX * wanderRho + Math.sqrt(1 - wanderRho * wanderRho) * random.normal();
        const vibAmount = vibrato.depth * Math.min(1, Math.max(0, (time - vibrato.delay) / 0.3));
        const end = Math.min(block + BLOCK, length);
        for (let ix = block; ix < end; ix++) {
            vibPhase += 2 * Math.PI * vibrato.rate / sr;
            const cents = vibAmount * Math.sin(vibPhase) + wander * wanderX;
            theta += 2 * Math.PI * f0 * 2 ** (cents / 1200) / sr;
            if (theta > 2 * Math.PI) { theta -= 2 * Math.PI; }
            const c2 = 2 * Math.cos(theta);
            let s0 = 0, s1 = Math.sin(theta);
            let sum = 0;
            for (let ixHarmonic = 0; ixHarmonic < count; ixHarmonic++) {
                current[ixHarmonic] += step[ixHarmonic];
                sum += current[ixHarmonic] * s1;
                const s2 = c2 * s1 - s0;
                s0 = s1; s1 = s2;
            }
            out[ix] = sum;
        }
    }

    // The bow's noise - each band's, from its attack level to its sustain level
    let state = 0x85ebca6b;
    const attackTau = Math.max(0.015, 0.4 * attackSeconds);
    measured.noise.forEach((sustainLevel, band) => {
        const attackLevel = measured.attackNoise[band] ?? sustainLevel;
        if (attackLevel === null) { return; }
        const frequency = bandCenter(band);
        if (frequency > 0.45 * sr) { return; }
        const sustainAmp = sustainLevel === null ? 0 : 10 ** (sustainLevel / 20);
        const attackAmp = Math.max(sustainAmp, 10 ** (attackLevel / 20));
        const width = frequency * (2 ** (1 / 6) - 2 ** (-1 / 6));
        const radius = Math.exp(-Math.PI * width / sr);
        const a1 = 2 * radius * Math.cos(2 * Math.PI * frequency / sr), a2 = -radius * radius;
        const norm = 1 / Math.sqrt((1 - a2) / ((1 + a2) * ((1 - a2) ** 2 - a1 * a1)) / 3);
        let y1 = 0, y2 = 0;
        for (let ix = 0; ix < length; ix++) {
            state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
            const value = (state | 0) / 0x80000000 + a1 * y1 + a2 * y2;
            y2 = y1; y1 = value;
            const time = ix / sr;
            const rise = Math.min(1, time / 0.01);
            out[ix] += norm * value * rise * (sustainAmp + (attackAmp - sustainAmp) * Math.exp(-time / attackTau));
        }
    });
    return out;
}
