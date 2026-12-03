// Each measured hit's lasting noise - its recording's and its synthesized hit's: the noise between the tones (each
// third-octave band's median bin power, which a tone's few bins don't move - above about 280 Hz) as a share of all the hit's power, at 0.05,
// 0.3, and 1 second after the hit. A synthesized hit whose noise is much more of it than its recording's is a measurement
// that took a tone for noise.  node check.mjs [lib path] [names...]
import {readFileSync} from 'node:fs';
const S = '/private/tmp/claude-501/-Users-craighobbs-src-plunk/2ad1daac-b55d-4de3-ac39-c03516e9f460/scratchpad';
const LIB = process.argv[2] ?? '/Users/craighobbs/src/plunk/lib';
const only = process.argv.slice(3);
const {measuredHitSamples, measuredSamples} = await import(`${LIB}/measured.js`);
const {readMono} = await import(`${S}/perc/survey.mjs`);
const SR = 44100, SIZE = 8192;
const f32 = (path) => { const b = readFileSync(path); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };

function onset(x) { let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); let i = 0; while (i < x.length && Math.abs(x[i]) < 0.1 * pk) i++; return i; }
function powerSpectrum(x, start) {
    // a Hann-windowed DFT by FFT
    const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
    for (let k = 0; k < SIZE; k++) { const v = start + k < x.length ? x[start + k] : 0; re[k] = v * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / SIZE)); }
    for (let i = 1, j = 0; i < SIZE; i++) { let bit = SIZE >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= SIZE; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
        for (let i = 0; i < SIZE; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
    return Array.from({'length': SIZE / 2}, (u, k) => re[k] ** 2 + im[k] ** 2);
}
// [all power (dB), the noise's share of it (dB)]
function measure(x, t) {
    const p = powerSpectrum(x, onset(x) + Math.round(t * SR));
    let total = 0, noise = 0;
    for (let k = 1; k < p.length; k++) total += p[k];
    for (let band = 0; ; band++) {
        const center = 100 * 2 ** (band / 3); if (center > 16000) break;
        const lo = Math.ceil(center * 2 ** (-1 / 6) * SIZE / SR), hi = Math.floor(center * 2 ** (1 / 6) * SIZE / SR);
        // a band of few bins is a tone's, if there is one - its median isn't the noise
        if (hi - lo + 1 < 12) continue;
        const bins = p.slice(lo, hi + 1).sort((a, b) => a - b);
        noise += bins[Math.floor(bins.length / 2)] / Math.LN2 * bins.length;
    }
    return [10 * Math.log10(total + 1e-30), 10 * Math.log10(Math.min(noise, total) / total + 1e-30)];
}

const hits = [];
const drums = JSON.parse(readFileSync(`${S}/drums/measured.json`));
for (const [name, takes] of Object.entries(drums)) takes.forEach(({vl}, d) => hits.push(['drum', name, d, () => f32(`${S}/drums/mix/${name}.${vl}.f32`), () => measuredHitSamples(name, d, SR)]));
for (const set of ['perc', 'latin']) {
    const m = JSON.parse(readFileSync(`${S}/${set}/measured.json`));
    for (const [name, takes] of Object.entries(m)) takes.forEach(({file}, d) => hits.push([set, name, d, () => f32(`${S}/${set}/mono/${file}.f32`), () => measuredHitSamples(name, d, SR)]));
}
const mallets = JSON.parse(readFileSync(`${S}/mallets/measured.json`));
const seen = new Set();
for (const [name, takes] of Object.entries(mallets)) for (const {file, note, dynamic} of takes) {
    if (seen.has(`${name}${note}${dynamic}`)) continue; seen.add(`${name}${note}${dynamic}`);
    hits.push(['mallet', `${name}`, `${note}/${dynamic}`, () => readMono(`${S}/mallets/${name}/dl/${file}`), () => measuredSamples(name, note, dynamic, SR)]);
}

const worst = {};
for (const [set, name, take, rec, syn] of hits) {
    if (only.length && !only.includes(name)) continue;
    const [r, s] = [rec(), syn()];
    const [r0] = measure(r, 0.02), [s0] = measure(s, 0.02);
    const cells = [];
    let excess = -Infinity;
    for (const t of [0.05, 0.3, 1]) {
        const [rp, rn] = measure(r, t), [sp, sn] = measure(s, t);
        const audible = sp - s0 > -40;   // the synthesized hit is still sounding
        cells.push(`${t}s rec ${(rp - r0).toFixed(0).padStart(3)}/${rn.toFixed(0).padStart(3)} syn ${(sp - s0).toFixed(0).padStart(3)}/${sn.toFixed(0).padStart(3)}`);
        if (audible && t > 0.1) excess = Math.max(excess, (sn + sp - s0) - Math.max(rn + rp - r0, -60));
    }
    worst[name] = Math.max(worst[name] ?? -Infinity, excess);
    console.log(set.padEnd(6), name.padEnd(12), String(take).padEnd(6), cells.join(' | '), ' excess', excess.toFixed(0));
}
console.log('\nworst excess (dB) - the synthesized lasting noise over the recording\'s, relative to each hit\'s start:');
console.log(Object.entries(worst).map(([n, v]) => `${n} ${v.toFixed(0)}`).join(', '));
