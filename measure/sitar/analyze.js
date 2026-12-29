// Analyze the sitar's note - a Freesound recording (CC0) of a sitar's main string, Ma, open (F3), with some of its
// sympathetic strings ringing - as the banjo's notes are (see ../pluckedNote.js): its pitch, inharmonicity, partials'
// levels and fades -> raw.mf.json
// usage: node analyze.js <the note's 44.1 kHz mono WAV>
import {runScript, scriptContext} from '../script.js';
import {measurePluck} from '../pluckedNote.js';
import {readWav} from '../wav.js';
import {writeFileSync} from 'node:fs';

const NOTE = 53;


export function main([path], context) {
    const {root, log} = scriptContext(context);
    const {'B': inharmonicity, tuning, partials} = measurePluck(readWav(path), NOTE);
    writeFileSync(`${root}/sitar/raw.mf.json`, JSON.stringify([{'note': NOTE, 'dyn': 'mf', 'B': inharmonicity, tuning, partials}]));
    log('tuning', tuning, 'B', inharmonicity.toExponential(2), 'partials', partials.length);
    for (const partial of partials.slice(0, 40)) { log(' ', partial.join(' ')); }
}
runScript(import.meta, main);
