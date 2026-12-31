// A guitar to learn (closedFit.js, twoVibrations.js) - its file (fit/<name>.json: what's known of it, and of its strings), and the
// recorded notes that it's learned from. Those are either a recording's takes (takes.js's file names), all of them, in the
// folder that's fetched for it; or those that a recording's split (fit/egfxset.json's) says are for fitting, at each pickup setting.

import {parseTake, placeOf} from '../takes.js';
import {readFileSync, readdirSync} from 'node:fs';
import {CACHE_ROOT} from '../pool.js';
import {recordingNotes} from './recording.js';

// Each pickup setting's pickups' positions' constants
const POSITIONS = {'Bridge': 'pickupPosition', 'Middle': 'pickupPositionMiddle', 'Neck': 'pickupPositionNeck'};

// -> {guitar (the file), known (its values), notes: [{path, cache, note, ix, fret, dynamic, pickups (their positions, m)}]}
export function readGuitar(folder, name, openNotes) {
    const guitar = JSON.parse(readFileSync(`${folder}fit/${name}.json`, 'utf8'));
    const known = Object.fromEntries(Object.entries(guitar.values).map(([id, {value}]) => [id, value]));
    const pickupsOf = (config, ix) => config.split('-').map((pickup) => known[POSITIONS[pickup]][ix]);
    if (guitar.split) {
        const spec = JSON.parse(readFileSync(`${folder}fit/${guitar.split}.json`, 'utf8')), [dynamic] = Object.keys(guitar.forces);
        const notes = recordingNotes(spec).filter(({set}) => set === 'fitting').map(({config, ix, fret, file}) => ({
            'path': `${folder}dl/${guitar.split}/Clean/${file}`, 'cache': `${CACHE_ROOT}takes`,
            'note': openNotes[ix] + fret, ix, fret, dynamic, 'pickups': pickupsOf(config, ix)
        }));
        return {guitar, known, notes};
    }
    const source = `${folder}${guitar.folder}/dl`;
    const notes = readdirSync(source).map(parseTake).filter((take) => take !== null).map(({file, note, dynamic}) => {
        const [ix, fret] = placeOf(openNotes, note);
        return {'path': `${source}/${file}`, 'cache': `${CACHE_ROOT}${name}`, note, ix, fret, dynamic, 'pickups': pickupsOf('Bridge', ix)};
    });
    return {guitar, known, notes};
}
