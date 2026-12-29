// The dynamics that a plucked instrument isn't recorded at -> <folder>/raw.json (from raw.mf.json - see pluckedAnalyze.js).
// The banjo's pp and ff, and the harp's pp, are their mf's, each partial's level shifted by the measured electric guitar's
// mean difference between the dynamics at its partial number. The harpsichord's are its mf (a harpsichord's pluck is the same
// however hard its key is pressed).
//
// usage: node dynamics.js <folder>

import {readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from './script.js';

const FOLDERS = {'banjo': {'shifted': ['pp', 'ff']}, 'harp': {'shifted': ['pp'], 'skip': '101_p.wav'}, 'harpsi': {'shifted': null}};


// The dynamics that a folder isn't recorded at - its notes' are made from its mf's
export const madeDynamics = (folder) => (folder in FOLDERS ? FOLDERS[folder].shifted ?? ['pp', 'ff'] : []);

// A note's strongest partial's level
export const top = (row) => Math.max(...row.partials.map(([, level]) => level));

// A guitar's measured notes' mean difference between a dynamic and mf - a partial's level's, by its number
export function dynamicShift(guitar, dyn) {
    const sums = new Map();
    for (const row of guitar.filter((guitarRow) => guitarRow.dyn === dyn)) {
        const mf = guitar.find((other) => other.dyn === 'mf' && other.note === row.note) ?? null;
        if (mf === null) { continue; }
        // a level is relative to its note's strongest partial, so a dynamic's loudness (its envelope's) isn't counted
        const mfLevels = new Map(mf.partials.map(([number, level]) => [number, level]));
        const [rowTop, mfTop] = [top(row), top(mf)];
        for (const [number, level] of row.partials) {
            if (!mfLevels.has(number)) { continue; }
            const [sum, count] = sums.get(number) ?? [0, 0];
            sums.set(number, [sum + (level - rowTop) - (mfLevels.get(number) - mfTop), count + 1]);
        }
    }
    // a partial's shift is the nearest partial's that's in three notes, at least
    const ns = [...sums.keys()].filter((number) => sums.get(number)[1] >= 3).sort((number1, number2) => number1 - number2);
    return (number) => {
        const nearest = ns.reduce((best, other) => (Math.abs(other - number) < Math.abs(best - number) ? other : best), ns[0]);
        const [sum, count] = sums.get(nearest);
        return sum / count;
    };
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
            const shift = dynamicShift(guitar, dyn);
            log(dyn, 'shifts', [1, 2, 3, 4, 6, 8, 12, 16, 24].map((number) => `${number}:${shift(number).toFixed(1)}`).join(' '));
            for (const row of recorded.filter((recordedRow) => recordedRow.dyn === 'mf')) {
                const partials = row.partials.map(
                    ([number, level, ...rest]) => [number, Math.round((level + shift(number)) * 10) / 10, ...rest]
                );
                rows.push({...row, dyn, partials});
            }
        }
    }
    writeFileSync(`${root}/${folder}/raw.json`, JSON.stringify(rows));
    log('rows', rows.length);
}
runScript(import.meta, main);
