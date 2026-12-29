// The dynamics that a plucked instrument isn't recorded at -> <folder>/raw.json (from raw.mf.json - see pluckedAnalyze.js).
// The banjo's pp and ff, and the harp's pp, are their mf's, each partial's level shifted by the measured electric guitar's
// mean difference between the dynamics at its partial number, and the pluck's noise by its knock's. The harpsichord's are
// its mf (a harpsichord's pluck is the same however hard its key is pressed).
//
// usage: node dynamics.js <folder>

import {readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from './script.js';
import {knockLevel} from './pluckedNote.js';

const FOLDERS = {'banjo': {'shifted': ['pp', 'ff']}, 'harp': {'shifted': ['pp'], 'skip': '101_p.wav'}, 'harpsi': {'shifted': null}};


// A guitar's measured notes' mean difference between a dynamic and mf - a partial's level's, by its number, and the
// knock's level's
export function dynamicShift(guitar, dyn) {
    const top = (row) => Math.max(...row.partials.map(([, level]) => level));
    const sums = new Map();
    let knockSum = 0, knockCount = 0;
    for (const row of guitar.filter((r) => r.dyn === dyn)) {
        const mf = guitar.find((r) => r.dyn === 'mf' && r.note === row.note) ?? null;
        if (mf === null) { continue; }
        // a level is relative to its note's strongest partial, so a dynamic's loudness (its envelope's) isn't counted
        const mfLevels = new Map(mf.partials.map(([n, level]) => [n, level]));
        const [rowTop, mfTop] = [top(row), top(mf)];
        for (const [n, level] of row.partials) {
            if (!mfLevels.has(n)) { continue; }
            const [s, c] = sums.get(n) ?? [0, 0];
            sums.set(n, [s + (level - rowTop) - (mfLevels.get(n) - mfTop), c + 1]);
        }
        if (row.knock && mf.knock) { knockSum += (knockLevel(row.knock.bands) - rowTop) - (knockLevel(mf.knock.bands) - mfTop); knockCount += 1; }
    }
    // a partial's shift is the nearest partial's that's in three notes, at least
    const ns = [...sums.keys()].filter((k) => sums.get(k)[1] >= 3).sort((a, b) => a - b);
    const shift = (n) => {
        const [sum, count] = sums.get(ns.reduce((best, x) => (Math.abs(x - n) < Math.abs(best - n) ? x : best), ns[0]));
        return sum / count;
    };
    return {shift, 'knockShift': knockSum / knockCount};
}


export function main([folder], context) {
    const {root, log} = scriptContext(context);
    const {shifted, skip = null} = FOLDERS[folder];
    const recorded = JSON.parse(readFileSync(`${root}/${folder}/raw.mf.json`, 'utf-8')).filter(({file}) => file !== skip);
    let rows;
    if (shifted === null) {
        rows = ['pp', 'mf', 'ff'].flatMap((dyn) => recorded.map((row) => ({...row, dyn})));
    } else {
        const guitar = JSON.parse(readFileSync(`${root}/eguitar/raw.json`, 'utf-8'));
        rows = [...recorded];
        for (const dyn of shifted) {
            const {shift, knockShift} = dynamicShift(guitar, dyn);
            log(dyn, 'shifts', [1, 2, 3, 4, 6, 8, 12, 16, 24].map((n) => `${n}:${shift(n).toFixed(1)}`).join(' '), 'knock', knockShift.toFixed(1));
            for (const row of recorded.filter((r) => r.dyn === 'mf')) {
                rows.push({...row, dyn,
                    'partials': row.partials.map(([n, level, ...rest]) => [n, Math.round((level + shift(n)) * 10) / 10, ...rest]),
                    'knock': row.knock === null ? null : {...row.knock, 'bands': row.knock.bands.map((v) => (v === null ? null : v + knockShift))}});
            }
        }
    }
    writeFileSync(`${root}/${folder}/raw.json`, JSON.stringify(rows));
    log('rows', rows.length);
}
runScript(import.meta, main);
