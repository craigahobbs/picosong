// The harp's pp - its mf's, each partial's level shifted by the measured electric guitar's mean difference between the
// dynamics at its partial number (and its pluck's noise by its knock's) - with its mf and ff -> raw.json
import {readFileSync, writeFileSync} from 'node:fs';
const guitar = JSON.parse(readFileSync('../eguitar/raw.json', 'utf-8'));
const all = JSON.parse(readFileSync('raw.mf.json', 'utf-8')).filter((row) => row.file !== '101_p.wav');
const banjo = all.filter((row) => row.dyn === 'mf');
const mid = (knock) => {
    const values = [8, 9, 10, 11, 12].map((k) => knock.bands[k]).filter((x) => x !== null);
    return values.reduce((a, b) => a + b) / values.length;
};
const rows = [...all];
for (const dyn of ['pp']) {
    const sums = new Map(); let knockSum = 0, knockCount = 0;
    for (const row of guitar.filter((r) => r.dyn === dyn)) {
        const mf = guitar.find((r) => r.dyn === 'mf' && r.note === row.note);
        if (!mf) { continue; }
        const mfLevels = new Map(mf.partials.map(([n, level]) => [n, level]));
        // level relative to the note's strongest partial, so a dynamic's loudness (its envelope's) isn't counted
        const top = Math.max(...row.partials.map((p) => p[1])), mfTop = Math.max(...mf.partials.map((p) => p[1]));
        for (const [n, level] of row.partials) {
            if (!mfLevels.has(n)) { continue; }
            const [s, c] = sums.get(n) ?? [0, 0];
            sums.set(n, [s + (level - top) - (mfLevels.get(n) - mfTop), c + 1]);
        }
        if (row.knock && mf.knock) { knockSum += (mid(row.knock) - Math.max(...row.partials.map((p) => p[1]))) - (mid(mf.knock) - mfTop); knockCount += 1; }
    }
    const shift = (n) => {
        const ns = [...sums.keys()].filter((k) => sums.get(k)[1] >= 3).sort((a, b) => a - b);
        const k = ns.reduce((best, x) => (Math.abs(x - n) < Math.abs(best - n) ? x : best), ns[0]);
        return sums.get(k)[0] / sums.get(k)[1];
    };
    const knockShift = knockSum / knockCount;
    console.log(dyn, 'shifts', [1, 2, 3, 4, 6, 8, 12, 16, 24].map((n) => `${n}:${shift(n).toFixed(1)}`).join(' '), 'knock', knockShift.toFixed(1));
    for (const row of banjo) {
        rows.push({...row, dyn,
            'partials': row.partials.map(([n, level, ...rest]) => [n, Math.round((level + shift(n)) * 10) / 10, ...rest]),
            'knock': row.knock === null ? null : {...row.knock, 'bands': row.knock.bands.map((v) => (v === null ? null : v + knockShift))}});
    }
}
writeFileSync('raw.json', JSON.stringify(rows));
console.log('rows', rows.length);
