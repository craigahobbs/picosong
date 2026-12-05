// A research tool, for diagnosis only - the score is score.mjs's (see measure/README.md): what it reports is neither a
// pass nor a fail. Its round-4 additions - the scores at the microphones' places - have
// not been run for a score.
//
// Score a modeled instrument (glockenspiel.json or celesta.json - see bdata.mjs) against the measured one's takes
// (../mallets/measured.json - its recordings, measured). A scoring tool only: nothing it finds is fed back into a constant
// (see constants.mjs).
//
// For each take: its tones against the model's bending modes (and the bar's other modes - sideways, torsional, and
// longitudinal - which the model's sound leaves out), their levels (each relative to its hit's fundamental), their fades,
// and the strike's noise (its bands' energy relative to the tones', and where it is). The score sums them up: each
// quantity's median over the takes.
//
// usage: node compare.mjs <glockenspiel|celesta> [tones|fades] [model.json] - "tones" lists every take's tones, "fades"
// each bending mode's fade against its measured tone's (the strongest within 13% of it); otherwise, the takes' summary
// and the score
import {readFileSync} from 'node:fs';

const args = process.argv.slice(2);
const instrument = args.find((arg) => arg === 'glockenspiel' || arg === 'celesta') ?? 'glockenspiel';
const listTones = args.includes('tones');
const listFades = args.includes('fades');
const modelPath = args.find((arg) => arg.endsWith('.json')) ?? new URL(`${instrument}.json`, import.meta.url);
const model = JSON.parse(readFileSync(modelPath, 'utf-8'));
const measured = JSON.parse(readFileSync(new URL('../mallets/measured.json', import.meta.url), 'utf-8'))[instrument];
const pct = (a, b) => `${(100 * (a / b - 1)).toFixed(1).padStart(5)}%`;
const pad = (x, n) => String(x).padStart(n);
const DYN = ['pp', 'mf', 'ff'];
const median = (xs) => (xs.length ? xs.toSorted((a, b) => a - b)[Math.floor(xs.length / 2)] : NaN);

// A tone's energy over its life (its level's square, over its fades) - for the noise against the tones
const toneEnergy = (level, fade1, knee, fade2) => {
    const a = 10 ** (level / 20);
    const rate = (fade) => -fade * Math.LN10 / 20;
    const [r1, r2] = [rate(fade1), rate(fade2)];
    const first = a * a / 2 * (1 - Math.exp(-2 * r1 * knee)) / (2 * r1);
    return first + a * a / 2 * Math.exp(-2 * r1 * knee) / (2 * r2);
};
const bandEnergy = (level, rise, fade1, knee, fade2) => toneEnergy(level, fade1, knee, fade2) * 2 + 10 ** (level / 10) * rise / 2;
const bandCenter = (band) => 25 * 2 ** (band / 3);
// a model tone - [ratio, level, fade, knee, fade2, kind, mics, micFades] (an earlier round's, [ratio, level, fade] - a
// bar's; before round 4, without its levels at the microphones)
const modelTone = ([ratio, level, fade, knee = 0, fade2 = fade, kind = 'b', mics = null, micFades = null]) => ({ratio, level, fade, knee, fade2, kind, mics, micFades});
// the places a tone's level is scored at - its radiated power, and each microphone (see instrument.mjs's MICROPHONES):
// a tone as it's heard there (its level, and its fade - which differs from the power's only for a resonator's coupled
// tone)
const PLACES = ['power', 'close', 'far'];
const atPlace = (t, place) => (place === 'power' || !t.mics ? t : {...t, 'level': t.mics[PLACES.indexOf(place) - 1], 'fade': t.micFades[PLACES.indexOf(place) - 1], 'knee': 0, 'fade2': t.micFades[PLACES.indexOf(place) - 1]});

const families = (m) => [['bend', m.bending], ['lat', m.lateral], ['tors', m.torsional], ['long', m.longitudinal]];
const summary = [];
const score = {'frequency': [[], [], [], [], []], 'level': [[], [], [], [], []], 'fade': [[], [], [], [], []], 'fundamental': [], 'bright': [], 'noise': [], 'noiseCentroid': [], 'noiseFade': [],
    'places': Object.fromEntries(PLACES.map((place) => [place, {'level': [[], [], [], [], []], 'fundamental': [], 'bright': []}]))};
