// How hard a guitar's notes were plucked, by how sharp they start - a pluck stretches its string, by the square of its force. This
// plays each of a recording's notes with its guitar's preset, and compares the two glides: a note that starts twice as sharp as the
// modeled one was plucked 1.4 times as hard. (fit/<name>.json's forces are from this - run it, change them, fit the guitar, and
// run it again, until each is near 1.)
//
// usage: node fit/pluckForce.js [name]   (its recordings: node ../fetch.js strat/<name>)

import {editNote, recordingNote} from './recording.js';
import {pluckOf, readPreset} from './preset.js';
import {runScript, scriptContext} from '../../script.js';
import {median} from './search.js';
import {noteGlide} from './twoVibrations.js';
import {noteStretches} from './inharmonicity.js';
import {readGuitar} from './guitar.js';
import {renderNote} from '../../../lib/instruments/stringModel.js';

const SECONDS = 3.2;

export function main([name = 'gretsch'], context) {
    const {root, log} = scriptContext(context), folder = `${root}/strat/`;
    const guitar = readPreset(name, `${folder}instruments/presets/${name}.json`), {instrument, 'preset': {plucks}} = guitar;
    const {'notes': recordings} = readGuitar(folder, name, instrument.value('openNote')), stretches = noteStretches(recordings);
    const takes = Map.groupBy(
        recordings.map((take, at) => ({...take, 'stretch': stretches[at]})), ({ix, fret, dynamic}) => `${ix}, ${fret}, ${dynamic}`
    );
    const notes = [...takes.values()].map((all) => {
        const [{ix, fret, dynamic, note, stretch}] = all;
        const pluck = {...pluckOf(guitar, ix, fret, dynamic), 'seconds': SECONDS, 'refuse': false};
        const {samples} = renderNote(instrument, ix, fret, null, pluck);
        return {
            dynamic, 'recorded': median(all.map(({path, cache}) => noteGlide(recordingNote(path, cache), note, stretch).depth)),
            'modeled': noteGlide(editNote(samples), note, stretch).depth
        };
    });
    log('| | notes | recorded (cents sharp) | modeled | its force (N) | the recorded notes\' force, re that |');
    log('|---|---|---|---|---|---|');
    for (const [dynamic, {force}] of Object.entries(plucks)) {
        const own = notes.filter((note) => note.dynamic === dynamic), of = (valueOf) => median(own.map(valueOf));
        const ratio = Math.sqrt(Math.max(0, of(({recorded, modeled}) => recorded / modeled)));
        log(`| ${dynamic} | ${own.length} | ${of(({recorded}) => recorded).toFixed(2)} | ${of(({modeled}) => modeled).toFixed(2)} | ` +
            `${force} | ${ratio.toFixed(2)} |`);
    }
}

runScript(import.meta, main);
