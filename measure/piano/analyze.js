// Analyze the real piano notes: each note's tuning and inharmonicity, and each partial's level and decay.
// usage: node analyze.js  -> analysis.json

import {readdirSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {analyzeNote} from '../pluckedNote.js';
import {pitchNumber} from '../dsp.js';
import {readWav} from '../wav.js';


export function main(args, context) {
    const {root, log} = scriptContext(context);
    const out = [];
    for (const file of readdirSync(`${root}/piano/ref`).filter((name) => name.endsWith('.wav')).sort()) {
        const [, dyn, name] = file.split('.');
        const analysis = analyzeNote(readWav(`${root}/piano/ref/${file}`), pitchNumber(name));
        out.push({'note': pitchNumber(name), name, dyn, ...analysis});
        const [first = null] = analysis.partials;
        const fmt = (x) => x.toFixed(1);
        log(`${name.padEnd(4)} ${dyn.padEnd(2)} f0=${analysis.f0.toFixed(2)} (${fmt(analysis.cents)}c) B=${analysis.B.toExponential(2)} partials=${analysis.partials.length}` +
            ` p1: ${first ? `${fmt(first.level0)}dB ${fmt(first.slope1)}/${fmt(first.slope2)} dB/s knee ${first.knee.toFixed(2)}` : '-'}`);
    }
    writeFileSync(`${root}/piano/analysis.json`, JSON.stringify(out));
}
runScript(import.meta, main);