const slope = (s) => Math.min(Math.max(s, -30000), -0.5);
for (const raw of measured.toSorted((a, b) => a.dynamic - b.dynamic || a.note - b.note)) {
    // the take as the measured instrument has it (../mallets/mlib.mjs): its tones within 60 dB of its loudest, and its
    // noise bands within 40 dB, their fades no slower than 0.5 dB per second
    const top = Math.max(...raw.tones.map((t) => t[1]), ...raw.bands.map((b) => b[0]));
    const take = {
        ...raw,
        'tones': raw.tones.filter((t) => t[1] >= top - 60).map(([ratio, l, f1, k, f2]) => [ratio, l, slope(f1), Math.max(k, 0), slope(f2)]),
        'bands': raw.bands.map(([l, rise, f1, k, f2], band) => [band, l, rise, slope(f1), Math.max(k, 0), slope(f2)]).filter((b) => b[1] >= top - 40)
    };
    const m = model.find((x) => x.note === take.note);
    const hit = m.hits[take.dynamic];
    const tones = hit.tones.map(modelTone);
    const bar = tones.filter((t) => t.kind === 'b' || t.kind === 'r');
    const near1 = take.tones.filter(([ratio]) => Math.abs(ratio - 1) < 0.03);
    const fundamental = near1.reduce((best, t) => (toneEnergy(t[1], t[2], t[3], t[4]) > toneEnergy(best[1], best[2], best[3], best[4]) ? t : best));
    const modelFundamental = bar.reduce((best, t) => (Math.abs(t.ratio - 1) < 0.03 && (!best || t.level > best.level) ? t : best), null);
    const strong = take.tones.filter((t) => t[1] >= Math.max(...take.tones.map((u) => u[1])) - 40);
    if (listTones) {
        console.log(`\n${take.file} - note ${take.note} ${DYN[take.dynamic]}, ${take.cents} cents; its bar ${(m.length * 100).toFixed(1)} cm`);
        console.log('   measured: ratio    level(re f1)  fade1   knee   fade2   | nearest: bending, sideways, torsional, longitudinal');
        for (const [ratio, level, fade1, knee, fade2] of strong.toSorted((a, b) => a[0] - b[0])) {
            const match = families(m).map(([name, ratios]) => {
                const best = ratios.reduce((b, x) => (Math.abs(Math.log(x / ratio)) < Math.abs(Math.log(b / ratio)) ? x : b), Infinity);
                return `${name} ${best === Infinity ? '-' : `${best.toFixed(3)} (${pct(ratio, best)})`}`;
            }).join('  ');
            console.log(`   ${pad(ratio.toFixed(3), 15)} ${pad((level - fundamental[1]).toFixed(1), 8)} ${pad(fade1.toFixed(0), 10)} ${pad(knee.toFixed(2), 6)} ${pad(fade2.toFixed(0), 7)}   | ${match}`);
        }
        console.log('   model:    ratio    level(re f1)  fade1   knee   fade2   kind');
        for (const t of tones.filter((u) => u.level >= Math.max(...tones.map((v) => v.level)) - 40)) {
            console.log(`   ${pad(t.ratio.toFixed(3), 15)} ${pad((t.level - modelFundamental.level).toFixed(1), 8)} ${pad(t.fade.toFixed(0), 10)} ${pad(t.knee.toFixed(2), 6)} ${pad(t.fade2.toFixed(0), 7)}   ${t.kind}`);
        }
    }

    // the bending modes, 1 to 5 - each against its measured tone (the strongest within 13% of it): its frequency, its
    // level relative to the fundamental's, and its fade (a two-stage fade's first)
    const cells = [];
    bar.slice(0, 5).forEach((t, n) => {
        const near = take.tones.filter(([r]) => Math.abs(Math.log(r / t.ratio)) < Math.log(1.13));
        if (near.length === 0) { cells.push(`${n + 1}: ${'-'.padStart(6)} / ${t.fade.toFixed(0).padStart(5)}`); return; }
        const best = near.reduce((b, u) => (u[1] > b[1] ? u : b));
        score.frequency[n].push(Math.abs(Math.log(t.ratio / best[0])));
        if (n > 0) { score.level[n].push((t.level - modelFundamental.level) - (best[1] - fundamental[1])); }
        score.fade[n].push(Math.log10(t.fade / best[2]));
        cells.push(`${n + 1}: ${best[2].toFixed(0).padStart(6)} / ${t.fade.toFixed(0).padStart(5)}`);
    });
    if (listFades) { console.log(`${pad(take.note, 3)} ${DYN[take.dynamic]}  ${cells.join('   ')}`); }

    // the same at each place - the levels re f1, the fundamental's fade, and the tones' centroid
    if (bar[0]?.mics) {
        for (const place of PLACES) {
            const heard = tones.map((t) => atPlace(t, place));
            const heardBar = heard.filter((t) => t.kind === 'b' || t.kind === 'r');
            const f1 = heardBar.reduce((best, t) => (Math.abs(t.ratio - 1) < 0.03 && (!best || t.level > best.level) ? t : best), null);
            heardBar.slice(1, 5).forEach((t, i) => {
                const near = take.tones.filter(([r]) => Math.abs(Math.log(r / t.ratio)) < Math.log(1.13));
                if (near.length) { score.places[place].level[i + 1].push((t.level - f1.level) - (near.reduce((b, u) => (u[1] > b[1] ? u : b))[1] - fundamental[1])); }
            });
            score.places[place].fundamental.push(Math.log10(f1.fade / fundamental[2]));
            const brightAt = heard.reduce((sum, t) => sum + t.ratio * toneEnergy(t.level, t.fade, t.knee, t.fade2), 0) / heard.reduce((sum, t) => sum + toneEnergy(t.level, t.fade, t.knee, t.fade2), 0);
            const mBrightAt = take.tones.reduce((sum, t) => sum + t[0] * toneEnergy(t[1], t[2], t[3], t[4]), 0) / take.tones.reduce((sum, t) => sum + toneEnergy(t[1], t[2], t[3], t[4]), 0);
            score.places[place].bright.push(Math.log10(brightAt / mBrightAt));
        }
    }

    // The noise - its energy against the tones', its loudest band, and how long it lasts (its loudest band's first fade)
    const mTones = take.tones.reduce((sum, t) => sum + toneEnergy(t[1], t[2], t[3], t[4]), 0);
    const mBands = take.bands.map(([band, level, rise, fade1, knee, fade2]) => [band, bandEnergy(level, rise, fade1, knee, fade2), fade1]);
    const mNoise = mBands.reduce((sum, b) => sum + b[1], 0);
    // (a take whose noise is all more than 40 dB below its loudest tone has none, as the measured instrument has it)
    const mTop = mBands.reduce((best, b) => (b[1] > best[1] ? b : best), [0, 0, NaN]);
    const oTones = tones.reduce((sum, t) => sum + toneEnergy(t.level, t.fade, t.knee, t.fade2), 0);
    const oBands = hit.noise.map(([band, level, fade]) => [band, bandEnergy(level, 0, fade, 0, fade), fade]);
    const oNoise = oBands.reduce((sum, b) => sum + b[1], 0);
    const oTop = oBands.reduce((best, b) => (b[1] > best[1] ? b : best));
    const centroid = (bands) => 2 ** (bands.reduce((s, [band, e]) => s + e * Math.log2(bandCenter(band)), 0) / bands.reduce((s, [, e]) => s + e, 0));
    // the tones' brightness - their spectral centroid, weighted by their energy
    const brightness = (list) => list.reduce((s, [f, e]) => s + f * e, 0) / list.reduce((s, [, e]) => s + e, 0);
    const mBright = brightness(take.tones.map((t) => [t[0], toneEnergy(t[1], t[2], t[3], t[4])]));
    const oBright = brightness(tones.map((t) => [t.ratio, toneEnergy(t.level, t.fade, t.knee, t.fade2)]));
    score.fundamental.push(Math.log10(modelFundamental.fade / fundamental[2]));
    score.bright.push(Math.log10(oBright / mBright));
    if (mBands.length) {
        score.noise.push(10 * Math.log10(oNoise / oTones) - 10 * Math.log10(mNoise / mTones));
        score.noiseCentroid.push(Math.log2(centroid(oBands) / centroid(mBands)));
        score.noiseFade.push(Math.log10(oTop[2] / mTop[2]));
    }
    summary.push({
        'take': `${pad(take.note, 3)} ${DYN[take.dynamic]}`,
        'f1': `meas ${fundamental[2].toFixed(1)}/${fundamental[4].toFixed(1)} @${fundamental[3].toFixed(2)}s  model ${modelFundamental.fade.toFixed(1)}/${modelFundamental.fade2.toFixed(1)} @${modelFundamental.knee.toFixed(2)}s`,
        'bright': `meas ${mBright.toFixed(2)}  model ${oBright.toFixed(2)}`,
        'noise': (mBands.length ? `meas ${(10 * Math.log10(mNoise / mTones)).toFixed(1)} dB, top ${(bandCenter(mTop[0]) / 1000).toFixed(1)}k, centroid ${(centroid(mBands) / 1000).toFixed(1)}k, fade ${mTop[2].toFixed(0)}` : 'meas none within 40 dB') +
            `  | model ${(10 * Math.log10(oNoise / oTones)).toFixed(1)} dB, top ${(bandCenter(oTop[0]) / 1000).toFixed(1)}k, centroid ${(centroid(oBands) / 1000).toFixed(1)}k, fade ${oTop[2].toFixed(0)}`
    });
}

