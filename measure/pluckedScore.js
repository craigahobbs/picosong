// Compare the library's notes of a plucked instrument with their recordings (<folder>/ref) - how far each is from its recording (dB -
// the ear model's distance, see ear.js), at each moment through the note. It judges a change of the measuring, of the model, or of
// the library's synthesis: a note that measures nearer is better.
//
// usage: node pluckedScore.js <folder>                    -> each dynamic's notes' distances, and their means
//        node pluckedScore.js <folder> listen mf.60 ...   -> <folder>/out/mf.60.wav (the recording, then the library's note)
//
// A recording has its room's and its microphone's background, and a synthesized note has none - so its recording's is added to it.
import {DYNS, modelRows} from './gmodel.js';
import {MOMENTS, background, distance, loudestOf, momentsOf, profile, spectraOf} from './ear.js';
import {PLAYED, partialFrequencies} from './knocks.js';
import {SR, mean, peakOf} from './dsp.js';
import {cutoffOf, noteRecordings} from './pluckedNote.js';
import {joinSamples, writeWav} from './wav.js';
import {mkdirSync, readFileSync} from 'node:fs';
import {runScript, scriptContext} from './script.js';
import {madeDynamics} from './dynamics.js';
import {measuredSamples} from './lib.js';


// The folders' instruments, if they're not named as their folders are, and their notes, if they're not all played
const NAMES = {
    'bass': 'uprightBass', 'ebass': 'bass', 'eguitar': 'electricGuitar', 'harpsi': 'harpsichord',
    'pizz/cello': 'pizzicato', 'pizz/viola': 'pizzicato', 'pizz/violin': 'pizzicato'
};

// A note's distance from its recording - or null, if the recording is too short
const MOMENTS_LEAST = 3;
export function noteDistance(recording, note, frequencies) {
    const moments = momentsOf(recording);
    if (moments.length < MOMENTS_LEAST) { return null; }
    const recorded = spectraOf(recording, moments), synthesized = spectraOf(note, moments);
    const louder = loudestOf(synthesized) / loudestOf(recorded);
    const added = background(recording, frequencies).map((value) => value * louder);
    return distance(profile(synthesized.map((bands) => bands.map((value, ix) => value + added[ix]))), profile(recorded));
}


export function main([folder, command, ...picks], context) {
    const {root, log} = scriptContext(context);
    const made = madeDynamics(folder);
    const [low, high] = folder.startsWith('pizz/') ? PLAYED[folder] : [0, 127];
    const rows = modelRows(JSON.parse(readFileSync(`${root}/${folder}/raw.json`, 'utf-8')), folder).filter(({note, dyn}) => (
        note >= low && note <= high && !made.includes(dyn)
    ));
    const recordingOf = noteRecordings(`${root}/${folder}`, cutoffOf(folder));
    const samplesOf = ({note, dyn}) => measuredSamples(NAMES[folder] ?? folder, note, DYNS.indexOf(dyn), SR);

    if (command === 'listen') {
        mkdirSync(`${root}/${folder}/out`, {'recursive': true});
        for (const pick of picks) {
            const row = rows.find(({note, dyn}) => `${dyn}.${note}` === pick);
            const [recorded, synthesized] = [recordingOf(row, 4), samplesOf(row)].map((samples) => {
                const peak = peakOf(samples);
                return samples.map((value) => value * 0.5 / peak);
            });
            writeWav(`${root}/${folder}/out/${pick}.wav`, joinSamples([recorded, new Float32Array(SR / 2), synthesized]));
        }
        return;
    }

    for (const dyn of DYNS.filter((name) => !made.includes(name))) {
        const distances = rows.filter((row) => row.dyn === dyn).flatMap((row) => {
            const from = noteDistance(recordingOf(row, 4), samplesOf(row), partialFrequencies(row));
            return from === null ? [] : [{...from, 'note': row.note}];
        });
        log(dyn, distances.map(({note, total}) => `${note}:${total.toFixed(1)}`).join(' '));
        const moments = MOMENTS.map((unused, ix) => {
            const values = distances.filter(({perMoment}) => ix < perMoment.length).map(({perMoment}) => perMoment[ix]);
            return values.length ? mean(values).toFixed(2) : '-';
        });
        log('   mean', mean(distances.map(({total}) => total)).toFixed(3), 'by moment', moments.join(' '));
    }
}
runScript(import.meta, main);
