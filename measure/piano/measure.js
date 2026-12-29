// Measure the piano's recordings' notes (ref/*.wav) -> raw.json - its model is ../gmodel.js's
//
// usage: node measure.js

import {SR, noteFrequency, noteNumber, peakNear, pitchNumber, spectrum} from '../dsp.js';
import {analyzeNote, keptPartials, partialsShare, pluckOnset} from '../pluckedNote.js';
import {readdirSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {SHARE_LEAST} from '../pluckedAnalyze.js';
import {readWav} from '../wav.js';


// A high note's fundamental - its spectrum's peak within a semitone of its named note's, just after its start. A piano's
// highest notes have too few partials to fit a tuning to, and they're tuned sharp - the Steinway's highest by half a
// semitone - so a partial that's looked for at its note's own frequency is missed. Its note is the one that it's sharp
// of (HIGH_FLAT of a semitone flat, at most): a recording that's found flatter is the note below (the mf recordings from
// G7 are each named a note high).
const HIGH_CENTS = 100;
const HIGH_FLAT = 0.3;
function highFrequency(samples, note) {
    const size = 16384;
    const mag = spectrum(samples, pluckOnset(samples) + Math.round(0.02 * SR), size, 2);
    const nominal = noteFrequency(note);
    return peakNear(mag, SR / (2 * size), nominal, nominal * (2 ** (HIGH_CENTS / 1200) - 1)).frequency;
}

// Measure a recording's note - or null, if it's not its named note, nor a neighbor
export function measureNote(samples, dyn, labeled) {
    const named = analyzeNote(samples, labeled);
    // A note whose tuning wasn't fitted (a high note) is its name's, where its fundamental is
    const fitted = named.f0 !== noteFrequency(labeled);
    const analysis = fitted ? named : analyzeNote(samples, labeled, {'f0': highFrequency(samples, labeled), 'B': named.B});
    // The note is the measured pitch's (a recording may be mislabeled), if it was measured
    const measured = noteNumber(analysis.f0);
    const away = Math.abs(measured - labeled);
    const note = fitted ? (away > 0.5 && away < 1.5 ? Math.round(measured) : labeled) : Math.floor(measured + HIGH_FLAT);
    // (a recording that's mostly not its note - the softest C8, a thump - isn't measured)
    const isNote = analysis.partials.length !== 0 && partialsShare(samples, analysis.f0, analysis.B) >= SHARE_LEAST;
    if ((fitted && Math.abs(measured - note) > 0.4) || !isNote) { return {measured, 'row': null}; }
    return {measured, 'row': {
        note, dyn, 'string': 'any', 'fret': 0, 'from': 0, 'to': samples.length,
        'cents': Math.round(1200 * Math.log2(analysis.f0 / noteFrequency(note)) * 10) / 10,
        'B': analysis.B, 'tuning': 0, 'partials': keptPartials(analysis.partials)
    }};
}


// The recordings that aren't used - each is another recording's: the ff "Bb0" is the ff "B0" again, and both are C1 (which has
// its own recording), the pp "C1" is the pp "B0" again, and the mf "Gb7" is the ff "Gb7" again (the mf F#7 is the file
// that's named "G7"). A note that has no recording at a dynamic is between the notes around it.
const NOT_USED = ['Piano.ff.B0.wav', 'Piano.ff.Bb0.wav', 'Piano.mf.Gb7.wav', 'Piano.pp.C1.wav'];


export function main(args, context) {
    const {root, log} = scriptContext(context);
    const directory = `${root}/piano`;
    const notes = [];
    for (const file of readdirSync(`${directory}/ref`).filter((name) => name.endsWith('.wav') && !NOT_USED.includes(name)).sort()) {
        const [, dyn, name] = file.split('.');
        const {measured, row} = measureNote(readWav(`${directory}/ref/${file}`), dyn, pitchNumber(name));
        if (row === null) { log('skip', file, measured.toFixed(2)); } else { notes.push({...row, file}); }
    }
    writeFileSync(`${directory}/raw.json`, JSON.stringify(notes));
    log('rows', notes.length);
}
runScript(import.meta, main);
