// The measuring pipeline, checked against a known answer - each modeled note (its data's synthesized samples, which are
// what the model knows to be true) written as a 16-bit recording and measured as the mallets' recordings are
// (../mallets/analyze.mjs: its hit's tones and noise bands, its fundamental, its tones as ratios; then
// ../mallets/mlib.mjs's write: the celesta's tap limit, the 60 dB tone and 40 dB band cuts), and what the pipeline
// measures compared with the data. The pipeline's steps are repeated here as they are there (they aren't exported) - a
// change to them should be made in both.
//
// usage: node validate.mjs <glockenspiel|celesta> [details]
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {SPECS} from '../mallets/analyze.mjs';
import {analyzeHit} from '../drums/analyze.mjs';
import {highPass} from '../banjo/prep.mjs';
import {readMono} from '../perc/survey.mjs';
import {struckInstrument} from '../../lib/instruments/hits.js';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const SR = 44100;
const midi = (f) => 69 + 12 * Math.log2(f / 440);
const median = (xs) => { const s = xs.toSorted((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };


// A recording - 16-bit, mono, its peak at -1 dBFS (its scale returned)
function writeWav(path, samples) {
    let peak = 0;
    for (const v of samples) { peak = Math.max(peak, Math.abs(v)); }
    const scale = 10 ** (-1 / 20) / peak;
    const data = Buffer.alloc(44 + 2 * samples.length);
    data.write('RIFF', 0, 'latin1'); data.writeUInt32LE(36 + 2 * samples.length, 4); data.write('WAVEfmt ', 8, 'latin1');
    data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22); data.writeUInt32LE(SR, 24);
    data.writeUInt32LE(2 * SR, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36, 'latin1');
    data.writeUInt32LE(2 * samples.length, 40);
    samples.forEach((v, i) => { data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * scale * 32767))), 44 + 2 * i); });
    writeFileSync(path, data);
    return scale;
}


// ../mallets/analyze.mjs's measure of a take - its tones (as ratios to its fundamental) and its bands
function measureTake(name, samples, expect) {
    const spec = SPECS[name];
    let {tones, bands} = analyzeHit(samples, {'maxTones': 16, 'prominence': spec.prominence ?? 10, 'subtract': true, 'maxFrequency': 18000});
    let near = tones.filter(([f]) => Math.abs(midi(f) - expect) < (spec.window ?? 1));
    let retried = false;
    if (near.length === 0) {
        ({tones, bands} = analyzeHit(samples, {'maxTones': 16, 'prominence': 6, 'subtract': true, 'maxFrequency': 18000}));
        near = tones.filter(([f]) => Math.abs(midi(f) - expect) < (spec.window ?? 1));
        retried = true;
    }
    if (near.length === 0) { return null; }
    const fundamental = near.reduce((best, t) => (t[1] > best[1] ? t : best))[0] / 2 ** spec.octave;
    const note = Math.round(midi(fundamental));
    const reference = spec.tune ? fundamental : 440 * 2 ** ((note - 69) / 12) * fundamental / (440 * 2 ** ((midi(fundamental) - 69) / 12));
    const all = tones.filter(([f]) => f >= 40).map(([f, ...rest]) => [f / reference, ...rest]).sort((x, y) => x[0] - y[0]);
    const kept = all.filter(([ratio]) => (spec.keep ?? (() => true))(ratio));
    return {note, 'cents': 100 * (midi(fundamental) - note), 'tones': kept, 'dropped': all.filter((t) => !kept.includes(t)), bands, retried};
}


// ../mallets/mlib.mjs's write - the tap limit (the celesta's), and the cuts
const TAP_MAX = {'celesta': -30};
const isClick = ([ratio, , fadeFirst]) => ratio > 4.5 && fadeFirst < -500;
function writeTake(name, tones, bands) {
    let [t, b] = [tones, bands];
    let lowered = 0;
    if (name in TAP_MAX) {
        const lastingTop = Math.max(...t.filter((x) => !isClick(x)).map((x) => x[1]));
        const tapTop = Math.max(...t.filter(isClick).map((x) => x[1]), ...b.map((x) => x[0]));
        lowered = Math.max(0, tapTop - lastingTop - TAP_MAX[name]);
        t = t.map((x) => (isClick(x) ? [x[0], x[1] - lowered, ...x.slice(2)] : x));
        b = b.map(([level, ...rest]) => [level - lowered, ...rest]);
    }
    const top = Math.max(...t.map((x) => x[1]), ...b.map((x) => x[0]));
    return {'tones': t.filter((x) => x[1] >= top - 60), 'bands': b.map((x, band) => ({band, 'level': x[0], 'fade': x[2]})).filter((x) => x.level >= top - 40), lowered};
}