const ratioCell = (xs) => (xs.length ? `${(10 ** median(xs)).toFixed(2)} (${xs.length})` : '-');
if (listFades) {
    console.log('model / measured fade, median over the takes, by mode:', score.fade.map((xs, n) => `${n + 1}: ${ratioCell(xs)}`).join('  '));
} else if (!listTones) {
    console.log('take    | fundamental fade (dB/s: first/second @knee)                    | tones\' centroid (x f1) | noise energy re tones, loudest band, centroid, fade');
    for (const s of summary) { console.log(`${s.take}  | ${s.f1.padEnd(62)} | ${s.bright.padEnd(22)} | ${s.noise}`); }
    console.log(`\nscore - ${instrument}, ${summary.length} takes (each the median over the takes; ratios are the model's over the measured):`);
    console.log(`  bending modes 2-5, matched: ${score.fade.slice(1).map((xs) => xs.length).join(', ')} takes`);
    console.log(`  frequency error (|%|):      ${score.frequency.map((xs, n) => `${n + 1}: ${xs.length ? (100 * (Math.exp(median(xs)) - 1)).toFixed(1) : '-'}`).join('  ')}`);
    console.log(`  level re f1, model - meas:  ${score.level.slice(1).map((xs, n) => `${n + 2}: ${xs.length ? `${median(xs).toFixed(1)} dB` : '-'}`).join('  ')}` +
        `   |median| ${median(score.level.flat().map(Math.abs)).toFixed(1)} dB`);
    console.log(`  fade ratio:                 ${score.fade.map((xs, n) => `${n + 1}: ${ratioCell(xs)}`).join('  ')}`);
    console.log(`  fundamental's first fade:   ${ratioCell(score.fundamental)}`);
    console.log(`  tones' centroid ratio:      ${ratioCell(score.bright)}`);
    console.log(`  noise re tones, model - meas: ${median(score.noise).toFixed(1)} dB (${score.noise.length} takes with noise)   its centroid: ${(2 ** median(score.noiseCentroid)).toFixed(2)}x   its loudest band's fade: ${ratioCell(score.noiseFade)}`);
    if (score.places.close.fundamental.length) {
        console.log('  by place - level re f1 (model - meas), modes 2-5 and |median|; the fundamental\'s fade ratio; the tones\' centroid ratio:');
        for (const place of PLACES) {
            const p = score.places[place];
            console.log(`    ${place.padEnd(6)} ${p.level.slice(1).map((xs, n) => `${n + 2}: ${xs.length ? `${median(xs).toFixed(1)} dB` : '-'}`).join('  ')}   |median| ${median(p.level.flat().map(Math.abs)).toFixed(1)} dB` +
                `   f1 fade ${ratioCell(p.fundamental)}   centroid ${ratioCell(p.bright)}`);
        }
    }
}
