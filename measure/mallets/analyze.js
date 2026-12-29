// Measure each mallet's recorded notes - each take's hit (its tones and its noise bands, as the drums' - see
// ../drums/analyze.js), its fundamental (the strongest tone near its expected pitch), its note (the fundamental's nearest
// semitone, or an octave below it for a chime, whose strike note is an octave below the partial), and its tones as ratios to
// the note's frequency -> measured.json
// usage: node analyze.js <instrument> ...     - the others' measurements are kept
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {noteFrequency, noteNumber} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';
import {analyzeHit} from '../drums/analyze.js';
import {highPass} from '../pluckedNote.js';
import {namedNote} from './survey.js';
import {readMono} from '../wav.js';


// The kalimba's other tines, and the music box's other teeth, ring in sympathy - only a tine's own tones are kept, its
// fundamental and its overtones
const isTineTone = (ratio) => Math.abs(ratio - 1) < 0.03 || ratio > 4;

// Each instrument: its takes' dynamics (a file's pattern and its dynamic - 0, 1, or 2), the semitones from a file's named note
// to the expected fundamental, the octaves of the fundamental above the note, and the takes left out
export const SPECS = {
    'marimba': {'takes': [[/_soft_/, 0], [/_med_/, 1], [/_loud_/, 2]], 'offset': 12, 'octave': 0, 'skip': [/C6_soft/, /F5_soft/]},
    'xylophone': {'takes': [[/Medium_.*_pp_/, 0], [/Medium_.*_ff_/, 1], [/Hard_.*_ff_/, 2]], 'offset': 12, 'octave': 0, 'skip': []},
    'vibraphone': {'takes': [[/soft_.*_v1_/, 0], [/soft_.*_v2_/, 1], [/hard_.*_v3_/, 2]], 'offset': 12, 'octave': 0, 'skip': [/_F2_/]},
    'glockenspiel': {'takes': [[/_soft_/, 0], [/_medium_/, 1], [/_loud_/, 2]], 'offset': 12, 'octave': 0, 'skip': []},
    'bell': {'takes': [[/_v2_/, 1], [/_v4_/, 2]], 'offset': 12, 'octave': 1, 'skip': []},
    'kalimba': {'takes': [[/pluck/, 1]], 'offset': 11, 'octave': 0, 'skip': [], 'window': 1.5, 'keep': isTineTone},
    'timpani': {'takes': [[/_v2_rr1/, 0], [/_v3_rr1/, 1], [/_v4_rr1/, 2]], 'offset': 0, 'octave': 0, 'skip': [], 'prominence': 4},
    'musicBox': {'takes': [[/MusicBox/, 1]], 'offset': 0, 'octave': 0, 'skip': [], 'window': 1.5, 'keep': isTineTone},
    // the celesta's takes were cut from a run of notes - the notes before them ring on in them, between a note's
    // fundamental and its octave, where a bar has no tone, and the room hums below them - only its bar's tones are kept,
    // its fundamental and those from nearly its octave up. Its C5 and G5 were cut after their hits, and its D5 is a
    // second long, its fundamental falling 4 dB in its first 40 ms (a blip at its start) - they're left out. Its celesta
    // was tuned sharp (A = 442.5) - its notes are tuned to equal temperament.
    'celesta': {
        'takes': [[/Celesta/, 1]], 'offset': 0, 'octave': 0, 'skip': [/_C5_/, /_D5_/, /_G5_/], 'tune': true,
        'keep': (ratio) => Math.abs(ratio - 1) < 0.03 || ratio > 1.9
    }
};
// The timpani's principal tones (fractional MIDI notes - each drum's, steady from take to take, at 50 ms - see survey.js)
const TIMPANI = {'Timpani1': 41.5, 'Timpani2': 46.8, 'Timpani3': 49.5, 'Timpani4': 52.43, 'Timpani5': 54.55};


export function main(names, context) {
    const {root, log} = scriptContext(context);
    const folder = `${root}/mallets`;
    const result = existsSync(`${folder}/measured.json`) ? JSON.parse(readFileSync(`${folder}/measured.json`, 'utf-8')) : {};
    for (const name of names) {
        const {takes, offset, octave, skip, tune = false, prominence = 10, 'window': semitones = 1, keep = () => true} = SPECS[name];
        result[name] = [];
        for (const file of readdirSync(`${folder}/${name}/dl`).filter((entry) => entry.endsWith('.wav')).sort()) {
            const take = takes.find(([pattern]) => pattern.test(file));
            if (!take || skip.some((pattern) => pattern.test(file))) { continue; }
            const expect = name === 'timpani' ? TIMPANI[file.split('_')[0]] : namedNote(file) + offset;
            const samples = highPass(readMono(`${folder}/${name}/dl/${file}`), 40);
            const analyze = (prominenceOf) => {
                const hit = analyzeHit(samples, {'maxTones': 16, 'prominence': prominenceOf, 'subtract': true, 'maxFrequency': 18000});
                return {...hit, 'near': hit.tones.filter(([frequency]) => Math.abs(noteNumber(frequency) - expect) < semitones)};
            };
            // a take whose fundamental isn't prominent enough at the hit is measured again, with less prominent tones
            let {tones, bands, near} = analyze(prominence);
            if (near.length === 0) { ({tones, bands, near} = analyze(6)); }
            if (name !== 'timpani' && near.length === 0) { log(name, file, 'no fundamental near', expect); continue; }
            const fundamental = name === 'timpani'
                ? noteFrequency(expect)
                : near.reduce((best, tone) => (tone[1] > best[1] ? tone : best))[0] / 2 ** octave;
            const note = Math.round(noteNumber(fundamental));
            const cents = Math.round(100 * (noteNumber(fundamental) - note));
            // a tuned instrument's tones are ratios to its fundamental (its note is tuned to equal temperament), the others' to
            // the note's equal-tempered frequency
            const reference = tune ? fundamental : noteFrequency(note);
            const ratioTones = tones.filter(([frequency]) => frequency >= 40).map(
                ([frequency, ...fades]) => [frequency / reference, ...fades]
            ).filter(([ratio]) => keep(ratio)).sort((tone1, tone2) => tone1[0] - tone2[0]);
            result[name].push({file, note, 'dynamic': take[1], cents, 'tones': ratioTones, bands});
            log(name.padEnd(12), file.padEnd(40), 'note', note, 'cents', cents, 'tones',
                ratioTones.slice(0, 6).map(([ratio, level, s1]) => `${ratio.toFixed(2)}:${level.toFixed(0)}/${s1.toFixed(0)}`).join(' '));
        }
    }
    writeFileSync(`${folder}/measured.json`, JSON.stringify(result));
}
runScript(import.meta, main);
