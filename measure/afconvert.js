// Convert a folder's downloaded recordings (dl/) to 44.1 kHz mono 32-bit float WAVs, with macOS's afconvert, in its ref/ - or in
// another of its folders (the viola's pizzicato's are converted in dl/, for rate.js)
//
// usage: node afconvert.js <folder> [dl]
import {basename, extname} from 'node:path';
import {mkdirSync, readdirSync} from 'node:fs';
import {runScript, scriptContext} from './script.js';


// Convert a recording - "format" is its samples' (32-bit floats, or 16-bit integers - LEI16)
export const convertFile = (run, from, to, format = 'LEF32') => (
    run('afconvert', ['-f', 'WAVE', '-d', `${format}@44100`, '-c', '1', from, to])
);

// A recording's WAV's name, as the kept measurements name it - a banjo's by its note, without its sharp's sign ("Banjo_Common -
// A#4_10.wav" is As4_10.wav), and a pizzicato's without its ".mono"
export const convertedName = (file) => (
    `${basename(file, extname(file)).replace(/^Banjo_Common - /, '').replace('#', 's').replace(/(?<=\.pizz\..*)\.mono$/, '')}.wav`
);


export async function main([folder, out = 'ref'], context) {
    const {root, log, run} = scriptContext(context);
    const [from, to] = ['dl', out].map((name) => `${root}/${folder}/${name}`);
    mkdirSync(to, {'recursive': true});
    const files = readdirSync(from).sort();
    for (const file of files) {
        const name = convertedName(file);
        // (a recording that's converted in its own folder is replaced only if its name changes)
        if (from !== to || file !== name) { await convertFile(run, `${from}/${file}`, `${to}/${name}`); }
    }
    log(folder, readdirSync(to).length);
}
await runScript(import.meta, main);
