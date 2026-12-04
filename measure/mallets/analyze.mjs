// Measure each mallet's recorded notes - each take's hit (its tones and its noise bands, as the drums' - see
// ../drums/analyze.mjs), its fundamental (the strongest tone near its expected pitch), its note (the fundamental's nearest
// semitone, or an octave below it for a chime, whose strike note is an octave below the partial), and its tones as ratios to
// the note's frequency -> measured.json
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {analyzeHit} from '../drums/analyze.mjs';
import {highPass} from '../banjo/prep.mjs';
import {readMono} from '../perc/survey.mjs';
import {named} from './survey.mjs';

const SR = 44100;
const midi = (f) => 69 + 12 * Math.log2(f / 440);
// Each instrument: its takes' dynamics (a file's pattern and its dynamic - 0, 1, or 2 - a take can be more than one),
// the semitones from a file's named note to the expected fundamental, the octaves of the fundamental above the note, and
// the takes left out
export const SPECS = {
    'marimba': {'takes': [[/_soft_/, [0]], [/_med_/, [1]], [/_loud_/, [2]]], 'offset': 12, 'octave': 0, 'skip': [/C6_soft/, /F5_soft/]},
    'xylophone': {'takes': [[/Medium_.*_pp_/, [0]], [/Medium_.*_ff_/, [1]], [/Hard_.*_ff_/, [2]]], 'offset': 12, 'octave': 0, 'skip': []},
    'vibraphone': {'takes': [[/soft_.*_v1_/, [0]], [/soft_.*_v2_/, [1]], [/hard_.*_v3_/, [2]]], 'offset': 12, 'octave': 0, 'skip': [/_F2_/]},
    'glockenspiel': {'takes': [[/_soft_/, [0]], [/_medium_/, [1]], [/_loud_/, [2]]], 'offset': 12, 'octave': 0, 'skip': []},
    'bell': {'takes': [[/_v2_/, [1]], [/_v4_/, [2]]], 'offset': 12, 'octave': 1, 'skip': []},
    // the kalimba's other tines ring in sympathy - only the tine's own tones are kept, its fundamental and its overtones
    'kalimba': {'takes': [[/pluck/, [1]]], 'offset': 11, 'octave': 0, 'skip': [], 'window': 1.5, 'keep': (ratio) => Math.abs(ratio - 1) < 0.03 || ratio > 4},
    'timpani': {'takes': [[/_v2_rr1/, [0]], [/_v3_rr1/, [1]], [/_v4_rr1/, [2]]], 'offset': 0, 'octave': 0, 'skip': [], 'prominence': 4},
    // the music box's other teeth ring in sympathy, as the kalimba's tines do
    'musicBox': {'takes': [[/MusicBox/, [1]]], 'offset': 0, 'octave': 0, 'skip': [], 'window': 1.5, 'keep': (ratio) => Math.abs(ratio - 1) < 0.03 || ratio > 4},
    // the celesta's takes were cut from a run of notes - the notes before them ring on in them, between a note's
    // fundamental and its octave, where a bar has no tone, and the room hums below them - only its bar's tones are kept,
    // its fundamental and those from nearly its octave up. Its C5 and G5 were cut after their hits, and its D5 is a
    // second long, its fundamental falling 4 dB in its first 40 ms (a blip at its start) - they're left out. Its celesta
    // was tuned sharp (A = 442.5) - its notes are tuned to equal temperament.
    'celesta': {'takes': [[/Celesta/, [1]]], 'offset': 0, 'octave': 0, 'skip': [/_C5_/, /_D5_/, /_G5_/], 'tune': true, 'keep': (ratio) => Math.abs(ratio - 1) < 0.03 || ratio > 1.9}
};
// The timpani's principal tones (fractional MIDI notes - each drum's, steady from take to take, at 50 ms - see survey.mjs)
const TIMPANI = {'Timpani1': 41.5, 'Timpani2': 46.8, 'Timpani3': 49.5, 'Timpani4': 52.43, 'Timpani5': 54.55};

if (process.argv[1] === new URL(import.meta.url).pathname) {
    // the instruments named are measured again - the others' measurements are kept
    const result = existsSync('measured.json') ? JSON.parse(readFileSync('measured.json', 'utf-8')) : {};
    for (const name of process.argv.slice(2)) {
        const spec = SPECS[name];
        result[name] = [];
        for (const file of readdirSync(`${name}/dl`).filter((f) => f.endsWith('.wav')).sort()) {
            const take = spec.takes.find(([pattern]) => pattern.test(file));
            if (!take || spec.skip.some((pattern) => pattern.test(file))) { continue; }
            const expect = name === 'timpani' ? TIMPANI[file.split('_')[0]] : named(file) + spec.offset;
            const recorded = readMono(`${name}/dl/${file}`);
            const samples = highPass(recorded, 40);
            // a take whose fundamental isn't prominent enough at the hit is measured again, with less prominent tones
            let {tones, bands} = analyzeHit(samples, {'maxTones': 16, 'prominence': spec.prominence ?? 10, 'subtract': true, 'maxFrequency': 18000});
            let near = tones.filter(([f]) => Math.abs(midi(f) - expect) < (spec.window ?? 1));
            if (near.length === 0) {
                ({tones, bands} = analyzeHit(samples, {'maxTones': 16, 'prominence': 6, 'subtract': true, 'maxFrequency': 18000}));
                near = tones.filter(([f]) => Math.abs(midi(f) - expect) < (spec.window ?? 1));
            }
            if (name !== 'timpani' && near.length === 0) { console.log(name, file, 'no fundamental near', expect); continue; }
            const fundamental = name === 'timpani' ? 440 * 2 ** ((expect - 69) / 12) : near.reduce((best, t) => (t[1] > best[1] ? t : best))[0] / 2 ** spec.octave;
            const note = Math.round(midi(fundamental));
            // a tuned instrument's tones are ratios to its fundamental (its note is tuned to equal temperament), the others' to
            // the note's equal-tempered frequency
            const reference = spec.tune ? fundamental : 440 * 2 ** ((note - 69) / 12) * fundamental / (440 * 2 ** ((midi(fundamental) - 69) / 12));
            const ratioTones = tones.filter(([f]) => f >= 40).map(([f, ...rest]) => [f / reference, ...rest]).filter(([ratio]) => (spec.keep ?? (() => true))(ratio)).sort((x, y) => x[0] - y[0]);
            for (const dynamic of take[1]) {
                result[name].push({file, note, dynamic, 'cents': Math.round(100 * (midi(fundamental) - note)), 'tones': ratioTones, bands});
            }
            console.log(name.padEnd(12), file.padEnd(40), 'note', note, 'cents', Math.round(100 * (midi(fundamental) - note)), 'tones',
                ratioTones.slice(0, 6).map(([r, l, s1]) => `${r.toFixed(2)}:${l.toFixed(0)}/${s1.toFixed(0)}`).join(' '));
        }
    }
    writeFileSync('measured.json', JSON.stringify(result));
}
