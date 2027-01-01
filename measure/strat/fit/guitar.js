// A guitar to learn (closedFit.js, twoVibrations.js) - its file (fit/<name>.json: what's known of it, and of its strings), and the
// recorded notes that it's learned from. Those are either a recording's takes (takes.js's file names), all of them, in the
// folder that's fetched for it, and another folder's are the goal's, which it isn't learned from; or those that a recording's split
// (fit/egfxset.json's) says are for fitting, at each pickup setting.
//
// An instrument that isn't tuned as the guitar is says its strings' open notes (its "openNote"). A note is played at the place that's
// nearest the nut, or on the string that its recording's name says, or the file's "places".

import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {parseTake, placeOf} from '../takes.js';
import {CACHE_ROOT} from '../pool.js';
import {recordingNotes} from './recording.js';

// Each pickup setting's pickups' positions' constants
const POSITIONS = {'Bridge': 'pickupPosition', 'Middle': 'pickupPositionMiddle', 'Neck': 'pickupPositionNeck'};

// -> {guitar (the file), body (its body's resonances, if body.js has measured them), known (its values), openNotes, notes and goal:
// [{path, cache, note, ix, fret, dynamic, take, pickups (their positions, m)}]}. guitarNotes: the open notes of the guitar
// that's modeled, which an instrument that has none of its own has.
export function readGuitar(folder, name, guitarNotes) {
    const guitar = JSON.parse(readFileSync(`${folder}fit/${name}.json`, 'utf8')), bodyFile = `${folder}fit/${name}Body.json`;
    const known = Object.fromEntries(Object.entries(guitar.values).map(([id, {value}]) => [id, value]));
    const openNotes = known.openNote ?? guitarNotes;
    const pickupsOf = (config, ix) => config.split('-').map((pickup) => known[POSITIONS[pickup]][ix]);
    const body = existsSync(bodyFile) ? JSON.parse(readFileSync(bodyFile, 'utf8')) : [];
    if (guitar.split) {
        const spec = JSON.parse(readFileSync(`${folder}fit/${guitar.split}.json`, 'utf8')), [dynamic] = Object.keys(guitar.forces);
        const notes = recordingNotes(spec).filter(({set}) => set === 'fitting').map(({config, ix, fret, file}) => ({
            'path': `${folder}dl/${guitar.split}/Clean/${file}`, 'cache': `${CACHE_ROOT}takes`,
            'note': openNotes[ix] + fret, ix, fret, dynamic, 'pickups': pickupsOf(config, ix)
        }));
        return {guitar, body, known, openNotes, notes, 'goal': []};
    }
    const takesOf = (source) => readdirSync(source).map((file) => parseTake(file, guitar.named)).filter((found) => found !== null)
        .map(({file, note, dynamic, take, 'string': named}) => {
            const string = named ?? guitar.places?.[note];
            const [ix, fret] = string === undefined ? placeOf(openNotes, note) : [string, note - openNotes[string]];
            const pickups = pickupsOf(guitar.pickups, ix);
            return {'path': `${source}/${file}`, 'cache': `${CACHE_ROOT}${name}`, note, ix, fret, dynamic, take, pickups};
        });
    const [notes, goal] = [guitar.folder, guitar.goal].map((source) => takesOf(`${folder}${source}/dl`));
    return {guitar, body, known, openNotes, notes, goal};
}
