// Write lib/instruments/piano.js's data - the compact model (pianoData.50.json - see libdata.js), and its reference level - and
// print the knock's band offsets, to set them in lib/instruments/plucked.js (knockOffsets): they're the library's, for
// every plucked instrument
// usage: node libwrite.js
import {KNOCK_BANDS, measureKnock} from '../pluckedNote.js';
import {SR, mean, rmsOf} from '../dsp.js';
import {modelKnocks, referenceLevel, writePlucked} from '../pluckedNotes.js';
import {runScript, scriptContext} from '../script.js';
import {readFileSync} from 'node:fs';

const LOW = 21;

const DOC = `The piano's data - measurements of a real piano's notes (the University of Iowa Electronic Music Studios' Musical
Instrument Samples - a Steinway & Sons model B, recorded close, at three dynamics: pp, mf, and ff), from which
the library synthesizes its notes. Only the measurements are here - not the recordings.

- "low" - the lowest note's number
- "notes" - each note's, from A0 (21) to C8 (108): its tuning ("cents" from equal temperament - a piano's octaves are
  stretched), its strings' inharmonicity ("B" - a partial n is at n * f * sqrt(1 + B * n * n)), and its partials at mf and
  at ff - for each partial, its number, its level at the note's start (dB), its first fade (dB per second), the knee
  (seconds) where its second fade (dB per second) starts - and its partials' levels at pp (they fade as mf's do)
- "knocks" - the hammer's knock at pp, mf, and ff: its level ([dB at middle C, dB per semitone higher]), its "shape" (each
  third-octave band's level, from 50 Hz, relative to its 300-1000 Hz level), and its "decay" (dB per second)
- "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it`;


// The knock's band offsets - unit-RMS band noise (as the library makes it), measured as the recordings' knocks were
export const knockOffsets = () => KNOCK_BANDS.map((center, ix) => {
    const width = center * (2 ** (1 / 6) - 2 ** (-1 / 6));
    const radius = Math.exp(-Math.PI * width / SR);
    const a1 = 2 * radius * Math.cos(2 * Math.PI * center / SR), a2 = -radius * radius;
    let y1 = 0, y2 = 0;
    const noise = Float32Array.from({'length': SR}, () => {
        const value = Math.random() * 2 - 1 + a1 * y1 + a2 * y2;
        y2 = y1; y1 = value;
        return value;
    });
    const rms = rmsOf(noise);
    const frames = measureKnock(noise.map((value) => value / rms), {'partials': []}, 0, 4096, 2048, 0.8).slice(2, -2);
    return Math.round(mean(frames.map(({bands}) => bands[ix])) * 10) / 10;
});


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const data = JSON.parse(readFileSync(`${root}/piano/pianoData.50.json`, 'utf-8'));
    const {notes} = data;
    writePlucked('piano', DOC, {'low': LOW, 'reference': referenceLevel(notes, LOW), 'knocks': modelKnocks(data), notes}, {...rest, log});
    log('offsets', knockOffsets().join(' '));
}
runScript(import.meta, main);
