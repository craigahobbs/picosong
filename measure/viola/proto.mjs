// A held note synthesized from its measurements (an analyzeNote result)
import {bandCenter} from './analyze.mjs';

const BLOCK = 32;

function rng(seed) {
    let state = seed >>> 0 || 1;
    const uniform = () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) / 0x100000000; };
    // an approximately normal value - the sum of four uniforms, scaled to a variance of 1
    const normal = () => (uniform() + uniform() + uniform() + uniform() - 2) * Math.sqrt(3);
    return {uniform, normal, 'raw': () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return state; }};
}

export function synthHeld(m, f0, seconds, sr, opts = {}) {
    const {attackSeconds = 0.08, vibrato = {'rate': 5.5, 'depth': 12, 'delay': 0.3}, jitterTau = 0.05, jitterScale = 1,
        jitterMax = 8, noiseScale = 0, wander = 2, seed = 1} = opts;
    const length = Math.ceil(seconds * sr);
    const out = new Float64Array(length);
    const random = rng(seed * 2654435761);

    // The harmonics below the Nyquist frequency, with the vibrato's widest
    const top = f0 * 2 ** ((vibrato.depth + 3 * wander) / 1200);
    const harmonics = m.harmonics.filter((h, ix) => (ix + 1) * top < 0.45 * sr);
    const count = harmonics.length;
    const amps = harmonics.map(([level]) => 10 ** (level / 20));
    const attackScale = attackSeconds / Math.max(m.attack, 0.02);
    const rises = harmonics.map(([, attack]) => Math.max(0.01, 2 * Math.min(attack, m.attack * 1.5) * attackScale));
    const sigmas = harmonics.map(([, , jitter]) => Math.min(jitter * jitterScale, jitterMax));
    const rho = Math.exp(-BLOCK / (jitterTau * sr));
    const kick = Math.sqrt(1 - rho * rho);
    const jit = new Float64Array(count).map(() => random.normal());
    const wanderRho = Math.exp(-BLOCK / (0.25 * sr));
    let wanderX = random.normal();

    // The harmonics - each block's amplitudes, ramped across the block
    const current = new Float64Array(count);
    const step = new Float64Array(count);
    const s = new Float64Array(count + 1);
    let theta = 0;
    let vibPhase = random.uniform() * 2 * Math.PI;
    for (let block = 0; block < length; block += BLOCK) {
        const t = (block + BLOCK) / sr;
        for (let n = 0; n < count; n++) {
            jit[n] = jit[n] * rho + kick * random.normal();
            const rise = Math.min(1, t / rises[n]);
            const env = Math.sin(0.5 * Math.PI * rise) ** 2;
            const target = amps[n] * env * 10 ** (sigmas[n] * jit[n] / 20);
            step[n] = (target - current[n]) / BLOCK;
        }
        wanderX = wanderX * wanderRho + Math.sqrt(1 - wanderRho * wanderRho) * random.normal();
        const vibAmount = vibrato.depth * Math.min(1, Math.max(0, (t - vibrato.delay) / 0.3));
        const end = Math.min(block + BLOCK, length);
        for (let ix = block; ix < end; ix++) {
            vibPhase += 2 * Math.PI * vibrato.rate / sr;
            const cents = vibAmount * Math.sin(vibPhase) + wander * wanderX;
            theta += 2 * Math.PI * f0 * 2 ** (cents / 1200) / sr;
            if (theta > 2 * Math.PI) { theta -= 2 * Math.PI; }
            const c2 = 2 * Math.cos(theta);
            let s0 = 0, s1 = Math.sin(theta);
            let sum = 0;
            for (let n = 0; n < count; n++) {
                current[n] += step[n];
                sum += current[n] * s1;
                const s2 = c2 * s1 - s0;
                s0 = s1; s1 = s2;
            }
            out[ix] = sum;
        }
    }

    // The bow's noise - each band's, from its attack level to its sustain level
    let state = (seed * 0x85ebca6b) >>> 0 || 1;
    const attackTau = Math.max(0.015, 0.4 * attackSeconds);
    m.noise.forEach((sustainLevel, band) => {
        const attackLevel = m.attackNoise[band] ?? sustainLevel;
        if (sustainLevel === null && attackLevel === null) { return; }
        const frequency = bandCenter(band);
        if (frequency > 0.45 * sr) { return; }
        const sustainAmp = sustainLevel === null ? 0 : 10 ** ((sustainLevel + noiseScale) / 20);
        const attackAmp = Math.max(sustainAmp, 10 ** ((attackLevel + noiseScale) / 20));
        const width = frequency * (2 ** (1 / 6) - 2 ** (-1 / 6));
        const radius = Math.exp(-Math.PI * width / sr);
        const a1 = 2 * radius * Math.cos(2 * Math.PI * frequency / sr), a2 = -radius * radius;
        const norm = 1 / Math.sqrt((1 - a2) / ((1 + a2) * ((1 - a2) ** 2 - a1 * a1)) / 3);
        let y1 = 0, y2 = 0;
        for (let ix = 0; ix < length; ix++) {
            state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
            const value = (state | 0) / 0x80000000 + a1 * y1 + a2 * y2;
            y2 = y1; y1 = value;
            const t = ix / sr;
            const rise = Math.min(1, t / 0.01);
            out[ix] += norm * value * rise * (sustainAmp + (attackAmp - sustainAmp) * Math.exp(-t / attackTau));
        }
    });
    return out;
}
