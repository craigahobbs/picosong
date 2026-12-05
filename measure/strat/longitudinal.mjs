// The longitudinal-wave test - a prediction tested before any part is built (rule 9: a missing part is added only
// if its signature is in the measurements). A plain string's longitudinal resonances depend only on its length and
// its steel: n cL / (2 L), cL = sqrt(E / rho). So if the loss at a guitar's high partials were the longitudinal
// waves', every plain string, open, would decay faster at the same absolute frequencies (about 3.7 - 4.0 and
// 7.4 - 8.0 kHz on a Strat's scale), and fretted shorter, those frequencies would rise in proportion.
//
// The data: Zollner's per-partial decays (analyses/zollner-partials.json - the E4 of an ES-335 and of a Strat, the B3
// of a non-trem Strat with two saddles, and the B3 and G3 of a Strat open and with a capo). A partial is a dip if its
// T30 is under 0.8 of the median of its three neighbours on each side; a prediction's window is the resonance's
// frequency over the steel's range (E from Grimes's effective modulus, 1.78e11, to a nominal 2.1e11 Pa; rho 7800 -
// 7850 kg/m^3), widened by half a partial's spacing each side. Each window's chance: the share of windows of its
// width, slid along the same curve from 500 Hz, that hold a dip.
//
// usage: node longitudinal.mjs   -> the table, printed

import {readFileSync} from 'node:fs';

const HERE = new URL('.', import.meta.url).pathname;
const C_LOW = Math.sqrt(1.78e11 / 7850), C_HIGH = Math.sqrt(2.1e11 / 7800);
const DIP = 0.8;

const {curves} = JSON.parse(readFileSync(`${HERE}analyses/zollner-partials.json`, 'utf8'));

function dips(points) {
    const logs = points.map(([, t30]) => Math.log(t30));
    return logs.map((value, ix) => {
        const near = logs.filter((x, jx) => jx !== ix && Math.abs(jx - ix) <= 3).sort((a, b) => a - b);
        return value - near[near.length >> 1] < Math.log(DIP);
    });
}

let tests = 0, hits = 0, expected = 0;
const rows = [];
for (const curve of curves) {
    const frequencies = curve.points.map(([kHz]) => kHz * 1000);
    const dip = dips(curve.points);
    const spacing = frequencies[1] - frequencies[0], last = frequencies[frequencies.length - 1];
    const cells = [];
    for (const n of [1, 2]) {
        const shorter = 2 ** (curve.fret / 12);
        const low = n * C_LOW / (2 * curve.scale) * shorter, high = n * C_HIGH / (2 * curve.scale) * shorter;
        if (low - spacing / 2 > last) { continue; }
        const [from, to] = [low - spacing / 2, Math.min(high + spacing / 2, last + spacing / 2)];
        const inside = frequencies.map((f, ix) => ix).filter((ix) => frequencies[ix] >= from && frequencies[ix] <= to);
        const found = inside.filter((ix) => dip[ix]);
        let windows = 0, withDip = 0;
        for (let start = 500; start + (to - from) <= last; start += 25) {
            windows += 1;
            withDip += frequencies.some((f, ix) => f >= start && f <= start + (to - from) && dip[ix]) ? 1 : 0;
        }
        const chance = windows ? withDip / windows : 0;
        tests += 1; hits += found.length ? 1 : 0; expected += chance;
        cells.push(`${low.toFixed(0)} - ${high.toFixed(0)} Hz: ${found.length ? `dip at ${found.map((ix) => frequencies[ix].toFixed(0)).join(', ')}` : 'no dip'} (chance ${(chance * 100).toFixed(0)}%)`);
    }
    rows.push(`| ${curve.label} - ${curve.guitar}, ${curve.string}${curve.fret ? `, fret ${curve.fret}` : ', open'} | ${cells.join(' | ')}${cells.length < 2 ? ' | (beyond 8 kHz)' : ''} |`);
}
console.log('| curve | the first resonance | the second |');
console.log('|---|---|---|');
for (const row of rows) { console.log(row); }
console.log(`\nwindows with a dip: ${hits} of ${tests}; by chance, ${expected.toFixed(1)}`);