// The data's own tones and bands, in the same terms - a tone's level is its sinusoid's amplitude (dB), a band's its
// noise's mean square (dB), as the pipeline measures them
function truth(hit) {
    const [, , toneData, bandData] = hit;
    const tones = [];
    for (let i = 0; i < toneData.length; i += 5) { tones.push(toneData.slice(i, i + 5)); }
    const bands = [];
    for (let i = 0; i < bandData.length; i += 6) { bands.push({'band': bandData[i], 'level': bandData[i + 1], 'fade': bandData[i + 3]}); }
    return {tones, bands};
}


const [which, detail] = process.argv.slice(2);
const {name, model} = {'glockenspiel': {'name': 'glockenspiel', 'model': 'glockenspielModel'}, 'celesta': {'name': 'celesta', 'model': 'celestaModel'}}[which];
const module = await import(`../../lib/instruments/${model}.js`);
const data = module[model].data;
const {seed} = module[model].settings;
const directory = mkdtempSync(join(tmpdir(), 'validate-'));
const results = [];
for (const hit of data) {
    const [note, dynamic] = hit;
    const samples = struckInstrument({seed}, [hit]).samples(note, dynamic, SR, {'seconds': 6});
    // the recording - a second of silence before the hit, as a take has, and then the hit
    const take = new Float32Array(SR + samples.length);
    take.set(samples, SR);
    const path = join(directory, `${note}-${dynamic}.wav`);
    const scale = writeWav(path, take);
    const measured = measureTake(name, highPass(readMono(path), 40), note);
    const known = truth(hit);
    const offset = 20 * Math.log10(scale);
    if (!measured) { results.push({note, dynamic, 'missed': true}); continue; }
    const written = writeTake(name, measured.tones, measured.bands);
    // each true tone within 40 dB of the loudest - found (within 0.5% of its ratio), its level and its fades
    const top = Math.max(...known.tones.map((t) => t[1]));
    const tones = known.tones.filter((t) => t[1] >= top - 40).map(([ratio, level, fade1, knee, fade2]) => {
        const match = (list) => list.find((m) => Math.abs(m[0] / ratio - 1) < 0.005);
        const m = match(measured.tones) ?? null;
        const w = match(written.tones) ?? null;
        const d = match(measured.dropped) ?? null;
        return {ratio, level, fade1, knee, fade2, 'measured': m && {'ratio': m[0], 'level': m[1] - offset, 'fade1': m[2], 'knee': m[3], 'fade2': m[4]},
            'written': w && {'level': w[1] - offset}, 'dropped': Boolean(d)};
    });
    const spurious = measured.tones.filter((m) => !known.tones.some((t) => Math.abs(m[0] / t[0] - 1) < 0.005));
    const bands = known.bands.map((b) => ({...b, 'measured': measured.bands[b.band] && {'level': measured.bands[b.band][0] - offset, 'fade': measured.bands[b.band][2]}}));
    results.push({note, dynamic, 'cents': measured.cents, 'retried': measured.retried, tones, spurious: spurious.map((s) => [s[0], s[1] - offset, s[2]]), bands, 'lowered': written.lowered});
}

// The summary - how well the pipeline gives back the data
const tonesAll = results.filter((r) => !r.missed).flatMap((r) => r.tones.map((t) => ({...t, 'note': r.note, 'dynamic': r.dynamic})));
const found = tonesAll.filter((t) => t.measured);
const fadeRatio = (t, key) => t.measured[key] / t[key];
const pct = (x) => `${(100 * x).toFixed(0)}%`;
const levelError = found.map((t) => t.measured.level - t.level);
console.log(`${which}: ${results.length} takes, ${results.filter((r) => r.missed).length} without a fundamental, ${results.filter((r) => r.retried).length} measured again with less prominent tones`);
console.log(`  fundamental's pitch - its largest error ${Math.max(...results.filter((r) => !r.missed).map((r) => Math.abs(r.cents))).toFixed(2)} cents`);
console.log(`  tones within 40 dB of the loudest: ${tonesAll.length}; found ${found.length} (${pct(found.length / tonesAll.length)}); ` +
    `dropped by the keep filter ${tonesAll.filter((t) => t.dropped).length}; written (after the cuts) ${tonesAll.filter((t) => t.written).length}`);
for (const [low, high] of [[0, 10], [10, 20], [20, 30], [30, 40]]) {
    const inRange = tonesAll.filter((t) => t.level <= top(t) - low && t.level > top(t) - high);
    if (inRange.length) { console.log(`    ${low}-${high} dB below the loudest: ${inRange.filter((t) => t.measured).length} of ${inRange.length} found`); }
}
function top(t) { return Math.max(...results.find((r) => r.note === t.note && r.dynamic === t.dynamic).tones.map((x) => x.level)); }
console.log(`  a found tone's level error (dB): median ${median(levelError).toFixed(2)}, median absolute ${median(levelError.map(Math.abs)).toFixed(2)}, ` +
    `largest ${Math.max(...levelError.map(Math.abs)).toFixed(1)}`);
