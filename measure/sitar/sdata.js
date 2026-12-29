// Write lib/instruments/sitar.js - the sitar's one measured note (raw.mf.json, from analyze.js) as mf, its pp and ff its mf
// with each partial's level shifted by the measured electric guitar's mean difference between the dynamics at its partial
// number (as the banjo's are - see ../dynamics.js), partials more than "floor" dB below the strongest dropped. Its
// knocks are the banjo's (a pick's), at the same level relative to the note's.
// usage: node sdata.js
import {runScript, scriptContext} from '../script.js';
import {banjo} from '../../lib/instruments/banjo.js';
import {dynamicShift} from '../dynamics.js';
import {readFileSync} from 'node:fs';
import {writePlucked} from '../pluckedNotes.js';

const FLOOR = 45;

const DOC = `The sitar's data - measurements of a real sitar's note (a Freesound recording, which is in the public domain - CC0: its
main string, Ma, open - F3 - with some of its sympathetic strings ringing), from which the library synthesizes its
notes, in the measured plucked instruments' form (see the guitar's (lib/instruments/guitar.js)). Only the
measurements are here - not the recording. A sitar's melody is played on its main string, over its jawari (its broad,
curved bridge - the buzz of its many partials), so each of its notes is the one measured note, transposed. The note
is mf; its pp and ff are its mf with each partial's level moved by the measured electric guitar's difference between
the dynamics. Its knocks are the banjo's (a pick's).`;


export function main(args, context) {
    const {root, ...rest} = scriptContext(context);
    const guitar = JSON.parse(readFileSync(`${root}/eguitar/raw.json`, 'utf-8'));
    const [{note, 'B': inharmonicity, partials}] = JSON.parse(readFileSync(`${root}/sitar/raw.mf.json`, 'utf-8'));
    const r1 = (value) => Math.round(value * 10) / 10;
    const top = Math.max(...partials.map((partial) => partial[1]));
    const kept = partials.filter((partial) => partial[1] >= top - FLOOR);
    const [ppShift, ffShift] = ['pp', 'ff'].map((dyn) => dynamicShift(guitar, dyn));
    const ff = kept.map(([number, level, ...fades]) => [number, r1(level + ffShift(number)), ...fades]);
    const pp = kept.map(([number, level]) => [number, r1(level + ppShift(number))]);
    const reference = Math.round(top);
    const knocks = banjo.data.knocks.map(({notes, levels, slopes, fades}) => (
        {notes, 'levels': levels.map((level) => r1(level - banjo.data.reference + reference)), slopes, fades}
    ));
    const notes = [[0, Number(inharmonicity.toPrecision(3)), kept.flat(), ff.flat(), pp.flat()]];
    writePlucked('sitar', DOC, {'low': note, reference, knocks, notes}, rest);
}
runScript(import.meta, main);
