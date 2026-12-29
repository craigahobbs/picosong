// The pan flute's vibrato, measured from its recordings (notes.json - see ../heldTakes.js, and dl/ - ../fetch.js's): each note's
// rate, the total level's modulation at it (dB, peak), and the fundamental's and the other harmonics' (dB, peak - the
// "pulse" of lib/instruments/panFlute.js's vibrato), over the note's middle - and their medians
// usage: node vib.js
import {mean, median, noteName} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';
import {loudnessVibrato} from '../heldNote.js';
import {readFileSync} from 'node:fs';
import {readWav} from '../wav.js';


export function main(args, context) {
    const {root, log} = scriptContext(context);
    const notes = JSON.parse(readFileSync(`${root}/panFlute/notes.json`, 'utf-8')).toSorted((note1, note2) => note1.note - note2.note);
    const rows = notes.map(({name, start, end, note, vibrato}) => {
        const {rate, depth, harmonics} = loudnessVibrato(readWav(`${root}/panFlute/dl/${name}.wav`), start, end, note);
        const row = {
            rate, 'total': depth, 'fundamental': harmonics[0], 'others': mean([harmonics[2], harmonics[4]]), 'cents': vibrato.depth
        };
        log(noteName(note).padEnd(4),
            `rate ${rate.toFixed(2)} total ${depth.toFixed(1)} dB | fundamental ${row.fundamental.toFixed(1)} dB,`,
            `3rd and 5th harmonics ${row.others.toFixed(1)} dB | pitch ${row.cents.toFixed(1)} cents`);
        return row;
    });
    const medians = ['rate', 'total', 'fundamental', 'others', 'cents'].map(
        (key) => `${key} ${median(rows.map((row) => row[key])).toFixed(2)}`
    );
    log('median', medians.join(', '));
}
runScript(import.meta, main);