const slow = found.filter((t) => t.fade1 > -200);
const fast = found.filter((t) => t.fade1 <= -200);
for (const [label, list] of [['fading slower than 200 dB/s', slow], ['faster', fast]]) {
    if (!list.length) { continue; }
    console.log(`  ${label} (${list.length}): first fade measured over true - median ${median(list.map((t) => fadeRatio(t, 'fade1'))).toFixed(3)}, ` +
        `10th to 90th percentile ${[0.1, 0.9].map((q) => { const s = list.map((t) => fadeRatio(t, 'fade1')).toSorted((a, b) => a - b); return s[Math.floor(q * (s.length - 1))].toFixed(2); }).join(' to ')}`);
}
const single = found.filter((t) => t.fade1 === t.fade2);
console.log(`  of ${single.length} tones that fade at one rate: measured with a knee (its second fade differing by more than 20%) ${single.filter((t) => Math.abs(t.measured.fade2 / t.measured.fade1 - 1) > 0.2 && t.measured.knee > 0.01).length}`);
// The three faults that were found - each one's count in this run
const fastTrue = tonesAll.filter((t) => t.fade1 < -2000);
console.log(`  fault 1 - tones fading faster than 2000 dB/s: found ${fastTrue.filter((t) => t.measured).length} of ${fastTrue.length}`);
const falseKnees = single.filter((t) => Math.abs(t.measured.fade2 / t.measured.fade1 - 1) > 0.2 && t.measured.knee > 0.01);
const kneeDepth = falseKnees.map((t) => top(t) - (t.measured.level + t.measured.fade1 * t.measured.knee));
if (falseKnees.length) {
    console.log(`  fault 2 - a false knee's depth below the loudest tone's start (dB): median ${median(kneeDepth).toFixed(0)}, ` +
        `10th to 90th percentile ${[0.1, 0.9].map((q) => kneeDepth.toSorted((x, y) => x - y)[Math.floor(q * (kneeDepth.length - 1))].toFixed(0)).join(' to ')}; ` +
        `second fade over first - median ${median(falseKnees.map((t) => t.measured.fade2 / t.measured.fade1)).toFixed(2)}`);
}
const fundamentals = found.filter((t) => Math.abs(t.ratio - 1) < 0.02);
const rising = fundamentals.filter((t) => t.measured.fade1 > 0);
console.log(`  fault 3 - fundamentals measured rising at first: ${rising.length} of ${fundamentals.length}` +
    (rising.length ? ` (first fade ${rising.map((t) => t.measured.fade1.toFixed(0)).slice(0, 8).join(' ')} dB/s, for ${rising.map((t) => (1000 * t.measured.knee).toFixed(0)).slice(0, 8).join(' ')} ms; ` +
    `below the loudest by ${rising.map((t) => (top(t) - t.level).toFixed(0)).slice(0, 8).join(' ')} dB)` : ''));
const spurious = results.flatMap((r) => r.spurious ?? []);
console.log(`  spurious tones (not in the data): ${spurious.length}` + (spurious.length ? `, ratios ${[...new Set(spurious.map((s) => s[0].toFixed(2)))].slice(0, 12).join(' ')}` : ''));
const bandsAll = results.filter((r) => !r.missed).flatMap((r) => r.bands.filter((b) => b.measured && b.level > Math.max(...r.bands.map((x) => x.level)) - 30));
const bandError = bandsAll.map((b) => b.measured.level - b.level);
console.log(`  noise bands within 30 dB of the loudest: ${bandsAll.length}; level error median ${median(bandError).toFixed(1)} dB, median absolute ${median(bandError.map(Math.abs)).toFixed(1)}; ` +
    `fade measured over true median ${median(bandsAll.map((b) => b.measured.fade / b.fade)).toFixed(2)}`);
const lowered = results.filter((r) => r.lowered > 0);
if (lowered.length) { console.log(`  the tap limit lowered ${lowered.length} takes' fast upper tones and noise, by a median ${median(lowered.map((r) => r.lowered)).toFixed(1)} dB`); }
rmSync(directory, {'recursive': true});
if (detail) {
    for (const r of results.filter((x) => !x.missed && x.dynamic === 1)) {
        console.log(r.note, r.tones.map((t) => `${t.ratio.toFixed(3)}:${t.level.toFixed(0)}/${t.fade1.toFixed(0)}${t.measured ? `->${t.measured.level.toFixed(0)}/${t.measured.fade1.toFixed(0)}` : t.dropped ? '->dropped' : '->missed'}`).join(' '));
    }
}
