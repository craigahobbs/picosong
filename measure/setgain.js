// Scale the gains of instruments, or of drum sounds, in lib/synth.js, by dB
//
// usage: node setgain.js piano=1.5 drumKick=-2 ...
import {readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from './script.js';


// The synthesizer's text, with a sound's gain scaled - and the gain before and after
export function scaleGain(text, name, db) {
    const match = text.match(new RegExp(`\n    '${name}': \\{(?:(?!\n    ['}]).)*?'gain': ([0-9.]+)`, 's'));
    if (match === null) { throw new Error(`lib/synth.js has no "${name}"`); }
    const before = Number(match[1]), after = Math.round(before * 10 ** (db / 20) * 100) / 100;
    const end = match.index + match[0].length;
    return {before, after, 'text': `${text.slice(0, end - match[1].length)}${after}${text.slice(end)}`};
}


export function main(args, context) {
    const {lib, log} = scriptContext(context);
    const path = `${lib}/../synth.js`;
    let synth = readFileSync(path, 'utf-8');
    for (const arg of args) {
        const [name, db] = arg.split('=');
        const {before, after, text} = scaleGain(synth, name, Number(db));
        synth = text;
        log(name, before, '->', after);
    }
    writeFileSync(path, synth);
}
runScript(import.meta, main);
