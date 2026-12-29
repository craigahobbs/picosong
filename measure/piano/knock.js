// Print the hammer's knock - the energy between the partials early in a note - in third-octave bands over time.
// usage: node knock.js Piano.mf.C6 ...

import {KNOCK_BANDS, analyzeNote, measureKnock, pluckOnset} from '../pluckedNote.js';
import {runScript, scriptContext} from '../script.js';
import {pitchNumber} from '../dsp.js';
import {readWav} from '../wav.js';


export function main(names, context) {
    const {root, log} = scriptContext(context);
    for (const name of names) {
        const samples = readWav(`${root}/piano/ref/${name}.wav`);
        const frames = measureKnock(samples, analyzeNote(samples, pitchNumber(name.split('.')[2])), pluckOnset(samples));
        log(name, 'bands:', KNOCK_BANDS.map((f) => Math.round(f)).join(' '));
        for (const {time, bands} of frames.filter((f, ix) => ix % 3 === 0).slice(0, 12)) {
            log(time.toFixed(3).padStart(6), bands.map((v) => (v === null ? '  .' : v.toFixed(0).padStart(3))).join(' '));
        }
    }
}
runScript(import.meta, main);
