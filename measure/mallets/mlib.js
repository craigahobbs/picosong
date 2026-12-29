// Write the mallets' data (lib/instruments/marimba.js, and so on) - each mallet's recorded notes: for each note and dynamic,
// its hit's tones (as ratios to the note's frequency) and its noise bands (see ../hitData.js), each hit shifted to the same
// loudness (shifts.json)
// usage: node mlib.js
//        node mlib.js normalize [<instrument> ...]     - write the shifts of the instruments, or of all of them. The hits
//            are the library's, with the shifts they have, so write the data before this, and again after.
import {SR, aWeight, spectrum} from '../dsp.js';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {hitData, round} from '../hitData.js';
import {instrumentData, measuredSamples} from '../lib.js';
import {linesText, spliceData, valueText} from '../splice.js';
import {runScript, scriptContext} from '../script.js';


const keyOf = (name, note, dynamic) => `${name}:${note}:${dynamic}`;

// Each instrument's data's description - whose it is, what's measured, and what's its own
const VCSL = "the Versilian Community Sample Library's, which is in the public domain - CC0";
const STEPS = 'recorded every few notes, at two or three dynamics';
const SOURCES = {
    'marimba': ["The marimba's", `a real marimba's notes (${VCSL} - ${STEPS})`, ''],
    'xylophone': ["The xylophone's", `a real xylophone's notes (${VCSL} - ${STEPS})`, ''],
    'vibraphone': ["The vibraphone's", `a real vibraphone's notes (${VCSL} - ${STEPS})`, ''],
    'glockenspiel': ["The glockenspiel's", `a real glockenspiel's notes (${VCSL} - ${STEPS})`, ''],
    'bell': [
        "The bell's", `real tubular bells' notes (${VCSL} - ${STEPS})`,
        " - a tubular bell's note is its strike note, an octave below its partial that's nearest"
    ],
    'kalimba': [
        "The kalimba's", `a real Tanzanian kalimba's notes (${VCSL} - ${STEPS})`,
        " - a kalimba's tones are its tine's own, not the others' that ring with it"
    ],
    'timpani': ["The timpani's", `real timpani's notes (${VCSL} - ${STEPS})`, " - a timpano's note is its principal tone"],
    'musicBox': [
        "The music box's", "a real music box's single notes (on Freesound, in the public domain - CC0 - at one dynamic)",
        " - a music box's tones are its tooth's own, not the others' that ring with it"
    ],
    'celesta': [
        "The celesta's",
        "a real celesta's notes (Macsat-Rd's on Freesound, in the public domain - CC0 - one octave, A4 to G#5, at one dynamic)",
        " - a celesta's tones are its bar's own, not the notes' that ring on before it, and its notes are tuned to equal temperament"
    ]
};

// The instruments whose hits' tap is no louder than this (dB) below their lasting tones - a hit's tap (its noise bands, and
// its click: its tones from its fifth harmonic up that fade faster than 500 dB per second) is lowered together, as it's
// shaped, until it is. The celesta's takes tap unevenly - a take's tap is 13 dB below its tone, another's 30 dB, and
// another has none - and its loud taps sounded like static on their notes alone.
const TAP_MAX = {'celesta': -30};
const isClick = ([ratio, , fadeFirst]) => ratio > 4.5 && fadeFirst < -500;

// A hit whose tap is as quiet as its instrument's limit
export function limitTap(name, {tones, bands}) {
    if (!(name in TAP_MAX)) { return {tones, bands}; }
    const top = (rows) => Math.max(...rows.map(([level]) => level));
    const levels = (isTap) => tones.filter((tone) => isClick(tone) === isTap).map(([, level]) => [level]);
    const excess = Math.max(0, top([...levels(true), ...bands]) - top(levels(false)) - TAP_MAX[name]);
    return {
        'tones': tones.map((tone) => (isClick(tone) ? [tone[0], tone[1] - excess, ...tone.slice(2)] : tone)),
        'bands': bands.map(([level, ...rest]) => [level - excess, ...rest])
    };
}


function write(measured, shifts, {lib, log}) {
    let bytes = 0;
    for (const [name, takes] of Object.entries(measured)) {
        const hits = new Map();
        for (const {note, dynamic, ...hit} of takes.toSorted((take1, take2) => take1.dynamic - take2.dynamic || take1.note - take2.note)) {
            const key = keyOf(name, note, dynamic);
            if (!hits.has(key)) { hits.set(key, [note, dynamic, ...hitData(limitTap(name, hit), shifts[key] ?? 0, 4, 40)]); }
        }
        const [whose, what, own] = SOURCES[name];
        bytes += spliceData(name, {
            'name': `${name}Data`, 'type': 'Array[]', 'text': linesText([...hits.values()].map(valueText)),
            'doc': `${whose} data - measurements of ${what}, from
which the library synthesizes its notes. Only the measurements are here - not the recordings.

Its recorded notes - for each, its note's number, its dynamic (0, soft - 1, medium - 2, hard), its tones, and its
noise, as a drum hit's (see lib/instruments/drums.js), but that a tone's frequency is its ratio to the note's (a note is tuned
to equal temperament)${own}. A note's hits are as loud as each other, and every note is as loud as every
other.`
        }, lib);
    }
    log('bytes', bytes);
}

// The A-weighted loudness (dB) of a hit's first half second
export function halfSecondLevel(samples) {
    let energy = 0;
    for (let start = 0; start + 2048 <= samples.length; start += 1024) {
        for (const [bin, magnitude] of spectrum(samples, start, 2048).entries()) {
            energy += (magnitude * aWeight(bin * SR / 2048)) ** 2;
        }
    }
    return 10 * Math.log10(energy + 1e-20);
}

// The shift that brings each hit to -20 dB
function normalize(names, shifts, log) {
    const next = {...shifts};
    for (const name of names) {
        const levels = instrumentData(name).map(([note, dynamic]) => {
            const level = halfSecondLevel(measuredSamples(name, note, dynamic, SR, {'seconds': 0.5}));
            const key = keyOf(name, note, dynamic);
            next[key] = round((next[key] ?? 0) + (-20 - level));
            return level.toFixed(1);
        });
        log(name.padEnd(12), levels.join(' '));
    }
    return next;
}


export function main([command, ...names], context) {
    const {root, lib, log} = scriptContext(context);
    const shiftsPath = `${root}/mallets/shifts.json`;
    const shifts = existsSync(shiftsPath) ? JSON.parse(readFileSync(shiftsPath, 'utf-8')) : {};
    const measured = JSON.parse(readFileSync(`${root}/mallets/measured.json`, 'utf-8'));
    if (command === 'normalize') {
        writeFileSync(shiftsPath, JSON.stringify(normalize(names.length ? names : Object.keys(measured), shifts, log)));
    } else {
        write(measured, shifts, {lib, log});
    }
}
runScript(import.meta, main);
