// The winds' and the brass's data (lib/instruments/<name>.js), from their measured notes (<folder>/notes.json) - for each note
// from low to high, at pp, mf, and ff, the measurements of the recorded note nearest in tune and long enough (see
// ../heldData.js)
// usage: node wdata.js [<folder> ...]     - the folders' instruments, or all of them
import {recordedTable, writeHeld} from '../heldData.js';
import {runScript, scriptContext} from '../script.js';
import {noteName} from '../dsp.js';
import {readFileSync} from 'node:fs';
import {wrapText} from '../splice.js';

// The instruments, by their folders - each one's module's name, its lowest and highest notes, what it is, and its title, if
// it isn't its name
const INSTRUMENTS = {
    'flute': ['flute', 59, 97, 'a flute, blown without vibrato'],
    'clarinet': ['clarinet', 50, 91, 'a B-flat clarinet, played without vibrato'],
    'oboe': ['oboe', 58, 92, 'an oboe, played without vibrato'],
    'bassoon': ['bassoon', 34, 74, 'a bassoon, played without vibrato'],
    'trumpet': ['trumpet', 52, 87, 'a B-flat trumpet, played without vibrato'],
    'trombone': ['trombone', 40, 72, 'a tenor trombone, played without vibrato'],
    'horn': ['frenchHorn', 34, 77, 'a French horn, played without vibrato', 'French horn'],
    'tuba': ['tuba', 24, 60, 'a tuba, played without vibrato']
};

const documentation = (title, what, low) => `${wrapText([
    `The ${title}'s data - measurements of a real ${title}'s notes (the University of Iowa Electronic Music Studios'`,
    `Musical Instrument Samples - ${what}, its notes in turn, at three dynamics: pp, mf, and ff), from which the library`,
    'synthesizes its notes. Only the measurements are here - not the recordings.'
].join(' '), 117)}

- "low" - the lowest note's number (${noteName(low)})
- "notes" - each note's, from the lowest: its measurements at pp, mf, and ff (a note that wasn't recorded at a dynamic
  is between the notes around it, or it's the nearest note's, or the note's at another dynamic - its harmonics' levels
  adjusted by the two dynamics' difference):
  - its harmonics' levels (dB, of the note's level) while it's played
  - its harmonics' attacks - when each harmonic is within 3 dB of its level (tenths of the note's attack)
  - its harmonics' fluctuations - how much each harmonic's level wavers (dB RMS)
  - its noise's first third-octave band (from 50 Hz)
  - its noise - the breath's - in each third-octave band from the first (dB RMS, of the note's level), while it's
    played, and at the note's attack`;


export function main(folders, context) {
    const {root, log, ...rest} = scriptContext(context);
    for (const folder of folders.length ? folders : Object.keys(INSTRUMENTS)) {
        const [name, low, high, what, title = name] = INSTRUMENTS[folder];
        const notes = JSON.parse(readFileSync(`${root}/winds/${folder}/notes.json`, 'utf-8'));
        writeHeld(name, documentation(title, what, low), low, recordedTable(notes, low, high, log), {...rest, log});
    }
}
runScript(import.meta, main);
