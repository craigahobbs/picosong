// How unevenly a guitar's partials fade - each one's waver about a straight fade, over its first second - in its recorded notes, and
// in the same notes played by its preset. A partial is two vibrations, which beat: a real guitar has some partials that hardly
// waver and some that all but vanish and come back, and a modeled one has to have as many of each. (The distance between two
// notes can't judge this: a beat that's out of step with a recording's is further from it than none.)
//
// usage: node fit/waver.js [name]   (its recordings: node ../fetch.js strat/<name>)

import {describeOwn, noteStretches} from './inharmonicity.js';
import {editNote, recordingNote} from './recording.js';
import {median, quantile} from './search.js';
import {pluckOf, readPreset} from './preset.js';
import {runScript, scriptContext} from '../../script.js';
import {envelopeOf} from './twoVibrations.js';
import {lineFit} from '../../dsp.js';
import {readGuitar} from './guitar.js';
import {renderNote} from '../../../lib/instruments/stringModel.js';

// A level's course's waver about a straight fade (dB rms)
export const waverOf = (levels) => lineFit(levels.map((unused, ix) => ix), levels)[2];

// A note's partials' wavers - of those within 18 dB of its strongest, and 20 dB clear of the noise between the partials
const STRONG = -18, CLEAR = 20, COUNT = 94;
function wavers(samples, note, stretch) {
    const {partials, f1} = describeOwn(samples, note, stretch), strongest = Math.max(...partials.map(({levels}) => levels[1]));
    const courseOf = (frequency) => (
        envelopeOf(samples, frequency).slice(0, COUNT).map((value) => 20 * Math.log10(Math.hypot(...value) + 1e-9))
    );
    return partials.filter(({levels}) => levels[1] > strongest + STRONG).map((partial) => {
        const course = courseOf(partial.f), noise = median([-0.5, 0.5].flatMap((beside) => courseOf(partial.f + beside * f1)));
        return {'frequency': partial.f, 'waver': waverOf(course), 'clear': quantile(course, 0.1) > noise + CLEAR};
    }).filter(({clear}) => clear);
}

const SECONDS = 3.2, BANDS = [[0, 300], [300, 700], [700, 1500], [1500, 4000]];
export function main([name = 'gretsch'], context) {
    const {root, log} = scriptContext(context), folder = `${root}/strat/`;
    const guitar = readPreset(name, `${folder}instruments/presets/${name}.json`), {instrument} = guitar;
    const recorded = [], modeled = [];
    const {notes} = readGuitar(folder, name, instrument.value('openNote'));
    const stretches = noteStretches(notes);
    for (const [at, {path, cache, note, ix, fret, dynamic, pickups}] of notes.entries()) {
        // (an instrument with two pickups on is its preset's)
        const pickup = pickups.length === 1 && {'pickupAt': pickups[0]};
        const pluck = {...pluckOf(guitar, ix, fret, dynamic), ...pickup, 'seconds': SECONDS, 'refuse': false};
        recorded.push(...wavers(recordingNote(path, cache), note, stretches[at]));
        modeled.push(...wavers(editNote(renderNote(instrument, ix, fret, null, pluck).samples), note, stretches[at]));
    }
    log('| waver (dB rms), the 10th / 50th / 90th percentile | recorded | modeled |');
    log('|---|---|---|');
    for (const [low, high] of BANDS) {
        const [real, played] = [recorded, modeled].map((all) => {
            const band = all.filter(({frequency}) => frequency >= low && frequency < high).map(({waver}) => waver);
            return [0.1, 0.5, 0.9].map((share) => quantile(band, share).toFixed(2)).join(' / ');
        });
        log(`| ${low} - ${high} Hz | ${real} | ${played} |`);
    }
}

runScript(import.meta, main);
